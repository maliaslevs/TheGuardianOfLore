import * as THREE from 'three';
import { seeded } from './builder';
import { pieceOf } from './decor/pieces';
import { sheet } from './officeArt';

// Parts that more than one kind of room is built from.
export const PI = Math.PI, TAU = PI * 2, Q = PI / 2;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...o });
export const lathe = (pts, n = 28, ...cut) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n, ...cut);
export const cyl = (a, b, h, n = 20, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
export const ring = (r, t, n = 40, arc = TAU) => new THREE.TorusGeometry(r, t, 8, n, arc);
export const slab = (s, d, bevel = 0) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 28 });
export const tube = (pts, r, n = 30, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, sides);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const at = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
export const tilted = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
export const rod = (b, mat, p, q, r0, r1 = r0, n = 9) => { const A = V(...p), B = V(...q), d = B.clone().sub(A); b.add(mat, cyl(r1, r0, d.length(), n), new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), V(1, 1, 1))); };
export const mixed = (a, c, t) => new THREE.Color(a).lerp(new THREE.Color(c), t);
export const JEWELS = { ruby: '#c02545', sapphire: '#2f62d9', amber: '#f0a030', emerald: '#1f9e6a', amethyst: '#8a4bd0' };
export const jewels = () => Object.fromEntries(Object.entries(JEWELS).map(([k, c]) => [k, std({ color: c, emissive: c, emissiveIntensity: 0.42, roughness: 0.16, side: THREE.DoubleSide })]));

// Ready-made decor as part of a room: it is added to the room's builder with
// the room's own materials. as: { main, second, … } names those to use.
export const dress = (b, k, m, as = {}) => { const P = pieceOf(k), was = b.base.clone(); b.base.multiply(m); P.make(renamed(b, { main: P.main, second: P.second, ...as })); b.base.copy(was); };
export const renamed = (b, as) => { const q = Object.create(b); q.add = (mat, geo, m) => { b.add(as[mat] || mat, geo, m); return q; }; return q; };

// An arched opening `w` wide: straight up from `sill` to `spring`, then an arch.
// kind: 'round' | 'keyhole' (more than half a circle) | 'flat' · → { path, pts, top, cy, r }
export function archOf(w, sill, spring, kind = 'round', x = 0) {
  const h = w / 2, r = kind === 'keyhole' ? h * 1.12 : h, up = Math.sqrt(Math.max(0, r * r - h * h)), cy = spring + up, a0 = Math.atan2(-up, h), pts = [[x - h, sill], [x - h, spring]];
  if (kind !== 'flat') for (let i = 1; i < 28; i++) { const a = PI - a0 - ((PI - 2 * a0) * i) / 28; pts.push([x + Math.cos(a) * r, cy + Math.sin(a) * r]); } pts.push([x + h, spring], [x + h, sill]);
  const path = new THREE.Path(); pts.forEach(([px, py], i) => (i ? path.lineTo(px, py) : path.moveTo(px, py))); path.closePath();
  return { path, pts, x, w, sill, spring, cy, r, top: kind === 'flat' ? spring : cy + r };
}
// A wall with openings, its inside face at z = 0
export const openWall = (b, mat, w, h, thick, holes) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); holes.forEach((o) => s.holes.push(o.path)); b.add(mat, slab(s, thick), { p: [0, 0, -thick] }); };
export const edging = (b, mat, arch, r, z = 0.02, floor = false) => { const p = arch.pts.map(([x, y]) => [x, y, z]); for (let i = 1; i < p.length; i++) rod(b, mat, p[i - 1], p[i], r, r, 8); for (const q of p) b.add(mat, ball(r, 8), { p: q }); if (!floor) rod(b, mat, p[0], p[p.length - 1], r); };
// coloured glass in the round of an arch, with leading
export const rosette = (b, arch, colours, lead = 'lead', z = -0.1, n = 8) => { const { x, cy, r } = arch, R = r * 0.98; for (let i = 0; i < n; i++) { const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, s = new THREE.Shape(); s.absarc(0, 0, R, a0, a1, false); s.absarc(0, 0, R * 0.4, a1, a0, true); s.closePath(); b.add(colours[i % colours.length], new THREE.ShapeGeometry(s, 8), { p: [x, cy, z] }); rod(b, lead, [x + Math.cos(a0) * R * 0.4, cy + Math.sin(a0) * R * 0.4, z], [x + Math.cos(a0) * R, cy + Math.sin(a0) * R, z], 0.008); } b.add(colours[(n + 1) % colours.length], new THREE.CircleGeometry(R * 0.4, 28), { p: [x, cy, z] }); b.add(lead, ring(R * 0.4, 0.009, 36), { p: [x, cy, z] }); b.add(lead, ring(R, 0.012, 48), { p: [x, cy, z] }); };

// Shelves standing against a wall (its back at z = 0). → its bays, as createShelf's rows; `skip` drops some of them
export function shelves(b, { w, top, foot = 0.5, rows, bays = 2, d = 0.34, wood = 'wood', trim = 'metal' }) {
  const out = [], gap = (top - foot - 0.1) / rows, bw = w / bays; b.box(wood, w, top, 0.03, { p: [0, top / 2, 0.02] }, 0); b.box(wood, w + 0.08, foot, d + 0.08, { p: [0, foot / 2, d / 2 + 0.03] }, 0.015); b.box(wood, w + 0.13, 0.05, d + 0.14, { p: [0, foot + 0.02, d / 2 + 0.05] }, 0.014); b.box(wood, w + 0.13, 0.12, d + 0.1, { p: [0, top, d / 2 + 0.03] }, 0.02);
  for (let i = 0; i <= bays; i++) b.box(wood, 0.06, top - foot, d, { p: [-w / 2 + bw * i, foot + (top - foot) / 2, d / 2 + 0.02] }, 0.01);
  for (let i = 0; i < bays; i++) { const x0 = -w / 2 + bw * i + 0.035; for (let j = 0; j < rows; j++) { const y = foot + 0.05 + j * gap; if (j) b.box(wood, bw, 0.028, d, { p: [x0 + bw / 2 - 0.035, y - 0.014, d / 2 + 0.02] }, 0.006); if (trim) b.box(trim, bw - 0.07, 0.008, 0.008, { p: [x0 + bw / 2 - 0.035, y - 0.014, d + 0.024] }, 0); out.push({ m: b.base.clone().multiply(new THREE.Matrix4().makeTranslation(x0, y, d + 0.0)), w: bw - 0.07, h: gap - 0.055, d: d - 0.08, bay: i, row: j }); } }
  return out;
}
// Books to look at, not to open, along such rows. → { mesh, paint(colours) }
export function fillBooks(rows, seed = 5, gaps = 0.12) {
  const r = seeded(seed), list = []; for (const R of rows) { let x = 0.01; while (x < R.w - 0.03) { if (r() < gaps) { x += 0.06 + r() * 0.16; continue; } const t = 0.022 + r() * 0.034, h = R.h * (0.66 + r() * 0.3), d = R.d * (0.7 + r() * 0.22); if (x + t > R.w - 0.01) break; let lean = r() < 0.1 ? 0.12 : 0, w = t; if (lean) { w = t * Math.cos(lean) + h * Math.sin(lean); if (x + w > R.w - 0.01) { lean = 0; w = t; } } /* one that leans takes more room: its top against the book before it, its foot on the shelf */
    list.push({ m: R.m.clone().multiply(new THREE.Matrix4().compose(V(x + w / 2, (h * Math.cos(lean) + t * Math.sin(lean)) / 2, -d / 2), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), lean), V(t * 0.96, h, d))), c: Math.floor(r() * 6), v: 0.62 + r() * 0.6 }); x += w; } }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({ roughness: 0.6, userData: { stuff: 'leather' } }), list.length), c = new THREE.Color(); list.forEach((k, i) => { mesh.setMatrixAt(i, k.m); mesh.setColorAt(i, c.set('#888')); }); mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, paint(colours) { list.forEach((k, i) => mesh.setColorAt(i, c.copy(colours[k.c % colours.length]).multiplyScalar(k.v))); mesh.instanceColor.needsUpdate = true; } };
}

// A flat thing with something drawn on it; m: where, facing +z
export const picture = (group, m, w, h, px = 1024, o = {}) => { const s = sheet(w, h, px), q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: s.tex, roughness: 0.8, ...o })); q.applyMatrix4(m); q.receiveShadow = true; group.add(q); s.mesh = q; return s; };
// The open pages of a book, 0.68 × 0.44 at size 1
export const pages = (group, m, k = 1, px = 1400) => { const w = 0.68 * k, h = 0.44 * k, s = picture(group, new THREE.Matrix4(), w, h, px, { color: '#d6d6d6', roughness: 0.95 }), g = new THREE.PlaneGeometry(w, h, 24, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (0.034 + 0.02 * Math.sin(Math.min(1, Math.abs(p.getX(i)) / (0.3 * k)) * PI * 0.9)) * k); g.computeVertexNormals(); s.mesh.geometry.dispose(); s.mesh.geometry = g; s.mesh.applyMatrix4(m); return s; };
// Hands for a clock of radius r, at m facing +z. → tell()
export function hands(group, m, r, mat) {
  const g = new THREE.Group(); g.applyMatrix4(m); group.add(g); const hand = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w, -0.1 * r); s.lineTo(w, -0.1 * r); s.lineTo(w * 0.5, h * 0.7); s.lineTo(w * 1.7, h * 0.76); s.lineTo(0, h); s.lineTo(-w * 1.7, h * 0.76); s.lineTo(-w * 0.5, h * 0.7); s.closePath(); const q = new THREE.Mesh(slab(s, 0.005), mat); g.add(q); return q; }, hour = hand(r * 0.03, r * 0.52), minute = hand(r * 0.02, r * 0.82);
  return () => { const t = new Date(), mi = t.getMinutes() + t.getSeconds() / 60; hour.rotation.z = -((t.getHours() % 12) + mi / 60) * (PI / 6); minute.rotation.z = -mi * (PI / 30); };
}
// Light falling in: between the points A and B, `long` metres along `dir`. All share one material.
export const beamPaint = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color() }, power: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform vec3 tint; uniform float power; void main(){ float e=smoothstep(0.,.35,u.x)*smoothstep(1.,.65,u.x); gl_FragColor=vec4(tint, e*pow(clamp(1.-u.y,0.,1.),1.6)*smoothstep(0.,.06,u.y)*power); }' });
export const beam = (group, mat, A, B, dir, long) => { const d = dir.clone().normalize().multiplyScalar(long), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A.toArray(), ...B.toArray(), ...B.clone().add(d).toArray(), ...A.clone().add(d).toArray()], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(g, mat); m.renderOrder = 4; group.add(m); return m; };
// Smoke: a ball drawn with this is thick in the middle and fades to nothing at its edge.
export const smokePaint = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color() }, power: { value: 0.16 } }, vertexShader: 'varying vec3 n, v; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-q.xyz; gl_Position=projectionMatrix*q; }', fragmentShader: 'varying vec3 n, v; uniform vec3 tint; uniform float power; void main(){ float k=max(0.,dot(normalize(n),normalize(v))); gl_FragColor=vec4(tint, k*k*k*power); }' });
export const SUN = { dawn: ['#ffcf9c', 0.1], day: ['#f4f1e4', 0.075], sunset: ['#ffb070', 0.11], night: ['#8fa8ff', 0.035] };

// A picture of the person's own for a banner: draw(image or null) is called once it has loaded.
export function ownPicture(draw) { let want = '', dead = false; return { show(src) { if (src === want) return; want = src; draw(null); if (!src) return; const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => { if (!dead && want === src) draw(img); }; img.onerror = () => console.warn('banner picture not loaded'); img.src = src; }, stop() { dead = true; } }; }
export const freeAll = (group, mats, textures) => { group.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); o.isInstancedMesh && o.dispose(); }); textures.forEach((t) => t.dispose()); Object.values(mats).forEach((m) => m.dispose()); };
