// Where a floorplan stands on a map, held by one spot of the plan, so that drawing on one side of a building never
// shifts the rest of it over the land.
//   spot: { at: [x, y] in squares of the plan, x, y: where that is on the map, turn: degrees, size }
//   metre: metres in a square of the plan · per: metres in a unit of the map
const way = (spot, [u, v], metre, per) => { const a = (spot.turn * Math.PI) / 180, k = (metre * spot.size) / per; return [(u * Math.cos(a) - v * Math.sin(a)) * k, (u * Math.sin(a) + v * Math.cos(a)) * k]; };
// where a spot of the plan lies on the map
export const onMap = (spot, [px, py], metre, per) => { const [dx, dy] = way(spot, [px - spot.at[0], py - spot.at[1]], metre, per); return [spot.x + dx, spot.y + dy]; };
// the same place on the map, held by another spot of the plan
export const heldBy = (spot, at, metre, per) => { const [x, y] = onMap(spot, at, metre, per); return { ...spot, at: [...at], x, y }; };
// the building moved over the ground by so many squares, as it is seen on its plan
export const slid = (spot, by, metre, per) => { const [dx, dy] = way(spot, by, metre, per); return { ...spot, x: spot.x + dx, y: spot.y + dy }; };
export const turned = (spot, turn) => ({ ...spot, turn: Math.round(((((turn % 360) + 360) % 360)) * 100) / 100 % 360 });

// The parts of shore rings (see shoreOf) that are shore, without the edge of the square looked at. last: the number of its last line
export function shoreRuns(rings, last) {
  const edge = ([x, y]) => x < 1e-4 || y < 1e-4 || x > last - 1e-4 || y > last - 1e-4, out = [];
  for (const l of rings) { const from = l.findIndex(edge); if (from < 0) { out.push([...l, l[0]]); continue; } let run = []; for (let i = 0; i <= l.length; i++) { const q = l[(from + i) % l.length], e = edge(q); if (!e || !run.length || !edge(run[run.length - 1])) run.push(q); if (e) { if (run.length > 2) out.push(run); run = [q]; } } }
  return out;
}
// the parts of a line that come within R of the middle
export function slices(line, R) {
  const out = []; let run = null; for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; if (Math.max(a[0], b[0]) < -R || Math.min(a[0], b[0]) > R || Math.max(a[1], b[1]) < -R || Math.min(a[1], b[1]) > R) { run = null; continue; } if (!run) out.push((run = [a])); run.push(b); } return out;
}
