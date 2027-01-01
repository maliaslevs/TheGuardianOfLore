import * as THREE from 'three';
import { holdsFine } from './fineLand';
import { grownOf, groundColour, hash, repaint, rockOf, soft, usualLook } from './land';
import { ROCK_NORMAL, ROCK_PARS, hangRock, newSeat, rockTile, seatOf } from './rockFace';
import { PIT_PARS, createCaves, newPits, pitShade } from './caves';
import { SKIN_NORMAL, SKIN_PARS, plantSkin, skinUniforms } from './groundFace';
import { lakeTone } from './lakes';
import { LIFT } from './landHeight';
import { ROAD_STYLES, roadLine } from '@/lib/roadPath';
import { fieldAt, shoreSteps } from '@/lib/beach';
import { createBuildings } from './buildings';
import { createSeaFloor } from './seaFloor';
import { createRoads, roadSeen, roadWide } from './roads3d';
import { createWalls } from './walls3d';
import { PLANTS, plantMaterial } from './plants';
import { youngOf } from './crops';
import { GROUND_PARS, createYear, landTakes, yearly } from './yearLook';
import { TREES, TWO_TONE, shadesOf, tintInto, treeShape } from './trees';
import { byDetail, isPlain } from '@/lib/detailSetting';
import { OUT, RUNNING, WAVE_PARS, newWaters, outOf, waveCalm } from './waterLook';

// What lets the 3D map be looked at from across a continent down to a single
// tree. From far away trees, houses and roads are signs, drawn large enough to
// see. Closer up they shrink towards their true size while more of them, and
// finer ground, fill in around the spot being looked at.
//
// Lengths are table units; `dist` is how far the eye is from that spot.
export const TREE = 0.27, TREE_KM = 0.013;
const TRUE_KM = 1.6; // from how far trees are drawn at their true size
const FROM = 14, RATIO = 3, GRID = 160, FIRST = 256, DENSE = 320, FINE = 512, QUICK = 112, GAP = 0.2, MOST_TREES = [11000, 4000, 2500], MOST_DRAWN = [3.2e6, 9e5, 5e5], MOST_CLOSE = 1e6; // (MOST_DRAWN: triangles · MOST_CLOSE: of them, in the trees right by the eye)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), closestTo = (kmPerTable) => clamp(0.035 / kmPerTable, 0.0004, 1.6), ease = (k) => k * k * (3 - 2 * k);

// how many times the ground is drawn finer, and the smallest bay in a cliff its squares can show, in map units
export const deepestOf = (W, kmPerTable) => Math.max(0, Math.floor(Math.log(W / (1.5 * closestTo(kmPerTable))) / Math.log(RATIO))), finestBay = (width, n) => (4 * width) / RATIO ** n / GRID;

// A river winds a little between the points it was drawn with, as closely as can be seen: each spot on its way from a to b
// that lies within rx, rz of (cx, cz) is given to `add`. (The floorplans draw the same bends: see planGround.)
export function winding(a, b, wide, cx, cz, rx, rz, add) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), n = Math.floor(L / (wide * 0.45)); if (n < 2) return; let t0 = 0, t1 = 1;
  for (const [p, q, c, r] of [[a[0], dx, cx, rx], [a[1], dz, cz, rz]]) { if (Math.abs(q) < 1e-12) continue; const u = (c - r - p) / q, v = (c + r - p) / q; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
  const i0 = Math.max(1, Math.floor(t0 * n)), i1 = Math.min(n - 1, Math.ceil(t1 * n)); if (i1 - i0 > 4000) return;
  for (let i = i0; i <= i1; i++) { const t = i / n, x = a[0] + dx * t, z = a[1] + dz * t, off = ((soft(x / wide / 2.6 + 5, z / wide / 2.6) - 0.5) * 0.8 + (soft(x / wide + 9, z / wide) - 0.5) * 0.28) * wide * Math.min(1, i / 4, (n - i) / 4); add(x - (dz / L) * off, z + (dx / L) * off); }
}

// A small tile of specks that keeps the ground crisp however near it is.
function speckle() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i++) { const px = hash(i, 1) * N, py = hash(i, 2) * N, s = 1 + hash(i, 3) ** 3 * 13, a = 0.05 + hash(i, 4) * 0.16; x.fillStyle = i % 2 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { if (px + ox < -s || px + ox > N + s || py + oy < -s || py + oy > N + s) continue; x.beginPath(); x.ellipse(px + ox, py + oy, s, s * 0.6, hash(i, 5) * 3, 0, 7); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export function closeUp({ land, W, D, group, layers, ground, water, floating, lift, pads, towns, lines, toCell, exaggeration, kmPerTable, perMetre, unit, repaintBase, rockMap, bend = null, sky = null, under = null, round = null, open = null, hue = null, roads: roadsAtFirst = [], walls: wallsAtFirst = [], meshUp = null }) { // roads: see setRoads · meshUp(x, z): how high the whole map’s own ground is drawn · bend: gives the whole map's own ground its new shape · open: on a planet, not a table · hue: the painted colour of the sea (see tableMap for both) · sky, under, round: round and beneath a floating island (see underside)
  const { cols } = land;
  const real = Math.min(1, TREE_KM / kmPerTable / TREE); // how small a tree is at its true size
  const closest = closestTo(kmPerTable);
  // Trees and roads are signs from afar, larger than life; from a few kilometres off they are their true size, like the buildings.
  const TRUE = Math.min(TRUE_KM / kmPerTable, FROM * 0.5), growAt = (d) => real ** clamp(1 - Math.log(d / TRUE) / Math.log(FROM / TRUE), 0, 1);
  // Hills are drawn high from afar, or a wide map would look like a sheet of paper; beside true-size buildings they come down to a believable height.
  const LOW = Math.min(0.12, 16 / (4.6 * kmPerTable)), SINK = Math.max(0.2, Math.log(LOW) / Math.log(TRUE / FROM)), flatAt = open?.flat || ((d) => clamp((d / FROM) ** SINK, LOW, 1));
  const deepest = deepestOf(W, kmPerTable);
  const levels = [], jobs = [], year = createYear(); // (year: what the season does to the look of it all, see yearLook)
  let grow = 1, flat = 1, dist = 99, spot = { x: 0, z: 0 }, shown = { trade: true, roads: true, rivers: true, borders: true }, dead = false, changed = false;

  // ── the lie of the land, as finely as it is looked at ──
  // (small bumps break up the shoreline; the gentler the shore, the smaller they are, or it would be all puddles)
  const gridOf = (n, cx, cz) => { if (n === 1) return FIRST; const S = W / RATIO ** n, k = (land.map.width || 800) / W, x = (cx + W / 2) * k, y = ((cz + D / 2) / D) * (land.map.height || 600), r = (S * k) / 2; return holdsFine(land.trees.fine, x - r, y - r, x + r, y + r, (S * k * 2) / GRID) ? DENSE : GRID; }; // how many corners across: more on the first square, which shows whole mountains at once, and where something was shaped finer than the land's grid
  const finest = (n) => finestBay(land.map.width || 800, n); // the smallest bay in a cliff that a square can show
  const fineUp = (gx, gy, near) => { const up = land.base(gx, gy, finest(near - 1)), k = land.bumpy(gx, gy, up); return up + land.finer(gx, gy) + (k > 0 ? land.bumps(gx, gy, near) * k : 0); };
  // Places stand on levelled ground, as high as the land around them is drawn: at the mean of what is there, bumps and all.
  // Lakes above the sea (see lakes) lie flat over their beds. wetUp: how high a spot is above the water, below 0 under it: the sea, or the lake that is there.
  const TALL = LIFT * exaggeration, lakeY = (l) => l.at * TALL + 0.02, lakeAt = (x, z) => (Math.abs(x) > W / 2 || Math.abs(z) > D / 2 ? null : land.lake(...toCell(x, z))); // (0.02: see lift in tableMap)
  const wetUp = (x, z, near, up) => { if (!(up > 0)) return up; const l = lakeAt(x, z); return l ? Math.min(up, (bedOf(x, z, near, up) - lakeY(l)) / TALL) : up; };
  const inLake = (x, z) => { const l = lakeAt(x, z); return !!l && bedOf(x, z, level() + 1) < lakeY(l) ? l : null; };
  // the surface of the water there, before the hills are flattened: 0 for the sea; null on dry land
  const waterAt = (x, z) => { const l = inLake(x, z); return l ? lakeY(l) : heightHere(x, z) <= 0.0002 ? 0 : null; };
  // How deep the water is there, for whoever goes down into it: { deep: metres, top: its surface, before the hills are flattened, fresh: a lake }, or null on dry land.
  // The sea of the map is only so-and-so far from the shore, so its bed is made here: a beach that goes on under water, then a shelf, then the deep.
  const M1 = perMetre * real, shelf = (d) => (d < 40 ? d * (0.05 + d * 0.0009) : 3.44 + 26 * (1 - Math.exp(-(d - 40) / 210)) + Math.min(170, Math.max(0, d - 260) ** 0.72 * 0.16)), upAt = (x, z, n) => { const [gx, gy] = toCell(x, z); return fineUp(gx, gy, n); };
  const waterIn = (x, z, ashore = false) => { // ashore: on land too, where `deep` is how far above the water it is, below 0
    if (Math.abs(x) > W / 2 || Math.abs(z) > D / 2) return null; const n = level() + 1, l = lakeAt(x, z); if (l) { const deep = ((lakeY(l) - bedOf(x, z, n)) * flat) / M1; if (deep > 0 || ashore) return { deep: deep < 18 ? deep : 18 + (deep - 18) * 0.25, top: lakeY(l), fresh: true }; }
    if (floating) return null; const up = upAt(x, z, n); if (up > 0 && !ashore) return null; const e = 14 * M1, gx = (upAt(x + e, z, n) - upAt(x - e, z, n)) / 28, gz = (upAt(x, z + e, n) - upAt(x, z - e, n)) / 28; // (how far the shore is, from how fast the land falls away)
    const far = Math.min(60000, -up / Math.max(1e-12, Math.hypot(gx, gz))); return { deep: far > 0 ? shelf(far) : Math.max(-3, far * 0.06), top: 0, fresh: false };
  };
  const padHeight = (q, near) => {
    const had = (q.ys ||= [])[near]; if (had !== undefined) return had; let sum = 0, n = 0;
    for (let i = 0; i < 9; i++) { const a = (i * Math.PI) / 4, r = i < 8 ? q.r : 0, y = wildHeight(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r, near); if (y > 0) { sum += y; n++; } }
    const l = lakeAt(q.x, q.z); return (q.ys[near] = Math.max(0.0012, n ? sum / n : q.y, l ? lakeY(l) + 0.0006 : 0)); // (never below a lake it stands in)
  };
  const heightOf = (x, z, near, up) => { const y = bedOf(x, z, near, up); if (y <= 0) return y; const l = lakeAt(x, z); return l ? Math.max(y, lakeY(l)) : y; };
  const bedOf = (x, z, near, up) => {
    let y = wildHeight(x, z, near, up); if (y <= 0) return y;
    for (const q of pads) { const dx = x - q.x, dz = z - q.z, far = q.r * 2; if (dx > far || dx < -far || dz > far || dz < -far) continue; const d = Math.hypot(dx, dz) / q.r; if (d < 2) { const k = d < 1 ? 1 : 1 - ease(d - 1); y += (padHeight(q, near) - y) * k; } }
    return Math.max(0.0001, y);
  };
  const wildHeight = (x, z, near, up) => {
    const [gx, gy] = toCell(x, z); if (up === undefined) up = fineUp(gx, gy, near); const crag = up > 0 ? land.crag(gx, gy) : 0; let y = lift(up, gx, gy, crag); if (y <= 0) return y;
    return Math.max(0.0001, y + land.rough(x, z, near, up, crag) * LIFT * exaggeration);
  };
  const level = () => clamp(Math.floor(Math.log(W / (1.5 * dist)) / Math.log(RATIO)), 0, deepest);
  // the height of the ground as it is drawn: from the finest square there is
  const heightHere = (x, z) => heightIn(x, z, false);
  // As it was when the brush was put down, however much has risen or sunk since. risen(x, z): how much, where no square was kept.
  const heightBefore = (x, z, risen) => heightIn(x, z, true) - (asBefore ? 0 : risen(x, z));
  let asBefore = false;
  const heightIn = (x, z, before) => {
    asBefore = false;
    if (Math.abs(x) > W / 2 || Math.abs(z) > D / 2) return 0;
    for (let n = Math.min(level(), levels.length - 1); n >= 1; n--) { const l = levels[n]; if (!l) continue; const { N } = l, u = ((x - l.cx) / l.S + 0.5) * N, v = ((z - l.cz) / l.S + 0.5) * N; if (u < 0.5 || v < 0.5 || u > N - 0.5 || v > N - 0.5) continue;
      const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, Q = N + 3, q = (j + 1) * Q + i + 1, H = (before && l.before) || l.H, h = (k) => Math.max(0, H[k]), dry = H !== l.H ? ((asBefore = true), 0) : (l.H[q] > 0) + (l.H[q + 1] > 0) + (l.H[q + Q] > 0) + (l.H[q + Q + 1] > 0); if (dry && dry < 4) return Math.max(0, heightOf(x, z, n + 1)); return a + b < 1 ? h(q) + (h(q + 1) - h(q)) * a + (h(q + Q) - h(q)) * b : h(q + Q + 1) + (h(q + Q) - h(q + Q + 1)) * (1 - a) + (h(q + 1) - h(q + Q + 1)) * (1 - b); }
    return Math.max(0, heightOf(x, z, 0));
  };

  // ── squares of finer ground, each a third as wide as the last ──
  const tile = speckle();
  const wetness = !floating; // finer squares carry their own sea: how wet a spot is, is kept in the picture’s alpha
  const sunlit = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*);/, 'directLight.color *= mix(1., $1, shadeBy);');
  const lean = { value: exaggeration }; // how steep the land is drawn, against how it was made
  const lies = { value: 1 };
  const pools = { value: Array.from({ length: 12 }, () => new THREE.Vector3(0, 0, -1)) }; // the hollows in the sea (x, z, how far across): the sea of the whole map is left out over them
  const waters = newWaters(perMetre * real), noSeat = newSeat();
  const skin = skinUniforms(perMetre * real);
  const SEA = new THREE.Color(0.1, 0.22, 0.31), toneAt = (x, z) => { const c = hue?.(x, z, 0.6); return c ? new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace) : SEA; };
  const holed = (mat, close, sea = false, seat = newSeat(), pits = null, dot = 1e6, tone = SEA) => { // dot: how wide a dot of its picture is, in metres · tone: the colour of the sea in it
    // the finer square within is left out of the coarser ground around it
    const hole = { value: new THREE.Vector4(2, 2, 2, 2) };
    mat.onBeforeCompile = (s) => {
      const own = close && wetness, wetBy = own ? 'wet' : sea ? '1.' : null, lake = close && !wetness, wavy = own || sea || lake, wetHere = sea ? '1.' : 'wet';
      if (wavy) Object.assign(s.uniforms, waters, { seaTone: { value: tone }, waveDot: { value: dot }, waveWide: sea ? noSeat.wide : seat.wide, waveFine: sea ? noSeat.fine : seat.fine });
      s.uniforms.hole = hole; s.uniforms.speck = { value: tile }; s.uniforms.squash = lean; s.uniforms.lying = lies; if (!close) s.uniforms.rockMap = { value: rockMap };
      pits?.wear(s); if (sea) s.uniforms.pools = pools; else { Object.assign(s.uniforms, { crags: { value: rockTile() }, seatWide: seat.wide, seatFine: seat.fine }, skin); year.wear(s); }
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 vSpot; varying vec3 vAt; varying vec3 vOver; ${sea ? '' : 'varying vec3 vLie;'} ${close ? 'attribute vec3 rock; varying vec3 vRock;' : ''}`).replace('#include <uv_vertex>', `#include <uv_vertex>\nvSpot = uv; vAt = position; vOver = (modelMatrix * vec4(position, 1.)).xyz; ${sea ? '' : 'vLie = normal;'} ${close ? 'vRock = rock;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vSpot; varying vec3 vAt; uniform vec4 hole; uniform sampler2D speck; uniform float squash, lying; varying vec3 vOver; ${close ? 'varying vec3 vRock;' : 'uniform sampler2D rockMap;'}\n${sea ? 'uniform vec3 pools[12];' : `${ROCK_PARS}\n${SKIN_PARS}\n${GROUND_PARS}\n${PIT_PARS}`}\n${wavy ? `uniform vec3 seaTone;\n${WAVE_PARS}` : ''}`)
        .replace('#include <map_fragment>', `if (vSpot.x > hole.x && vSpot.x < hole.z && vSpot.y > hole.y && vSpot.y < hole.w) discard;
${sea ? '' : 'if (hollowAt(vAt) > 1.12) discard; // the mouth of a cave'}
${open && !close && !floating ? 'if (vAt.y < -.0002) discard; // (the sea is drawn by the planet)' : ''}
${open && own ? `if (abs(vOver.x) > ${(W / 2 - 0.04).toFixed(3)} || abs(vOver.z) > ${(D / 2 - 0.04).toFixed(3)}) discard; // (past the edge of the map too)` : ''}
${sea ? 'for (int n = 0; n < 12; n++) if (distance(vOver.xz, pools[n].xy) < pools[n].z) discard;' : ''}
#include <map_fragment>
${floating && !sea ? 'diffuseColor.rgb /= max(.2, diffuseColor.a); // (no dark line along the edge)' : ''}
${sea ? 'diffuseColor.rgb = waterHue(diffuseColor.rgb, vOver.xz, length(vViewPosition), 1e4, 0.);' : ''}
${lake ? 'float river = 0., wet = smoothstep(1.55, 1.85, diffuseColor.b / max(.01, diffuseColor.r)); if (wet > .01) diffuseColor.rgb = mix(diffuseColor.rgb, waterHue(diffuseColor.rgb, vAt.xz, length(vViewPosition), 1e4, 0.), wet);' : ''}
${own ? `float river = smoothstep(.235, .17, diffuseColor.a), offshore = pow(clamp((.502 - diffuseColor.a) / .251, 0., 1.), 1.43) * ${OUT}. * waveDot;
float steep = (1. - river) * (1. - smoothstep(.62, .88, abs(normalize(cross(dFdx(vAt), dFdy(vAt))).y))), wet = clamp((1. - diffuseColor.a) * 2., 0., 1.); diffuseColor.a = 1.;
if (vOver.y < .00004 * lying) {
  vec4 sea = vec4(seaTone, .55); if (wet < 1.) for (int n = 0; n < 8; n++) { vec4 c = textureLod(map, vMapUv + vec2(n == 0 || n > 5 ? 1. : n > 1 && n < 5 ? -1. : 0., n < 3 ? 1. : n > 3 && n < 7 ? -1. : 0.) * (n % 2 == 0 ? .006 : .012), 0.); if (c.a < sea.a) sea = c; } // the colour of the water beside it
  diffuseColor.rgb = mix(sea.rgb, diffuseColor.rgb, wet); wet = 1.; } // level with the sea: water, whatever the picture says (it can miss the foot of a cliff by a hair)
float awash = smoothstep(0., .4, wet) * steep; wet *= 1. - steep; // water lies flat: whatever of it falls on a cliff is rock
if (wet > .01) diffuseColor.rgb = mix(diffuseColor.rgb, waterHue(diffuseColor.rgb, vAt.xz, length(vViewPosition), offshore, river), wet); ${open ? waveCalm('(viewMatrix * vec4(0., 1., 0., 0.)).xyz') : ''}` : ''}
${sea ? '' : `// bare rock where the ground is too steep for soil, as steep as it looks from here: it lies flatter the closer you are
${close ? 'vec3 rk = vRock;' : 'vec3 rk = texture2D(rockMap, vSpot).rgb; rk = vec3(rk.r * rk.r * 6., rk.g * 1.59375, rk.b);'}
vec3 rockAt = vAt * vec3(1., lying, 1.), rockX = dFdx(rockAt), rockY = dFdy(rockAt);
float stony = max((rk.x * squash - rk.y) * 1.1, (length(vLie.xz) / max(.001, vLie.y) * lying - 1.1) * 1.4) - (.85 - rk.z) * .5 - .28;
${own ? 'stony = max(stony - wet * 9., awash * 2. - 1.); // none on the water, however steep the sea bed' : floating ? 'stony -= step(diffuseColor.r * 1.7, diffuseColor.b) * 9.;' : ''}
if (stony > -.8) {
  float light, broad; vec3 flank = normalize(vec3(vLie.x, vLie.y / lying, vLie.z)); vec4 r = rockFace(rockAt, rockX, rockY, flank, length(vViewPosition), light, broad);
  vec3 lean = r.xyz * 2.1, face = normalize(flank - (lean - dot(lean, flank) * flank)); float ledge = smoothstep(.5, .85, face.y) * smoothstep(-.1, .25, r.w);
  float cover = stony - (face.y - flank.y) * .9 + r.w * .4 + light * .7, bare = smoothstep(0., .22, cover) * (1. - ledge * .75), soil = smoothstep(-.42, -.05, cover) * smoothstep(.55, .84, rk.z); // (soil, grass and snow keep to the ledges)
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, soilOf(r.w, light), soil * .75), stoneOf(r.w, light, broad, (diffuseColor.r - diffuseColor.g) * 4.), bare);
  rockBy = max(bare, soil * .45); rockLean = lean;
}`}
${close ? `${own ? 'float dry = 1. - wet * .8;' : 'float dry = 1. - smoothstep(.0, .05, diffuseColor.b - diffuseColor.r) * .8;'}
float grit = (texture2D(speck, vSpot * 24.).r - .5) * .55 + (texture2D(speck, vSpot * 72.).r - .5) * .55;
diffuseColor.rgb *= 1. + dry * (1. - rockBy) * grit;` : ''}
${sea ? '' : `if (yearB.w > .001) { // the season (none on water)
  float over = ${own ? '1. - wet' : floating ? '1. - step(diffuseColor.r * 1.7, diffuseColor.b)' : '1.'}, patchy = clamp((texture2D(speck, vOver.xz * .23).r - .5) * 1.5 + (texture2D(speck, vOver.zx * 2.1).r - .5) * 1.3 + (texture2D(speck, vSpot * 5.).r - .5) * .9 + .5, 0., 1.);
  vec3 stands = normalize(vec3(vLie.x, vLie.y / lying, vLie.z)); stands = normalize(stands - (rockLean - dot(rockLean, stands) * stands) * rockBy);
  diffuseColor.rgb = mix(diffuseColor.rgb, yearGround(diffuseColor.rgb, stands.y, rockBy, yearHere(vOver.xz), patchy), over); rockBy *= 1. - yearCover * over * .8;
}
diffuseColor.rgb = groundSkin(diffuseColor.rgb, vAt.xz, dFdx(vAt.xz), dFdy(vAt.xz), length(vViewPosition), (1. - rockBy) * ${own ? '(1. - wet)' : '(1. - step(diffuseColor.r * 1.7, diffuseColor.b))'}, yearCover);`}`);
      if (!sea) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${SKIN_NORMAL}\n${ROCK_NORMAL}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + skinDull * skinBy - rockBy * skinOn * (.16 + dot(rockLean, rockLean) * .1), .3, 1.);');
      if (own) s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', 'roughnessFactor = mix(roughnessFactor, .55, wet);\n#include <metalnessmap_fragment>').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .05, wet);') // the same shine as the open sea
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), wet * (1. - river)));'); // and as level, right up to the rocks
      if (wavy) s.fragmentShader = s.fragmentShader.replace(sea ? '#include <normal_fragment_maps>' : ROCK_NORMAL, `${sea ? '#include <normal_fragment_maps>' : ROCK_NORMAL}\nnormal = normalize(normal - (viewMatrix * vec4(waveLean, 0.)).xyz * ${wetHere});`)
        .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0\nif (${wetHere} > .01) outgoingLight = mix(outgoingLight, waterShine(outgoingLight, normal, normalize(vViewPosition), directionalLights[0].direction, directionalLights[0].color), ${wetHere});\n#endif\n#include <opaque_fragment>`);
      if (wetBy) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', `float shadeBy = 1. - .5 * ${wetBy};\n${sunlit}`) // shadows fall softly on water
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directSpecular *= ${sea ? '' : 'mix(vec3(1.), '}vec3(.2, .34, .5)${sea ? '' : ', wet)'};`); // sunlight on water stays blue, not grey
    };
    mat.customProgramCacheKey = () => `land${close ? 1 : 0}${wetness ? 'w' : 'f'}${sea ? 's' : ''}${open ? 'o' : ''}`; return hole;
  };
  if (water) Object.assign(water.material, { polygonOffset: true, polygonOffsetUnits: 4 * (deepest + 2) }); // where the seas of two squares meet, the finer one shows
  if (under) hangRock(under.material, lies);
  const basePits = newPits(), baseHole = holed(ground.material, false, false, newSeat(), basePits), seaHole = water && holed(water.material, false, true), baseMap = ground.material.map, basePlain = document.createElement('canvas'); basePlain.width = baseMap.image.width; basePlain.height = baseMap.image.height; basePlain.getContext('2d').drawImage(baseMap.image, 0, 0);

  const wind = (path, a, b, wide, cx, cz, rx, rz, px, py) => winding(a, b, wide, cx, cz, rx, rz, (x, z) => path.lineTo(px([x]), py([0, z])));
  // roads, rivers and borders painted on a square of ground `S` wide about (cx, cz)
  const ink = (x, cx, cz, SX, SZ, w, only, wets = false) => { // wets: rivers are kept in the picture’s alpha, as running water
    const k = w / SX; x.lineCap = x.lineJoin = 'round';
    for (const l of lines) {
      if (!only && (!shown[l.layer] || l.layer === 'roads')) continue; /* (roads are laid on the ground: see roads3d) */ if (only && (l.layer === 'borders' || l.layer === 'trade')) continue; const wide = l.fixed ? l.wide : l.wide * (l.layer === 'rivers' ? grow ** 0.8 : grow), pad = wide * 2 + SX * 0.02;
      const path = new Path2D(), below = l.layer === 'rivers' && !only && land.trees.lakes.length > 0; let any = false, on = false; const px = (q) => (q[0] - cx + SX / 2) * k, py = (q) => (q[1] - cz + SZ / 2) * k;
      for (let i = 1; i < l.pts.length; i++) { const a = l.pts[i - 1], b = l.pts[i]; if (Math.max(a[0], b[0]) < cx - SX / 2 - pad || Math.min(a[0], b[0]) > cx + SX / 2 + pad || Math.max(a[1], b[1]) < cz - SZ / 2 - pad || Math.min(a[1], b[1]) > cz + SZ / 2 + pad) { on = false; continue; } if (!on) path.moveTo(px(a), py(a)); on = any = true; if (wets && l.layer === 'rivers' && wide * k > 5) wind(path, a, b, wide, cx, cz, SX / 2 + pad, SZ / 2 + pad, px, py); path.lineTo(px(b), py(b)); }
      if (!any) continue;
      if (below) { x.save(); x.clip(dryPart(cx, cz, SX, SZ, k), 'evenodd'); } // (a river ends where it runs into a lake, and starts again where it leaves it)
      if (only) { x.strokeStyle = '#000'; x.lineWidth = Math.max(2, wide * k * 1.5); x.stroke(path); continue; }
      if (wets && l.layer === 'rivers') for (const [much, by] of [[0.16, 1.5], [0.3, 1.22]]) { x.globalAlpha = much; x.strokeStyle = '#4a3d28'; x.lineWidth = wide * k * by; x.stroke(path); } // its damp banks
      l.colours.forEach((c, i) => { x.globalAlpha = l.layer === 'trade' ? 0.9 : l.alpha ?? 1; x.strokeStyle = c; x.lineWidth = Math.max(0.6, wide * k * (i ? 0.62 : 1)); x.stroke(path); }); x.globalAlpha = 1;
      if (wets && l.layer === 'rivers') { x.globalCompositeOperation = 'destination-out'; x.strokeStyle = `rgba(0,0,0,${1 - RUNNING / 255})`; x.lineWidth = Math.max(0.6, wide * k * (l.colours.length > 1 ? 0.62 : 1)); x.stroke(path); x.globalCompositeOperation = 'source-over'; l.met = true; }
      if (below) x.restore();
    }
  };
  const dryPart = (cx, cz, SX, SZ, k) => { const p = new Path2D(), MW = land.map.width || 800, MH = land.map.height || 600; p.rect(0, 0, SX * k, SZ * k); for (const { line } of land.trees.lakes) { for (let i = 0; i < line.length; i += 2) p[i ? 'lineTo' : 'moveTo'](((line[i] / MW - 0.5) * W - cx + SX / 2) * k, ((line[i + 1] / MH - 0.5) * D - cz + SZ / 2) * k); p.closePath(); } return p; };
  let inked = 1, inkedAs = '';
  const redraw = (l) => { const x = l.canvas.getContext('2d'); x.clearRect(0, 0, l.canvas.width, l.canvas.height); x.drawImage(l.plain, 0, 0, l.canvas.width, l.canvas.height); for (const q of lines) q.met = false; ink(x, l.cx, l.cz, l.S, l.S, l.canvas.width, false, wetness); l.runs = lines.some((q) => q.met); l.tex.needsUpdate = true; };
  const redrawAll = () => {
    inked = grow; inkedAs = JSON.stringify(shown); if (lines.length) { const c = baseMap.image, x = c.getContext('2d'); if (floating) x.clearRect(0, 0, c.width, c.height); x.drawImage(basePlain, 0, 0); if (grow < 0.98) ink(x, 0, 0, W, D, c.width); baseMap.needsUpdate = true; levels.forEach((l) => l && redraw(l)); }
    changed = true;
  };

  // Corner (i, j) of a square. One that lies in the sea beside land is drawn in to the
  // shoreline between them, so a cliff meets the water where it really does.
  const corner = (l, i, j, pos, nor, uv) => {
    const { S, cx, cz, H, U, n, N } = l, Q = N + 3, q = (j + 1) * Q + i + 1, step = S / N, y = (a) => Math.max(0, H[a]), m = j * (N + 1) + i; let a = i, b = j;
    if (wetness && U[q] <= 0 && i && j && i < N && j < N) {
      let best = 9, di = 0, dj = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const w = U[q + v * Q + u]; if (w <= 0) continue; const t = (-U[q] / (w - U[q])) * Math.hypot(u, v); if (t < best) { best = t; di = u; dj = v; } }
      if (best < 9) { let lo = 0, hi = 1; for (let k = 0; k < 6; k++) { const t = (lo + hi) / 2; const x = cx - S / 2 + (i + di * t) * step, z = cz - S / 2 + (j + dj * t) * step; if (wetUp(x, z, n + 1, fineUp(...toCell(x, z), n + 1)) > 0) hi = t; else lo = t; } a += di * lo; b += dj * lo; }
    }
    pos.setXYZ(m, -S / 2 + a * step, y(q) - l.y0, -S / 2 + b * step); uv.setXY(m, a / N, 1 - b / N); vec.set(y(q - 1) - y(q + 1), 2 * step, y(q - Q) - y(q + Q)).normalize(); nor.setXYZ(m, vec.x, vec.y, vec.z);
  };
  const vec = new THREE.Vector3();
  const survey = (l, i, j) => { const { N } = l, x = l.cx - l.S / 2 + (i * l.S) / N, z = l.cz - l.S / 2 + (j * l.S) / N, k = (j + 1) * (N + 3) + i + 1, up = fineUp(...toCell(x, z), l.n + 1); l.U[k] = wetUp(x, z, l.n + 1, up); l.H[k] = heightOf(x, z, l.n + 1, up); };
  const steepness = (gx, gy) => land.rise(gx, gy, ((cols - 1) / 1280) * 2) * 4.6 * (1280 / (W * 2)) * 0.9;
  const stony = (rock, m, x, z, n) => { const [gx, gy] = toCell(x, z), [from, much] = rockOf(land, gx, gy), tall = land.drop ? (land.drop(gx, gy, finest(n) * 0.14, finest(n)) * 4.6 * RATIO ** n * GRID) / W : 0, k = clamp((tall - 0.9) / 0.8, 0, 1); rock.setXYZ(m, steepness(gx, gy), from + (-1.2 - from) * k, much); }; // (the face of a cliff is bare rock, however low it is, once it is as tall as the ground's mesh is wide)
  // no tree grows where the ground is bare rock as it is drawn now; those somebody planted hold on to steeper ground, but not to a wall
  const tooSteep = (gx, gy, up, planted) => steepness(gx, gy) * lean.value > (planted ? 2.3 : rockOf(land, gx, gy, up)[0] + 0.3);
  function* make(n, cx, cz, R = QUICK) { // one square, quickly
    const S = W / RATIO ** n, N = gridOf(n, cx, cz), step = S / N, Q = N + 3, M = N + 1, H = new Float32Array(Q * Q), U = new Float32Array(Q * Q), l = { n, cx, cz, S, N, H, U, res: 0 };
    for (let j = 0; j < Q; j++) { for (let i = 0; i < Q; i++) survey(l, i - 1, j - 1); if (j % 3 === 2) yield; }
    const y0 = l.y0 = Math.max(0, H[(Q >> 1) * Q + (Q >> 1)]), idx = [], all = M * M + N * 4, pos = new THREE.BufferAttribute(new Float32Array(all * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(all * 3), 3), uv = new THREE.BufferAttribute(new Float32Array(all * 2), 2), rock = new THREE.BufferAttribute(new Float32Array(all * 3), 3);
    for (let j = 0; j <= N; j++) { for (let i = 0; i <= N; i++) { corner(l, i, j, pos, nor, uv); if (i && j) { const a = j * M + i; idx.push(a - M - 1, a - 1, a - M, a - M, a - 1, a); }
      stony(rock, j * M + i, cx - S / 2 + i * step, cz - S / 2 + j * step, n); } if (j % 6 === 5) yield; }
    const rim = []; for (let i = 0; i < N; i++) rim.push(i); for (let j = 0; j < N; j++) rim.push(j * M + N); for (let i = N; i > 0; i--) rim.push(N * M + i); for (let j = N; j > 0; j--) rim.push(j * M); // a skirt hides the seam with the coarser ground
    const at = M * M, drop = S * 0.05; rim.forEach((q, i) => { pos.setXYZ(at + i, pos.getX(q), pos.getY(q) - drop, pos.getZ(q)); nor.setXYZ(at + i, nor.getX(q), nor.getY(q), nor.getZ(q)); uv.setXY(at + i, uv.getX(q), uv.getY(q)); rock.setXYZ(at + i, rock.getX(q), rock.getY(q), rock.getZ(q)); const k = (i + 1) % rim.length; idx.push(q, rim[k], at + i, rim[k], at + k, at + i); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', pos); geo.setAttribute('normal', nor); geo.setAttribute('uv', uv); geo.setAttribute('rock', rock); geo.setIndex(idx);
    geo.computeBoundingSphere(); l.rim = rim; l.drop = drop; l.canvas = document.createElement('canvas'); l.canvas.width = l.canvas.height = FINE; yield* picture(l, R); if (dead) { geo.dispose(); return; }
    l.tex = new THREE.CanvasTexture(l.canvas); l.tex.colorSpace = THREE.SRGBColorSpace; l.tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: l.tex, roughness: 1, side: THREE.DoubleSide, ...(floating ? { alphaTest: 0.5 } : { polygonOffset: true, polygonOffsetUnits: 4 * (deepest + 1 - n) }) }); l.seat = newSeat(); l.pits = newPits(); l.hole = holed(mat, true, false, l.seat, l.pits, S / FINE / waters.waveMetre.value, toneAt(cx, cz)); seatOf(cx, y0 * flat, cz, l.seat); l.mesh = new THREE.Mesh(geo, mat); l.mesh.position.set(cx, y0, cz); l.mesh.receiveShadow = l.mesh.castShadow = true;
    redraw(l); drop1(levels[n]); levels[n] = l; group.add(l.mesh); fit(); settle(); wayTurn++; wallTurn++; if (caves.any) { openUp(l); caves.regrounded(); dug = true; } changed = true;
  }
  const drop1 = (l) => { if (!l) return; group.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.dispose(); l.tex.dispose(); l.pits.dispose(); l.shade?.dispose(); };
  // ── caves ── dug into the rock (see caves); `dug`: they have to be drawn again
  const DEEPEST = -1.5, caves = createCaves({ ground: heightHere, lying: lies, group, bed: (x, z) => { if (floating) return 0.0015; const [gx, gy] = toCell(x, z); return land.up(gx, gy) > 0.003 ? Math.max(DEEPEST, 0.0015 - Math.max(0, land.shore(gx, gy) - 1) * 0.12) : 0.0015; }, // (above the water beside the sea, deeper further inland)
    toTable: ([x, y, r, h, v]) => { const tall = 4.6 * exaggeration; return { x: (x / (land.map.width || 800) - 0.5) * W, y: h * tall, z: (y / (land.map.height || 600) - 0.5) * D, r: (r / (land.map.width || 800)) * W, v: v * tall, p: hash(x * 3.1, y * 5.7) * 40 }; }, toMap: (b) => { const tall = 4.6 * exaggeration, k = (land.map.width || 800) / W; return [(b.x / W + 0.5) * W * k, (b.z / D + 0.5) * (land.map.height || 600), b.r * k, b.y / tall, b.v / tall]; } });
  let dug = false, dugFor = null;
  const openUp = (l, balls = caves.breaking(caves.balls)) => { // the openings in a square of ground, or in the whole map's (null)
    if (l) l.pits.set(balls, l.cx, l.y0, l.cz, l.S, l.S, dist); else basePits.set(balls, 0, 0, 0, W, D, dist);
    const m = l ? l.mesh : ground, p = l ? l.pits : basePits; if (p.any && !m.customDepthMaterial) m.customDepthMaterial = l ? (l.shade = pitShade(p)) : (baseShade ||= pitShade(p)); else if (!p.any && m.customDepthMaterial) { m.customDepthMaterial = undefined; }
    if (l && !p.any && l.shade) { l.shade.dispose(); l.shade = null; }
  };
  let baseShade = null;
  function* hollowOut(quick) { const { x, z } = spot, d = dist, L = level(), list = caves.balls; if (dugFor?.L !== L) caves.regrounded(); const put = yield* caves.build(x, z, d, quick); if (dead) return; const open = caves.breaking(list); put(); openUp(null, open); for (const l of levels) if (l) openUp(l, open); dugFor = { x, z, d, L, quick }; changed = true; }
  const redig = () => { if (dug) return true; if (!caves.any || !dugFor) return false; if ((dugFor.quick && lifted) || dugFor.L !== level()) return true; return Math.abs(Math.log(dist / dugFor.d)) > 0.5 || Math.hypot(spot.x - dugFor.x, spot.z - dugFor.z) > Math.max(dist, dugFor.d) * 0.7; };
  // the caves changed between these table positions (live: a brush is still at work)
  const carve = (r, live) => { caves.read(land.trees.caves); lifted = !live; dug = true; for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].key === 'trees' || jobs[i].key.startsWith('fine') || (jobs[i].key === 'dig' && (i || !live))) jobs.splice(i, 1); if (!live) { if (forest) { sown = join(sown, r); } } changed = true; };

  // The lie of a square's picture, R dots across: how high each dot is, and how far from the shore as it is drawn here.
  const spotOf = (l, R, i, j) => [l.cx + ((i + 0.5) / R - 0.5) * l.S, l.cz + ((j + 0.5) / R - 0.5) * l.S];
  function* chartShore(l, R, a = { x0: 0, x1: R, y0: 0, y1: R }) {
    const old = l.lie?.R === R ? l.lie : null, up = old?.up || new Float32Array(R * R); if (!old) a = { x0: 0, x1: R, y0: 0, y1: R };
    for (let j = a.y0; j < a.y1; j++) { for (let i = a.x0; i < a.x1; i++) { const [x, z] = spotOf(l, R, i, j); up[j * R + i] = wetUp(x, z, l.n + 1, fineUp(...toCell(x, z), l.n + 1)); } if (j % 8 === 7) { yield; if (dead) return; } }
    l.lie = { R, up, field: land.beach ? yield* shoreSteps(R, R, (q) => up[q], (i, j) => land.shore(...toCell(...spotOf(l, R, i, j))) < 1.6) : null, out: wetness ? yield* shoreSteps(R, R, (q) => up[q]) : null };
  }
  // from the shore in cells, by the finest square that can tell (what lies past its edge, the coarser one knows)
  const offShore = (n, x, z) => {
    const l = levels[n], q = l?.lie; if (n < 1) return land.shore(...toCell(x, z)); if (!q?.field) return offShore(n - 1, x, z);
    return fromField(l, q, x, z, n);
  };
  const fromField = (l, q, x, z, n) => {
    const u = ((x - l.cx) / l.S + 0.5) * q.R - 0.5, v = ((z - l.cz) / l.S + 0.5) * q.R - 0.5, in1 = Math.min(u, v, q.R - 1 - u, q.R - 1 - v), cells = (l.S / q.R / W) * (cols - 1); if (in1 < 0) return offShore(n - 1, x, z);
    const d = fieldAt(q.field, u, v); if (Math.abs(d) <= in1 || in1 * cells > land.beachWide * 1.4 + 1) return d * cells; const wider = offShore(n - 1, x, z); return d < 0 ? d * cells : Math.min(d * cells, Math.max(0, wider));
  };
  function* picture(l, R) {
    yield* chartShore(l, R); if (dead) return;
    const c = document.createElement('canvas'); c.width = c.height = R; const x = c.getContext('2d'), img = x.createImageData(R, R), d = img.data, dot = dots(l, R);
    for (let j = 0; j < R; j++) { for (let i = 0; i < R; i++) dot(i, j, d, (j * R + i) * 4); if (j % (R > 200 ? 2 : 8) === 1) { yield; if (dead) return; } }
    x.putImageData(img, 0, 0); l.plain = c; l.res = R;
  }
  // the colour of each spot of a square's picture, R across
  const dots = (l, R) => {
    const { S, n } = l, near = n + 1, edge = Math.max(0.0006, 0.004 / RATIO ** n), grain = (S / FINE / W) * (cols - 1), lie = l.lie?.R === R ? l.lie : null;
    return (i, j, d, o) => {
        i = clamp(i, 0, R - 1); j = clamp(j, 0, R - 1); const [x, z] = spotOf(l, R, i, j), [gx, gy] = toCell(x, z), high = fineUp(gx, gy, near), up = wetUp(x, z, near, high), lake = up < high ? lakeAt(x, z) : null, far = lie?.out ? lie.out.d[j * R + i] : null, known = far !== null && far > 0 === up > 0; let r, g, b, wet = known ? clamp(0.5 - far * 0.8, 0, 1) : clamp(0.5 - up / edge, 0, 1); // (under a brush the shore has moved since it was measured)
        if (wet < 1) { [r, g, b] = groundColour(land, gx, gy, 0, near, Math.max(0, high), grain, land.beach ? (lie?.field ? fromField(l, lie, x, z, n) : offShore(n - 1, x, z)) : 9); if (known) { const k = 1 - 0.3 * Math.exp((-Math.max(0, far) * S) / R / waters.waveMetre.value / 3); r *= k; g *= k; b *= k; } } // (damp where the waves reach)
        const edgeOf = floating && wet > 0 && sky(gx, gy); // the rim of a floating island: ground up to the very edge, no sea in it
        if (wet > 0 && !edgeOf) { const k = lake ? lakeTone(lake, up) : Math.exp(Math.min(0, up) * 26), cloud = (soft(gx * 0.05, gy * 0.05) - 0.5) * 16 + (soft(gx * 0.17 + gy * 0.05, gy * 0.21) - 0.5) * 9 + (soft(gx * 2.1 * RATIO ** n, gy * 4 * RATIO ** n) - 0.5) * 3, own = lake ? null : hue?.(x, z, k), sr = own ? own[0] + cloud : 34 + cloud + k * 88, sg = own ? own[1] + cloud : 72 + cloud + k * 86, sb = own ? own[2] + cloud : 108 + cloud + k * 56; if (wet < 1) { r += (sr - r) * wet; g += (sg - g) * wet; b += (sb - b) * wet; } else { r = sr; g = sg; b = sb; } }
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = floating ? (edgeOf && wet > 0.5 ? 0 : 255) : wet < 1 ? 255 - 127 * wet : outOf(known ? (-far * FINE) / R : OUT);
    };
  };

  // ── roads ── strips on the ground as it is drawn, laid anew once the eye has moved far enough or the ground beneath them has changed
  const drawnUp = (x, z) => {
    if (Math.abs(x) > W / 2 || Math.abs(z) > D / 2) return 0; // (a sea lane may run on across the open sea)
    const L = level(); for (let n = Math.min(L, levels.length - 1); n >= 1; n--) { const l = levels[n]; if (l && l.mesh.visible && Math.abs(x - l.cx) < l.S * 0.496 && Math.abs(z - l.cz) < l.S * 0.496) return heightHere(x, z); }
    return Math.max(0, meshUp ? meshUp(x, z) : heightHere(x, z));
  };
  const ways = createRoads({ layer: layers.roads, drawn: drawnUp, waterAt: (x, z) => (floating ? (inLake(x, z) ? waterAt(x, z) : null) : waterAt(x, z)) }); let wayTurn = 1, wayDone = 0, wayFor = null, held = false; const wayLook = () => ({ held, real }); // held: roads are being worked on, so they stay in sight from however far off
  const wayDue = () => ways.any && (wayTurn !== wayDone || Math.abs(Math.log(grow / wayFor.grow)) > 0.05 || Math.abs(Math.log(dist / wayFor.dist)) > 0.22 || Math.abs(Math.log(flat / wayFor.flat)) > 0.08 || wayFor.held !== held || wayFor.L !== level() || Math.hypot(spot.x - wayFor.spot.x, spot.z - wayFor.spot.z) > dist * 0.5);
  function* layRoads() { const turn = wayTurn, now = { spot, dist, grow, flat, L: level(), metre: perMetre * real, ...wayLook() }; yield* ways.build(now); if (dead) return; wayFor = now; wayDone = turn; changed = true; }
  // ── great walls and fences ── laid anew in the same way; they open where a road leads through
  const walls = createWalls({ layer: layers.walls, drawn: drawnUp, waterAt: (x, z) => (floating ? (inLake(x, z) ? waterAt(x, z) : null) : waterAt(x, z)) }); let wallTurn = 1, wallDone = 0, wallFor = null, wallHeld = false, laidWalls = [], laidRoads = [];
  const wallDue = () => walls.any && (wallTurn !== wallDone || Math.abs(Math.log(dist / wallFor.dist)) > 0.22 || Math.abs(Math.log(flat / wallFor.flat)) > 0.08 || wallFor.held !== wallHeld || wallFor.L !== level() || Math.hypot(spot.x - wallFor.spot.x, spot.z - wallFor.spot.z) > Math.max(dist * 0.5, 14 * M1));
  function* layWalls() { const turn = wallTurn, now = { spot, dist, grow, flat, L: level(), metre: M1, held: wallHeld, real }; yield* walls.build(now); if (dead) return; wallFor = now; wallDone = turn; changed = true; }
  const setWalls = (list, trying = false) => { laidWalls = list; walls.set(list, laidRoads); wallTurn++; changed = true; const i = jobs.findIndex((j) => j.key === 'walls'); if (i >= 0) jobs.splice(i, 1); if (!trying) clearWays(); };
  // list: [{ points: [[x, z], …] on the table, style, width }] · trying: they are still being drawn or moved, so the trees stay where they are
  const setRoads = (list, trying = false) => {
    ways.set(list); wayTurn++; changed = true; const i = jobs.findIndex((j) => j.key === 'roads'); if (i >= 0) jobs.splice(i, 1); laidRoads = list; if (laidWalls.length) setWalls(laidWalls, true); if (!trying) clearWays();
  };
  // nothing grows on roads, squares and walls
  const clearWays = () => {
    const list = [...laidRoads, ...laidWalls]; for (let k = lines.length - 1; k >= 0; k--) if (lines[k].layer === 'roads') lines.splice(k, 1);
    for (const r of list) if (r.style === 'area') { const l = r.points, zs = l.map((p) => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), gap = Math.max((z1 - z0) / 60, 0.06 * real); for (let z = z0 + gap / 2; z < z1; z += gap) { const xs = l.flatMap((a, i) => { const b = l[(i + 1) % l.length]; return a[1] > z !== b[1] > z ? [a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0])] : []; }).sort((a, b) => a - b); for (let i = 1; i < xs.length; i += 2) lines.push({ layer: 'roads', wide: gap, fixed: true, colours: [], pts: [[xs[i - 1], z], [xs[i], z]] }); } } /* (nothing grows on a square) */ else if (r.points.length > 1) lines.push({ layer: 'roads', wide: 0.1 * (r.width || 1), colours: [], pts: roadLine(r.points, ROAD_STYLES[r.style]?.straight) }); if (forest) { forest = { ...forest, whole: null }; }
  };

  // ── when a brush changes the land ──
  const meets = (l, r) => r.x1 > l.cx - l.S / 2 && r.x0 < l.cx + l.S / 2 && r.z1 > l.cz - l.S / 2 && r.z0 < l.cz + l.S / 2;
  const join = (a, b) => (a ? { x0: Math.min(a.x0, b.x0), z0: Math.min(a.z0, b.z0), x1: Math.max(a.x1, b.x1), z1: Math.max(a.z1, b.z1) } : { ...b });
  let stale = null, due = null; // to sketch now; to draw properly once the brush is lifted
  function* reshape(l, r) {
    l.wet = undefined; const { S, cx, cz, N } = l, M = N + 1, step = S / N, pos = l.mesh.geometry.attributes.position, nor = l.mesh.geometry.attributes.normal, { uv, rock } = l.mesh.geometry.attributes;
    const i0 = clamp(Math.floor((r.x0 - cx + S / 2) / step), -1, N + 1), i1 = clamp(Math.ceil((r.x1 - cx + S / 2) / step), -1, N + 1), j0 = clamp(Math.floor((r.z0 - cz + S / 2) / step), -1, N + 1), j1 = clamp(Math.ceil((r.z1 - cz + S / 2) / step), -1, N + 1);
    for (let j = j0; j <= j1; j++) { for (let i = i0; i <= i1; i++) survey(l, i, j); yield; }
    const a0 = Math.max(0, j0 - 1), a1 = Math.min(N, j1 + 1);
    for (let j = a0; j <= a1; j++) { if (j % 2) yield; for (let i = Math.max(0, i0 - 1); i <= Math.min(N, i1 + 1); i++) {
      const m = j * M + i; corner(l, i, j, pos, nor, uv);
      stony(rock, m, cx - S / 2 + i * step, cz - S / 2 + j * step, l.n);
    } }
    l.rim.forEach((m, i) => { pos.setY(M * M + i, pos.getY(m) - l.drop); nor.setXYZ(M * M + i, nor.getX(m), nor.getY(m), nor.getZ(m)); rock.setXYZ(M * M + i, rock.getX(m), rock.getY(m), rock.getZ(m)); }); l.mesh.geometry.computeBoundingSphere();
    for (const at of [pos, nor, uv, rock]) { const n = at.itemSize; if (a1 >= a0) at.addUpdateRange(a0 * M * n, (a1 - a0 + 1) * M * n); at.addUpdateRange(M * M * n, l.rim.length * n); }
  }
  // The ground takes its new shape a little at a time, so the picture never stands still under a brush; it is shown once all of it is ready.
  function* remould(r) {
    const seen = bend && (yield* bend(r)), L = level(), done = []; if (dead) return;
    for (const l of levels.filter((q) => q && q.n <= L && meets(q, r)).reverse()) { yield* reshape(l, r); if (dead) return; if (levels[l.n] === l) done.push(l); }
    seen?.(); for (const l of done) for (const k of ['position', 'normal', 'uv', 'rock']) l.mesh.geometry.attributes[k].needsUpdate = true;
    wayTurn++; wallTurn++; if (caves.any) { caves.regrounded(); dug = true; } yield* plantAgain(r); if (dead) return; yield* buildings.settle(r); fit(); changed = true;
  }
  function* plantAgain(r) { // trees ride up and down with the ground
    if (!forest) return; const { cx, cz, set } = forest, y0 = set.position.y;
    for (const m of set.children) { const a = m.instanceMatrix.array; let any = false; for (let i = 0; i < m.count * 16; i += 16) { const x = a[i + 12] + cx, z = a[i + 14] + cz; if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue; const y = heightHere(x, z); a[i + 13] = (y > 0.0005 && !inLake(x, z)) || m.userData.wet ? y - y0 : -50; any = true; } if (any) m.instanceMatrix.needsUpdate = true; yield; }
  }
  function* freshen(job) {
    const { live } = job; let { r } = job; if (round && !live && job.shape) { r = job.r = join(r, yield* round.sky(r)); if (dead) return; }
    const L = level();
    for (const l of levels.filter((q) => q && q.n <= L && meets(q, r)).reverse()) {
      const R = l.res, k = R / l.S, px = (v, c) => (v - c + l.S / 2) * k, a = { x0: clamp(Math.floor(px(r.x0, l.cx)) - 2, 0, R), x1: clamp(Math.ceil(px(r.x1, l.cx)) + 2, 0, R), y0: clamp(Math.floor(px(r.z0, l.cz)) - 2, 0, R), y1: clamp(Math.ceil(px(r.z1, l.cz)) + 2, 0, R) };
      if (a.x1 <= a.x0 || a.y1 <= a.y0) continue; if (!live) { yield* chartShore(l, R, a); if (dead) return; } yield* repaint(l.plain.getContext('2d'), a, live ? Math.max(1, Math.ceil(Math.sqrt(((a.x1 - a.x0) * (a.y1 - a.y0)) / 6000))) : 1, dots(l, R)); if (dead) return; if (levels[l.n] === l) redraw(l); changed = true;
    }
    if (live && L) return; yield* repaintBase(basePlain, r, live); if (dead) return; if (!live && seasonal) year.chart(takes, W, D, r);
    const x = baseMap.image.getContext('2d'); if (floating) x.clearRect(0, 0, baseMap.image.width, baseMap.image.height); x.drawImage(basePlain, 0, 0); if (lines.length && grow < 0.98) ink(x, 0, 0, W, D, baseMap.image.width); baseMap.needsUpdate = true; changed = true;
  }
  const touch = (r, { shape, live, trees }) => { if (shape) seaFloor.clear();
    if (trees) { // (the ground itself stays as it is, but for ploughed fields)
      if (live) { sown = join(sown, r); return; } sown = null; for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].key === 'trees') jobs.splice(i, 1); if (forest) forest.whole = null; if (!land.trees.groves.some((g) => Number.isFinite(g?.rows))) return;
    }
    for (let i = jobs.length - 1; i >= 0; i--) { // what was begun on the land as it was; the brush comes before all else
      const j = jobs[i]; if (j.key === 'mould' || (j.key === 'brush' && j.live && live)) continue; if (j.key === 'sow') sown = join(sown, j.r); if (j.key === 'under') hangs = true; if (j.key === 'brush') { due = join(due, j.r); reshaped ||= j.shape; } jobs.splice(i, 1);
    }
    const L = level(); if (shape) { mould = join(mould, r); reshaped = true; if (round && !live) hangs = true; levels.forEach((l, n) => { if (l && n > L && meets(l, r)) { drop1(l); delete levels[n]; } }); fit(); }
    due = join(due, r); changed = true; if (live) { stale = join(stale, r); if (!shape && forest) sown = join(sown, r); } else { stale = sown = null; if (forest) forest.whole = null; }
    lifted = !live;
  };
  let mould = null, reshaped = false, hangs = false, turn = false; // where the ground is still to be shaped; whether it was, in what is due; whether the rock beneath is out of date
  // while a brush is down, the ground as it was is kept for aiming at
  const hold = (on) => levels.forEach((l) => { if (l) l.before = on ? l.H.slice() : null; });
  let lifted = true;
  // which squares show, and the gap each leaves for the next
  const fit = () => {
    const L = level(), use = levels.map((l, n) => !!l && n <= L); let next = null;
    for (let n = levels.length - 1; n >= 0; n--) { const l = levels[n]; if (!l) continue; l.mesh.visible = use[n] && Math.abs(spot.x - l.cx) < l.S * 0.5 && Math.abs(spot.z - l.cz) < l.S * 0.5; if (!l.mesh.visible) continue; cut(l.hole.value, l.cx, l.cz, l.S, l.S, next); l.mesh.castShadow = n >= L - 1 && dist > 0.5; next = l; }
    cut(baseHole.value, 0, 0, W, D, next); if (seaHole) seaHole.value.copy(baseHole.value); ground.castShadow = !floating && !next; for (const m of [...levels.map((l) => l?.mesh), ground, water, under]) if (m) m.layers.set(sunk ? 30 : 0); // (from below the surface nothing of the land is seen but the bed of the sea)
  };
  let sunk = false; const sink = (on) => { if (on !== sunk) { sunk = on; fit(); } };
  const cut = (h, cx, cz, w, d, q) => { if (!q) { h.set(2, 2, 2, 2); return; } const s = q.S * 0.496; h.set((q.cx - s - cx) / w + 0.5, 0.5 - (q.cz + s - cz) / d, (q.cx + s - cx) / w + 0.5, 0.5 - (q.cz - s - cz) / d); };

  // ── things that shrink as the eye comes nearer (once the season has given them their shape) ──
  const size = { value: 1 }, squash = { value: 1 };
  const shrink = (m, also = null) => { const first = m.onBeforeCompile; m.onBeforeCompile = (s) => { first.call(m, s); also?.(s); s.uniforms.size = size; s.uniforms.squash = squash; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float size, squash;').replace('#include <morphtarget_vertex>', 'transformed.y -= .05; transformed *= vec3(size, size / squash, size);\n#include <morphtarget_vertex>'); }; m.customProgramCacheKey = () => (m.isMeshDepthMaterial ? 'shrinkshade' : m.userData.tones ? 'shrinktones' : 'shrink'); return m; };
  const wood = shrink(year.plants(plantMaterial()), plantSkin(skin)), leafy = shrink(year.plants(plantMaterial()), (s) => { TWO_TONE(s); plantSkin(skin)(s); }), woodShade = shrink(year.plantShade(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }))), shapes = {};
  leafy.userData.tones = true;
  const instanced = (geo, n, mat = wood) => { const m = new THREE.InstancedMesh(geo, mat, n); m.customDepthMaterial = woodShade; m.frustumCulled = false; m.castShadow = true; return m; };

  // the colour the water has there, as the finest square over it shows it
  const seaHue = (x, z) => {
    const asSeen = (v, wet = 1) => toneAt(x, z).clone().lerp(new THREE.Color().setRGB(v[0] / 255, v[1] / 255, v[2] / 255, THREE.SRGBColorSpace), wet), l = levels.findLast((q) => q?.res && Math.abs(x - q.cx) < q.S / 2 && Math.abs(z - q.cz) < q.S / 2); if (l) { const dot = dots(l, l.res), u = ((x - l.cx) / l.S + 0.5) * l.res - 0.5, v = ((z - l.cz) / l.S + 0.5) * l.res - 0.5, i = Math.floor(u), j = Math.floor(v), mid = [0, 0, 0, 0]; for (const [p, q, k] of [[i, j, (1 - u + i) * (1 - v + j)], [i + 1, j, (u - i) * (1 - v + j)], [i, j + 1, (1 - u + i) * (v - j)], [i + 1, j + 1, (u - i) * (v - j)]]) { const d = [0, 0, 0, 0]; dot(p, q, d, 0); for (let n = 0; n < 4; n++) mid[n] += d[n] * k; } return asSeen(mid, clamp((255 - mid[3]) / 127, 0, 1)); }
    const [gx, gy] = toCell(x, z), k = Math.exp(Math.min(0, land.up(gx, gy)) * 26), cloud = (soft(gx * 0.05, gy * 0.05) - 0.5) * 16 + (soft(gx * 0.17 + gy * 0.05, gy * 0.21) - 0.5) * 9; if (hue) return asSeen(hue(x, z, k).map((v) => v + cloud)); return asSeen([34 + cloud + k * 92, 72 + cloud + k * 88, 108 + cloud + k * 56]);
  };
  // buildings, towns, cities and kingdoms
  const buildings = createBuildings({ layer: layers.places, metre: perMetre * real, heightHere, waterAt, unit, floating, seaHue, waters, pools, year });

  // trees stand on a grid that halves again and again; those of a coarser grid keep their place in the finer
  const counts = { trees: 0 }, wild = new Set(); let forest = null; // wild: the natural kinds met so far
  let scenery = () => []; // the ground that landforms take up (see landforms3d)
  const clearings = towns.filter((t) => !t.plan).map((t) => ({ x: t.at.x, z: t.at.z, r: t.clear }));
  // What stands between table positions `only` (or everywhere about the forest `f`): { key: 8 numbers a tree: x, y, z, size, turn, then its colours }
  const NEAREST = Math.max(1, Math.round(Math.log2(1 / real))), swell = (look, k) => (TREES[look[0]]?.low ? Math.max(1, Math.min(2.4 - 0.2 * k, 1 + 0.3 * (NEAREST - k))) : 1); // small plants, from far away
  // the shape a tree is drawn with: of a kind somebody chose (+), or one growing wild (*); those further off (~, or no sign) are plainer
  // a tree's name says what it is and how finely it is drawn: ~kind, +kind, ^kind of the brushes' (plain, fine, close), or tree, *tree, !tree of those that grow by themselves
  const nameOf = (kind, tree, fine) => (kind ? `${'~+^'[+fine]}${kind}` : `${['', '*', '!'][+fine]}${tree}`), isLook = (key) => '~+^'.includes(key[0]), isTree = (key) => key[0] === '*' || key[0] === '!', bare = (key) => (isLook(key) || isTree(key) ? key.slice(1) : key), drawnAs = (key, fine) => (isLook(key) ? nameOf(bare(key), '', fine) : nameOf('', bare(key), fine));
  const cellsOf = (r) => { const [x0, y0] = toCell(r.x0, r.z0), [x1, y1] = toCell(r.x1, r.z1); return { x0, y0, x1: Math.max(x1, x0 + 1), y1: Math.max(y1, y0 + 1) }; };
  const plainly = (key) => (isLook(key) ? `~${key.slice(1)}` : key), evens = (n) => { let t = 0; while (n && !(n & 1) && t < 6) { n >>= 1; t++; } return n ? t : 6; }, lateOf = (m, n) => Math.min(evens(m) * 2, evens(n) * 2 + 1); // how long the nth row's mth plant stays as rows are thinned
  function* gather(f, only = null) {
    const { k, cx, cz, R, whole, near, y0, span, MW, road, open } = f, kinds = {}, { trees } = land, first = !only, more = (f.more ||= (trees.cover && trees.groves.some((g) => g?.mix.some((l) => TREES[l[0]]?.low))) || land.sowsLow(only ? cellsOf(only) : undefined) ? 1 : 0), inRows = trees.cover ? [...new Set(trees.groves.filter((g) => Number.isFinite(g?.rows)).map((g) => g.rows))] : []; let total = 0, seen = 0, count = 0;
    const put = (key, look, vary, x, y, z, s, turn, light, h) => { const v = kinds[key] ||= []; v.push(x, y, z, s, turn); if (look) tintInto(v, v.length, shadesOf(look, vary), h, light); else v.push(light, light, light); count++; };
    for (let ring = 0; ring < (whole ? 1 : 3); ring++) {
      const kk = k - ring, found = [], fields = []; if (kk < 0) break; total = 0; const gap = GAP / 2 ** kk, out = whole ? 1e9 : R * 2 ** ring, inn = ring ? out / 2 : 0, wide = GAP * 0.65; // (how far a tree may stand from its place on the grid)
      const X0 = only ? Math.max(cx - out, only.x0 - wide) : cx - out, X1 = only ? Math.min(cx + out, only.x1 + wide) : cx + out, Z0 = only ? Math.max(cz - out, only.z0 - wide) : cz - out, Z1 = only ? Math.min(cz + out, only.z1 + wide) : cz + out;
      const every = gap / 2 ** more, i0 = Math.max(0, Math.floor((X0 - 0.1 + W / 2) / every)), i1 = Math.min(Math.ceil(W / every), Math.ceil((X1 - 0.1 + W / 2) / every)), j0 = Math.max(0, Math.floor((Z0 - 0.1 + D / 2) / every)), j1 = Math.min(Math.ceil(D / every), Math.ceil((Z1 - 0.1 + D / 2) / every)); // (small plants stand closer together than trees)
      // whether anything stands at x, z, a spot of the grid's step g · a, b tell it from the others · row: { rows, turn } on the grid of a planted field
      const at = (x, z, a, b, g, h1, h2, row) => {
        const far = Math.max(Math.abs(x - cx), Math.abs(z - cz));
        if (far > out || (ring && far <= inn) || Math.abs(x) > W / 2 || Math.abs(z) > D / 2 || (only && (x < only.x0 || x > only.x1 || z < only.z0 || z > only.z1))) return;
        const [gx, gy] = toCell(x, z), planted = land.wood(gx, gy), wood = planted || land.sown(gx, gy); if (row ? wood?.rows !== row.rows : Number.isFinite(wood?.rows)) return;
        const pick = wood && wood.mix[Math.floor((row ? hash(b * 3.3 + 1, g * 7.7) : hash(a * 7.7 + g, b * 3.3)) * wood.mix.length)]; if ((wood && !pick) || (g > kk && !TREES[pick?.[0]]?.low)) return; const ripe = row ? grownOf(land, wood, pick[0]) : 1; if (!ripe) return; // (one crop to a row; bare earth while nothing is sown)
        const up = land.up(gx, gy, finest(near)), low = 0.02 / (1 + near); if (up < (TREES[pick?.[0]]?.wet ? -0.03 : low) || (!planted && up > 0.66 && !land.painted(gx, gy))) return; // (what a biome grows by itself is as wild as the rest)
        if (up < 0.03 && !TREES[pick?.[0]]?.wet && ((near && fineUp(gx, gy, near) <= 0) || (!planted && land.beach && offShore(near, x, z) < land.beachWide))) return; // not in the water, and none grows wild on a beach
        const lake = land.lake(gx, gy) && inLake(x, z); if (lake && !(TREES[pick?.[0]]?.wet && land.lakeDepth(gx, gy) < lake.deep * 0.3)) return; // (reeds stand in the shallows of a lake)
        if (land.sheer(gx, gy, finest(near) / 3, finest(near)) || (caves.any && caves.open(x, z))) return;
        let look = pick || null, tree = null, thick, size = 1, vary = 0.5;
        if (wood) ({ thick, size, vary } = wood); if (row) { const y = youngOf(look, ripe); look = y.look; size *= y.size; }
        else if (!wood) { const g0 = land.ground(gx, gy); ({ tree, thick } = g0); if (!tree) return; if (tree === 'oak' && up > 0.36 && !g0.painted) tree = 'pine'; wild.add(tree); look = tree === g0.tree ? usualLook(g0, trees.wild, hash(a * 4.7 + g, b * 6.1)) : trees.wild[tree] || null; }
        const clump = soft(x * 0.7 + 40, z * 0.7) * 0.6 + soft(x / (gap * 7), z / (gap * 7)) * 0.4, want = row ? (thick * 1.45) / Math.max(1, wood.size) : wood ? (thick * (0.8 + clump * 0.6)) / Math.max(1, size) : thick >= 0.5 ? thick * (0.45 + clump * 0.8) : thick * (clump > 0.55 ? 2.4 : 0.5); if (hash(a * 3.1 + g, b * 5.3) > want) return;
        const px = Math.floor(((x - cx) / span + 0.5) * MW), pz = Math.floor(((z - cz) / span) * MW + f.MH / 2); if (px >= 0 && pz >= 0 && px < MW && pz < f.MH && road[(pz * MW + px) * 4 + 3] > 40) return;
        if (open.some((c) => Math.hypot(c.x - x, c.z - z) < c.r) || total >= 90000 || tooSteep(gx, gy, up, planted)) return;
        const one = [hash(b * 1.7 + g, a * 2.3), nameOf(look?.[0], tree, !whole && !ring && far < R * 0.5), look, vary, x - cx, heightHere(x, z) - y0, z - cz, look ? 0.265 * size * (1 + (hash(a, b * 2 + g) - 0.5) * vary) * swell(look, k) : 0.2 + hash(a, b * 2 + g) * 0.13, row && TREES[pick[0]].row ? row.turn : h1 * 40, look ? 1 + (h2 - 0.5) * 0.8 * vary : 0.78 + h2 * 0.4, hash(a * 1.9, b * 4.1 + g)]; if (row) { one.late = lateOf(row.m, row.n); fields.push(one); } else found.push(one); total++;
      };
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (++seen % 500 === 0) { yield; if (dead) return null; }
        let a = i, b = j, g = kk + more; while (g > 0 && !(a & 1) && !(b & 1)) { a >>= 1; b >>= 1; g--; }
        const step = GAP / 2 ** g, h1 = hash(a + g * 71.3, b), h2 = hash(b + 13.7, a + g * 37.1); at(-W / 2 + 0.1 + a * step + (h1 - 0.5) * step * 1.3, -D / 2 + 0.1 + b * step + (h2 - 0.5) * step * 1.3, a, b, g, h1, h2);
      }
      for (const rows of inRows) { // fields planted in rows: the same grid, turned the way they run and hardly shaken
        const t = rows * (Math.PI / 180), c = Math.cos(t), s = Math.sin(t), us = [], vs = []; for (const x of [Math.max(X0, -W / 2), Math.min(X1, W / 2)]) for (const z of [Math.max(Z0, -D / 2), Math.min(Z1, D / 2)]) { us.push(x * c + z * s); vs.push(z * c - x * s); }
        const row = { rows, turn: -t }, along = every * 0.72, apart = every * 1.3, m1 = Math.ceil(Math.max(...us) / along), n1 = Math.ceil(Math.max(...vs) / apart);
        for (let n = Math.floor(Math.min(...vs) / apart); n <= n1; n++) for (let m = Math.floor(Math.min(...us) / along); m <= m1; m++) {
          if (++seen % 500 === 0) { yield; if (dead) return null; }
          let b = n, g = kk + more; while (g > 0 && !(b & 1)) { b >>= 1; g--; } // (g: how fine a grid has this row)
          const h1 = hash(m + g * 71.3, n), h2 = hash(n + 13.7, m + g * 37.1), u = (m + (h1 - 0.5) * 0.16) * along, v = (n + (h2 - 0.5) * 0.1) * apart; row.m = m; row.n = n; at(u * c - v * s, u * s + v * c, m, b, g, h1, h2, row);
        }
      }
      // Too many to draw: woods are thinned evenly, planted rows by every other plant and then every other row, those left growing to fill the gap.
      const most = whole ? 24000 : MOST_TREES[ring] * byDetail(0.6, 1, 1.5), drawn = (whole ? 4e6 : MOST_DRAWN[ring]) * byDetail(0.5, 1, 1.6), faces = (l) => l.reduce((n, q) => n + facesOf(q[1]), 0);
      if (first) {
        const plain = fields.map((q) => facesOf(plainly(q[1]))), left = (t) => fields.reduce((n, q, i) => (q.late >= t ? [n[0] + 1, n[1] + plain[i]] : n), [0, 0]); let t = 0, now = left(0); while (t < 12 && (now[0] > most * 1.2 || now[1] > drawn * 0.75)) now = left(++t);
        const fine = ring ? 0 : faces(fields.filter((q) => q.late >= t)); f.late[ring] = t; f.fine[ring] = !ring && fine < drawn * 0.75; f.keep[ring] = Math.min(Math.max(most * 0.3, most - now[0]) / found.length, (drawn - (f.fine[ring] ? fine : now[1])) / faces(found));
      }
      const fuller = Math.min(1.7, 1.18 ** f.late[ring]); for (const q of fields) if (q.late >= f.late[ring]) { const [, key, ...r] = q; r[5] *= fuller; put(f.fine[ring] ? key : plainly(key), ...r); }
      // The trees by the eye are drawn finest, and those behind them finely, for as far as there is room for it.
      if (first && !ring && !whole) {
        const near = found.filter((q) => q[0] < f.keep[0]).map((q) => [Math.max(Math.abs(q[4]), Math.abs(q[6])), q[1]]).sort((a, b) => a[0] - b[0]), more = near.map(([, key]) => [2, 1].map((l) => facesOf(drawnAs(key, l)) - facesOf(drawnAs(key, 0)))), spare = drawn - faces(near.map((q) => [0, drawnAs(q[1], 0)]));
        let used = 0, i = 0; if (!isPlain() && dist < TREE * grow * byDetail(0, 24, 42)) for (; i < near.length && used + more[i][0] < Math.min(spare, MOST_CLOSE * byDetail(0, 1, 2.5)); i++) used += more[i][0]; f.close = i ? (i < near.length ? near[i][0] : R * 2) : 0;
        for (; i < near.length && near[i][0] < R * 0.5 && used + more[i][1] < spare; i++) used += more[i][1]; f.mid = Math.max(f.close, Math.min(R * 0.5, i < near.length ? near[i][0] : R * 2));
      }
      const reach = (q) => Math.max(Math.abs(q[4]), Math.abs(q[6]));
      for (const one of found) if (one[0] < f.keep[ring]) { const [, key, ...q] = one; put(ring || whole ? key : drawnAs(key, reach(one) < f.close ? 2 : reach(one) < f.mid ? 1 : 0), ...q); }
    }
    for (const t of trees.single) { // those placed one by one
      if (land.turned(t.x, t.y)) continue;
      const x = (t.x / trees.w - 0.5) * W, z = (t.y / trees.h - 0.5) * D; if ((!whole && Math.max(Math.abs(x - cx), Math.abs(z - cz)) > R * 4) || (only && (x < only.x0 || x > only.x1 || z < only.z0 || z > only.z1))) continue;
      if (caves.any && caves.open(x, z)) continue; const y = heightHere(x, z), h = hash(t.turn * 40, t.size * 9); if ((y > 0.0005 && !inLake(x, z)) || TREES[t.look[0]]?.wet) put(nameOf(t.look[0], '', whole || Math.max(Math.abs(x - cx), Math.abs(z - cz)) > R * 0.6 ? 0 : Math.max(Math.abs(x - cx), Math.abs(z - cz)) < f.close * 0.7 ? 2 : 1), t.look, t.vary, x - cx, y - y0, z - cz, 0.265 * t.size * swell(t.look, k), t.turn, 1 + (h - 0.5) * 0.4 * t.vary, h);
    }
    return { kinds, count };
  }
  const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), YY = new THREE.Vector3(0, 1, 0), PP = new THREE.Vector3(), SS = new THREE.Vector3();
  // (while the seasons show, each has its bare branches too)
  let seasonal = false; const howFine = (key) => ('^!'.includes(key[0]) ? true : '+*'.includes(key[0]) ? 'mid' : false), plainShape = (key) => (isLook(key) ? treeShape(key.slice(1), key[0] === '~', key[0] === '^').clone() : PLANTS[bare(key)](howFine(key))), shapeOf = (key) => shapes[(seasonal ? 'year ' : '') + key] ||= seasonal ? yearly(plainShape(key), bare(key), howFine(key)) : plainShape(key);
  const facesOf = (key) => { const g = shapeOf(key); return (g.index || g.attributes.position).count / 3; };
  const stand = (mesh, i, v, o) => { M4.compose(PP.set(v[o], v[o + 1], v[o + 2]), Q4.setFromAxisAngle(YY, v[o + 4]), SS.setScalar(v[o + 3])).toArray(mesh.instanceMatrix.array, i * 16); const c = mesh.instanceColor.array; for (let q = 0; q < 3; q++) c[i * 3 + q] = v[o + 5 + q]; };
  const bed = (key, n) => { const mesh = instanced(shapeOf(key), n, isLook(key) ? leafy : wood); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); mesh.receiveShadow = true; mesh.count = 0; mesh.userData = { key, wet: isLook(key) && !!TREES[key.slice(1)].wet, free: [] }; return mesh; };
  function* plant(k, cx, cz, R, whole) {
    const near = level(), y0 = whole ? 0 : heightHere(cx, cz), MW = whole ? 1400 : 700, span = whole ? W : R * 8, mask = document.createElement('canvas'); mask.width = MW; mask.height = whole ? Math.round((MW * D) / W) : MW; const mx = mask.getContext('2d', { willReadFrequently: true }); ink(mx, cx, cz, span, whole ? D : span, MW, true); const road = mx.getImageData(0, 0, MW, mask.height).data;
    const built = [...buildings.all.values()].filter((b) => !b.ghost).map((b) => ({ x: b.x, z: b.z, r: buildings.room(b, Math.max(grow, real)) }));
    const open = clearings.filter((c) => whole || Math.abs(c.x - cx) < R * 4 + c.r && Math.abs(c.z - cz) < R * 4 + c.r).map((c) => ({ ...c, r: c.r * Math.max(grow, real) })).concat(built, scenery(Math.max(grow, real)));
    const f = { k, cx, cz, R, whole, near, y0, span, MW, MH: mask.height, road, open, keep: [1, 1, 1], late: [0, 0, 0], fine: [true, false, false], close: 0, mid: 0 }, got = yield* gather(f); if (!got) return;
    const set = new THREE.Group(); set.position.set(cx, y0, cz);
    for (const [key, v] of Object.entries(got.kinds)) { const n = v.length / 8, mesh = bed(key, n); for (let i = 0; i < n; i++) stand(mesh, i, v, i * 8); mesh.count = n; set.add(mesh); }
    if (forest) { layers.trees.remove(forest.set); forest.set.children.forEach((x) => x.dispose()); } forest = { ...f, set }; layers.trees.add(set); counts.trees = got.count; changed = true;
  }
  // While a brush is at work only the trees under it are laid out again.
  let sown = null;
  function* sow(r) {
    const f = forest, got = yield* gather(f, r); if (!got || forest !== f) return;
    for (const m of f.set.children) { const a = m.instanceMatrix.array; let any = false; for (let i = 0; i < m.count; i++) { const o = i * 16, x = a[o + 12] + f.cx, z = a[o + 14] + f.cz; if (a[o] === 0 && a[o + 5] === 0 || x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue; a.fill(0, o, o + 12); m.userData.free.push(i); any = true; } if (any) m.instanceMatrix.needsUpdate = true; }
    for (const [key, v] of Object.entries(got.kinds)) {
      const n = v.length / 8; let m = f.set.children.find((q) => q.userData.key === key);
      if (!m || m.userData.free.length + m.instanceMatrix.count - m.count < n) { const big = bed(key, Math.max(256, (m?.count || 0) * 2, (m?.count || 0) + n)); if (m) { big.instanceMatrix.array.set(m.instanceMatrix.array.subarray(0, m.count * 16)); big.instanceColor.array.set(m.instanceColor.array.subarray(0, m.count * 3)); big.count = m.count; big.userData.free = m.userData.free; f.set.remove(m); m.dispose(); } f.set.add(big); m = big; }
      for (let i = 0; i < n; i++) stand(m, m.userData.free.length ? m.userData.free.pop() : m.count++, v, i * 8); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
    if (f.set.children.reduce((n, m) => n + (m.count - m.userData.free.length) * facesOf(m.userData.key), 0) > 5.5e6) f.whole = null; // too many by now: all are laid out again, thinner
    changed = true;
  }
  // the tree about to be placed, under the pointer: { x, z, look, size, vary, turn } or null
  let ghost = null;
  const show1 = (t) => {
    if (ghost && ghost.userData.key !== `^${t?.look[0]}`) { layers.trees.remove(ghost); ghost.dispose(); ghost = null; } if (!t) return; const key = `^${t.look[0]}`; if (!ghost) { ghost = bed(key, 1); ghost.count = 1; layers.trees.add(ghost); }
    const h = hash(t.turn * 40, t.size * 9), v = [0, 0, 0, 0.265 * t.size * swell(t.look, forest?.k || 0), t.turn]; tintInto(v, 5, shadesOf(t.look, t.vary), h, 1 + (h - 0.5) * 0.4 * t.vary); stand(ghost, 0, v, 0); ghost.position.set(t.x, heightHere(t.x, t.z), t.z); ghost.instanceMatrix.needsUpdate = ghost.instanceColor.needsUpdate = true;
  };

  for (const t of towns) if (t.plan) buildings.add(t.id, t.plan, t.at.x, t.at.z, t.look, { inside: t.inside });
  const settle = () => buildings.fit(grow, flat, true); // the ground is drawn anew: everything stands on it again

  // ── keeping up with the eye ──
  const queue = (job) => { const i = jobs.findIndex((j) => j.key === job.key); if (i >= 0) jobs.splice(i, 1); jobs.push(job); };
  const plan = () => { // what is missing around the spot being looked at, most needed first
    if (mould && !(turn && stale)) { const r = mould; mould = null; turn = true; return { key: 'mould', gen: remould(r) }; } turn = false; // (shape and colour take turns)
    if (lifted ? due : stale) { const job = { key: 'brush', r: lifted ? due : stale, live: !lifted, shape: reshaped }; stale = null; if (lifted) { due = null; reshaped = false; } job.gen = freshen(job); return job; }
    if (sown && forest && forest.whole !== null) { const r = sown; sown = null; return { key: 'sow', r, gen: sow(r) }; }
    const L = level(), snap = (v, S) => Math.round(v / (S / 24)) * (S / 24);
    for (let n = 1; n <= L; n++) { const S = W / RATIO ** n, l = levels[n]; if (!l || Math.max(Math.abs(l.cx - spot.x), Math.abs(l.cz - spot.z)) > S / 6) return { key: `quick${n}`, gen: make(n, snap(spot.x, S), snap(spot.z, S)) }; }
    if (wayDue()) return { key: 'roads', gen: layRoads() };
    if (wallDue()) return { key: 'walls', gen: layWalls() };
    if (redig()) { dug = false; return { key: 'dig', gen: hollowOut(!lifted) }; }
    const whole = grow > 0.72, R = dist * 1.2, k = whole ? 0 : clamp(Math.floor(Math.log2((GAP * 85) / R)), 1, NEAREST); // tighter as the eye comes nearer, but never closer than real trees grow
    if (!lifted && forest) return null; // (woods can wait until the brush is lifted)
    if (!forest || forest.whole !== whole || (!whole && (forest.k !== k || Math.max(Math.abs(forest.cx - spot.x), Math.abs(forest.cz - spot.z)) > forest.R * 0.4 || R > forest.R * 1.35 || R < forest.R * 0.55))) return { key: 'trees', gen: whole ? plant(0, 0, 0, 0, true) : plant(k, spot.x, spot.z, R, false) };
    if (!lifted) return null; if (hangs) { hangs = false; return { key: 'under', gen: round.rock() }; }
    for (let n = L; n > 1 && n > L - 2; n--) { const { N, cx, cz, res } = levels[n]; if (N < gridOf(n, cx, cz)) return { key: `fine${n}`, gen: make(n, cx, cz, res) }; } // (something finer was shaped here since)
    for (let n = L; n >= 1; n--) { const l = levels[n]; if (l.res < FINE) return { key: `fine${n}`, gen: (function* sharpen() { yield* picture(l, FINE); if (!dead && levels[n] === l) { redraw(l); changed = true; } })() }; }
    return null;
  };
  const work = (ms) => { const end = performance.now() + ms; for (;;) { if (!jobs.length) { const p = plan(); if (!p) return false; queue(p); } const j = jobs[0]; for (;;) { if (j.gen.next().done) { jobs.shift(); break; } if (performance.now() > end) return true; } if (performance.now() > end) return true; } };
  const shift = () => { size.value = grow; squash.value = flat; lean.value = flat * exaggeration; lies.value = flat; for (const l of levels) if (l) seatOf(l.cx, l.y0 * flat, l.cz, l.seat); group.scale.y = flat; caves.place(); buildings.fit(grow, flat); for (const k of ['trade', 'rivers', 'borders']) layers[k].visible = shown[k] !== false && grow >= 0.98; layers.roads.visible = shown.roads !== false; walls.see(shown.walls !== false); ways.see(roadSeen(dist, wayLook())); };

  caves.read(land.trees.caves); dug = caves.any; laidWalls = wallsAtFirst; setRoads(roadsAtFirst); shift(); work(open ? 6 : 4000); fit();
  // ── the season ── look: see createYear, or null for none · → whether anything looks different
  const takes = (x, z) => { const [gx, gy] = toCell(x, z), [green, cold] = landTakes(land.ground(gx, gy).id), warm = land.warmth?.(gx, gy) ?? 0.5; return [green, cold > 0.3 && cold < 0.95 ? clamp(cold + (0.5 - warm) * 0.4, 0.31, 1) : cold]; };
  const setYear = (look) => { const on = (look?.on || 0) > 0; if (on && !seasonal) { year.chart(takes, W, D); seasonal = true; if (forest) forest.whole = null; } const any = year.set(look); if (any) changed = true; return any; }; // (once shown, the branches stay)
  // the trees as they stand within r of a spot: [{ x, z, r: how far their branches reach }], or null while they are still being planted
  const treesNear = (x, z, r) => {
    if (!layers.trees.visible) return []; if (!forest || forest.whole !== false || forest.k !== NEAREST || Math.max(Math.abs(forest.cx - x), Math.abs(forest.cz - z)) > forest.R) return null; const out = [], m = new THREE.Matrix4();
    for (const mesh of forest.set.children) { if (!mesh.isInstancedMesh) continue; const g = mesh.geometry; g.boundingBox || g.computeBoundingBox(); const wide = Math.max(g.boundingBox.max.x, g.boundingBox.max.z, -g.boundingBox.min.x, -g.boundingBox.min.z); for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); const e = m.elements, tx = e[12] + forest.cx, tz = e[14] + forest.cz; if (Math.hypot(tx - x, tz - z) < r) out.push({ x: tx, z: tz, r: wide * Math.hypot(e[0], e[1], e[2]) }); } }
    return out;
  };
  let still = 0, dressed = 0; // since when the eye has been at rest, and when a place was last drawn finer
  const seaFloor = createSeaFloor({ layer: layers.places, near: { metre: M1, get flat() { return flat; }, waterIn, get depth() { return level(); } }, basins: buildings.sea, buildings: () => buildings.all.values(), salt: land.map.id, onChange: () => { changed = true; } });
  return {
    treesNear, waters, land, toCell, span: Math.max(W, D), seaFloor, get depth() { return level(); }, pools, setRoads, setWalls, walls, holdWalls(on) { if (wallHeld === !!on) return; wallHeld = !!on; changed = true; }, holdRoads(on) { if (held === !!on) return; held = !!on; shift(); changed = true; }, roadWide: () => roadWide(grow, dist, wayLook()), bridge: (x, z) => ways.deck(x, z),
    // what one stands on there above the ground itself: steps, the floor of a yard, a road or a square; or null
    standAt: (x, z) => { const a = buildings.standAt(x, z), b = ways.top(x, z); return a === null ? b : Math.max(a, b ?? -9); },
    // is there water to be seen moving around the spot being looked at?
    get wavy() { const l = levels[Math.min(level(), levels.length - 1)]; if (!l) return !!water; return l.runs || (wetness ? (l.wet ??= l.U.some((v) => v <= 0)) : true); },
    year, setYear, counts, wild, closest, metre: perMetre * real, real, from: FROM, setScenery(f) { scenery = f || (() => []); }, ghost: show1, heightHere, waterAt, inLake, waterIn, sink, get sunk() { return sunk; }, heightBefore, hold, buildings, touch, caves, carve, clearAgain() { forest = forest && { ...forest, whole: null }; }, flatAt, get flat() { return flat; }, get grow() { return grow; }, get busy() { return jobs.length > 0; }, meshes: () => [...levels.filter((l) => l?.mesh.visible).map((l) => l.mesh).reverse(), ground],
    show(s) { shown = { ...shown, ...s }; layers.trees.visible = s.trees !== false; layers.places.visible = s.places !== false; if (JSON.stringify(shown) !== inkedAs) redrawAll(); shift(); },
    // the eye has moved; true while there is something new to draw
    look(x, z, d) {
      const was = dist, from = spot; dist = d; spot = { x: clamp(x, -W / 2, W / 2), z: clamp(z, -D / 2, D / 2) }; grow = growAt(d); flat = flatAt(d);
      if (Math.abs(was - d) > was * 1e-4) { shift(); if (Math.abs(Math.log(grow / inked)) > 0.13) redrawAll(); } fit();
      const now = performance.now(); if (Math.abs(was - d) > d * 0.002 || Math.hypot(spot.x - from.x, spot.z - from.z) > d * 0.004) still = now; if (lifted && (now - still > 260 || now - dressed > 2500) && now - dressed > 60 && buildings.nearer(spot.x, spot.z, d)) { changed = true; dressed = performance.now(); }
      if (buildings.steps(spot.x, spot.z, d)) changed = true; const more = work(mould || jobs[0]?.key === 'mould' ? 11 : 8), c = changed; changed = false; return more || c;
    },
    dispose() { dead = true; jobs.length = 0; seaFloor.dispose(); ways.dispose(); walls.dispose(); buildings.dispose(); levels.forEach(drop1); caves.dispose(); basePits.dispose(); baseShade?.dispose(); tile.dispose(); year.dispose(); ghost?.dispose(); wood.dispose(); leafy.dispose(); woodShade.dispose(); Object.values(shapes).forEach((g) => g.dispose()); },
  };
}
