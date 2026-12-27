import * as THREE from 'three';
import { WAVE_PARS, newWaters, waveCalm } from '@/lib/landscape/waterLook';
import { GAIN } from './seaColour';

// The sea of a whole planet: one ball about the spot being looked at. Its rings lie close together there and ever wider
// further off, so the water is as fine from a boat as it is round from space. It carries the colours painted on the globe,
// and near the eye the same waves as the 3D map.
//   size: the planet's radius in the scene · metre: a real metre there
export function createSea({ size, metre, colour }) {
  const around = 160, rings = [0]; for (let a = 4e-7; a < Math.PI; a += Math.min(a * 0.13, 0.028)) rings.push(a); rings.push(Math.PI);
  const n = rings.length * (around + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), flat = new Float32Array(n * 2), idx = [];
  rings.forEach((a, i) => { const s = Math.sin(a), c = Math.cos(a), low = -2 * Math.sin(a / 2) ** 2; for (let j = 0; j <= around; j++) { const t = ((j % around) / around) * Math.PI * 2, x = Math.cos(t), z = Math.sin(t), k = i * (around + 1) + j; pos.set([s * x * size, low * size, s * z * size], k * 3); nor.set([s * x, c, s * z], k * 3); flat.set([a * x * size, a * z * size], k * 2); if (i && j) { const q = k - around - 1; idx.push(q - 1, q, k - 1, q, k, k - 1); } } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('level', new THREE.BufferAttribute(flat, 2)); geo.setIndex(idx);
  const tex = new THREE.CanvasTexture(colour.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4;
  const waters = newWaters(metre), own = { seaMap: { value: tex }, seaGlobe: { value: new THREE.Matrix3() }, seaTurn: { value: new THREE.Vector2(1, 0) }, seaGain: { value: new THREE.Vector3(...GAIN) }, waveDot: { value: 1e6 }, waveWide: { value: new THREE.Vector3() }, waveFine: { value: new THREE.Vector3() }, pools: { value: Array.from({ length: 12 }, () => new THREE.Vector3(0, 0, -1)) } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 60 }); // (whatever lies on the water shows)
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, waters, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 level; varying vec2 vLevel; varying vec3 vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLevel = level; vOut = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vLevel; varying vec3 vOut; uniform sampler2D seaMap; uniform mat3 seaGlobe; uniform vec2 seaTurn; uniform vec3 seaGain, pools[12];\n${WAVE_PARS}`)
      .replace('#include <map_fragment>', `for (int n = 0; n < 12; n++) if (distance(vLevel, pools[n].xy) < pools[n].z) discard; // (the hollows of towns under the sea)
vec3 way = normalize(seaGlobe * vOut); float dots = max(length(dFdx(vOut)), length(dFdy(vOut))) * ${(1024 / (Math.PI * 2)).toFixed(3)};
diffuseColor.rgb = textureLod(seaMap, vec2(.5 - atan(way.z, way.x) / 6.2831853, .5 + asin(clamp(way.y, -1., 1.)) / 3.14159265), max(0., log2(max(dots, 1e-6)))).rgb * seaGain;
vec2 seaAt = vec2(vLevel.x * seaTurn.x - vLevel.y * seaTurn.y, vLevel.x * seaTurn.y + vLevel.y * seaTurn.x);
diffuseColor.rgb = waterHue(diffuseColor.rgb, seaAt, length(vViewPosition), 1e4, 0.); waveLean.xz = vec2(waveLean.x * seaTurn.x + waveLean.z * seaTurn.y, waveLean.z * seaTurn.x - waveLean.x * seaTurn.y); ${waveCalm('vNormal')}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - (viewMatrix * vec4(waveLean, 0.)).xyz);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= vec3(.2, .34, .5); // sunlight on water stays blue, not grey')
      .replace('#include <opaque_fragment>', '#if NUM_DIR_LIGHTS > 0\noutgoingLight = waterShine(outgoingLight, normal, normalize(vViewPosition), directionalLights[0].direction, directionalLights[0].color);\n#endif\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'worldsea';
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = -10;
  // The waves stay where they are as you move over them: how far the focus has gone, and how far you have turned since.
  let turn = 0, x = 0, z = 0; const PART = 1 / 16, part = (v) => v - Math.floor(v / PART) * PART;
  const seat = () => { own.waveWide.value.set(x % 64, 0, z % 64); own.waveFine.value.set(part(x), 0, part(z)); own.seaTurn.value.set(Math.cos(turn), Math.sin(turn)); }; seat();
  return {
    mesh, waters, own, repaint() { tex.needsUpdate = true; },
    // right, back: the step, in radii, as it lies in the view; by: how far the view turned
    moved(right, back, by) { const c = Math.cos(turn), s = Math.sin(turn); x += (right * c - back * s) * size; z += (right * s + back * c) * size; turn += by; seat(); },
    dispose() { geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}
