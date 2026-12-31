import * as THREE from 'three';
import { makePerson } from '@/lib/character/makePerson';
import { onward } from '@/lib/character/rig/gait';
import { gaitOf, legOf, upright } from '@/lib/character/walker';
import { blendPoses, poseOf, withPose } from '@/lib/character/rig/pose';
import { byDetail } from '@/lib/detailSetting';
import { folkPose } from '@/lib/landscape/folkPoses';
import { createTurn, followWith, heeded, turned as headed } from '@/lib/expression/attention';
import { aimAt, mouthAt } from '@/lib/expression/mind';
import { CALM } from '@/lib/expression/feelings';
import { allFaces } from '@/lib/character/face/alive';
import { handsFree } from '@/lib/character/heldThings';
import { createWays } from '@/lib/life/way';
import { asPosed, rodsOf, seated } from './decor/person';
import { makeThing } from './use/things';

// The townspeople who are in this room just now: they come in by its doors, walk to what they are here for, sit, eat, work, read or sleep there, and leave again.
//   room: the running room (see engine.js) · parent: what they are drawn in · area: { inside(x, z), box: [x0, z0, x1, z1] } in metres
//   → { tell(list, taken), refit(): the furniture has moved, update(dt, still), touched(raycaster), where(id), count, drop() }
//   list: [{ id, name, sig: changes when they look different, look, small, piece, n, how: 'sit' | 'lie' | 'stand', act, job, chat: whom they talk with, from: the way they come in by, or null when they were here already }]
//   whoever isn't in the list any more leaves: gone: Map(id → the way they go out by)
const { PI, sin, cos, atan2, hypot, min, max, abs, exp, floor } = Math, TAU = PI * 2, U = 0.2, SPEED = 1.15, UP = new THREE.Vector3(0, 1, 0), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const turned = (a, b, k) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; else if (d < -PI) d += TAU; return a + d * k; }, smooth = (t) => t * t * (3 - 2 * t), seedOf = (id) => [...id].reduce((q, c) => (q * 31 + c.charCodeAt(0)) % 997, 7) / 997;
const ARMS = ['upperArm_R', 'lowerArm_R', 'hand_R', 'upperArm_L', 'lowerArm_L', 'hand_L'], RIGHT = ARMS.slice(0, 3), plus = (a = [0, 0, 0], b = [0, 0, 0]) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
// A blanket over somebody who lies: from the chest to past the feet it lies on the highest point of the body beneath it, and flat on the bed beside it.
//   tops: [x, y, z] of every point of the body, z from the chest to the feet · wide, long: in metres
const quilt = (hue, tops, wide, long) => {
  const G = 0.03, nx = Math.ceil(wide / G), nz = Math.ceil(long / G), W = nx + 1, H = nz + 1; let high = new Float32Array(W * H).fill(0.012);
  for (const [x, y, z] of tops) { const i = Math.round((x + wide / 2) / G), k = Math.round(z / G); if (i > 0 && i < nx && k >= 0 && k < nz) high[k * W + i] = max(high[k * W + i], y); }
  const near = (f) => { const out = new Float32Array(W * H); for (let k = 0; k < H; k++) for (let i = 0; i < W; i++) out[k * W + i] = f(i, k); high = out; }, at = (i, k) => high[max(0, min(nz, k)) * W + max(0, min(nx, i))];
  const least = (() => { let q = null; for (let n = 0; n < 2; n++) near((i, k) => { let m = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) m = max(m, at(i + a, k + b)); return m; }); q = high; return q; })(); // (it is stretched between the legs, not pressed into them)
  for (let n = 0; n < 7; n++) near((i, k) => max(least[max(0, min(nz, k)) * W + max(0, min(nx, i))] * 0.97, (at(i, k) * 2 + at(i - 1, k) + at(i + 1, k) + at(i, k - 1) + at(i, k + 1)) / 6)); for (let n = 0; n < 2; n++) near((i, k) => (at(i, k) * 2 + at(i - 1, k) + at(i + 1, k) + at(i, k - 1) + at(i, k + 1)) / 6);
  const g = new THREE.PlaneGeometry(wide, long, nx, nz).rotateX(-PI / 2).translate(0, 0, long / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = high[i]; p.setY(i, y + 0.02 + (sin(z * 9 + x * 14) * 0.004 + sin(x * 31 - z * 5) * 0.0025) * (0.5 + min(1, y * 5)) + (z < 0.07 ? sin((z / 0.07) * PI) * 0.016 : 0)); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: hue, roughness: 0.96, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; return m;
};
export const mostHere = () => byDetail(5, 9, 14);

export function createIndoorFolk({ room, parent, area, assets = () => [] }) {
  const root = new THREE.Group(); root.name = 'indoor folk'; parent.add(root); const folk = new Map(); let ways = null, dead = false, making = false, rest = 0, turn = 0, steps = 0, taken = new Set(), clockT = 0;
  const D = () => room.decor, ground = (x, z, it) => D()?.ground?.(x, z, it) || 0;
  const open = (x, z) => { if (!area.inside(x, z) || room.ship?.poolAt?.(x, z)) return false; const c = room.clear(x, z); return hypot(c.x - x, c.z - z) < 0.03; };
  const paths = () => (ways ||= createWays({ solid: [], streets: [], box: area.box.map((v, i) => (v / U) + (i < 2 ? 6 : -6)) }, { wet: (x, y) => !open(x * U, y * U), most: 60000 })); // (its cells are never finer than one of its units)
  const stand = (x, z) => { const [a, b] = paths().stand(x / U, z / U); return [a * U, b * U]; };
  const sightly = (w, a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l * 2); for (let i = 1; i < n; i++) if (!w.open(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };
  const route = (from, to) => { const w = paths(), pts = [[from[0] / U, from[1] / U], ...w.find(from[0] / U, from[1] / U, to[0] / U, to[1] / U)], out = []; for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && !sightly(w, pts[i], pts[j])) j--; out.push([pts[j][0] * U, pts[j][1] * U]); i = j; } return out; };
  const busyAt = (me, x, z, r = 0.6) => [...folk.values()].some((f) => f !== me && f.spot && hypot(f.spot.x - x, f.spot.z - z) < r);

  // ── where exactly ──
  // in front of a piece, or behind a counter; facing it
  const beside = (f) => {
    const P = D()?.part(f.want.piece); if (!P) return null; const [px, , pz] = P.it.p, r = P.it.r || 0, w = P.size.x / 2, d = P.size.z / 2, k = f.want.n, behind = /bar$|counter|stall/.test(P.it.q || P.it.k || ''), across = P.put === 'wall' ? d * 2 : d; let best = null;
    for (const [side, cost] of [[0, behind ? 0.3 : 0], [2, behind ? 0 : 0.5], [1, 0.4], [3, 0.4]]) for (const u of [0, 0.62, -0.62, 1.24, -1.24]) {
      const long = side % 2 ? d : w, off = (side % 2 ? w : across) + 0.34; if (abs(u) > max(0, long - 0.2)) continue; const a = r + (side * PI) / 2, x = px + sin(a) * off + cos(a) * u, z = pz + cos(a) * off - sin(a) * u; const [sx, sz] = open(x, z) ? [x, z] : stand(x, z), miss = hypot(sx - x, sz - z); if (miss > 0.7 || busyAt(f, sx, sz)) continue;
      const score = cost + miss * 2 + abs(abs(u) - (k ? 0.62 : 0)) * 0.2; if (!best || score < best.score) best = { score, x: sx, z: sz, yaw: atan2(px + cos(a) * u - sx, pz - sin(a) * u - sz) };
    } return best && { ...best, y: ground(best.x, best.z), pose: null, stand: [best.x, best.z] };
  };
  const onSeat = (f) => {
    const id = f.want.piece, P = D()?.part(id), using = room.using; if (!P || !using?.seatFor || !f.man || f.man.stiff) return null; const { it, size } = P, r = it.r || 0, lie = f.want.how === 'lie'; let s = null;
    if (lie) { s = using.seatFor(id, V(...it.p)); if (s?.lie) s = { ...s, p: s.p.clone().addScaledVector(s.dir, -0.1) }; if (s?.lie && min(size.x, size.z) >= 1.25) { const o = V(-s.dir.z, 0, s.dir.x).multiplyScalar(min(size.x, size.z) * 0.24 * (f.want.n ? 1 : -1)); s = { ...s, p: s.p.clone().add(o) }; } }
    else { const wide = max(0, size.x / 2 - 0.28), all = []; for (const u of [0, 0.5, -0.5, 1, -1]) { const q = using.seatFor(id, V(it.p[0] + cos(r) * wide * u, it.p[1] + 0.5, it.p[2] - sin(r) * wide * u)); if (q && !q.lie && !all.some((o) => hypot(o.p.x - q.p.x, o.p.z - q.p.z) < 0.5)) all.push(q); } const low = min(...all.map((q) => q.p.y)), ok = all.filter((q) => q.p.y < low + 0.1); s = ok[f.want.n % (ok.length || 1)]; if (s && f.want.n >= ok.length && busyAt(f, s.p.x, s.p.z, 0.4)) s = null; }
    if (!s) return null; const got = seated({ a: f.base, s: f.size }, f.man.rig, s, max(ground(s.p.x, s.p.z, it), s.rest ?? -99), lie ? { pose: 'lieback' } : f.want.act === 'sleep' ? null : s.how === 'grand' ? { pose: 'throne' } : null); if (!got) return null;
    const [ex, ez] = lie ? [s.p.x + (s.dir.z || 0) * (size.x / 2 + 0.3), s.p.z - (s.dir.x || 0) * (size.x / 2 + 0.3)] : [s.p.x - sin(s.yaw) * 0.62, s.p.z - cos(s.yaw) * 0.62];
    const pose = poseOf(asPosed(f.base, got.ps)); if (lie) tuck(pose); return { x: got.p[0], y: got.p[1], z: got.p[2], yaw: got.r, pose, lie, wide: lie ? min(0.86, min(size.x, size.z) - 0.05) : 0, end: lie ? footOf(P, s.dir) : 0, stand: open(ex, ez) ? [ex, ez] : stand(ex, ez) };
  };
  const footOf = ({ it, box, size }, dir) => { const r = it.r || 0, k = it.s || 1, x = ((box.min.x + box.max.x) / 2) * k, z = ((box.min.z + box.max.z) / 2) * k; return (it.p[0] + x * cos(r) + z * sin(r)) * dir.x + (it.p[2] - x * sin(r) + z * cos(r)) * dir.z + max(size.x, size.z) / 2 - 0.09; }; // how far a bed reaches, along it
  const tuck = (p) => { for (const q of ['R', 'L']) { const u = p.joints[`upperArm_${q}`] || [0, 0, 0], l = p.joints[`lowerArm_${q}`] || [0, 0, 0]; p.joints[`upperArm_${q}`] = [u[0], u[1], u[2] * 0.3]; p.joints[`lowerArm_${q}`] = l.map((n) => n * 0.35); } return p; }; // (their arms close beside them)
  // somewhere free on the floor, towards the others who are about
  const about = (f) => {
    const [x0, z0, x1, z1] = area.box, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, h = f.seed * TAU; let at = null; for (let i = 0; i < 40 && !at; i++) { const a = h + i * 2.4, r = 0.75 + Math.sqrt(i) * 0.4, x = mx + cos(a) * r, z = mz + sin(a) * r; if (open(x, z) && !busyAt(f, x, z, 0.8)) at = [x, z]; } at ||= stand(mx, mz);
    const lying = f.want.how === 'lie', pose = lying && !f.man?.stiff ? poseOf({ ...f.base, ...withPose('lieback') }) : null; if (pose) tuck(pose); return { x: at[0], z: at[1], y: ground(...at), yaw: atan2(mx - at[0], mz - at[1]) + (hypot(mx - at[0], mz - at[1]) < 0.3 ? h : 0), pose, wide: 0.86, lie: lying, floor: lying, stand: at };
  };
  const settleOn = (f) => { f.spot = null; const { how, piece } = f.want, seat = piece && how !== 'stand' ? onSeat(f) : null; f.spot = seat || (piece && beside(f)) || about(f); f.poses = null; f.rods = null; };

  // ── what they do there ── the pose of a moment, over how they sit or stand
  const PROP = { tavern: 'mug', eat: 'bun', read: 'book', work: { smith: 'hammer', scholar: null } };
  const prop = (f, k) => { if (f.held?.k === k) return; if (f.held) { f.held.o.removeFromParent(); f.held.o.userData.free?.(); f.held = null; } if (!k) return; const o = makeThing(k); o.traverse((q) => { q.userData.person = true; if (q.isMesh) q.castShadow = true; }); f.held = { k, o }; (k === 'book' ? f.fig : f.man.rig.sockets?.rightHand || f.fig).add(o); };
  const poses = (f) => (f.poses ||= { read: poseOf({ ...f.base, ...withPose('read') }), drink: poseOf({ ...f.base, ...withPose('drink') }), write: poseOf({ ...f.base, ...withPose('write') }), pray: poseOf({ ...f.base, ...withPose('pray') }) });
  const moment = (f, t) => { const m = doing(f, t); return f.turn && !f.spot?.lie ? { ...m, joints: headed(m.joints, f.turn) } : m; };
  const doing = (f, t) => {
    const { act, job, chat } = f.want, sits = !!f.spot.pose, k = f.seed, base = f.spot.pose || f.idle; if (f.spot.lie) { const b = sin(t * 1.35 + k * 9) * 0.014; return { ...base, joints: { ...base.joints, chest: plus(base.joints.chest, [b, 0, 0]) } }; }
    const j = { ...base.joints }; let hands = base.hands; const P = poses(f), take = (from, ids) => { for (const id of ids) j[id] = from.joints[id] || [0, 0, 0]; }, calm = [sin(t * 0.21 + k * 11) * 0.03, sin(t * 0.31 + k * 30) * 0.22, 0];
    if (chat) { const q = folkPose('talk', t, k); if (!sits) for (const id of Object.keys(q)) { if (Array.isArray(q[id])) j[id] = q[id]; } else { const w = max(0, sin(t * 0.7 + k * 40)); j.lowerArm_R = plus(j.lowerArm_R, [-0.5 * w, 0.25 * w, 0]); j.head = plus(j.head, q.head); } return { ...base, joints: j }; }
    if (act === 'read') { take(P.read, [...ARMS, 'neck', 'head']); hands = P.read.hands; j.head = plus(j.head, [0, sin(t * 0.5 + k * 9) * 0.07, 0]); }
    else if (act === 'tavern' || act === 'eat') { const c = (t * (act === 'eat' ? 0.16 : 0.09) + k * 5) % 1, up = c < 0.32 ? smooth(min(1, min(c, 0.32 - c) / 0.1)) : 0, low = { upperArm_R: [-0.35, 0, -0.12], lowerArm_R: [-1.25, 0.25, 0], hand_R: [0, 0, 0] }; for (const id of RIGHT) j[id] = low[id].map((v, i) => v + ((P.drink.joints[id]?.[i] || 0) - v) * up); hands = { ...hands, R: P.drink.hands.R }; j.head = plus(j.head, [calm[0] - up * 0.1, calm[1] * (1 - up), 0]); }
    else if (act === 'pray') { take(P.pray, ARMS); hands = P.pray.hands; j.head = plus(P.pray.joints.head, [sin(t * 0.6 + k) * 0.03, 0, 0]); }
    else if (act === 'work' && sits) { if (job !== 'ruler') { take(P.write, ARMS); hands = P.write.hands; const w = sin(t * 5.2 + k * 9) * (sin(t * 0.7 + k) > -0.4 ? 1 : 0); j.hand_R = plus(j.hand_R, [w * 0.05, 0, w * 0.04]); j.head = plus(j.head, [0.24, sin(t * 0.4 + k) * 0.08, 0]); } else j.head = plus(j.head, calm); }
    else if (act === 'work' && f.want.piece) { const q = folkPose('craft', t, k); for (const id of Object.keys(q)) if (Array.isArray(q[id])) j[id] = q[id]; if (job === 'smith') hands = { ...hands, R: P.drink.hands.R }; }
    else { const q = folkPose(sits ? 'sit' : 'stand', t, k); if (sits) { j.head = plus(j.head, calm); j.chest = plus(j.chest, [sin(t * 1.1 + k * 9) * 0.012, 0, 0]); } else for (const id of ['pelvis', 'stomach', 'chest', 'neck', 'head', 'upperLeg_L', 'upperLeg_R', 'lowerLeg_L', 'lowerLeg_R', 'foot_L', 'foot_R']) j[id] = q[id] || j[id]; }
    return { ...base, joints: j, hands };
  };
  // over somebody who sleeps lies a blanket, up to the chest, and their eyes are shut
  const nod = (f, on) => {
    f.man.group.traverse((o) => { if (o.userData.express) o.userData.asleep = on; }); if (!on || f.man.stiff) { if (f.quilt) { f.quilt.removeFromParent(); f.quilt.geometry.dispose(); f.quilt.material.dispose(); f.quilt = null; } return; } if (f.quilt) return;
    const { rig } = f.man, c = rig.at('chest'), h = rig.at('head'), feet = rig.at('foot_R').add(rig.at('foot_L')).multiplyScalar(0.5), d = feet.clone().sub(h).setY(0).normalize(), o = c.clone().addScaledVector(d, -0.04).setY(0), v = V(), tops = []; let end = 0.6; f.fig.updateMatrixWorld(true); const back = f.fig.matrixWorld.clone().invert();
    f.man.group.traverse((q) => { if (!q.isMesh || !q.visible || !q.geometry.attributes.position) return; const n = q.geometry.attributes.position.count, step = n > 24000 ? 3 : n > 9000 ? 2 : 1, m = back.clone().multiply(q.matrixWorld); for (let i = 0; i < n; i += step) { q.getVertexPosition(i, v); v.applyMatrix4(m).sub(o); const z = v.x * d.x + v.z * d.z, x = v.x * d.z - v.z * d.x; if (z < 0 || abs(x) > 0.5) continue; tops.push([x, v.y, z]); end = max(end, z); } });
    const w = f.fig.localToWorld(o.clone()), e = f.fig.localToWorld(o.clone().add(d)).sub(w).normalize(), foot = f.spot.end ? (f.spot.end - w.x * e.x - w.z * e.z) / f.size : 9, long = end < foot ? min(foot, end + 0.1) : end + 0.1; // (tucked in at the foot of the bed)
    f.quilt = quilt(['#6b3a3a', '#3f5670', '#54683f', '#7a5a34', '#5b4670'][floor(f.seed * 5)], tops, (f.spot.wide || 0.86) / f.size, long); f.quilt.userData.person = true; f.quilt.position.copy(o); f.quilt.rotation.y = atan2(d.x, d.z); f.fig.add(f.quilt);
  };
  // whom they look at, and what shows on their faces. Who reads, writes, eats or prays keeps their eyes on that
  const BUSY = new Set(['read', 'work', 'pray', 'sleep']), eyesOf = (f) => (f.man.stiff ? null : f.man.rig.at('head', V()).multiplyScalar(f.size).applyAxisAngle(UP, f.yaw).add(V(f.x, f.y + 0.1 * f.size, f.z)));
  let held = false;
  const attend = (all, dt, still) => {
    const heads = new Map(all.map((f) => [f.id, eyesOf(f)]).filter((o) => o[1])), me = room.me; heads.set('you', V(me.x, ground(me.x, me.z) + 1.55, me.z));
    for (const f of all) {
      const at = heads.get(f.id); if (!at) continue; const lies = f.state === 'there' && f.spot?.lie, chat = f.state === 'there' ? f.want.chat : null, free = !still && !lies && (chat || !BUSY.has(f.want.act) || f.state !== 'there'), aim = (id) => { const o = id !== f.id && heads.get(id); return o ? aimAt(o.x - at.x, o.y - at.y, o.z - at.z, f.yaw) : null; };
      const near = []; if (free) for (const [id, o] of heads) { const d = hypot(o.x - at.x, o.z - at.z); if (d < 4 && aim(id)) near.push([d, id]); } const who = free ? heeded(clockT, f.seed, chat && heads.has(chat) ? chat : null, near.sort((a, b) => a[0] - b[0]).map((o) => o[1])) : null, to = who ? aim(who) : null; followWith(f.turn ||= createTurn(), to, dt, still);
      for (const o of (f.faces ||= allFaces(f.man.group))) { const m = o.userData.mind; m.feel = f.want.feel || CALM; m.mouth = chat ? mouthAt(clockT, f.seed, sin(clockT * 0.7 + f.seed * 40)) : 0; m.notice = false; m.look = to ? root.localToWorld((f.see ||= V()).copy(heads.get(who))) : null; }
    }
  };
  // a book lies open before the face
  const tend = (f) => { if (f.held?.k !== 'book') return; const { rig } = f.man, a = rig.at('hand_R'), b = rig.at('hand_L'), h = rig.at('head').add(V(0, 0.1, 0.05)); f.held.o.position.copy(a.add(b).multiplyScalar(0.5)); f.held.o.position.y += 0.05; f.held.o.position.addScaledVector(V(sin(0), 0, 1), 0.05); f.held.o.up.copy(UP); f.held.o.updateMatrixWorld(true); f.held.o.lookAt(f.fig.localToWorld(h)); };
  const place = (f) => { f.fig.position.set(f.x, f.y, f.z); f.fig.rotation.y = f.yaw; f.man.rig.moved?.(); };
  const full = (f, pose, hold) => { const t = performance.now(); f.man.rig.set(pose, hold === undefined ? {} : { hold }); f.cost += (performance.now() - t - f.cost) * 0.2; };
  // at once where they belong
  const sitDown = (f) => { if (!f.spot) settleOn(f); Object.assign(f, { state: 'there', x: f.spot.x, y: f.spot.y, z: f.spot.z, yaw: f.spot.yaw, path: null, rods: null }); place(f); const { act, job } = f.want, p = f.spot.lie || f.want.chat ? null : PROP[act]; f.man.stiff || prop(f, typeof p === 'object' ? p?.[job] : p); if (f.man.stiff) return; const m = moment(f, clockT); full(f, m); f.high = f.man.rig.height; nod(f, f.want.act === 'sleep' && !!f.spot.lie); tend(f); room.stirred(); };
  const setOff = (f, to, then) => { const p = f.spot && f.state === 'there' ? f.spot : null; prop(f, null); nod(f, false); f.path = route(p?.pose ? p.stand : [f.x, f.z], to); f.then = then; f.rods = null; if (p?.pose && !f.man.stiff) { f.state = 'rise'; f.t = 0; f.was = { x: f.x, y: f.y, z: f.z, yaw: f.yaw, pose: f.man.rig.pose, h: f.man.rig.height }; f.to = { x: p.stand[0], z: p.stand[1], y: ground(...p.stand), yaw: f.yaw }; } else f.state = 'walk'; };
  const leave = (f, way) => { f.going = true; if (!f.man || !way || room.still || f.state === 'new') { shut(f); return; } const inn = [way.x + way.nx * 0.55, way.z + way.nz * 0.55], at = way.nx || way.nz ? (open(...inn) ? inn : stand(...inn)) : stand(way.x, way.z); setOff(f, at, 'out'); if (way.nx || way.nz) f.path.push([way.x - way.nx * 0.35, way.z - way.nz * 0.35]); f.spot = null; };
  const shut = (f) => { folk.delete(f.id); f.gone = true; if (!f.man) return; if (f.held) { f.held.o.removeFromParent(); f.held.o.userData.free?.(); } nod(f, false); f.fig.removeFromParent(); f.man.free(); f.man = null; room.stirred(); };
  const make = (f) => {
    making = true; const { look } = f.want; f.base = upright(handsFree(look)); // (indoors they put down what they carry)
    makePerson(f.base, assets(), () => !dead && !f.gone).then((man) => {
      if (!man) return; f.man = man; f.fig = new THREE.Group(); f.fig.add(man.group); f.size = f.want.small ? 0.66 : 1; f.fig.scale.setScalar(f.size); if (f.want.small && !man.stiff) man.rig.joints.head.scale.setScalar(1.22);
      man.group.traverse((o) => { o.userData.person = true; if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); f.idle = man.stiff ? null : poseOf(f.base); root.add(f.fig);
      if (f.from && !room.still) { const w = f.from, d = w.nx || w.nz ? -0.2 : 0; f.x = w.x + w.nx * d; f.z = w.z + w.nz * d; f.y = ground(f.x, f.z); f.yaw = atan2(w.nx, w.nz); if (!man.stiff) full(f, f.idle); settleOn(f); f.state = 'walk'; const inn = w.nx || w.nz ? [w.x + w.nx * 0.55, w.z + w.nz * 0.55] : stand(w.x, w.z), at = open(...inn) ? inn : stand(...inn); f.path = [at, ...route(at, f.spot.stand)]; f.then = 'sit'; place(f); }
      else sitDown(f); f.from = null; room.stirred();
    }).catch((err) => { console.error('A townsperson could not be drawn', err); f.failed = true; }).finally(() => { making = false; rest = 0.12; });
  };
  const api = {
    root, get count() { return [...folk.values()].filter((f) => f.man).length; },
    tell(list, gone = new Map()) {
      if (dead) return; const ids = new Set(list.map((q) => q.id));
      for (const f of [...folk.values()]) if (!ids.has(f.id) && !f.going) leave(f, gone.get(f.id));
      for (const q of list) {
        let f = folk.get(q.id); if (f && (f.sig !== q.sig || f.going)) { if (f.going && f.sig === q.sig && f.man) { f.going = false; f.want = q; f.state = f.state === 'rise' ? 'walk' : f.state; settleOn(f); setOff(f, f.spot.stand, 'sit'); continue; } shut(f); f = null; }
        if (!f) { folk.set(q.id, { id: q.id, sig: q.sig, want: q, from: q.from, seed: seedOf(q.id), state: 'new', x: 0, y: 0, z: 0, yaw: 0, phase: 0, cost: 2, size: 1 }); continue; }
        const was = f.want, moved = was.piece !== q.piece || was.n !== q.n || was.how !== q.how, other = was.act !== q.act || was.chat !== q.chat || was.job !== q.job; f.want = q; if (!f.man || (!moved && !other)) continue;
        if (moved) { const old = f.spot; if (f.state !== 'there') { settleOn(f); setOff(f, f.spot.stand, 'sit'); } else { settleOn(f); const next = f.spot; f.spot = old; if (room.still) { f.spot = next; sitDown(f); } else { setOff(f, next.stand, 'sit'); f.spot = next; } } } else if (f.state === 'there') sitDown(f);
      }
    },
    // the furniture, or the room, has changed: everybody finds their place again
    refit() { ways = null; for (const f of folk.values()) if (f.man && !f.going) { settleOn(f); sitDown(f); } },
    hold(on) { held = !!on; }, // the town is paused: everybody stays as they are
    update(dt, still) {
      if (dead) return; rest -= dt; if (held) dt = 0; clockT += still ? 0 : dt; const me = room.me;
      if (!making && rest <= 0 && room.decor && room.using) { let next = null, far = Infinity, n = 0; for (const f of folk.values()) { if (f.man) n++; else if (!f.failed) { const P = D().item?.(f.want.piece), d = P ? hypot(P.p[0] - me.x, P.p[2] - me.z) : 5; if (d < far) { far = d; next = f; } } } if (next && n < mostHere()) make(next); }
      const all = [...folk.values()].filter((f) => f.man); let stir = false; attend(all, dt, still);
      for (const f of all) {
        if (f.state === 'walk') {
          let go = dt * SPEED * (f.size < 1 ? 1.1 : 1); const from = [f.x, f.z]; while (go > 0 && f.path.length) { const [x, z] = f.path[0], l = hypot(x - f.x, z - f.z); if (l <= go) { f.x = x; f.z = z; go -= l; f.path.shift(); } else { f.x += ((x - f.x) / l) * go; f.z += ((z - f.z) / l) * go; go = 0; } }
          const dx = f.x - from[0], dz = f.z - from[1], v = hypot(dx, dz) / max(dt, 1e-3); if (v > 0.01) f.yaw = turned(f.yaw, atan2(dx, dz), 1 - exp(-dt * 9)); f.y += (ground(f.x, f.z) - f.y) * (1 - exp(-dt * 10)); f.phase = onward(f.phase, dt * SPEED * (f.size < 1 ? 1.1 : 1), SPEED, legOf(f.man.rig) * f.size); place(f); stir = true;
          if (!f.man.stiff) { const p0 = gaitOf(f.idle, SPEED, f.phase, {}, f.seed, legOf(f.man.rig) * f.size), p = { ...p0, joints: headed(p0.joints, f.turn || [0, 0]) }; f.odd = !f.odd; if (f.cost > 3 && f.odd) f.man.rig.set(p, { quick: true }); else full(f, p); }
          if (!f.path.length || still) { if (f.then === 'out') { shut(f); continue; } if (still || f.man.stiff) { sitDown(f); continue; } f.state = 'settle'; f.t = 0; f.was = { x: f.x, y: f.y, z: f.z, yaw: f.yaw, pose: f.man.rig.pose, h: f.man.rig.height }; const m = moment(f, clockT), h0 = f.man.rig.height; f.man.rig.set(m, { quick: true }); f.high = f.man.rig.height; f.man.rig.set(f.was.pose, { quick: true, hold: h0 }); f.to = { ...f.spot, pose: m }; }
        } else if (f.state === 'settle' || f.state === 'rise') {
          f.t = min(1, f.t + dt / (f.state === 'rise' ? 0.6 : 0.8)); const k = smooth(f.t), rise = f.state === 'rise', to = rise ? { ...f.to, pose: f.idle } : f.to, h1 = rise ? f.man.rig.rest.pelvis[1] : f.high; f.x = f.was.x + (to.x - f.was.x) * k; f.z = f.was.z + (to.z - f.was.z) * k; f.y = f.was.y + (to.y - f.was.y) * k; f.yaw = turned(f.was.yaw, to.yaw, smooth(min(1, f.t * 1.6))); place(f); full(f, blendPoses(f.was.pose, to.pose, k), f.was.h + (h1 - f.was.h) * k); stir = true;
          if (f.t >= 1) { if (rise) f.state = 'walk'; else sitDown(f); }
        }
      }
      // those who stay where they are move a little too, two of them in every picture
      const calm = still ? [] : all.filter((f) => f.state === 'there' && !f.man.stiff); for (let i = 0; i < min(2, calm.length); i++) { const f = calm[turn++ % calm.length]; f.man.rig.set(moment(f, clockT), { quick: true, hold: f.high }); tend(f); }
      if (stir && ++steps % 2) room.stirred();
    },
    // who a line meets first → { id, d } or null
    touched(rc) {
      let best = null; for (const f of folk.values()) { if (!f.man || f.going) continue; const inv = f.fig.matrixWorld.clone().invert(), ray = rc.ray.clone().applyMatrix4(inv); if (!f.rods || f.state !== 'there') f.rods = f.state === 'there' && !f.man.stiff && f.man.rig.rest ? rodsOf(f.man.rig) : [[V(0, 0.25, 0), V(0, 1.5, 0), 0.22]];
        for (const [a, b, r] of f.rods) { const p = V(); if (ray.distanceSqToSegment(a, b, p) > r * r) continue; const d = p.applyMatrix4(f.fig.matrixWorld).distanceTo(rc.ray.origin) - r * f.size; if (!best || d < best.d) best = { id: f.id, d }; } } return best;
    },
    where(id) { const f = folk.get(id); return f?.man ? { x: f.x, z: f.z, y: f.y, yaw: f.yaw, high: f.spot?.lie ? 0.7 : f.spot?.pose ? 1.15 : 1.5 * f.size, stand: f.spot?.stand || [f.x, f.z], state: f.state } : null; },
    drop() { dead = true; for (const f of [...folk.values()]) shut(f); root.removeFromParent(); }, folk,
  };
  return api;
}
