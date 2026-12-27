// Hand-drawn glyphs are stored as strokes on a 100×100 grid:
// [{ w: strokeWidth, p: [x0, y0, x1, y1, ...] }]

export function parseStrokes(json) {
  if (!json) return [];
  try { const s = JSON.parse(json); return Array.isArray(s) ? s : []; } catch { return []; }
}

// Smooth SVG path through the points (quadratic curves via midpoints).
export function strokeToPath(p) {
  if (!p || p.length < 2) return '';
  if (p.length === 2) return `M${p[0]} ${p[1]} L${p[0] + 0.01} ${p[1]}`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) {
    const mx = (p[i] + p[i + 2]) / 2, my = (p[i + 1] + p[i + 3]) / 2;
    d += ` Q${p[i]} ${p[i + 1]} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return `${d} L${p[p.length - 2]} ${p[p.length - 1]}`;
}

// The sound(s) a character stands for, e.g. "sh". Several can be comma-separated.
export function soundsOf(c) {
  return (c.transliteration || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

// Split typed sounds into characters, always taking the longest match first
// so "sh" uses its own character rather than "s" + "h".
export function tokenizeSounds(text, characters) {
  const table = [];
  for (const c of characters) for (const s of soundsOf(c)) table.push({ s, c });
  table.sort((a, b) => b.s.length - a.s.length);
  const lower = text.toLowerCase();
  const out = [];
  let i = 0;
  while (i < lower.length) {
    if (/\s/.test(lower[i])) { out.push({ type: 'space' }); i++; continue; }
    const hit = table.find(({ s }) => lower.startsWith(s, i));
    if (hit) { out.push({ type: 'char', char: hit.c, sound: hit.s }); i += hit.s.length; }
    else { out.push({ type: 'unknown', text: text[i] }); i++; }
  }
  return out;
}