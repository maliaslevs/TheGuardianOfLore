import * as THREE from 'three';
import { livingBeast } from '@/lib/beasts/living';
import { readyOf } from '@/lib/beasts/ready';
import { creatureOf, livingCreature } from '@/lib/creature/living';
import { createRoamer } from '@/lib/creature/roam';
import { TAME, tameAsset } from '@/lib/creature/tame';
import { byDetail } from '@/lib/detailSetting';
import { lookOf } from '@/lib/sea/cards';
import { people } from './person';

// A living creature in a room: it wanders about its place, stays there, or goes where you go. The piece is
//   { i, k: 'creature', who, n, p: its place, r, s, wy: 'stay' | 'follow' (it wanders about without), fa: how far it goes, metres, ac: what it does where it stays, cs: { m0: '#…' } its own colours, o: what it opens, if not its card }
//   who: 's:' and a species card's id, 'm:' and the id of an uploaded model, 'a:' and one of the app's own animals (see creature/tame.js), or 'b:' and one the creature maker begins with (see beasts/ready.js)
export const CREATURE = 'creature', MOST_CREATURES = 8, FAR = 4, USUAL_LONG = 1.2;
export const WAYS = [['roam', 'Wanders about'], ['stay', 'Stays in its place'], ['follow', 'Follows you']];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { hypot, min, max, sin, cos } = Math;

// ── who there is ──  the cards are told by hooks/useCreatures.js; the uploads come with the characters (see person.js)
let zoo = { cards: new Map(), ready: false };
export const creatures = () => zoo;
export const tellCreatures = (next) => { zoo = { ...zoo, ...next }; };
export const speciesOf = (it) => (it.who?.startsWith('s:') ? zoo.cards.get(it.who.slice(2)) || null : null);
const uploadOf = (id) => people().assets.find((x) => x.id === id) || null;
export const creatureName = (it) => speciesOf(it)?.title || (it.who?.startsWith('a:') ? TAME[it.who.slice(2)]?.[0] : it.who?.startsWith('b:') ? readyOf(it.who.slice(2))?.name : '') || it.n || (it.who?.startsWith('m:') ? uploadOf(it.who.slice(2))?.name : '') || 'Creature';
// → { asset, long: metres, paint } what it is made of, { beast: its spec, long: metres, or 0 as it was made } from the creature maker, or { lost: why it can't be shown } ('' while that is not known yet)
export function madeOf(it) {
  const [kind, id] = [it.who?.slice(0, 1), it.who?.slice(2)]; if (kind === 'a') { const asset = tameAsset(id); return asset ? { asset, long: asset.long } : { lost: 'This animal is not in the app any more.' }; }
  if (kind === 'b') { const r = readyOf(id); return r ? { beast: r.spec, long: 0 } : { lost: 'This creature is not in the app any more.' }; }
  if (kind === 'm') { const asset = uploadOf(id); return asset ? { asset, long: USUAL_LONG } : { lost: people().ready ? 'This 3D model has been deleted.' : '' }; }
  const card = speciesOf(it), L = card && lookOf(card); if (!card) return { lost: zoo.ready ? 'This creature’s species card no longer exists.' : '' }; if (L?.beast) return { beast: L.beast, long: L.long || 0 }; if (!L?.alive) return { lost: 'This species has no 3D body that comes to life any more. Give it one on its species card.' };
  const asset = uploadOf(L.look.slice(6)); return asset ? { asset, long: L.long || 1.5, paint: L.paint } : { lost: people().ready ? 'The 3D model of this species has been deleted.' : '' };
}
export const creatureLook = (it) => { const m = madeOf(it); return m.beast ? `creature beast ${m.long} ${JSON.stringify(m.beast)}` : m.asset ? `creature ${m.asset.id} ${m.asset.file_uri || ''} ${m.asset.joints || ''} ${m.asset.pieces || ''} ${m.long} ${JSON.stringify(m.paint || 0)}` : `creature ${it.who} ${m.lost || 'waiting'}`; };
export const CREATURE_SPACE = (it) => { const l = (it && madeOf(it).long) || 0.8; return new THREE.Box3(V(-l * 0.16, 0, -l / 2), V(l * 0.16, l * 0.6, l / 2)); }; // (until it is there)

const unseen = new THREE.MeshBasicMaterial({ visible: false }), seedOf = (s) => [...String(s)].reduce((q, c) => (q * 31 + c.charCodeAt(0)) % 9973, 7) / 97;
// a creature that casts and catches shadows, and is left alone by everything that is about furniture
const born = async (m, s, seed) => { const c = m.beast ? await livingBeast(m.beast, { long: m.long, metre: m.long * s, fine: byDetail(0.55, 0.8, 1), shells: byDetail(4, 8, 13), seed }) : await livingCreature(m.asset, { set: creatureOf(m.asset), long: m.long, metre: m.long * s, paint: m.paint, seed }); if (m.beast && s !== 1) c.grow(c.long * s); c.object.traverse((o) => { o.userData.person = true; if (o.isMesh) { if (!m.beast) o.castShadow = true; o.receiveShadow = true; } }); return c; }; // (the layers of a fur cast none)
const settle = (c, act) => { for (let i = 0; i < 24; i++) c.step(0.12, { act: c.acts.includes(act) ? act : c.acts[0], speed: 0 }); };

// It in the body of a piece.
//   room: the engine's · ways: { ground(x, z), canStep(a, b), blocks() } of the furniture · onReady(box) · onFail(words)
//   → { pose(), step(dt, { still, home, eye }) → 'moving' when its shadow has to follow it, stick: the simple shape, box(): where it is now, seen from its place, block: what one walks round, drop() }
export function createBeast({ it: first, body, room, ways, alive, onReady, onFail }) {
  let it = first, c = null, gone = false, walker = null, press = 0, was = '', frame = 0, homeKey = '', frozen = false; const m = madeOf(it), inner = new THREE.Group(), stick = new THREE.Mesh(new THREE.BufferGeometry(), unseen), S = () => it.s || 1; stick.userData.loose = true; stick.name = 'stick'; inner.add(stick); body.add(inner);
  const raw = CREATURE_SPACE(), block = { x: it.p[0], z: it.p[2], r: 0 }, seed = seedOf(it.i); let R = 0.3, wide = 0.3;
  // how far something round and so wide (r) would be in a wall or a piece of furniture there
  const inWay = (px, pz, y, r, less = 1) => {
    if (room.ship.free) return !room.ship.free(px, pz, y, r) ? 9 : y > 1 ? 0 : ways.blocks().reduce((n, b) => { if (b === block || b.r === 0) return n; const q = r * less; if (!b.w) return max(n, b.r + q - hypot(px - b.x, pz - b.z)); const C = cos(b.a), N = sin(b.a), u = (px - b.x) * C - (pz - b.z) * N, v = (px - b.x) * N + (pz - b.z) * C; return max(n, min(b.w + q - Math.abs(u), b.d + q - Math.abs(v))); }, 0); // (the hall between the universes: many floors, one over another)
    const had = block.r; block.r = 0; const tight = (qx, qz) => { const q = room.clear(qx, qz); return hypot(q.x - qx, q.z - qz); }; let t = tight(px, pz); const e = r - 0.22; if (e > 0.08) for (let i = 0; i < 6 && t < 0.6; i++) t = max(t, tight(px + sin(i * 1.047) * e, pz + cos(i * 1.047) * e)); block.r = had; return t;
  };
  const free = (x, z, y, from) => { // (where it is too narrow already, it may still go where there is more room)
    const me = room.me, d = hypot(me.x - x, me.z - z); if (d < R + 0.32 && d < hypot(me.x - from.x, me.z - from.z) && Math.abs(room.state().y - y) < 1.5) return false; // (not onto your feet)
    const hall = room.ship.free, less = hall ? 0.6 : 1, t = inWay(x, z, y, R, less); return (t < (hall ? 0.01 : 0.03) || t < inWay(from.x, from.z, y, R, less) - 1e-4) && (hall || (!room.ship.poolAt?.(x, z) === !room.ship.poolAt?.(from.x, from.z) && ways.canStep(from, { x, z }))); // (what lives in a pool stays in it, and the others stay out)
  };
  const stand = (x, z, y) => inWay(x, z, y, min(1.4, (c.size.z * S()) / 2)) < 0.05;
  const settings = () => { const high = room.ship.high || 2.7, span = max(c.size.x, c.size.z) * S(), roomy = high > 5; return { way: it.wy || 'roam', far: max(0.5, it.fa ?? FAR), home: { x: it.p[0], z: it.p[2], y: it.p[1], yaw: it.r || 0 }, long: c.size.z * S(), sky: span < (roomy ? 5 : 1.5) ? max(0, min(6, high - c.size.y * S() - 0.7)) : 0, hang: min(1.1, high * 0.35) }; };
  let dyed = ''; const dye = () => { const key = JSON.stringify(it.cs || 0); if (key !== dyed) { dyed = key; c.dye({ ...m.paint, ...it.cs }); } };
  const measure = () => { wide = max(0.12, (c.size.x * S()) / 2); R = min(0.9, max(0.2, (min(wide, c.J.radius ? c.J.radius * c.long * S() * 1.6 : wide) + (c.size.z * S()) / 2) / 2)); block.r = c.size.y * S() > 0.35 ? R + 0.12 : 0; block.usual = block.r; };
  const put = () => { // where it is, seen from its place
    const [px, py, pz] = it.p, r = -(it.r || 0), k = S(), dx = walker.x - px, dz = walker.z - pz; inner.position.set((dx * cos(r) + dz * sin(r)) / k, (walker.y - py) / k, (-dx * sin(r) + dz * cos(r)) / k); inner.rotation.set(-walker.lean, walker.yaw + r, 0, 'YXZ'); block.x = walker.x; block.z = walker.z;
  };
  if (m.asset || m.beast) born(m, S(), seed).then((made) => {
    if (gone || !alive()) { made.free(); return; } c = made; inner.add(c.object); raw.copy(c.box); stick.geometry.dispose(); stick.geometry = new THREE.BoxGeometry(...raw.getSize(V()).toArray()).translate(...raw.getCenter(V()).toArray()); measure(); dye();
    walker = createRoamer({ acts: c.acts, usual: (a) => c.usual(a), seed, can: free, stand, floor: (x, z, y) => room.ship.levelOf?.(y) ?? ways.ground(x, z), ...settings() }); homeKey = JSON.stringify([it.p, it.r]); put(); settle(c, it.ac || 'stand'); onReady(raw.clone());
  }).catch((err) => { console.error('A creature could not be made', err); onFail('No creature could be made out of this 3D model. It needs one body with legs, wings, fins or a long back.'); }); else if (m.lost) onFail(m.lost);
  const body2 = { get size() { return { y: c.size.y * S() }; }, step: (dt, o) => c.step(dt, o) * S() };
  return {
    stick, block, rig: () => null, stiff: null, roams: true, get there() { return !!c; }, get acts() { return c?.acts || []; }, get hues() { return (c?.hues || []).map((h, i) => ({ at: h.key, name: h.key, hex: m.paint?.[h.key] || h.hex, word: h.part, follows: false, area: 1 - i / 1000 })); }, get long() { return m.long || c?.long || USUAL_LONG; }, get walker() { return walker; },
    // the piece was changed: another place, size or habit
    pose(_ps, _now, next) { if (!next) return; const grown = (next.s || 1) !== S(); it = next; if (!c) return; dye(); if (grown) { c.grow(c.long * S()); measure(); } const key = JSON.stringify([it.p, it.r]); walker.set({ ...settings(), jump: key !== homeKey }); if (key !== homeKey) walker.rest(); homeKey = key; put(); was = ''; },
    step(dt, { still = false, home = false, eye = null } = {}) {
      if (!c) return false; frame++; const state = still ? 'still' : home ? 'home' : 'free', anew = state !== was; was = state;
      if (state !== 'free') { if (anew) { walker.rest(); put(); frozen = false; } if (still) { if (!frozen) { settle(c, it.ac || 'stand'); frozen = true; return 'there'; } return false; } c.step(dt, { act: c.acts.includes(it.ac) ? it.ac : c.acts.includes('stand') ? 'stand' : c.acts[0], speed: 0 }); return anew ? 'there' : frame % 8 ? false : 'moving'; }
      if (it.wy === 'stay' && it.ac && c.acts.includes(it.ac)) { c.step(dt, { act: it.ac, speed: 0 }); return frame % 8 ? false : 'moving'; }
      walker.step(dt, body2, eye); put(); const near = eye ? hypot(eye.x - walker.x, eye.z - walker.z) : 9; press = near < block.usual + 0.1 ? press + dt : 0; if (press > 0.8) block.r = 0; else if (near > block.usual + 0.25) block.r = block.usual; // (one can always get past it)
      return frame % (walker.moved ? 2 : 8) ? false : 'moving';
    },
    box() { const b = new THREE.Box3(), v = V(), a = inner.rotation.y, C = cos(a), N = sin(a), P = inner.position; for (const x of [raw.min.x, raw.max.x]) for (const z of [raw.min.z, raw.max.z]) for (const y of [raw.min.y, raw.max.y]) b.expandByPoint(v.set(P.x + x * C + z * N, P.y + y, P.z - x * N + z * C)); return b; }, inner,
    drop() { gone = true; stick.geometry.dispose(); c?.free(); c = null; },
  };
}
// the same in a room seen from another one: it stands where it lives
export function farBeast(it, body, alive, onReady) {
  const m = madeOf(it); let c = null, gone = false; if (m.asset || m.beast) born(m, it.s || 1, seedOf(it.i)).then((made) => { if (gone || !alive()) { made.free(); return; } c = made; settle(c, it.ac || 'stand'); body.add(c.object); onReady(); }).catch((err) => console.warn('A creature in another room could not be made', err));
  return { free() { gone = true; c?.free(); c = null; } };
}
