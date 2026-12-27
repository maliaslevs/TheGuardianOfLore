import * as THREE from 'three';
import { studio } from './use/sounds';
import { getSound, hearSound } from './soundSetting';
import { isOut } from './lampSwitch';

// The sounds of being somewhere: the room itself, its fires and fountains, your footsteps, and what
// comes in from outside. All of it is made as it is heard (there are no recordings), and none of it
// before sound has been switched on for this device.

// What a room itself can sound like (design.hear); empty: as suits it, 'none': nothing
export const PLACES = [['', 'As suits this room'], ['none', 'Quiet'], ['engines', 'A starship’s engines'], ['clock', 'A ticking clock'], ['draught', 'Wind in old stones'], ['hearth', 'A fire in the hearth'], ['timbers', 'Creaking timbers'], ['garden', 'Leaves stirring'], ['water', 'Falling water'], ['cave', 'Dripping water'], ['workshop', 'Clockwork and steam'], ['cauldron', 'A bubbling cauldron'], ['chimes', 'Crystal chimes'], ['choir', 'A far-off choir'], ['hive', 'Humming bees'], ['dragon', 'Something large, asleep'], ['rails', 'A train on its rails'], ['deep', 'Under the sea']];
const OF = { ship: 'engines', office: 'clock', tower: 'draught', ancient: 'draught', sea: 'timbers', genie: 'chimes', garden: 'garden', eden: 'water', reef: 'deep', treehouse: 'garden', clockwork: 'workshop', ice: 'chimes', alchemy: 'cauldron', temple: 'draught', desert: 'water', cathedral: 'choir', mushroom: 'cave', hoard: 'dragon', train: 'rails', hive: 'hive' };
const BUILT = { ship: 'timbers', dock: 'timbers', starship: 'engines', cave: 'cave', dungeon: 'cave', temple: 'choir', castle: 'draught', tower: 'draught', manor: 'clock' }; // (a room of a floorplan, by its building)
export const placeOf = (design, type, out) => design.hear || (design.theme === 'plan' ? (out === 'rolling' ? 'rails' : BUILT[type]) : design.theme === 'ancient' && design.look === 'cave' ? 'cave' : OF[design.theme]) || 'none';
const UNDERFOOT = { ship: 'metal', office: 'wood', sea: 'wood', treehouse: 'wood', clockwork: 'wood', hive: 'wood', genie: 'soft', train: 'soft', mushroom: 'soft', garden: 'stone' }, MADE = [[/grass|dirt|hay|straw|tilled|water/, 'grass'], [/carpet|tatami/, 'soft'], [/wood|barn/, 'wood'], [/plate/, 'metal']];
export const underfoot = (design, floor) => (floor ? MADE.find(([re]) => re.test(floor))?.[1] || 'stone' : design.theme === 'ancient' ? 'grass' : UNDERFOOT[design.theme] || 'stone');

const { random, max, min, sin, cos, PI } = Math, any = (a, b) => a + random() * (b - a), pick = (l) => l[Math.floor(random() * l.length)];
// ── sounds that go on ── each: (S, to) → what stops it. They are only made while they can be heard.
const noisy = (S, to, bands, sway = []) => { const s = S.ctx.createBufferSource(), all = [s]; s.buffer = S.noise; s.loop = true; bands.forEach(([type, f, q, v], i) => { const b = S.ctx.createBiquadFilter(), g = S.ctx.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = v; s.connect(b).connect(g).connect(to); const w = sway[i]; if (w) { const l = S.ctx.createOscillator(), m = S.ctx.createGain(); l.frequency.value = w[0]; m.gain.value = w[1] * v; l.connect(m).connect(g.gain); l.start(); all.push(l); if (w[2]) { const n = S.ctx.createGain(); n.gain.value = w[2]; l.connect(n).connect(b.frequency); } } }); s.start(0, random() * 1.9); return () => all.forEach((x) => { try { x.stop(); } catch { /* already over */ } }); };
const tones = (S, to, list, low = 900) => { const q = S.ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = low; q.connect(to); const all = []; for (const [f, v, type = 'sine', w = 0.1, k = 0.3] of list) { const o = S.ctx.createOscillator(), g = S.ctx.createGain(), l = S.ctx.createOscillator(), m = S.ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; l.frequency.value = w; m.gain.value = v * k; l.connect(m).connect(g.gain); o.connect(g).connect(q); o.start(); l.start(); all.push(o, l); } return () => all.forEach((x) => { try { x.stop(); } catch { /* already over */ } }); };
const both = (...stops) => () => stops.forEach((f) => f());
const BEDS = {
  engines: (S, to) => both(tones(S, to, [[52, 0.16, 'triangle', 0.07], [104.6, 0.06, 'sine', 0.05], [157, 0.022, 'sine', 0.09, 0.6]], 300), noisy(S, to, [['lowpass', 210, 0.6, 0.2], ['bandpass', 900, 0.5, 0.012]], [[0.06, 0.25], [0.04, 0.4]])),
  draught: (S, to) => noisy(S, to, [['bandpass', 300, 1.1, 0.1], ['bandpass', 760, 5, 0.022]], [[0.09, 0.6, 80], [0.057, 0.9, 190]]),
  leaves: (S, to) => noisy(S, to, [['bandpass', 3100, 0.5, 0.03], ['bandpass', 1300, 0.6, 0.016]], [[0.13, 0.85, 500], [0.083, 0.8]]),
  stream: (S, to) => noisy(S, to, [['bandpass', 880, 0.8, 0.09], ['bandpass', 2500, 1, 0.055], ['bandpass', 400, 1.2, 0.07]], [[5.3, 0.3, 160], [7.1, 0.35, 420], [3.1, 0.4, 70]]),
  bubbling: (S, to) => noisy(S, to, [['bandpass', 250, 4, 0.2], ['bandpass', 430, 5, 0.12]], [[6.3, 0.6, 60], [8.9, 0.6, 90]]),
  machine: (S, to) => noisy(S, to, [['bandpass', 150, 6, 0.24], ['bandpass', 3900, 1.4, 0.007]], [[2, 0.5], [2, 0.9]]),
  choir: (S, to) => tones(S, to, [[130.8, 0.022, 'triangle', 0.05, 0.7], [196, 0.018, 'triangle', 0.037, 0.8], [261.6, 0.013, 'sine', 0.061, 0.8], [329.6, 0.009, 'sine', 0.043, 0.9], [392.4, 0.006, 'sine', 0.071, 0.9]], 700),
  hive: (S, to) => tones(S, to, [[186, 0.012, 'sawtooth', 0.4, 0.5], [193, 0.01, 'sawtooth', 0.27, 0.6], [231, 0.007, 'sawtooth', 0.61, 0.7]], 620),
  rails: (S, to) => noisy(S, to, [['lowpass', 150, 0.8, 0.34], ['bandpass', 520, 0.7, 0.03]], [[0.31, 0.2], [0.9, 0.3]]),
  deep: (S, to) => both(noisy(S, to, [['lowpass', 170, 0.7, 0.3], ['bandpass', 520, 1.6, 0.014]], [[0.08, 0.4], [0.17, 0.8, 120]]), tones(S, to, [[61, 0.05, 'sine', 0.05, 0.6]], 200)),
  fire: (S, to) => noisy(S, to, [['lowpass', 260, 0.6, 0.18], ['bandpass', 1500, 1.4, 0.02]], [[7.3, 0.35], [11, 0.6]]),
  wind: (S, to) => noisy(S, to, [['bandpass', 380, 0.8, 0.17], ['bandpass', 860, 3.4, 0.045]], [[0.11, 0.7, 130], [0.069, 0.9, 260]]),
  rain: (S, to) => noisy(S, to, [['bandpass', 4300, 0.35, 0.09], ['bandpass', 900, 0.5, 0.05]], [[0.21, 0.12], [0.33, 0.2]]),
  pour: (S, to) => noisy(S, to, [['lowpass', 1500, 0.4, 0.17]], [[0.17, 0.2]]),
  sea: (S, to) => noisy(S, to, [['lowpass', 520, 0.5, 0.3], ['bandpass', 1500, 0.5, 0.05]], [[0.13, 0.7], [0.13, 0.95]]),
  aloft: (S, to) => noisy(S, to, [['bandpass', 250, 0.7, 0.11], ['bandpass', 1500, 0.8, 0.012]], [[0.05, 0.6, 60], [0.09, 0.9]]),
};
// ── sounds that come and go ── each makes one, somewhere
const birdsong = [
  (S) => { const f = any(2600, 3400); for (let i = 0; i < 3 + random() * 4; i++) S.tone(f * any(0.97, 1.03), 0.06, 0.05, { f2: f * 1.25, at: i * 0.13, a: 0.012 }); },
  (S) => { const f = any(1900, 2500); S.tone(f, 0.16, 0.05, { f2: f * 0.82, a: 0.03 }); S.tone(f * 0.8, 0.22, 0.05, { f2: f * 0.66, at: 0.24, a: 0.03 }); },
  (S) => { const f = any(3600, 4600); for (let i = 0; i < 9 + random() * 8; i++) S.tone(f + sin(i) * 160, 0.022, 0.03, { f2: f * 0.92, at: i * 0.045 }); },
  (S) => { const f = any(1500, 1900); [1, 1.19, 1.5, 1.33].slice(0, 2 + Math.floor(random() * 3)).forEach((k, i) => S.tone(f * k, 0.14, 0.045, { f2: f * k * 1.03, at: i * 0.2, a: 0.03 })); },
];
const ONCE = {
  bird: (S) => pick(birdsong)(S), gull: (S) => { for (let i = 0; i < 1 + random() * 3; i++) S.voice(any(780, 900), any(560, 640), 0.32, [1500, 2700], 0.045, { at: i * 0.42, a: 0.05 }); },
  owl: (S) => { for (const [at, d] of [[0, 0.2], [0.42, 0.14], [0.62, 0.5]]) S.tone(345, d, 0.07, { f2: 322, at, a: 0.05 }); }, cricket: (S) => { const f = any(4100, 4700), n = pick([3, 3, 4]), many = 2 + Math.floor(random() * 5); for (let j = 0; j < many; j++) for (let i = 0; i < n; i++) S.tone(f, 0.02, 0.012, { at: j * 0.42 + i * 0.045, a: 0.006 }); },
  tick: (S, n) => { S.air(n % 2 ? 2300 : 2900, 0.012, 0.09, { q: 3 }); S.tone(n % 2 ? 820 : 1010, 0.03, 0.04, { f2: 600, type: 'triangle' }); }, cog: (S, n) => { S.tone(n % 2 ? 300 : 250, 0.05, 0.05, { f2: 170, type: 'square', low: 900 }); S.air(3200, 0.014, 0.05, { q: 2 }); }, steam: (S) => S.air(5200, any(0.5, 1.4), 0.035, { f2: 2600, q: 0.4, a: 0.12 }),
  bleep: (S) => { const f = pick([660, 880, 990, 1320]), n = 1 + Math.floor(random() * 3); for (let i = 0; i < n; i++) S.tone(f * pick([1, 1.25, 1.5]), 0.07, 0.013, { at: i * 0.11, a: 0.01 }); }, creak: (S) => { const f = any(84, 150), n = 6 + Math.floor(random() * 9); for (let i = 0; i < n; i++) S.tone(f + i * any(1, 5), 0.06, 0.04, { type: 'sawtooth', low: 620, at: i * any(0.05, 0.09), a: 0.012 }); },
  drip: (S) => { const f = any(620, 1250), far = any(0.2, 0.34); for (let i = 0; i < 4; i++) S.tone(f, 0.05, 0.12 * 0.45 ** i, { f2: f * 2.1, at: i * far }); }, chime: (S) => { const n = 1 + Math.floor(random() * 3); for (let i = 0; i < n; i++) S.bell(S.noteOf(Math.floor(any(3, 11)), 620), any(1.4, 2.6), 0.022, i * any(0.16, 0.5)); },
  bubble: (S) => { for (let i = 0; i < 2 + random() * 5; i++) S.tone(any(180, 420), 0.07, 0.045, { f2: any(500, 900), at: i * any(0.05, 0.12) }); }, whale: (S) => { const f = any(120, 240); S.tone(f, 1.9, 0.05, { f2: f * any(1.4, 2.1), a: 0.7 }); S.tone(f * 1.7, 1.6, 0.032, { f2: f * 0.8, a: 0.6, at: any(1.8, 2.6) }); },
  bough: (S) => S.air(any(2200, 3600), any(0.5, 1.2), 0.022, { f2: 1500, q: 0.5, a: 0.3 }), snore: (S) => { S.air(170, 2.1, 0.22, { f2: 120, q: 1.1, a: 0.9 }); S.air(240, 1.7, 0.13, { f2: 95, q: 1.3, a: 0.4, at: 3 }); S.tone(46, 1.6, 0.13, { f2: 38, a: 0.5, at: 3 }); }, coins: (S) => { for (let i = 0; i < 3 + random() * 5; i++) S.tone(any(2600, 4800), 0.12, 0.012, { at: i * any(0.04, 0.1) }); },
  clack: (S) => { for (const at of [0, 0.17]) { S.tone(118, 0.06, 0.1, { f2: 70, at }); S.air(1500, 0.03, 0.05, { q: 1.2, at }); } }, pop: (S) => { for (let i = 0; i < 1 + random() * 3; i++) S.air(any(1300, 4200), any(0.008, 0.03), any(0.05, 0.16), { q: any(0.7, 2.4), at: i * any(0.02, 0.09) }); }, note: (S) => { const f = pick([261.6, 293.7, 329.6, 392, 440]); S.tone(f, 2.6, 0.012, { a: 1.1, type: 'triangle', low: 900 }); S.tone(f * 1.5, 2.3, 0.006, { a: 1.2, at: 0.2 }); },
};
const STEPS = {
  wood: (S) => { S.tone(any(92, 112), 0.07, 0.11, { f2: 58, type: 'triangle' }); S.air(any(620, 820), 0.035, 0.055, { q: 0.8 }); }, stone: (S) => { S.air(any(1500, 2000), 0.026, 0.07, { q: 0.8 }); S.tone(any(130, 160), 0.035, 0.05, { f2: 80 }); S.air(any(2600, 3200), 0.018, 0.03, { q: 1, at: 0.045 }); },
  metal: (S) => { S.tone(any(190, 230), 0.1, 0.05, { f2: 150, type: 'triangle' }); S.air(any(2200, 2800), 0.02, 0.03, { q: 1.4 }); S.tone(any(610, 680), 0.09, 0.009); }, soft: (S) => S.air(any(300, 420), 0.075, 0.09, { f2: 200, q: 0.6, a: 0.01 }), grass: (S) => { S.air(any(1900, 3000), 0.1, 0.035, { f2: 1200, q: 0.5, a: 0.03 }); S.air(260, 0.06, 0.06, { q: 0.7 }); },
};
// what each kind of room is made of: [what goes on, how loud] · [what comes and goes, how many seconds apart, always so]
const MIX = {
  engines: [[['engines', 0.24]], [['bleep', 16]]], clock: [[], [['tick', 1, true]]], draught: [[['draught', 1]], []], hearth: [[['fire', 0.8]], [['pop', 0.55]]], timbers: [[], [['creak', 7]]], garden: [[['leaves', 0.7]], [['bough', 9]]], water: [[['stream', 0.55]], [['drip', 14]]], cave: [[['draught', 0.35]], [['drip', 4.5]]],
  workshop: [[['machine', 0.7]], [['cog', 0.5, true], ['steam', 9]]], cauldron: [[['bubbling', 0.34]], [['bubble', 3.4], ['drip', 11]]], chimes: [[['draught', 0.25]], [['chime', 6.5]]], choir: [[['choir', 0.5]], [['note', 7]]], hive: [[['hive', 1]], []], dragon: [[['draught', 0.3]], [['snore', 6.4, true], ['coins', 21]]], rails: [[['rails', 0.3]], [['clack', 1.9, true]]], deep: [[['deep', 0.36]], [['bubble', 5], ['whale', 26]]], none: [[], []],
};

//   room: the running room · type, floor: of a room in a floorplan · → set(design, { night, part, out, open }), thunder(far), duck(on), stop()
export function createAmbience({ room }) {
  let S = null, place = null, sky = null, muffle = null, feet = null, design = null, about = {}, over = false, low = 1, hushed = false, timer = 0, was = null, gone = 0, count = 0, stirred = 0;
  const beds = new Map(), due = new Map(), fires = [], V = new THREE.Vector3();
  const wanted = () => !over && getSound().on && !hushed && !(typeof document !== 'undefined' && document.hidden);
  const open = () => { // nothing is made before the page has been touched: browsers do not allow it
    if (S || !wanted() || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return !!S; const s = studio(); if (!s) return false; S = s;
    [place, sky, feet] = [0, 0, 0].map(() => { const g = s.ctx.createGain(); g.gain.value = 0.0001; return g; }); muffle = s.ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 3000; place.connect(s.out); sky.connect(muffle).connect(s.out); feet.connect(s.out); return true;
  };
  const glide = (g, v, t = 0.6) => g.gain.setTargetAtTime(max(0.0001, v), S.ctx.currentTime, t);
  // a sound that goes on, as loud as v; made when it is first wanted and let go when it has been silent for a while
  const bed = (key, v, bus, name = key, side = 0) => {
    let b = beds.get(key); if (!b) { if (v < 0.004) return; const g = S.ctx.createGain(), p = S.ctx.createStereoPanner?.(); g.gain.value = 0.0001; if (p) g.connect(p).connect(bus); else g.connect(bus); b = { g, p, end: BEDS[name](S, g), idle: 0 }; beds.set(key, b); }
    b.want = v; b.seen = count; glide(b.g, v, 0.5); if (b.p) b.p.pan.setTargetAtTime(side, S.ctx.currentTime, 0.15); };
  const drop = (key) => { const b = beds.get(key); beds.delete(key); b.end(); setTimeout(() => b.g.disconnect(), 60); };
  // one that comes and goes, about every so many seconds · steady: exactly so
  const now_ = () => performance.now() / 1000;
  const once = (key, every, bus, { steady = false, v = 1, side = null, fn = null } = {}) => {
    const t = now_(); let d = due.get(key); if (!d) due.set(key, (d = { t: t + (steady ? 0.3 : every * random()), n: 0 })); d.seen = count; if (t < d.t) return; d.t = steady ? max(t, d.t + every) : t + every * any(0.35, 1.7); d.n++; if (fn) { fn(); return; }
    const g = S.ctx.createGain(), p = S.ctx.createStereoPanner?.(); g.gain.value = v * (steady ? 1 : any(0.45, 1)); if (p) { p.pan.value = side ?? (steady ? 0 : any(-0.8, 0.8)); g.connect(p).connect(bus); } else g.connect(bus); S.into(g, () => ONCE[key.split(':')[0]](S, d.n)); setTimeout(() => g.disconnect(), 9000);
  };
  // fires and falling water in the room: heard from where they stand
  const lookRound = () => {
    fires.length = 0; const D = room.decor; if (!D?.all) return; for (const it of D.all()) { const P = D.part(it.i); if (!P) continue; const name = `${it.k} ${it.q || ''}`; let kind = P.body.userData.heard; if (kind === undefined) { kind = /fountain|waterfall|cascade/.test(name) && !/choc/.test(name) ? 'stream' : null; if (!kind) P.body.traverse((o) => { if (o.name === 'ember') kind = 'fire'; }); P.body.userData.heard = kind; } if (!kind || (kind === 'fire' && isOut(it, design))) continue; P.box.getCenter(V).applyMatrix4(P.node.matrixWorld); fires.push({ key: `${kind}:${it.i}`, kind, x: V.x, z: V.z, y: V.y }); }
  };
  const near = (f) => { const me = room.me, dx = f.x - me.x, dz = f.z - me.z, d = Math.hypot(dx, dz), side = d < 0.4 ? 0 : (dx * cos(me.yaw) - dz * sin(me.yaw)) / d; return [1 / (1 + (d / 1.7) ** 2), side * 0.7]; };
  const tick = () => {
    const go = wanted(); if (!go && !S) return; if (go && !open()) return; count++; const set = getSound(), W = room.space.weather, w = W?.now || {}, { night, part, out, open: bare } = about, k = go ? low : 0;
    glide(place, set.place ? k * 3 : 0); glide(sky, set.sky ? k * (bare ? 1.7 : 1.9) : 0); glide(feet, set.steps ? k * 2 : 0); muffle.frequency.setTargetAtTime(bare || out === 'space' ? 12000 : 2700, S.ctx.currentTime, 0.4);
    if (!go) { if (++gone === 13) { for (const key of [...beds.keys()]) drop(key); if (document.hidden) S.ctx.suspend().catch(() => {}); } return; } if (gone) { gone = 0; S.ctx.resume().catch(() => {}); }
    if (count % 12 === 1) lookRound();
    if (set.place) {
      const [on, some] = MIX[about.place] || MIX.none; for (const [name, v] of on) bed(`p:${name}`, v, place, name); for (const [name, every, steady] of some) once(`${name}:p`, every, place, { steady });
      for (const f of fires) { const [v, side] = near(f); bed(f.key, v * (f.kind === 'fire' ? 1.1 : 0.9), place, f.kind, side); if (f.kind === 'fire' && v > 0.02) once(`pop:${f.key}`, 0.42, place, { v: min(1, v * 1.5), side }); }
    }
    if (set.sky) {
      const [falls, much] = room.space.falling?.() || [], wet = falls === 'rain' ? much : 0, cold = falls === 'snow', wind = w.wind || 0, land = out === 'land' || out === 'rolling' || !out;
      if (land || out === 'sea' || out === 'clouds') { bed('wind', (land ? 0.16 : out === 'sea' ? 0.3 : 0.5) + wind * 0.9 + (cold ? 0.15 : 0), sky); bed('rain', min(1, wet * 1.05), sky); bed('pour', max(0, wet - 0.6) * 1.5, sky); }
      if (out === 'sea') { bed('sea', 0.75 + wind * 0.5, sky); if (!night && wet < 0.3 && wind < 0.8) once('gull', 17, sky); } if (out === 'clouds') bed('aloft', 0.8, sky);
      if (land && wet < 0.25 && wind < 0.7 && !cold && falls !== 'ash') { if (!night) once('bird', part === 'dawn' ? 1.6 : part === 'sunset' ? 5.5 : 3.6, sky, { v: 0.9 }); if ((night || part === 'sunset') && !room.space.wintry?.()) once('cricket', night ? 0.8 : 2.4, sky); if (night) once('owl', 38, sky); }
      if (out === 'deep' && about.place !== 'deep') { bed('deep', 0.4, sky); once('bubble:s', 6, sky); once('whale:s', 30, sky); }
    }
    if (set.sky && w.strikes > 0.3 && room.still) once('thunder', 60 / w.strikes, sky, { fn: () => api.thunder(Math.random() ** 0.8) }); // (no lightning is seen with less movement, but it still thunders)
    for (const [key, b] of beds) { if (b.seen !== count) { if (b.want) { b.want = 0; glide(b.g, 0, 0.4); } if (++b.idle > 16) drop(key); } else b.idle = 0; } for (const [key, d] of due) if (count - d.seen > 40) due.delete(key);
  };
  // footsteps, by how far you have gone
  const walk = () => { const m = room.me; if (!was) { was = { x: m.x, z: m.z, d: 0 }; return; } const d = Math.hypot(m.x - was.x, m.z - was.z); was.x = m.x; was.z = m.z; if (d > 1.2 || d < 0.002) { stirred = d ? 0 : stirred + 1; if (stirred > 8) was.d = 0.5; return; } stirred = 0; was.d += d; if (was.d < 0.74) return; was.d = 0; if (!S || !wanted() || !getSound().steps || room.using?.active?.()) return; const up = room.decor?.ground?.(m.x, m.z) > 0.12; S.into(feet, () => STEPS[up && about.step !== 'metal' ? 'wood' : about.step || 'stone'](S)); };
  timer = setInterval(tick, 180); const feetTimer = setInterval(walk, 60), deaf = hearSound(() => { if (getSound().on) open(); tick(); }), shown = () => tick(), touched = () => { if (!S) tick(); };
  document.addEventListener('visibilitychange', shown); window.addEventListener('pointerdown', touched); window.addEventListener('keydown', touched);
  // of several windows of the app, only the one you are in is heard
  let line = null; const mine = Math.random(); try { line = new BroadcastChannel('gol-sound'); line.onmessage = (e) => { if (e.data !== mine && getSound().on) { hushed = 'other'; tick(); } }; } catch { /* only one window, then */ } const here = () => { line?.postMessage(mine); if (hushed) { hushed = false; tick(); } }; window.addEventListener('focus', here); if (typeof document !== 'undefined' && document.hasFocus?.()) here();
  const api = {
    // at: { place, step, out, night, part, open }
    set(d, at) { const from = about.place; design = d; about = at; if (from !== at.place) for (const key of [...due.keys()]) if (/:p$/.test(key)) due.delete(key); },
    thunder(far) {
      if (!S || !wanted() || !getSound().sky) return; const out = about.out, late = out === 'space' ? 0.2 : 0.35 + far * 3.8, v = (1 - far * 0.62) * (out === 'space' ? 0.4 : out === 'deep' ? 0.5 : 1); if (far < 0.4 && out !== 'space' && out !== 'deep') S.into(sky, () => S.air(2600, 0.5, 0.5 * v, { f2: 240, q: 0.3, at: late }));
      S.into(sky, () => { for (let i = 0; i < 6; i++) S.air(any(70, 150), any(0.7, 1.7), any(0.4, 0.95) * v * (1 - i * 0.11), { f2: 48, q: 0.6, a: any(0.05, 0.3), at: late + i * any(0.22, 0.5) }); });
    },
    duck(on) { low = on ? 0.45 : 1; tick(); },
    state: () => ({ on: !!S && wanted(), beds: Object.fromEntries([...beds].map(([k2, b]) => [k2, +(b.want || 0).toFixed(3)])), due: [...due.keys()], fires: fires.length, ...about }),
    stop() { over = true; clearInterval(timer); clearInterval(feetTimer); deaf(); line?.close(); document.removeEventListener('visibilitychange', shown); window.removeEventListener('pointerdown', touched); window.removeEventListener('keydown', touched); window.removeEventListener('focus', here); if (S) { for (const g of [place, sky, feet]) glide(g, 0, 0.12); setTimeout(() => { for (const key of [...beds.keys()]) drop(key); for (const g of [place, sky, feet]) g.disconnect(); }, 700); S = null; } },
  };
  return api;
}
