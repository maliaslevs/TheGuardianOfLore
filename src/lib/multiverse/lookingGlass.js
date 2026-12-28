import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { archOf, ball, lathe, slab, tube } from '@/lib/room/roomKit';

// The magic mirror on the wall, which is the way out. From afar only mist moves in it; to whoever comes near it clears, and shows them and the hall.
const { sin, cos } = Math, HALF = 0.68, SILL = 0.34, SPRING = 2.02, TOP = SPRING + HALF;
const VERT = 'uniform mat4 textureMatrix; varying vec4 r; varying vec3 p; void main(){ p=position; r=textureMatrix*vec4(position,1.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FRAG = `uniform sampler2D tDiffuse; uniform float t, clear, lit; varying vec4 r; varying vec3 p;
  float h(vec2 q){ return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  float fog(vec2 q){ return n(q)*.55+n(q*2.3+4.)*.3+n(q*5.1+9.)*.15; }
  void main(){
    float e=p.y>${SPRING.toFixed(2)} ? ${HALF.toFixed(2)}-length(p.xy-vec2(0.,${SPRING.toFixed(2)})) : min(${HALF.toFixed(2)}-abs(p.x), p.y-${SILL.toFixed(2)});
    vec2 c=p.xy-vec2(0.,1.5); float l=length(c), a=atan(c.y,c.x)+l*1.6-t*.12, ring=sin(l*22.-t*3.2)*exp(-l*1.4);
    float f=fog(c*2.2+vec2(sin(t*.21),t*.13)+.6*fog(c*3.+t*.1)), w=fog(vec2(a*1.6,l*3.-t*.25));
    vec2 q=r.xy/r.w+vec2(ring,ring)*.0035*(1.+lit*1.6)+(f-.5)*.006; vec3 seen=texture2D(tDiffuse,q).rgb*vec3(.86,.92,1.)+vec3(.012,.016,.03);
    vec3 mist=mix(vec3(.05,.07,.16),vec3(.5,.62,.95),pow(f*.55+w*.55,2.2))*(.75+.35*lit)+vec3(.8,.9,1.)*pow(w,7.)*1.3;
    float k=clear*smoothstep(.0,.35,e+clear*.35-f*.28); vec3 col=mix(mist,seen,k*.94);
    col+=vec3(.55,.7,1.)*(exp(-e*16.)*(.55+.6*lit)+max(0.,ring)*.035*(1.+lit*2.));
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Its frame, against the wall at z = 0 */
export function buildFrame(b) {
  const out = (g) => archOf((HALF + g) * 2, SILL - g, SPRING), hoop = (mat, g0, g1, deep, z, bevel) => { const s = new THREE.Shape(), o = out(g1), q = out(g0); o.pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); const hole = new THREE.Path(); [...q.pts].reverse().forEach(([x, y], i) => (i ? hole.lineTo(x, y) : hole.moveTo(x, y))); hole.closePath(); s.holes.push(hole); b.add(mat, slab(s, deep, bevel), { p: [0, 0, z] }); };
  hoop('wood', -0.01, 0.17, 0.09, 0.012, 0.014); hoop('metal', -0.02, 0.028, 0.125, 0.012, 0.01); hoop('metal', 0.145, 0.185, 0.12, 0.012, 0.014); { const back = new THREE.Shape(); out(0.1).pts.forEach(([x, y], i) => (i ? back.lineTo(x, y) : back.moveTo(x, y))); b.add('dark', slab(back, 0.02), { p: [0, 0, 0.005] }); }
  const o = out(0.087), len = [0]; const pts = [...o.pts, o.pts[0]]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const whole = len[len.length - 1], at = (d) => { let i = 1; while (i < len.length - 1 && len[i] < d) i++; const k = (d - len[i - 1]) / (len[i] - len[i - 1] || 1), [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, Math.atan2(y1 - y0, x1 - x0)]; };
  const N = 44; for (let i = 0; i < N; i++) { const [x, y, a] = at(((i + 0.5) / N) * whole), s = i % 2 ? 1 : -1, P = (u, v) => [x + cos(a) * u - sin(a) * v * s, y + sin(a) * u + cos(a) * v * s, 0.112]; b.add('metal', tube([P(-0.07, -0.02), P(-0.03, 0.03), P(0.03, 0.028), P(0.045, -0.006), P(0.02, -0.018), P(0.012, 0.004)], 0.0075, 18, 6)); if (i % 4 === 0) b.add('gem', ball(0.016, 12), { p: [x, y, 0.118], s: [1, 1, 0.6] }); else b.add('metal', ball(0.011, 8), { p: P(-0.07, -0.02) }); }
  // a crown with a moonstone, and leaves at its feet
  b.add('metal', new THREE.TorusGeometry(0.105, 0.02, 10, 40), { p: [0, TOP + 0.27, 0.09] }); b.add('gem', ball(0.092, 28), { p: [0, TOP + 0.27, 0.085], s: [1, 1, 0.55] });
  for (const s of [-1, 1]) { const q = (l) => l.map(([x, y]) => [s * x, y, 0.09]); b.add('metal', tube(q([[0.1, TOP + 0.2], [0.27, TOP + 0.3], [0.42, TOP + 0.2], [0.4, TOP + 0.08], [0.31, TOP + 0.1], [0.32, TOP + 0.17]]), 0.019, 40, 8)); b.add('metal', tube(q([[0.36, TOP + 0.05], [0.56, TOP + 0.03], [0.74, TOP - 0.16], [0.71, TOP - 0.3], [0.62, TOP - 0.26], [0.65, TOP - 0.18]]), 0.016, 40, 8)); b.add('metal', tube(q([[0.06, TOP + 0.36], [0.12, TOP + 0.47], [0.05, TOP + 0.54], [0, TOP + 0.47]]), 0.012, 24, 7)); b.add('metal', ball(0.024, 12), { p: [s * 0.32, TOP + 0.17, 0.09] }); b.add('metal', ball(0.022, 12), { p: [s * 0.65, TOP - 0.18, 0.09] });
    b.add('metal', tube(q([[0.78, SILL + 0.3], [0.96, SILL + 0.16], [0.95, SILL - 0.08], [0.83, SILL - 0.12], [0.8, SILL - 0.02], [0.87, SILL + 0.03]]), 0.018, 40, 8)); b.add('metal', tube(q([[0.7, SILL - 0.17], [0.45, SILL - 0.27], [0.2, SILL - 0.2], [0.24, SILL - 0.12], [0.32, SILL - 0.17]]), 0.014, 36, 8)); b.add('metal', lathe([[0.001, 0], [0.09, 0], [0.07, 0.05], [0.04, 0.1], [0.001, 0.12]], 18), { p: [s * 0.72, 0, 0.1] }); }
  b.add('metal', new THREE.OctahedronGeometry(0.05), { p: [0, SILL - 0.21, 0.1], s: [0.8, 1.3, 0.5] }); b.add('metal', new THREE.OctahedronGeometry(0.045), { p: [0, TOP + 0.53, 0.09], s: [0.6, 1.2, 0.5] });
}

/** The glass itself. around(on): what to hide while it is drawn, and bring back · busy(): whether another reflection is being drawn */
export function createGlass({ px, around, busy }) {
  const shape = new THREE.ShapeGeometry(new THREE.Shape(archOf(HALF * 2, SILL, SPRING).pts.map(([x, y]) => new THREE.Vector2(x, y))));
  const glass = new Reflector(shape, { textureWidth: px, textureHeight: px * 2, clipBias: 0.002, shader: { name: 'MagicMirror', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, t: { value: 0 }, clear: { value: 0 }, lit: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG } }), u = glass.material.uniforms, here = new THREE.Vector3(), eye = new THREE.Vector3(), draw = glass.onBeforeRender; let near = 0, lit = 0;
  glass.onBeforeRender = function (renderer, scene, camera) { if (busy()) return; here.setFromMatrixPosition(glass.matrixWorld); eye.setFromMatrixPosition(camera.matrixWorld); const d = Math.hypot(eye.x - here.x, eye.z - here.z), high = Math.abs(eye.y - 1.6) < 2.2; near = high ? Math.max(0, Math.min(1, (6.2 - d) / 2.4)) : 0; if (u.clear.value < 0.01 && !near) return; around(true); try { draw.call(this, renderer, scene, camera); } finally { around(false); } };
  return { glass, light(on) { lit = on ? 1 : 0; }, update(dt, still) { const k = still ? 1 : 1 - Math.exp(-dt * 2.6); if (!still) u.t.value += dt; u.clear.value += (near - u.clear.value) * k; u.lit.value += (lit - u.lit.value) * k; near = 0; }, dispose() { glass.dispose(); shape.dispose(); } };
}
