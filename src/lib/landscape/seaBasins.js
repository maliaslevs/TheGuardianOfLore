import * as THREE from 'three';
import { newSeat, seatOf } from './rockFace';
import { WAVE_PARS } from './waterLook';

// Where a town lies under the sea, the water above it is clear: a hollow in the sea bed with
// the town at its bottom, its own light, fish and bubbles, seen through the surface from above
// and all round you once you walk down into it.
// The sea of the map stays as it is. The hollow is drawn first, then a sheet over it that can't
// be seen but hides the sea behind it, then a clear sheet of water in the colours of the sea.
const TAU = Math.PI * 2, SPOKES = 72, RINGS = 26, FLAT = 0.6, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k);
export const DEEP_BLUE = '#14637f'; // what the water fades to, seen from within it
// what is drawn before the sea, in this order; see-through things among it are mixed in by hand, for they must come before the sheet
export const ORDER = { bed: -9, lanes: -8, solid: -7, clear: -6, sheet: -5 };
export const mixed = { transparent: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const lit = { transparent: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor };

// ripples of sunlight, as they fall through waves
const RIPPLES = `float ripples(vec2 p, float t) { vec2 i = p; float c = 1.; for (int n = 0; n < 4; n++) { float q = t * (1. - 3.5 / float(n + 1)); i = p + vec2(cos(q - i.x) + sin(q + i.y), sin(q - i.y) + cos(q + i.x)); c += 1. / length(vec2(p.x / (sin(i.x + q) / .005), p.y / (cos(i.y + q) / .005))); } c = 1.17 - pow(c / 4., 1.4); return pow(abs(c), 8.); }`;

export function createSea({ layer, sea = 0, heightHere, hue = null, pools = null, waters = null }) { // hue(x, z): the colour of the sea of the map there
  const afar = { value: new THREE.Color(DEEP_BLUE) }, time = { value: 0 }, under = { value: 0 }, all = new Map(), group = new THREE.Group(); let flat = 1, calm = false; group.name = 'sea'; layer.add(group);

  // everything down there: blue with depth, ripples of light on what faces up. base: how far a piece's own zero lies above the sea, in its metres
  const soak = (mat, base = { value: 0 }, glow = 0, off = { value: new THREE.Vector2() }) => { // glow: it gives light of its own
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { seaTime: time, seaUnder: under, seaBase: base, seaGlow: { value: glow }, seaOff: off });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea; varying float vUp;').replace('#include <project_vertex>', '#include <project_vertex>\nvSea = transformed; vUp = normalize(mat3(modelMatrix) * objectNormal).y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSea; varying float vUp; uniform vec2 seaOff; uniform float seaTime, seaUnder, seaBase, seaGlow;\n${RIPPLES}`)
        .replace('#include <opaque_fragment>', `float seaDeep = max(0., -(vSea.y + seaBase)), seaLight = ripples(mod(vSea.xz * .34 + seaOff + vec2(seaTime * .06, 0.), 6.28318) - 250., seaTime * .55 + 23.) * smoothstep(-.1, .7, vUp * (gl_FrontFacing ? 1. : -1.));
outgoingLight = outgoingLight * vec3(1., 1.13, 1.12) + diffuseColor.rgb * seaLight * vec3(.62, .82, .72) * exp(-seaDeep * .012) * (1. + seaUnder * .5);
outgoingLight = max(vec3(0.), mix(vec3(dot(outgoingLight, vec3(.3, .6, .1))), outgoingLight, 1.28));
outgoingLight = mix(outgoingLight, vec3(.01, .17, .26), (1. - exp(-seaDeep * .0068)) * (1. - seaUnder * .6)); outgoingLight += diffuseColor.rgb * seaGlow * (.85 + .15 * sin(seaTime * 1.3 + vSea.x * .4));
#include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'soaked'; mat.userData.seaBase = base; mat.needsUpdate = true; return mat;
  };

  // ── how deep it is ──
  const rimAt = (q, a) => { const f = ((((a / TAU) % 1) + 1) % 1) * SPOKES, i = Math.floor(f) % SPOKES, k = f - Math.floor(f); return q.rim[i] + (q.rim[(i + 1) % SPOKES] - q.rim[i]) * k; };
  const within = (q, x, z) => { const dx = (x - q.x) / q.s, dz = (z - q.z) / q.s, r = Math.hypot(dx, dz); return r > q.reach * 2.2 ? 9 : r / Math.max(1, rimAt(q, Math.atan2(dz, dx))); }; // 0 in its middle, 1 at its edge
  const dune = (x, z) => Math.sin(x * 0.043 + Math.sin(z * 0.031) * 1.7) * 0.9 + Math.sin(z * 0.071 + Math.sin(x * 0.052) * 1.3) * 0.6 + Math.sin(x * 0.19 + z * 0.13) * 0.16;
  const deepIn = (q, k, x, z) => { if (k >= 1) return 0; const e = 1 - ease(clamp((k - FLAT) / (1 - FLAT), 0, 1)); let much = clamp((k - 0.1) * 3, 0.3, 1); for (const [a, b, r] of q.pads) much = Math.min(much, clamp((Math.hypot((x - q.x) / q.s - a, (z - q.z) / q.s - b) - r) / 14, 0, 1)); return Math.max(0, e * (q.depth - 1.8) + (dune((x - q.lead.x) / q.s, (z - q.lead.z) / q.s) * much + 1.8) * Math.min(1, e * 1.4)); }; // pads: level ground where buildings stand
  const deepAll = (x, z, near = all.values()) => { let deep = 0; for (const q of near) { const k = within(q, x, z); if (k < 1) deep = Math.max(deep, deepIn(q, k, x, z)); } return deep; }; // two hollows that meet are one
  // the bed under a spot on the table → { q: whose hollow, deep: metres, s: table units in a metre } or null
  const bed = (x, z) => { let best = null; for (const q of all.values()) { const k = within(q, x, z); if (k < 1 && (!best || k < best.k)) best = { q, k, s: q.s }; } if (best) best.deep = deepAll(x, z); return best; };

  // ── what it is made of ──
  const sheet = (rings, more = {}) => { // spokes and rings: rings are parts of the way to the edge
    const n = rings.length, g = new THREE.BufferGeometry(), ix = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < SPOKES; i++) { const a = j * (SPOKES + 1) + i, b = a + SPOKES + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * (SPOKES + 1) * 3), 3)); for (const [k, size] of Object.entries(more)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * (SPOKES + 1) * size), size)); g.setIndex(ix); g.userData.rings = rings; return g;
  };
  const cut = (mat, soaked = false) => { const was = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { was?.call(mat, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mine; varying float vMine;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMine = mine;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMine;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vMine > .03) discard;'); }; mat.customProgramCacheKey = () => `cut${soaked ? 's' : ''}${mat.type}`; return mat; }; // where two hollows meet, each shows its own half
  const even = Array.from({ length: RINGS + 1 }, (_, i) => (i / RINGS) ** 0.85), sand = [new THREE.Color('#d9cda0'), new THREE.Color('#a9a982'), new THREE.Color('#5d7f7c'), new THREE.Color('#2d5f6d')];
  const grained = (mat) => { const was = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { was.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', // the marks of the water in the sand, grains and bits of shell
    `{ vec2 p = vSea.xz; float near = 1. - smoothstep(12., 60., length(vViewPosition) / max(1e-9, length(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])) * seaScale)); if (near > 0.) { float w = sin(p.x * .7 + sin(p.y * .33) * 1.9 + sin(p.y * 1.7 + p.x * .4) * .5) , row = sin(p.y * 5.2 + w * 1.6 + sin(p.x * 1.9) * .7); vec2 c = floor(p * 26.); float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453), g = fract(sin(dot(floor(p * 7.), vec2(39.34, 11.13))) * 24634.63); vec2 f = fract(p * 7.) - .5; float bit = step(.965, g) * smoothstep(.2, .1, length(f * vec2(1., 1.5))); diffuseColor.rgb *= 1. + near * (row * .055 + (h - .5) * .07); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .86, .8), bit * near * .8); } }\n#include <roughnessmap_fragment>`).replace('uniform float seaTime,', 'uniform float seaScale, seaTime,'); s.uniforms.seaScale = mat.userData.scale; }; return mat; };
  const bedMat = (off) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); m.userData.scale = { value: 1 }; return cut(grained(soak(m, undefined, 0, off)), true); };
  const hide = cut(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -60 }));
  const topMat = (q) => { const { off } = q;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -140 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { seaTime: time, seaOff: off }); if (waters) Object.assign(s.uniforms, waters, { waveDot: { value: 1e6 }, waveWide: q.seat.wide, waveFine: q.seat.fine, seaUnit: q.unit }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mine, far; varying float vMine, vFar; varying vec3 vSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMine = mine; vFar = far; vSea = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vMine, vFar; varying vec3 vSea; uniform float seaTime; uniform vec2 seaOff;\n${RIPPLES}\n${waters ? `uniform float seaUnit;\n${WAVE_PARS}` : ''}`)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vMine > 0.) discard;')
        .replace('#include <color_fragment>', `#include <color_fragment>\n${waters ? 'diffuseColor.rgb = waterHue(diffuseColor.rgb, vSea.xz * seaUnit, length(vViewPosition), 1e4, 0.);' : ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${waters ? 'normal = normalize(normal - (viewMatrix * vec4(waveLean, 0.)).xyz);' : ''}`)
        .replace('#include <opaque_fragment>', `float facing = abs(dot(normalize(vViewPosition), normal)), edge = smoothstep(.66, .97, vFar), wave = ripples(mod(vSea.xz * .17 + seaOff * .5 + seaTime * .03, 6.28318) - 250., seaTime * .4 + 23.);
diffuseColor.a = mix(mix(.84, .1, smoothstep(.05, .5, facing)), 1., edge) * (1. - smoothstep(1., 1.05, vFar));
outgoingLight = outgoingLight * (1. + edge * .04) + (1. - edge) * (vec3(.02, .1, .11) + wave * vec3(.14, .22, .22));
${waters ? `#if NUM_DIR_LIGHTS > 0\nvec3 bare = outgoingLight; outgoingLight = waterShine(outgoingLight, normal, normalize(vViewPosition), directionalLights[0].direction, directionalLights[0].color); diffuseColor.a = max(diffuseColor.a, min(1., length(outgoingLight - bare) * 1.6) * (1. - smoothstep(1., 1.05, vFar)));\n#endif` : ''}
#include <opaque_fragment>`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= vec3(.2, .34, .5);');
    }; m.customProgramCacheKey = () => 'seatop'; return m;
  };
  // the surface as it looks from below: light through a round window above you, dark mirror beyond it
  const roofMat = () => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { seaTime: time, afar, eye: { value: new THREE.Vector3() } },
    vertexShader: 'attribute float mine; varying float vMine; varying vec3 vSea; void main() { vMine = mine; vSea = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float vMine; varying vec3 vSea; uniform float seaTime; uniform vec3 eye, afar;\n${RIPPLES}\nvoid main() { if (vMine > .03) discard; vec3 way = vSea - eye; float up = normalize(way).y, far = length(way); vec2 p = vSea.xz; float w = ripples(mod(p * .2 + seaTime * .05, 6.28318) - 250., seaTime * .6 + 23.), wide = ripples(mod(p * .07, 6.28318) - 250., seaTime * .35 + 3.); up += (w - .3) * .05;
float open = smoothstep(.56, .8, up); vec3 c = mix(vec3(.03, .23, .32), vec3(.42, .82, .86), open) + (w * .55 + wide * .3) * mix(vec3(.1, .3, .32), vec3(.5, .6, .55), open); c = mix(afar, c, 1. - smoothstep(3., 150., far)); c = mix(afar, c, exp(-far * .008)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}`,
  });

  // bubbles that rise, specks that drift
  const drops = (list, size, kind) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((p) => p.slice(0, 3)), 3)); g.setAttribute('way', new THREE.Float32BufferAttribute(list.flatMap((p) => p.slice(3, 6)), 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ ...lit, uniforms: { seaTime: time, size: { value: size }, tall: { value: 1 } }, // way: how fast, when it began, how high it goes
      vertexShader: `attribute vec3 way; uniform float seaTime, size, tall; varying float vOn; void main() { float t = fract(seaTime * way.x + way.y); vec3 p = position; ${kind === 'bubble' ? 'p.y += t * way.z; p.x += sin(t * 19. + way.y * 40.) * .22; p.z += cos(t * 15. + way.y * 60.) * .22; vOn = smoothstep(0., .04, t) * smoothstep(1., .94, t);' : 'float a = t * 6.28318; p += vec3(sin(a), sin(a * 2. + way.y * 9.) * .35, cos(a)) * way.z; vOn = .5 + .5 * sin(a * 3. + way.y * 50.);'} vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; float far = length(v.xyz) / length(modelMatrix[0].xyz); gl_PointSize = clamp(size * ${kind === 'bubble' ? '(.6 + way.y)' : '1.'} * tall / far, 1., 40.); vOn *= smoothstep(120., 20., far); }`,
      fragmentShader: kind === 'bubble' ? 'varying float vOn; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); if (r > 1.) discard; float ring = smoothstep(.6, .95, r) * .5 + smoothstep(.35, 0., length(q - vec2(-.35, -.35))) * .9 + .06; gl_FragColor = vec4(vec3(.75, .95, 1.), ring * vOn); }' : 'varying float vOn; void main() { float r = length(gl_PointCoord * 2. - 1.); gl_FragColor = vec4(vec3(.7, .95, .9), smoothstep(1., 0., r) * .3 * vOn); }' })); m.frustumCulled = false; m.renderOrder = ORDER.clear; return m;
  };
  // small fish, swimming round in schools
  const fishy = (q, r) => {
    const body = [], tri = (a, b, c) => body.push(...a, ...b, ...c), nose = [0.5, 0, 0], tail = [-0.32, 0, 0], top = [0.06, 0.2, 0], low = [0.06, -0.18, 0]; for (const s of [-1, 1]) { const side = [0.08, 0, s * 0.09]; tri(nose, top, side); tri(nose, side, low); tri(tail, side, top); tri(tail, low, side); } tri([-0.28, 0, 0], [-0.55, 0.19, 0], [-0.46, 0, 0]); tri([-0.28, 0, 0], [-0.46, 0, 0], [-0.55, -0.19, 0]);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(body, 3)); g.computeVertexNormals(); const path = [], look = [], hues = ['#f2a23c', '#58c7d8', '#e8637a', '#f4e27a', '#b7d3e6', '#8f7be0'].map((c) => new THREE.Color(c)); let n = 0;
    for (let k = 0; k < clamp(Math.round(q.wide / 14), 3, 9); k++) { const R = q.wide * (0.12 + r() * 0.75), y = -q.depth * (0.25 + r() * 0.55), v = (0.5 + r()) * (r() < 0.5 ? -1 : 1), a = r() * TAU, hue = hues[Math.floor(r() * hues.length)], much = 7 + Math.floor(r() * 12), size = 0.35 + r() * 0.75; for (let i = 0; i < much; i++) { path.push(R + (r() - 0.5) * 5, y + (r() - 0.5) * 3, v / R, a + (r() - 0.5) * (7 / R)); look.push(hue.r, hue.g, hue.b, size * (0.7 + r() * 0.5)); n++; } }
    g.setAttribute('path', new THREE.InstancedBufferAttribute(new Float32Array(path), 4)); g.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(look), 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { seaTime: time, seaUnder: under, afar }, vertexShader: `attribute vec4 path, look; uniform float seaTime; varying vec3 vHue; varying float vFar, vDeep; void main() { float a = path.w + seaTime * path.z * 1.6, s = sign(path.z), wag = sin(seaTime * 9. + path.w * 40.) * .22 * (.3 - position.x); vec3 p = position * look.w; p.z += wag * look.w; float r = path.x + sin(a * 3. + path.y) * 1.6; vec2 way = vec2(-sin(a), cos(a)) * s, out1 = vec2(cos(a), sin(a)); vec3 at = vec3(out1.x * r, path.y + sin(seaTime * .7 + path.w * 9.) * .5, out1.y * r) + vec3(way.x, 0., way.y) * p.x + vec3(0., p.y, 0.) + vec3(out1.x, 0., out1.y) * p.z; vHue = look.rgb * (.55 + .45 * smoothstep(-.15, .2, position.y)); vec4 v = modelViewMatrix * vec4(at, 1.); vFar = length(v.xyz) / length(modelMatrix[0].xyz); vDeep = -at.y; gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'varying vec3 vHue; varying float vFar, vDeep; uniform float seaUnder; uniform vec3 afar; void main() { vec3 c = mix(vec3(.012, .15, .24), vHue * vec3(.7, .95, 1.), exp(-vDeep * .013)); c = mix(afar, c, mix(1., 1. - smoothstep(3., 150., vFar), seaUnder)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = ORDER.solid; return m;
  };

  // ── laying it out ──
  const rim = (q) => { // it ends before the land does
    const wide = q.flatR / FLAT, r = new Float32Array(SPOKES); for (let i = 0; i < SPOKES; i++) { const a = (i / SPOKES) * TAU, c = Math.cos(a) * q.s, n = Math.sin(a) * q.s; let far = wide; for (let k = 1; k <= 30; k++) { const d = (wide * 1.06 * k) / 30; if (heightHere(q.x + c * d, q.z + n * d) > sea + 0.000002) { far = Math.min(wide, (wide * 1.06 * (k - 1)) / 30 - 4); break; } } r[i] = Math.max(q.flatR * 0.12, far); }
    let s = r; for (let k = 0; k < 3; k++) { const n = new Float32Array(SPOKES); for (let i = 0; i < SPOKES; i++) { const a = s[(i + SPOKES - 1) % SPOKES], b = s[i], c = s[(i + 1) % SPOKES]; n[i] = k === 0 ? Math.min(a, b, c) : Math.min(b, a * 0.25 + b * 0.5 + c * 0.25); } s = n; } q.rim = s; q.reach = Math.max(...s); q.low = Math.min(...s);
  };
  const lay = (q) => {
    for (const m of q.parts) m.position.set(q.x, sea, q.z); seatOf(q.x, 0, q.z, q.seat); q.off.value.set((((q.x - q.lead.x) / q.s) * 0.34) % TAU, (((q.z - q.lead.z) / q.s) * 0.34) % TAU); const others = [...all.values()].filter((o) => o !== q && Math.hypot(o.x - q.x, o.z - q.z) < o.reach * o.s + q.reach * q.s * 1.06), c = new THREE.Color();
    for (const m of [q.bed, q.hide, q.top, q.roof]) {
      const g = m.geometry, { rings } = g.userData, p = g.attributes.position, mine = g.attributes.mine, { far, color } = g.attributes; let n = 0; const edge = m === q.top && hue ? Array.from({ length: SPOKES }, (_, i) => { const a = (i / SPOKES) * TAU, r = q.rim[i] * 1.02 * q.s; return hue(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r); }) : null;
      for (const t of rings) for (let i = 0; i <= SPOKES; i++, n++) {
        const a = (i / SPOKES) * TAU, r = q.rim[i % SPOKES] * t, x = Math.cos(a) * r, z = Math.sin(a) * r, X = q.x + x * q.s, Z = q.z + z * q.s; let k = -9, u = t; for (const o of others) { const w = within(o, X, Z); k = Math.max(k, t - w); u = Math.min(u, w); } mine.setX(n, others.length ? k : -1); far?.setX(n, u);
        const deep = m === q.bed ? Math.max(deepIn(q, t, X, Z), others.length ? deepAll(X, Z, others) : 0) : 0; p.setXYZ(n, x, m === q.bed ? -deep : m === q.top ? 0.12 : m === q.hide ? 0.05 : -0.05, z);
        if (m === q.top) { const h = edge ? edge[i % SPOKES] : sand[3]; color.setXYZ(n, h.r, h.g, h.b); } else if (color) { const e = clamp((u - FLAT) / (1 - FLAT), 0, 1), gx = (X - q.lead.x) / q.s, gz = (Z - q.lead.z) / q.s, patch = 0.5 + 0.5 * Math.sin(gx * 0.11 + Math.sin(gz * 0.083) * 2.2) * Math.sin(gz * 0.097 + 1.3); c.copy(sand[0]).lerp(sand[1], patch * 0.55).lerp(sand[2], ease(clamp(e * 1.5, 0, 1)) * 0.85).lerp(sand[3], ease(clamp(e * 1.6 - 0.6, 0, 1))); color.setXYZ(n, c.r, c.g, c.b); }
      }
      for (const k of ['position', 'mine', 'far', 'color']) if (g.attributes[k]) g.attributes[k].needsUpdate = true; if (m === q.bed || m === q.top) g.computeVertexNormals(); g.computeBoundingSphere();
    }
    size(q);
  };
  const size = (q) => { q.bed.material.userData.scale.value = q.s; q.unit.value = q.s; for (const m of q.parts) m.scale.set(q.s, q.s / flat, q.s); };
  const show = () => { for (const q of all.values()) { const down = under.value > 0.5; q.hide.visible = q.top.visible = !down; q.roof.visible = down; } };
  const make = (q) => {
    const r = seeded(q.seed); q.wide = q.flatR; const over = [0, 0.2, 0.4, 0.55, 0.7, 0.8, 0.88, 0.94, 0.98, 1, 1.02, 1.05];
    q.bed = new THREE.Mesh(sheet(even, { mine: 1, color: 3 }), bedMat(q.off)); q.hide = new THREE.Mesh(sheet([0, 0.35, 0.7, 0.9, 1], { mine: 1 }), hide); q.top = new THREE.Mesh(sheet(over, { mine: 1, far: 1, color: 3 }), topMat(q)); q.roof = new THREE.Mesh(sheet([0, 0.35, 0.7, 0.9, 1], { mine: 1 }), roofMat());
    q.bed.renderOrder = ORDER.bed; q.hide.renderOrder = ORDER.sheet; q.top.renderOrder = 1; q.roof.renderOrder = ORDER.bed; q.bed.userData.building = q.hide.userData.building = q.id;
    const vents = [...(q.vents || [])]; for (let i = 0; i < 4; i++) { const a = r() * TAU, d = q.flatR * (0.3 + r() * 0.75); vents.push([Math.cos(a) * d, Math.sin(a) * d, 0.5]); }
    const rise = vents.flatMap(([x, z, k = 1]) => Array.from({ length: Math.round(26 * k) }, () => [x + (r() - 0.5) * 0.9, -q.depth + 0.3, z + (r() - 0.5) * 0.9, (1.6 + r() * 1.2) / q.depth, r(), q.depth - 0.6])), specks = Array.from({ length: clamp(Math.round(q.flatR * 2.2), 120, 420) }, () => { const a = r() * TAU, d = Math.sqrt(r()) * q.flatR; return [Math.cos(a) * d, -1 - r() * (q.depth - 2), Math.sin(a) * d, 0.02 + r() * 0.03, r(), 1 + r() * 3]; });
    q.rise = drops(rise, 0.16, 'bubble'); q.specks = drops(specks, 0.07, 'speck'); q.fish = fishy(q, r); q.parts = [q.bed, q.hide, q.top, q.roof, q.rise, q.specks, q.fish]; group.add(...q.parts);
  };
  const drop = (q) => { q.parts?.forEach((m) => { group.remove(m); m.geometry.dispose(); if (m.material !== hide) m.material.dispose(); }); q.parts = null; };
  const touching = (q) => (q.reach ? [...all.values()].filter((o) => o !== q && o.reach && Math.hypot(o.x - q.x, o.z - q.z) < o.reach * o.s + q.reach * q.s).map((o) => o.id) : []);
  // every hollow that runs into it, near or far; the first of them by name is where their dunes are counted from
  const joined = (q) => { const met = new Set([q.id]); for (const id of met) for (const o of touching(all.get(id) || q)) met.add(o); return [...met].sort(); };
  const again = (ids) => { const some = ids.map((id) => all.get(id)).filter(Boolean); for (const q of some) q.lead = all.get(joined(q)[0]) || q; for (const q of some) lay(q); show(); };

  return {
    all, bed, soak, under, time, group, beds: () => [...all.values()].map((q) => q.bed),
    // → which other hollows it runs into
    // a hollow about (x, z), flatR metres across to where its sides begin, `depth` metres deep; vents: where bubbles rise, [[x, z, how many]…]
    set(id, { x, z, s, flatR, depth, vents = null, pads = [] }, fresh = false) {
      let q = all.get(id); const same = q && Math.abs(q.flatR - flatR) < 0.01 && Math.abs(q.depth - depth) < 0.01; if (q && !same) { drop(q); q = null; }
      if (!q) { q = { id, seed: `${id}`, flatR, depth, vents, off: { value: new THREE.Vector2() }, seat: newSeat(), unit: { value: 1 }, pads }; make(q); all.set(id, q); } else if (!fresh && q.x === x && q.z === z && Math.abs(Math.log(s / q.laid)) < 0.12) { q.s = s; size(q); return []; } // (only drawn a little larger or smaller)
      const met = joined(q); Object.assign(q, { x, z, s, pads, laid: s }); rim(q); const near = [...new Set([...met, ...joined(q)])]; again(near); return near.filter((o) => o !== id);
    },
    remove(id) { const q = all.get(id); if (!q) return []; const met = joined(q).filter((o) => o !== id); drop(q); all.delete(id); again(met); return met; },
    fit(f) { flat = f; for (const q of all.values()) size(q); },
    // is anything of it to be seen from here? · go: move the water on · eye: where one looks from, once below the surface
    live: (x, z, far) => [...all.values()].some((q) => Math.hypot(q.x - x, q.z - z) < q.reach * q.s + far),
    run(t, still, tall = 600, x = 0, z = 0) {
      if (pools) { const near = [...all.values()].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); pools.value.forEach((v, i) => { const q = near[i]; if (q) v.set(q.x, q.z, q.low * q.s * 0.97); else v.z = -1; }); }
      calm = still; if (!calm) time.value = t % 3600; for (const q of all.values()) for (const m of [q.rise, q.specks]) m.material.uniforms.tall.value = tall;
    },
    dive(on, x = 0, y = 0, z = 0) { const was = under.value; under.value = on ? 1 : 0; if (on) for (const q of all.values()) q.roof.material.uniforms.eye.value.set((x - q.x) / q.s, (y - sea) / q.s, (z - q.z) / q.s); if (was !== under.value) show(); },
    dispose() { for (const q of all.values()) drop(q); all.clear(); hide.dispose(); layer.remove(group); },
  };
}
const seeded = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
