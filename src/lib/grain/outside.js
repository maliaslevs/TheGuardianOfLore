import * as THREE from 'three';
import { OUTSIDE } from './stuff';
import { stuffPicture } from './layers';
import { OUTER_WALLS } from '@/lib/fences';
import { GLASS_DARK, MAP_SKY } from './glass';
import { TOLD } from '@/lib/landscape/parts';

// What the buildings on a map are made of, seen from close by: stone in its courses, boards, bricks, tiles and thatch.
// A whole building is a few shapes joined together (walls, trim, roof), so every corner carries where it lies on its own
// surface, in metres, and what that is made of, and how high above the ground: `made` (across, up, kind, height). It is worked out when the eye comes near one.
//   what a wall or a roof can be made of, for people to choose from ('' : as suits the building · 'none': smooth)
export const WALLS_OF = [['', 'As suits it'], ['plaster', 'Plaster'], ['stucco', 'Stucco'], ['concrete', 'Concrete'], ['courses', 'Cut stone'], ['stone', 'Rough stone'], ['bricks', 'Bricks'], ['boards', 'Wooden boards'], ['metal', 'Metal'], ['none', 'Smooth']];
export const ROOFS_OF = [['', 'As suits it'], ['tiles', 'Tiles or slates'], ['thatch', 'Thatch'], ['boards', 'Wooden boards'], ['courses', 'Stone'], ['metal', 'Metal'], ['none', 'Smooth']];
const among = (list) => (v) => (v && list.some(([k]) => k === v) ? v : undefined);
export const wallOf = among(WALLS_OF), roofOf = among(ROOFS_OF);
const SIZE = { plaster: 2.4, wood: 0.9, stone: 1.5, metal: 1.3, cloth: 0.35, courses: 2.4, bricks: 1.25, boards: 1.6, tiles: 1.7, thatch: 1.4, concrete: 2.2, stucco: 0.8 }; // metres one picture covers

// ── what a colour is likely to be ── r, g, b: as the shapes have them (linear)
const guessed = new Map(), curve = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);
// the walls of a floorplan that were given an outside of their own are known by its exact colour
const FACED = { stone: 'courses', brick: 'bricks', plaster: 'plaster', planks: 'boards', logs: 'boards', rock: 'stone', fitted: 'courses', chevron: 'courses', adobe: 'stucco', concrete: 'concrete', stucco: 'stucco', painted: 'plaster', starred: 'none' }, exact = (r, g, b) => (Math.round(r * 4000) * 4096 + Math.round(g * 4000)) * 4096 + Math.round(b * 4000); let faced = null;
const facings = () => { if (!faced) { const c = new THREE.Color(); faced = new Map(OUTER_WALLS.map(([k, , hue]) => { c.set(hue); return [exact(c.r, c.g, c.b), FACED[k] || 'plaster']; })); } return faced; };
function byHue(r, g, b, roof) {
  if (!roof) { const f = facings().get(exact(r, g, b)); if (f) return f; }
  const key = ((r * 63.99) & 63) | (((g * 63.99) & 63) << 6) | (((b * 63.99) & 63) << 12) | (roof ? 1 << 18 : 0); if (guessed.has(key)) return guessed.get(key);
  const R = curve(r), G = curve(g), B = curve(b), hi = Math.max(R, G, B), lo = Math.min(R, G, B), d = hi - lo, l = (hi + lo) / 2, s = hi ? d / hi : 0, h = !d ? 0 : hi === R ? (((G - B) / d) * 60 + 360) % 360 : hi === G ? ((B - R) / d) * 60 + 120 : ((R - G) / d) * 60 + 240; let k;
  if (roof) k = h > 30 && h < 58 && s > 0.33 && l > 0.38 ? 'thatch' : 'tiles';
  else if (l < 0.13) k = 'none'; else if (s < 0.2) k = l > 0.68 ? 'plaster' : l > 0.3 && (h < 75 || s < 0.06) ? 'stone' : 'none';
  else if (h < 52 || h > 345) k = l > 0.63 && s < 0.4 ? 'plaster' : s < 0.72 && l < 0.63 && h > 10 && h < 46 ? 'wood' : 'none'; else k = 'none';
  guessed.set(key, k); return k;
}
const C = new THREE.Color(), hueOf = (hex, roof) => { C.set(hex); return byHue(C.r, C.g, C.b, roof); };
const FIXED = { castle: ['courses', 'tiles'], tower: ['courses', 'tiles'], dungeon: ['courses', 'courses'], temple: ['courses', 'tiles'], ship: ['boards', 'boards'], dock: ['boards', 'boards'], starship: ['metal', 'metal'], cave: ['stone', 'stone'] };
// What the walls and roof of a building are, unless someone chose · usual: its usual colours (its own colours change nothing)
export function madeFor(type, usual, look = {}) {
  const [w, r] = FIXED[type] || [], hue = usual?.wall && hueOf(usual.wall, false), wheels = type === 'vehicle';
  return { walls: look.wm || usual?.wm || w || (hue === 'wood' ? 'boards' : wheels ? 'metal' : hue === 'stone' ? 'courses' : 'plaster'), roof: look.rm || usual?.rm || r || (wheels ? (hue === 'wood' ? 'boards' : 'metal') : usual?.roof ? hueOf(usual.roof, true) : 'tiles') };
}

const OF_SEA = { stone: 'stone', none: 'none', plaster: 'plaster', wood: 'plaster', courses: 'stone', bricks: 'plaster', boards: 'plaster' }; // shells and coral, in an undersea town
const ofTown = (k, roof) => (roof ? k : { wood: 'boards', stone: 'courses', none: 'plaster' }[k] || k);

// ── where every corner lies ──
const kept = new WeakMap(), TAU = Math.PI * 2;
// g: one of a building's shapes, three corners to a face · of: what it is all made of, or null to go by the colour of each face · roof: it is one
export function madeAt(g, of, roof = false) {
  const where = g.attributes.position, name = `${of}|${roof}`; let mine = kept.get(where); if (!mine) kept.set(where, (mine = new Map())); if (mine.has(name)) return mine.get(name);
  const p = g.userData.own ? where.array.slice() : where.array, nm = g.attributes.normal?.array, col = g.attributes.color?.array, green = g.attributes.yearly?.array, n = where.count, a = new Float32Array(n * 3), high = new Float32Array(n * 4), town = of === 'town', whole = of && of !== 'none' ? of : null; // (town: each house by its own colour)
  // The faces of round things (towers, their pointed roofs, barrels), gathered into the whole each belongs to: those that share an upright edge.
  // Each whole is measured round its own middle, so its courses meet all the way about it.
  const bend = [], up = [], at = new Map(), top = (k) => { while (up[k] !== k) k = up[k] = up[up[k]]; return k; };
  const joined = (i, id) => { const me = up.length; up.push(me); bend.push(i, id); for (let q = i * 3; q < i * 3 + 9; q += 3) { const key = (Math.round(p[q] * 100) * 262144 + Math.round(p[q + 2] * 100)) * 16 + id, was = at.get(key); if (was === undefined) at.set(key, me); else up[top(me)] = top(was); } };
  const measure = () => {
    const all = new Map(); for (let k = 0; k < up.length; k++) { const t = top(k); let w = all.get(t); if (!w) all.set(t, (w = { l: [], xx: 0, xz: 0, zz: 0, bx: 0, bz: 0, n: 0 })); w.l.push(k); const o = bend[k * 2] * 3; for (let q = o; q < o + 9; q += 3) { const h = Math.hypot(nm[q], nm[q + 2]); if (h < 0.02) continue; const X = nm[q] / h, Z = nm[q + 2] / h, d = X * p[q + 2] - Z * p[q]; w.xx += Z * Z; w.xz -= X * Z; w.zz += X * X; w.bx -= Z * d; w.bz += X * d; w.n++; } }
    for (const w of all.values()) {
      const det = w.xx * w.zz - w.xz * w.xz; if (det < 1e-4 * w.n * w.n) continue; const cx = (w.bx * w.zz - w.bz * w.xz) / det, cz = (w.bz * w.xx - w.bx * w.xz) / det; let far = 0, off = 0; // every upright leans straight out from the middle
      for (const k of w.l) for (let o = bend[k * 2] * 3, q = o; q < o + 9; q += 3) { const x = p[q] - cx, z = p[q + 2] - cz, d = Math.hypot(x, z), h = Math.hypot(nm[q], nm[q + 2]); far = Math.max(far, d); if (d > 0.01 && h > 0.02) off += Math.abs(nm[q] * z - nm[q + 2] * x) / d / h; }
      if (off / w.n > 0.2 || far > 80) continue; // (not truly round)
      for (const k of w.l) { const o = bend[k * 2] * 3, many = Math.max(1, Math.round((TAU * far) / SIZE[OUTSIDE[bend[k * 2 + 1] - 1]])), t = [0, 0, 0]; let first = null; for (let c = 0; c < 3; c++) { const x = p[o + c * 3] - cx, z = p[o + c * 3 + 2] - cz; t[c] = Math.hypot(x, z) > far * 0.01 ? Math.atan2(z, x) / TAU : null; if (t[c] !== null) { if (first === null) first = t[c]; else t[c] -= Math.round(t[c] - first); } } const mid = t.filter((v) => v !== null), usual = mid.reduce((q, v) => q + v, 0) / (mid.length || 1); for (let c = 0; c < 3; c++) a[o + c * 3] = (t[c] ?? usual) * many; }
    }
  };
  for (let i = 0; i + 2 < n; i += 3) {
    const o = i * 3; if (green && (green[o] || green[o + 3] || green[o + 6])) continue; if (of === 'none') break;
    const ax = p[o], ay = p[o + 1], az = p[o + 2], e1 = p[o + 3] - ax, e2 = p[o + 4] - ay, e3 = p[o + 5] - az, f1 = p[o + 6] - ax, f2 = p[o + 7] - ay, f3 = p[o + 8] - az; let nx = e2 * f3 - e3 * f2, ny = e3 * f1 - e1 * f3, nz = e1 * f2 - e2 * f1; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue; nx /= l; ny /= l; nz /= l;
    const flat = Math.abs(ny) > 0.97; let kind = of === 'sea' ? OF_SEA[byHue(col[o], col[o + 1], col[o + 2], false)] : town ? ofTown(byHue(col[o], col[o + 1], col[o + 2], roof), roof) : whole || byHue(col[o], col[o + 1], col[o + 2], false); if (kind === 'none') continue; if (flat && roof && (kind === 'tiles' || kind === 'thatch')) kind = 'courses';
    const size = SIZE[kind]; let ux, uy, uz, vx, vy, vz, more = 0, slope = 0;
    if (kind === 'wood' || (flat && kind !== 'thatch')) { // along the longer side of the board (the longest of a face is where it was halved)
      const g1 = f1 - e1, g2 = f2 - e2, g3 = f3 - e3, s = [[e1 * e1 + e2 * e2 + e3 * e3, e1, e2, e3], [f1 * f1 + f2 * f2 + f3 * f3, f1, f2, f3], [g1 * g1 + g2 * g2 + g3 * g3, g1, g2, g3]].sort((x, y) => y[0] - x[0])[1], q = Math.sqrt(s[0]) || 1;
      if (flat && kind !== 'wood') { [vx, vy, vz] = [0, 0, 1]; } else { const sign = s[1] + s[2] * 1.3 + s[3] * 1.7 < 0 ? -1 : 1; vx = (s[1] / q) * sign; vy = (s[2] / q) * sign; vz = (s[3] / q) * sign; more = Math.abs(Math.sin(Math.round((ax * nx + ay * ny + az * nz) * 25) * 12.9898 + vx * 78.2 + vz * 37.7) * 43.7) % 1; }
    } else if (kind === 'stone') { if (Math.abs(nx) > Math.abs(nz)) { nz = 0; nx = Math.sign(nx); } else { nx = 0; nz = Math.sign(nz) || 1; } ny = 0; [vx, vy, vz] = [0, 1, 0]; // rough, with no way up
    } else { slope = Math.sqrt(Math.max(0.0036, 1 - ny * ny)); vx = (-nx * ny) / slope; vy = slope; vz = (-nz * ny) / slope; }
    ux = vy * nz - vz * ny; uy = vz * nx - vx * nz; uz = vx * ny - vy * nx; const id = OUTSIDE.indexOf(kind) + 1;
    const soft = slope && nm && nm[o] * nx + nm[o + 1] * ny + nm[o + 2] * nz, turns = slope && nm && (Math.abs(nm[o] - nm[o + 3]) + Math.abs(nm[o + 2] - nm[o + 5]) > 0.002 || Math.abs(nm[o] - nm[o + 6]) + Math.abs(nm[o + 2] - nm[o + 8]) > 0.002) && Math.abs(soft) > 0.5;
    if (turns) joined(i, id);
    for (let k = 0; k < 3; k++) {
      const q = o + k * 3, x = p[q], y = p[q + 1], z = p[q + 2]; a[q] = (x * ux + y * uy + z * uz) / size + more; a[q + 1] = (slope ? y / slope : x * vx + y * vy + z * vz) / size + more * 3.7; a[q + 2] = id;
    }
  }
  if (up.length) measure(); for (let i = 0; i < n; i++) { high[i * 4] = a[i * 3]; high[i * 4 + 1] = a[i * 3 + 1]; high[i * 4 + 2] = a[i * 3 + 2]; high[i * 4 + 3] = roof || of === 'sea' || of === 'metal' ? 60 : p[i * 3 + 1]; } const made = new THREE.BufferAttribute(high, 4); mine.set(name, made); return made;
}

// ── how it is drawn ── u: { madeMap, madeOn }, the same for everything in a scene · foul: { value } how weathered it is: dirt splashed up its foot, streaks of rain, patches worn smooth
const PARS = 'uniform mediump sampler2DArray madeMap; uniform float madeOn, madeFoul; uniform vec3 skyLow, skyTop, skyGround; float madePane = 0.; varying vec4 vMade; vec4 madeOf = vec4( 0. ); float madeBare = 1.;';
const CLEAN = { value: 0 }, asLight = (hex) => new THREE.Color(hex).toArray().map((v) => v.toFixed(5)).join(', '), PANE = asLight('#4c5560'), DARK = asLight(GLASS_DARK); // (PANE: the window panes of `settlement`)
export function wearsMade(m, u, foul = CLEAN) {
  const first = m.onBeforeCompile, was = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    first?.call(m, s, r); Object.assign(s.uniforms, u, MAP_SKY, { madeFoul: foul }); TOLD(s); const snowy = s.fragmentShader.includes('float yrUp');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 made; varying vec4 vMade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMade = made;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef USE_COLOR
if ( madeOn > 0. && ( vToldPane > .5 || distance( vColor.rgb, vec3( ${PANE} ) ) < .006 ) ) { madePane = 1.; if ( vToldPane < .5 ) diffuseColor.rgb = vec3( ${DARK} ); }
#endif
{ vec2 gx = dFdx( vMade.xy ), gy = dFdy( vMade.xy ); if ( madeOn > 0. && vMade.z > .5 && madePane < .5 ) { madeOf = ( textureGrad( madeMap, vec3( vMade.xy, floor( vMade.z - .5 ) ), gx, gy ) - .5 ) * madeOn; if ( abs( vMade.z - 4. ) < .5 ) madeOf *= .5; float broad = textureGrad( madeMap, vec3( vMade.yx * .19 + .3, 0. ), gx.yx * .19, gy.yx * .19 ).a - .5; diffuseColor.rgb *= max( .2, 1. + madeOf.a * 1.15 + broad * .9 * madeOn ); madeOf.b += broad * .55 * madeOn;
  if ( madeFoul > 0. && vMade.w < 50. ) { // (in metres again: across the wall and up it)
    vec2 q = vMade.xy * .37, qx = gx * .37, qy = gy * .37; float lumps = textureGrad( madeMap, vec3( q.yx, 0. ), qx.yx, qy.yx ).a * .7 + .5 * textureGrad( madeMap, vec3( q * 2.7 + .4, 2. ), qx * 2.7, qy * 2.7 ).a, rain = textureGrad( madeMap, vec3( vMade.x * .8, vMade.y * .045, 2. ), gx * vec2( .8, .045 ), gy * vec2( .8, .045 ) ).a - .5;
    float foot = ( 1. - smoothstep( .1, .7 + lumps * 1.5, vMade.w ) ) * ( .42 + lumps * .5 ), stain = smoothstep( .04, .3, rain ) * .2, shade = .4 * exp( - max( vMade.w - .15, 0. ) / .3 );
    diffuseColor.rgb *= 1. - min( .7, shade * madeFoul ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( .34, .31, .25 ) + vec3( .012, .012, .006 ), min( .85, ( foot + stain ) * madeFoul ) ); madeOf.b += ( foot * .5 - stain ) * madeFoul; } } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = madePane > .5 ? .06 : clamp( roughnessFactor + madeOf.b * .75, .05, 1. );')
      .replace('#include <opaque_fragment>', `if ( madePane > .5 ) { // the windows of a town: they mirror the sky (see glass.js)
  float at = clamp( abs( dot( normal, normalize( vViewPosition ) ) ), 0., 1. ), one = .043 + .957 * pow( 1. - at, 5. ), back = min( .92, 2.5 * one / ( 1. + one ) ); vec3 way = inverseTransformDirection( reflect( - normalize( vViewPosition ), normal ), viewMatrix );
  outgoingLight += 1.5 * back * ( way.y > 0. ? mix( skyLow, skyTop, pow( way.y, .55 ) ) : mix( skyLow, skyGround, smoothstep( 0., .16, - way.y ) ) ); }
#include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if ( madeOn > 0. && vMade.z > .5 ) { ${snowy ? 'if ( yearB.w > .001 ) madeBare = 1. - vLies * .85 * smoothstep( .22, .55, yrUp );' : ''}
  vec3 mp = - vViewPosition, q0 = dFdx( mp ), q1 = dFdy( mp ), a0 = cross( q1, normal ), a1 = cross( normal, q0 ); vec2 s0 = dFdx( vMade.xy ), s1 = dFdy( vMade.xy ); vec3 mt = a0 * s0.x + a1 * s1.x, mb = a0 * s0.y + a1 * s1.y; float big = max( dot( mt, mt ), dot( mb, mb ) );
  if ( big > 0. ) normal = normalize( normal - ( mt * madeOf.r + mb * madeOf.g ) * inversesqrt( big ) * faceDirection * 1.6 * madeBare ); }`);
  };
  if (first?.yearly) m.onBeforeCompile.yearly = true; m.customProgramCacheKey = () => `${was ? was.call(m) : ''}|made`; return m;
}
// One for a scene. ready(): true once, when the picture has come
export function createOutside() {
  const u = { madeMap: { value: null }, madeOn: { value: 0 } }; let asked = false, told = false, dead = false;
  return { u, wear: (m, foul) => wearsMade(m, u, foul), start() { if (asked) return; asked = true; stuffPicture(OUTSIDE).then((p) => { if (dead) { p.dispose(); return; } u.madeMap.value = p; u.madeOn.value = 1; }).catch((err) => console.warn('Building materials', err)); }, ready() { if (told || !u.madeOn.value) return false; told = true; return true; }, dispose() { dead = true; u.madeMap.value?.dispose(); u.madeMap.value = null; u.madeOn.value = 0; } };
}
