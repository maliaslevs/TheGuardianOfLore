import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Loader2, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { attachCustom } from '@/lib/character/attachCustom';
import { parseAppearance } from '@/lib/character/catalog';
import { loadCharacterMesh } from '@/lib/character/loadCharacterMesh';
import { DOTS, findJoints, settingOf } from '@/lib/character/rig/autoBones';
import { onward } from '@/lib/character/rig/gait';
import { poseOf } from '@/lib/character/rig/pose';
import { PART_LABEL, baseOf, mirrorId, sideOf } from '@/lib/character/rig/skeleton';
import { gaitOf, legOf } from '@/lib/character/walker';
import { still } from '@/lib/motion';

const NAMES = { pelvis: 'Hips', upperArm: 'Shoulder', lowerArm: 'Elbow', hand: 'Wrist', upperLeg: 'Hip', lowerLeg: 'Knee', foot: 'Ankle', head: 'Bottom of the skull' };
const nameOf = (id) => { const s = sideOf(id), n = NAMES[baseOf(id)] || PART_LABEL[baseOf(id)]; return s ? `${s === 'L' ? 'Left' : 'Right'} ${n.toLowerCase()}` : n; };
const LINES = [['pelvis', 'neck'], ['neck', 'head'], ...['L', 'R'].flatMap((s) => [['neck', `upperArm_${s}`], [`upperArm_${s}`, `lowerArm_${s}`], [`lowerArm_${s}`, `hand_${s}`], ['pelvis', `upperLeg_${s}`], [`upperLeg_${s}`, `lowerLeg_${s}`], [`lowerLeg_${s}`, `foot_${s}`]])];
const HIGH = 1.12, VIEWS = ['front', 'side', 'walk']; // (a view shows a little more than the whole model)

// Where the joints of an uploaded model are that came without bones: guessed, shown from the front and the side, and put right by pulling the dots.
//   onSave(text) → keeps it on the model (CharacterAsset.joints)
export default function JointFitter(props) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) props.onClose(); }}>
      <DialogContent className="max-h-[94vh] max-w-5xl overflow-y-auto"><Fitter {...props} /></DialogContent>
    </Dialog>
  );
}

// (what is in the window: it begins once the window is there)
function Fitter({ asset, onSave, onClose }) {
  const [known, setKnown] = useState(() => settingOf(asset)), [found, setFound] = useState(undefined), [error, setError] = useState(''), [both, setBoth] = useState(true), [busy, setBusy] = useState(false), [over, setOver] = useState(''), [size, setSize] = useState([1, 1]);
  const box = useRef(null), live = useRef({}), drag = useRef(null);
  const at = found ? { ...found.at, ...(known.at || {}) } : null;

  // the three pictures
  useEffect(() => {
    const el = box.current; let on = true, raf = 0; const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; el.prepend(renderer.domElement);
    const light = () => { const s = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff4e0', 2.2); sun.position.set(2, 3, 3); s.add(sun, new THREE.HemisphereLight('#f2f6ff', '#a89a80', 1.9)); return s; };
    const c = live.current = { scene: light(), walk: light(), stand: new THREE.Group(), rig: null, u: 0, last: 0, dirty: 3, seen: '' }; c.scene.add(c.stand); const floor = new THREE.GridHelper(6, 24, '#888', '#aaa'); floor.material.transparent = true; floor.material.opacity = 0.4; c.walk.add(floor);
    const cam = new THREE.OrthographicCamera(), far = new THREE.PerspectiveCamera(28, 1, 0.1, 50), base = poseOf(parseAppearance(''));
    const fit = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); setSize([w, h]); c.dirty = 3; }, ro = new ResizeObserver(fit); ro.observe(el); fit();
    const loop = (now) => {
      raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - c.last) / 1000 || 0); c.last = now; const moving = c.rig && !still(); if (!moving && c.dirty <= 0) return; c.dirty -= 1;
      const w = el.clientWidth / 3, h = el.clientHeight; if (!w || !h) return; renderer.setScissorTest(true); const part = (i) => { renderer.setViewport(i * w, 0, w, h); renderer.setScissor(i * w, 0, w, h); };
      const t = HIGH, k = (t * w) / h; Object.assign(cam, { left: -k / 2, right: k / 2, top: t - 0.06, bottom: -0.06, near: 0.01, far: 20 }); cam.updateProjectionMatrix();
      cam.position.set(0, 0, 5); cam.rotation.set(0, 0, 0); part(0); renderer.render(c.scene, cam); cam.position.set(5, 0, 0); cam.rotation.set(0, Math.PI / 2, 0); part(1); renderer.render(c.scene, cam);
      if (c.rig) { const leg = legOf(c.rig); c.u = moving ? onward(c.u, dt * 1.3, 1.3, leg) : 0.08; c.rig.set(gaitOf(base, 1.3, c.u, {}, 0.5, leg)); } far.aspect = w / h; far.position.set(3.1, 1.35, 3.6); far.lookAt(0, 0.92, 0); far.updateProjectionMatrix(); part(2); renderer.render(c.walk, far);
    }; raf = requestAnimationFrame(loop);
    loadCharacterMesh(asset).then(({ object }) => { if (!on) return; const o = clone(object); c.stand.add(o); const b = new THREE.Box3().setFromObject(o); o.position.y -= b.min.y; c.tall = b.max.y - b.min.y; c.holder = new THREE.Group(); c.holder.add(o); setFound(null); c.guess?.(); }).catch((err) => { console.error(err); if (on) setError('The model could not be loaded.'); });
    return () => { on = false; cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); };
  }, [asset]);

  // where they are guessed, for the way it looks
  const turn = known.turn, arms = known.arms, off = !!known.off;
  useEffect(() => {
    const c = live.current; c.guess = () => {
      const J = findJoints(c.holder, { turn, arms }); setFound(J || false); c.stand.clear(); const spin = new THREE.Group(), size1 = new THREE.Group(); size1.scale.setScalar(1 / c.tall); size1.add(c.holder); if (J) size1.position.set(-J.middle[0], 0, -J.middle[1]); spin.rotation.y = J ? (-J.turn * Math.PI) / 2 : 0; spin.add(size1); c.stand.add(spin); c.dirty = 3;
    }; if (c.holder) { c.holder.removeFromParent(); c.guess(); }
  }, [turn, arms, asset]);

  // how it walks with them
  const sig = JSON.stringify(known);
  useEffect(() => {
    if (!found && !off) return undefined; const c = live.current; let on = true; const t = setTimeout(() => { attachCustom({ slot: 'body', scale: 1 }, { ...asset, joints: sig }).then(({ object, rig }) => { if (!on) return; if (c.shown) c.walk.remove(c.shown); c.shown = object; c.rig = rig; c.walk.add(object); c.dirty = 3; }).catch((err) => console.error(err)); }, 120);
    return () => { on = false; clearTimeout(t); };
  }, [sig, found, off, asset]);

  const [W, H] = size, w3 = W / 3, per = H / HIGH, spot = (id, view) => { const p = at[id]; return [w3 / 2 + (view ? -p[2] : p[0]) * per + (view ? w3 : 0), H - (p[1] + 0.06) * per]; };
  const pull = (e) => {
    const d = drag.current; if (!d) return; const r = box.current.getBoundingClientRect(), x = e.clientX - r.left - (d.view ? w3 : 0) - w3 / 2, y = (H - (e.clientY - r.top)) / per - 0.06, r4 = (v) => Math.round(Math.max(-1, Math.min(1.1, v)) * 1e4) / 1e4, p = [...d.from]; p[1] = r4(y); if (d.view) p[2] = r4(-x / per); else p[0] = r4(x / per);
    const more = { [d.id]: p }, twin = mirrorId(d.id); if (both && twin !== d.id) { const q = [...at[twin]], mid = at.neck[0]; q[1] = p[1]; if (!d.view) q[0] = r4(2 * mid - p[0]); more[twin] = q; } setKnown((k) => ({ ...k, at: { ...k.at, ...more } }));
  };
  const save = async () => { setBusy(true); try { await onSave(JSON.stringify(known)); onClose(); } catch (err) { console.error(err); setError('It was not saved. Check your connection and try again.'); setBusy(false); } };
  const check = 'flex cursor-pointer items-center gap-2 text-sm';
  return (
    <>
      <DialogHeader><DialogTitle>How “{asset.name}” moves</DialogTitle><DialogDescription>This model came without bones, so the app gave it some. If something bends in the wrong place, pull the dots onto its joints. On the right you see it walk.</DialogDescription></DialogHeader>
      <div ref={box} className="relative h-[min(58vh,34rem)] w-full touch-none select-none overflow-hidden rounded-lg border border-border bg-muted" onPointerMove={pull} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        {at && !off && <svg className="absolute inset-0 h-full w-full" aria-label="The joints of the model">
          {[0, 1].map((view) => <g key={view}>
            {LINES.map(([a, b]) => { const [x1, y1] = spot(a, view), [x2, y2] = spot(b, view); return <line key={`${a}${b}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeWidth="2.5" opacity="0.75" />; })}
            {DOTS.map((id) => { const [x, y] = spot(id, view), s = sideOf(id); return <circle key={id} cx={x} cy={y} r={over === id ? 9 : 6.5} fill={s === 'L' ? '#38a3d1' : s === 'R' ? '#e0793a' : '#8b5cf6'} stroke="#fff" strokeWidth="2" className="cursor-grab" onPointerEnter={() => setOver(id)} onPointerLeave={() => setOver('')}
              onPointerDown={(e) => { e.preventDefault(); box.current.setPointerCapture(e.pointerId); drag.current = { id, view, from: at[id] }; }}><title>{nameOf(id)}</title></circle>; })}
          </g>)}
        </svg>}
        {VIEWS.map((v, i) => <span key={v} className="pointer-events-none absolute top-2 rounded bg-background/80 px-2 py-0.5 text-xs text-foreground" style={{ left: `calc(${(i * 100) / 3}% + 0.5rem)` }}>{{ front: 'Front', side: 'From its left', walk: 'Walking' }[v]}</span>)}
        {[1, 2].map((i) => <span key={i} className="pointer-events-none absolute inset-y-0 w-px bg-border" style={{ left: `${(i * 100) / 3}%` }} />)}
        {found === undefined && !error && <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading the model…</p>}
        {over && <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-background/90 px-2 py-0.5 text-xs text-foreground">{nameOf(over)}</span>}
      </div>
      {found === false && <p className="text-sm text-muted-foreground">This model isn’t shaped like a person standing up, so it stays in one piece. If it lies down, tilt it in the character creator, under 3D Models.</p>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <label className={check}><input type="checkbox" checked={!off} onChange={(e) => setKnown((k) => { const { off: _was, ...rest } = k; return e.target.checked ? rest : { ...rest, off: true }; })} /> It bends and walks</label>
        <label className={check}><input type="checkbox" disabled={!found || off} checked={!!(known.arms ?? found?.arms)} onChange={(e) => setKnown((k) => ({ ...k, arms: e.target.checked }))} /> Its arms are free of its clothes, so they take every pose</label>
        <label className={check}><input type="checkbox" disabled={!found || off} checked={both} onChange={(e) => setBoth(e.target.checked)} /> Move both sides together</label>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" size="sm" disabled={!found || off} className="mr-auto gap-1.5" title="If the front picture shows its side or its back" onClick={() => setKnown((k) => { const { at: _was, ...rest } = k; return { ...rest, turn: (found.turn + 1) % 4 }; })}><RotateCw className="h-3.5 w-3.5" /> It looks another way</Button>
        <Button variant="outline" size="sm" disabled={!Object.keys(known).length} onClick={() => setKnown((k) => (k.creature ? { creature: k.creature } : {}))}>Guess again</Button>
        <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
        <Button size="sm" disabled={busy || found === undefined} onClick={save}>{busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />} Save</Button>
      </div>
    </>
  );
}
