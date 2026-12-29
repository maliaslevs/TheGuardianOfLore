import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { detail, limb, making } from './plantKit';
import { TOLD } from './parts';

// What the season does to the look of the land: snow, turning leaves, bare trees, blossom,
// parched grass, ash. It is worked out by the graphics card from a few numbers, so a year can
// pass without anything being built again. Every scene has a year of its own (createYear).
// A scene whose year was never set looks as it always did.

// How each kind of ground takes the seasons: [how green things there follow them, how readily snow lies]
const LANDS = {
  beach: [0.5, 0.55], lowland: [1, 0.7], grassland: [1, 0.7], plains: [1, 0.7], savanna: [1, 0.1], desert: [0.12, 0], forest: [1, 0.75], denseForest: [1, 0.75], taiga: [0.7, 0.92], tundra: [0.6, 1], wetland: [0.7, 0.65], mountain: [0.6, 0.95], highMountain: [0.5, 1], snow: [0.4, 1], peak: [0.3, 1],
  jungle: [0.12, 0], bamboo: [0.45, 0.45], autumn: [1, 0.75], swamp: [0.6, 0.5], mangrove: [0.12, 0], prairie: [1, 0.72], farmland: [1, 0.7], steppe: [1, 0.75], scrubland: [0.8, 0.4], badlands: [0.3, 0.15], saltFlat: [0, 0.1], heath: [0.8, 0.8], glacier: [0, 1], alpine: [0.9, 1], volcanic: [0.3, 0.4], lava: [0, 0], ashWaste: [0, 0.4], fungal: [0.1, 0.5], blossom: [1, 0.7], blight: [0.3, 0.6], dunes: [0, 0],
};
export const landTakes = (id) => LANDS[id] || [0.7, 0.7];
// How much of the ground the snow covers, 0 to 1, as the graphics card works it out (see yearLies) · cold: how readily it lies there
const rise = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const snowCover = (look, cold) => rise(0, 0.35, (look?.on ? look.snow || 0 : 0) - (1 - cold) * 0.9) * rise(0.1, 0.4, cold);

// What a corner of a plant is, for the seasons.
export const WHAT = { WOOD: 0, EVER: 1, SHED: 2, BLOOM: 3, FRUIT: 4, LOW: 5, FLOWER: 6, CROP: 7, TWIG: 8, STILL: 9 };
const list = (s) => s.split(' '), KIND = new Map([
  ...list('oak autumn willow maple birch poplar beech ginkgo jmaple larch baobab grapevine hops ribbonwood duskwood marblewood').map((k) => [k, WHAT.SHED]), ...list('blossom magnolia wisteria jacaranda').map((k) => [k, WHAT.BLOOM]), ...list('appletree cherrytree').map((k) => [k, WHAT.FRUIT]),
  ...list('bush grass fern reeds hedge ivymound').map((k) => [k, WHAT.LOW]), ...list('flowers lavender sunflower tulips bluebells foxgloves poppies heather hydrangea wildflowers lilies').map((k) => [k, WHAT.FLOWER]),
  ...list('wheat barley maize rice cotton cabbages pumpkins tomatoes carrots strawberries beans potatoes clover tea sugarcane flax sprouts mandrakes moonwheat').map((k) => [k, WHAT.CROP]), ...list('dead mushroom toadstools crystal cactus pricklypear agave haystack sheaves scarecrow coralsprig bellwisp').map((k) => [k, WHAT.STILL]),
]);
const partsOf = (kind) => { const k = KIND.get(kind) ?? WHAT.EVER; return [k === WHAT.FLOWER ? WHAT.LOW : k >= WHAT.LOW ? k : WHAT.WOOD, k]; }; // [its stem, its leaves]
export const growsAs = (kind) => KIND.get(kind) ?? WHAT.EVER;
export const sheds = (kind) => { const k = KIND.get(kind); return k >= WHAT.SHED && k <= WHAT.FRUIT; };

// The bare branches a tree shows once its leaves are gone, within the room its crown takes up.
function twigs(box, fine) {
  const { r, y0, y1, stub } = box, high = y1 - y0, mid = (y0 + y1) / 2, wide = (y) => r * Math.sqrt(Math.max(0.06, 1 - ((y - mid) / (high * 0.52)) ** 2)), foot = y0 + high * 0.02, k = Math.min(1, high * 1.4), out = [limb([stub.x, stub.y, stub.z], [r * 0.05, y1 - high * 0.06, 0], stub.r, 0.003, { sides: fine ? 7 : 5 })], n = fine ? 10 : 6;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + 0.5, t = (i + 0.3) / n, y = foot + high * t * 0.72, up = Math.min(y1 - high * 0.03, y + high * (0.2 + 0.12 * ((i * 7) % 3))), l = wide(up) * (0.78 + 0.1 * (i % 3)), c = Math.cos(a), s = Math.sin(a), tip = [c * l, up, s * l], thick = (0.011 - 0.006 * t) * k + 0.002;
    out.push(limb([0, y, 0], tip, thick, thick * 0.3, { sides: 4 })); if (!fine) continue;
    for (let j = 0; j < 4; j++) { const q = 0.35 + j * 0.17, b = a + (j % 2 ? -0.75 : 0.75), p = [c * l * q, y + (up - y) * q, s * l * q], m = l * (0.42 - j * 0.05); out.push(limb(p, [p[0] + Math.cos(b) * m, Math.min(y1, p[1] + m * 0.55), p[2] + Math.sin(b) * m], thick * 0.5, thick * 0.16, { sides: 3 })); }
  }
  return out;
}
// Tells every corner of a plant what it is, in `yearly`: [what, …], and gives it its bare branches. The last two numbers: for a branch, how far it reaches
// from its foot (it lies folded away within the trunk until it is called for); for all else, where the plant stands (0, 0 here; see `shape` in planBuilding).
//   geo: a shape of `plants` or `trees`, which is used up
export function yearly(geo, kind, fine = false) {
  const { part } = geo.attributes, { leaf } = geo.userData, n = geo.attributes.position.count, isLeaf = (i) => (part ? part.getX(i) > 0.5 : leaf ? leaf[i] : 0), [stem, crown] = partsOf(kind), put = (g, f) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length / 3; i++) f(a, i); g.setAttribute('yearly', new THREE.BufferAttribute(a, 3)); return g; };
  put(geo, (a, i) => { a[i * 3] = isLeaf(i) ? crown : stem; }); if (crown < WHAT.SHED || crown > WHAT.FRUIT) return geo;
  const p = geo.attributes.position, c = geo.attributes.color, hue = [0, 0, 0], far = [], wood = []; let y0 = 9, y1 = 0, m = 0; for (let i = 0; i < n; i++) if (isLeaf(i)) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); far.push(Math.hypot(p.getX(i), p.getZ(i))); } else { hue[0] += c.getX(i); hue[1] += c.getY(i); hue[2] += c.getZ(i); m++; wood.push([p.getX(i), p.getY(i), p.getZ(i)]); }
  if (far.length < 12) return geo; far.sort((a, b) => a - b); const r = far[Math.floor(far.length * 0.9)], own = part ? null : hue.map((v) => v / Math.max(1, m));
  // where the trunk leaves off, and how thick it is there: the bare branches go on from it
  const tall = Math.max(0.04, ...wood.map((q) => q[1])), end = wood.filter((q) => q[1] > tall - 0.03), mid = (k) => end.reduce((v, q) => v + q[k], 0) / Math.max(1, end.length), stub = { x: mid(0), y: tall - 0.02, z: mid(2), r: Math.min(0.05, Math.max(0.012, ...end.map((q) => Math.hypot(q[0] - mid(0), q[2] - mid(2))))) };
  const bare = making(fine, () => { const lush = detail.lush; detail.lush = false; try { return twigs({ r, y0: Math.max(0.05, y0), y1, stub }, fine); } finally { detail.lush = lush; } }).map((g) => {
    const q = g.attributes.position, reach = []; for (let i = 0; i < q.count; i++) { reach.push([q.getX(i), q.getZ(i)]); q.setX(i, 0); q.setZ(i, 0); } put(g, (a, i) => { a[i * 3] = WHAT.TWIG; [a[i * 3 + 1], a[i * 3 + 2]] = reach[i]; });
    if (own) { const k = g.attributes.color; for (let i = 0; i < k.count; i++) k.setXYZ(i, k.getX(i) * own[0], k.getY(i) * own[1], k.getZ(i) * own[2]); g.deleteAttribute('part'); } return g;
  });
  for (const k of Object.keys(geo.attributes)) if (!bare[0].attributes[k]) geo.deleteAttribute(k); const all = mergeGeometries([geo, ...bare]); [geo, ...bare].forEach((g) => g.dispose()); return all;
}

// ── for the graphics card ──
// yearA: snow, turning, bare, blossom · yearB: fresh, parched, ash, whether there is a season at all · yearNight: 0 by day, 1 at night
const PARS = `uniform sampler2D yearLand; uniform vec2 yearBy; uniform vec4 yearA, yearB; uniform float yearNight;
float yearLies(float cold) { return smoothstep(0., .35, yearA.x - (1. - cold) * .9) * smoothstep(.1, .4, cold); }
vec2 yearHere(vec2 at) { return texture2D(yearLand, at * yearBy + .5).rg; }`;
const PLANT_PARS = `${PARS}\nattribute vec3 yearly;`;
// where it stands, and its own number between 0 and 1
const PLANT_AT = `#ifdef USE_INSTANCING
vec2 yrAt = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xz; vec3 yrX = instanceMatrix[0].xyz; float yrH = fract(abs(yrX.x / max(1e-12, length(yrX))) * 91.7);
#else
vec2 yrAt = (modelMatrix * vec4(yearly.y, 0., yearly.z, 1.)).xz; float yrH = fract(sin(dot(yearly.x > 7.5 && yearly.x < 8.5 ? position.xz : yearly.yz, vec2(12.9898, 78.233))) * 43758.5453);
#endif
float yrK = floor(yearly.x + .5); vec2 yrLand = yearHere(yrAt); float yrG = smoothstep(.2, .6, yrLand.r), yrS = yearLies(yrLand.g), yrOff = smoothstep(yrH * .82, yrH * .82 + .18, yearA.z * yrG);`;
const PLANT_SHAPE = `if (yearB.w > .001) {
  if (yrK > 1.5 && yrK < 4.5) transformed.xz = mix(transformed.xz, yrRoot, yrOff);
  else if (yrK > 7.5 && yrK < 8.5) transformed.xz += yearly.yz * smoothstep(.12, .6, yrOff);
  else if (yrK > 5.5 && yrK < 6.5) { float gone = max(yearA.z * yrG, yrS); transformed = mix(transformed, vec3(yrRoot.x, transformed.y * .3, yrRoot.y), gone); }
  #ifdef USE_INSTANCING
  if (yrK > 4.5 && yrK < 7.5) transformed.y *= 1. - .35 * yrS;
  #endif
}`;
const PLANT_COLOUR = `if (yearB.w > .001) {
  vec3 c = vColor.rgb; float sh = clamp(.55 + dot(c, vec3(.3, .6, .1)) * 4., .5, 1.5), h2 = fract(yrH * 7.31), top = smoothstep(0., .75, normal.y), dry = yearB.y * yrG;
  if (yrK > 1.5 && yrK < 4.5) {
    if (yrK > 2.5 && yrK < 3.5) c = mix(c, vec3(.075, .165, .035) * sh, (1. - yearA.w) * yearB.w * yrG * .92); // in flower in spring alone
    else if (yrK > 3.5) c = mix(c, vec3(.82, .6, .66) * min(sh, 1.15), yearA.w * yrG * .8);
    c = mix(c, c * vec3(1.2, 1.3, .7), yearB.x * yrG * .6 * (yrK > 2.5 ? 1. - yearA.w : 1.)); c = mix(c, vec3(.24, .19, .07) * sh, dry * .4);
    vec3 gold = h2 < .3 ? vec3(.62, .34, .04) : h2 < .6 ? vec3(.58, .19, .03) : h2 < .82 ? vec3(.42, .075, .028) : vec3(.3, .2, .045); c = mix(c, gold * sh, smoothstep(yrH * .5, yrH * .5 + .5, yearA.y * yrG) * .93);
  } else if (yrK > 4.5 && yrK < 5.5) c = mix(c * mix(vec3(1.), vec3(.95, 1.2, .75), yearB.x * yrG * .5), vec3(.4, .3, .13) * sh, max(dry, max(yearA.z * .75, yearA.y * .45) * yrG) * .85);
#ifndef YEAR_SOLID
  c = mix(c, vec3(.19, .18, .175), yearB.z * (.35 + .5 * top));
  c = mix(c, vec3(.82, .86, .93), yrS * max(yrK > 4.5 && yrK < 7.5 ? .4 : 0., top * (yrK < .5 || yrK > 7.5 && yrK < 8.5 ? .6 : .92)));
#endif
  vColor.rgb = c;
}`;
const ROOT = { set: 'vec2 yrRoot = vec2(0.);', baked: 'vec2 yrRoot = yearly.yz;' };
const vertexOf = (s, how, coloured) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PLANT_PARS}`); s.vertexShader = coloured ? s.vertexShader.replace('#include <morphcolor_vertex>', `#include <morphcolor_vertex>\n${PLANT_AT}\n${ROOT[how]}\n${PLANT_COLOUR}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${PLANT_SHAPE}`) : s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${PLANT_AT}\n${ROOT[how]}\n${PLANT_SHAPE}`); };

// The colour of the ground. flatness: how level it lies, 1 to 0 · rocky: bare rock · n: uneven, 0 to 1
export const GROUND_PARS = `${PARS}
float yearCover = 0.;
vec3 yearGround(vec3 c, float flatness, float rocky, vec2 land, float n) {
  float lum = dot(c, vec3(.3, .6, .1)), grass = smoothstep(.12, .45, (c.g - c.b) / max(.004, c.g)) * smoothstep(.78, 1.02, c.g / max(.004, c.r)) * (1. - rocky) * land.r;
  c = mix(c, c * vec3(.88, 1.2, .62), yearB.x * grass * .7); c = mix(c, vec3(.47, .35, .16) * (.25 + lum * 4.5), clamp(yearB.y * (.75 + n * .5), 0., 1.) * grass * .88); c = mix(c, vec3(.3, .17, .05) * (.35 + lum * 4.5), yearA.y * grass * .5 * smoothstep(.3, .75, n));
  c = mix(c, vec3(.16, .152, .148) * (.7 + n * .6), yearB.z * (.3 + .62 * flatness) * .92);
  yearCover = smoothstep(n * .55, n * .55 + .45, yearLies(land.g)) * smoothstep(.4, .72, flatness + (n - .5) * .16); return mix(c, mix(vec3(.6, .68, .8), vec3(.84, .86, .9), smoothstep(.1, .8, n)) * (.9 + .1 * smoothstep(.75, .98, flatness)), yearCover * (.9 + n * .08)); // bluish in the hollows
}`;

const NOISE = `float yrDice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float yrSoft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(yrDice(i), yrDice(i + vec2(1., 0.)), f.x), mix(yrDice(i + vec2(0., 1.)), yrDice(i + vec2(1., 1.)), f.x), f.y); }`;

const PANE = new THREE.Color('#4c5560').toArray().map((v) => v.toFixed(5)).join(', '); // (the window panes of `settlement`)
const chain = (m, key, then) => { const first = m.onBeforeCompile, was = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { first?.call(m, s, r); then(s); }; m.onBeforeCompile.yearly = true; m.customProgramCacheKey = () => `${was ? was.call(m) : ''}|${key}`; return m; };

export function createYear() {
  const blank = new THREE.DataTexture(new Uint8Array([255, 180, 0, 255]), 1, 1); blank.needsUpdate = true;
  const u = { yearLand: { value: blank }, yearBy: { value: new THREE.Vector2(0, 0) }, yearA: { value: new THREE.Vector4() }, yearB: { value: new THREE.Vector4() }, yearNight: { value: 0 } }, wear = (s) => Object.assign(s.uniforms, u); let chart = null;
  const shade = (how) => chain(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), `yearshade${how}`, (s) => { wear(s); vertexOf(s, how, false); }); let bakedShade = null;
  const year = {
    u, wear, get on() { return u.yearB.value.w > 0; },
    // look: { snow, turn, bare, bloom, fresh, parch, ash, on } or null · → whether that changes what is seen
    set(look) { const l = look || {}, A = [l.snow, l.turn, l.bare, l.bloom].map((v) => v || 0), B = [l.fresh, l.parch, l.ash, l.on].map((v) => v || 0), a = u.yearA.value.toArray(), b = u.yearB.value.toArray(); if (A.every((v, i) => Math.abs(v - a[i]) < 1e-4) && B.every((v, i) => Math.abs(v - b[i]) < 1e-4)) return false; u.yearA.value.fromArray(A); u.yearB.value.fromArray(B); return true; },
    night(k) { if (Math.abs(u.yearNight.value - k) < 0.004) return false; u.yearNight.value = k; return true; },
    // one climate for everything: how green things follow the seasons, how readily snow lies
    everywhere(green, cold) { chart?.tex.dispose(); chart = null; blank.image.data.set([Math.round(green * 255), Math.round(cold * 255), 0, 255]); blank.needsUpdate = true; u.yearLand.value = blank; u.yearBy.value.set(0, 0); },
    // How the ground of a whole map takes them. takes(x, z) → [green, cold], for table positions in a sheet W × D · only: { x0, z0, x1, z1 } that changed
    chart(takes, W, D, only = null) {
      const w = 224, h = Math.max(2, Math.round((w * D) / W)); if (!chart || chart.h !== h) { const d = new Uint8Array(w * h * 4).fill(255), tex = new THREE.DataTexture(d, w, h); tex.magFilter = tex.minFilter = THREE.LinearFilter; chart?.tex.dispose(); chart = { d, tex, h, raw: new Float32Array(w * h * 2) }; only = null; }
      const { d, raw } = chart, cx = (x) => Math.max(0, Math.min(w - 1, Math.floor((x / W + 0.5) * w))), cz = (z) => Math.max(0, Math.min(h - 1, Math.floor((z / D + 0.5) * h))), x0 = only ? cx(only.x0) : 0, x1 = only ? cx(only.x1) : w - 1, z0 = only ? cz(only.z0) : 0, z1 = only ? cz(only.z1) : h - 1;
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const [a, b] = takes(((i + 0.5) / w - 0.5) * W, ((j + 0.5) / h - 0.5) * D); raw[(j * w + i) * 2] = a; raw[(j * w + i) * 2 + 1] = b; }
      for (let j = Math.max(0, z0 - 1); j <= Math.min(h - 1, z1 + 1); j++) for (let i = Math.max(0, x0 - 1); i <= Math.min(w - 1, x1 + 1); i++) { let a = 0, b = 0, n = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const o = Math.max(0, Math.min(h - 1, j + q)) * w + Math.max(0, Math.min(w - 1, i + p)); a += raw[o * 2]; b += raw[o * 2 + 1]; n++; } const o = (j * w + i) * 4; d[o] = Math.round((a / n) * 255); d[o + 1] = Math.round((b / n) * 255); } // (one runs into the next)
      chart.tex.needsUpdate = true; u.yearLand.value = chart.tex; u.yearBy.value.set(1 / W, 1 / D);
    },
    // plants drawn by the thousand, whose shapes have been through `yearly`
    plants: (m) => chain(m, 'yearplant', (s) => { wear(s); vertexOf(s, 'set', true); }), plantShade: (m) => chain(m, 'yearshade', (s) => { wear(s); vertexOf(s, 'set', false); }),
    // the walls, roof and trim of a building: snow on whatever faces up · its garden is part of it · the panes of a town's houses are lit at night
    solid: (m) => chain(m, 'yearsolid', (s) => {
      wear(s); TOLD(s); vertexOf(s, 'baked', true);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#define YEAR_SOLID\n#include <common>\nvarying float vLies; varying vec3 vSpotY;').replace('#include <project_vertex>', '#include <project_vertex>\nvLies = yearB.w > .001 ? yearLies(yearHere((modelMatrix * vec4(position, 1.)).xz).g) : 0.; vSpotY = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLies; varying vec3 vSpotY; uniform vec4 yearA, yearB; uniform float yearNight;')
        .replace('#include <color_fragment>', `#include <color_fragment>
float yrUp = dot(normalize(vNormal), normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)) * (gl_FrontFacing ? 1. : -1.);
if (yearB.w > .001) { float up = smoothstep(.22, .55, yrUp); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .18, .175), yearB.z * (.25 + .6 * up)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .84, .9), vLies * up * .96); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (yearNight > .01 && (vToldPane > .5 || distance(vColor.rgb, vec3(${PANE})) < .006) && fract(sin(dot(floor(vSpotY.xz * .25), vec2(12.9898, 78.233))) * 43758.5453) > .25) totalEmissiveRadiance += (vToldPane > .5 ? vColor.rgb * 1.5 : vec3(1., .56, .2)) * 1.15 * yearNight;`);
    }),
    // the ground of the view from a window, or of a yard and what stands about it · bare: nothing green grows there · fine: seen from close by · goes: it goes by, as from a train
    ground: (m, { bare = false, fine = false, goes = false } = {}) => chain(m, `yearground${bare ? 0 : 1}${fine ? 1 : 0}${goes ? 1 : 0}`, (s) => {
      wear(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vYrAt; varying float vYrUp;').replace('#include <project_vertex>', `#include <project_vertex>\nvYrAt = ${goes ? 'position' : '(modelMatrix * vec4(position, 1.))'}.xz; vYrUp = normalize(mat3(modelMatrix) * normal).y;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vYrAt; varying float vYrUp;\n${GROUND_PARS}\n${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nif (yearB.w > .001) diffuseColor.rgb = yearGround(diffuseColor.rgb, clamp(vYrUp, 0., 1.), ${bare ? '1.' : '0.'}, yearHere(vYrAt), ${fine ? 'yrSoft(vYrAt * .7) * .55 + yrSoft(vYrAt * 2.9) * .45' : 'yrSoft(vYrAt * .11) * .65 + yrSoft(vYrAt * .43) * .35'});`);
      // snow lies over the cracks, pits and dust of what is under it, too: those are put on later, with the grain (see grain/plug.js)
      if (fine) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `vec3 yrSnow = diffuseColor.rgb; float yrRough = roughnessFactor;\n#include <normal_fragment_maps>
if (yearCover > .001) { diffuseColor.rgb = mix(diffuseColor.rgb, yrSnow, yearCover); roughnessFactor = mix(roughnessFactor, yrRough, yearCover); normal = normalize(mix(normal, nonPerturbedNormal, yearCover * .88));
#ifdef USE_GRAIN
  grainLean *= 1. - yearCover * .88;
#endif
}`);
    }),
    // blades of grass and loose stalks: the snow covers them · own: whoever made them shortens them (see snowCover), and here they only take the colour
    blades: (m, bare = false, own = false) => chain(m, `yearblades${bare ? 0 : 1}${own ? 1 : 0}`, (s) => {
      wear(s); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}\nvarying vec2 vYrAt;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvYrAt = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xz;${own ? '' : ' if (yearB.w > .001) transformed *= 1. - yearLies(yearHere(vYrAt).g);'}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vYrAt;\n${GROUND_PARS}\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\nif (yearB.w > .001) diffuseColor.rgb = yearGround(diffuseColor.rgb, 0., ${bare ? '1.' : '0.'}, yearHere(vYrAt), yrSoft(vYrAt * .7) * .55 + yrSoft(vYrAt * 2.9) * .45);`);
    }),
    // the leaves of something planted in a yard, all one piece: they turn, and the last of them are brown (how they fall: see leafFall), or its wood · what: see WHAT
    leaves: (m, what) => chain(m, `yearleaves${what}`, (s) => {
      const falls = what >= WHAT.SHED && what <= WHAT.FRUIT, blooms = what === WHAT.BLOOM || what === WHAT.FRUIT, low = what >= WHAT.LOW && what <= WHAT.CROP;
      wear(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vYrAt; varying float vYrUp;').replace('#include <project_vertex>', '#include <project_vertex>\nvYrAt = (modelMatrix * vec4(position, 1.)).xz; vYrUp = normalize(mat3(modelMatrix) * normal).y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vYrAt; varying float vYrUp;\n${PARS}\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
if (yearB.w > .001) { vec3 c = diffuseColor.rgb; vec2 land = yearHere(vYrAt); float g = smoothstep(.2, .6, land.r), sh = clamp(.55 + dot(c, vec3(.3, .6, .1)) * 4., .5, 1.5), h = yrSoft(vYrAt * .5), n = yrSoft(vYrAt * 3.), top = smoothstep(0., .75, vYrUp);
  ${what === WHAT.BLOOM ? 'c = mix(c, vec3(.075, .165, .035) * sh, (1. - yearA.w) * g * .92);' : ''} ${what === WHAT.FRUIT ? 'c = mix(c, vec3(.82, .6, .66) * min(sh, 1.15), yearA.w * g * .8);' : ''} ${falls || low ? `c = mix(c, c * vec3(1.2, 1.3, .7), yearB.x * g * .6${blooms ? ' * (1. - yearA.w)' : ''}); c = mix(c, vec3(.24, .19, .07) * sh, yearB.y * g * .5);` : ''}
  ${falls ? 'vec3 gold = mix(mix(vec3(.62, .34, .04), vec3(.58, .19, .03), smoothstep(.3, .5, h)), vec3(.42, .075, .028), smoothstep(.55, .75, h)); c = mix(c, gold * sh, smoothstep(n * .5, n * .5 + .5, yearA.y * g) * .93); c = mix(c, vec3(.2, .12, .055) * sh, yearA.z * g * .92);' : low ? 'c = mix(c, vec3(.4, .3, .13) * sh, max(yearA.z * .75, yearA.y * .45) * g * .85);' : ''}
  c = mix(c, vec3(.19, .18, .175), yearB.z * (.35 + .5 * top)); diffuseColor.rgb = mix(c, vec3(.82, .86, .93), yearLies(land.g) * top * smoothstep(.1, .5, n + top * .4) * ${what === WHAT.WOOD ? '.75' : '.92'}); }`);
    }),
    // glass that is lit from within shines out at night · dark: and by day not at all
    glass: (m, dark = false) => chain(m, `yearglass${dark ? 1 : 0}`, (s) => { wear(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float yearNight;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= ${dark ? '.03 + yearNight * 2.9' : '1. + yearNight * 1.9'};`); }),
    get solidShade() { return (bakedShade ||= shade('baked')); },
    dispose() { chart?.tex.dispose(); blank.dispose(); bakedShade?.dispose(); },
  };
  return year;
}
export const PLAIN_YEAR = createYear(); // for views that know no seasons
