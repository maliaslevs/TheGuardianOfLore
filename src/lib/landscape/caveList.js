// Caves as they are kept with a map: hollow balls, [x, y, r, h, v] (see caves)
export const MOST_CAVES = 6000;
export const goodCave = (q) => Array.isArray(q) && q.length === 5 && q.every(Number.isFinite) && q[2] > 0 && q[4] > 0;

// Balls that touch, together: the chambers and passages of one cave
export function cavesOf(balls) {
  const up = balls.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, order = balls.map((_, i) => i).sort((a, b) => balls[a].x - balls[a].r - balls[b].x + balls[b].r);
  let open = []; for (const i of order) { const b = balls[i]; open = open.filter((j) => balls[j].x + balls[j].r * 1.2 > b.x - b.r * 1.2); for (const j of open) { const q = balls[j]; if (Math.hypot(b.x - q.x, b.z - q.z) < (b.r + q.r) * 1.15 && Math.abs(b.y - q.y) < (b.v + q.v) * 1.15) up[root(i)] = root(j); } open.push(i); }
  const by = new Map(); balls.forEach((b, i) => { const k = root(i); if (!by.has(k)) by.set(k, []); by.get(k).push(b); }); return [...by.values()];
}
