import { isBerth } from '@/lib/docks';
import { clothOf, printPaint, shapeOf, wear } from './decor/bannerCloth';
import { seesThrough } from '@/lib/doors';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { openingBase, openingKind } from '@/lib/floorplan';
import { inPoly } from '@/lib/floorplanGeom';
import { planRoofs } from '@/lib/landscape/planBuilding';
import { boxUv } from './builder';
import { isOut } from './lampSwitch';
import { about, buildPiece, buildPlan, createPaints, putOf, stretchOf, tonesOf } from './decor';
import { pieceOf } from './decor/pieces';
import { MAP_TABLE, buildMapTable } from './decor/mapTable';
import { buildCase } from './decor/bookcase';
import { buildLabel } from './decor/labels';
import { lookOver } from './sharedRoof';
import { hangs } from './planLook';
import { itemsHere, stairsOf, toDecor } from './planSync';
import { windowGlass } from '@/lib/grain/glass';
import { carried, shed } from '@/lib/landscape/leafFall';

// What can be seen past a room of a floorplan: which other rooms, what stands
// in them, and the roofs of the whole building.
const CLEAR = new Set(['window', 'slit', 'arch']);
export const seeInto = (g) => CLEAR.has(g.kind || openingBase(g.o.kind)) || seesThrough(g.v || openingKind(g.o.kind));

// The rooms whose windows face ours, or a yard we stand in, with no wall between.
//   S: this room · rooms: measured rooms that could be seen · → those that are, best seen first
export function acrossFrom(S, rooms) {
  const allGlass = (Q, wall) => Q.glass.has(wall.w.id), outdoors = (S2, wall) => { const to = S2.roomOf(wall.he.twin?.face); return !to || to.open; };
  const panes = (Q) => Q.loops.flatMap((l) => l.walls.flatMap((wall) => (outdoors(Q, wall) ? (allGlass(Q, wall) ? [{ u0: 0, u1: wall.len }] : wall.gaps.filter(seeInto)).map((g) => { const n = wall.normal((g.u0 + g.u1) / 2); return { id: wall.w.id, wide: g.u1 - g.u0, out: [-n[0], -n[1]], pts: [0.12, 0.5, 0.88].map((t) => wall.at(g.u0 + (g.u1 - g.u0) * t)) }; }) : [])));
  let from = panes(S);
  if (S.open) { const ring = S.area.rings[0], xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), pts = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const p = [x0 + ((x1 - x0) * (i + 0.5)) / 6, z0 + ((z1 - z0) * (j + 0.5)) / 6]; if (S.area.inside(...p)) pts.push(p); } from = [{ id: '', wide: 2, out: null, pts: pts.length ? pts : [[0, 0]] }]; }
  // what is in the way: every wall of the floor but low ones round a yard
  const walls = []; for (const f of S.floor._faces.rooms) { const r = S.roomOf(f); for (const he of [...f.hes, ...(f.holes || []).flatMap((h) => h.hes)]) { const w = he.wall, o = S.roomOf(he.twin?.face); if (['none', 'fence'].includes(w.style?.dash) || S.glass.has(w.id) || (!S.roofed(r) && !S.roofed(o))) continue; for (let i = 1; i < he.pts.length; i++) walls.push([w.id, S.at(...he.pts[i - 1]), S.at(...he.pts[i])]); } }
  const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), cross = (a, b, c, d) => side(a, b, c) > 0 !== side(a, b, d) > 0 && side(c, d, a) > 0 !== side(c, d, b) > 0;
  return rooms.map((Q) => {
    let score = 0; for (const t of panes(Q)) for (const f of from) for (const p of f.pts) for (const q of t.pts) {
      const dx = q[0] - p[0], dz = q[1] - p[1], d = Math.hypot(dx, dz) || 1, a = f.out ? (dx * f.out[0] + dz * f.out[1]) / d : 1, c = -(dx * t.out[0] + dz * t.out[1]) / d, k = (a * c * t.wide * f.wide) / d; if (a < 0.08 || c < 0.08 || k <= score || walls.some(([id, u, v]) => id !== f.id && id !== t.id && cross(p, q, u, v))) continue; score = k;
    } return { Q, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.Q);
}

// Is this thing on a plan a lamp, a fire or anything else that gives light?
export const givesLight = (it) => !!about(it.kind === 'decor' ? { ...it.d3 } : { k: 'plan', q: it.kind, w: it.w || 1, d: it.h || 1 }).light && !it.d3?.ul;

// The furniture of other rooms, to look at only: joined into a few meshes.
//   rooms: measured from the middle of this room, nearest first; up: how much higher that floor is
// floorOf(Q): the floor of one of them, as it is drawn
export function furnish(rooms, floorOf = () => null, most = 700000, facesOf = () => null) { // facesOf(Q): its walls, to keep furniture out of
  const group = new THREE.Group(), paints = createPaints(), sets = new Map(), extra = new Set(), own = (o) => { extra.add(o); return o; }, rest = []; let tris = 0, dead = false, pictures = 0; // rest: what has to be fetched or needs the library (see the end of decor/index.js)
   group.name = 'beyond'; const lights = []; // [{ p, k, c, Q }]: the lamps among it
  const M4 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion();
  const far = (Q) => Math.max(0, Q.area.inside(0, 0) ? 0 : Q.area.near(0, 0)?.d || 0);
  const take = (made, m4) => made.updateMatrixWorld(true) || made.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || m.userData.loose || Array.isArray(m.material) || !m.geometry.attributes.normal) return; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k) && !(k === 'color' && m.material.vertexColors)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {};
    const { sheds } = m.geometry.userData, e = sets.get(m.material) || { list: [], cast: false, at: 0, falls: [] }; if (sheds) g.attributes.position.array.set(sheds.base); // (as it is in summer: it falls again below)
    g.applyMatrix4(M4.multiplyMatrices(m4, m.matrixWorld)); tris += g.attributes.position.count / 3; if (sheds) for (const v of carried(sheds, M4, e.at)) e.falls.push(v); e.at += g.attributes.position.count; e.list.push(g); e.cast ||= m.castShadow; sets.set(m.material, e);
  });
  const load = (src, then) => new THREE.TextureLoader().setCrossOrigin('anonymous').load(src, (t) => { if (dead) { t.dispose(); return; } then(t); }, undefined, () => {});
  const print = (it, made, m4) => { // a banner with a picture of the person's own
    const m = it.src && made.children.find((o) => o.name === 'print'); if (!m) return made; made.remove(m); if (pictures++ > 16) return made; const mat = own(printPaint()), one = new THREE.Mesh(m.geometry, mat); one.applyMatrix4(m4); one.receiveShadow = true; group.add(one);
    load(it.src, (t) => { wear(mat, own(clothOf(t.image, shapeOf(m.geometry), it.bf))); t.dispose(); }); return made;
  };
  for (const Q of rooms) {
    const d = lookOver(Q.floor, Q.room, Q.type), tones = tonesOf(d, 'plan'), away = far(Q); let list = []; try { list = toDecor(Q, itemsHere(Q, Q.floor.items || []), undefined, facesOf(Q)); } catch (err) { console.error('The furniture of another room could not be drawn', err); }
    const big = (it) => Math.max(it.w || 0.4, it.d || 0.4) * (it.s || 1); list.sort((a, b) => big(b) - big(a)); // (if there is too much of it, small things are left out first)
    for (const one of list) {
      const L = about(one).light, out = !!L && isOut(one, d), it = L ? { ...one, ul: out ? 1 : 0 } : one; if (L && !out) { const s = it.s || 1, a = it.r || 0; lights.push({ p: [it.p[0] + (L[0] * Math.cos(a) + L[2] * Math.sin(a)) * s, it.p[1] + (Q.up || 0) + L[1] * s * (it.sy || 1), it.p[2] + (L[2] * Math.cos(a) - L[0] * Math.sin(a)) * s], k: L[3] * Math.min(2.5, s), c: about(it).main === 'glow' ? it.c || tones.glow : tones.light, Q }); }
      if (tris > most) break; const size = big(it); if (away > 14 && size < 0.35) continue; // too small to make out from here
      const m4 = new THREE.Matrix4().compose(new THREE.Vector3(it.p[0], it.p[1] + (Q.up || 0), it.p[2]), turn.setFromAxisAngle(up, it.r || 0), new THREE.Vector3(1, stretchOf(it), 1).multiplyScalar(it.s || 1));
      const later = it.k === 'room' || it.k === 'model' || it.k === 'person' || it.k === 'creature' || (it.k === 'case' && it.bk?.some((l) => l?.length)), P = pieceOf(it.k); if (later || (P?.words && it.k !== 'label') || (P?.doc && it.o)) rest.push({ it, m4, put: putOf(it), design: d, tones, out: !!isOut(one, d) }); if (later) continue;
      try {
        if (it.k === 'plan') take(print(it, buildPlan(it, { high: Q.H, hung: Q.rock || Q.curve || Q.solid ? 0 : hangs(d.ceil), open: Q.open, wet: isBerth(Q.type, Q.room), top: Q.top, floor: it.fl ? floorOf(Q) : null, rockMat: floorOf(Q, true), stairTheme: stairsOf(Q) }, tones, paints), m4), m4);
        else if (it.k === 'case') { const c = buildCase(it, { tones, design: d, theme: 'plan', paints, own, papers: new Map() }); take(c.group, m4); c.shelf?.dispose(); } else if (it.k === MAP_TABLE) { const T = buildMapTable(it, { tones, paints, own, font: it.ft || d.font_title, far: true, alive: () => !dead, onMaps: (sheets) => sheets.forEach((m) => { m.updateMatrix(); m.applyMatrix4(m4); m.userData = { world: true }; group.add(m); }) }); take(T.group, m4); } else if (it.k === 'label') { const l = buildLabel(it, { tones, own, font: it.ft || d.font_title }); take(l.group, m4); } else if (it.k === 'picture') {
          if (!it.src || pictures++ > 16) continue; const ar = it.ar || 1, w = ar >= 1 ? 0.8 : 0.8 * ar, h = ar >= 1 ? 0.8 / ar : 0.8, g = new THREE.Group(), pad = it.f === 'plain' || it.f === 'pinned' ? 0 : 0.05, back = new THREE.Mesh(own(new THREE.BoxGeometry(w + pad * 2, h + pad * 2, 0.03)), paints.get(it.f === 'gold' ? 'gold' : 'wood', it.c || (it.f === 'gold' ? tones.gold : tones.wood))); back.position.z = 0.012; g.add(back); take(g, m4);
          const face = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), own(new THREE.MeshStandardMaterial({ roughness: 0.7, visible: false }))); face.applyMatrix4(m4.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.03))); group.add(face); new THREE.TextureLoader().setCrossOrigin('anonymous').load(it.src, (t) => { if (dead) { t.dispose(); return; } t.colorSpace = THREE.SRGBColorSpace; face.material.map = own(t); face.material.visible = true; face.material.needsUpdate = true; }, undefined, () => {});
        } else if (about(it).make) take(print(it, buildPiece(it.k, it, tones, paints), m4), m4);
      } catch (err) { console.error('A piece in another room could not be drawn', it.k, it.q, err); }
    }
  }
  for (const [m, { list, cast, falls }] of sets) { const g = own(mergeGeometries(list)); list.forEach((x) => x.dispose()); if (falls.length) shed(g, falls); const mesh = new THREE.Mesh(g, m); mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); }
  group.traverse((o) => { o.userData.world = true; }); // (nothing here can be painted, moved or stood on)
  return { group, tris, lights, rest, dispose() { dead = true; paints.dispose(); extra.forEach((o) => o.dispose()); } };
}

// Next door's eaves must not come through the wall of a higher room: what would be inside it is left out.
function outOf(rooms, { pos, col }, [dx, dz], base) {
  const boxes = rooms.map((Q) => { const ring = Q.area.rings[0], xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]); return { Q, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; }), P = [], C = [], mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), long = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const add = (a, b, c, tint, near) => {
    const lo = Math.min(a[1], b[1], c[1]), hi = Math.max(a[1], b[1], c[1]); let hit = near.filter((e) => lo < e.Q.H + (e.Q.curve?.peak || 0) - 0.004 && hi > 0.03 && Math.min(a[0], b[0], c[0]) < e.x1 && Math.max(a[0], b[0], c[0]) > e.x0 && Math.min(a[2], b[2], c[2]) < e.z1 && Math.max(a[2], b[2], c[2]) > e.z0);
    if (!hit.length) { P.push(...a, ...b, ...c); C.push(...tint); return; }
    // wholly outside, or wholly inside: no need to cut it finer
    const c0 = mid(mid(a, b), c), wide = Math.max(long(a, c0), long(b, c0), long(c, c0)), clear = hit.map((e) => { const n = e.Q.area.near(c0[0], c0[2])?.d ?? 0; return n > wide ? (e.Q.area.inside(c0[0], c0[2]) ? 1 : -1) : 0; });
    if (hit.some((e, i) => clear[i] === 1 && hi < e.Q.H - 0.004 && lo > 0.03)) return; hit = hit.filter((e, i) => clear[i] !== -1); if (!hit.length) { P.push(...a, ...b, ...c); C.push(...tint); return; }
    const ab = long(a, b), bc = long(b, c), ca = long(c, a), most = Math.max(ab, bc, ca); if (most < (hit.some((e) => e.Q.solid) ? 0.3 : 0.16)) { if (!hit.some((e) => [a, b, c].some((q) => q[1] < (e.Q.solid ? e.Q.top(q[0], q[2]) : e.Q.H) - 0.004 && e.Q.area.inside(q[0], q[2])))) { P.push(...a, ...b, ...c); C.push(...tint); } return; }
    if (most === ab) { const m = mid(a, b); add(a, m, c, tint, hit); add(m, b, c, tint, hit); } else if (most === bc) { const m = mid(b, c); add(a, b, m, tint, hit); add(a, m, c, tint, hit); } else { const m = mid(c, a); add(a, b, m, tint, hit); add(m, b, c, tint, hit); }
  };
  for (let i = 0; i < pos.length; i += 9) add(...[0, 3, 6].map((k) => [pos[i + k] + dx, pos[i + k + 1] + base, pos[i + k + 2] + dz]), col.slice(i, i + 9), boxes);
  return { pos: P, col: C };
}

// The roofs of every storey, as the building has them on the 3D map.
//   bare: ids of rooms without one · rooms: those seen from inside · at(x, y): plan → metres · base: how far the lowest storey is below this floor
export function roofsOf(plan, type, { bare, rooms, at, base, tex }) {
  const r = planRoofs(plan, type, bare); if (!r) return null; const group = new THREE.Group(), mats = {}, [dx, dz] = at(...r.middle);
  for (const [k, part] of Object.entries(r.parts)) {
    const { pos, col } = outOf(rooms, part, [dx, dz], base); if (!pos.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.computeVertexNormals(); boxUv(g, k === 'roof' ? 0.9 : 2.4);
    const m = k === 'glass' && type !== 'ship' ? windowGlass({ solid: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, map: k === 'roof' ? tex.roof() : k === 'walls' ? tex.wall() : null }); if (k === 'roof') m.color.set(r.colours.roof).multiplyScalar(1.25); if (k === 'glass' && type === 'ship') m.color.set('#efe6d2'); mats[k] = m;
    const mesh = new THREE.Mesh(g, m); mesh.name = 'beyond'; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.world = true; if (k === 'walls') mesh.userData.facade = true; /* (gables: painted with the wall below them) */ group.add(mesh);
  }
  return { group, mats };
}

// Does any room of one floor stand over (or under) this one? most: how much of it may be covered before that counts
export const overlaps = (S, floor, most = 0) => { let all = 0, hit = 0; const ring = S.area.rings[0], xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const x = x0 + ((x1 - x0) * i) / 12, z = z0 + ((z1 - z0) * j) / 12; if (!S.area.inside(x, z)) continue; all++; if ((floor._faces?.rooms || []).some((f) => f.roomId && inPoly(S.back(x, z), f.poly))) hit++; } return hit > all * most; };
