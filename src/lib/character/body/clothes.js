import { bell, clamp, cut, melt, mix, soft } from './shape';
import { FIN_COLOR, TAIL_COLOR } from '../merfolk';

// What is worn close to the body: each piece is the body's own shape, a little larger, with folds where cloth
// gathers and a band along its edges. Pieces are listed from the skin outwards.
// All of it reads S.info, which must hold the body's measurements at that place.
//   away(x, y, z)   how far a place is from the piece (and `told` is set: how deep in a fold it is, and how far inside its second and third colour)
//   over(x, y, z)   how far it reaches past a place (above 0: what lies under it is not drawn)
//   paint, look     its colours, and what it is made of · on: only this side of the body may be hidden under it
const { abs, sin, min, max, hypot } = Math, LEATHER = '#6b4630', DARK = '#3a2519', LINEN = '#f0e6d2', BRASS = '#d9ab45';
// a soft roll of cloth between two pinched creases, once every full turn
const roll = (v) => 1.75 * Math.sqrt(abs(sin(v / 2)) + 0.045) - 1.3;
// a top or dress that was designed in the app takes the place of the chest band once it is sewn (see lib/fashion): until then there is one, with skin under it
export const sewnTop = (a) => !!a.sewn || !!a.customs?.some((c) => c.sewn && (c.slot === 'top' || c.slot === 'dress'));
export const told = { fold: 0, two: -1, three: -1 };

// where the belt goes: round the waist over cloth, and on the hips over trousers alone or armour
export const beltAt = (a, y) => (['tunic', 'robe', 'leather', 'chainmail'].includes(a.torso) ? y.waist + 0.014 : ['shirt', 'jacket'].includes(a.torso) ? y.waist - 0.036 : y.hips + 0.056);

// trousers of any kind · who wears a belt (a jacket hangs over it; a top of one's own hides it)
export const trousered = (a) => ['pants', 'armored', 'shorts'].includes(a.legs), belts = (a) => !a.sewn && !a.customs?.some((x) => x.slot === 'top' || x.slot === 'dress') && ((a.torso !== 'none' && a.torso !== 'jacket' && a.torso !== 'shirt') || trousered(a));

export function clothesFor(a, S) {
  const { info, y: Y, sides, W, curve } = S, col = (k) => a[k], list = [], S0 = sides.L.S0, el = 0.26, top = Y.neck, belted = beltAt(a, Y);
  const arms = () => melt(info.trunk, info.arm, mix(0.05, 0.012, clamp(info.armAt * 2.2))), legs = () => melt(info.trunk, info.leg, a.tail === 'fish' ? 0.06 : 0.045), turn = (x, z) => Math.atan2(x, z);
  // folds: how far out the cloth stands. Few of them, broad and soft, where a limb bends and where cloth is gathered
  const sleeve = (gather = 1) => { const t = info.armAt, w = info.armTurn; return 0.0036 * bell((t - 1.03) / 0.17) * roll(t * 23 + sin(w + 0.5) * 1.1 + 0.8) + 0.0042 * gather * bell((t - 1.62) / 0.13) * roll(t * 27 + sin(w * 2 + 0.6) * 0.9); };
  const waist = (x, y, z, m = 1) => 0.0034 * m * soft(Y.waist + 0.12, Y.hips + 0.07, y) * roll(turn(x, z) * 8 + sin(y * 15 + 1) * 0.9 + 2.6);
  const leggy = (x, y) => { const t = info.legAt, w = info.legTurn; return 0.0046 * bell((t - 1.03) / 0.13) * roll(t * 27 + sin(w + 0.4) * 1.1) + (boots ? 0.0042 : 0.0034) * bell((t - (boots ? 1.33 : 1.55)) / 0.12) * roll(t * 31 + sin(w * 2 + 2) * 0.9) + 0.0018 * bell((y - Y.crotch) / 0.05) * bell(w / 0.9) * roll(y * 70 + abs(x) * 50); };
  const band = (c, w = 0.013) => soft(w + 0.002, w - 0.002, c), say = (fold, two = -1) => { told.fold = fold; told.two = two; told.three = -1; };
  const add = (o) => { const f = o.at; o.away = (x, y, z) => { const [core, t, c, r = 0.006] = f(x, y, z); return cut(core - t, -c, r); }; o.over = (x, y, z) => { if (o.low && info.arm < min(info.trunk, info.leg)) return -1; /* (an arm that hangs beside them is not under them) */ return o.reach ? o.reach(x, y, z) : f(x, y, z)[2]; }; list.push(o); return o; };
  const boots = a.feet === 'boots' || a.feet === 'greaves', shod = a.feet !== 'bare', tucks = a.torso === 'shirt' || a.torso === 'jacket', robe = a.torso === 'robe', cloth = { rough: 0.86, sewn: 0.72 }, metal = { rough: 0.3, metal: 0.72 }, hide = { rough: 0.52, sewn: 1.9 };

  // ── the body's own ── shorts, and a band round the chest, under anything else
  if (a.tail === 'fish') add({ key: 'tail', low: true, paint: [a.tailColor || TAIL_COLOR, a.finColor || FIN_COLOR, a.finColor || FIN_COLOR], look: { rough: 0.34, metal: 0.12, scales: true }, at: (x, y, z) => { const w = info.legTurn, c = Y.hips + 0.055 + (z > 0 ? -0.05 * bell(x / 0.05) : 0.016 * bell(x / 0.06)) + 0.006 * Math.abs(sin(w * 9)) - y; told.fold = 0; told.two = 0.011 - c; told.three = clamp(info.legAt / 2); return [legs(), 0.0042 + 0.0025 * band(c, 0.011), c, 0.004]; } });
  else if (!trousered(a) && !(a.rider && a.torso !== 'none')) add({ key: 'shorts', low: true, paint: [robe ? col('primary') : col('secondary')], look: cloth, at: (x, y, z) => { const c = min(Y.waist - 0.045 - y, (0.5 - info.legAt) * 0.4), h = band(c, 0.012); say(0, 0.012 - c); return [legs(), 0.0055 + h * 0.002, c]; } });
  if (a.torso === 'none' && curve > 0.4) add({ key: 'band', ...(sewnTop(a) ? { reach: () => -1 } : {}), paint: [col('primary')], look: cloth, at: (x, y) => { const c = 0.082 - abs(y - Y.ribs - 0.118), h = band(c, 0.01); say(0, 0.01 - c); return [info.trunk, 0.006 + h * 0.002, min(c, info.arm - info.trunk - 0.002)]; } });

  // ── legs ──
  if (trousered(a)) {
    const steel = a.legs === 'armored', short = a.legs === 'shorts', end = short ? 0.8 : boots ? 1.93 : 1.76, turned = short ? 0.03 : 0.036;
    add({ key: 'trousers', low: true, paint: [col('secondary'), '~1.22'], look: cloth, at: (x, y, z) => {
      const t = info.legAt, c = min(Y.waist - 0.012 - y, y < Y.crotch + 0.08 ? (end - t) * 0.41 : 1), hem = boots && !short ? 0 : soft(turned + 0.004, turned - 0.005, c) * (t > 0.3 ? 1 : 0), f = leggy(x, y) * (1 - hem) * (short ? soft(0.8, 0.5, t) : 1), high = tucks ? 0.0075 * soft(Y.hips + 0.02, Y.waist - 0.03, y) : 0;
      say(f, boots && !short ? -1 : t > 0.3 ? turned - c : -1);
      const full = steel ? 0.007 : short ? 0.008 + 0.012 * soft(0.2, 0.8, t) : 0.0075 + 0.008 * soft(0.2, 0.6, t) * soft(1.95, 1.3, t) + (boots ? 0.012 * bell((t - 1.3) / 0.13) : 0);
      return [legs(), full + high + hem * 0.006 + f, c]; } });
    if (steel) add({ key: 'thighs', low: true, paint: [col('metal')], look: metal, at: (x, y, z) => { const t = info.legAt, w = abs(info.legTurn), plate = min((t - 0.24) * 0.43, (0.9 - t) * 0.43, (1.95 - w) * 0.06), knee = min((t - 0.85) * 0.43, (1.17 - t) * 0.41, (1.6 - w) * 0.055), c = max(plate, knee); say(0, 0.009 - c); return [info.leg, 0.018 + (knee > plate ? 0.009 + 0.009 * bell((t - 1) / 0.09) : 0) + band(c, 0.009) * 0.003, c, 0.004]; } });
  }
  if (shod) {
    const steel = a.feet === 'greaves', low = a.feet === 'shoes', tall = steel ? 1.08 : low ? 1.9 : 1.4, own = a.shape.parts.foot_L?.color, main = own || (steel ? col('metal') : LEATHER);
    // a shoe round the foot: a round toe, and a thick sole with a heel
    let edge = 0; const shoe = (x, y, z) => { const q = sides[info.s], { width, depth: h, len } = q.d, w = width / 2, [X, Yf, Z] = q.foot(x, y, z), lump = (u, v, t, r, s, e) => { const k = hypot((X - u) / r, (Yf - v) / s, (Z - t) / e); return (k - 1) * min(r, s, e); }; const up = clamp(Z / (len * 0.56)), ri = mix(0.045, 0.039, up) * (w / 0.0475), instep = hypot(X, Yf - mix(0.012, -h * 0.54, up), Z - len * 0.56 * up) - ri;
      let d = melt(instep, lump(0, -h * 0.6, -0.016, w * 0.94, h * 0.74, len * 0.2), 0.03); d = melt(d, lump(q.k * 0.004, -h * 0.6, len * 0.6, w * 1.2, h * 0.7, len * 0.29), 0.04); edge = -h + 0.024 - Yf; const sole = soft(-0.0025, 0.0025, edge), arch = low ? 0 : 0.011 * bell((Z - len * 0.2) / 0.026), cap = abs(Z - len * 0.52 - X * X * 5);
      d -= sole * 0.0075 + (steel ? 0.0018 * roll(Z * 170) * soft(0.05, 0.09, Z) : -0.0016 * bell(cap / 0.0028) * (1 - sole)); return [cut(d, -h + arch - Yf, 0.006), sole]; };
    list.push({ key: 'boots', paint: [main, steel ? '#2b2622' : low ? LINEN : DARK, steel ? BRASS : own ? '~1.35' : '#95683f'], look: steel ? metal : hide,
      away: (x, y, z) => { if (info.legAt < 1) return 1; const t = info.legAt, [f] = t > 1.7 ? shoe(x, y, z) : [1], up = (t - tall) * 0.41, deep = 0.064 - 0.01 * bell(info.legTurn / 0.5);
        const cuff = steel ? band(up, 0.01) * 0.0045 : low ? band(up, 0.012) * 0.004 : soft(deep + 0.005, deep - 0.005, up) * (0.006 + 0.011 * clamp(up / deep)), fold = steel || low ? 0 : 0.0036 * bell((t - 1.84) / 0.11) * roll(t * 42 + sin(info.legTurn) * 1.1), strap = steel || low ? 0 : soft(0.0125, 0.0105, abs((t - 1.72) * 0.41 - 0.006 * sin(info.legTurn))), shin = steel ? 0.007 * bell(info.legTurn / 0.22) : 0;
        const shaft = cut(info.leg - 0.0155 - cuff - strap * 0.004 - fold - shin, -up, 0.007), d = melt(shaft, f, 0.026); told.fold = fold; told.two = t > 1.7 ? edge : -1;
        told.three = shaft < f + 0.01 ? (steel ? 0.01 - up : low ? -1 : max(up > -0.01 ? deep - up : -1, 0.0115 - abs((t - 1.72) * 0.41 - 0.006 * sin(info.legTurn)))) : -1; return d; },
      over: () => max((info.legAt - tall - (steel ? 0.02 : 0.05)) * 0.41, info.legAt > (low ? 1.95 : 1.9) ? 0.02 : -1) });
  }

  // ── the trunk and arms ──
  const belt = () => belts(a) && add({ key: 'belt', low: true, paint: [robe ? col('secondary') : LEATHER, '~1.3', '~0.6'], look: hide, at: (x, y) => { const c = 0.0235 - abs(y - belted - 0.004 * sin(turn(x, 0.1))), h = band(c, 0.005); say(0, 0.005 - c); return [legs(), (tucks ? 0.018 : 0.0235) + h * 0.0022, c, 0.005]; } });
  if (a.torso !== 'none') {
    const mail = a.torso === 'chainmail', plate = a.torso === 'plate', vest = a.torso === 'leather', tunic = a.torso === 'tunic', shirt = a.torso === 'shirt', jacket = a.torso === 'jacket', under = plate || mail, deep = vest ? 0.085 : robe ? 0.135 : tunic ? 0.105 : shirt ? 0.06 : 0.03;
    // an opening for the neck: a V (its point is round), or a round one
    const up = (X) => { const v = X - S.neck * 1.35; return top + 0.65 * (v + hypot(v, 0.03)); }, vee = (dip) => (x, y, z) => { const X = abs(x), back = up(X) + 0.004 - y; return melt(back, (top - dip + hypot(X, 0.012) * 1.75 - 0.021 - y) * 0.5 + max(0, X - 0.06) * 0.6 + 0.25 * soft(0.02, -0.05, z), 0.02); };
    const round = (x, y, z) => { const X = abs(x); return up(X) + 0.002 - y - 0.034 * bell(X / 0.055) * soft(-0.02, 0.04, z); };
    const neckline = under || jacket ? round : vee(deep), tucked = tucks && a.rider ? Y.hips - 0.045 : tucks ? Y.waist - (a.legs === 'skirt' ? 0.058 : 0.07) : vest || plate ? Y.hips - 0.035 : belted - 0.042; // (below the belt hangs the cloth of buildOutfit)
    // a linen shirt that shows in the opening
    if (tunic || robe) add({ key: 'linen', paint: [LINEN], look: cloth, at: (x, y, z) => { const c = min(round(x, y, z), y - Y.ribs + 0.02, info.arm - info.trunk + 0.02), h = band(c, 0.009); say(0, 0.009 - c); return [info.trunk, 0.005 + h * 0.004, c, 0.009]; }, reach: (x, y, z) => min(round(x, y, z), y - Y.ribs, info.arm - info.trunk) });
    const end = robe ? 1.84 : shirt ? 1.12 : jacket ? 0.62 : 1.92, wide = robe ? 0.032 : tunic ? 0.05 : shirt ? 0.036 : under ? 0.03 : 0.014, lapel = tunic ? 0.024 : robe ? 0.034 : shirt ? 0.03 : under ? 0.016 : 0.012;
    add({ key: 'shirt', paint: under ? [col('metal'), LEATHER] : jacket ? [LINEN, '~0.9'] : [col('primary'), shirt ? '~1.18' : vest ? '~1.2' : col('secondary'), '~1.12'], look: under ? { rough: 0.46, metal: 0.58, mail: true } : cloth,
      at: (x, y, z) => { const t = info.armAt, inArm = info.arm < info.trunk + 0.02 && t > 0.25, wrist = (end - t) * el, n = neckline(x, y, z), c = jacket ? min(n, y - tucked, info.arm - info.trunk + 0.01) : inArm ? wrist : min(n, y - tucked), cuff = inArm ? soft(wide + 0.004, wide - 0.005, wrist) : 0, trim = inArm ? 0 : soft(lapel + 0.004, lapel - 0.005, n);
        const gather = tunic || vest ? 1 : 0, f = under ? 0 : (inArm ? sleeve(gather) * (1 - cuff) * (shirt || jacket ? soft(end, end - 0.25, t) : 1) : 0) + waist(x, y, z, jacket ? 0 : 1) * (1 - trim), puff = under ? 0 : robe ? 0.052 * soft(0.9, 1.84, t) ** 1.4 : gather ? 0.019 * soft(0.75, 1.5, t) * soft(1.78, 1.66, t) : shirt ? 0.009 * soft(0.3, 1, t) : 0;
        // the strip the buttons are on
        const strip = (tunic || shirt) && z > 0 && !inArm ? abs(x) - 0.0165 : 1, flap = strip < 1 ? soft(0.001, -0.002, strip) * (1 - trim) : 0;
        say(f, inArm ? wide - wrist : lapel - n); told.three = n > lapel ? -strip : -1;
        let core = (a.rider && !inArm && y < Y.waist ? melt(info.trunk, info.leg, 0.09) - 0.016 * soft(Y.waist, Y.hips, y) : arms()) - (inArm ? puff : 0); const thick = (mail ? 0.011 : 0.0085) + 0.002 * soft(0.3, 0.9, t) + cuff * (jacket ? 0 : under ? 0.0035 : 0.0055) + trim * (under ? 0.004 : 0.005) + flap * 0.0022 + f;
        if (robe && inArm && t > 1.7) core = max(core, thick * 2 - 0.013 - core); return [core, thick, c, robe && inArm ? 0.007 : 0.011]; },
      reach: (x, y, z) => { const t = info.armAt, inArm = info.arm < info.trunk + 0.02 && t > 0.25; return inArm ? ((robe ? 1.5 : end) - t) * el : min(neckline(x, y, z), y - (tucks ? Y.waist - 0.02 : tucked)); } });
    // a jacket, open at the front, over the belt
    if (jacket) { belt(); const low = Y.hips - 0.025, stop = 1.9, front = (x, y, z) => (z > 0 ? abs(x) - 0.028 - 0.05 * soft(Y.ribs + 0.04, top, y) - 0.03 * soft(Y.waist, low, y) ** 2 : 1); add({ key: 'jacket', low: true, paint: [col('primary'), col('secondary')], look: cloth,
      at: (x, y, z) => { const t = info.armAt, inArm = info.arm < info.trunk + 0.02 && t > 0.25, wrist = (stop - t) * el, n = min(up(abs(x)) + 0.01 - y, front(x, y, z)), c = inArm ? wrist : min(n, y - low), cuff = inArm ? soft(0.038, 0.029, wrist) : 0, trim = inArm ? 0 : soft(0.028, 0.019, c), f = (inArm ? sleeve(0.8) * (1 - cuff) : waist(x, y, z, 0.6) * (1 - trim));
        say(f, inArm ? 0.034 - wrist : 0.024 - c); return [melt(arms(), info.leg, 0.045), 0.0185 + (inArm ? 0.008 * soft(0.7, 1.4, t) * soft(1.78, 1.66, t) - 0.004 * soft(0.3, 0.8, t) : 0.012 * soft(Y.waist + 0.08, Y.waist - 0.03, y)) + max(cuff, trim) * 0.005 + f, c, 0.011]; },
      reach: (x, y, z) => { const t = info.armAt; return info.arm < info.trunk + 0.02 && t > 0.25 ? (stop - t) * el : min(front(x, y, z), y - low, top + 0.02 - y); } }); }
    if (vest || plate) {
      const hole = S0.x * 0.83, low = plate ? Y.waist + 0.02 : a.legs === 'skirt' ? belted - 0.035 : Y.hips - 0.02;
      add({ key: 'vest', paint: vest ? [col('secondary'), '~1.4'] : [col('metal'), BRASS], look: vest ? hide : metal,
        at: (x, y, z) => { const X = abs(x), v = plate ? top - 0.035 + X * 0.5 : Y.ribs + 0.12 + hypot(X, 0.015) * 2.1, point = vest && z > 0 ? 0.024 * bell((X - 0.05) / 0.045) : 0, c = min((hole - X) * 0.9 + 0.03 * soft(Y.neck - 0.06, Y.ribs, y) + 0.12 * soft(Y.ribs, Y.waist, y), z > 0 ? (v - y) * (plate ? 0.9 : 0.42) : top - 0.006 - y, y - low + point), wide = plate ? 0.013 : 0.015, h = soft(wide + 0.004, wide - 0.005, c), f = vest ? waist(x, y, z, 0.4) * (1 - h) * soft(Y.hips + 0.02, Y.waist, y) : 0, skirt = !vest ? 0 : a.legs === 'skirt' ? -0.011 * soft(belted + 0.02, belted - 0.01, y) : 0.013 * soft(Y.waist - 0.02, low, y), split = vest && z > 0 ? 0.004 * bell(x / 0.0035) : 0;
          say(f - split, wide - c);
          return [vest && y < Y.waist ? melt(info.trunk, info.leg, 0.09) : info.trunk, skirt + (plate ? 0.023 + 0.008 * bell(x / 0.03) * (z > 0 ? 1 : 0) + 0.006 * bell((y - Y.ribs - 0.09) / 0.06) * (z > 0 ? 1 : 0) : 0.018) + h * 0.005 + f - split, c, 0.01]; } });
      if (plate) for (const [key, from, to] of [['guards', 1.18, 1.86]]) add({ key, paint: [col('metal'), BRASS], look: metal, at: () => { const t = info.armAt, c = min((t - from) * el, (to - t) * el), h = band(c, 0.011); say(0, 0.011 - c); return [info.arm, 0.0185 + 0.006 * soft(1.8, 1.2, t) + h * 0.0045, c, 0.005]; } });
      if (plate) add({ key: 'faulds', low: true, paint: [col('metal'), '#c9a227'], look: metal, at: (x, y) => { const c = min(Y.waist + 0.045 - y, y - (Y.hips + 0.05)), s = ((y - Y.hips) / 0.034) % 1; say(0); return [legs(), 0.017 + 0.007 * (1 - (s < 0 ? s + 1 : s)), c, 0.004]; } });
    }
  }
  if (a.torso !== 'jacket') belt();
  return list;
}
