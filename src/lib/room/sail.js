import * as THREE from 'three';
import { coverById, soft } from '@/lib/landscape/land';
import { outsideOf } from './design';

// What it takes to be at sea: water, somewhere to sail, and the rocking of the ship.

// How far she leans at this moment → [side to side, fore and aft], in radians.
const SWAY = { still: 0, gentle: 1, rough: 2.7 };
const swayOf = (d) => (d?.sway && outsideOf(d) === 'sea' ? SWAY[d.sway] ?? 1 : 0);
export const rolling = (t, d) => { const k = swayOf(d); return k ? [k * (0.0115 * Math.sin(t * 0.55) + 0.005 * Math.sin(t * 0.93 + 1)), k * (0.006 * Math.sin(t * 0.41 + 2) + 0.003 * Math.sin(t * 0.8))] : [0, 0]; };
export const swell = (d) => 0.8 + swayOf(d) * 0.32;

// A few islands on an open sea, for a planet that has no coast on a map yet.
export function seaLand(seed = 1) {
  const o = (seed % 89) * 2.7, isles = [[-0.42, 27, 10, 0.34], [0.52, 44, 15, 0.52], [1.45, 25, 8, 0.2], [2.5, 48, 17, 0.44], [-1.62, 33, 11, 0.3], [-2.55, 23, 6, 0.14], [0.06, 82, 24, 0.7]].map(([a, m, r, h], i) => { const t = a + (soft(o + i * 3.3, 4) - 0.5) * 0.36; return [Math.sin(t) * m, -Math.cos(t) * m, r, h]; });
  const up = (x, y) => { let top = -0.3; for (const [cx, cy, r, h] of isles) { const d = Math.hypot(x - cx, y - cy) / r; if (d > 1.5) continue; const n = soft(x * 0.42 + o, y * 0.42) - 0.5, e = 1 - d + n * 0.62; if (e > 0) top = Math.max(top, h * (e ** 1.7 * (0.72 + soft(x * 0.9 + 3, y * 0.9 + o) * 0.6)) + 0.004); else top = Math.max(top, e * 0.5 - 0.005); } return top; };
  return { up, dream: true, cover: (x, y) => { const u = up(x, y); return coverById(u > 0.34 ? 'mountain' : u < 0.012 ? 'beach' : soft(x * 0.35 + o, y * 0.35) > 0.36 ? 'jungle' : 'grassland'); }, cell: (x, y) => [x, y], cols: 800, map: { width: 800 } };
}

// A place on a real map to lie at anchor: out on the water, with as much coast as
// possible in sight and none of it towering over the ship. `near`: a cell to keep close to → { at, heading } | null
export function offshore(land, near = null) {
  const { cols, rows } = land, s = Math.max(1, Math.round(cols / 90)), W = Math.floor((cols - 1) / s) + 1, H = Math.floor((rows - 1) / s) + 1, top = new Float32Array(W * H), far = new Int16Array(W * H).fill(999), queue = [], k = (cols - 1) / (land.map.width || 800); // k: cells to a map unit
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = j * W + i; top[q] = land.up(i * s, j * s); if (top[q] >= -0.02) { far[q] = 0; queue.push(q); } }
  if (!queue.length || queue.length === W * H) return null;
  for (let n = 0; n < queue.length; n++) { const q = queue[n], i = q % W, j = (q - i) / W; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= W || y >= H || far[y * W + x] !== 999) continue; far[y * W + x] = far[q] + 1; queue.push(y * W + x); } }
  // the land met in one direction → [is there any, how high it stands in the view]
  const look = (cx, cy, a) => { let there = 0, high = 0; for (let m = 10 * k; m < 84 * k; m += Math.max(s, 4 * k)) { const i = Math.round((cx + Math.cos(a) * m) / s), j = Math.round((cy + Math.sin(a) * m) / s); if (i < 0 || j < 0 || i >= W || j >= H) break; const h = top[j * W + i]; if (h < -0.02) continue; there = there || 1 - m / (100 * k); high = Math.max(high, (Math.max(0, h) ** 1.15 * 330) / (1300 * (m / (135 * k)) ** 0.645)); } return [there, high]; };
  let best = null; const want = (31 * k) / s;
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
    const f = far[j * W + i]; if (f < want * (near ? 0.8 : 0.6) || f > want * 1.9) continue; let vx = 0, vy = 0, sum = 0, steep = 0; const cx = i * s, cy = j * s; for (let n = 0; n < 16; n++) { const a = (n / 16) * Math.PI * 2, [h, high] = look(cx, cy, a); vx += Math.cos(a) * h; vy += Math.sin(a) * h; sum += h; steep = Math.max(steep, high); }
    const score = Math.hypot(vx, vy) + sum * 0.15 - Math.abs(f / want - 1) * 1.6 - Math.max(0, steep - 0.06) * 30 - (near ? Math.hypot(cx - near[0], cy - near[1]) / cols * 7 : 0); if (!best || score > best.score) best = { score, at: [cx, cy], v: [vx, vy] };
  }
  if (!best) return null; const l = Math.hypot(...best.v) || 1; return { at: best.at, heading: best.v[0] || best.v[1] ? [best.v[0] / l, best.v[1] / l] : [0, -1] };
}

// Moving water that carries the sky's colours, with a wake behind the ship.
//   sky: the uniforms of the sky above it (top, low, sun, dir, t) · wake: she is under way, bow towards +z
export function waterMaterial(sky, wake) {
  return new THREE.ShaderMaterial({
    uniforms: { top: sky.top, low: sky.low, sun: sky.sun, dir: sky.dir, t: sky.t, sea: { value: new THREE.Color() }, swell: { value: 1 }, wake: { value: wake ? 1 : 0 }, haze: { value: new THREE.Vector2(420, 2500) }, hazeHue: { value: new THREE.Color() } }, // haze: from where to where it is lost in the distance
    vertexShader: 'varying vec3 w; varying vec2 q; void main(){ q=vec2(position.x,-position.y); vec4 a=modelMatrix*vec4(position,1.); w=a.xyz; gl_Position=projectionMatrix*viewMatrix*a; }',
    fragmentShader: `varying vec3 w; varying vec2 q; uniform vec3 top, low, sun, dir, sea; uniform float t, swell, wake; uniform vec2 haze; uniform vec3 hazeHue;
      float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*p.y*7.); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float wave(vec2 p, float fine){ float a=n(p*vec2(.052,.085)+vec2(t*.09,t*.16))*1.9; a+=n(p*vec2(.19,.27)+vec2(-t*.21,t*.3))*.62; a+=(n(p*.72+vec2(t*.5,-t*.36))*.2+n(p*1.9+vec2(-t*.8,t*.7))*.07)*fine; return a; }
      void main(){
        float d=distance(w,cameraPosition), fine=1./(1.+d*.022), e=.22+d*.006; vec2 p=q+vec2(0.,wake*t*2.4); float a=wave(p,fine), k=swell/(1.+d*.0035);
        vec3 N=normalize(vec3((a-wave(p+vec2(e,0.),fine))/e*k, 1., (a-wave(p+vec2(0.,e),fine))/e*k)), E=normalize(cameraPosition-w);
        float f=.03+.97*pow(1.-max(dot(N,E),0.),5.); vec3 R=reflect(-E,N); R.y=abs(R.y); vec3 S=normalize(dir); float s=max(dot(R,S),0.);
        vec3 c=mix(sea*(.34+a*.2), mix(low,top,pow(clamp(R.y*1.7,0.,1.),.55)), clamp(f*.92,0.,1.)) + sun*(pow(s,420.)*5.+pow(s,40.)*.22);
        float froth=n(p*1.3)*.55+n(p*3.1+7.)*.45, caps=smoothstep(2.05,2.5,a+froth*.35)*smoothstep(.45,.75,froth)*.5*smoothstep(.7,1.6,swell);
        if(wake>0.&&q.y<0.){ float z=-q.y, half_=1.9+z*.085, x=abs(q.x+sin(z*.03+t*.1)*z*.012), old=exp(-z*.0085); caps=max(caps,(exp(-pow((x-half_)/(.55+z*.018),2.))*.8+smoothstep(half_,half_*.2,x)*.6*smoothstep(.34,.72,froth))*old*(.45+froth*.75)); }
        c=mix(c,(low*.55+sun*.3+.12)*(.75+froth*.35),clamp(caps,0.,.85)); c=mix(c,hazeHue,smoothstep(haze.x,haze.y,d)); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
