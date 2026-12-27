import * as THREE from 'three';

// The light characters are seen in: a gentle warm lamp in front, a soft lilac one that fills the shadows, and quieter ones behind
// that draw an edge round them. → the lamp that casts shadows
export function studioLights(scene, { env = 0.5 } = {}) {
  scene.environmentIntensity = env;
  const lamp = (color, power, at) => { const l = new THREE.DirectionalLight(color, power); l.position.set(...at); scene.add(l); return l; };
  scene.add(new THREE.HemisphereLight('#fff3ea', '#9a86a8', 0.85));
  const key = lamp('#ffeadb', 1.75, [1.7, 3.1, 4]); lamp('#dcd6ff', 0.7, [-3.2, 1.6, 3]); lamp('#fff4ea', 1.7, [-2.4, 3.2, -3.4]); lamp('#ffdcee', 0.8, [3, 2, -3]);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.012; key.shadow.bias = -0.0004; key.shadow.radius = 7; key.shadow.intensity = 0.72;
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.6 }); return key;
}

// A dreamy backdrop: dusk going from lilac to a warm glow at the ground, with soft lights out of focus
let drop = null;
export function backdrop() {
  if (drop) return drop; const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 768);
  [[0, '#3b3566'], [0.42, '#7a6aa8'], [0.68, '#c79bb8'], [0.86, '#e9bfa8'], [1, '#b98fa0']].forEach(([t, k]) => g.addColorStop(t, k)); x.fillStyle = g; x.fillRect(0, 0, 1024, 768);
  const glow = (u, v, r, k, a) => { const q = x.createRadialGradient(u, v, 0, u, v, r); q.addColorStop(0, k); q.addColorStop(0.7, k); q.addColorStop(1, 'rgba(255,255,255,0)'); x.globalAlpha = a; x.fillStyle = q; x.beginPath(); x.arc(u, v, r, 0, 7); x.fill(); };
  const halo = x.createRadialGradient(512, 430, 20, 512, 430, 430); halo.addColorStop(0, 'rgba(255,236,214,.5)'); halo.addColorStop(1, 'rgba(255,236,214,0)'); x.fillStyle = halo; x.fillRect(0, 0, 1024, 768);
  let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 34; i++) glow(r() * 1024, 90 + r() * 560, 8 + r() * 34, ['#ffe9c9', '#ffd3ea', '#d8d2ff', '#ffffff'][i % 4], 0.05 + r() * 0.11);
  x.globalAlpha = 1; drop = new THREE.CanvasTexture(c); drop.colorSpace = THREE.SRGBColorSpace; return drop;
}
