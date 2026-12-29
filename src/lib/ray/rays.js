import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { boxes } from './bvh';
import { gather } from './gather';
import { PLUG, takesRays } from './plug';
import { FLAT, LAMPS, OCT, WIDE, blendShader, smoothShader, traceShader } from './shaders';

// Ray tracing, live. For every point of the picture rays are sent to the sun, to a lamp, to wherever light may come from
// and to what is mirrored there; a few each time, gathered over many pictures. Everything in the room then has soft
// shadows, from every lamp, light that comes in at the windows and bounces off the walls, and true reflections.
//   root: the room · scene: where its lights are · sky(): { top, low, ground (colours), k, glow, wide }: the sky out of the windows
export const canTrace = (renderer) => { const gl = renderer.getContext(); return !!gl.drawBuffers && !!renderer.extensions.get('EXT_color_buffer_float') && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096; };
// how fine: how many pictures are laid over one another · SHARES: how wide the rays' own picture is, beside the one on screen
// (sending rays is nearly all the work, gathering them hardly any: so of each four points only one has its turn, and they take turns)
export const LEVELS = [null, { keep: 320 }, { keep: 700 }];
const SHARES = [0.4, 0.5, 0.6, 0.72, 0.86, 1], TURNS = [[0, 0], [1, 1], [1, 0], [0, 1]], NONE = new THREE.MeshBasicMaterial({ visible: false }), noop = () => {}, V = () => new THREE.Vector3();

// what the eye sees: which way it faces, how far off, how rough
function eyeMaterial(m) {
  const g = new THREE.MeshNormalMaterial({ side: m.side, flatShading: !!m.flatShading }), k = { value: 0 }; g.userData.k = k; g.toneMapped = false;
  g.onBeforeCompile = (s) => { s.uniforms.rough = k; s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float rough;\n${OCT}\nvoid main() {`).replace('#ifdef OPAQUE', '#ifdef NEVER_ON').replace('gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );', 'gl_FragColor = vec4( octIn( ( vec4( nonPerturbedNormal, 0. ) * viewMatrix ).xyz ), 1. / gl_FragCoord.w, rough );'); }; g.customProgramCacheKey = () => 'rays-eye'; return g;
}
const flat = (frag, uniforms) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FLAT, fragmentShader: frag, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, blending: THREE.NoBlending });
const breath = (() => { if (typeof MessageChannel === 'undefined') return () => new Promise((f) => setTimeout(f, 0)); const { port1, port2 } = new MessageChannel(), all = []; port1.onmessage = () => all.shift()?.(); return () => new Promise((f) => { all.push(f); port2.postMessage(0); }); })(); // lets the page have a turn
const numbers = (data, per) => { const n = Math.ceil(data.length / 4), h = Math.max(1, Math.ceil(n / WIDE)), full = new Float32Array(WIDE * h * 4); full.set(data); const t = new THREE.DataTexture(full, WIDE, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; t.userData = { per }; return t; };

export function createRays({ renderer, camera, scene, root, sky }) {
  if (!canTrace(renderer)) return null;
  const blank = numbers(new Float32Array(16), 1), quad = new FullScreenQuad(), eyes = new WeakMap(), lists = new WeakMap(), stage = new THREE.Scene();
  const trace = flat(traceShader(), { boxTex: blank, triTex: blank, some: false, eyeTex: null, size: { x: 1, y: 1 }, off: new THREE.Vector2(), eye: camera.matrixWorld, reach: new THREE.Vector2(), count: 0, shine: 15, sunDir: V(), sunHue: V(), sunWide: 0.02, sunGlow: 0, skyTop: V(), skyLow: V(), skyGround: V(), lampN: 0, lampP: Array.from({ length: LAMPS }, () => new THREE.Vector4()), lampC: Array.from({ length: LAMPS }, () => new THREE.Vector4()), airUp: V(), airDown: V(), airFar: 1.3 });
  const blend = flat(blendShader(), { eyeTex: null, wasEye: null, nowA: null, nowB: null, nowC: null, hisA: null, hisB: null, hisN: null, size: { x: 1, y: 1 }, wasSize: new THREE.Vector2(), off: new THREE.Vector2(), eye: camera.matrixWorld, reach: new THREE.Vector2(), was: new THREE.Matrix4(), wasPlace: new THREE.Matrix4(), wasReach: new THREE.Vector2(), most: 32, same: false, afresh: true });
  const smooth = flat(smoothShader(), { eyeTex: null, inA: null, inB: null, inV: null, size: { x: 1, y: 1 }, eye: camera.matrixWorld, reach: new THREE.Vector2(), stride: 1, first: true });
  let level = 0, share = 3, T = null, dead = false, ready = false, mats = [], lights = [], seenAt = -1e9, n = 0, run = 0, due = 0, busy = null, parts = [], leave = new Set(), checked = 0, moving = new Map(), sig = '', tris = 0, tookMs = 0, since = 999, compiled = false, used = 1, open = 0, anew = 9999 /* pictures since the room was last looked at */, tooFine = 9, again = 0, wait = 20000; // used: the more sky there is, the less of it is needed
  const target = (w, h, count, type = THREE.HalfFloatType) => { const t = new THREE.WebGLRenderTarget(w, h, { count, type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: false }); return t; };
  const drop = (t) => { for (const q of [t.eye, t.was, t.now, t.a, t.b, t.s1, t.s2]) q.dispose(); }, free = () => { if (!T) return; drop(T); T = null; PLUG.raysOn.value.set(0, 0, 0, 0); };
  const make = (w, h) => { const eye = () => { const t = target(w, h, 1, THREE.FloatType); t.depthBuffer = true; return t; }; T = { w, h, eye: eye(), was: eye(), now: target(w / 2, h / 2, 3), a: target(w, h, 3), b: target(w, h, 3), s1: target(w, h, 3), s2: target(w, h, 3) }; };
  const pass = (m, to, name) => { quad.material = m; renderer.setRenderTarget(to); api.probe?.begin(name); quad.render(renderer); api.probe?.end(); };

  // ── what there is ──
  const look = () => { // the materials that take their light from the rays, and the lights themselves
    const set = new Set(); lights = []; mats = []; root.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (set.has(m) || !takesRays(m)) continue; set.add(m); mats.push(m); if (!('USE_RAYS' in m.defines)) { m.defines.USE_RAYS = ''; m.needsUpdate = true; } } });
    scene.traverseVisible((o) => { if (o.isLight) lights.push(o); });
  };
  const build = async () => { // all the triangles, a few at a time; then the boxes round them, beside the page
    const mine = {}; busy = mine; due = 0; const t0 = performance.now(); root.updateMatrixWorld(true);
    const it = gather(root, { leave }); let got = null; for (;;) { const t = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t < 5); if (r.done) { got = r.value; break; } await breath(); if (dead || busy !== mine) return; }
    const ask = () => { const seen = new Uint8Array(got.n); for (let i = 0; i < got.n; i++) seen[i] = got.more[i * 3 + 2] & 2; return boxes(got.pos, seen, camera.getWorldPosition(V()).toArray()); };
    let b = got.n ? await ask() : { none: true }; if (!b) { got = yieldAll(gather(root, { leave })); b = await ask(); } if (dead || busy !== mine) return; busy = null;
    parts = got.parts; tris = got.n; trace.uniforms.boxTex.value !== blank && trace.uniforms.boxTex.value.dispose(); trace.uniforms.triTex.value !== blank && trace.uniforms.triTex.value.dispose();
    if (b.none) { trace.uniforms.boxTex.value = trace.uniforms.triTex.value = blank; trace.uniforms.some.value = false; } else {
      const { nodes, order, pos } = b, N = order.length, tri = new Float32Array(N * 12); for (let i = 0; i < N; i++) { const s = order[i] * 9, d = i * 12, q = order[i] * 3; for (let k = 0; k < 3; k++) { tri[d + k] = pos[s + k]; tri[d + 4 + k] = pos[s + 3 + k] - pos[s + k]; tri[d + 8 + k] = pos[s + 6 + k] - pos[s + k]; } tri[d + 3] = got.more[q]; tri[d + 7] = got.more[q + 1]; tri[d + 11] = got.more[q + 2]; }
      trace.uniforms.boxTex.value = numbers(nodes, 4); trace.uniforms.triTex.value = numbers(tri, 3); trace.uniforms.some.value = true;
    }
    used = b.sky < 0.06 ? 1 + (0.06 - b.sky) * 9 : 1 / (1 + Math.max(0, (b.sky || 0) - 0.1) * 7); open = b.sky || 0; if (ready) anew = 0; ready = true; n = Math.min(n, 12); tookMs = performance.now() - t0;
  };
  const yieldAll = (it) => { let r; do r = it.next(); while (!r.done); return r.value; };
  // what has moved: once, and it is found again where it is now; what never keeps still casts no shadow, rather than one that stays behind
  const watch = (now) => { if (now - checked < 700 || busy) return; checked = now; let any = false; for (const p of parts) { const a = p.o.matrixWorld.elements, b = p.m.elements; let off = 0; for (let i = 0; i < 16; i++) off = Math.max(off, Math.abs(a[i] - b[i])); if (off < 0.004) { if (moving.has(p.o)) moving.set(p.o, 0); continue; } any = true; const k = (moving.get(p.o) || 0) + 1; moving.set(p.o, k); if (k > 2) leave.add(p.o); } if (any && !due) due = now + 60; };

  // ── what the eye sees ──
  const eyeOf = (m) => { if (Array.isArray(m)) { let l = lists.get(m); if (!l || l.length !== m.length) lists.set(m, (l = [])); m.forEach((q, i) => { l[i] = eyeOf(q); }); return l; } if (!m || m.visible === false || m.isShaderMaterial || m.colorWrite === false || (m.transparent && m.opacity < 0.95) || m.transmission > 0 || m.blending === THREE.AdditiveBlending || m.isSpriteMaterial) return NONE; let g = eyes.get(m); if (!g || g.side !== m.side) eyes.set(m, (g = eyeMaterial(m))); g.userData.k.value = m.isMeshStandardMaterial ? Math.min(1.9, m.roughness) + (m.metalness > 0.6 ? 2 : 0) : 8; return g; };
  const see = () => {
    const was = [], calls = []; root.traverseVisible((o) => { if (o.isMesh) { was.push(o, o.material); o.material = eyeOf(o.material); if (o.onBeforeRender !== noop && Object.prototype.hasOwnProperty.call(o, 'onBeforeRender')) { calls.push(o, o.onBeforeRender); o.onBeforeRender = noop; } } else if (o.isSprite || o.isPoints || o.isLine) { was.push(o, o.material); o.material = NONE; } });
    const hue = new THREE.Color(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear; renderer.getClearColor(hue); renderer.setClearColor(0, 0); renderer.autoClear = true;
    try { renderer.setRenderTarget(T.eye); renderer.render(root, camera); } finally { for (let i = 0; i < was.length; i += 2) was[i].material = was[i + 1]; for (let i = 0; i < calls.length; i += 2) calls[i].onBeforeRender = calls[i + 1]; renderer.setClearColor(hue, alpha); renderer.autoClear = auto; }
  };
  const at = V(), to = V(), hue = new THREE.Color(); let lastSky = 0;
  const light = () => { // → how much it has changed since it last did: 0 not at all, 0.1 a little, as when the sun moves on
    const u = trace.uniforms, up = u.airUp.value.set(0, 0, 0), down = u.airDown.value.set(0, 0, 0), S = sky?.() || { k: 0 }, near = [], gain = 1 + ((S.gain || 1) - 1) * used; let key = '', jump = 0, sunny = false; PLUG.raysGain.value = 1 + ((S.direct || 1) - 1) * used;
    for (const l of lights) {
      if (l.isDirectionalLight) { if (!l.castShadow || !l.visible || l.intensity <= 0) continue; l.getWorldPosition(at); l.target.getWorldPosition(to); at.sub(to).normalize(); hue.copy(l.color).multiplyScalar(l.intensity * gain); sunny = true; const off = at.distanceTo(u.sunDir.value), more = Math.abs(hue.r + hue.g - u.sunHue.value.x - u.sunHue.value.y) / (hue.r + hue.g + 0.3); if (off > 0.007 || more > 0.02) { u.sunDir.value.copy(at); u.sunHue.value.set(hue.r, hue.g, hue.b); jump = Math.max(jump, off * 4, more); } }
      else if (l.isHemisphereLight) { const k = (l.userData.k !== undefined ? 0.55 : S.k ? 0.3 : 0.75) * l.intensity / Math.PI; up.x += l.color.r * k; up.y += l.color.g * k; up.z += l.color.b * k; down.x += l.groundColor.r * k; down.y += l.groundColor.g * k; down.z += l.groundColor.b * k; key += k.toFixed(2); }
      else if (l.isAmbientLight) { const k = l.intensity / Math.PI; for (const v of [up, down]) { v.x += l.color.r * k; v.y += l.color.g * k; v.z += l.color.b * k; } }
      else if (l.isPointLight && l.visible && l.intensity * (l.color.r + l.color.g + l.color.b) > 0.003) { l.getWorldPosition(at); near.push([l, at.clone(), (l.intensity * (l.color.r + l.color.g + l.color.b)) / (1 + at.distanceToSquared(camera.position) * 0.12)]); }
    }
    const air = (scene.environmentIntensity || 0) * 0.32; up.addScalar(air * 1.15); down.addScalar(air * 0.6);
    if (!sunny && u.sunHue.value.x + u.sunHue.value.y > 0) { u.sunHue.value.set(0, 0, 0); jump = 1; }
    near.sort((a, b) => b[2] - a[2]); u.lampN.value = Math.min(LAMPS, near.length); near.slice(0, LAMPS).forEach(([l, p], i) => { u.lampP.value[i].set(p.x, p.y, p.z, l.distance); u.lampC.value[i].set(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity, l.decay); key += `${p.x.toFixed(1)},${p.z.toFixed(1)}`; });
    const c = (v, q, k) => { if (q) { hue.set(q); v.set(hue.r * k, hue.g * k, hue.b * k); } else v.set(0, 0, 0); }; const k = S.k * used; c(u.skyTop.value, S.top, k); c(u.skyLow.value, S.low, k); c(u.skyGround.value, S.ground, k); u.sunWide.value = S.wide || 0.014; u.sunGlow.value = (S.glow || 0) / gain; const bright = u.skyLow.value.x + u.skyLow.value.y + u.skyTop.value.z + up.x; if (Math.abs(bright - lastSky) > 0.03 * (bright + 0.05)) { jump = Math.max(jump, Math.abs(bright - lastSky) / (bright + 0.05)); lastSky = bright; }
    if (key !== sig) { sig = key; jump = 1; } return jump;
  };

  // The programs for the graphics card are made ready beside the page, which goes on without rays until they are.
  const warm = async () => { const g = new THREE.PlaneGeometry(2, 2); for (const m of [trace, blend, smooth]) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; stage.add(o); } try { await renderer.compileAsync(stage, camera); } catch (err) { console.warn('Ray tracing', err); } stage.clear(); g.dispose(); compiled = true; };

  const last = { m: new THREE.Matrix4(), p: new THREE.Matrix4() }, reach = new THREE.Vector2();
  const api = {
    get on() { return level > 0; }, get level() { return level; }, get settled() { return !!T && ready && n >= LEVELS[level]?.keep && since > 80; }, get busy() { return !!busy || !!due || !compiled; }, info: () => ({ level, ready, tris, tookMs: Math.round(tookMs), share: SHARES[share], size: T && [T.w, T.h], n, lamps: trace.uniforms.lampN.value, left: leave.size, mats: mats.length, open: +open.toFixed(3) }),
    set(k) { k = LEVELS[k] ? k : 0; if (k === level) return; level = k; n = 0; if (!k) { free(); parts = []; return; } share = k === 2 ? 4 : 0; tooFine = 9; look(); seenAt = performance.now(); if (!ready && !busy) build(); if (!compiled) warm(); },
    // the room has changed: its furniture, a wall, a lamp
    stale() { if (level && !due) due = performance.now() + 250; else if (!level) ready = false; seenAt = -1e9; },
    // the computer is too slow, or has time to spare → whether anything could be changed
    ease(by, surely) { const s = Math.max(0, Math.min(level === 2 ? 5 : 4, share + by)); if (s === share) return false; if (surely) { share = s; return true; } if (by > 0 && !(ready && compiled && n > 60)) return false; if (by < 0) { tooFine = share; again = performance.now() + (wait = Math.min(600000, wait * 2)); } else if (s >= tooFine && performance.now() < again) return false; share = s; return true; }, // (how fast it is says nothing until there are rays; what was too fine isn't tried again at once, and each time it is a longer while)
    // before the picture is drawn. w, h: its size in dots
    draw(w, h) {
      if (!level || dead) return; const now = performance.now(); if (now - seenAt > 400) { seenAt = now; look(); } watch(now); if (due && now > due && !busy) build();
      for (const m of mats) { const u = renderer.properties.get(m).uniforms; if (u && u.raysOn !== PLUG.raysOn) Object.assign(u, PLUG); }
      if (!ready || !compiled) return; const tw = Math.max(2, Math.round(w * SHARES[share] / 2) * 2), th = Math.max(2, Math.round(h * SHARES[share] / 2) * 2); let old = null; if (!T || T.w !== tw || T.h !== th) { old = T; make(tw, th); if (!old) n = 0; } // (what was gathered before it became finer or coarser is still good)
      camera.updateMatrixWorld(); const keep = LEVELS[level].keep, still = !old && last.m.equals(camera.matrixWorld) && last.p.equals(camera.projectionMatrix), jump = light(); if (jump) since = 0; else since++; if (still && n >= keep && since > 80) return;
      const onto = renderer.getRenderTarget(), P = camera.projectionMatrix.elements; if (jump > 0.25) n = Math.min(n, 8); reach.set(1 / P[0], 1 / P[5]);
      [T.eye, T.was] = [T.was, T.eye]; api.probe?.begin('eye'); see(); api.probe?.end(); run = (run + 1) % 4096;
      for (const m of [trace, blend, smooth]) { m.uniforms.size.value = T.sz ||= new THREE.Vector2(T.w, T.h); m.uniforms.eyeTex.value = T.eye.texture; m.uniforms.reach.value.copy(reach); }
      const turn = TURNS[run & 3], hold = old || T, his = hold.a; trace.uniforms.off.value.set(turn[0], turn[1]); blend.uniforms.off.value.set(turn[0], turn[1]); trace.uniforms.count.value = run >> 2; pass(trace, T.now, 'trace');
      const B = blend.uniforms; B.nowA.value = T.now.textures[0]; B.nowB.value = T.now.textures[1]; B.nowC.value = T.now.textures[2]; B.hisA.value = his.textures[0]; B.hisB.value = his.textures[1]; B.hisN.value = his.textures[2]; B.wasEye.value = (old ? old.eye : T.was).texture; B.wasSize.value.set(hold.w, hold.h); B.was.value.copy(last.m).invert(); B.wasPlace.value.copy(last.m); B.wasReach.value.set(1 / last.p.elements[0], 1 / last.p.elements[5]); B.same.value = still; B.afresh.value = n === 0; B.most.value = Math.min(jump > 0.25 ? 1 : still && since > 40 ? keep : still ? 16 : 9, 1 + anew++ / 4); // (in rays: each point has one every fourth picture · once the room has changed, what was known of it counts for no more than one of them, or the shadow of what is gone would stay)
      pass(blend, T.b, 'blend'); [T.a, T.b] = [T.b, T.a]; n = still ? n + 1 : Math.min(n + 1, 12);
      const S = smooth.uniforms; let A = T.a, to2 = T.s1, other = T.s2; for (const s of [1, 2, 5, 12]) { S.stride.value = s; S.first.value = s === 1; S.inA.value = A.textures[0]; S.inB.value = A.textures[1]; S.inV.value = A.textures[2]; pass(smooth, to2, `smooth${s}`); A = to2; [to2, other] = [other, to2]; }
      renderer.setRenderTarget(onto); if (old) drop(old); last.m.copy(camera.matrixWorld); last.p.copy(camera.projectionMatrix);
      PLUG.raysA.value = A.textures[0]; PLUG.raysB.value = A.textures[1]; PLUG.raysG.value = T.eye.texture; PLUG.raysOn.value.set(T.w, T.h, w, h); PLUG.raysEye.value.setFromMatrixPosition(camera.matrixWorld);
    },
    // for a picture taken now: as good as it gets
    finish(w, h, times = 90) { if (!level || !ready || !compiled) return; for (let i = 0; i < times && n < LEVELS[level].keep; i++) api.draw(w, h); },
    dispose() { dead = true; free(); PLUG.raysA.value = PLUG.raysB.value = PLUG.raysG.value = null; for (const m of mats) if (m.defines && 'USE_RAYS' in m.defines) { delete m.defines.USE_RAYS; m.needsUpdate = true; } for (const t of [trace.uniforms.boxTex.value, trace.uniforms.triTex.value, blank]) t.dispose(); [trace, blend, smooth].forEach((m) => m.dispose()); quad.dispose(); parts = []; leave.clear(); },
  };
  api.trace = trace; if (import.meta.env?.DEV) window.__rays = api; return api;
}
