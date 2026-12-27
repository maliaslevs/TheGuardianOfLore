import * as THREE from 'three';

// What comes down about you on a walk: snow, turning leaves, blossom, ash or rain. Each speck
// has its place in a box of air that goes with you, and comes back in at the top once it is down.
const SMALL = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches, KINDS = { // how fast it falls and drifts (metres a second), how large it is (metres), its colours, how much of it there is
  snow: { fall: 1.3, drift: 0.7, size: 0.075, hues: ['#ffffff', '#eef4ff'], many: 1 }, leaves: { fall: 0.8, drift: 1.1, size: 0.11, hues: ['#d98a2b', '#b8471f', '#e0b23c', '#8f3a1c'], many: 0.1, flat: 1 },
  petals: { fall: 0.6, drift: 0.9, size: 0.06, hues: ['#f7cfdc', '#ffe6ee', '#f0aec4'], many: 0.12, flat: 1 }, ash: { fall: 0.5, drift: 0.5, size: 0.045, hues: ['#8d8984', '#5d5a57', '#aaa49d'], many: 0.3 }, rain: { fall: 9, drift: 0.5, size: 0.035, hues: ['#b9cadb'], many: 0.8, long: 13 },
};
// look: of the season (see seasonAt) · spell: whether it snows or rains just now, 0 to 1 · [green, cold]: how the ground here takes the seasons → [what falls, how much of it]
export const fallsWhen = (look, [green, cold], spell = 1) => {
  if (!look?.on) return null; const all = [['ash', look.ash || 0], ['snow', (look.snow || 0) * Math.max(0, Math.min(1, (cold - 0.3) * 3)) * spell], ['rain', (look.wet || 0) * spell], ['leaves', (look.turn || 0) * green], ['petals', (look.bloom || 0) * green * 0.8]].sort((a, b) => b[1] - a[1])[0]; return all[1] > 0.2 ? all : null;
};
// box: how far about you there is any, metres · thick: how much of it there can be · hole: how far from the middle of the scene it is kept out, for the view from a room
export function createFall(scene, { box: BOX = 34, hole = 0, thick = 1 } = {}) {
  const MANY = Math.round((SMALL ? 1500 : 3200) * thick);
  let now = null, t = 0, gust = 1; const u = { t: { value: 0 }, at: { value: new THREE.Vector3() }, much: { value: 0 }, high: { value: 700 }, dim: { value: 1 }, blown: { value: 0 }, slant: { value: 0 }, hole: { value: hole }, ...Object.fromEntries(['fall', 'drift', 'size', 'flat', 'long'].map((k) => [k === 'flat' ? 'thin' : k === 'long' ? 'streak' : k, { value: 0 }])) };
  const g = new THREE.BufferGeometry(), p = new Float32Array(MANY * 3), c = new Float32Array(MANY * 3), n = new Float32Array(MANY); for (let i = 0; i < MANY; i++) { p.set([Math.random() * BOX, Math.random() * BOX, Math.random() * BOX], i * 3); n[i] = i / MANY; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('nth', new THREE.BufferAttribute(n, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 color; attribute float nth; uniform vec3 at; uniform float t, much, high, fall, drift, size, streak, hole, blown; varying vec3 hue; varying float far, spin;
void main() { float r = fract(nth * 57.31), k = nth * 40.; vec3 q = position - at; q.y -= t * fall * (.75 + r * .5); q.xz += vec2(sin(t * .7 + k), cos(t * .53 + k * 1.7)) * drift * .6 + blown * vec2(.5, .22); q = mod(q, ${BOX}.) - ${BOX / 2}.;
  vec4 v = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; float d = length(q); far = (nth < much ? 1. : 0.) * (1. - smoothstep(${BOX / 2 - 5}., ${BOX / 2}., d)) * smoothstep(.35, .9, d); if (hole > 0. && length((modelMatrix * vec4(q, 1.)).xz) < hole) far = 0.; hue = color; spin = t * (1. + r * 2.) + k; gl_PointSize = far > 0. ? max(1.6, high * size * max(1., streak) / max(.3, d)) : 0.; }`,
    fragmentShader: `uniform float thin, streak, dim, slant; varying vec3 hue; varying float far, spin; void main() { if (far <= 0.) discard; vec2 q = gl_PointCoord - .5; if (streak > 1.) { q.x += q.y * slant; q.x *= streak * 1.6; } if (thin > 0.) { float a = spin; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; q.y *= 1.5 + 1.2 * abs(sin(spin * .7)); } float d = length(q); if (d > .5) discard; gl_FragColor = vec4(hue * dim, far * (streak > 1. ? .46 : thin > 0. ? .95 : (1. - smoothstep(.2, .5, d)) * .9));
  #include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
  return {
    // what: from fallsWhen, or null · light: 0 (night) to 1 · wind: 1 is a usual day · → whether anything is falling
    set(what, light = 1, wind = 1) {
      gust = wind; m.visible = !!what; u.dim.value = 0.3 + 0.7 * light; if (!what) { now = null; return false; } const [kind, much] = what, k = KINDS[kind]; u.much.value = Math.min(1, much * k.many); if (kind === now) return true; now = kind; u.fall.value = k.fall; u.drift.value = k.drift; u.size.value = k.size * (hole ? (k.flat ? 1.8 : k.long ? 1 : 1.35) : 1); /* (seen from further off, through a window) */ u.thin.value = k.flat || 0; u.streak.value = k.long || 0;
      const hues = k.hues.map((h) => new THREE.Color(h)); for (let i = 0; i < MANY; i++) { const h = hues[i % hues.length]; c.set([h.r, h.g, h.b], i * 3); } g.attributes.color.needsUpdate = true; return true;
    },
    // high: how many dots a metre is, a metre away · metre: one of them, in units of the scene · along: how far the ground has gone by, on a train
    run(dt, camera, metre, high, along = 0) { if (!m.visible) return; t += dt; u.t.value = t % 4096; u.blown.value = (u.blown.value + dt * u.drift.value * gust) % (BOX * 50);
      const w = camera.matrixWorld.elements; u.slant.value = Math.max(-0.5, Math.min(0.5, (w[0] * 0.5 + w[2] * 0.22) * (gust - 1) * 0.22)); // (rain leans with the wind, as seen from here)
      u.high.value = high; m.position.copy(camera.position); m.scale.setScalar(metre); const { x, y, z } = camera.position, f = (v) => ((v / metre) % BOX + BOX) % BOX; u.at.value.set(f(x), f(y), f(z - along)); },
    dispose() { scene.remove(m); g.dispose(); m.material.dispose(); },
  };
}
