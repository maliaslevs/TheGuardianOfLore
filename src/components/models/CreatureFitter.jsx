import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FlipHorizontal2, Loader2, Minus, Plus, Redo2, RotateCcw, RotateCw, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import RangeField from '@/components/character/controls/RangeField';
import useUndo from '@/hooks/useUndo';
import { loadCharacterMesh } from '@/lib/character/loadCharacterMesh';
import { movingGround } from '@/lib/creature/ground';
import { along, toOwn, withChains } from '@/lib/creature/limbs';
import { creatureOf, livingCreature, ofItsOwn, shapeOf, withCreature } from '@/lib/creature/living';
import { ACTS } from '@/lib/creature/move';
import { still } from '@/lib/motion';

const KINDS = [['four', 'Four legs', { kind: 'four' }], ['two', 'Two legs', { kind: 'two' }], ['six', 'Six legs', { kind: 'many', legs: 3 }], ['eight', 'Eight legs', { kind: 'many', legs: 4 }], ['more', 'Ten legs', { kind: 'many', legs: 5 }], ['air', 'No legs, only wings', { kind: 'two', legs: 0, wings: true }], ['snake', 'Like a snake', { kind: 'snake' }], ['fish', 'Like a fish', { kind: 'fish' }]];
const kindOf = (J) => (J.kind === 'snake' || J.kind === 'fish' ? J.kind : { 0: 'air', 1: 'two', 2: 'four', 3: 'six', 4: 'eight', 5: 'more' }[J.legs] || 'more');
const STEPS = [['', 'As fits its speed'], ['walk', 'One foot at a time'], ['trot', 'Two feet together'], ['leap', 'In leaps'], ['hop', 'In hops']];
const VIEWS = ['side', 'live', 'front', 'above'], TITLE = { side: 'From its left', front: 'From the front', above: 'From above' }, HUE = { L: '#38a3d1', R: '#e0793a', M: '#8b5cf6' };
const AXES = { side: [2, 1, -1, 1], front: [0, 1, 1, 1], above: [2, 0, -1, -1] }; // for each picture: what goes across, what goes up, and which way round
const sideOf = (k) => (/L\d*$/.test(k) ? 'L' : /R\d*$/.test(k) ? 'R' : 'M'), twinOf = (k) => (/^(leg|wing|arm)L/.test(k) ? k.replace(/L/, 'R') : /^(leg|wing|arm)R/.test(k) ? k.replace(/R/, 'L') : k), LOOSE = /^(spine|neck|tail|back)$/, r4 = (v) => Math.round(v * 1e4) / 1e4;
// what a joint is called
function nameOf(J, k, i) {
  const n = J.chains[k].length - 1, side = { L: 'Left', R: 'Right' }[sideOf(k)];
  if (k === 'back') return i === 0 ? 'Nose' : i === n ? 'Tip of the tail' : `Back, joint ${i}`; if (k === 'spine') return i === 0 ? 'Hips' : i === n ? 'Where the neck begins' : `Back, joint ${i}`; if (k === 'neck') return i === 0 ? 'Where the neck begins' : i === n ? 'Nose' : i === n - 1 ? 'Back of the head' : `Neck, joint ${i}`; if (k === 'tail') return i === 0 ? 'Where the tail begins' : i === n ? 'Tip of the tail' : `Tail, joint ${i}`;
  if (k.startsWith('wing')) return `${side} wing: ${['where it begins', 'elbow', 'wrist', 'tip'][i]}`; if (k.startsWith('arm')) return `${side} arm: ${['shoulder', 'elbow', 'wrist', 'fingers'][i]}`;
  const p = Number(k.slice(4)), which = J.legs === 1 ? 'leg' : J.legs === 2 ? (p ? 'front leg' : 'hind leg') : `leg ${J.legs - p} from the front`; return `${side} ${which}: ${['where it begins', 'upper joint', 'lower joint', 'ankle', 'toes'][i]}`;
}

// A 3D model as a living creature: which body it has, where its joints are and how it moves, found by the app and put right by hand.
//   onSave(text) → keeps it on the model (CharacterAsset.joints)
export default function CreatureFitter(props) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) props.onClose(); }}>
      <DialogContent className="flex max-h-[96vh] w-[min(96vw,78rem)] max-w-none flex-col overflow-y-auto" onEscapeKeyDown={(e) => e.stopPropagation()}><Fitter {...props} /></DialogContent>
    </Dialog>
  );
}

function Fitter({ asset, onSave, onClose }) {
  const first = useMemo(() => creatureOf(asset), [asset]), { value: set, set: change, undo, redo, canUndo, canRedo } = useUndo(() => first), put = (next, key) => change((c) => { const o = { ...c, ...next }; for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; }, key);
  const [S, setS] = useState(undefined), [live, setLive] = useState(null), [act, setAct] = useState('free'), [now, setNow] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [both, setBoth] = useState(true), [over, setOver] = useState(''), [sel, setSel] = useState(''), [size, setSize] = useState([1, 1]), [pulled, setPulled] = useState(null);
  const box = useRef(null), stage = useRef(null), drag = useRef(null), doing = useRef('free'); doing.current = act;
  const chains = pulled || set.chains, J = useMemo(() => (S ? withChains(S.J, chains) : null), [S, chains]), form = JSON.stringify(['tip', 'turn', 'kind', 'legs', 'wings', 'tail', 'arms', 'own'].map((k) => set[k] ?? null)), body = JSON.stringify([form, set.chains || null, set.clips || null]);

  // the four pictures: three to pull its joints in, and one in which it lives
  useEffect(() => {
    const el = box.current, renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); let raf = 0, last = 0; renderer.setPixelRatio(Math.min(2, window.devicePixelRatio)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; el.prepend(renderer.domElement);
    const scene = () => { const s = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff4e0', 2.2); sun.position.set(2, 3, 3); s.add(sun, new THREE.HemisphereLight('#f2f6ff', '#a89a80', 1.9)); return s; }, s = stage.current = { plan: scene(), alive: scene(), spot: null, made: null, dirty: 3, views: null, spin: 0.75, high: 0.22 }, ground = movingGround(9, 0.25, { color: '#8a94a3', strong: 0.55 }); s.alive.add(ground.object);
    const cam = new THREE.OrthographicCamera(), far = new THREE.PerspectiveCamera(26, 1, 0.02, 40), mind = { of: null, next: null }; let gone = 0, said = '';
    const fit = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); setSize([w, h]); s.dirty = 3; }, watch = new ResizeObserver(fit); watch.observe(el); fit();
    const loop = (t) => {
      raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; const { made } = s, moves = made && !still(); if (!moves && s.dirty <= 0) return; s.dirty -= 1; const w = el.clientWidth / 2, h = el.clientHeight / 2; if (!w || !h || !s.views) return; renderer.setScissorTest(true);
      if (moves) { if (mind.of !== made) { mind.of = made; mind.next = ofItsOwn(made.acts); } let a = doing.current; if (a === 'free' || !(made.acts.includes(a) || a.startsWith('clip:'))) a = mind.next(dt); if (a !== said) { said = a; setNow(a); } gone = made.step(dt, { act: a }); ground.go(gone); made.object.position.y = made.up() * 0.28; }
      VIEWS.forEach((v, i) => {
        const x = (i % 2) * w, y = i < 2 ? h : 0; renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h);
        if (v === 'live') { if (!made) return; const hi = made.size.y, d = 2.05 * Math.max(0.6, Math.min(1.1, made.size.length() / 1.25)) * Math.max(1, 1.15 / (w / h)), a = s.spin; far.aspect = w / h; far.position.set(Math.sin(a) * d * Math.cos(s.high), hi * 0.45 + d * Math.sin(s.high), Math.cos(a) * d * Math.cos(s.high)); far.lookAt(0, hi * 0.45 + made.object.position.y * 0.7, 0); far.updateProjectionMatrix(); renderer.render(s.alive, far); return; }
        const { c, per } = s.views[v], W2 = w / per / 2, H2 = h / per / 2; Object.assign(cam, { left: -W2, right: W2, top: H2, bottom: -H2, near: 0.01, far: 20 }); cam.updateProjectionMatrix(); if (v === 'side') { cam.up.set(0, 1, 0); cam.position.set(5, c[1], c[0]); cam.lookAt(0, c[1], c[0]); } else if (v === 'front') { cam.up.set(0, 1, 0); cam.position.set(c[0], c[1], 5); cam.lookAt(c[0], c[1], 0); } else { cam.up.set(-1, 0, 0); cam.position.set(c[1], 5, c[0]); cam.lookAt(c[1], 0, c[0]); } renderer.render(s.plan, cam);
      });
    }; raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); s.made?.free(); ground.free(); stage.current = null; renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); };
  }, []);

  // what the app finds in it
  useEffect(() => {
    let on = true; setError(''); shapeOf(asset, set).then(async (found) => {
      const { object } = await loadCharacterMesh(asset); if (!on || !stage.current) return; const s = stage.current, o = clone(object), h = new THREE.Group(), g = new THREE.Group(), q = found.J, O = toOwn(q, [0, 0, 0]), X = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((d) => new THREE.Vector3(...toOwn(q, d).map((v, i) => v - O[i]))); h.add(o); o.rotation.set((found.tip[0] * Math.PI) / 2, 0, (found.tip[1] * Math.PI) / 2, 'YXZ');
      new THREE.Matrix4().makeBasis(...X).setPosition(...O).decompose(g.position, g.quaternion, g.scale); g.add(h); if (s.spot) s.plan.remove(s.spot); s.spot = g; s.plan.add(g); s.dirty = 3; setS(found);
    }).catch((err) => { console.error(err); if (on) { setS(false); setError('Nothing could be made out in this model. A single .glb file works best.'); } });
    return () => { on = false; };
  }, [asset, form]); // eslint-disable-line react-hooks/exhaustive-deps

  // how it moves with them
  useEffect(() => {
    if (!S) return undefined; let on = true; const t = setTimeout(() => livingCreature(asset, { set, long: 1 }).then((made) => { const s = stage.current; if (!on || !s) { made.free(); return; } s.made?.free(); s.made = made; s.alive.add(made.object); s.dirty = 3; if (still()) made.still(); setLive(made); }).catch((err) => { console.error(err); if (on) setError('It could not be brought to life. Try another body, or Start over.'); }), 60);
    return () => { on = false; clearTimeout(t); };
  }, [asset, S, body]); // eslint-disable-line react-hooks/exhaustive-deps
  const tuned = JSON.stringify(set.tune || {}); useEffect(() => { live?.tune(JSON.parse(tuned)); if (stage.current) stage.current.dirty = 3; }, [live, tuned]);

  // where a place of it is in each picture
  const [W, H] = size, w2 = W / 2, h2 = H / 2, views = useMemo(() => {
    if (!S) return null; const q = S.J, a = toOwn(q, q.S.lo), b = toOwn(q, q.S.hi), lo = a.map((v, i) => Math.min(v, b[i])), hi = a.map((v, i) => Math.max(v, b[i])); return Object.fromEntries(Object.entries(AXES).map(([v, [x, y]]) => [v, { c: [(lo[x] + hi[x]) / 2, (lo[y] + hi[y]) / 2], per: Math.max(1, Math.min((w2 * 0.86) / Math.max(0.05, hi[x] - lo[x]), (h2 * 0.78) / Math.max(0.05, hi[y] - lo[y]))) }]));
  }, [S, w2, h2]); if (stage.current && stage.current.views !== views) { stage.current.views = views; stage.current.dirty = 3; }
  const corner = (v) => { const i = VIEWS.indexOf(v); return [(i % 2) * w2, i < 2 ? 0 : h2]; }, spot = (p, v) => { const [x, y, sx, sy] = AXES[v], { c, per } = views[v], [ox, oy] = corner(v); return [ox + w2 / 2 + (p[x] - c[0]) * sx * per, oy + h2 / 2 - (p[y] - c[1]) * sy * per]; };
  const moved = (from, k, i, p) => { const out = { ...from }, base = (c) => (out[c] || S.J.usual[c]).map((q) => [...q]), one = (c, j, q) => { const l = base(c); l[j] = q.map(r4); out[c] = l; }; one(k, i, p); const twin = twinOf(k); if (both && twin !== k && S.J.usual[twin]) { one(twin, i, [-p[0], p[1], p[2]]); } if (k === 'neck' && i === 0) one('spine', base('spine').length - 1, p); return out; };
  const pull = (e) => {
    const d = drag.current; if (d?.spin) { const s = stage.current; s.spin = d.spin[0] - (e.clientX - d.x) * 0.01; s.high = Math.max(-0.05, Math.min(1.45, d.spin[1] + (e.clientY - d.y) * 0.008)); s.dirty = 3; return; } if (!d) return; const [x, y, sx, sy] = AXES[d.v], { per } = views[d.v], p = [...d.from]; p[x] += ((e.clientX - d.x) * sx) / per; p[y] -= ((e.clientY - d.y) * sy) / per; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 2) d.far = true; if (d.far) { d.now = moved(d.chains, d.k, d.i, p); setPulled(d.now); }
  };
  const drop = () => { const d = drag.current; drag.current = null; if (d?.now) put({ chains: d.now }); setPulled(null); };
  const nudge = (e, k, i, v) => { const to = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!to) return; e.preventDefault(); e.stopPropagation(); const [x, y, sx, sy] = AXES[v], p = [...J.chains[k][i]], d = e.shiftKey ? 0.02 : 0.005; p[x] += to[0] * sx * d; p[y] += to[1] * sy * d; put({ chains: moved(set.chains || {}, k, i, p) }, `n${k}${i}`); };
  const [sk, si] = sel ? [sel.split(' ')[0], Number(sel.split(' ')[1])] : ['', 0], chosen = J?.chains[sk]?.[si] ? sk : '', loose = LOOSE.test(chosen);
  const more = () => { const l = J.chains[sk], i = Math.min(si, l.length - 2), next = [...l.slice(0, i + 1), along([l[i], l[i + 1]], 0.5).map(r4), ...l.slice(i + 1)]; put({ chains: { ...set.chains, [sk]: next } }); setSel(`${sk} ${i + 1}`); }, fewer = () => { put({ chains: { ...set.chains, [sk]: J.chains[sk].filter((_, i) => i !== si) } }); setSel(''); };
  const reform = (next) => { setSel(''); put({ chains: undefined, ...next }); };
  const tune = (k, v) => { const t = { ...set.tune, [k]: v }; if (v === undefined || v === '') delete t[k]; put({ tune: Object.keys(t).length ? t : undefined }, `tune${k}`); }, T = set.tune || {}, percent = (v) => `${Math.round(v * 100)}%`;
  const slide = (k, label, min, max, usual = 1) => <RangeField key={k} label={label} value={T[k] ?? usual} min={min} max={max} step={0.05} onChange={(v) => tune(k, Math.abs(v - usual) < 0.001 ? undefined : v)} format={percent} />;
  const save = async () => { setBusy(true); setError(''); try { await onSave(withCreature(asset, set.chains ? { ...set, tip: S.tip, turn: S.J.turn } : set)); onClose(); } catch (err) { console.error(err); setError('It was not saved. Check your connection and try again.'); setBusy(false); } };
  const check = 'flex cursor-pointer items-center gap-2 text-sm', field = 'h-9 w-full rounded-md border border-input bg-card px-2 text-sm text-foreground', head = 'text-xs font-medium uppercase tracking-wider text-muted-foreground', acts = live?.acts || [], others = (live?.names || []).filter((n) => !Object.values(live.chosen).includes(n.id)), winds = J && !J.legs && !J.wings;
  return (
    <>
      <DialogHeader><DialogTitle>How “{asset.name}” moves</DialogTitle><DialogDescription>The app looked for its body and its joints. If something bends in the wrong place, pull the dots; what you change is seen at once.</DialogDescription></DialogHeader>
      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row">
        <div className="min-w-0 space-y-2 lg:flex-1">
          <div ref={box} className="relative h-[min(66vh,40rem)] w-full touch-none select-none overflow-hidden rounded-lg border border-border bg-muted" onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop}
            onPointerDown={(e) => { const r = box.current.getBoundingClientRect(); if (e.clientX - r.left > w2 && e.clientY - r.top < h2 && e.target.tagName !== 'BUTTON') { box.current.setPointerCapture(e.pointerId); drag.current = { spin: [stage.current.spin, stage.current.high], x: e.clientX, y: e.clientY }; } }}>
            {J && views && w2 > 1 && <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-label="The joints of the model">
              {['side', 'front', 'above'].map((v) => <g key={v}>
                {Object.entries(J.chains).map(([k, l]) => <polyline key={k} points={l.map((p) => spot(p, v).join()).join(' ')} fill="none" stroke={HUE[sideOf(k)]} strokeWidth="3" strokeLinejoin="round" opacity="0.8" />)}
                {Object.entries(J.chains).flatMap(([k, l]) => l.map((p, i) => { if (k === 'spine' && i === l.length - 1 && J.chains.neck) return null; const [x, y] = spot(p, v), id = `${k} ${i}`; return <circle key={id} cx={x} cy={y} r={over === id || sel === id ? 7.5 : 5} fill={HUE[sideOf(k)]} stroke={sel === id ? '#facc15' : '#fff'} strokeWidth={sel === id ? 3 : 1.75} tabIndex={0} role="button" aria-label={`${nameOf(J, k, i)}, ${TITLE[v].toLowerCase()}`} className="pointer-events-auto cursor-grab outline-none focus-visible:stroke-yellow-300" onPointerEnter={() => setOver(id)} onPointerLeave={() => setOver('')} onFocus={() => setSel(id)} onKeyDown={(e) => nudge(e, k, i, v)}
                  onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); setSel(id); box.current.setPointerCapture(e.pointerId); drag.current = { k, i, v, from: [...J.chains[k][i]], x: e.clientX, y: e.clientY, chains: set.chains || {} }; }} />; }))}
              </g>)}
            </svg>}
            {['side', 'front', 'above'].map((v) => <span key={v} className="pointer-events-none absolute rounded bg-background/80 px-2 py-0.5 text-xs text-foreground" style={{ left: corner(v)[0] + 8, top: corner(v)[1] + 8 }}>{TITLE[v]}</span>)}
            <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-border" /><span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-border" />
            {live && <div className="absolute flex flex-wrap gap-1" style={{ left: w2 + 8, top: 8, maxWidth: w2 - 16 }} role="group" aria-label="What it does">{[['free', 'As it likes'], ...acts.map((a) => [a, ACTS[a]]), ...others.map((n) => [`clip:${n.id}`, n.label])].map(([a, label]) => <button key={a} type="button" aria-pressed={act === a} onClick={() => setAct(a)} className={`rounded-full px-2.5 py-1 text-xs font-medium ${act === a ? 'bg-primary text-primary-foreground' : act === 'free' && now === a ? 'bg-background text-foreground ring-1 ring-primary' : 'bg-background/80 text-foreground hover:bg-background'}`}>{label}</button>)}</div>}
            {S === undefined && <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Looking for its joints…</p>}
            {S && !live && !error && <p className="pointer-events-none absolute flex items-center justify-center gap-2 text-sm text-muted-foreground" style={{ left: w2, top: 0, width: w2, height: h2 }}><Loader2 className="h-4 w-4 animate-spin" /> Bringing it to life…</p>}
          </div>
          <div className="flex min-h-8 flex-wrap items-center gap-2 text-sm">
            {over && J?.chains[over.split(' ')[0]] ? <span className="text-foreground">{nameOf(J, over.split(' ')[0], Number(over.split(' ')[1]))}</span> : chosen ? <span className="text-foreground">{nameOf(J, sk, si)}</span> : <span className="text-muted-foreground">Point at a dot to see which joint it is. Click one to add or remove joints there, or move it with the arrow keys.</span>}
            {loose && (!over || over === sel) && <><Button variant="outline" size="sm" className="h-7 gap-1" onClick={more}><Plus className="h-3.5 w-3.5" /> Add a joint after it</Button><Button variant="outline" size="sm" className="h-7 gap-1" disabled={J.chains[sk].length < (sk === 'spine' ? 4 : 3) || (sk === 'spine' && (si === 0 || si === J.chains.spine.length - 1)) || (sk === 'neck' && si === 0)} onClick={fewer}><Minus className="h-3.5 w-3.5" /> Remove it</Button></>}
          </div>
        </div>

        <div className="w-full shrink-0 space-y-4 lg:max-h-[72vh] lg:w-72 lg:overflow-y-auto lg:pr-1">
          <section className="space-y-2"><h3 className={head}>Its body</h3>
            <select aria-label="Its body" className={field} disabled={!J} value={J ? kindOf(J) : 'four'} onChange={(e) => reform({ kind: undefined, legs: undefined, wings: undefined, ...KINDS.find(([k]) => k === e.target.value)[2] })}>{KINDS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
            {J && !winds && <div className="flex flex-wrap gap-x-4 gap-y-1.5">{[['wings', 'Wings'], ['tail', 'Tail'], ['arms', 'Arms']].map(([k, label]) => <label key={k} className={check}><input type="checkbox" disabled={k === 'wings' && !J.legs} checked={!!J[k]} onChange={(e) => reform({ [k]: e.target.checked })} /> {label}</label>)}</div>}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className="gap-1.5" disabled={!J} title="Its head is where its tail should be" onClick={() => reform({ turn: (S.J.turn + 2) % 4, tip: S.tip })}><FlipHorizontal2 className="h-3.5 w-3.5" /> Swap head and tail</Button>
              <Button variant="outline" size="sm" className="gap-1.5" disabled={!J} title="It looks to the side" onClick={() => reform({ turn: (S.J.turn + 1) % 4, tip: S.tip })}><RotateCw className="h-3.5 w-3.5" /> Turn</Button>
              <Button variant="outline" size="sm" disabled={!J} title="It lies on its back or its nose" onClick={() => reform({ tip: [(S.tip[0] + 1) % 4, S.tip[1]], turn: undefined })}>Tip</Button>
              <Button variant="outline" size="sm" disabled={!J} title="It lies on its side" onClick={() => reform({ tip: [S.tip[0], (S.tip[1] + 1) % 4], turn: undefined })}>Roll</Button>
            </div>
            <label className={check}><input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} /> Move both sides together</label>
            {S && S.bones > 5 && <label className={check}><input type="checkbox" checked={set.own !== false} onChange={(e) => put({ own: e.target.checked ? undefined : false })} /> Use the bones it came with</label>}
            {S && S.J.sure < 0.25 && set.turn === undefined && <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">It is hard to tell its head from its tail. If it walks backward, press “Swap head and tail”.</p>}
          </section>
          <section className="space-y-2"><h3 className={head}>How it moves</h3>
            {J?.legs > 0 && <label className="block space-y-1 text-sm"><span>Its steps</span><select className={field} value={T.step || ''} onChange={(e) => tune('step', e.target.value)}>{STEPS.filter(([k]) => J.legs > 1 || !['trot', 'leap'].includes(k)).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></label>}
            {winds && <label className="block space-y-1 text-sm"><span>It winds</span><select className={field} value={T.wave || 'side'} onChange={(e) => tune('wave', e.target.value === 'side' ? undefined : e.target.value)}><option value="side">From side to side</option><option value="up">Up and down, like a whale</option></select></label>}
            {slide('speed', 'Speed', 0.3, 3)}{(J?.legs > 0 || winds) && slide('stride', winds ? 'Length of its curves' : 'Length of its steps', 0.5, 1.8)}{J?.legs > 0 && slide('lift', 'How high it lifts its feet', 0.2, 2.5)}{!winds && slide('bounce', 'Bounce', 0, 2.5)}{slide('sway', winds ? 'Width of its curves' : 'Sway of its back', 0, 2.5)}{J?.chains.neck && slide('neck', 'Head and neck', 0, 2.5)}{J?.chains.tail && slide('tail', 'Tail', 0, 3)}{J?.wings && <>{slide('wings', 'Beat of its wings', 0.3, 1.8)}{slide('fold', 'Folds its wings on the ground', 0, 1, 0.75)}</>}
          </section>
          {live?.names.length > 0 && <section className="space-y-2"><h3 className={head}>Movements in its file</h3>{acts.map((a) => <label key={a} className="flex items-center justify-between gap-2 text-sm"><span>{ACTS[a]}</span><select aria-label={`${ACTS[a]}: which movement`} className="h-8 w-40 rounded-md border border-input bg-card px-1.5 text-xs text-foreground" value={live.chosen[a] || ''} onChange={(e) => put({ clips: { ...set.clips, [a]: e.target.value } })}><option value="">Made by the app</option>{live.names.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label>)}</section>}
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="outline" size="icon" className="h-9 w-9" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo"><Undo2 className="h-3.5 w-3.5" /></Button><Button variant="outline" size="icon" className="h-9 w-9" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo"><Redo2 className="h-3.5 w-3.5" /></Button>
        <Button variant="outline" size="sm" className="mr-auto gap-1.5" disabled={!Object.keys(set).length} onClick={() => { setSel(''); change(() => ({})); }}><RotateCcw className="h-3.5 w-3.5" /> Start over</Button>
        <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
        <Button size="sm" disabled={busy || !S} onClick={save}>{busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />} Save</Button>
      </div>
    </>
  );
}
