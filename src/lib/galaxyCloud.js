import * as THREE from 'three';

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 3D hash noise for filamentary structure
function hash3(x, y, z) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise3D(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);
  const a = hash3(xi, yi, zi);
  const b = hash3(xi + 1, yi, zi);
  const c = hash3(xi, yi + 1, zi);
  const d = hash3(xi + 1, yi + 1, zi);
  const e = hash3(xi, yi, zi + 1);
  const f = hash3(xi + 1, yi, zi + 1);
  const g = hash3(xi, yi + 1, zi + 1);
  const h = hash3(xi + 1, yi + 1, zi + 1);
  return (
    a * (1 - u) * (1 - v) * (1 - w) + b * u * (1 - v) * (1 - w) +
    c * (1 - u) * v * (1 - w) + d * u * v * (1 - w) +
    e * (1 - u) * (1 - v) * w + f * u * (1 - v) * w +
    g * (1 - u) * v * w + h * u * v * w
  );
}

function fbm3D(x, y, z, octaves = 4) {
  let value = 0, amplitude = 0.5, frequency = 1;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * noise3D(x * frequency, y * frequency, z * frequency);
    amplitude *= 0.5;
    frequency *= 2;
  }
  return value;
}

// === PARTICLE TEXTURES ===

function createParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.2, 'rgba(255,255,255,0.7)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.25)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

// Gaseous wispy texture — irregular, elongated, with internal structure
function createGaseousTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  // Multiple overlapping soft blobs at varying positions for irregular shape
  for (let i = 0; i < 8; i++) {
    const cx = 128 + (Math.random() - 0.5) * 60;
    const cy = 128 + (Math.random() - 0.5) * 60;
    const rad = 50 + Math.random() * 50;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.4)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.2)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.05)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

// Diffraction spike star — bright core + cross-shaped spikes (like Hubble photos)
function createDiffractionStarTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Core glow
  const core = ctx.createRadialGradient(64, 64, 0, 64, 64, 20);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.3, 'rgba(255,255,255,0.8)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, 128, 128);

  // Diffraction spikes — two crossing lines (Hubble-style cross)
  ctx.save();
  ctx.translate(64, 64);
  for (let angle = 0; angle < 2; angle++) {
    ctx.rotate(Math.PI / 2);
    const spikeGrad = ctx.createLinearGradient(0, -60, 0, 60);
    spikeGrad.addColorStop(0, 'rgba(255,255,255,0)');
    spikeGrad.addColorStop(0.45, 'rgba(255,255,255,0)');
    spikeGrad.addColorStop(0.5, 'rgba(255,255,255,0.7)');
    spikeGrad.addColorStop(0.55, 'rgba(255,255,255,0)');
    spikeGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = spikeGrad;
    ctx.fillRect(-60, -3, 120, 6);
  }
  ctx.restore();

  return new THREE.CanvasTexture(canvas);
}

// Soft radial glow texture for emission halos (sphere-mapped)
function createGlowTexture(innerColor, outerColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.4, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

let sharedParticleTexture = null;
let sharedGaseousTexture = null;
let sharedDiffractionStarTexture = null;

function getTextures() {
  if (!sharedParticleTexture) sharedParticleTexture = createParticleTexture();
  if (!sharedGaseousTexture) sharedGaseousTexture = createGaseousTexture();
  if (!sharedDiffractionStarTexture) sharedDiffractionStarTexture = createDiffractionStarTexture();
  return { sharedParticleTexture, sharedGaseousTexture, sharedDiffractionStarTexture };
}

// === GALAXY GAS CLOUD (for galaxy objects) ===

export function createGasCloud(primaryColor, secondaryColor, size, density, turbulence, seedStr) {
  const group = new THREE.Group();
  const seed = (seedStr || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0) || 42;
  const rng = mulberry32(seed);
  const safeSize = Math.max(5, size);
  const safeDensity = Math.max(0.05, density);
  const safeTurb = Math.max(0, turbulence);

  const { sharedParticleTexture: particleTex } = getTextures();

  // Multi-layer gas cloud with filamentary noise displacement
  const layerCount = 3;
  for (let li = 0; li < layerCount; li++) {
    const layerRadius = safeSize * (1 - li * 0.15);
    const particleCount = Math.floor((800 * safeDensity) / (li + 1));
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const c1 = new THREE.Color(primaryColor || '#7C3AED');
    const c2 = new THREE.Color(secondaryColor || '#1E1B4B');

    for (let i = 0; i < particleCount; i++) {
      const r = Math.pow(rng(), 0.4) * layerRadius;
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const flatten = 0.3 - li * 0.05;

      // Filamentary displacement using 3D noise
      const fnx = fbm3D(
        Math.sin(theta) * 3 + li,
        Math.cos(phi) * 3,
        Math.cos(theta) * 3 + li,
        3
      );
      const fny = fbm3D(
        Math.sin(theta) * 3 + li + 10,
        Math.cos(phi) * 3 + 10,
        Math.sin(phi) * 3,
        3
      );
      const disp = (fnx - 0.5) * safeTurb * safeSize * 0.5;
      const dispY = (fny - 0.5) * safeTurb * safeSize * 0.3;

      const nx = (rng() - 0.5) * safeTurb * safeSize * 0.2;
      const ny = (rng() - 0.5) * safeTurb * safeSize * 0.15;
      const nz = (rng() - 0.5) * safeTurb * safeSize * 0.2;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta) + disp + nx;
      positions[i * 3 + 1] = r * Math.cos(phi) * flatten + dispY + ny;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) + disp + nz;

      const distFactor = r / safeSize;
      const blend = rng() * 0.3 + distFactor * 0.7;
      const color = c1.clone().lerp(c2, blend);
      const centerFade = distFactor < 0.25 ? distFactor / 0.25 : 1.0;
      const brightness = 0.5 + fnx * 0.8;
      colors[i * 3] = color.r * centerFade * brightness;
      colors[i * 3 + 1] = color.g * centerFade * brightness;
      colors[i * 3 + 2] = color.b * centerFade * brightness;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: Math.max(2, safeSize * (0.06 + li * 0.02)),
      map: particleTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.45 - li * 0.1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });

    group.add(new THREE.Points(geometry, material));
  }

  // Central glow
  const glowGeo = new THREE.SphereGeometry(safeSize * 0.15, 32, 32);
  const glowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(primaryColor || '#7C3AED'),
    transparent: true,
    opacity: 0.08,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(glowGeo, glowMat));

  // Outer glow
  const outerGlowGeo = new THREE.SphereGeometry(safeSize * 0.35, 32, 32);
  const outerGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(secondaryColor || '#1E1B4B'),
    transparent: true,
    opacity: 0.1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(outerGlowGeo, outerGlowMat));

  group.userData.isGasCloud = true;
  return group;
}

// === NEBULA RENDERER ===
// Based on real nebula morphology (NASA reference):
// - Filamentary structure from 3D noise fields (not smooth spheres)
// - Pillars / dust columns (Pillars of Creation style)
// - Ionization color zones: hot core (white/blue) → OIII (teal/green) → H-alpha (red/pink) → dim outer
// - Bright embedded stars with diffraction spikes
// - Dust knots / dark lanes
// - Translucent gas — stars visible through the cloud

export function createNebulaCloud(config, size, seedStr) {
  const group = new THREE.Group();
  const seed = (seedStr || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0) || 77;
  const rng = mulberry32(seed);
  const safeSize = Math.max(2, size);

  const { sharedParticleTexture: particleTex, sharedGaseousTexture: gaseousTex, sharedDiffractionStarTexture: starTex } = getTextures();

  const colors = config?.colors || ['#FF4422', '#AA2200', '#FFAA44'];
  const c1 = new THREE.Color(colors[0]); // primary (H-alpha red)
  const c2 = new THREE.Color(colors[1] || colors[0]); // dark edge
  const c3 = new THREE.Color(colors[2] || colors[0]); // mid (OIII zone)
  const accentColor = new THREE.Color(config?.accent || '#FFFFFF');
  const presetName = config?.name || '';

  // Morphology detection
  const isDark = presetName.toLowerCase().includes('dark');
  const isRing = presetName.toLowerCase().includes('ring');
  const isBipolar = presetName.toLowerCase().includes('bipolar');
  const isSupernova = presetName.toLowerCase().includes('supernova');
  const isProto = presetName.toLowerCase().includes('protoplanetary');
  const isEmission = presetName.toLowerCase().includes('emission');
  const isReflection = presetName.toLowerCase().includes('reflection');

  const blendMode = isDark ? THREE.NormalBlending : THREE.AdditiveBlending;
  const baseOpacity = isDark ? 0.7 : 0.55;

  let morphology = 'cloud';
  if (isRing) morphology = 'ring';
  else if (isBipolar) morphology = 'bipolar';
  else if (isProto) morphology = 'disk';

  // Noise scale for filamentary structure — controls how wispy/structured the gas is
  const noiseScale = 2.5 / safeSize;
  const filamentStrength = isSupernova ? 0.9 : isEmission ? 0.7 : 0.5;

  // --- HELPER: Ionization zone color ---
  // distFactor: 0 = center, 1 = edge
  // Real nebulae have layered colors: hot white/blue core → OIII green-teal → H-alpha red → dim
  function getZoneColor(distFactor, noiseVal) {
    let color;
    if (distFactor < 0.15) {
      // Hot core — bright accent (white/blue)
      color = accentColor.clone().lerp(c3, distFactor / 0.15 * 0.5);
    } else if (distFactor < 0.35) {
      // OIII zone — transition from accent to mid color
      color = accentColor.clone().lerp(c3, (distFactor - 0.15) / 0.2);
    } else if (distFactor < 0.65) {
      // H-alpha zone — primary color
      color = c3.clone().lerp(c1, (distFactor - 0.35) / 0.3);
    } else {
      // Outer dim zone — fade to dark edge
      color = c1.clone().lerp(c2, (distFactor - 0.65) / 0.35);
    }
    // Noise modulates brightness — creates wispy light/dark variation
    const noiseBoost = 0.5 + noiseVal * 1.0;
    return color.multiplyScalar(noiseBoost);
  }

  // --- MULTI-LAYER FILAMENTARY PARTICLE CLOUDS ---
  const layerCount = isSupernova ? 4 : 3;
  const layers = [];
  for (let li = 0; li < layerCount; li++) {
    const layerRadius = safeSize * (1 - li * 0.2);
    const flatten = morphology === 'disk' ? 0.12 : morphology === 'bipolar' ? 0.35 : 0.65 - li * 0.1;
    layers.push({
      count: Math.floor(900 / (li + 1)),
      radius: layerRadius,
      flatten,
      spread: 0.9 - li * 0.12,
      size: safeSize * (0.08 + li * 0.03),
      opacity: baseOpacity * (1 - li * 0.15),
      turb: isSupernova ? 1.3 : 0.7 + li * 0.15,
      texture: li === 0 ? gaseousTex : particleTex,
    });
  }

  layers.forEach((layer, layerIdx) => {
    const positions = new Float32Array(layer.count * 3);
    const vertexColors = new Float32Array(layer.count * 3);

    for (let i = 0; i < layer.count; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);

      let r, px, py, pz;

      if (morphology === 'ring') {
        // Planetary nebula: shell concentrated at a specific radius
        r = layer.radius * (0.82 + rng() * 0.22);
        px = r * Math.sin(phi) * Math.cos(theta);
        py = r * Math.cos(phi) * layer.flatten;
        pz = r * Math.sin(phi) * Math.sin(theta);
      } else if (morphology === 'bipolar') {
        // Bipolar: two lobes along Y axis (hourglass)
        const lobe = rng() > 0.5 ? 1 : -1;
        const tube = Math.pow(rng(), 0.4) * layer.radius;
        const waist = 1 - Math.abs(tube / layer.radius);
        px = tube * Math.cos(theta) * waist * 0.6;
        py = lobe * tube * 1.2;
        pz = tube * Math.sin(theta) * waist * 0.6;
        r = Math.sqrt(px * px + py * py + pz * pz);
      } else if (morphology === 'disk') {
        // Protoplanetary: flat disk
        r = Math.pow(rng(), 0.4) * layer.radius;
        px = r * Math.cos(theta);
        py = (rng() - 0.5) * safeSize * 0.06;
        pz = r * Math.sin(theta);
      } else {
        // Irregular cloud with filamentary noise
        // Use 3D noise to create filamentary density variations
        const baseR = Math.pow(rng(), 0.5) * layer.radius;
        const filamentNoise = fbm3D(
          Math.sin(theta) * 4 + layerIdx * 2,
          Math.cos(phi) * 4,
          Math.sin(phi) * 4 + layerIdx * 3,
          4
        );
        r = baseR * (1 + (filamentNoise - 0.5) * filamentStrength * 2 * layer.spread);
        px = r * Math.sin(phi) * Math.cos(theta);
        py = r * Math.cos(phi) * layer.flatten;
        pz = r * Math.sin(phi) * Math.sin(theta);
      }

      // Additional turbulent displacement for wispy irregularity
      const turb = layer.turb;
      const turbNoiseX = fbm3D(px * noiseScale + 100, py * noiseScale, pz * noiseScale, 3);
      const turbNoiseY = fbm3D(px * noiseScale, py * noiseScale + 100, pz * noiseScale, 3);
      const turbNoiseZ = fbm3D(px * noiseScale, py * noiseScale, pz * noiseScale + 100, 3);

      px += (turbNoiseX - 0.5) * safeSize * turb * 0.5;
      py += (turbNoiseY - 0.5) * safeSize * turb * 0.3 * layer.flatten;
      pz += (turbNoiseZ - 0.5) * safeSize * turb * 0.5;

      positions[i * 3] = px;
      positions[i * 3 + 1] = py;
      positions[i * 3 + 2] = pz;

      const distFactor = Math.min(1, r / layer.radius);
      const structuralNoise = fbm3D(px * noiseScale * 2, py * noiseScale * 2, pz * noiseScale * 2, 3);

      let color = getZoneColor(distFactor, structuralNoise);
      if (isDark) color.multiplyScalar(0.12);

      // Per-particle brightness variation — emission knots and dim regions
      const brightnessVar = 0.5 + rng() * 0.7;
      const radialFade = 1.0 - Math.pow(distFactor, 2) * 0.3;
      const finalMul = brightnessVar * radialFade;
      vertexColors[i * 3] = color.r * finalMul;
      vertexColors[i * 3 + 1] = color.g * finalMul;
      vertexColors[i * 3 + 2] = color.b * finalMul;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(vertexColors, 3));

    const mat = new THREE.PointsMaterial({
      size: layer.size,
      map: layer.texture,
      vertexColors: true,
      transparent: true,
      opacity: layer.opacity,
      depthWrite: false,
      blending: blendMode,
      sizeAttenuation: true,
    });

    const points = new THREE.Points(geo, mat);
    points.userData.isNebulaLayer = true;
    group.add(points);
  });

  // --- DUST PILLARS (Pillars of Creation style) ---
  // Tall columnar structures of dense dust, characteristic of star-forming regions
  if ((isEmission || isReflection) && morphology === 'cloud') {
    const pillarCount = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < pillarCount; p++) {
      const pillarAngle = (p / pillarCount) * Math.PI * 2 + rng() * 0.5;
      const pillarDist = safeSize * (0.3 + rng() * 0.3);
      const pillarHeight = safeSize * (0.3 + rng() * 0.4);
      const pillarRadius = safeSize * (0.08 + rng() * 0.06);
      const pillarTilt = (rng() - 0.5) * 0.4;

      const pCount = 250;
      const pPos = new Float32Array(pCount * 3);
      const pCol = new Float32Array(pCount * 3);

      for (let i = 0; i < pCount; i++) {
        // Distribute in a column shape
        const h = Math.pow(rng(), 0.6); // height along pillar
        const angle = rng() * Math.PI * 2;
        const rad = pillarRadius * (1 - h * 0.3) * (0.5 + rng() * 0.5);

        const localX = Math.cos(angle) * rad;
        const localY = h * pillarHeight - pillarHeight * 0.5;
        const localZ = Math.sin(angle) * rad;

        // Position pillar around the nebula
        const cosA = Math.cos(pillarAngle);
        const sinA = Math.sin(pillarAngle);
        pPos[i * 3] = cosA * pillarDist + localX * cosA - localZ * sinA + localY * Math.sin(pillarTilt) * sinA;
        pPos[i * 3 + 1] = localY * Math.cos(pillarTilt) + (rng() - 0.5) * safeSize * 0.05;
        pPos[i * 3 + 2] = sinA * pillarDist + localX * sinA + localZ * cosA + localY * Math.sin(pillarTilt) * cosA;

        // Color: dusty mid-tone, slightly lit at top (star-facing)
        const topFactor = h;
        const dustColor = c1.clone().lerp(c2, 0.6 - topFactor * 0.3);
        const lit = 0.3 + topFactor * 0.6;
        pCol[i * 3] = dustColor.r * lit;
        pCol[i * 3 + 1] = dustColor.g * lit;
        pCol[i * 3 + 2] = dustColor.b * lit;
      }

      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
      const pMat = new THREE.PointsMaterial({
        size: safeSize * 0.06,
        map: gaseousTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      });
      const pPoints = new THREE.Points(pGeo, pMat);
      pPoints.userData.isNebulaLayer = true;
      group.add(pPoints);
    }
  }

  // --- DUST KNOTS / DARK LANES ---
  // Dense opaque clumps scattered through the cloud — silhouetted dust
  if (!isDark) {
    const knotCount = 4 + Math.floor(rng() * 4);
    for (let k = 0; k < knotCount; k++) {
      const kAngle = rng() * Math.PI * 2;
      const kPhi = Math.acos(2 * rng() - 1);
      const kDist = safeSize * (0.2 + rng() * 0.5);
      const kx = kDist * Math.sin(kPhi) * Math.cos(kAngle);
      const ky = kDist * Math.cos(kPhi) * 0.6;
      const kz = kDist * Math.sin(kPhi) * Math.sin(kAngle);
      const knotSize = safeSize * (0.04 + rng() * 0.06);

      const knotGeo = new THREE.SphereGeometry(knotSize, 16, 16);
      const knotMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x000000),
        transparent: true,
        opacity: 0.35 + rng() * 0.2,
        blending: THREE.NormalBlending,
        depthWrite: false,
      });
      const knot = new THREE.Mesh(knotGeo, knotMat);
      knot.position.set(kx, ky, kz);
      knot.userData.isNebulaLayer = true;
      group.add(knot);
    }
  }

  // --- EMBEDDED BRIGHT STARS WITH DIFFRACTION SPIKES ---
  // Young hot stars born in the nebula — with Hubble-style diffraction spikes
  const starCount = isDark ? 2 : Math.floor(12 + rng() * 8);
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = Math.pow(rng(), 0.7) * safeSize * 0.8;
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi) * 0.7;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    if (isSupernova) {
      starColors[i * 3] = 0.6 + rng() * 0.3;
      starColors[i * 3 + 1] = 0.8 + rng() * 0.2;
      starColors[i * 3 + 2] = 1.0;
    } else {
      const tint = rng();
      starColors[i * 3] = Math.min(1, accentColor.r + tint * 0.2);
      starColors[i * 3 + 1] = Math.min(1, accentColor.g + tint * 0.15);
      starColors[i * 3 + 2] = Math.min(1, accentColor.b + 0.1);
    }
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: safeSize * 0.2,
    map: starTex,
    vertexColors: true,
    transparent: true,
    opacity: isDark ? 0.4 : 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(starGeo, starMat));

  // --- CENTRAL IONIZATION GLOW ---
  // Bright emission from the hot core where UV from young stars ionizes the gas
  if (!isDark) {
    const glowTex = createGlowTexture(
      `rgba(${Math.round(accentColor.r * 255)},${Math.round(accentColor.g * 255)},${Math.round(accentColor.b * 255)},0.7)`,
      `rgba(${Math.round(c3.r * 255)},${Math.round(c3.g * 255)},${Math.round(c3.b * 255)},0.15)`
    );
    const glowGeo = new THREE.SphereGeometry(safeSize * 0.3, 32, 32);
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.BackSide,
    });
    glowMat.userData.isNebulaLayer = true;
    group.add(new THREE.Mesh(glowGeo, glowMat));
  }

  // --- DIFFUSE OUTER HALO ---
  // Very large faint cloud wrapping the whole nebula
  if (!isDark) {
    const haloTex = createGlowTexture(
      `rgba(${Math.round(c1.r * 255)},${Math.round(c1.g * 255)},${Math.round(c1.b * 255)},0.12)`,
      `rgba(${Math.round(c2.r * 255)},${Math.round(c2.g * 255)},${Math.round(c2.b * 255)},0.02)`
    );
    const haloGeo = new THREE.SphereGeometry(safeSize * 1.05, 32, 32);
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.BackSide,
    });
    haloMat.userData.isNebulaLayer = true;
    group.add(new THREE.Mesh(haloGeo, haloMat));
  }

  // --- DARK NEBULA: dense absorption core ---
  if (isDark) {
    const darkGeo = new THREE.SphereGeometry(safeSize * 0.4, 32, 32);
    const darkMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#000000'),
      transparent: true,
      opacity: 0.55,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(darkGeo, darkMat));
  }

  group.userData.isGasCloud = true;
  return group;
}