import { BACKS, EARS, FOUR, HORNS, PATTERNS, TIPS, WINGS } from './spec';
import { READY } from './ready';

// A creature nobody has thought of yet: one of those to begin with, with other parts, other sizes and colours that go together.
const hex = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h * 12) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
export function surprise(dice = Math.random) {
  const pick = (l) => l[Math.floor(dice() * l.length)], some = (o, least = 0.5) => (dice() < least ? 'none' : pick(Object.keys(o).filter((k) => k !== 'none'))), about = (by) => Math.round((1 + (dice() + dice() - 1) * by) * 100) / 100;
  const from = structuredClone(pick(READY.filter((r) => !r.spec.rider)).spec), four = FOUR.includes(from.frame), h = dice(), odd = (h + (dice() < 0.5 ? 0.08 : 0.5) + dice() * 0.06) % 1, dull = 0.12 + dice() * 0.32, light = 0.25 + dice() * 0.3;
  const s = { ...from, size: Math.round((from.size || 1) * about(0.5) * 100) / 100, body: { deep: about(0.3), wide: about(0.3), chest: about(0.25), belly: about(0.25), hips: about(0.2) }, neck: { ...from.neck, long: about(0.45), thick: about(0.3) }, legs: { ...from.legs, long: about(0.35), thick: about(0.35) }, tail: { ...from.tail, long: about(0.6), tip: from.frame === 'bug' ? 'none' : some(TIPS, 0.4) } };
  if (four && dice() < 0.55) { const head = pick(['deer', 'wolf', 'cat', 'dragon', 'eagle', 'horse']); s.head = { as: head, size: about(0.2) }; s.ears = { as: head === 'dragon' || head === 'eagle' ? 'none' : some(EARS, 0) }; }
  if (from.frame !== 'bug') { s.horns = { as: some(HORNS, 0.45), size: about(0.5) }; s.back = { as: some(BACKS, 0.4), size: about(0.3) }; } if (s.ears?.as === 'feelers' && from.frame !== 'bug') s.ears = { as: 'leaf' }; if (four) s.wings = { as: some(WINGS, 0.6), size: about(0.3) }; if (four && dice() < 0.15) s.legs.pairs = 3;
  s.skin = { ...from.skin, cover: from.frame === 'bug' ? 'shell' : pick(['fur', 'short', 'scales', 'smooth', 'feather']), base: hex(h, dull, light), belly: hex(odd, dull * 0.6, Math.min(0.82, light + 0.3)), mark: hex(h, dull, light * 0.4), pattern: pick(Object.keys(PATTERNS)), much: 0.3 + dice() * 0.4, points: dice() * 0.8, nose: hex(h, 0.15, 0.12), horn: hex(odd, 0.18, 0.3 + dice() * 0.3), web: hex(odd, dull + 0.12, 0.38), hair: hex(odd, dull, 0.2 + dice() * 0.3) };
  s.eyes = { ...from.eyes, iris: hex(dice(), 0.6, 0.4) }; return s;
}
