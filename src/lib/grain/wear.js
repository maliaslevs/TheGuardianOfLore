import * as THREE from 'three';
import { GRAIN } from './plug';
import { STUFF } from './stuff';
import { stuffPicture } from './layers';

// Gives everything in a room the look of what it is made of (see plug.js). What that is, is told by the name of the part.
//   on a material: userData.stuff: one of the kinds below ('': smooth), when it is known better · userData.worn: how much of it, 1 as usual · userData.dusty, userData.touched: how much dust and how many fingerprints, 1 as usual
//   on a mesh without a name: userData.stuff
// [kind, label, metres one picture covers, strength, how worn its edges get]
const KINDS = { wood: ['Wood', 0.55, 1, 0.55], cloth: ['Woven cloth', 0.13, 1, 0], pile: ['Velvet or carpet', 0.16, 1, 0], leather: ['Leather', 0.24, 1, 0.6], stone: ['Worn stone', 0.75, 1, 0.5], metal: ['Scratched metal', 0.26, 1, 0.42], brushed: ['Brushed metal', 0.17, 1, 0.5], iron: ['Beaten iron', 0.3, 1, 0.5], plaster: ['Plaster or paint', 0.7, 1, 0.12], clay: ['Clay', 0.3, 1, 0.3], brick: ['Brick', 0.5, 1, 0.55], concrete: ['Concrete', 1.3, 1, 0.45], stucco: ['Stucco', 0.6, 1, 0.3] };
export const STUFFS = [['', 'Smooth'], ...Object.entries(KINDS).map(([k, [label]]) => [k, label])];
// what a chosen pattern is made of (see finishes.js), and which way it runs
const OF = { plaster: 'plaster', concrete: 'concrete', stucco: 'stucco', bricks: 'brick', blocks: 'stone', flags: 'stone', paving: 'stone', rock: 'stone', boards: 'wood', herring: 'wood', grain: 'wood', bark: 'wood', tiles: 'clay', hex: 'clay', stars: 'clay', damask: 'plaster', brocade: 'cloth', cloth: 'cloth', shag: 'pile', wicker: 'wood', plating: 'metal', zellige: 'clay', mosaic: 'stone', tatami: 'cloth', banded: 'plaster', fitted: 'stone', chevron: 'stone', adobe: 'plaster' };
export const stuffOf = (finish) => OF[finish] ?? '';

// How a room wears, for people to choose (each 0 to 2) · one that was made smooth before there was any of this stays as it was
export const WEAR = [['fine', 'Fine scratches', 'Hairlines on metal, varnish and glass, seen where they catch the light.'], ['prints', 'Fingerprints', 'Here and there, where hands reach, on things that shine.'], ['dust', 'Dust', 'A light layer on whatever faces up.'], ['grime', 'Grime', 'Dirt and shade where they gather: along the foot of walls, under window sills and in corners.'], ['edges', 'Worn edges', 'Corners rubbed bare: metal shines through, wood and stone turn pale.'], ['gloss', 'Highlights', 'How sharply metal, varnish and glass take the light.']];
export const wearOf = (d, k) => (Number.isFinite(d?.[k]) ? Math.max(0, Math.min(2, d[k])) : k !== 'gloss' && d?.grain === 0 ? 0 : 1);
const WORDS = [
  ['', /glass|pane|screen|flame|light|glow|lumen|led$|lit$|water|leaf|petal|bloom|blossom|flower|hair|skin|eye|page|paper|ink|wax|candle|jewel|ruby|sapphire|emerald|amethyst|pearl|mirror|chrome|visor|moss|grass|foliage|lens|beam_|holo/],
  ['leather', /leather|hide|saddle|tome|binding|book/],
  ['pile', /velvet|rug|carpet|fleece|wool|fur$|shag|pile|baize|plush|mane/],
  ['cloth', /fabric|cloth|linen|canvas|burlap|curtain|banner|pillow|cushion|seat|drape|sail|tapestry|silk|weave|mat$|awn|tent|quilt|blanket|bed|rope|cord|netting|thread|hammock|pale$/],
  ['iron', /iron|rust|anvil|galvan|soot|cauldron|lead$|frame$|grate/],
  ['metal', /metal|steel|gold|brass|bronze|copper|pewter|silver|gunmetal|tin$|rod$|coin|orichalc|patina|rail$|chain|blade|plating|hull$/],
  ['wood', /wood|^top|plank|beam|board|barrel|crate|log|walnut|mahogany|oak|ebony|timber|bark|bole|weathered|lacquer|trunk|branch|cork|door|shelf|carving|wicker|cane|stave|string|tarred/],
  ['concrete', /concrete|cement/], ['stucco', /stucco/], ['brick', /brick/],
  ['stone', /stone|rock|marble|block|slate|pebble|column|shaft|plinth|flint|granite|pillar|cobble|rubble|vault|kerb|fossil|gravel|coping|tiles$|smooth$|rough$/],
  ['clay', /clay|terracotta|pot$|pots$|ceramic|china|porcelain|tile|bone|horn|shell|tusk|tooth|bottle|vase|crock/],
  ['plaster', /wall|plaster|ceil|roof|panel|trim|dome|canopy|paint|carve|adobe|cap$|outside|barn|boat|hullwhite/],
];
const bare = (n) => n.replace(/^(turn|spin|act):/, '').replace(/^r\d+\|/, '').replace(/^[^|]*\|/, '').toLowerCase();
const named = new Map(), byName = (n) => { if (!named.has(n)) { const k = bare(n).split('~'); let got; for (const w of k[0] === 'fence' ? k.slice(1) : [k[0]]) { got = WORDS.find(([, re]) => re.test(w))?.[0]; if (got !== undefined) break; } named.set(n, got); } return named.get(n); };
// → its kind, '' for smooth, undefined when nobody can say
// (steel and its like are brushed; gold, brass and silver are polished)
const BRUSHED = /steel|gunmetal|brushed|rail$|plating/;
export function kindFor(m, o) { const k = whatIs(m, o); return k === 'metal' && BRUSHED.test(bare(m.userData.tone || o.name || '')) && !m.map ? 'brushed' : k; }
function whatIs(m, o) {
  const u = m.userData; if (u.stuff !== undefined) return u.stuff; if (o.userData.stuff !== undefined) return o.userData.stuff;
  const drawn = m.map?.userData.stuff; if (drawn !== undefined) return drawn;
  let k = (u.tone && byName(u.tone)) ?? (o.name ? byName(o.name) : undefined); if (o.name === 'floor' && k === undefined) k = m.map ? 'stone' : 'plaster';
  if (k === undefined && m.map) for (let q = o.parent; q; q = q.parent) { const of = q.userData.piece && byName(q.userData.piece); if (of) { if (of === 'pile' || of === 'cloth') k = of; break; } } // (a rug or a banner with a pattern drawn on it)
  if (m.metalness > 0.6 && k !== 'iron' && k !== '') k = 'metal'; else if (k === 'metal' && m.metalness < 0.3) k = 'plaster'; // (painted)
  return k;
}
const takes = (m) => !!m?.isMeshStandardMaterial && !m.transparent && m.visible !== false && !(m.transmission > 0) && !(m.emissive && m.emissiveIntensity * (m.emissive.r + m.emissive.g + m.emissive.b) > 0.45) && m.blending !== THREE.AdditiveBlending && !m.userData.moss; // (the rock of a cave has a skin of its own)

// What dust and hands leave their marks on besides: hard things nobody gave a grain · never what is alive, eaten, burning or wet
const BUILT = /wall|ceil|roof|dome|canopy|outside|vault|cap$/; // (paint chips off furniture, and hardly off a wall)
const HARD = /glass|pane|mirror|chrome|visor|panel|screen|dark|carbon|hazard|rubber|key$|toy|target|buoy|slick|accent|pearl|nacre|second|main|smooth|jewel|ruby|sapphire|emerald|amethyst|quartz|tint|lacquer/, SOFT = { cloth: 0.3, pile: 0.12, leather: 0.8, plaster: 0.8 };
const clearly = (m) => m?.isMeshStandardMaterial && m.transparent && m.roughness < 0.3 && !m.map && m.visible !== false && !(m.transmission > 0) && m.blending === THREE.NormalBlending && !(m.emissiveIntensity * (m.emissive.r + m.emissive.g + m.emissive.b) > 0.45);
const lies = (m, o, kind) => { const u = m.userData, n = bare(u.tone || o.name || ''), on = KINDS[kind] ? SOFT[kind] ?? 1 : HARD.test(n) || (kind === '' && u.stuff === '') ? 1 : 0; return [on * (u.touched ?? 1), on * (/^(floor|rug)/.test(bare(o.name)) ? 0.45 : 1) * (u.dusty ?? 1), on * Math.min(2, u.worn ?? 1)]; };

// whether dust and hands could leave a mark on it at all
export const canMark = (m, o) => !!m?.isMeshStandardMaterial && (takes(m) || clearly(m)) && lies({ ...m, userData: { ...m.userData, touched: 1, dusty: 1 } }, o, kindFor(m, o))[1] > 0;
const shines = (m) => m.metalness > 0.4 || m.roughness < 0.42; // (the rest would show nothing of it)

// ── how far it is to the edges of the face it is on ── in quarters of a millimetre and one more, to each of four sides; nothing said: 0
// (boxes, with or without rounded corners, and the ends and sides of rounds: the rest show where they bend)
const B = new THREE.Vector3(), L = [0, 0, 0], AWAY = 32767, unit = (d) => Math.max(1, Math.min(AWAY, 1 + Math.round(d * 4000)));
function rimOf(g, shape, M) {
  const n = g.attributes.position.count, a = new Int16Array(n * 4), p = shape.attributes.position, ix = shape.index, put = () => { g.setAttribute('rim', new THREE.BufferAttribute(a, 4)); return g; }; if (!p || !shape.boundingBox || (ix ? ix.count : p.count) !== n) return put();
  const e = M.elements; shape.boundingBox.getCenter(B); const mid = [B.x, B.y, B.z]; shape.boundingBox.getSize(B); const half = [B.x / 2, B.y / 2, B.z / 2]; for (let k = 0; k < 3; k++) L[k] = Math.hypot(e[k * 4], e[k * 4 + 1], e[k * 4 + 2]);
  const at = (i, k) => (ix ? p.getComponent(ix.getX(i), k) : p.getComponent(i, k)) - mid[k], near = Math.max(...half) * 1e-3 + 1e-6; let faces = 0; const seen = [0, 0, 0, 0, 0, 0], flats = [], wide = [0, 1, 2].map(() => [0, 0, 0]); // wide: how far the flat of each side goes, up to its rounded corners
  for (let i = 0; i + 2 < n; i += 3) { // a triangle that lies in a side of the box around it, or one that joins two of them
    let k = 0; for (; k < 3; k++) { const v = at(i, k); if (Math.abs(Math.abs(v) - half[k]) < near && Math.abs(v - at(i + 1, k)) < near && Math.abs(v - at(i + 2, k)) < near) break; }
    const [u, v] = k === 0 ? [1, 2] : k === 1 ? [0, 2] : [0, 1], x1 = at(i + 1, 0) - at(i, 0), y1 = at(i + 1, 1) - at(i, 1), z1 = at(i + 1, 2) - at(i, 2), x2 = at(i + 2, 0) - at(i, 0), y2 = at(i + 2, 1) - at(i, 1), z2 = at(i + 2, 2) - at(i, 2), size = Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2);
    if (k === 3) { for (let q = i * 4; q < i * 4 + 12; q++) a[q] = 1; continue; } faces += size; seen[k * 2 + (at(i, k) > 0 ? 1 : 0)] += size / 2;
    flats.push(i, k, u, v); for (let c = 0; c < 3; c++) { wide[k][u] = Math.max(wide[k][u], Math.abs(at(i + c, u))); wide[k][v] = Math.max(wide[k][v], Math.abs(at(i + c, v))); }
  }
  for (let f = 0; f < flats.length; f += 4) { const i = flats[f], W = wide[flats[f + 1]], u = flats[f + 2], v = flats[f + 3]; for (let c = 0; c < 3; c++) { const pu = at(i + c, u), pv = at(i + c, v), q = (i + c) * 4; a[q] = unit((W[u] - pu) * L[u]); a[q + 1] = unit((W[u] + pu) * L[u]); a[q + 2] = unit((W[v] - pv) * L[v]); a[q + 3] = unit((W[v] + pv) * L[v]); } }
  // a box: each of its six sides is one whole rectangle, however much its corners are rounded (one without thickness has only two)
  const across = [[1, 2], [0, 2], [0, 1]], full = faces > 0 && seen.every((area, i) => { const k = i >> 1, [u, v] = across[k], all = 4 * wide[k][u] * wide[k][v]; if (half[u] < near || half[v] < near) return true; return half[k] < near ? seen[k * 2] + seen[k * 2 + 1] > all * 0.97 : all > 0 && area > all * 0.97; });
  if (!full) { a.fill(0); const q = shape.type === 'CylinderGeometry' && shape.parameters; if (q && q.thetaLength > 6.2 && q.radiusTop > 0 && q.radiusBottom > 0) { const s = (L[0] + L[2]) / 2; for (let i = 0; i < n; i += 3) { const flat = Math.abs(at(i, 1) - at(i + 1, 1)) < near && Math.abs(at(i, 1) - at(i + 2, 1)) < near, R = at(i, 1) > 0 ? q.radiusTop : q.radiusBottom; if (flat && q.openEnded) continue; for (let c = 0; c < 3; c++) { const o = (i + c) * 4; if (flat) { a[o] = unit((R - Math.hypot(at(i + c, 0), at(i + c, 2))) * s); a[o + 1] = a[o + 2] = a[o + 3] = AWAY; } else { a[o] = unit((half[1] - at(i + c, 1)) * L[1]); a[o + 1] = unit((half[1] + at(i + c, 1)) * L[1]); a[o + 2] = a[o + 3] = AWAY; } } } } }
  return put();
}

// ── which way the grain runs ──
const S = new THREE.Vector3(), D = new THREE.Vector3(), H = new THREE.Vector3();
const fill = (n, x, y, z, w) => { const a = new Int8Array(n * 4), q = [x, y, z, w].map((v) => Math.round(v * 127)); for (let i = 0; i < a.length; i += 4) { a[i] = q[0]; a[i + 1] = q[1]; a[i + 2] = q[2]; a[i + 3] = q[3]; } return new THREE.BufferAttribute(a, 4, true); };
// along the longest side of each shape, before it is joined with others (g: it, put in place by M · shape: as it was made)
export function along(g, shape, M) {
  shape.boundingBox || shape.computeBoundingBox(); shape.boundingBox.getSize(S); const e = M.elements, l = [0, 4, 8].map((i, k) => Math.hypot(e[i], e[i + 1], e[i + 2]) * S.getComponent(k)); let k = l[1] >= l[0] * 0.98 && l[1] >= l[2] * 0.98 ? 1 : l[0] >= l[2] ? 0 : 2; if (!(l[k] > 0)) k = 1;
  D.setFromMatrixColumn(M, k).normalize(); H.setFromMatrixPosition(M); const s = Math.sin(H.x * 91.7 + H.y * 47.3 + H.z * 73.1 + l[0] * 31 + l[1] * 17) * 43758.5453; g.setAttribute('grain', fill(g.attributes.position.count, D.x, D.y, D.z, s - Math.floor(s))); return rimOf(g, shape, M);
}
// …or as the pattern on it does, which was laid by boxUv: run 'v': up the picture, 'u': across it
function asDrawn(g, run) {
  if (g.userData.run === run || g.index || !g.attributes.normal) return; const n = g.attributes.normal, c = n.count, a = new Int8Array(c * 4);
  for (let i = 0; i + 2 < c; i += 3) {
    let x = 0, y = 0, z = 0; for (let k = i; k < i + 3; k++) { x += n.getX(k); y += n.getY(k); z += n.getZ(k); } const flat = Math.abs(y) >= Math.abs(x) && Math.abs(y) >= Math.abs(z), h = Math.hypot(x, z) || 1, d = flat ? (run === 'v' ? [1, 0, 0] : [0, 0, 1]) : run === 'v' ? [0, 1, 0] : [z / h, 0, -x / h];
    for (let k = i; k < i + 3; k++) for (let q = 0; q < 3; q++) a[k * 4 + q] = Math.round(d[q] * 127);
  }
  g.setAttribute('grain', new THREE.BufferAttribute(a, 4, true)); g.userData.run = run;
}

// root: the room. Call look() before each picture is drawn.
//   shine: what shiny things reflect (see reflect.js), or nothing
export function createWear({ renderer, root, shine = null }) {
  let much = 1, how = { fine: 1, prints: 1, dust: 1, edges: 1, grime: 1, gloss: 1 }, on = true, at = -1e9, map = null, dead = false; const mats = new Map(); if (!renderer.capabilities.isWebGL2 && renderer.capabilities.isWebGL2 !== undefined) return null;
  stuffPicture().then((p) => { if (dead) p.dispose(); else map = p; }).catch((err) => console.warn('Materials', err));
  const learn = (m, o) => { // what one is made of, and what that means for it
    const kind = kindFor(m, o), K = KINDS[kind], over = lies(m, o, kind); if (!K || m.transparent) return over[0] + over[1] + over[2] > 0 ? { set: new THREE.Vector4(0, 0, 1, 0), free: 0, run: null, over, see: shines(m) } : null; let drawn = kind === 'wood' && m.map?.userData.grain; if (drawn && drawn !== 'free' && Math.abs(Math.sin(m.map.rotation)) > 0.7) drawn = drawn === 'u' ? 'v' : 'u'; const free = drawn === 'free' ? m.map.userData.mean || 0.75 : 0, [, size, k, edge] = K, worn = m.userData.worn ?? 1;
    const less = m.bumpMap ? 0.75 : m.map && !free ? (kind === 'wood' ? 0.7 : 0.85) : 1; return { set: new THREE.Vector4(STUFF.indexOf(kind), k * less * worn, size, (kind === 'plaster' && !BUILT.test(bare(o.name)) ? 0.5 : edge) * Math.min(1.6, worn)), free, run: drawn === 'u' || drawn === 'v' ? drawn : null, over, comb: kind === 'brushed', see: shines(m), foot: o.name === 'wall' ? 1 : 0 };
  };
  const walk = () => {
    const seen = new Set(); root.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.userData.overlay || o.userData.halo || o.userData.person) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!takes(m) && !clearly(m)) continue; let e = mats.get(m); if (!seen.has(m)) { seen.add(m); const key = `${o.name} ${m.userData.stuff} ${m.userData.worn} ${m.userData.dusty} ${m.userData.touched} ${m.transparent} ${m.map?.uuid} ${m.metalness} ${m.roughness} ${!!m.bumpMap}`; if (!e || e.key !== key) mats.set(m, (e = { key, is: learn(m, o) })); if (e.is && !('USE_GRAIN' in m.defines)) { m.defines.USE_GRAIN = ''; m.needsUpdate = true; } else if (!e.is && 'USE_GRAIN' in m.defines) { delete m.defines.USE_GRAIN; m.needsUpdate = true; } if (!!e.is?.comb !== ('GRAIN_BRUSHED' in m.defines)) { if (e.is?.comb) m.defines.GRAIN_BRUSHED = ''; else delete m.defines.GRAIN_BRUSHED; m.needsUpdate = true; } }
        if (e?.is?.run) asDrawn(o.geometry, e.is.run);
      }
    });
    mats.forEach((_, m) => { if (!seen.has(m)) mats.delete(m); });
  };
  const v = new THREE.Vector4(), z = new THREE.Vector4();
  return {
    set(d) { const g = typeof d === 'number' ? d : d?.grain; much = Number.isFinite(g) ? Math.max(0, Math.min(2, g)) : 1; if (typeof d !== 'number') WEAR.forEach(([k]) => { how[k] = wearOf(d, k); }); at = -1e9; }, quiet(q) { on = !q; }, fresh() { at = -1e9; }, get ready() { return !!map; }, mats,
    // air: how strong the light from everywhere is
    look(air = 0) {
      const now = performance.now(); if (now - at > 400) { at = now; walk(); } GRAIN.grainMap.value = map; const room = on ? shine?.texture || null : null, k = on && map ? much : 0, o = on && map ? 1 : 0;
      mats.forEach((e, m) => { const see = e.is?.see ? room : null; if (m.envMap !== see) { m.envMap = see; m.envMapIntensity = 1; } const u = e.is && renderer.properties.get(m).uniforms; if (!u?.grainSet) return; v.copy(e.is.set); v.y *= k; v.w *= o * how.edges; z.set(e.is.over[0] * how.prints * o, e.is.over[1] * how.dust * o, e.is.over[2] * how.fine * o, on ? how.gloss : 1); u.grainMap = GRAIN.grainMap; u.grainSet.value.copy(v); u.grainUse.value.copy(z); u.grainAir.value = see ? air : 0; u.grainFoot.value = e.is.foot ? how.grime * o : 0; u.grainFree.value = k ? e.is.free * Math.min(1, k * 4) : 0; });
    },
    dispose() { dead = true; map?.dispose(); if (GRAIN.grainMap.value === map) GRAIN.grainMap.value = null; mats.clear(); },
  };
}
