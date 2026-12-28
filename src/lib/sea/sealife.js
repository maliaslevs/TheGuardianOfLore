import { CREATURES, readSea } from './creatures';
import { boxOf, loadLife, lifeReady } from './life';
import { likely } from './likes';
import { chance, createShoals } from './shoals';

// The water alive wherever somebody is: what lives in it is worked out from where it is, not from when one came, so the same
// shoal is met at the same reef again, and only what could be seen from here is there at all.
//   parent, floor, top, out, wear, order: as for createShoals · about(x, z) → { deep: metres of water, home: 'river' where it is fresh } or null on land
//   → { run(dt, eye, { seen, shy }), set(sea, kinds), clear(), shoals, dispose() }
//   grow(creature): larger than life by so much · many: more of them than usual by so much · sea: which of them, how many and how large (see readSea) · kinds: the creatures there are (as painted, with those people have added); the usual ones otherwise
const { hypot, floor: down, min, max, round } = Math;
// (share: how much of all there may be is theirs at most, so the small ones leave room for the great)
// the small ones live close together and are only seen from near; the great ones pass far apart
const RANGES = [{ upTo: 0.6, cell: 17, far: 36, much: 2.4, share: 0.62 }, { upTo: 2.05, cell: 40, far: 85, much: 1.5, share: 0.9 }, { upTo: 99, cell: 105, far: 170, much: 0.9, share: 1 }];
const mix = (a, b, c, d) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(d, 2971215073)) >>> 0 || 1, wordy = (s) => { let h = 7; for (const c of String(s)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h; };

export function createSealife({ parent, floor, top = 0, out = null, about, wear, order = 0, salt = '', most = 620, fine = true, grow = () => 1, many: crowd = 1, onReady }) {
  const shoals = createShoals({ parent, floor, top, out, wear, order, fine }), cells = new Map(), seed = wordy(salt); const sizeOf = (c) => sea.size * grow(c); let sea = readSea(null), kinds = CREATURES, wait = 0, dead = false, tried = 0;
  const fetchIt = () => { tried = Date.now(); loadLife().then(() => { if (!dead) { wait = 0; onReady?.(); } }).catch((err) => console.warn('The sea creatures are not here yet', err)); };
  const fill = (n, i, j, now) => {
    const R = RANGES[n], S = R.cell, r = chance(mix(i, j, n + 1, seed)), cx = (i + 0.5) * S, cz = (j + 0.5) * S, here = [], w = about(cx, cz); cells.set(`${n}|${i}|${j}`, here); if (!w || w.deep < 0.6) return; const list = [], fresh = w.home === 'river'; let sum = 0;
    for (const c of kinds) { const L = c.long * sizeOf(c); if (L > R.upTo || (n && L <= RANGES[n - 1].upTo) || sea.off.includes(c.id)) continue; const v = likely(c, w.deep, fresh); if (v > 0) { sum += v; list.push([c, sum]); } } if (!sum) return;
    const times = R.much * sea.much * crowd * (0.6 + r() * 0.9), many = down(times) + (r() < times % 1 ? 1 : 0);
    for (let k = 0; k < many; k++) {
      const v = r() * sum, c = list.find((q) => v <= q[1])[0]; let x = 0, z = 0, ok = false; for (let t = 0; t < 5 && !ok; t++) { x = (i + r()) * S; z = (j + r()) * S; const q = about(x, z); ok = !!q && likely(c, q.deep, fresh) > 0 && !out?.(x, z); } if (!ok) continue;
      let n1 = round((c.few + (c.most - c.few) * r() ** 1.6) * min(1.4, max(0.35, sea.much))); n1 = max(1, min(n1, max(1, down(260000 / (c.heavy || boxOf(c.shape || c.id)?.m / 3 || 500))), round(most * R.share) - shoals.count)); if (shoals.count >= round(most * R.share)) return; here.push(shoals.add({ c, n: n1, x, z, roam: S * (0.45 + r() * 0.35), seed: mix(i, j, k + 11, seed), size: sizeOf(c), now }));
    }
  };
  // what is near enough to be seen is there; what has fallen behind goes
  const about1 = (eye, reach, now) => {
    const want = new Set(); RANGES.forEach((R, n) => { const far = R.far * reach, a = Math.ceil(far / R.cell), i0 = down(eye.x / R.cell), j0 = down(eye.z / R.cell), near = []; for (let i = i0 - a; i <= i0 + a; i++) for (let j = j0 - a; j <= j0 + a; j++) { const d = hypot((i + 0.5) * R.cell - eye.x, (j + 0.5) * R.cell - eye.z); if (d < far + (cells.has(`${n}|${i}|${j}`) ? R.cell * 0.4 : 0)) near.push([d, i, j]); } near.sort((p, q) => p[0] - q[0]); for (const [, i, j] of near) { want.add(`${n}|${i}|${j}`); if (!cells.has(`${n}|${i}|${j}`)) fill(n, i, j, now); } });
    for (const [k, l] of cells) if (!want.has(k)) { l.forEach((s) => shoals.leave(s)); cells.delete(k); }
  };
  return {
    shoals, get count() { return shoals.count; }, get kinds() { return [...new Set([...shoals.all].map((s) => s.c))]; },
    set(next, list = CREATURES) { sea = readSea(next); kinds = list; cells.clear(); shoals.forget(); wait = 0; },
    // eye: whose surroundings are alive · shy: whom they flee from, if anybody · reach: how far they are drawn, against the usual
    run(dt, eye, { shy = null, reach = 1 } = {}) {
      if (!lifeReady()) { if (Date.now() - tried > 20000) fetchIt(); return false; } if (!eye) { if (cells.size) { cells.clear(); shoals.clear(); } return false; }
      wait -= dt || 0.016; if (wait <= 0) { const first = !cells.size; wait = 0.5; about1(eye, reach, first); } shoals.run(dt, eye, shy); return shoals.count > 0;
    },
    clear() { cells.clear(); shoals.clear(); }, dispose() { dead = true; cells.clear(); shoals.dispose(); },
  };
}
