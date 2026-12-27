import * as THREE from 'three';
import { bendAt } from './place';

// Presses the 3D model of a landmass (see landscape/tableMap), which is flat, onto the planet. The model itself stays
// as it is, on its table, with its own camera; only where each corner is drawn changes. (As `bent` in place.js.)
//   bendAxes: from the table camera's view to the table · bendFrom: the focus in that view
//   bendView, bendTo: from there into the view of the camera over the planet
const U = {
  bendOn: { value: 0 }, bendAxes: { value: new THREE.Matrix3() }, bendView: { value: new THREE.Matrix3() }, bendFix: { value: new THREE.Vector3(1, 0, 1) }, bendFrom: { value: new THREE.Vector3() }, bendTo: { value: new THREE.Vector3() },
  bendSpot: { value: new THREE.Vector4() }, bendSize: { value: new THREE.Vector3(1, 1, 1) },
};
const PARS = `uniform float bendOn; uniform mat3 bendAxes, bendView; uniform vec3 bendFix, bendFrom, bendTo, bendSize; uniform vec4 bendSpot; // bendSpot: where the focus is on the map's plane, and how far that is from the middle of the ball · bendSize: the planet's radius in table units, how tall, how large here
vec3 bendUp = vec3(0., 1., 0.);
vec3 bentAt(vec3 v) {
  vec3 t = bendAxes * (v - bendFrom); vec2 a = vec2(bendFix.x * t.x + bendFix.y * t.z, bendFix.y * t.x + bendFix.z * t.z) / bendSize.x, q = bendSpot.xy + a; float h = t.y * bendSize.y / bendSize.x;
  float n = sqrt(1. + dot(q, q)), d = -(2. * dot(bendSpot.xy, a) + dot(a, a)) / (n * bendSpot.z * (n + bendSpot.z)); bendUp = vec3(q.x, 1., q.y) / n;
  return bendView * (vec3(a.x, 0., a.y) / n + vec3(bendSpot.x, 1., bendSpot.y) * d + bendUp * h) * bendSize.x / bendSize.z + bendTo;
}
vec3 bentWay(vec3 way) { vec3 n = bendAxes * way, k = bendUp + vec3(0., 1., 0.); return bendView * (n - k * dot(n, k) / (1. + bendUp.y) + bendUp * 2. * n.y); }
`;
const UP = '(viewMatrix * vec4(0., 1., 0., 0.)).xyz'; // straight up, as the water lies
const weave = (s) => {
  if (!s.includes('#include <project_vertex>')) return `${PARS}\n${s.replace(/void\s+main\s*\(\s*(void)?\s*\)/, 'void flatMain()')}\nvoid main() { flatMain(); if (bendOn > .5) gl_Position = projectionMatrix * vec4(bentAt(vec3(gl_Position.x / projectionMatrix[0][0], gl_Position.y / projectionMatrix[1][1], -gl_Position.w)), 1.); }`; // (one that finds its own way to the screen)
  const lit = s.includes('#include <normal_pars_vertex>') ? '\n#ifndef FLAT_SHADED\nvNormal = bentWay(vNormal);\n#endif' : '';
  return `${PARS}\n${s.replace('#include <project_vertex>', `#include <project_vertex>\nif (bendOn > .5) { mvPosition.xyz = bentAt(mvPosition.xyz); gl_Position = projectionMatrix * mvPosition;${lit}\n}`)}`;
};

function bendable(m) {
  if (!m || m.isMeshDepthMaterial || m.isMeshDistanceMaterial || m.isRawShaderMaterial || m.onBeforeCompile?.bent) return;
  const first = m.onBeforeCompile, was = m.customProgramCacheKey, plain = was === THREE.Material.prototype.customProgramCacheKey, sig = plain ? first.toString() : '';
  const f = (s, r) => { first.call(m, s, r); Object.assign(s.uniforms, U); s.vertexShader = weave(s.vertexShader);
    if (s.fragmentShader.includes(UP)) { s.fragmentShader = `varying vec3 vBentUp;\n${s.fragmentShader.replaceAll(UP, 'vBentUp')}`; s.vertexShader = `varying vec3 vBentUp;\n${s.vertexShader.replace('mvPosition.xyz = bentAt(mvPosition.xyz);', `mvPosition.xyz = bentAt(mvPosition.xyz); vBentUp = bentWay(${UP});`).replace('if (bendOn > .5) {', `vBentUp = ${UP};\nif (bendOn > .5) {`)}`; } }; f.bent = true; if (first.yearly) f.yearly = true;
  m.onBeforeCompile = f; m.customProgramCacheKey = () => `${plain ? sig : was.call(m)}|bent`; m.needsUpdate = true;
}
// Everything there is on a table by now; cheap enough to ask each time something was added
export function bendAll(group) { group.traverse((o) => { if (o.material) { if (Array.isArray(o.material)) o.material.forEach(bendable); else bendable(o.material); } }); }

// While `draw` runs, tables lie on the planet; anywhere else (a room, the 3D map, a shadow) the same materials draw as ever.
export function whileBent(draw) { U.bendOn.value = 1; try { draw(); } finally { U.bendOn.value = 0; } }

// The table's camera, standing over its table as `camera` stands over the planet; → the numbers of place.bendAt, with `unit`: table units in a unit of the planet's scene
//   size: the planet's radius in its own scene · raise: how high the whole landmass floats, in radii
const V = new THREE.Vector3(), M = new THREE.Matrix4(), A = new THREE.Matrix4();
export function standOver(table, camera, seat, F, H, even, size, raise = 0) {
  const b = bendAt(seat, F, H, even), [hx, hz] = b.ahead, unit = seat.rho / (b.s * size);
  // the focus' own ways on the table: right, up, back
  M.set(-hz, 0, -hx, 0, 0, 1, 0, 0, hx, 0, -hz, 0, 0, 0, 0, 1); table.quaternion.setFromRotationMatrix(M).multiply(camera.quaternion);
  V.copy(camera.position).multiplyScalar(unit).applyMatrix4(M); table.position.set(b.x + V.x, V.y - (raise * seat.rho) / b.s, b.z + V.z); table.updateMatrixWorld(); A.copy(table.matrixWorldInverse);
  U.bendAxes.value.setFromMatrix4(table.matrixWorld); U.bendFrom.value.set(b.x, 0, b.z).applyMatrix4(A); U.bendFix.value.fromArray(b.fix); U.bendSpot.value.set(b.qx, b.qz, b.n, 0); U.bendSize.value.set(seat.rho, b.tall, b.s);
  // the table's ways, as the camera over the planet sees them
  const r = [H[1] * F[2] - H[2] * F[1], H[2] * F[0] - H[0] * F[2], H[0] * F[1] - H[1] * F[0]], on = (v) => [v[0] * r[0] + v[1] * r[1] + v[2] * r[2], v[0] * F[0] + v[1] * F[1] + v[2] * F[2], -(v[0] * H[0] + v[1] * H[1] + v[2] * H[2])], x = on(seat.X), y = on(seat.C), z = on(seat.Z);
  M.fromArray([...x, 0, ...y, 0, ...z, 0, 0, 0, 0, 1]); A.extractRotation(camera.matrixWorldInverse).multiply(M); U.bendView.value.setFromMatrix4(A);
  U.bendTo.value.set(0, raise * size, 0).applyMatrix4(camera.matrixWorldInverse).multiplyScalar(unit);
  // the same picture of the same things, counted in the table's units
  table.near = camera.near * unit; table.far = camera.far * unit; table.fov = camera.fov; table.aspect = camera.aspect; table.updateProjectionMatrix(); return Object.assign(b, { unit });
}
