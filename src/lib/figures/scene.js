// A 3D scene on a board's card: one figure or several, each standing its own way, and where it is looked at from.
// The card keeps it as text (scene_data), next to a picture of it (image_url), which is what the board shows.
//   { cast: [figure…], shape, back: { kind, a, b, url }, floor: { kind, c }, light: { from, power }, view: { p, t }, drawn }
//   figure: { i, from, n: its name, at: [x, z] in metres, up, turn in degrees, size, ps: how it stands, if not as on its card,
//             mood: what the face shows, R, L: what is in its hands }
//   from: an id as in the 3D Models library (lib/models/shelf.js): 'person:' and a lore card's id · 'model:' and an upload's · 'race:elf' · 'tree:oak'…
//   drawn: what everyone looked like when the picture was taken (see looksOf); '' when it has to be taken again
// (Nothing here needs the 3D library, so a board without scenes never loads it.)
export const MOST = 12;
export const SHAPES = [['tall', 'Tall', 3 / 4], ['square', 'Square', 1], ['wide', 'Wide', 4 / 3], ['film', 'Very wide', 16 / 9]];
export const BACKS = [['clear', 'The card'], ['dusk', 'Dusk'], ['plain', 'One colour'], ['fade', 'Two colours'], ['picture', 'A picture']];
export const FLOORS = [['stand', 'A stand'], ['ground', 'Ground'], ['shade', 'Only shadows'], ['none', 'None']];
export const ratioOf = (scene) => (SHAPES.find(([k]) => k === scene.shape) || SHAPES[0])[2];

const num = (v, or, lo = -1e4, hi = 1e4) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), txt = (v, or = '') => (typeof v === 'string' ? v : or);
const hex = (v, or) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : or), one = (list, v) => (list.some(([k]) => k === v) ? v : list[0][0]), three = (v) => (Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) ? v : null);

const figure = (f, i) => ({
  i: txt(f.i) || `f${i + 1}`, from: f.from, n: txt(f.n), at: [num(f.at?.[0], 0, -60, 60), num(f.at?.[1], 0, -60, 60)], up: num(f.up, 0, -5, 30), turn: num(f.turn, 0), size: num(f.size, 1, 0.02, 20),
  ...(f.ps && typeof f.ps === 'object' ? { ps: f.ps } : {}), ...(txt(f.mood) ? { mood: f.mood } : {}), ...(txt(f.R) ? { R: f.R } : {}), ...(txt(f.L) ? { L: f.L } : {}),
});
// what is kept, made whole: whatever is missing or makes no sense gets its usual value
export function readScene(text) {
  let s = text; if (typeof s === 'string') try { s = JSON.parse(s || '{}'); } catch { s = {}; } s = obj(s);
  const back = obj(s.back), floor = obj(s.floor), light = obj(s.light), view = obj(s.view), p = three(view.p), t = three(view.t), had = new Set();
  const cast = (Array.isArray(s.cast) ? s.cast : []).filter((f) => f && txt(f.from)).slice(0, MOST).map(figure); for (const f of cast) { while (had.has(f.i)) f.i += '+'; had.add(f.i); }
  return {
    cast, shape: one(SHAPES, s.shape), back: { kind: one(BACKS, back.kind), a: hex(back.a, '#6f86b8'), b: hex(back.b, '#e9cfae'), url: txt(back.url) }, floor: { kind: one(FLOORS, floor.kind), c: hex(floor.c, '#d9c3cf') },
    light: { from: num(light.from, 30), power: num(light.power, 1, 0.1, 3) }, view: p && t ? { p, t } : null, drawn: txt(s.drawn),
  };
}
// as text, short enough for a record (the server refuses a field over 20,000 letters)
export const writeScene = (scene) => JSON.stringify(scene, (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));

// ── who is in it ──
const idIn = (f, kind) => (f.from.startsWith(`${kind}:`) ? f.from.slice(kind.length + 1) : '');
export const personIn = (f) => idIn(f, 'person'), modelIn = (f) => idIn(f, 'model'), raceIn = (f) => idIn(f, 'race');
export const peopleIn = (scene) => [...new Set(scene.cast.map(personIn).filter(Boolean))];
export const nameOf = (f, lore = {}) => lore[personIn(f)]?.title || f.n || 'Figure';
// how they are told apart in a list: the second Ada is “Ada 2”
export function namesOf(scene, lore = {}) { const n = new Map(), all = scene.cast.map((f) => nameOf(f, lore)), out = {}; scene.cast.forEach((f, i) => { const k = all[i], at = (n.get(k) || 0) + 1; n.set(k, at); out[f.i] = all.filter((x) => x === k).length > 1 ? `${k} ${at}` : k; }); return out; }
// in words: “Ada, Brak and 2 more”
export function castLine(scene, lore = {}) { const all = [...new Set(scene.cast.map((f) => nameOf(f, lore)))]; return all.length > 4 ? `${all.slice(0, 3).join(', ')} and ${all.length - 3} more` : all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] || ''; }

// ── changing it ──
const newId = (scene) => { let n = scene.cast.length + 1; while (scene.cast.some((f) => f.i === `f${n}`)) n += 1; return `f${n}`; };
// an empty spot, beside those who are there
function spot(scene, [x, z] = [0, 0], apart = 0.9) {
  const free = (a, b) => scene.cast.every((f) => Math.hypot(f.at[0] - a, f.at[1] - b) > apart * 0.95); if (free(x, z)) return [x, z];
  for (let ring = 1; ring < 9; ring++) for (const [a, b] of [[1, 0], [-1, 0], [1, -1], [-1, -1], [0, -1], [1, 1], [-1, 1], [0, 1]]) { const p = [x + a * ring * apart, z + b * ring * apart]; if (free(...p)) return p; } return [x + apart * 9, z];
}
export const change = (scene, i, patch) => ({ ...scene, cast: scene.cast.map((f) => { if (f.i !== i) return f; const next = { ...f, ...patch }; for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]; return next; }) });
export const without = (scene, i) => ({ ...scene, cast: scene.cast.filter((f) => f.i !== i) });
export function withNew(scene, from, name) { if (scene.cast.length >= MOST) return [scene, scene.cast.at(-1).i]; const i = newId(scene); return [{ ...scene, cast: [...scene.cast, { i, from, n: name || '', at: spot(scene), up: 0, turn: 0, size: 1 }] }, i]; }
export function sameAgain(scene, i) { const f = scene.cast.find((x) => x.i === i), n = newId(scene); return f && scene.cast.length < MOST ? [{ ...scene, cast: [...scene.cast, { ...f, ps: f.ps && JSON.parse(JSON.stringify(f.ps)), i: n, at: spot(scene, f.at) }] }, n] : [scene, i]; }
// which way one has to turn to look at a place
export const turnTo = (f, [x, z]) => Math.round((Math.atan2(x - f.at[0], z - f.at[1]) * 180) / Math.PI);

// ── is the picture still right? ──
const POSE = new Set(['pose', 'joints', 'hands', 'aim', 'stand', 'free', 'own']); // (as POSE_KEYS in lib/character/rig/pose.js)
const hash = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); return (a >>> 0).toString(36); };
const looks = (text, posed) => { try { return JSON.stringify(JSON.parse(text), (k, v) => (posed && POSE.has(k) ? undefined : v)); } catch { return ''; } };
// What everyone from a lore card looks like now, in a few letters. (How they stand on that card only counts for who stands that way here.) null: someone's card or look is gone, so no new picture can be taken
export function looksOf(scene, lore = {}) { const ids = peopleIn(scene); if (ids.some((id) => !lore[id]?.appearance)) return null; return `1${hash(scene.cast.filter(personIn).map((f) => looks(lore[personIn(f)].appearance, f.ps)).join('|'))}`; }
