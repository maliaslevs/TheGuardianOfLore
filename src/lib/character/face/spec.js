// What a face is like: its shape, eyes, brows, nose and lips, each a ready-made kind that can be adjusted, and what it expresses.
// All in numbers, so that any two can be mixed. 1 (or 0 where it goes both ways) is usual.
const list = (s) => s.split(',').map((p) => { const [id, label] = p.split(':'); return { id, label }; });
export const FACE_SHAPES = list('oval:Oval,round:Round,heart:Heart,square:Square,long:Long,diamond:Diamond,triangle:Soft triangle');
export const NOSES = list('button:Button,upturned:Upturned,straight:Straight,small:Small tip,round:Round,broad:Wide and soft,narrow:Narrow,roman:Roman,hooked:Hooked,long:Long,flat:Flat');
export const EYE_SHAPES = list('almond:Almond,round:Doe,cat:Fox,sleepy:Hooded,wide:Wide-set,downturned:Downturned,narrow:Narrow');
export const BROWS = list('soft:Soft,arched:Arched,straight:Straight,bushy:Bushy,tapered:Tapered,none:None');
export const LIPS = list('bow:Cupid’s bow,full:Full,thin:Thin,wide:Wide,heart:Heart-shaped');
export const PUPILS = list('round:Round,slit:Slit,goat:Sideways,none:Glowing');
export const EXPRESSIONS = list('calm:Calm,smile:Smiling,grin:Grinning,smirk:Smirking,confident:Confident,shy:Shy,thoughtful:Thoughtful,worried:Worried,sad:Sad,angry:Angry,fierce:Fierce,surprised:Surprised,sleepy:Sleepy');

//         cheek: how wide the cheekbones · jaw: the corners of it · chin: how wide · drop: how far down it is · full: round cheeks · brow: how wide the forehead
const SHAPE = {
  oval: {}, round: { cheek: 1.04, jaw: 1.1, chin: 1.2, drop: -0.0055, full: 1.7 }, heart: { cheek: 1.05, jaw: 0.88, chin: 0.8, drop: 0.001, brow: 1.04 }, square: { cheek: 1.02, jaw: 1.24, chin: 1.5, drop: -0.001, full: 0.6 }, long: { cheek: 0.95, jaw: 0.98, chin: 1.06, drop: 0.0085, full: 0.6 }, diamond: { cheek: 1.09, jaw: 0.92, chin: 0.92, drop: 0.002, brow: 0.95, full: 0.3 }, triangle: { cheek: 0.99, jaw: 1.2, chin: 1.16, drop: -0.001, brow: 0.93, full: 1.25 },
};
//         len: how far down · wide: the wings · tip: how big its end · up: the end turned up · bridge: how high · hump: a bend in it · out: how far it stands out
const NOSE = {
  button: {}, upturned: { len: -0.0035, up: 0.0062, tip: 0.96, wide: 0.92, bridge: 0.5, out: 0.001 }, straight: { len: 0.005, up: -0.0012, tip: 0.82, bridge: 2.4, out: 0.004 }, small: { len: -0.002, tip: 0.66, wide: 0.76, bridge: 1, out: -0.0022 }, round: { tip: 1.75, wide: 1.3, out: 0.003, up: 0.0008 }, broad: { tip: 1.38, wide: 1.95, len: 0.003, bridge: 0.7 }, narrow: { tip: 0.68, wide: 0.62, len: 0.004, bridge: 2.1, out: 0.003 },
  roman: { len: 0.0055, bridge: 2.6, hump: 0.0036, tip: 0.98, out: 0.0045, up: -0.0014 }, hooked: { len: 0.007, bridge: 2.4, hump: 0.0048, tip: 0.98, out: 0.0065, up: -0.0062 }, long: { len: 0.0115, bridge: 2, tip: 1.08, wide: 1.05, out: 0.007 }, flat: { bridge: -0.6, tip: 1.25, wide: 1.9, out: -0.0065, len: -0.001 },
};
//         tall: how far open · tilt: the outer corner higher · hood: how low the upper lid lies · wide · apart
const EYES = { almond: {}, round: { tall: 1.2, tilt: 0.2 }, cat: { tall: 0.94, tilt: 2.6, wide: 1.05 }, sleepy: { tall: 0.88, hood: 0.28 }, wide: { apart: 1.07 }, downturned: { tilt: -1.1, tall: 1 }, narrow: { tall: 0.74, wide: 1.05, tilt: 1.3 } };
//         arch: how high it bends · thick · taper: how thin its end · out: where the bend is
const BROW = { soft: {}, arched: { arch: 1.9, taper: 1.1, out: 0.68 }, straight: { arch: 0.15 }, bushy: { thick: 1.65, taper: 0.7, arch: 0.8 }, tapered: { thick: 0.9, taper: 1.25, arch: 1.3 }, none: { thick: 0 } };
//         up, low: how full each lip · bow: the dip in the middle · wide · heart: full in the middle, small at the sides
const LIP = { bow: {}, full: { up: 1.3, low: 1.35, bow: 0.7 }, thin: { up: 0.6, low: 0.62, bow: 0.8 }, wide: { wide: 1.17, up: 0.9 }, heart: { up: 1.22, low: 1.15, bow: 1.9, wide: 0.88, heart: 1 } };
//         smile (−1 to 1) · open: the mouth · side: more on one side · inner, lift: the brows · lid: how open the eyes · squint: the lower lids · round: the mouth as for "oh" · look: [aside, up]
const EXPRESS = {
  calm: { smile: 0.3 }, smile: { smile: 0.72, squint: 0.22, lift: 0.15 }, grin: { smile: 0.85, open: 0.6, squint: 0.36, lift: 0.25 }, smirk: { smile: 0.55, side: 0.85, lid: 0.9, lift: 0.2, one: 0.7, squint: 0.15 }, confident: { smile: 0.48, side: 0.35, lid: 0.8, inner: -0.25, squint: 0.2 }, shy: { smile: 0.42, side: 0.2, inner: 0.45, lid: 0.86, look: [0.5, -0.45] },
  thoughtful: { smile: 0.05, side: 0.3, one: 0.6, lift: 0.1, look: [-0.5, 0.55] }, worried: { smile: -0.3, inner: 0.9, lift: 0.25, open: 0.12 }, sad: { smile: -0.62, inner: 1, lid: 0.8, look: [0, -0.35] }, angry: { smile: -0.5, inner: -1, lid: 0.82, squint: 0.35 }, fierce: { smile: -0.15, inner: -1, open: 0.55, lid: 0.95, squint: 0.4 }, surprised: { smile: 0.05, open: 0.72, round: 1, lift: 1, lid: 1.2 }, sleepy: { smile: 0.12, lid: 0.42, inner: 0.15, lift: 0.2 },
};
// style: 0 natural features, 1 a storybook face with large eyes and a small nose
export const DEFAULT_FACE = { style: 0.8, shape: 'oval', nose: 'button', eye: 'almond', brow: 'soft', lip: 'bow', pupil: 'round', mood: 'calm', jaw: 1, cheeks: 1, chin: 0, long: 0, eyeSize: 1, eyeApart: 1, eyeTilt: 0, eyeDepth: 0, noseWidth: 1, noseLong: 0, noseUp: 0, bridge: 1, lipUp: 1, lipLow: 1, mouth: 1, corners: 0, brows: 1, browHigh: 0, browArch: 0, lashes: null, blush: 0.5, makeup: 0, shade: '#8a4a78', lipColor: null };
const { min, max, round } = Math, clamp = (v, a, b) => min(b, max(a, v)), n = (v, or = 1) => (typeof v === 'number' && Number.isFinite(v) ? v : or), r3 = (v) => round(v * 1e4) / 1e4;

// The shape of someone's face (this decides how it is sculpted), and what it expresses (this moves it)
export function faceOf(a) {
  const f = { ...DEFAULT_FACE, ...(a.face || {}) }, S = clamp(n(a.features, 0.5), 0, 1), s = { cheek: 1, jaw: 1, chin: 1, drop: 0, full: 1, brow: 1, ...SHAPE[f.shape] }, q = { len: 0, wide: 1, tip: 1, up: 0, bridge: 1, hump: 0, out: 0, ...NOSE[f.nose] }, e = { tall: 1, tilt: 1, hood: 0, wide: 1, apart: 1, ...EYES[f.eye] }, b = { arch: 1, thick: 1, taper: 1, out: 0.6, ...BROW[f.brow] }, l = { up: 1, low: 1, bow: 1, wide: 1, heart: 0, ...LIP[f.lip] }, wide = clamp(n(f.noseWidth), 0.6, 1.6), soft = n(a.face?.fat ?? a.body?.fat, 0.25) - 0.25, both = (v) => clamp(n(v, 0), -1, 1);
  const spec = { S, toon: clamp(n(f.style, 0.8), 0, 1), cheek: s.cheek * (1 + 0.035 * (clamp(n(f.cheeks), 0.4, 1.8) - 1) + 0.05 * soft), full: s.full * clamp(n(f.cheeks), 0.4, 1.8) + 1.5 * soft, jaw: s.jaw * clamp(n(f.jaw), 0.7, 1.4) * (1 + 0.14 * soft), chin: s.chin * (1 + 0.1 * soft), drop: s.drop + both(f.chin) * 0.0075, long: both(f.long) * 0.06, brow: s.brow,
    nLen: q.len + both(f.noseLong) * 0.0065, nWide: q.wide * wide, nTip: q.tip * (0.7 + 0.3 * wide), nUp: q.up + both(f.noseUp) * 0.0045, nBridge: q.bridge * clamp(n(f.bridge), 0, 2.2), nHump: q.hump, nOut: q.out + both(f.noseLong) * 0.0015,
    eSize: clamp(n(f.eyeSize), 0.75, 1.3), eTall: e.tall * (1 - 0.1 * S), eTilt: e.tilt + both(f.eyeTilt) * 2.4, eHood: e.hood + 0.1 * S, eWide: e.wide, apart: e.apart * clamp(n(f.eyeApart), 0.88, 1.12), eDeep: both(f.eyeDepth) * 0.0035,
    up: l.up * clamp(n(f.lipUp), 0.4, 1.7) * (1 - 0.3 * S), low: l.low * clamp(n(f.lipLow), 0.4, 1.7) * (1 - 0.26 * S), bow: l.bow, heart: l.heart, mouth: l.wide * clamp(n(f.mouth), 0.78, 1.28), corner: both(f.corners) * 0.6,
    bThick: b.thick * clamp(n(f.brows), 0.4, 1.8) * (0.84 + 0.46 * S), bArch: b.arch + both(f.browArch) * 1.3, bTaper: b.taper, bOut: b.out, bHigh: both(f.browHigh) * 0.0052, lashes: clamp(n(f.lashes, 1 - 1.5 * max(0, S - 0.3)), 0, 1) };
  for (const k of Object.keys(spec)) spec[k] = r3(spec[k]); if (a.quick) spec.quick = 1; return spec;
}
export const NO_MOOD = { smile: 0, open: 0, side: 0, inner: 0, lift: 0, one: 0, lid: 1, squint: 0, round: 0, look: [0, 0], shut: 0 };
export const moodOf = (a) => { const m = { ...NO_MOOD, ...(EXPRESS[a.face?.mood] || EXPRESS.calm) }; m.smile = clamp(m.smile + clamp(n(a.face?.corners, 0), -1, 1) * 0.5, -1, 1.15); return m; };
export const paintOf = (a) => ({ ...DEFAULT_FACE, ...(a.face || {}) });
export function parseFace(f) { const v = f && typeof f === 'object' ? f : {}; return { ...DEFAULT_FACE, ...v }; }
