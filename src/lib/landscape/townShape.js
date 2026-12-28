import { asHouses, asStalls } from '@/lib/life/grow';
import { sitesOf } from '@/lib/life/sites';
import { withQuay } from '@/lib/life/quay';
import { createWays } from '@/lib/life/way';
import { shoreOf } from '@/lib/life/shore';
import { TOWN_M } from './settlement';

// What stands in a town, for the life in it: from its model, whether or not it is on show.
const DEG = Math.PI / 180;
const HOMES = new Set('house longhouse tent minka courtyard yurt tipi pueblo rondavel riad villa roundhouse chalet igloo stilt burrow'.split(' ')); // (a town builds its houses as most of its houses are)
// a building that stands in it as it is needed below. kid: from insideOf · look: as parsed · model: its shape
export const houseIn = (kid, look, model) => { const s = look.size || 1; return { id: kid.id, name: kid.map.name, plain: !!kid.map.shell, type: kid.map.building_type, x: kid.x * TOWN_M, y: kid.y * TOWN_M, w: model.width * s, d: model.depth * s, turn: (look.turn || 0) * DEG, doors: (model.walk?.doors || []).filter((d) => !d.floor).map((d) => [d.x * s, d.z * s, d.nx, d.nz]) }; };
// model: the settlement's · houses: from houseIn · life · known(x, y): is it under water there? · fresh(x, y): and is that a lake? · quay: its harbour as it is measured on the 3D map { port, decks, things } (see harbourLife.js); without it, the one it is known to have
export function shapeOf(model, houses, life, known = null, quay = null, fresh = undefined) {
  const wet = known || (() => false);
  const port = quay ? quay.port : life?.port || null, [cx, cy] = model.middle.map((q) => q * TOWN_M), stamps = model.spots.map(([x, z, r, , kind, id, rot]) => ({ x: x + cx, y: z + cy, r, kind, id, rot })).filter((q) => q.kind && !wet(q.x, q.y));
  stamps.push(...asStalls(life)); const shape = sitesOf({ stamps, houses: [...houses, ...asHouses(life)], streets: model.streets || [], port }), blocks = life ? [...life.fields, ...life.pens, ...life.works.filter((w) => w.done < 1)] : [], lake = new Map(), damp = (x, y) => { const i = Math.round(x / 3), j = Math.round(y / 3), key = i * 100003 + j; let w = lake.get(key); if (w === undefined) lake.set(key, w = (quay?.wet || wet)(i * 3, j * 3)); return w; };
  const wall = model.spots.filter(([, , r, , kind]) => !kind && r > 0.15).map(([x, z, r]) => ({ x: x + cx, y: z + cy, r: r * 0.85 })), firm = { ...shape, solid: [...shape.solid, ...wall] }; // (the town's own wall: nothing is built into it, and people take the gates)
  const kinds = {}; for (const q of stamps) if (HOMES.has(q.kind)) kinds[q.kind] = (kinds[q.kind] || 0) + 1; const style = Object.entries(kinds).sort((p, q) => q[1] - p[1])[0]?.[0] || 'house';
  // without a dock one fishes from the shore, if there is one near enough to walk to
  const shore = port?.fish?.length ? null : known ? shoreOf(firm, damp, fresh) : life?.shore || null, ground = shore ? { ...firm, box: firm.box.map((v, i) => shore.spots.reduce((q, s) => (i < 2 ? Math.min(q, s[i] - 4) : Math.max(q, s[i - 2] + 4)), v)) } : firm;
  return { ...shape, firm, shore, style, byId: new Map(shape.sites.map((s) => [s.id, s])), ways: port ? withQuay(createWays({ ...firm, box: firm.box.map((v, i) => (i < 2 ? Math.min(v, port.gate[i] - 6) : Math.max(v, port.gate[i - 2] + 6))) }, { blocks, wet: damp, most: 160000 }), port, quay?.decks, quay?.things) : createWays(ground, { blocks, wet: damp, ...(shore ? { most: 160000 } : {}) }) };
}
