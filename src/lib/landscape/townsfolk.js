import * as THREE from 'three';
import { buildFigure } from '@/lib/character/buildFigure';
import { disposeProc } from '@/lib/character/mesh';
import { STAND, handFor } from '@/lib/character/rig/pose';
import { byDetail } from '@/lib/detailSetting';
import { sees } from '@/lib/life/sites';
import { roomFor } from '@/lib/life/way';
import { iconOf, poseOfAct } from '@/lib/life/life';
import { createCrowd, lookFor } from './folkBody';
import { onward } from '@/lib/character/rig/gait';
import { between, folkPose } from './folkPoses';
import { createTurn, followWith, heeded, turned } from '@/lib/expression/attention';
import { aimAt, createMind, mouthAt } from '@/lib/expression/mind';
import { feelOf } from '@/lib/expression/feelings';
import { allFaces } from '@/lib/character/face/alive';
import { WAVE, afloat, seaBound } from '@/lib/character/merfolk';
import { swimming } from '@/lib/character/rig/swim';
import { createFarmstead } from './farmstead';
import { createTownworks } from './townworks';
import { createHarbourLife, measure } from './harbourLife';
import { isAboard, setPort } from '@/lib/life/harbour';
import { setShore } from '@/lib/life/seafood';
import { TOWN_M } from './settlement';
import { houseIn, shapeOf } from './townShape';

// The people, fields and animals of one town at a time, on the 3D map: draws what lib/life says is so.
const SIGHT = 520, TRUE = 13, DEG = Math.PI / 180, SEA = 0.0003;
// what leaves their heads free to look about, and how close others have to be to be looked at
const FREE = new Set(['stand', 'talk', 'sit', 'walk', 'carry', 'hold', 'look', 'idle']), SEEN = 5, YOU = 'you';
const turnBy = (from, to, k) => from + (((((to - from + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI) * k;

// near: the map seen close up (see closeUp) · layer: where to draw · tags: the element that names are written in
// person(id): { name, look: an appearance, sig: changes when that does, small } of somebody
export function createTownsfolk({ near, layer, tags, person }) {
  const m = near.metre, group = new THREE.Group(), crowd = createCrowd(40), v = new THREE.Vector3(), held = new THREE.Vector3(), looks = new Map(), seen = new Map(), figures = new Map(), labels = new Map(); group.name = 'townsfolk'; group.add(crowd.group); layer.add(group);
  let b = null, h0 = 0, shaped = '', keeper = null, spots = [], quietAt = 0, lookedAt = 0, builtAt = 0, ground = '', groundAt = 0, was = 0, next = 0, dressed = 1, moves = false, a = 0, c = 1, n = 0, k = 1; const eye = new THREE.Vector3(), eye0 = new THREE.Vector3();
  // from a spot on the town's own map, in metres, to metres about its middle as it stands here, and back
  const at = (x, y) => { const X = (x - b.model.middle[0] * TOWN_M) * k, Z = (y - b.model.middle[1] * TOWN_M) * k; return [X * c - Z * n, X * n + Z * c]; };
  const back = (X, Z) => [(X * c + Z * n) / k + b.model.middle[0] * TOWN_M, (-X * n + Z * c) / k + b.model.middle[1] * TOWN_M];
  const raw = (x, z) => near.heightHere(b.x + x * m, b.z + z * m), high = (x, z) => ((raw(x, z) - h0) * near.flat) / m;
  const lakeAt = (x, y) => { const [X, Z] = at(x, y); return !!near.inLake(b.x + X * m, b.z + Z * m); }, wet = (x, y) => raw(...at(x, y)) <= SEA || lakeAt(x, y);
  const farm = createFarmstead({ at, high, turn: () => a }); group.add(farm.group);
  const works = createTownworks({ at, high, turn: () => a, scale: () => k }); group.add(works.group); // what the town builds by itself
  const harbour = createHarbourLife({ near, at, turn: () => a, scale: () => k }); group.add(harbour.group); let quay = null;
  const place = () => { a = (b.look.turn || 0) * DEG; c = Math.cos(a); n = Math.sin(a); k = b.s / m; h0 = near.heightHere(b.x, b.z); group.position.set(b.x, h0, b.z); group.scale.set(m, m / near.flat, m); group.updateMatrixWorld(); harbour.lay(h0); };

  const shapeSig = () => `${b.model.width}|${b.model.spots.length}|${b.model.middle}|${b.x}|${b.z}|${b.look.turn}|${b.kids.map((q) => `${q.id}:${q.kid.x}:${q.kid.y}:${q.look.turn}:${q.look.size}:${q.model.width}`)}|${(keeper?.life?.fields || []).concat(keeper?.life?.pens || []).map((f) => `${f.id}:${f.x}:${f.y}:${f.w}:${f.d}`)}|${(keeper?.life?.works || []).map((w) => `${w.id}:${w.done >= 1}`)}`;
  // what stands in the town and how to get about in it
  const survey = () => {
    const [cx, cy] = b.model.middle.map((q) => q * TOWN_M); b.built = (keeper.life?.works || []).filter((w) => w.done >= 1).flatMap((w) => { const r = Math.min(w.w, w.d) / 2, far = Math.max(w.w, w.d) / 2 - r, a2 = w.turn + (w.d > w.w ? Math.PI / 2 : 0), n = Math.ceil(far / (r * 0.8)); return Array.from({ length: 2 * n + 1 }, (_, i) => { const q = n ? ((i - n) / n) * far : 0; return [w.x - cx + Math.cos(a2) * q, w.y - cy + Math.sin(a2) * q, r / 0.85, 4]; }); }); // (one can't walk through them: see streetWalk.js)
    quay = measure(near, b, back); harbour.show(quay); harbour.lay(h0); const moved = keeper.life && setPort(keeper.life, quay?.port || null); const used = quay && !quay.port.cut ? quay : { port: null };
    keeper.settle({ cutOff: !!quay?.port.cut, ...shapeOf(b.model, b.kids.filter((q) => !q.ghost && q !== used.dock).map((q) => houseIn(q.kid, q.look, q.model)), keeper.life, wet, used, lakeAt), place: (w, d) => api.room(w, d), renew: () => { if (b) { shaped = shapeSig(); survey(); } } });
    if (keeper.life) setShore(keeper.life, keeper.town.shore);
    if (moved) { const { ways } = keeper.town, sea = quay?.wet || wet; for (const p of keeper.life.people) if (!isAboard(keeper.life, p.id) && !ways.on?.(p.x, p.y) && sea(p.x, p.y)) { [p.x, p.y] = ways.stand(p.x, p.y); p.act = null; p.path = null; } } // nobody is left standing in the water where the old quay was
  };
  // where those with a tail swim: the nearest wide water, or null · in metres about the town's middle
  let pool = null, poolOf = ''; const deepAt = (x, z) => near.seaFloor?.at(b.x + x * m, b.z + z * m) || null, deep = (x, z) => deepAt(x, z)?.deep || 0;
  const poolHere = () => { const key = `${b.id}|${shaped}`; if (key === poolOf) return pool; poolOf = key; pool = null; const R = (b.model.extent * b.s) / m; search: for (const [far, least] of [[11, 7], [5, 6]]) for (let r = 8; r < R + 420; r = r * 1.06 + 2) for (let i = 0; i < 28; i++) { const x = Math.cos(i * 0.2244) * r, z = Math.sin(i * 0.2244) * r; if (deep(x, z) < 1.7) continue; let n = 0; for (let q = 0; q < 8; q++) if (deep(x + Math.cos(q * 0.785) * far, z + Math.sin(q * 0.785) * far) > 1.4) n++; if (n >= least) { pool = { x, z, far }; break search; } } if (keeper?.town) keeper.town.pool = !!pool; return pool; };
  // a moment of their swimming: round and about, with rests, and under now and then
  const swim = (q, L, t, dt) => {
    const k = L.seed, R0 = pool.far * (0.45 + k * 0.6), to = (t + k * 60) % 36 < 25 ? 0.9 + k * 0.5 : 0; q.v = (q.v || 0) + (to - (q.v || 0)) * Math.min(1, dt * 1.2); q.gone = (q.gone ?? k * 90) + q.v * dt; q.lean = (q.lean || 0) + ((q.v > 0.3 ? 1.36 : 0) - (q.lean || 0)) * Math.min(1, dt * 2.2); q.wave = ((q.wave ?? k) + dt * (q.v > 0.3 ? q.v / WAVE.breast : 0.42)) % 1;
    const a = q.gone / R0 + k * 6.28, spot = (R) => [pool.x + Math.cos(a) * R, pool.z + Math.sin(a) * R * (0.7 + 0.3 * k)]; let R = R0; while (R > 0.5 && deep(...spot(R)) < 1.4) R *= 0.6; q.R = q.R === undefined ? R : q.R + (R - q.R) * Math.min(1, dt); const [x, z] = spot(q.R), w = deepAt(x, z) || deepAt(pool.x, pool.z), under = Math.max(0, Math.sin(t * 0.17 + k * 9) - 0.6) * 2.4 * Math.min(1.8, Math.max(0, w.deep - 1.6));
    if (Math.hypot(x - q.x, z - q.z) > 1e-4) q.face = turnBy(q.face, Math.atan2(x - q.x, z - q.z), Math.min(1, dt * 4)); q.x = x; q.z = z; q.y = ((w.top - h0) * near.flat) / m - (L.L.tall - 0.4 * L.L.scale) - under; const s = swimming({ fish: true, way: q.v > 0.3 ? 'breast' : 'tread', u: q.wave, tilt: q.lean, idle: {}, tall: L.L.leg / 0.9, low: afloat(q.lean) }); return s;
  };
  const swimmer = (id) => { const q = seen.get(id); return q?.gone !== undefined ? q : null; };
  const lookOf = (id) => { const p = person(id), old = looks.get(id); if (old?.sig === p.sig) return old; const made = { sig: p.sig, name: p.name, L: lookFor(p.look, p.small), a: p.look, small: p.small, seed: [...id].reduce((q, ch) => (q * 31 + ch.charCodeAt(0)) % 997, 7) / 997 }; looks.set(id, made); return made; };
  const shut = (id) => { const f = figures.get(id); if (!f) return; group.remove(f.fig.group); disposeProc(f.fig.group); figures.delete(id); };

  const tagFor = (id) => { let t = labels.get(id); if (t) return t; const el = document.createElement('div'), i = document.createElement('span'), s = document.createElement('span'); el.className = 'absolute left-0 top-0 flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium shadow'; el.style.cssText += 'background:hsl(var(--popover) / .88);color:hsl(var(--popover-foreground));will-change:transform'; el.append(i, s); tags.append(el); t = { el, i, s }; labels.set(id, t); return t; };
  let late = 0; // (how long it has been paused while one looked on)
  const api = {
    get town() { return b; }, group, boats: () => (b && group.visible ? harbour.boats() : []), // (boats: its ship and fishing boat, to go aboard)
    get walking() { return moves; }, // whether anybody in sight is on their way
    // the town to show, or null · keep: its life (see lib/life/keep.js)
    show(next, keep = null) { if (next === b && keep === keeper) return; if (b && b !== next) b.built = null; b = next; keeper = keep; shaped = ground = ''; seen.clear(); [...figures.keys()].forEach(shut); if (!next) { harbour.show(null); quay = null; } labels.forEach((t) => t.el.remove()); labels.clear(); spots = []; group.visible = !!b; if (b) { place(); shaped = shapeSig(); survey(); } },
    // after a change of who lives there, or of their fields
    look() { groundAt = 0; },
    // a picture of this moment · chosen: somebody picked out · me: the one you walk as, who isn't there twice → { near: whether anything moves in sight, laid: the ground was changed }
    draw(now, camera, size, { chosen = null, calm = false, me = '' } = {}) {
      const life = keeper?.life; if (!b || !life) return { near: false, laid: false }; if (!calm) place(); let laid = false;
      eye.copy(camera.position); eye.set((eye.x - b.x) / m, (eye.y - h0 * near.flat) / m, (eye.z - b.z) / m); const off = eye.length(), halt = !!life.halt, dt = halt ? 0 : Math.min(0.1, (now - was) / 1000); if (halt) late += now - was; was = now; // (halt: the town is paused, and everybody stays as they are)
      group.visible = off < 2600; if (!group.visible) { crowd.begin(); crowd.end(); api.write([], camera, size, null); return { near: false, laid: false }; }
      if (now - lookedAt > 700) { lookedAt = now; const s = shapeSig(), now2 = s === shaped && measure(near, b, back); if (s !== shaped || (now2?.sig || '') !== (quay?.sig || '')) { shaped = s; survey(); } }
      if (now - groundAt > 700) { groundAt = now; const sum = [...life.fields, ...life.pens].map((f) => [[0, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([i, j]) => Math.round(high(...at(f.x + i * f.w * 0.5, f.y + j * f.d * 0.5)) * 20)).join()).join('|'); ground = `${b.x}|${b.z}|${a}|${k}|${sum}`; laid = farm.lay(life, off < 160, ground); if (works.lay(life, `${b.x}|${b.z}|${a}|${k}|${h0}`)) laid = true; }
      if (eye.distanceTo(eye0) > 0.02) { quietAt = now; eye0.copy(eye); }
      const t = (now - late) / 1000; crowd.begin(); spots = []; const people = [];
      if (off < SIGHT + 200) for (const p of life.people) {
        const sails = isAboard(life, p.id), deck = sails && harbour.aboard(sails); if (p.id !== me && seaBound(lookOf(p.id).a)) { if (!poolHere()) { seen.delete(p.id); continue; } const L = lookOf(p.id), q = seen.get(p.id)?.gone !== undefined ? seen.get(p.id) : { x: pool.x, z: pool.z, face: 0, u: 0 }; seen.set(p.id, q); const pose = swim(q, L, t, calm ? 0 : dt), far = Math.hypot(q.x - eye.x, q.z - eye.z); if (far < SIGHT) people.push({ p, L, q, far, y: q.y, swims: pose }); continue; }
        if (p.id === me || (sails ? !deck : p.act?.in && p.act.there)) { seen.delete(p.id); continue; } const L = lookOf(p.id), [x, z] = deck ? [deck.x, deck.z] : at(p.x, p.y), far = Math.hypot(x - eye.x, z - eye.z); if (far > SIGHT) continue; let q = seen.get(p.id); const yaw = deck ? deck.face : p.face - a; if (!q) seen.set(p.id, q = { x, z, face: yaw, u: L.seed, pace: 0, way: '', since: 0, from: null, last: null });
        const gone = Math.hypot(x - q.x, z - q.z), v2 = dt > 0 ? gone / dt : 0; q.x = x; q.z = z; q.pace += (Math.min(7, v2) - q.pace) * Math.min(1, dt * 6); if (gone) q.u = onward(q.u, Math.min(gone, 0.35), Math.max(0.5, q.pace), L.L.leg); q.face = turnBy(q.face, yaw, Math.min(1, dt * 7)); const boards = deck ? null : harbour.deck(p.x, p.y), y = deck ? deck.y : boards !== null ? boards : harbour.port && quay.wet(p.x, p.y) ? harbour.floor : high(x, z) + 0.09; q.y = deck || q.y === undefined ? y : q.y + (y - q.y) * Math.min(1, dt * 9); people.push({ p, L, q, far, y: q.y, deck });
      }
      people.sort((u, w) => u.far - w.far); const heads = new Map(people.filter((o) => o.far < 45).map((o) => [o.p.id, [o.q.x, o.y + o.L.L.tall * 0.92, o.q.z]])); { const g = high(eye.x, eye.z); if (eye.y - g < 3.2) heads.set(YOU, [eye.x, eye.y, eye.z]); } let fine = byDetail(0, 2, 4), worn = 0; next = (next + 1) % Math.max(1, dressed); moves = false; // (skirts and robes of those close by fall anew one after the other)
      for (const { p, L, q, far, y, deck, swims } of people) {
        const act = deck ? (life.boat?.p === p.id && life.boat.q === 'fish' ? 'fish' : 'stand') : poseOfAct(p), way = act === 'walk' && q.pace < 0.12 ? 'stand' : act === 'carry' && q.pace < 0.12 ? 'hold' : act; if (way === 'walk' || way === 'carry') moves = true; if (way !== q.way) { q.from = q.way ? q.last : null; q.way = way; q.since = 0; } q.since += dt; if (swims) moves = true; const pose = swims ? { ...swims.joints, free: true, lift: swims.stand.lift, ahead: swims.stand.z } : between(q.from, folkPose(way, calm ? 0 : t, L.seed, q.u, Math.max(0.5, q.pace), L.L.leg), Math.min(1, q.since / 0.35)); q.last = pose; let f = figures.get(p.id);
        // whom they look at, and what shows on their faces
        let body = pose, face = null; const saw = far < 45 && L.L.tall ? heads.get(p.id) : null; if (saw) {
          const free = FREE.has(way) && !swims && !pose.spin, aim = (id) => { const o = heads.get(id); return o && id !== p.id ? aimAt(o[0] - saw[0], o[1] - saw[1], o[2] - saw[2], q.face) : null; }, near = []; if (free && !calm) for (const [id, o] of heads) { const d = Math.hypot(o[0] - saw[0], o[2] - saw[2]); if (id !== p.id && d < SEEN && aim(id)) near.push([d, id]); }
          const who = free && !calm ? heeded(t, L.seed, act === 'talk' ? p.chat?.id : null, near.sort((u, w) => u[0] - w[0]).map((o) => o[1])) : null, to = who ? aim(who) : null, turn = followWith(q.turn ||= createTurn(), to, dt, calm); body = turned(pose, turn);
          q.gaze = to ? heads.get(who) : null; q.feel = feelOf(p); q.mouth = act === 'talk' && !calm ? mouthAt(t, L.seed, Math.sin(t * 0.7 + L.seed * 40)) : 0; if (far < 26) face = (q.mind ||= createMind(L.seed * 97)).step(t, { feel: q.feel, mouth: q.mouth, aim: to && [to[0] - turn[0], to[1] - turn[1]], still: calm }); }
        const close = fine > 0 && !L.small && far < TRUE + (f ? 4 : 0); if (close) fine--; if (f && f.sig !== L.sig) { shut(p.id); f = null; }
        if (close && !f && now - quietAt > 600 && now - builtAt > 900) { try { const fig = buildFigure(L.a); fig.group.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } }); figures.set(p.id, f = { fig, sig: L.sig, faces: allFaces(fig.group), hands: { R: handFor({}, 'R'), L: handFor({}, 'L') }, grips: { R: handFor({ hands: { R: 'hold' } }, 'R'), L: handFor({ hands: { L: 'hold' } }, 'L') } }); group.add(fig.group); } catch (err) { console.error('This character could not be drawn', err); figures.set(p.id, f = { fig: null, sig: L.sig }); } builtAt = performance.now(); if (figures.size > 6) shut([...figures.keys()].find((id) => id !== p.id && !people.some((o) => o.p.id === id && o.far < TRUE)) || p.id); f = figures.get(p.id); } // (while the eye rests: making one takes a moment)
        let top = y + L.L.tall; if (f?.fig) { f.fig.group.visible = close; if (close) { const { tool: _t, lift: l1 = 0, spin = 0, seat: _s, side = 0, free: _f, ahead: _a, ...joints } = body, lift = swims ? 0 : l1, falls = f.fig.follow.length > 0 && worn++ === next; f.fig.set({ joints, hands: pose.tool === 'hoe' ? f.grips : f.hands, aim: { R: 0, L: 0 }, stand: swims ? swims.stand : { ...STAND, x: side } }, { quick: !falls }); f.fig.group.position.set(q.x, y + lift, q.z); for (const o of f.faces) { const m2 = o.userData.mind; m2.feel = q.feel || m2.feel; m2.mouth = q.mouth || 0; m2.notice = false; m2.look = q.gaze ? group.localToWorld((q.see ||= new THREE.Vector3()).set(...q.gaze)) : null; } f.fig.group.rotation.y = q.face + spin; if (pose.tool) { f.fig.group.updateWorldMatrix(true, true); crowd.tool(pose.tool, group.worldToLocal(f.fig.sockets.rightHand.getWorldPosition(v)), q.face, 1, group.worldToLocal(f.fig.sockets.leftHand.getWorldPosition(held))); } if (pose.seat) crowd.stool(q.x, y, q.z, f.fig.joints.pelvis.position.y - 0.1); } }
        if (!close || !f?.fig) top = crowd.draw(L.L, body, q.x, y, q.z, q.face, face); if (!deck && !swims) crowd.shadow(q.x, y, q.z, 0.36 * L.L.scale, 1, 0); spots.push({ p, id: p.id, x: q.x, y, z: q.z, top, far, name: L.name, icon: iconOf(p) });
      }
      if (off < 2600 && harbour.draw(life, calm ? 0 : t, dt)) moves = true; dressed = worn; const off2 = people.find((o) => o.p.act?.k === 'trek' && !o.p.act.there && life.trade?.out?.p === o.p.id); works.cart(off2 ? { x: off2.q.x, z: off2.q.z, face: off2.q.face } : null);
      for (const [id, f] of figures) if (f.fig && !people.some((o) => o.p.id === id)) f.fig.group.visible = false;
      farm.herd(life, calm ? 0 : t, eye, crowd.shadow); crowd.end(); api.write(spots, camera, size, chosen); return { near: !halt && ((off < 900 && (people.length > 0 || life.beasts.length > 0)) || (moves && off < 2600)), laid };
    },
    // where a spot in the town is on the screen, 0–1 → [x, y, whether it is before the eye]
    on(x, y, z, camera) { v.set(b.x + x * m, h0 * near.flat + y * m, b.z + z * m).project(camera); return [(v.x + 1) / 2, (1 - v.y) / 2, v.z < 1]; },
    // names over those close enough to read, the nearest first
    write(list, camera, [w, h], chosen) {
      const up = new Set(), taken = [], reach = 2 * Math.tan((camera.fov * DEG) / 2), solid = keeper?.town?.solid, from = b ? back(eye.x, eye.z) : null; for (const s of list) { const mine = s.id === chosen, hidden = eye.y < 12 && solid && !sees(solid, from, [s.p.x, s.p.y]), px = ((s.top - s.y) * h) / (Math.max(0.1, s.far) * reach); if (!mine && (up.size > 13 || px < 24 || hidden)) continue; const [x, y, on] = api.on(s.x, s.top + 0.22, s.z, camera); if (!on || x < -0.05 || x > 1.05 || y < 0 || y > 1.05) continue; const X = x * w, Y = y * h; if (!mine && taken.some(([p, q]) => Math.abs(p - X) < 76 && Math.abs(q - Y) < 20)) continue; taken.push([X, Y]); up.add(s.id); const t = tagFor(s.id); if (t.i.textContent !== s.icon) t.i.textContent = s.icon; if (t.s.textContent !== s.name) t.s.textContent = s.name; t.el.style.outline = mine ? '2px solid hsl(var(--primary))' : ''; t.el.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`; t.el.style.visibility = 'visible'; }
      for (const [id, t] of labels) if (!up.has(id) && t.el.style.visibility !== 'hidden') t.el.style.visibility = 'hidden';
    },
    // somebody under the pointer: x, y in the picture, in dots · → { id, far (metres) } or null
    pick(x, y, camera, [w, h]) { let best = null; if (!b || !group.visible) return null; const reach = 2 * Math.tan((camera.fov * DEG) / 2); for (const s of spots) { const [px, py, on] = api.on(s.x, (s.y + s.top) / 2, s.z, camera); if (!on) continue; const tall = ((s.top - s.y) * h) / (Math.max(0.1, s.far) * reach), dx = Math.abs(px * w - x), dy = Math.abs(py * h - y); if (dx > Math.max(11, tall * 0.28) || dy > Math.max(13, tall * 0.58)) continue; if (!best || s.far < best.far) best = { id: s.id, far: s.far }; } return best; },
    // a spot of the table (the map as drawn) on the town's own map, in metres, and somewhere free for a field or a paddock
    spot: (x, z) => back((x - b.x) / m, (z - b.z) / m),
    where(id) { const sea = keeper?.life && isAboard(keeper.life, id), seen = b && (id === 'port:ship' || id === 'port:boat' ? harbour.where(id.slice(5)) : sea ? harbour.where(sea) : null); if (seen) return { x: b.x + seen.x * m, z: b.z + seen.z * m }; if (b && id.startsWith('port') && keeper?.life?.port) { const [x, z] = at(...keeper.life.port.stack); return { x: b.x + x * m, z: b.z + z * m }; } const sw = b && swimmer(id); if (sw) return { x: b.x + sw.x * m, z: b.z + sw.z * m }; const p = keeper?.life?.people.find((q) => q.id === id), s = p || keeper?.life?.fields.find((q) => q.id === id) || keeper?.life?.pens.find((q) => q.id === id) || keeper?.life?.works.find((q) => q.id === id); if (!s || !b) return null; const [x, z] = at(s.x, s.y); return { x: b.x + x * m, z: b.z + z * m }; },
    fits(x, y, w, d) { let low = Infinity, top = -Infinity; for (const [i, j] of [[0, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const [X, Z] = at(x + (i * w) / 2, y + (j * d) / 2); if (raw(X, Z) <= SEA) return false; const q = high(X, Z); low = Math.min(low, q); top = Math.max(top, q); } return top - low < Math.hypot(w, d) * 0.32; },
    room(w, d, but = '') { const life = keeper?.life, taken = life ? [...life.fields, ...life.pens, ...life.works].filter((q) => q.id !== but) : [], t = keeper.town.firm || keeper.town; return roomFor(t, taken, w, d, (x, y) => api.fits(x, y, w, d)) || roomFor(t, taken, w, d, (x, y) => !wet(x, y)); },
    // whether a field or a paddock can be w by d metres where it is
    grows(f, w, d) { const life = keeper?.life, t = keeper?.town?.firm || keeper?.town; if (!life || !t || !api.fits(f.x, f.y, w, d)) return false; return [...life.fields, ...life.pens, ...life.works].every((q) => q === f || Math.abs(q.x - f.x) > (q.w + w) / 2 + 0.8 || Math.abs(q.y - f.y) > (q.d + d) / 2 + 0.8) && t.solid.every((s) => { const r = s.r || Math.min(s.w, s.d) / 2; return Math.hypot(Math.max(0, Math.abs(s.x - f.x) - w / 2), Math.max(0, Math.abs(s.y - f.y) - d / 2)) > r + 0.4; }); },
    // the field or paddock one stands in, or leans on the fence of → { of: 'farm' | 'herd', f } or null (x, z: on the table)
    plot(x, z) { const life = keeper?.life; if (!b || !life) return null; const [px, py] = api.spot(x, z), hit = (list, by) => list.map((f) => [f, Math.max(Math.abs(f.x - px) - f.w / 2, Math.abs(f.y - py) - f.d / 2)]).filter((q) => q[1] < by).sort((p, q) => p[1] - q[1])[0]; const f = hit(life.fields, 0.8), p = hit(life.pens, 1.3); return f && (!p || f[1] <= p[1]) ? { of: 'farm', f: f[0] } : p ? { of: 'herd', f: p[0] } : null; },
    // the ground they take up, where no trees grow
    cover() { const life = keeper?.life; return !b || !life ? [] : [...life.fields, ...life.pens, ...life.works].flatMap((f) => [-0.27, 0.27].map((u) => { const [x, z] = at(f.x + u * f.w, f.y); return { x: b.x + x * m, z: b.z + z * m, r: Math.hypot(f.w * 0.25, f.d * 0.5) * 1.08 * b.s }; })); },
    dispose() { api.show(null); layer.remove(group); crowd.dispose(); farm.dispose(); works.dispose(); harbour.dispose(); },
  };
  group.visible = false; return api;
}
