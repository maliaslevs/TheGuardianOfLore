import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { FLAT } from './shaders';

// Eyes get used to how light a room is, and so does the picture: with real light a study under old beams would be
// hard to make out, and a greenhouse at noon would hurt.
//   look(texture, day): what has just been drawn, now and then · k: how much lighter to show it, changing slowly
const N = 6, frag = `precision highp float; uniform sampler2D from; layout(location=0) out vec4 o;
void main(){ vec2 c = floor(gl_FragCoord.xy); float s = 0.; for(int y=0;y<12;y++) for(int x=0;x<12;x++){ vec2 uv = (c + (vec2(x,y)+.5)/12.)/${N}.; float l = dot(textureLod(from, uv, 0.).rgb, vec3(.27,.6,.13)); s += log(clamp(l,.004,1.2)); } o = vec4(s/144.); }`;
export function createEyes(renderer) {
  const to = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }), got = new Float32Array(N * N * 4);
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FLAT, fragmentShader: frag, uniforms: { from: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending }), quad = new FullScreenQuad(m);
  let want = 1, seen = 0, at = -1e9, last = 0, waiting = false, dead = false, fresh = true;
  const api = {
    k: 1, get seen() { return seen; }, get want() { return want; },
    look(texture, day = 0.5) {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; api.k += (want - api.k) * (fresh ? 1 : 1 - Math.exp(-dt * 1.6)); if (Math.abs(want - api.k) < 0.002) api.k = want;
      if (waiting || now - at < 350 || !texture) return; at = now; waiting = true; const old = renderer.getRenderTarget(); m.uniforms.from.value = texture; renderer.setRenderTarget(to); quad.render(renderer); renderer.setRenderTarget(old); m.uniforms.from.value = null;
      const read = renderer.readRenderTargetPixelsAsync(to, 0, 0, N, N, got), gl = renderer.getContext(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); // (it is left bound while it waits, and nobody else could read a pixel)
      read.then(() => { if (dead) return; let s = 0, all = 0; for (let i = 0; i < N * N; i++) { const x = (i % N) / (N - 1) - 0.5, y = Math.floor(i / N) / (N - 1) - 0.5, w = 1.2 - Math.hypot(x, y); s += got[i * 4] * w; all += w; } if (!Number.isFinite(s)) return; seen = Math.exp(s / all); want = Math.max(0.78, Math.min(2.6, ((0.062 + day * 0.05) / seen) ** 0.68)); if (fresh) { fresh = false; api.k = want; } }).catch(() => {}).finally(() => { waiting = false; });
    },
    // look afresh: another room, or rays just begun
    blink() { fresh = true; at = -1e9; }, dispose() { dead = true; to.dispose(); m.dispose(); quad.dispose(); },
  };
  return api;
}
