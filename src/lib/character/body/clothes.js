import { bell, clamp, cut, melt, mix, soft } from './shape';

// What is worn close to the body: each piece is the body's own shape, a little larger, with folds where cloth
// gathers and a band along its edges. Pieces are listed from the skin outwards.
// All of it reads S.info, which must hold the body's measurements at that place.
//   away(x, y, z)   how far a place is from the piece (and `told` is set: how deep in a fold it is, and how far inside its second and third colour)
//   over(x, y, z)   how far it reaches past a place (above 0: what lies under it is not drawn)
//   paint, look     its colours, and what it is made of · on: only this side of the body may be hidden under it
const { abs, sin, min, max, hypot } = Math, LEATHER = '#6b4630', DARK = '#3a2519';
// a top or dress that was designed in the app takes the place of the chest band once it is sewn (see lib/fashion): until then there is one, with skin under it
export const sewnTop = (a) => !!a.sewn || !!a.customs?.some((c) => c.sewn && (c.slot === 'top' || c.slot === 'dress'));
export const told = { fold: 0, two: -1, three: -1 };

export function clothesFor(a, S) {
  const { info, y: Y, sides, W, curve } = S, col = (k) => a[k], list = [], S0 = sides.L.S0, el = 0.26, top = Y.neck;
  const arms = () => melt(info.trunk, info.arm, mix(0.05, 0.012, clamp(info.armAt * 2.2))), legs = () => melt(info.trunk, info.leg, 0.045), turn = (x, z) => Math.atan2(x, z);
  // folds: how far out the cloth stands
  const sleeve = () => { const t = info.armAt, w = info.armTurn; return 0.0042 * bell((t - 1.02) / 0.2) * sin(t * 40 + sin(w * 2 + 1) * 1.7) + 0.0045 * bell((t - 1.68) / 0.13) * sin(t * 52 + sin(w * 3) * 1.4) + 0.0026 * bell((t - 0.2) / 0.2) * sin(w * 4 + t * 16); };
  const waist = (x, y, z, m = 1) => 0.0026 * m * soft(Y.waist + 0.1, Y.hips + 0.06, y) * sin(turn(x, z) * 11 + sin(y * 21 + 1) * 1.3) + 0.0022 * m * bell((y - Y.ribs - 0.03) / 0.07) * sin(abs(x) * 60 - y * 55);
  const leggy = (x, y) => { const t = info.legAt, w = info.legTurn; return 0.0046 * bell((t - 1.02) / 0.14) * sin(t * 44 + sin(w * 2) * 1.6) + 0.0062 * bell((t - 1.5) / 0.17) * sin(t * 40 + sin(w * 2 + 2) * 1.5) + 0.0036 * bell((y - Y.crotch) / 0.06) * bell(info.legTurn / 1.1) * sin(y * 95 + abs(x) * 70); };
  const band = (c, w = 0.013) => soft(w + 0.002, w - 0.002, c), say = (fold, two = -1) => { told.fold = fold; told.two = two; told.three = -1; };
  const add = (o) => { const f = o.at; o.away = (x, y, z) => { const [core, t, c, r = 0.006] = f(x, y, z); return cut(core - t, -c, r); }; o.over = (x, y, z) => { return o.reach ? o.reach(x, y, z) : f(x, y, z)[2]; }; list.push(o); return o; };
  const boots = a.feet !== 'bare', robe = a.torso === 'robe', cloth = { rough: 0.86 }, metal = { rough: 0.36, metal: 0.7 }, hide = { rough: 0.6 };

  // ── the body's own ── shorts, and a band round the chest, under anything else
  if (a.legs === 'none' || a.legs === 'skirt') add({ key: 'shorts', paint: [col('secondary')], look: cloth, at: (x, y, z) => { const c = min(Y.waist - 0.045 - y, (0.5 - info.legAt) * 0.4), h = band(c, 0.012); say(0, 0.012 - c); return [legs(), 0.0055 + h * 0.002, c]; } });
  if (a.torso === 'none' && curve > 0.4) add({ key: 'band', ...(sewnTop(a) ? { reach: () => -1 } : {}), paint: [col('primary')], look: cloth, at: (x, y) => { const c = 0.082 - abs(y - Y.ribs - 0.118), h = band(c, 0.01); say(0, 0.01 - c); return [arms(), 0.006 + h * 0.002, info.arm < info.trunk + 0.004 ? min(c, (0.1 - info.armAt) * 0.3) : c]; } });

  // ── legs ──
  if (a.legs === 'pants' || a.legs === 'armored') {
    const steel = a.legs === 'armored', end = boots ? 1.93 : 1.74;
    add({ key: 'trousers', paint: [col('secondary')], look: cloth, at: (x, y, z) => { const t = info.legAt, c = min(Y.waist - 0.012 - y, y < Y.crotch + 0.08 ? (end - t) * 0.41 : 1), hem = boots ? 0 : band(c, 0.034), f = leggy(x, y) * (1 - hem), seam = 0.0016 * bell((abs(info.legTurn) - 1.5) / 0.05) * soft(0.2, 0.4, t); say(f, boots ? -1 : 0.034 - c); return [legs(), 0.0075 + 0.006 * soft(0.25, 0.8, t) * soft(1.95, 1.4, t) + hem * 0.006 + f - seam, c]; } });
    if (steel) add({ key: 'thighs', paint: [col('metal')], look: metal, at: (x, y, z) => { const t = info.legAt, w = abs(info.legTurn), plate = min((t - 0.24) * 0.43, (0.86 - t) * 0.43, (1.95 - w) * 0.06), knee = min((t - 0.88) * 0.43, (1.14 - t) * 0.41, (1.5 - w) * 0.05), c = max(plate, knee); say(0, 0.009 - c); return [info.leg, 0.018 + (knee > plate ? 0.011 * bell((t - 1) / 0.09) : 0) + band(c, 0.009) * 0.003, c, 0.004]; } });
  }
  if (boots) {
    const steel = a.feet === 'greaves', tall = steel ? 1.12 : 1.4, own = a.shape.parts.foot_L?.color, main = own || (steel ? col('metal') : LEATHER);
    // a shoe round the foot
    let edge = 0; const shoe = (x, y, z) => { const q = sides[info.s], { width, depth: h, len } = q.d, w = width / 2, [X, Yf, Z] = q.foot(x, y, z), lump = (u, v, t, r, s, e) => { const k = hypot((X - u) / r, (Yf - v) / s, (Z - t) / e); return (k - 1) * min(r, s, e); }; const up = clamp(Z / (len * 0.56)), ri = mix(0.043, 0.036, up) * (w / 0.0475), instep = hypot(X, Yf - mix(0.012, -h * 0.56, up), Z - len * 0.56 * up) - ri;
      let d = melt(instep, lump(0, -h * 0.62, -0.018, w * 0.88, h * 0.72, len * 0.19), 0.03); d = melt(d, lump(q.k * 0.004, -h * 0.68, len * 0.6, w * 1.14, h * 0.66, len * 0.27), 0.035); edge = -h + 0.019 - Yf; const sole = soft(-0.002, 0.002, edge); d -= sole * 0.006 + (steel ? 0.0016 * sin(Z * 170) * soft(0.05, 0.09, Z) : 0); return [cut(d, -h - Yf, 0.006), sole]; };
    list.push({ key: 'boots', paint: [main, steel ? '#2b2622' : DARK, steel ? main : '#8a6040'], look: steel ? metal : hide,
      away: (x, y, z) => { if (info.legAt < 1) return 1; const t = info.legAt, [f] = t > 1.75 ? shoe(x, y, z) : [1], up = (t - tall) * 0.41, cuff = steel ? band(up, 0.008) * 0.25 : soft(0.062, 0.054, up), fold = steel ? 0 : 0.0032 * bell((t - 1.88) / 0.09) * sin(t * 60 + sin(info.legTurn * 2) * 1.5), strap = steel ? 0 : soft(0.013, 0.011, abs((t - 1.7) * 0.41)), shin = steel ? 0.007 * bell(info.legTurn / 0.22) : 0; const shaft = cut(info.leg - 0.0145 - cuff * 0.0095 - strap * 0.0035 - fold - shin, -up, 0.007); const d = melt(shaft, f, 0.024); told.fold = fold; told.two = f < shaft + 0.01 ? edge : -1; told.three = shaft < f + 0.01 ? max(steel ? 0.008 - up : up > -0.01 ? 0.058 - up : -1, steel ? -1 : 0.012 - abs((t - 1.7) * 0.41)) : -1; return d; },
      over: () => { return max((info.legAt - tall - 0.05) * 0.41, info.legAt > 1.9 ? 0.02 : -1); } });
  }

  // ── the trunk and arms ──
  if (a.torso !== 'none') {
    const mail = a.torso === 'chainmail', plate = a.torso === 'plate', vest = a.torso === 'leather', deep = vest || robe ? 0.125 : a.torso === 'tunic' ? 0.1 : 0.03;
    const neckline = (x, y, z) => { const back = top + 0.016 + max(0, abs(x) - S.neck * 1.35) * 1.3 - y; return z > -0.01 ? min(back, (top - deep + abs(x) * mix(2.6, 1.2, bell(x / 0.02)) - y) * 0.45 + 0.004 + max(0, abs(x) - 0.06) * 0.6) : back; };
    const under = plate || mail, end = robe ? 1.84 : 1.93;
    add({ key: 'shirt', paint: under ? [col('metal'), LEATHER] : [col('primary'), robe || a.torso === 'tunic' ? col('secondary') : null], look: under ? { rough: 0.5, metal: 0.55, mail: true } : cloth,
      at: (x, y, z) => { const t = info.armAt, inArm = info.arm < info.trunk + 0.02 && t > 0.25, wrist = (end - t) * el, c = min(inArm ? wrist : neckline(x, y, z), y - (Y.hips - 0.035)), cuff = inArm ? (robe ? band(c, 0.022) : soft(0.05, 0.045, wrist)) : 0, hem = inArm ? 0 : band(c, 0.012), f = under ? 0 : (inArm ? sleeve() * (1 - cuff) : 0) + waist(x, y, z), puff = under ? 0 : robe ? 0.05 * soft(0.9, 1.84, t) ** 1.4 : 0.015 * soft(0.95, 1.45, t) * soft(1.76, 1.68, t);
        say(f, inArm ? (robe ? 0.022 - c : 0.048 - wrist) : 0.012 - c); let core = arms() - (inArm ? puff : 0); const thick = (mail ? 0.011 : 0.0075) + 0.002 * soft(0.3, 0.9, t) + max(cuff, hem) * 0.0032 + f; if (robe && inArm && t > 1.7) core = max(core, thick * 2 - 0.0095 - core); return [core, thick, c, robe ? 0.003 : 0.006]; },
      reach: (x, y, z) => { const t = info.armAt, inArm = info.arm < info.trunk + 0.02 && t > 0.25; return min(inArm ? ((robe ? 1.5 : end) - t) * el : neckline(x, y, z), y - (Y.hips - 0.035)); } });
    if (vest || plate) {
      const hole = S0.x * 0.83, low = plate ? Y.waist + 0.02 : Y.hips - 0.05;
      add({ key: 'vest', paint: vest ? [col('secondary'), '#a9825a'] : [col('metal'), '#c9a227'], look: vest ? hide : metal,
        at: (x, y, z) => { const X = abs(x), v = plate ? top - 0.035 + X * 0.5 : Y.ribs + 0.15 + X * 2.5, c = min((hole - X) * 0.9 + 0.03 * soft(Y.neck - 0.06, Y.ribs, y), z > 0 ? (v - y) * (plate ? 0.9 : 0.37) : top - 0.006 - y, y - low - (z > 0 && vest ? 0.028 * soft(0.09, 0, abs(X - 0.05)) * -1 : 0)), h = band(c, plate ? 0.011 : 0.012), f = vest ? waist(x, y, z, 0.55) : 0, split = vest && z > 0 ? 0.004 * bell(x / 0.0035) : 0; say(f - split, (plate ? 0.011 : 0.012) - c); return [info.trunk, (plate ? 0.023 + 0.009 * bell(x / 0.028) * (z > 0 ? 1 : 0) : 0.0165) + h * 0.003 + f - split, c, 0.005]; } });
      if (plate) for (const [key, from, to] of [['guards', 1.18, 1.86]]) add({ key, paint: [col('metal'), '#c9a227'], look: metal, at: () => { const t = info.armAt, c = min((t - from) * el, (to - t) * el), h = band(c, 0.009); say(0, 0.009 - c); return [info.arm, 0.0185 + 0.006 * soft(1.8, 1.2, t) + h * 0.003, c, 0.004]; } });
      if (plate) add({ key: 'faulds', paint: [col('metal'), '#c9a227'], look: metal, at: (x, y) => { const c = min(Y.waist + 0.045 - y, y - (Y.hips + 0.05)), s = ((y - Y.hips) / 0.034) % 1; say(0); return [legs(), 0.017 + 0.007 * (1 - (s < 0 ? s + 1 : s)), c, 0.004]; } });
    }
  }
  if (a.torso !== 'none' || a.legs === 'pants' || a.legs === 'armored') add({ key: 'belt', paint: [robe ? col('secondary') : LEATHER, DARK], look: hide, at: (x, y) => { const c = 0.0235 - abs(y - Y.hips - 0.056 - 0.004 * sin(turn(x, 0.1))), h = band(c, 0.004); say(0); return [legs(), 0.0225 + h * 0.0012, c, 0.004]; } });
  return list;
}
