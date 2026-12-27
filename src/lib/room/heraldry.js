// Beasts for a tower's banner, drawn in the flat style of painted arms.
// Each is drawn about (0, 0) in a box 200 wide and 240 high. `half` shapes are
// drawn once for each side. paint: g beast, l light, k line, a claws and tongue.
export const BEASTS = [
  ['lion', 'Crowned lion'], ['dragon', 'Dragon'], ['eagle', 'Two-headed eagle'], ['phoenix', 'Phoenix'], ['unicorn', 'Unicorn'],
  ['stag', 'Great stag'], ['wolf', 'Wolf'], ['owl', 'Owl'], ['kraken', 'Kraken'],
];
export const FIELDS = [['plain', 'One colour'], ['halved', 'Halved'], ['quartered', 'Quartered'], ['chevron', 'Chevron'], ['bend', 'Diagonal stripe'], ['stars', 'Scattered stars']];

function pen(x, p) {
  const line = (d, w = 2.4, c = p.k) => { x.strokeStyle = c; x.lineWidth = w; x.stroke(new Path2D(d)); }, fill = (d, c = p.g, w = 2.6) => { const q = new Path2D(d); x.fillStyle = c; x.fill(q); if (w) { x.strokeStyle = p.k; x.lineWidth = w; x.stroke(q); } };
  const both = (f) => { for (const s of [1, -1]) { x.save(); x.scale(s, 1); f(s); x.restore(); } }, dot = (a, b, r, c = p.k, w = 0) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = c; x.fill(); if (w) { x.strokeStyle = p.k; x.lineWidth = w; x.stroke(); } };
  return { line, fill, both, dot };
}
// a ring of pointed locks, for manes and flames
const locks = (n, r0, r1, sy = 1, twist = 0.1) => { let d = ''; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 - Math.PI / 2, h = Math.PI / n, at = (q, r) => `${(Math.cos(q) * r).toFixed(1)} ${(Math.sin(q) * r * sy).toFixed(1)}`, R = i % 2 ? r1 * 0.9 : r1; d += `${i ? 'L' : 'M'}${at(a - h, r0)}Q${at(a - h * 0.7, R * 0.92)} ${at(a + twist * (Math.cos(a) >= 0 ? 1 : -1), R)}Q${at(a + h * 0.7, R * 0.86)} ${at(a + h, r0)}`; } return `${d}Z`; };
const crown = ({ fill, dot }, y, p, s = 1) => { const q = (v) => v * s; fill(`M${q(-32)} ${y}L${q(-38)} ${y - q(30)}L${q(-20)} ${y - q(15)}L${q(-15)} ${y - q(38)}L0 ${y - q(17)}L${q(15)} ${y - q(38)}L${q(20)} ${y - q(15)}L${q(38)} ${y - q(30)}L${q(32)} ${y}Q0 ${y + q(8)} ${q(-32)} ${y}Z`, p.l); for (const [a, b] of [[-38, -32], [-15, -41], [15, -41], [38, -32]]) dot(q(a), y + q(b), q(4), p.a, 1.6); for (const a of [-18, 0, 18]) dot(q(a), y - q(4) + (a ? 0 : q(1.5)), q(3), p.a, 1.2); };
// a spread wing of long feathers, from the shoulder at (12, y)
const feathers = ({ fill, line }, y, p, tips) => { [...tips].reverse().forEach(([a, b], i) => { const m = [(18 + a) / 2, (y + b) / 2], l = Math.hypot(a - 18, b - y) || 1, nx = (-(b - y) / l) * 10, ny = ((a - 18) / l) * 10; fill(`M14 ${y - 6}Q${m[0] - nx} ${m[1] - ny} ${a} ${b}Q${m[0] + nx * 1.1} ${m[1] + ny * 1.1} 16 ${y + 12}Z`, i % 2 ? p.g : p.l, 2.2); line(`M20 ${y}L${a * 0.9} ${y + (b - y) * 0.9}`, 1.2); }); };

const DRAW = {
  lion(x, p, t) {
    t.fill(locks(22, 62, 96, 1.04, 0.12), p.g); t.fill(locks(18, 48, 76, 1.05, -0.1), p.l, 2);
    t.both(() => { t.fill('M30 -46Q36 -66 54 -62Q62 -48 48 -32Z', p.g); t.fill('M36 -46Q42 -56 51 -54Q53 -46 45 -38Z', p.a, 1.4); });
    t.fill('M0 -56C30 -58 50 -40 48 -12C47 6 40 14 36 26C32 44 18 56 0 56C-18 56 -32 44 -36 26C-40 14 -47 6 -48 -12C-50 -40 -30 -58 0 -56Z', p.g);
    t.both(() => { t.line('M9 -14Q13 -34 34 -36', 4.4); t.fill('M12 -13Q24 -26 38 -15Q26 -4 12 -13Z', p.l, 2.2); t.dot(24, -14.5, 5.4); t.line('M8 -8Q12 6 13 16', 2.2); t.line('M42 6Q34 10 30 20M38 20Q32 24 29 32', 1.8); t.fill('M0 20Q10 14 24 22Q34 34 20 42Q8 45 0 36Z', p.l, 2.2); for (const [a, b] of [[12, 28], [19, 30], [14, 35]]) t.dot(a, b, 1.6); t.line('M27 30L58 24M27 34L60 36M25 38L54 48', 1.2); t.line('M4 -52Q8 -42 6 -30M14 -50Q19 -44 18 -36', 1.8); });
    t.fill('M-10 40Q0 47 10 40Q10 56 0 60Q-10 56 -10 40Z', p.a, 2); t.line('M0 44L0 56', 1.4); t.fill('M-15 8Q0 2 15 8Q12 20 0 23Q-12 20 -15 8Z', p.k, 1.5); t.line('M0 22L0 36', 2.6); t.both(() => t.line('M0 36Q10 45 21 40', 2.6));
    crown(t, -66, p, 1.12);
  },
  dragon(x, p, t) { // rearing, wings spread, its tail wound beneath
    t.both(() => { t.fill('M12 -28Q34 -84 92 -104Q84 -82 98 -60Q82 -60 88 -34Q70 -40 70 -12Q54 -22 48 4Q36 -10 16 -2Z', p.l); t.line('M16 -20Q40 -66 92 -104M18 -16Q50 -48 98 -60M18 -10Q50 -28 88 -34M18 -6Q44 -14 70 -12', 2.2); t.fill('M90 -102L98 -116L96 -100Z', p.a, 1.6); });
    t.fill('M4 74C40 70 58 86 44 104C28 120 -34 116 -52 98C-64 84 -52 70 -40 74C-48 84 -38 94 -20 97C4 101 28 98 28 90C27 84 12 86 -6 88C-30 86 -34 60 -26 44Z', p.g); t.fill('M-44 76L-68 58L-60 82L-74 88L-50 92Z', p.a, 2);
    t.fill('M-14 -52C-34 -34 -36 10 -30 42C-26 68 -10 82 6 80C28 76 36 46 28 16C22 -10 14 -20 18 -46Z', p.g); t.fill('M12 -34C6 -14 22 0 24 26C27 52 16 72 4 76C-6 66 -4 44 -6 22C-8 0 -4 -20 4 -36Z', p.l, 2); for (let i = 0; i < 9; i++) t.line(`M${-4 + (i > 5 ? i - 5 : 0)} ${-22 + i * 11}Q10 ${-14 + i * 11} ${14 + Math.min(i, 5) * 2} ${-22 + i * 11}`, 1.6);
    t.fill('M26 8Q48 0 56 -14L64 -22L62 -12L72 -12L64 -4L70 2L58 2Q46 18 28 22Z', p.g, 2.2); t.fill('M-26 14Q-46 12 -54 0L-64 -4L-60 4L-70 8L-60 12L-62 20L-52 16Q-42 28 -28 28Z', p.g, 2.2);
    t.both((s) => { t.fill('M12 50Q40 40 42 62Q40 76 34 84L46 88L36 92L34 100L26 92L16 96L20 86Q12 74 12 50Z', p.g, 2.2); void s; });
    t.fill('M-16 -44C-20 -66 -12 -84 6 -92C14 -96 24 -94 30 -90L58 -82Q68 -76 62 -70L40 -70L60 -58Q56 -52 46 -54L26 -56C20 -50 20 -44 18 -36Z', p.g); t.fill('M40 -70L46 -64L50 -69L54 -62L58 -69', p.l, 1.4); t.fill('M36 -62Q56 -58 72 -66L80 -72L76 -62L84 -58L72 -58Q54 -50 34 -58Z', p.a, 1.6);
    t.fill('M4 -90Q-14 -100 -30 -118Q-28 -98 -10 -82Z', p.l, 2); t.fill('M12 -94Q2 -108 -6 -124Q-10 -106 2 -90Z', p.l, 2); for (const [a, b] of [[-17, -72], [-20, -58], [-22, -44], [-30, -26], [-33, -8], [-33, 10]]) t.fill(`M${a} ${b - 6}L${a - 13} ${b - 4}L${a - 1} ${b + 7}Z`, p.a, 1.5); t.fill('M22 -84Q30 -88 36 -80Q28 -78 22 -84Z', p.l, 1.4); t.dot(30, -82, 2.2); t.dot(58, -77, 1.8);
  },
  eagle(x, p, t) {
    t.both(() => { t.fill('M10 -34Q34 -84 74 -92Q66 -82 74 -76L88 -78Q78 -66 86 -58L98 -56Q86 -46 92 -36L100 -32Q88 -24 90 -14L98 -6Q84 -4 82 8L86 18Q72 14 68 26L68 38Q56 30 50 40L46 52Q34 42 12 26Z', p.g); t.line('M18 -30Q44 -66 70 -76M20 -22Q56 -50 84 -58M20 -14Q58 -34 90 -36M20 -6Q58 -14 88 -14M18 2Q52 6 78 10M16 10Q44 20 64 28M14 18Q32 32 46 42', 1.9); t.fill('M12 -34Q32 -66 54 -78Q50 -54 26 -22Z', p.l, 2); });
    t.fill('M0 56Q-26 78 -34 104Q-22 98 -18 108Q-8 100 0 116Q8 100 18 108Q22 98 34 104Q26 78 0 56Z', p.l); t.line('M0 66L0 108M-6 70L-18 102M6 70L18 102', 1.8);
    t.both(() => { t.fill('M8 48Q24 46 30 58L38 70L52 68L44 76L52 86L38 82L34 94L28 80L16 82L24 72Q12 70 6 60Z', p.a, 2); });
    t.fill('M0 -52C24 -44 30 -10 24 22C20 46 8 58 0 62C-8 58 -20 46 -24 22C-30 -10 -24 -44 0 -52Z', p.g); for (let r = 0; r < 6; r++) for (let q = -2 + (r > 3 ? 1 : 0); q <= 2 - (r > 3 ? 1 : 0); q++) t.line(`M${q * 8 - 4 + (r % 2 ? 3 : 0)} ${-24 + r * 12}q4 7 8 0`, 1.5);
    t.both(() => { t.fill('M-2 -40C2 -58 4 -72 12 -84C20 -94 34 -94 38 -84L56 -78Q60 -70 52 -64Q48 -72 38 -70C32 -60 24 -52 22 -36Z', p.g); t.fill('M36 -84Q56 -86 58 -74Q58 -66 51 -62Q48 -72 36 -72Z', p.a, 2); t.dot(28, -80, 3.6, p.l, 1.8); t.dot(29, -80, 1.6); t.line('M8 -60q5 5 10 0M4 -48q5 5 10 0', 1.5); });
    t.fill('M-12 -98L-17 -118L-6 -108L0 -122L6 -108L17 -118L12 -98Z', p.l, 2); for (const [a, b] of [[-17, -118], [0, -122], [17, -118]]) t.dot(a, b, 3, p.a, 1.3); t.fill('M-13 -22L13 -22L13 0Q11 14 0 20Q-11 14 -13 0Z', p.a, 2.2); t.line('M0 -20L0 18M-12 -6L12 -6', 3, p.l);
  },
  phoenix(x, p, t) {
    t.fill('M0 50C-40 60 -64 86 -52 116C-44 100 -34 108 -30 118C-24 100 -14 104 -10 120C-6 104 6 104 10 120C14 104 24 100 30 118C34 108 44 100 52 116C64 86 40 60 0 50Z', p.a); t.fill('M0 56C-24 68 -34 88 -28 106C-20 92 -10 96 0 112C10 96 20 92 28 106C34 88 24 68 0 56Z', p.l, 2);
    t.both(() => { feathers(t, -8, p, [[44, -112], [66, -98], [84, -78], [94, -54], [96, -28], [88, -2], [72, 20], [52, 36]]); t.fill('M6 -26Q28 -58 44 -58Q48 -28 30 0Q18 12 6 12Z', p.a, 2.2); t.line('M14 -14Q26 -34 40 -48M14 -4Q28 -18 40 -34', 1.6); });
    t.fill('M0 -46C22 -34 26 -6 20 22C14 48 6 58 0 66C-6 58 -14 48 -20 22C-26 -6 -22 -34 0 -46Z', p.g); for (let r = 0; r < 6; r++) for (let q = -1; q <= 1; q++) t.line(`M${q * 10 - 5 + (r % 2 ? 4 : 0)} ${-18 + r * 11}q5 8 9 0`, 1.5);
    t.fill('M-14 -36C-14 -56 -18 -70 -6 -82C6 -92 22 -88 25 -76L42 -68Q32 -62 22 -62C16 -54 16 -46 15 -36Q0 -26 -14 -36Z', p.g); t.fill('M23 -78L44 -68L22 -64Z', p.l, 1.8); t.dot(12, -76, 3.6, p.l, 1.6); t.dot(13, -76, 1.6); t.fill('M-4 -84Q-22 -94 -22 -114Q-10 -104 -4 -98Q-6 -112 4 -122Q8 -108 8 -98Q14 -106 22 -108Q20 -94 10 -87Z', p.a, 2);
  },
  unicorn(x, p, t) { // its head and neck, facing right
    t.fill('M34 -68L64 -126L48 -64Z', p.l, 2.4); t.line('M40 -70L50 -76M44 -80L54 -88M50 -92L58 -99', 2);
    t.fill('M-62 104C-66 56 -58 10 -34 -26C-20 -50 -6 -66 14 -74L18 -94Q32 -84 32 -70C48 -62 56 -46 62 -30C70 -14 82 -2 86 10C88 22 80 30 68 30C60 38 48 36 42 28C32 22 18 20 8 14C12 40 26 66 48 88Q38 88 32 96Q24 92 18 104Q10 96 0 108Q-10 98 -22 110Q-32 98 -44 110Q-50 100 -62 104Z', p.l);
    t.fill('M18 -88Q0 -98 -16 -92Q-10 -86 -10 -82Q-34 -82 -46 -62Q-36 -62 -34 -58Q-60 -48 -66 -22Q-56 -26 -52 -22Q-78 -2 -76 28Q-68 20 -62 22Q-82 50 -74 80Q-66 70 -58 72Q-58 90 -48 98C-46 76 -36 60 -40 40C-22 30 -26 8 -14 -4C-8 -20 6 -24 8 -42C20 -48 30 -58 26 -74Z', p.g); t.line('M12 -76Q-14 -66 -28 -40M0 -60Q-30 -40 -42 -8M-10 -36Q-44 -10 -52 28M-22 -8Q-54 26 -56 66', 2);
    t.fill('M20 -70L20 -92Q31 -82 31 -68Z', p.a, 1.8); t.fill('M34 -42Q44 -48 52 -38Q44 -32 34 -42Z', p.l, 2.2); t.dot(44, -40.5, 4); t.line('M30 -48Q42 -56 54 -46', 2.6); t.dot(76, 10, 3); t.line('M58 24Q68 24 78 20M8 14Q22 6 24 -8', 2.2); t.fill('M34 -58Q52 -54 58 -34Q48 -48 34 -50Z', p.g, 1.8);
    t.fill('M-52 92Q-10 74 34 78L42 92Q-6 88 -54 108Z', p.a, 2.2); for (const [a, b] of [[-38, 95], [-16, 88], [8, 85], [28, 85]]) t.dot(a, b, 3.4, p.l, 1.4);
  },
  stag(x, p, t) {
    t.both(() => { t.fill('M9 -40C14 -60 30 -66 42 -80C52 -92 50 -106 44 -120C60 -108 66 -92 60 -76C72 -82 80 -94 80 -108C92 -90 86 -70 66 -60C54 -52 40 -50 30 -40Q22 -32 18 -30Z', p.l); t.fill('M24 -54Q22 -74 10 -86Q30 -84 36 -64Z', p.l, 2.2); t.fill('M56 -58Q76 -56 92 -66Q86 -46 62 -46Q52 -46 48 -52Z', p.l, 2.2); t.fill('M22 -26Q44 -40 74 -34Q64 -14 28 -8Z', p.g); t.fill('M32 -22Q46 -30 62 -29Q52 -18 34 -14Z', p.a, 1.4); });
    t.fill('M0 40Q-34 40 -46 74Q-36 70 -34 78Q-26 74 -24 90Q-16 84 -14 102Q-6 98 0 118Q6 98 14 102Q16 84 24 90Q26 74 34 78Q36 70 46 74Q34 40 0 40Z', p.l); t.line('M0 66L0 106M-12 66L-15 92M12 66L15 92M-24 62L-29 76M24 62L29 76', 1.8);
    t.fill('M0 -44C18 -46 30 -34 30 -14C30 6 20 24 18 44C18 60 10 68 0 68C-10 68 -18 60 -18 44C-20 24 -30 6 -30 -14C-30 -34 -18 -46 0 -44Z', p.g); t.fill('M0 -30Q8 -20 6 4Q8 30 0 42Q-8 30 -6 4Q-8 -20 0 -30Z', p.l, 1.8);
    t.both(() => { t.line('M10 -14Q16 -26 28 -22', 3.4); t.fill('M12 -8Q19 -18 28 -10Q21 -2 12 -8Z', p.l, 2); t.dot(20.5, -9, 3.8); t.line('M14 20Q10 34 11 44', 1.8); t.line('M0 60Q7 64 13 57', 2); }); t.fill('M-11 45Q0 40 11 45Q9 56 0 58Q-9 56 -11 45Z', p.k, 1.4);
    t.fill('M0 -106L6 -91L22 -91L9 -81L14 -65L0 -75L-14 -65L-9 -81L-22 -91L-6 -91Z', p.a, 2);
  },
  wolf(x, p, t) {
    t.fill('M0 -30L-60 -34L-78 0L-92 12L-76 22L-86 42L-66 46L-70 68L-48 66L-46 90L-28 80L-20 104L0 88L20 104L28 80L46 90L48 66L70 68L66 46L86 42L76 22L92 12L78 0L60 -34Z', p.l); t.both(() => t.line('M54 10L76 16M50 26L70 38M42 42L56 58M28 58L38 76', 2));
    t.both(() => { t.fill('M14 -44L46 -112Q66 -74 62 -22Z', p.g); t.fill('M28 -46L46 -90Q55 -66 52 -34Z', p.a, 1.8); });
    t.fill('M0 -58Q24 -56 44 -40Q60 -24 62 -2L74 12L54 18L56 32L36 32Q26 44 20 58Q12 72 0 74Q-12 72 -20 58Q-26 44 -36 32L-56 32L-54 18L-74 12L-62 -2Q-60 -24 -44 -40Q-24 -56 0 -58Z', p.g); t.fill('M0 -48Q10 -30 10 -6Q24 4 24 22Q22 48 0 52Q-22 48 -24 22Q-24 4 -10 -6Q-10 -30 0 -48Z', p.l, 2);
    t.both(() => { t.fill('M13 -8L44 -24Q42 -4 22 0Z', p.l, 2.4); t.dot(29, -11.5, 4.4); t.line('M8 -14L46 -32', 4.6); t.line('M0 46Q12 54 22 44', 2.8); t.fill('M10 50L14 62L18 48Z', p.l, 1.6); t.line('M52 2L38 8M52 14L38 16', 1.8); for (const [a, b] of [[10, 34], [15, 30], [16, 37]]) t.dot(a, b, 1.4); });
    t.fill('M-14 20Q0 13 14 20Q11 32 0 35Q-11 32 -14 20Z', p.k, 1.5); t.line('M0 34L0 46', 2.6); t.fill('M-7 52Q0 56 7 52L5 70Q0 76 -5 70Z', p.a, 1.8);
  },
  owl(x, p, t) {
    t.fill('M-90 84Q0 72 90 84L88 94Q0 84 -88 94Z', p.a); t.both(() => t.fill('M66 80Q80 60 96 62Q94 78 76 86Z', p.g, 2));
    t.fill('M-20 80L-26 112L-12 104L0 118L12 104L26 112L20 80Z', p.g);
    t.both(() => { t.fill('M34 -34Q74 -14 70 34Q66 74 34 90Q28 40 26 0Z', p.l); t.line('M40 -14Q58 10 58 40M38 6Q50 30 50 62M36 30Q42 50 40 78', 2); });
    t.fill('M0 -60C34 -60 46 -30 46 8C46 50 26 84 0 86C-26 84 -46 50 -46 8C-46 -30 -34 -60 0 -60Z', p.g); t.fill('M0 -10C24 -8 32 14 30 36C28 62 14 76 0 78C-14 76 -28 62 -30 36C-32 14 -24 -8 0 -10Z', p.l, 2); for (let r = 0; r < 6; r++) for (let q = -2; q <= 2; q++) if (Math.abs(q) < 3 - (r > 4 ? 1 : 0) - (r < 1 ? 1 : 0)) t.line(`M${q * 10 - 4 + (r % 2 ? 3 : -1)} ${4 + r * 12}q5 8 9 0`, 1.6);
    t.fill('M0 -78Q18 -94 58 -110Q58 -84 52 -66Q58 -40 40 -24Q20 -10 0 -18Q-20 -10 -40 -24Q-58 -40 -52 -66Q-58 -84 -58 -110Q-18 -94 0 -78Z', p.g);
    t.both(() => { t.dot(24, -50, 22, p.l, 2.4); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; t.line(`M${24 + Math.cos(a) * 14} ${-50 + Math.sin(a) * 14}L${24 + Math.cos(a) * 20} ${-50 + Math.sin(a) * 20}`, 1.4); } t.dot(24, -50, 11.5, p.a, 2); t.dot(24, -50, 6); t.dot(26.5, -53, 2, p.l); t.fill('M2 -72Q26 -84 54 -98Q50 -78 46 -70Q26 -76 6 -58Z', p.g, 2.2); t.fill('M8 76Q14 72 20 76L22 92L15 88L10 94L5 87Z', p.a, 1.8); });
    t.fill('M-8 -52Q0 -58 8 -52Q8 -36 0 -26Q-8 -36 -8 -52Z', p.a, 2.2);
  },
  kraken(x, p, t) {
    const arm = (d, w) => { x.lineCap = 'round'; x.lineJoin = 'round'; t.line(d, w + 5, p.k); t.line(d, w, p.g); t.line(d, w * 0.22, p.l); };
    t.both(() => { arm('M18 16C52 6 74 -14 66 -40C60 -58 40 -52 44 -38C46 -30 56 -32 55 -39', 10); arm('M24 22C60 22 92 14 90 -18C88 -34 74 -34 74 -22', 9); arm('M24 30C56 40 88 38 92 62C92 80 72 82 72 68C72 60 80 60 82 65', 10); arm('M18 36C40 54 66 66 58 92C52 108 34 102 38 90C41 84 47 87 46 92', 10); arm('M8 38C16 62 26 78 14 104C10 114 -2 110 2 100', 10); });
    t.both(() => t.fill('M20 -58Q46 -62 54 -86Q34 -96 12 -92Z', p.l)); t.fill('M0 -122C26 -100 40 -66 34 -34C32 -20 26 -10 30 6C34 24 20 40 0 40C-20 40 -34 24 -30 6C-26 -10 -32 -20 -34 -34C-40 -66 -26 -100 0 -122Z', p.g); t.line('M0 -108L0 -46M-12 -92Q-18 -66 -14 -42M12 -92Q18 -66 14 -42', 2);
    t.both(() => { t.fill('M8 2Q18 -10 28 0Q20 12 8 2Z', p.l, 2.4); t.dot(18, 0.5, 4); t.line('M5 -6Q16 -20 31 -8', 3.4); }); t.fill('M-8 20Q0 14 8 20L0 33Z', p.a, 2); for (const [a, b] of [[-20, -56], [18, -64], [-6, -80], [22, -38], [-22, -30]]) t.dot(a, b, 3, p.l, 1.2);
  },
};

// The banner's field: one colour or two.
export function paintField(x, W, H, kind, one, two, gold) {
  x.fillStyle = one; x.fillRect(0, 0, W, H); x.fillStyle = two;
  if (kind === 'halved') x.fillRect(W / 2, 0, W / 2, H);
  else if (kind === 'quartered') { x.fillRect(W / 2, 0, W / 2, H / 2); x.fillRect(0, H / 2, W / 2, H / 2); }
  else if (kind === 'chevron') { x.beginPath(); x.moveTo(0, H * 0.98); x.lineTo(W / 2, H * 0.62); x.lineTo(W, H * 0.98); x.lineTo(W, H * 0.74); x.lineTo(W / 2, H * 0.38); x.lineTo(0, H * 0.74); x.closePath(); x.fill(); }
  else if (kind === 'bend') { x.beginPath(); x.moveTo(0, 0); x.lineTo(W * 0.3, 0); x.lineTo(W, H * 0.8); x.lineTo(W, H); x.lineTo(W * 0.7, H); x.lineTo(0, H * 0.2); x.closePath(); x.fill(); }
  else if (kind === 'stars') { x.fillStyle = gold; x.globalAlpha = 0.6; for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) { const px = ((i + (j % 2 ? 0.75 : 0.25)) / 6) * W, py = ((j + 0.5) / 9) * H, s = W * 0.022; x.beginPath(); for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283 - 1.571, r = k % 2 ? s * 0.35 : s; x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } x.closePath(); x.fill(); } x.globalAlpha = 1; }
}
// Draw a beast in the box (cx, cy, w wide, h high).
export function drawBeast(x, id, cx, cy, w, h, paint) {
  x.save(); x.translate(cx, cy); const s = Math.min(w / 204, h / 248); x.scale(s, s); x.lineJoin = x.lineCap = 'round'; (DRAW[id] || DRAW.lion)(x, paint, pen(x, paint)); x.restore();
}
