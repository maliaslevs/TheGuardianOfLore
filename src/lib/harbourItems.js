// The boats and the furniture of a harbour, as they are listed and drawn on a plan. Their shapes are in room/decor/boatPieces.js and
// harbourPieces.js, and the small things in seaGoods.js. Boats lie along x with their bow to the right.
export const HARBOUR_HUES = {
  hullwood: '#8a5a34', tarred: '#3a2c22', sailcloth: '#efe6d0', tarrope: '#a98f62', seairon: '#4b5257', wetwood: '#7c6a54', weathered: '#a4937a', boatred: '#a9382f', boatblue: '#2f5f86', boatwhite: '#eef0ea', boatgreen: '#2f6a55', brassy: '#d0a447', netting: '#7d8f7f', buoyred: '#d2412f', fishsilver: '#b9c6cc', fishblue: '#5c7f95', lobster: '#a33a26', crabshell: '#c5562e', ice: '#e6f2f6', foamwhite: '#f4f8f7', lampglow: '#ffd890', portglass: '#6d93a3', gunport: '#2a211b', slick: '#1f2126', gullwing: '#aab3b8', gullwhite: '#f7f7f2', shellpink: '#efc6b4', hoverglow: '#5fe0ff', swanwhite: '#f8f6ef', straplight: '#f2f2f2',
};
export const HARBOUR_LABELS = { sailcloth: 'Sails', tarred: 'Tarred wood', boatred: 'Red paint', boatblue: 'Blue paint', boatwhite: 'White paint', boatgreen: 'Green paint', brassy: 'Brass', netting: 'Nets', buoyred: 'Red paint', fishsilver: 'Fish', lobster: 'Lobsters', lampglow: 'Lamp', seairon: 'Iron', tarrope: 'Rope', hoverglow: 'Light', swanwhite: 'Feathers', weathered: 'Old wood' };
const BOATS = 'Boats & ships', HARBOUR = 'Harbour', TAU = Math.PI * 2;
export const HARBOUR_GROUPS = [HARBOUR, BOATS];
const HUE = { ...HARBOUR_HUES, wood: '#a8743f', dark: '#6e4a28', iron: '#4a4a4e', stone: '#a7a29a', glass: '#cfe3ea', gold: '#d9ab4c', linen: '#efe7d6', metal: '#7a7f87' };
// [key, label, group, w, h (squares), high (metres), main, parts, how it is drawn, { round, afloat }]
const LIST = [
  ['rowboat', 'Rowing boat', BOATS, 2.7, 1, 0.75, 'hullwood', ['boatwhite', 'wood', 'seairon'], 'boat'],
  ['canoe', 'Canoe', BOATS, 3.2, 0.62, 0.6, 'hullwood', ['tarred', 'wood'], 'boat'],
  ['coracle', 'Coracle', BOATS, 0.95, 0.85, 0.6, 'hullwood', ['tarred', 'wood'], 'coracle', { round: true }],
  ['log_raft', 'Log raft with a mast', BOATS, 2.3, 1.7, 3.2, 'wetwood', ['tarrope', 'sailcloth', 'dark'], 'raft'],
  ['gondola_boat', 'Gondola', BOATS, 6.2, 0.95, 1.6, 'slick', ['gold', 'boatred', 'wood'], 'boat'],
  ['swan_boat', 'Swan boat', BOATS, 2.6, 1.35, 2.2, 'swanwhite', ['gold', 'boatred', 'slick'], 'swan'],
  ['sail_dinghy', 'Little sailing boat', BOATS, 3.4, 1.3, 6.4, 'boatblue', ['sailcloth', 'boatwhite', 'wood'], 'sail'],
  ['fishing_boat', 'Fishing boat', BOATS, 5.8, 2.1, 5.6, 'boatgreen', ['boatwhite', 'wood', 'netting', 'sailcloth', 'boatred', 'glass'], 'fisher'],
  ['longship_moored', 'Longship', BOATS, 11.5, 2.5, 9.6, 'hullwood', ['sailcloth', 'boatred', 'gold', 'dark', 'boatblue'], 'longship'],
  ['merchant_cog', 'Merchant ship', BOATS, 11.5, 3.9, 15.5, 'hullwood', ['sailcloth', 'tarred', 'gold', 'dark', 'glass'], 'ship'],
  ['galleon_moored', 'Galleon', BOATS, 19.5, 5.6, 25, 'hullwood', ['sailcloth', 'tarred', 'gold', 'boatred', 'glass', 'dark'], 'ship'],
  ['steam_tug', 'Steam tug', BOATS, 6.6, 2.4, 6, 'boatred', ['boatwhite', 'slick', 'wood', 'brassy', 'glass'], 'tug'],
  ['hover_skiff', 'Hover skiff', BOATS, 3, 1.35, 1.35, 'metal', ['hoverglow', 'slick', 'glass'], 'skiff'],
  ['bollard', 'Bollard', HARBOUR, 0.34, 0.34, 0.62, 'seairon', ['tarrope'], 'post', { round: true }],
  ['mooring_post', 'Mooring post with a rope', HARBOUR, 0.4, 0.4, 1.3, 'wetwood', ['tarrope', 'seairon'], 'post', { round: true }],
  ['harbour_crane', 'Harbour crane', HARBOUR, 3, 1.5, 5.4, 'wood', ['dark', 'seairon', 'tarrope'], 'crane'],
  ['cargo_net', 'Cargo under a net', HARBOUR, 1.15, 1.05, 1.35, 'wood', ['tarrope', 'linen', 'dark'], 'cargo'],
  ['crate_stack', 'Stacked crates', HARBOUR, 1.4, 1.05, 1.75, 'wood', ['dark', 'tarrope'], 'cargo'],
  ['barrel_cradle', 'Barrels on a cradle', HARBOUR, 1.45, 0.85, 1.35, 'wood', ['seairon', 'dark'], 'barrels'],
  ['rope_coils', 'Coils of rope', HARBOUR, 0.95, 0.62, 0.36, 'tarrope', [], 'coils'],
  ['net_rack', 'Fishing nets hung to dry', HARBOUR, 2.1, 0.5, 1.95, 'wood', ['netting', 'buoyred', 'tarrope'], 'nets'],
  ['lobster_pots', 'Lobster pots', HARBOUR, 1.25, 0.6, 1.1, 'wood', ['netting', 'lobster', 'buoyred', 'tarrope'], 'pots'],
  ['fish_stall', 'Fish stall', HARBOUR, 1.6, 0.8, 2.3, 'wood', ['boatblue', 'boatwhite', 'ice', 'fishsilver', 'lobster'], 'stall'],
  ['fish_barrels', 'Barrels of fish', HARBOUR, 1.05, 0.6, 0.85, 'wood', ['fishsilver', 'fishblue', 'seairon'], 'fishes'],
  ['anchor_big', 'Great anchor', HARBOUR, 1.2, 0.5, 1.95, 'seairon', ['dark', 'tarrope'], 'anchor'],
  ['boat_upturned', 'Upturned boat on trestles', HARBOUR, 2.5, 1, 1.2, 'boatblue', ['wood', 'boatwhite'], 'upturned'],
  ['lifebuoy_post', 'Lifebuoy on a post', HARBOUR, 0.5, 0.3, 1.75, 'boatwhite', ['buoyred', 'tarrope'], 'lifebuoy'],
  ['harbour_lamp', 'Harbour lamp', HARBOUR, 0.4, 0.4, 3.3, 'seairon', ['lampglow', 'brassy'], 'lamp', { round: true }],
  ['lighthouse', 'Small lighthouse', HARBOUR, 2.5, 2.5, 10.5, 'boatwhite', ['boatred', 'lampglow', 'glass', 'seairon', 'wood'], 'tower', { round: true }],
  ['gangplank', 'Gangplank', HARBOUR, 2.3, 0.6, 1.5, 'wood', ['tarrope', 'dark'], 'plank'],
  ['harbour_sign', 'Signpost to far harbours', HARBOUR, 0.95, 0.3, 2.6, 'weathered', ['boatblue', 'boatred', 'boatwhite'], 'sign'],
  ['prow_dragon', 'Dragon prow', HARBOUR, 0.95, 0.5, 2.35, 'hullwood', ['gold', 'boatred'], 'prow'],
  ['sea_buoy', 'Buoy', HARBOUR, 0.75, 0.75, 2.4, 'buoyred', ['boatwhite', 'lampglow', 'seairon'], 'post', { round: true }],
  ['ships_bell', 'Ship’s bell', HARBOUR, 0.5, 0.34, 1.75, 'wood', ['brassy', 'tarrope'], 'bell'],
  ['oar_rack', 'Oars on a rack', HARBOUR, 1.1, 0.3, 2.2, 'wood', ['boatwhite', 'boatblue', 'dark'], 'oars'],
  ['driftwood_bench', 'Driftwood bench', HARBOUR, 1.25, 0.42, 0.85, 'weathered', ['tarrope'], 'bench'],
  ['diving_suit', 'Old diving suit', HARBOUR, 0.55, 0.45, 1.85, 'linen', ['brassy', 'glass', 'slick', 'seairon'], 'suit'],
  ['ship_wheel', 'Ship’s wheel', HARBOUR, 0.75, 0.5, 1.6, 'wood', ['brassy', 'dark'], 'helm'],
  ['shipwright_bench', 'Shipwright’s bench', HARBOUR, 1.4, 0.55, 1.35, 'wood', ['seairon', 'dark', 'tarrope', 'linen'], 'work'],
  ['sea_chest_big', 'Sea chest of finds', HARBOUR, 0.75, 0.45, 0.75, 'wood', ['brassy', 'gold', 'shellpink'], 'chest'],
];
export const BOAT_KEYS = LIST.filter((q) => q[2] === BOATS).map((q) => q[0]), HARBOUR_KEYS = LIST.map((q) => q[0]);
export const AFLOAT = new Set([...BOAT_KEYS, 'sea_buoy']); // what belongs on the water
export const HARBOUR_HIGH = Object.fromEntries(LIST.map((q) => [q[0], q[5]])), HARBOUR_ROUND = LIST.filter((q) => q[9]?.round).map((q) => q[0]), HARBOUR_MAIN = Object.fromEntries(LIST.map((q) => [q[0], q[6]]));
export const harbourHue = (n) => HUE[n];

export const harbourItems = ({ rect, circ, ell, lines, poly }) => {
  const around = (n, f) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; f(Math.cos(a), Math.sin(a), i); } };
  // the edge of a hull from above, its bow to the right · full: how far aft it stays wide, stern: how wide the stern is
  const hull = (w, h, stern = 0.6, k = 1) => { const top = []; for (let i = 0; i <= 14; i++) { const t = i / 14, e = t < 0.55 ? stern + (1 - stern) * Math.sin((t / 0.55) * Math.PI * 0.5) : Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2.2)); top.push([(-0.5 + t) * w * k, -(h / 2) * e * k]); } return [...top, ...top.slice().reverse().map(([a, b]) => [a, -b])]; };
  const mast = (x, a, h, c, lw, r = 0.05) => circ(x, a, 0, h * r, c.dark || c.wood || c.main, lw * 0.8);
  const DRAW = {
    boat: (x, w, h, c, lw) => { poly(x, hull(w, h, 0.45), c.main, lw); poly(x, hull(w, h, 0.42, 0.86), c.boatwhite || c.boatred || c.tarred, lw * 0.6); for (const a of [-0.26, 0.02, 0.26]) rect(x, a * w - w * 0.025, -h * 0.4, w * 0.05, h * 0.8, c.wood, lw * 0.6); },
    coracle: (x, w, h, c, lw) => { ell(x, 0, 0, w / 2, h / 2, c.main, lw); ell(x, 0, 0, w * 0.41, h * 0.4, c.tarred, lw * 0.6); rect(x, -w * 0.06, -h * 0.42, w * 0.12, h * 0.84, c.wood, lw * 0.6); },
    raft: (x, w, h, c, lw) => { const n = 7; for (let i = 0; i < n; i++) rect(x, -w * (0.5 - (i % 2) * 0.02), (i / n - 0.5) * h, w * (1 - (i % 3) * 0.02), h / n, c.main, lw * 0.8, h * 0.06); lines(x, [-0.32, 0.32].map((a) => [a * w, -h / 2, a * w, h / 2]), lw * 1.5, c.tarrope); circ(x, w * 0.06, 0, h * 0.06, c.dark, lw); },
    swan: (x, w, h, c, lw) => { poly(x, hull(w, h, 0.5), c.main, lw); ell(x, -w * 0.08, 0, w * 0.26, h * 0.3, c.boatred, lw * 0.7); for (const s of [-1, 1]) ell(x, -w * 0.12, s * h * 0.38, w * 0.26, h * 0.11, c.main, lw * 0.7); circ(x, w * 0.36, 0, h * 0.13, c.main, lw); poly(x, [[w * 0.42, -h * 0.05], [w * 0.5, 0], [w * 0.42, h * 0.05]], c.gold, lw * 0.6); },
    sail: (x, w, h, c, lw) => { DRAW.boat(x, w, h, c, lw); poly(x, [[w * 0.12, 0], [-w * 0.36, h * 0.3], [-w * 0.3, h * 0.05]], c.sailcloth, lw * 0.8); mast(x, w * 0.12, h, c, lw, 0.06); },
    fisher: (x, w, h, c, lw) => { poly(x, hull(w, h, 0.7), c.main, lw); poly(x, hull(w, h, 0.68, 0.88), c.wood, lw * 0.6); rect(x, -w * 0.02, -h * 0.26, w * 0.2, h * 0.52, c.boatwhite, lw); rect(x, w * 0.14, -h * 0.2, w * 0.03, h * 0.4, c.glass, lw * 0.5); ell(x, -w * 0.26, 0, w * 0.12, h * 0.24, c.netting, lw * 0.7); mast(x, w * 0.24, h, c, lw); },
    longship: (x, w, h, c, lw) => { poly(x, hull(w, h, 0.2), c.main, lw); poly(x, hull(w, h, 0.18, 0.93), c.dark, lw * 0.5); for (let i = 0; i < 11; i++) { const a = (i / 11 - 0.42) * w * 0.72; rect(x, a, -h * 0.36, w * 0.014, h * 0.72, c.main, lw * 0.4); for (const s of [-1, 1]) circ(x, a + w * 0.03, s * h * 0.46, h * 0.09, i % 2 ? c.boatred : c.gold, lw * 0.6); } rect(x, w * 0.01, -h * 0.52, w * 0.035, h * 1.04, c.sailcloth, lw * 0.7); mast(x, 0, h, c, lw); },
    ship: (x, w, h, c, lw) => { poly(x, hull(w, h, 0.72), c.main, lw); poly(x, hull(w, h, 0.7, 0.93), c.dark, lw * 0.6); rect(x, -w * 0.47, -h * 0.34, w * 0.22, h * 0.68, c.main, lw * 0.8); const at = c.boatred ? [-0.24, 0.02, 0.26] : [-0.02]; for (const a of at) { rect(x, a * w, -h * 0.62, w * 0.03, h * 1.24, c.sailcloth, lw * 0.7); mast(x, a * w, h, c, lw, 0.05); } lines(x, [[w * 0.44, 0, w * 0.5, 0]], lw * 2, c.dark); },
    tug: (x, w, h, c, lw) => { poly(x, hull(w, h, 0.75), c.main, lw); poly(x, hull(w, h, 0.72, 0.88), c.wood, lw * 0.6); rect(x, -w * 0.12, -h * 0.27, w * 0.36, h * 0.54, c.boatwhite, lw); circ(x, -w * 0.02, 0, h * 0.14, c.slick, lw); rect(x, w * 0.2, -h * 0.2, w * 0.03, h * 0.4, c.glass, lw * 0.5); },
    skiff: (x, w, h, c, lw) => { poly(x, hull(w, h, 0.8), c.main, lw); ell(x, w * 0.02, 0, w * 0.2, h * 0.26, c.glass, lw * 0.7); for (const s of [-1, 1]) rect(x, -w * 0.44, s * h * 0.38 - h * 0.08, w * 0.3, h * 0.16, c.hoverglow, lw * 0.7, h * 0.06); },
    post: (x, w, h, c, lw) => { const r = Math.min(w, h) / 2; circ(x, 0, 0, r, c.main, lw); circ(x, 0, 0, r * 0.62, c.tarrope || c.boatwhite, lw * 0.6); circ(x, 0, 0, r * 0.4, c.lampglow || c.main, lw * 0.6); },
    crane: (x, w, h, c, lw) => { rect(x, -w * 0.5, -h * 0.5, w * 0.44, h, c.main, lw); circ(x, -w * 0.28, 0, h * 0.4, c.dark, lw * 0.8); rect(x, -w * 0.28, -h * 0.07, w * 0.78, h * 0.14, c.main, lw); circ(x, w * 0.45, 0, h * 0.07, c.seairon, lw * 0.7); },
    cargo: (x, w, h, c, lw) => { for (const [a, b, u, v] of [[-0.5, -0.5, 0.52, 0.56], [0.03, -0.46, 0.47, 0.48], [-0.46, 0.07, 0.42, 0.42], [-0.02, 0.04, 0.5, 0.46]]) { rect(x, a * w, b * h, u * w, v * h, c.main, lw); lines(x, [[a * w, b * h, (a + u) * w, (b + v) * h]], lw * 0.8, c.dark); } },
    barrels: (x, w, h, c, lw) => { for (const a of [-0.34, 0, 0.34]) { rect(x, a * w - w * 0.15, -h * 0.5, w * 0.3, h, c.main, lw, w * 0.05); lines(x, [-0.3, 0.3].map((b) => [a * w - w * 0.15, b * h, a * w + w * 0.15, b * h]), lw * 1.3, c.seairon); } },
    coils: (x, w, h, c, lw) => { for (const [a, b, r] of [[-0.24, 0, 0.42], [0.26, -0.1, 0.34]]) for (let i = 0; i < 4; i++) circ(x, a * w, b * h, h * r * (1 - i * 0.22), c.main, lw * 0.7); },
    nets: (x, w, h, c, lw) => { rect(x, -w * 0.5, -h * 0.07, w, h * 0.14, c.main, lw); for (let i = 0; i < 9; i++) ell(x, ((i + 0.5) / 9 - 0.5) * w * 0.94, (i % 2 ? 0.16 : -0.14) * h, w * 0.05, h * 0.26, c.netting, lw * 0.5); for (const a of [-0.3, 0.12, 0.36]) circ(x, a * w, h * 0.3, h * 0.1, c.buoyred, lw * 0.6); },
    pots: (x, w, h, c, lw) => { for (const [a, b] of [[-0.5, -0.5], [0.02, -0.46], [-0.24, 0.02]]) { rect(x, a * w, b * h, w * 0.48, h * 0.46, c.main, lw, h * 0.1); lines(x, [0.12, 0.24, 0.36].map((t) => [(a + t) * w, b * h, (a + t) * w, (b + 0.46) * h]), lw * 0.8, c.netting); } circ(x, w * 0.36, h * 0.28, h * 0.16, c.buoyred, lw * 0.7); },
    stall: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h * 0.5, c.boatblue, lw); for (let i = 0; i < 4; i++) rect(x, (i / 4 - 0.5) * w, -h / 2, w / 8, h * 0.5, c.boatwhite, lw * 0.4); rect(x, -w * 0.48, 0, w * 0.96, h * 0.5, c.ice, lw); for (let i = 0; i < 7; i++) ell(x, ((i + 0.5) / 7 - 0.5) * w * 0.88, h * 0.25, w * 0.025, h * 0.17, i % 3 ? c.fishsilver : c.lobster, lw * 0.5); },
    fishes: (x, w, h, c, lw) => { for (const a of [-0.26, 0.26]) { circ(x, a * w, 0, h * 0.46, c.main, lw); circ(x, a * w, 0, h * 0.37, c.fishblue, lw * 0.6); around(6, (p, q, i) => ell(x, a * w + p * h * 0.17, q * h * 0.17, h * 0.13, h * 0.05, i % 2 ? c.fishsilver : c.fishblue, lw * 0.4)); } },
    anchor: (x, w, h, c, lw) => { rect(x, -w * 0.05, -h * 0.4, w * 0.1, h * 0.8, c.dark, lw); rect(x, -w * 0.5, -h * 0.08, w, h * 0.16, c.main, lw, h * 0.08); for (const s of [-1, 1]) poly(x, [[s * w * 0.5, -h * 0.2], [s * w * 0.36, 0], [s * w * 0.5, h * 0.2]], c.main, lw * 0.8); },
    upturned: (x, w, h, c, lw) => { for (const a of [-0.26, 0.24]) rect(x, a * w - w * 0.02, -h * 0.5, w * 0.04, h, c.wood, lw * 0.7); poly(x, hull(w, h * 0.92, 0.45), c.main, lw); lines(x, [[-w * 0.48, 0, w * 0.48, 0]], lw * 1.8, c.boatwhite); },
    lifebuoy: (x, w, h, c, lw) => { rect(x, -w * 0.09, -h * 0.4, w * 0.18, h * 0.6, c.main, lw); rect(x, -w * 0.5, h * 0.12, w, h * 0.3, c.buoyred, lw, h * 0.14); rect(x, -w * 0.12, h * 0.12, w * 0.24, h * 0.3, c.main, lw * 0.5); },
    lamp: (x, w, h, c, lw) => { const r = Math.min(w, h) / 2; circ(x, 0, 0, r, c.main, lw); circ(x, 0, 0, r * 0.62, c.lampglow, lw * 0.6); },
    tower: (x, w, h, c, lw) => { const r = Math.min(w, h) / 2; circ(x, 0, 0, r, c.main, lw); circ(x, 0, 0, r * 0.78, c.boatred, lw * 0.7); circ(x, 0, 0, r * 0.62, c.main, lw * 0.7); around(8, (p, q) => lines(x, [[p * r * 0.3, q * r * 0.3, p * r * 0.6, q * r * 0.6]], lw * 0.8, c.lampglow)); circ(x, 0, 0, r * 0.28, c.lampglow, lw * 0.7); },
    plank: (x, w, h, c, lw) => { rect(x, -w / 2, -h * 0.4, w, h * 0.8, c.main, lw); lines(x, Array.from({ length: 9 }, (_, i) => [((i + 0.7) / 9 - 0.5) * w, -h * 0.4, ((i + 0.7) / 9 - 0.5) * w, h * 0.4]), lw * 0.8, c.dark); for (const s of [-1, 1]) lines(x, [[-w / 2, s * h * 0.48, w / 2, s * h * 0.48]], lw, c.tarrope); },
    sign: (x, w, h, c, lw) => { circ(x, 0, 0, h * 0.26, c.main, lw); poly(x, [[-w * 0.3, -h * 0.34], [w * 0.36, -h * 0.34], [w * 0.5, -h * 0.2], [w * 0.36, -h * 0.06], [-w * 0.3, -h * 0.06]], c.boatblue, lw * 0.8); poly(x, [[w * 0.3, h * 0.06], [-w * 0.36, h * 0.06], [-w * 0.5, h * 0.2], [-w * 0.36, h * 0.34], [w * 0.3, h * 0.34]], c.boatred, lw * 0.8); },
    prow: (x, w, h, c, lw) => { rect(x, -w * 0.5, -h * 0.3, w * 0.5, h * 0.6, c.main, lw, h * 0.1); poly(x, [[-w * 0.1, -h * 0.2], [w * 0.3, -h * 0.26], [w * 0.5, 0], [w * 0.3, h * 0.26], [-w * 0.1, h * 0.2]], c.main, lw); for (const s of [-1, 1]) circ(x, w * 0.2, s * h * 0.14, h * 0.05, c.gold, lw * 0.6); },
    bell: (x, w, h, c, lw) => { rect(x, -w * 0.5, -h * 0.14, w, h * 0.28, c.main, lw); circ(x, 0, 0, h * 0.34, c.brassy, lw); circ(x, 0, 0, h * 0.1, c.main, lw * 0.6); },
    oars: (x, w, h, c, lw) => { rect(x, -w * 0.5, -h * 0.4, w, h * 0.3, c.main, lw); for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5 - 0.5) * w; circ(x, a, h * 0.1, h * 0.1, c.main, lw * 0.6); rect(x, a - w * 0.06, h * 0.18, w * 0.12, h * 0.1, i % 2 ? c.boatblue : c.boatwhite, lw * 0.6); } },
    bench: (x, w, h, c, lw) => { poly(x, [[-w * 0.5, -h * 0.3], [-w * 0.1, -h * 0.42], [w * 0.5, -h * 0.34], [w * 0.47, h * 0.4], [0, h * 0.46], [-w * 0.48, h * 0.36]], c.main, lw); lines(x, [[-w * 0.4, 0, w * 0.4, h * 0.04]], lw * 0.8, c.tarrope); },
    suit: (x, w, h, c, lw) => { ell(x, 0, 0, w * 0.5, h * 0.34, c.main, lw); circ(x, 0, 0, h * 0.36, c.brassy, lw); circ(x, 0, h * 0.2, h * 0.12, c.glass, lw * 0.6); },
    helm: (x, w, h, c, lw) => { rect(x, -w * 0.16, -h * 0.4, w * 0.32, h * 0.5, c.dark, lw); rect(x, -w * 0.5, h * 0.12, w, h * 0.16, c.main, lw, h * 0.07); circ(x, 0, h * 0.2, h * 0.09, c.brassy, lw * 0.6); },
    work: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h, c.main, lw); rect(x, -w * 0.4, -h * 0.2, w * 0.3, h * 0.12, c.seairon, lw * 0.6); rect(x, w * 0.02, -h * 0.3, w * 0.34, h * 0.2, c.linen, lw * 0.6); circ(x, w * 0.3, h * 0.2, h * 0.17, c.tarrope, lw * 0.6); },
    chest: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h, c.main, lw); rect(x, -w * 0.43, -h * 0.1, w * 0.86, h * 0.5, c.gold, lw * 0.6); for (const a of [-0.2, 0.18]) ell(x, a * w, h * 0.14, w * 0.09, h * 0.1, c.shellpink, lw * 0.5); lines(x, [-0.34, 0.34].map((a) => [a * w, -h / 2, a * w, h / 2]), lw * 1.4, c.brassy); },
  };
  return LIST.map(([key, label, group, w, h, , main, parts, how]) => ({ key, label, group, w, h, col: HUE[main], draw(ctx, pw, ph, col, lw, k) { const c = { main: col }; for (const p of parts) c[p] = k(p, HUE[p]); DRAW[how](ctx, pw, ph, c, lw); } }));
};
