import * as THREE from 'three';
import { byDetail } from '@/lib/detailSetting';
import { createHerds } from '@/lib/beasts/herds';
import { livingCreature } from '@/lib/creature/living';
import { createRoamer } from '@/lib/creature/roam';
import { COME, fleesAt, herdsBy, livesOn, nearestHerd, noticesAt, placesIn, rangeOf, sightOf } from '@/lib/creature/wild';

// The herds of a planet's own creatures around the spot being looked at, on the 3D map: which there are is worked out from the place
// itself (see lib/creature/wild.js), and each one goes its own way (see lib/creature/roam.js). Only those near enough to be seen are there at all.
// Made creatures are drawn by the herd (see lib/beasts/herds.js), so there can be many of them; uploads one by one, so there are few.
//   near: the map seen close up (see closeUp) · layer: where to draw · assetOf(id): the uploaded model with that id, or null
// All lengths here are metres on the map, but for what is handed to three.js.
const FAR = 1700, LOOK = 450, SEA = 0.0005, { max, min, abs, hypot, sin, cos, sqrt, floor } = Math;
const softDisc = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.46)'); r.addColorStop(0.55, 'rgba(0,0,0,.26)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };

export function createWildlife({ near, layer, assetOf }) {
  const m = near.metre, MOST = byDetail(6, 14, 24), MANY = byDetail(40, 90, 150), HEAVY = byDetail(3.5e5, 1.1e6, 2.6e6), land = near.land, group = new THREE.Group(); group.name = 'wildlife'; layer.add(group);
  const disc = softDisc(), shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: disc, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), MOST + MANY); shade.count = 0; shade.frustumCulled = false; shade.renderOrder = 2; group.add(shade); const herds = createHerds({ group, near, most: MANY });
  let kinds = [], sig = '', here = new Map(), spare = new Map(), failed = new Set(), nextLook = 0, was = 0, making = null, gone = false, towns = [], trees = new Map(), treesAt = null, fit = new Map(), eye = null, chosen = null, sought = '', turn = 0;
  const high = (x, z) => (near.heightHere(x * m, z * m) * near.flat) / m, dry = (x, z) => near.heightHere(x * m, z * m) > SEA && near.waterAt(x * m, z * m) === null;
  const inside = (x, z) => { const [gx, gy] = near.toCell(x * m, z * m); return gx > 1 && gy > 1 && gx < land.cols - 2 && gy < land.rows - 2 ? [gx, gy] : null; };
  const crowded = (x, z, more = 0) => towns.some((t) => hypot(t.x - x, t.z - z) < t.r + more);
  // where a herd of a kind may be: in its kind of country, on dry land that isn't a cliff, away from houses
  const fits = (kind, x, z) => { const c = inside(x, z); if (!c || !livesOn(kind, land.ground(...c).id) || !dry(x, z) || crowded(x, z, 18 + kind.long)) return false; const d = 6 + kind.long; return hypot(high(x + d, z) - high(x - d, z), high(x, z + d) - high(x, z - d)) / (d * 2) < 0.75; };
  const known = (kind, x, z) => { const key = `${kind.id}|${x}|${z}`, now = performance.now(), had = fit.get(key); if (had && now - had.at < 20e3) return had.ok; const ok = fits(kind, x, z); if (fit.size > 4000) fit.clear(); fit.set(key, { ok, at: now }); return ok; };
  const opt = () => ({ salt: land.map?.id || '', many: kinds.length });

  // ── one of them ──
  const canGo = (q) => (x, z, y, from) => {
    if (!inside(x, z)) return false; if (!dry(x, z) && dry(from.x, from.z)) return false; const d = hypot(x - from.x, z - from.z); if (d > 1e-4 && abs(high(x, z) - high(from.x, from.z)) / max(d, 0.25) > 1.15) return false;
    for (const t of towns) { const l = hypot(t.x - x, t.z - z); if (l < t.r && l <= hypot(t.x - from.x, t.z - from.z)) return false; }
    for (const o of here.values()) { if (o === q || !o.walker || abs(o.walker.y - y) > 3) continue; const w = o.walker, l = hypot(w.x - x, w.z - z); if (l < (q.kind.long + o.kind.long) * 0.36 && l <= hypot(w.x - from.x, w.z - from.z)) return false; } // (not into one another)
    const R = min(1.2, q.wide); for (const t of trees.get(`${floor(x / 6)}|${floor(z / 6)}`) || []) { const l = hypot(t.x - x, t.z - z); if (l < t.r + R && l <= hypot(t.x - from.x, t.z - from.z)) return false; } return true;
  };
  const place = (q) => { const { walker: w, body } = q; q.at.position.set(w.x * m, (w.y * m) / near.flat, w.z * m); q.at.scale.set(m, m / near.flat, m); body.rotation.set(-w.lean, w.yaw, 0, 'YXZ'); };
  const begin = (q, spot) => {
    const { kind, c } = q, far = 12 + kind.long * 5, shy = fleesAt(kind); q.wide = max(0.15, c.size.x * 0.4);
    q.walker = createRoamer({ acts: c.acts, usual: (a) => c.usual(a), long: kind.long, seed: spot.seed, way: 'roam', home: { x: spot.x, z: spot.z, yaw: spot.yaw }, far, shy, nosy: noticesAt(kind), comes: Number(spot.key.split('#').pop()) < COME, can: canGo(q), floor: (x, z) => high(x, z), sky: min(70, 8 + kind.long * 6), airy: true, slopes: true, hang: 1.6 }); q.acc = 0; q.n = turn++; q.at.visible = true; place(q);
  };
  const rest = (key) => { const q = here.get(key); if (!q) return; here.delete(key); q.at.visible = false; const l = spare.get(q.kind.id) || []; if (l.length < 4) { l.push(q); spare.set(q.kind.id, l); } else drop(q); };
  const drop = (q) => { q.c.free(); q.at.removeFromParent(); };
  const clear = () => { for (const q of here.values()) drop(q); for (const l of spare.values()) l.forEach(drop); here = new Map(); spare = new Map(); };
  // the next that is missing: one at a time, for the first of a kind takes a moment
  const fetchNext = (want) => {
    if (making) return; const next = want.find((w) => !here.has(w.key) && !failed.has(w.kind.id)); if (!next) return; const { kind } = next, l = spare.get(kind.id);
    if (l?.length) { const q = l.pop(); here.set(next.key, q); q.key = next.key; q.herd = next.herd; begin(q, next); return; }
    const asset = kind.beast ? null : assetOf(kind.asset), how = { long: kind.long, metre: kind.long, seed: next.seed % 97 }; if (!asset && !kind.beast) { failed.add(kind.id); return; } const mine = sig; making = (kind.beast ? herds.one(kind.beast, how) : livingCreature(asset, { ...how, paint: kind.paint })).then((c) => {
      making = null; if (gone || mine !== sig) { c.free(); return; } const at = new THREE.Group(), body = new THREE.Group(); body.add(c.object); at.add(body); c.object.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); group.add(at); const first = !kind.heavy; kind.heavy = c.heavy || 1; const q = { kind, c, at, body, key: next.key, herd: next.herd }; here.set(next.key, q); begin(q, next); if (first) nextLook = 0;
    }).catch((err) => { making = null; if (gone || mine !== sig) return; failed.add(kind.id); console.warn('A creature of the wild could not be shown:', kind.name, err); });
  };
  // who is near enough to be seen? The largest on the screen first, as many as the picture can do with
  const survey = () => {
    const { x, z, off } = eye; if (off > FAR || !kinds.length) { for (const k of [...here.keys()]) rest(k); return []; }
    towns = []; const reach = LOOK + 400; for (const b of near.buildings.all.values()) { if (b.ghost || b.owner) continue; const k = b.s / m, r = (b.model.reach || hypot(b.model.width, b.model.depth) * 0.5) * k + 1.5, bx = b.x / m, bz = b.z / m; if (hypot(bx - x, bz - z) < reach + r) towns.push({ x: bx, z: bz, r }); }
    if (off < 220 && (!treesAt || hypot(treesAt.x - x, treesAt.z - z) > 25 || performance.now() - treesAt.t > 9000)) { const l = near.treesNear(x * m, z * m, 95 * m); if (l) { trees = new Map(); for (const o of l) { const t = { x: o.x / m, z: o.z / m, r: min(0.7, (o.r / m) * 0.13) }, a = floor(t.x / 6), b = floor(t.z / 6); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const k = `${i}|${j}`, had = trees.get(k); if (had) had.push(t); else trees.set(k, [t]); } } treesAt = { x, z, t: performance.now() }; } }
    const all = []; for (const kind of kinds) { const sight = sightOf(kind); if (off > sight) continue; const r = min(LOOK * 3.4, sqrt(sight * sight - off * off)); for (const herd of herdsBy(kind, x, z, r, { ...opt(), fits: known })) all.push({ herd, kind, score: hypot(herd.x - x, herd.z - z, off) / kind.long }); }
    all.forEach((h) => { if ([...here.values()].some((q) => q.herd.id === h.herd.id)) h.score *= 0.75; }); all.sort((a, b) => a.score - b.score);
    const met = new Map(); for (const h of all) { const n = met.get(h.kind.id) || 0; met.set(h.kind.id, n + 1); h.score *= 1 + n * 0.8; if (h.herd.id === sought) h.score = -1; } all.sort((a, b) => a.score - b.score); // (each kind has its turn, and the herd that was asked for comes first)
    const want = []; let heavy = 0, few = 0, many = 0;
    for (const { herd, kind } of all) { const spots = placesIn(herd); for (let i = 0; i < spots.length; i++) { if (kind.beast) { if (many >= MANY) break; many += 1; } else { const weight = kind.heavy || 20000; if (few >= MOST || (few && heavy + weight > HEAVY)) break; heavy += weight; few += 1; } want.push({ ...spots[i], key: `${herd.id}#${i}`, kind, herd, seed: herd.seed * 13 + i * 7 + 1 }); } if (few >= MOST && many >= MANY) break; }
    const keys = new Set(want.map((w) => w.key)); for (const k of [...here.keys()]) if (!keys.has(k)) rest(k); return want;
  };
  let want = [];

  const F = new THREE.Frustum(), PV = new THREE.Matrix4(), ball = new THREE.Sphere(), T = new THREE.Matrix4(), S = new THREE.Matrix4(), Rm = new THREE.Matrix4(), W = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3();
  const middle = (q, to) => to.set(q.walker.x * m, (q.walker.y + q.c.size.y * 0.5) * m, q.walker.z * m); // (as the map stands, seen from outside its own stretching)
  const shadows = () => { let n = 0; for (const q of here.values()) { if (!q.seen || n >= MOST + MANY || q.far > 40 + q.kind.long * 60) continue; const w = q.walker, up = max(0, w.up), k = max(0, 1 - up / (8 + q.kind.long * 4)); if (k <= 0.02) continue; const g = w.y - up; T.makeTranslation(w.x * m, ((g + 0.05) * m) / near.flat, w.z * m); S.makeScale(m, m / near.flat, m); Rm.makeRotationFromQuaternion(Q.setFromEuler(E.set(-w.lean, w.yaw, 0))); W.makeScale(min(q.c.size.x * 1.25, q.kind.long * (w.act === 'fly' ? 1.1 : 0.62)) * k, 1, q.kind.long * 1.12 * k); shade.setMatrixAt(n++, T.multiply(S).multiply(Rm).multiply(W)); } shade.count = n; shade.instanceMatrix.needsUpdate = true; };
  const api = {
    group, get kinds() { return kinds; }, get count() { return here.size; }, all: () => [...here.values()],
    // the kinds there are (see wildOf); what has changed is made anew
    set(next) { const s = JSON.stringify(next.map(({ heavy: _, ...k }) => k)); if (s === sig) return; sig = s; kinds = next.map((k) => ({ ...k })); failed = new Set(); fit = new Map(); clear(); herds.keep(kinds.filter((k) => k.beast).map((k) => k.beast)); want = []; chosen = null; nextLook = 0; },
    // a moment later · p: { x, z: the spot being looked at, or where you stand, on the map; off: how far the eye is from it, metres; walks: you are there yourself } · calm: less movement → whether anything moves in sight
    frame(now, p, camera, calm = false) {
      const dt = min(0.1, max(0, (now - was) / 1000)); was = now; eye = { x: p.x / m, z: p.z / m, off: p.off }; if (now > nextLook) { nextLook = now + (making ? 250 : 600); want = survey(); } if (want.length) fetchNext(want); if (!here.size) { if (shade.count || herds.count) { shade.count = 0; herds.begin(); herds.end(); return true; } return false; }
      PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); F.setFromProjectionMatrix(PV); const you = p.walks ? { x: eye.x, z: eye.z, y: high(eye.x, eye.z) } : null; let moves = false; turn++;
      for (const q of here.values()) {
        middle(q, ball.center); const far = camera.position.distanceTo(ball.center) / m; ball.radius = q.kind.long * 0.8 * m; q.seen = F.intersectsSphere(ball); q.far = far; q.at.visible = q.seen; if (calm) { place(q); continue; }
        // a herd moves on by and by, all of it
        const h = q.herd; if (h.next === undefined) h.next = now + 25e3 + (h.seed % 40) * 1e3; else if (now > h.next) { h.next = now + 35e3 + (h.seed % 50) * 1e3; const a = (now * 0.001 + h.seed) % 6.283, r = rangeOf(q.kind) * 0.22, x = h.x + sin(a) * r, z = h.z + cos(a) * r; if (known(q.kind, x, z)) h.off = [x - h.x, z - h.z]; }
        if (h.off && q.off !== h.off) { q.off = h.off; const s = want.find((w) => w.key === q.key); if (s) q.walker.set({ home: { x: s.x + h.off[0], z: s.z + h.off[1], yaw: s.yaw } }); }
        q.acc += dt; const every = !q.seen ? 5 : far < 45 ? 1 : far < 110 ? 2 : 3; if ((turn + q.n) % every) { moves ||= q.seen; continue; } q.walker.step(min(0.2, q.acc), q.c, you); q.acc = 0; place(q); moves ||= q.seen;
      } shadows(); herds.begin(); for (const q of here.values()) if (q.c.light && q.seen) herds.put(q.c, q.walker, q.far); herds.end(); return moves;
    },
    // which one a ray meets · wide: how much of the map one point of the screen covers, a unit away → { q, far: metres } or null
    pick(ray, wide) { let best = null; for (const q of here.values()) { if (!q.seen) continue; middle(q, v); const d = v.distanceTo(ray.origin), r = max(q.kind.long * 0.45 * m, d * wide * 13); if (ray.distanceSqToPoint(v) > r * r || (best && d >= best.d)) continue; best = { q, d, far: d / m }; } return best; },
    choose(q) { chosen = q || null; }, get chosen() { return chosen && here.get(chosen.key) === chosen ? chosen : null; }, head: (q, to) => to.set(q.walker.x * m, (q.walker.y + q.c.size.y * 1.12) * m, q.walker.z * m),
    // the nearest herd of a kind: right here, or in the nearest country where it lives → { x, z on the map, herd }
    find(id, x0, z0) {
      const kind = kinds.find((k) => k.id === id); if (!kind) return null; const x = x0 / m, z = z0 / m, o = { ...opt(), fits }, say = (h) => h && { x: h.x * m, z: h.z * m, herd: h }; let h = nearestHerd(kind, x, z, { ...o, reach: 2500 }, 500); if (h) return say(h);
      const wide = near.span / m; for (let r = 2500; r < wide; r *= 1.22) for (let i = 0; i < 30; i++) { const a = i * 2.39996 + r, d = r * (0.85 + ((i * 0.37) % 1) * 0.3), px = x + sin(a) * d, pz = z + cos(a) * d; if (!fits(kind, px, pz)) continue; h = nearestHerd(kind, px, pz, { ...o, reach: 1500 }, 120); if (h) return say(h); } return null;
    },
    // this herd before all others, for as long as one stays by it
    seek(herd) { sought = herd?.id || ''; nextLook = 0; },
    again() { nextLook = 0; fit = new Map(); treesAt = null; },
    herds, dispose() { gone = true; clear(); herds.dispose(); shade.geometry.dispose(); shade.material.dispose(); disc.dispose(); shade.dispose(); group.removeFromParent(); },
  };
  return api;
}
