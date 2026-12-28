import * as THREE from 'three';
import { openingHeights } from '@/lib/floorplan';
import { openingShape } from '@/lib/doors';

const VERT = 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// A veil that turns slowly like water going down, brightest along its edge; round a shut door only the edge shows.
const FRAG = `varying vec2 q; uniform vec3 hue; uniform float time, open;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  float r = length(q), a = atan(q.y, q.x) + r * 3.2 - time * 0.45; vec2 p = vec2(cos(a), sin(a)) * r * 2.6;
  float n = noise(p * 1.4 + time * 0.12) * 0.6 + noise(p * 3.1 - time * 0.2) * 0.4, edge = max(abs(q.x), abs(q.y)); edge = pow(clamp(edge, 0.0, 1.0), 9.0);
  vec2 cell = fract((q + 2.0) * 16.0) - 0.5; float star = open * smoothstep(0.32, 0.0, length(cell)) * step(0.97, hash(floor((q + 2.0) * 16.0))) * (0.5 + 0.5 * sin(time * 2.0 + hash(floor((q + 2.0) * 16.0)) * 400.0));
  vec3 c = mix(hue * 0.22, hue * 1.25, smoothstep(0.32, 0.8, n)) + mix(hue, vec3(1.0), 0.6) * (edge * 0.55 + star * 0.8);
  gl_FragColor = vec4(c, open > 0.5 ? 0.66 + 0.24 * n + edge * 0.1 : edge * (0.45 + 0.35 * n));
  #include <colorspace_fragment>
}`;

// The light round the edge of a shut door, which leads somewhere far away. top(u), bot(u): its shape from -wide / 2 to wide / 2 · z: just before it
export function doorGlow({ top, bot, wide, z, hue }) {
  const pos = [], uv = [], idx = [], cols = 24, rows = 8; for (let i = 0; i <= cols; i++) { const u = (i / cols - 0.5) * wide * 0.998, b = bot(u), t = top(u); for (let j = 0; j <= rows; j++) { pos.push(u, b + ((t - b) * j) / rows, z); uv.push((i / cols) * 2 - 1, (j / rows) * 2 - 1); if (i && j) { const k = i * (rows + 1) + j, l = k - rows - 1; idx.push(l - 1, k - 1, k, l - 1, k, l); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { hue: { value: new THREE.Color(hue) }, time: { value: 0 }, open: { value: 0 } } }), mesh = new THREE.Mesh(geo, m); mesh.name = 'portal'; mesh.renderOrder = 5; mesh.raycast = () => {}; return mesh;
}

// The glow in the doors of a room that lead somewhere far away.
//   ways: a room's ways out, those with a link { g: colour } · high: the room's · M, tall, type: as measured
export function createPortals(ways, { high, tall, arched, type }) {
  const group = new THREE.Group(), mats = []; group.name = 'portals';
  for (const way of ways) {
    if (!way.link?.g || !way.o || way.kind === 'secret') continue; const g = way.wall.gaps.find((q) => q.o.id === way.o.id); if (!g) continue;
    const [lo, top] = openingHeights(way.o, tall), hi = Math.min(top, high - 0.22), S = openingShape(way.o.kind, { u0: g.u0, u1: g.u1, lo, hi, arched, home: type, o: way.o, rev: g.rev }), open = way.kind === 'arch' || way.kind === 'gate';
    const us = [...new Set([...S.stops, ...Array.from({ length: 13 }, (_, i) => g.u0 + ((g.u1 - g.u0) * i) / 12)])].sort((a, b) => a - b), pos = [], uv = [], idx = [], rows = 6, off = open ? 0 : way.wall.h + 0.035;
    us.forEach((u, i) => { const b = S.bot(u), t = S.top(u), [x, z] = way.wall.at(u, off); for (let j = 0; j <= rows; j++) { pos.push(x, b + ((t - b) * j) / rows, z); uv.push(((u - g.u0) / (g.u1 - g.u0)) * 2 - 1, (j / rows) * 2 - 1); if (i && j) { const k = i * (rows + 1) + j, l = k - rows - 1; idx.push(l - 1, k - 1, k, l - 1, k, l); } } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { hue: { value: new THREE.Color(way.link.g) }, time: { value: 0 }, open: { value: open ? 1 : 0 } } });
    const mesh = new THREE.Mesh(geo, m); mesh.name = 'portal'; mesh.renderOrder = 5; mesh.raycast = () => {}; group.add(mesh); mats.push(m);
  }
  return { group, count: mats.length, update(dt, still) { if (!still) for (const m of mats) m.uniforms.time.value += Math.min(dt, 0.1); }, dispose() { mats.forEach((m) => m.dispose()); } };
}
