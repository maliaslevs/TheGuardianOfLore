import * as THREE from 'three';

// Soft, glowing accretion disk for black holes: swirling particle dust + lensing glow
// instead of a flat solid ring.

const noRaycast = () => {};

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gradientTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const softDot = () => gradientTexture([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);

function particleLayer({ count, inner, outer, thickness, pointSize, opacity, colorAt, rand, map }) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = Math.pow(rand(), 1.8); // denser toward the hot inner edge
    const r = inner + (outer - inner) * t;
    // Spiral arms + jitter so the dust reads as swirling clouds, not bands
    const arm = Math.floor(rand() * 3) * ((Math.PI * 2) / 3);
    const a = arm + Math.log(r / inner + 1) * 2.4 + (rand() - 0.5) * 1.6;
    const puff = thickness * (0.3 + t * 1.7);
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = (rand() + rand() + rand() - 1.5) * puff;
    pos[i * 3 + 2] = Math.sin(a) * r;
    colorAt(t, rand, c);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    size: pointSize, map, vertexColors: true, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  pts.raycast = noRaycast;
  return pts;
}

export function createBlackHoleDisk(size, diskColor = '#FF8800') {
  const rand = seeded(Math.round(size * 1000) + 7);
  const hot = new THREE.Color('#fff3dc');
  const mid = new THREE.Color(diskColor);
  const cool = mid.clone().multiplyScalar(0.35).lerp(new THREE.Color('#3a1a10'), 0.4);
  const map = softDot();

  const colorAt = (t, r, out) => {
    if (t < 0.25) out.copy(hot).lerp(mid, t / 0.25);
    else out.copy(mid).lerp(cool, (t - 0.25) / 0.75);
    out.multiplyScalar(0.7 + r() * 0.5);
  };

  const group = new THREE.Group();
  group.rotation.x = 0.3;

  // Fine bright dust, then large faint billows for a cloudy volume
  group.add(particleLayer({ count: 2600, inner: size * 1.15, outer: size * 4.2, thickness: size * 0.08, pointSize: size * 0.28, opacity: 0.8, colorAt, rand, map }));
  group.add(particleLayer({ count: 450, inner: size * 1.3, outer: size * 5, thickness: size * 0.18, pointSize: size * 1.3, opacity: 0.18, colorAt, rand, map }));

  // Camera-facing glows: wide halo + soft lensed light hugging the event horizon
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: gradientTexture([[0, 'rgba(255,255,255,0)'], [0.18, 'rgba(255,255,255,0.55)'], [0.4, 'rgba(255,255,255,0.12)'], [1, 'rgba(255,255,255,0)']]),
    color: mid, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.setScalar(size * 7);
  const lens = new THREE.Sprite(new THREE.SpriteMaterial({
    map: gradientTexture([[0, 'rgba(255,255,255,0)'], [0.36, 'rgba(255,255,255,0)'], [0.44, 'rgba(255,245,225,0.9)'], [0.6, 'rgba(255,220,170,0.25)'], [1, 'rgba(255,255,255,0)']]),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  lens.scale.setScalar(size * 2.6);
  halo.raycast = noRaycast;
  lens.raycast = noRaycast;

  const root = new THREE.Group();
  root.add(halo, lens, group);
  return root;
}