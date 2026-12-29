import * as THREE from 'three';
import { atNewDetail, byDetail, isPlain } from '@/lib/detailSetting';
import { skinMaterial } from '../skin';
import { hold } from '../steady';
import { BONES } from '../rig/skeleton';
import { bodyShape, clamp } from './shape';
import { sewnTop, clothesFor, told } from './clothes';
import { gridOf } from './net';
import { ends, wristOf } from './wrist';

// The built-in body in what it wears: smooth nets over the bones, cut up by body part, so that each part can still be
// clicked, coloured, or left out for a part file. The nets are kept a while: another colour or pose needs no new ones.
export const curveOf = (a) => clamp(a.body.curve ?? 1 - (a.features ?? 0.5) * 1.15 + 0.05);
const nets = new Map(), done = new Map(), wrists = new Map(); atNewDetail(() => { nets.clear(); wrists.forEach((g) => g.dispose()); wrists.clear(); done.forEach((l) => l.forEach((x) => x.geo.dispose())); done.clear(); });
const keep = (map, key, make, most, drop) => { let v = map.get(key); if (v) { map.delete(key); map.set(key, v); return v; } v = make(); map.set(key, v); if (map.size > most) { const [k, old] = map.entries().next().value; map.delete(k); drop?.(old); } return v; };
const HOME = { head: 'neck', hand_L: 'lowerArm_L', hand_R: 'lowerArm_R' }, INDEX = Object.fromEntries(BONES.map((b, i) => [b.id, i]));

const mirrored = (id) => id.replace(/_[LR]$/, (q) => (q === '_L' ? '_R' : '_L')), OTHER = BONES.map((b) => INDEX[mirrored(b.id)]);
const smooth = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); };
function netsOf(a, dims, rest, neckTop, rough, hands) {
  const S = bodyShape(dims, rest, curveOf(a), neckTop), worn = clothesFor(a, S), s = rough ? 0.0135 : byDetail(0.0105, 0.0068, 0.0054), [lo, hi] = S.box, bare = a.feet === 'bare';
  const half = !hands.L === !hands.R && ['upperArm', 'lowerArm', 'hand', 'upperLeg', 'lowerLeg', 'foot'].every((p) => ['len', 'width', 'depth', 'muscle', 'fat'].every((k) => Math.abs(dims[`${p}_L`][k] - dims[`${p}_R`][k]) < 1e-6));
  const net = gridOf({ measure: S.measure, each: S.each, lo, hi, s, half }), jaw = new THREE.Vector3().setFromMatrixPosition(S.J.head.matrixWorld).y, skin = { key: 'skin', away: () => { told.fold = 0; told.two = told.three = -1; return S.info.leg < S.info.trunk && S.info.legAt > 1.5 ? Math.max(S.info.d, (S.info.legAt - 1.985) * 0.41) : S.info.arm < S.info.trunk && S.info.armAt > 1.5 && hands[S.info.s] ? Math.max(S.info.d, ends(S, S.info.s)) : S.info.d; } };
  const layers = [skin, ...worn].map((o, n) => {
    const { pos, nor, idx } = net((x, y, z, data, at) => { S.read(x, data, at); return o.away(x, y, z); }), N = pos.length / 3, all = half ? N * 2 : N, gone = new Uint8Array(all), si = new Uint8Array(all * 4), sw = new Float32Array(all * 4), part = new Uint8Array(all), tone = new Float32Array(all), trim = new Float32Array(all * 2), above = worn.slice(n), P = new Float32Array(all * 3), M = new Float32Array(all * 3); P.set(pos); M.set(nor);
    for (let i = 0; i < N; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; S.away(x, y, z); let cover = -1; for (const w of above) { cover = Math.max(cover, w.over(x, y, z)); if (cover > 0.014) break; } gone[i] = cover > 0.014 ? 1 : 0; if (gone[i]) continue;
      o.away(x, y, z); trim[i * 2] = told.two; trim[i * 2 + 1] = told.three; tone[i] = clamp(1 + told.fold * 62, 0.68, 1.12) * (1 - 0.32 * clamp(1 + cover / 0.02)); // (darker in a fold, and by the edge of what lies over it)
      if (!n && y > jaw - 0.1) tone[i] *= 1 - 0.24 * smooth((y - jaw + 0.085) / 0.075); // and in the shade of the jaw
      const w = S.weigh(x, y, z), sum = w.reduce((q, e) => q + e[1], 0) || 1; w.forEach(([id, v], k) => { si[i * 4 + k] = INDEX[id]; sw[i * 4 + k] = v / sum; }); const id = w[0]?.[0] || 'pelvis'; part[i] = INDEX[id.startsWith('foot') && bare ? id.replace('foot', 'lowerLeg') : HOME[id] || id];
    }
    let I = idx; if (half) { // the other side
      const to = new Uint32Array(N); for (let i = 0; i < N; i++) { const q = N + i; if (P[i * 3] === 0) { to[i] = i; gone[q] = 1; continue; } to[i] = q; P[q * 3] = -P[i * 3]; P[q * 3 + 1] = P[i * 3 + 1]; P[q * 3 + 2] = P[i * 3 + 2]; M[q * 3] = -M[i * 3]; M[q * 3 + 1] = M[i * 3 + 1]; M[q * 3 + 2] = M[i * 3 + 2]; gone[q] = gone[i]; tone[q] = tone[i]; trim[q * 2] = trim[i * 2]; trim[q * 2 + 1] = trim[i * 2 + 1]; part[q] = OTHER[part[i]]; for (let k = 0; k < 4; k++) { si[q * 4 + k] = OTHER[si[i * 4 + k]]; sw[q * 4 + k] = sw[i * 4 + k]; } }
      I = new Array(idx.length * 2); for (let t = 0, L = idx.length; t < L; t += 3) { I[t] = idx[t]; I[t + 1] = idx[t + 1]; I[t + 2] = idx[t + 2]; I[L + t] = to[idx[t]]; I[L + t + 1] = to[idx[t + 2]]; I[L + t + 2] = to[idx[t + 1]]; }
    }
    return { o, net: { pos: P, nor: M, idx: I }, gone, si, sw, part, tone, trim };
  });
  return { layers: layers.map(({ o, ...l }) => ({ key: o.key, look: o.look, ...l })), J: S.J, S };
}

const shades = (list, main) => { const c = list.map((v) => v && new THREE.Color(v)), hsl = {}; if (!c[1]) { c[1] = c[0].clone(); c[1].getHSL(hsl); c[1].setHSL(hsl.h, hsl.s * 0.92, hsl.l > 0.5 ? hsl.l * 0.8 : Math.min(1, hsl.l * 1.3 + 0.04)); } return main ? [new THREE.Color(main), c[1], c[2] || c[1]] : [c[0], c[1], c[2] || c[1]]; };
function cut(layer, colours) {
  const { net, gone, si, sw, part, tone, trim } = layer, by = new Map();
  for (let t = 0; t < net.idx.length; t += 3) { const a = net.idx[t], b = net.idx[t + 1], c = net.idx[t + 2]; if (gone[a] || gone[b] || gone[c]) continue; const p = part[a] === part[b] || part[a] === part[c] ? part[a] : part[b]; let q = by.get(p); if (!q) by.set(p, (q = { to: new Map(), from: [], idx: [] })); for (const v of [a, b, c]) { let k = q.to.get(v); if (k === undefined) { q.to.set(v, (k = q.from.length)); q.from.push(v); } q.idx.push(k); } }
  return [...by].map(([p, { from, idx }]) => {
    const id = BONES[p].id, n = from.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), two = new Float32Array(n * 3), three = new Float32Array(n * 3), edge = new Float32Array(n * 2), ji = new Uint16Array(n * 4), jw = new Float32Array(n * 4), c = colours(id);
    from.forEach((v, i) => { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = net.pos[v * 3 + k]; nor[i * 3 + k] = net.nor[v * 3 + k]; } for (let k = 0; k < 4; k++) { ji[i * 4 + k] = si[v * 4 + k]; jw[i * 4 + k] = sw[v * 4 + k]; } edge[i * 2] = trim[v * 2]; edge[i * 2 + 1] = trim[v * 2 + 1]; [col, two, three].forEach((to, q) => { const h = c?.[q]; to[i * 3] = (h ? h.r : 1) * tone[v]; to[i * 3 + 1] = (h ? h.g : 1) * tone[v]; to[i * 3 + 2] = (h ? h.b : 1) * tone[v]; }); });
    const geo = new THREE.BufferGeometry(); for (const [k, arr, w] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['skinIndex', ji, 4], ['skinWeight', jw, 4], ...(c ? [['two', two, 3], ['three', three, 3], ['edge', edge, 2]] : [])]) geo.setAttribute(k, new THREE.BufferAttribute(arr, w)); geo.setIndex(idx); geo.userData.kept = true; return { id, key: layer.key, look: layer.look, geo };
  });
}

// What clothes are made of. Bands and soles have a clean edge whatever the net is like; mail has rows of rings, cloth a fine weave.
export const wornMaterial = (look, o = {}) => {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: look.rough, metalness: look.metal || 0, ...o }), mail = look.mail && !isPlain(), weave = look.rough > 0.8 && !isPlain(); m.customProgramCacheKey = () => `worn${mail ? 1 : 0}${weave ? 1 : 0}`;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 two, three; attribute vec2 edge; varying vec3 vTwo, vThree, vRing; varying vec2 vEdge;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTwo = two; vThree = three; vEdge = edge; vRing = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTwo, vThree, vRing; varying vec2 vEdge;').replace('#include <color_fragment>', `
{ vec2 w = max( fwidth( vEdge ) * .7, vec2( .0002 ) ), on = smoothstep( - w, w, vEdge ); vec3 c = mix( mix( vColor.rgb, vThree, on.y ), vTwo, on.x ); float line = 1. - .22 * smoothstep( .0016, 0., min( abs( vEdge.x ), abs( vEdge.y ) ) ); diffuseColor.rgb *= c * line; }
${mail ? `{ vec2 q = vec2( vRing.x + vRing.z, vRing.y ) / .013; q.x += mod( floor( q.y ), 2. ) * .5; float r = length( fract( q ) - .5 ), far = smoothstep( .9, .25, length( fwidth( q ) ) ); diffuseColor.rgb *= mix( .8, .45 + .75 * smoothstep( .16, .1, abs( r - .33 ) ), far ); }` : ''}
${weave ? `{ vec2 q = vec2( vRing.x + vRing.z * .8, vRing.y ) * 2600.; float far = smoothstep( 1.6, .3, length( fwidth( q ) ) ); diffuseColor.rgb *= 1. + far * .07 * sin( q.x ) * sin( q.y ); }` : ''}`)
      // cloth catches the light at its edges
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${look.metal ? '' : '{ float rimmed = pow( 1. - saturate( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 3. ); totalEmissiveRadiance += diffuseColor.rgb * rimmed * .16; }'}`);
  }; return m;
};

// joints: the figure's own bones, standing at rest. → { boneId: group of what is drawn there }, and the shape it was made from
export function dressBody(a, dims, rest, joints, { neckTop, look, skip = {}, rough = false, hands = {} }) {
  const own = Object.fromEntries(BONES.map((b) => [b.id, a.shape.parts[b.id]?.color]).filter(([, c]) => c)), size = (d) => BONES.map((b) => ['len', 'width', 'depth', 'muscle', 'fat'].map((k) => +d[b.id][k].toFixed(4))), wear = [a.torso + (sewnTop(a) ? '+' : ''), a.legs, a.feet, dims.chest.ribs, dims.chest.bust, dims.pelvis.seat, curveOf(a).toFixed(3), neckTop.toFixed(4), rough, !!hands.L, !!hands.R], key = JSON.stringify([size(dims), wear]);
  const { layers, J, S } = keep(nets, key, () => netsOf(a, dims, rest, neckTop, rough, hands), 5);
  const paint = JSON.stringify([key, a.primary, a.secondary, a.metal, own]), all = keep(done, paint, () => { const list = Object.fromEntries(clothesFor(a, S).map((o) => [o.key, o.paint])); return layers.flatMap((l) => cut(l, l.key === 'skin' ? () => null : (id) => shades(list[l.key], l.key === 'belt' ? null : own[id]))); }, 10, (l) => l.forEach((x) => x.geo.dispose()));
  const skeleton = new THREE.Skeleton(BONES.map((b) => joints[b.id]), BONES.map((b) => J[b.id].matrixWorld.clone().invert())), parts = {}, mats = {}, same = new THREE.Matrix4(), bent = [];
  for (const { id, key: k, look: l, geo } of all) {
    if (skip[id]) continue; const g = (parts[id] ||= new THREE.Group()), mat = k === 'skin' ? (mats[`skin${own[id] || ''}`] ||= skinMaterial(own[id] || a.skin, { tints: true, look, thin: 0.02 })) : (mats[k] ||= wornMaterial(l));
    const m = new THREE.SkinnedMesh(geo, mat); m.bind(skeleton, same); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.proc = true; m.userData.layer = k; g.add(m); bent.push(m);
  }
  for (const s of ['L', 'R']) { // the wrists
    const h = hands[s]; if (!h) continue; const id = `hand_${s}`, place = J[id].matrixWorld.clone().multiply(h.made), arm = own[`lowerArm_${s}`] || a.skin, one = !!h.look && new THREE.Color(h.color).equals(new THREE.Color(arm)); h.mat.userData.place?.copy(place);
    const geo = keep(wrists, JSON.stringify([key, s, one]), () => { const w = wristOf(S, s, place, one ? 0.0002 : 0.0014, one ? 0.02 : 0.003), g = new THREE.BufferGeometry(), n = w.on.length, ji = new Uint16Array(n * 4), jw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { ji[i * 4] = INDEX[id]; ji[i * 4 + 1] = INDEX[`lowerArm_${s}`]; jw[i * 4] = 1 - w.on[i]; jw[i * 4 + 1] = w.on[i]; } for (const [k, arr, c] of [['position', w.pos, 3], ['normal', w.nor, 3], ['color', w.tint, 3], ['thin', w.thin, 1], ['skinIndex', ji, 4], ['skinWeight', jw, 4]]) g.setAttribute(k, new THREE.BufferAttribute(arr, c)); g.setIndex(w.idx); g.userData.kept = true; return g; }, 16, (g) => g.dispose());
    const m = new THREE.SkinnedMesh(geo, h.look ? skinMaterial(h.color, { tints: true, look: h.look, thins: true, thin: 0.02 }) : h.mat.clone()); m.bind(skeleton, same); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.proc = true; m.userData.layer = 'skin'; (parts[id] ||= new THREE.Group()).add(m); bent.push(m);
  }
  hold(skeleton, bent);
  return { parts, shape: S };
}
