export const GRID = 20;
export const snap = (v) => Math.round(v / GRID) * GRID;

// Curved arrow path between the facing edges of two card boxes {x, y, w, h}.
export function linkPath(a, b) {
  const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const dx = bc.x - ac.x;
  const dy = bc.y - ac.y;
  let p1, p2, c1, c2;
  if (Math.abs(dx) > Math.abs(dy)) {
    const s = Math.sign(dx) || 1;
    p1 = { x: ac.x + (s * a.w) / 2, y: ac.y };
    p2 = { x: bc.x - (s * b.w) / 2, y: bc.y };
    const k = Math.max(40, Math.abs(p2.x - p1.x) * 0.45);
    c1 = { x: p1.x + s * k, y: p1.y };
    c2 = { x: p2.x - s * k, y: p2.y };
  } else {
    const s = Math.sign(dy) || 1;
    p1 = { x: ac.x, y: ac.y + (s * a.h) / 2 };
    p2 = { x: bc.x, y: bc.y - (s * b.h) / 2 };
    const k = Math.max(40, Math.abs(p2.y - p1.y) * 0.45);
    c1 = { x: p1.x, y: p1.y + s * k };
    c2 = { x: p2.x, y: p2.y - s * k };
  }
  const mid = {
    x: 0.125 * p1.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * p2.x,
    y: 0.125 * p1.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * p2.y,
  };
  return { d: `M ${p1.x} ${p1.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`, mid };
}

export const stripHtml = (html) => (html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();