import * as THREE from 'three';

// Complexions, from the lightest to the deepest, in four undertones: each a line of colours of its own, not one colour made darker.
const LINES = {
  cool: ['#f7ded8', '#edc3b6', '#dca693', '#c08672', '#9b6250', '#764538', '#53302a', '#352021'],
  neutral: ['#f8e1d2', '#eec7ab', '#dcaa87', '#c18c66', '#9d6a47', '#784b31', '#553323', '#37211b'],
  warm: ['#fae1c6', '#f1c89e', '#e1aa76', '#c88b50', '#a36834', '#7e4b25', '#5b341b', '#3b2215'],
  olive: ['#f0dec2', '#dec59e', '#c6a87a', '#aa8a5b', '#87693f', '#654c2e', '#473520', '#2f2418'],
};
export const UNDERTONES = [{ id: 'cool', label: 'Cool' }, { id: 'neutral', label: 'Neutral' }, { id: 'warm', label: 'Warm' }, { id: 'olive', label: 'Olive' }];
const A = new THREE.Color(), B = new THREE.Color(), line = (id) => LINES[id] || LINES.neutral;
// depth: 0 the lightest … 1 the deepest
export function toneOf(depth, under) { const l = line(under), v = Math.min(1, Math.max(0, depth)) * (l.length - 1), i = Math.min(l.length - 2, Math.floor(v)); return `#${A.set(l[i]).lerp(B.set(l[i + 1]), v - i).getHexString()}`; }
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const EVERY = UNDERTONES.flatMap(({ id }) => Array.from({ length: 101 }, (_, i) => ({ depth: i / 100, under: id, rgb: rgb(toneOf(i / 100, id)) })));
// where a colour lies among them → { depth, under, off: how unlike it is }, the undertone asked for winning where two are as close
export function toneNear(hex, prefer = 'neutral') {
  const c = rgb(/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#dcaa87'); let best = null, far = Infinity;
  for (const o of EVERY) { const d = Math.hypot(...o.rgb.map((v, i) => v - c[i])) + (o.under === prefer ? 0 : 0.8); if (d < far) { far = d; best = o; } } return { depth: best.depth, under: best.under, off: far };
}
