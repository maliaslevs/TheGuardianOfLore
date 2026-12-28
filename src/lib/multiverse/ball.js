import * as THREE from 'three';
import { Builder } from '@/lib/room/builder';
import { ball, cyl, lathe, tube } from '@/lib/room/roomKit';

// The crystal ball in the middle of the hall. Mist turns inside it; it clears to show the view through one of the doors.
const TAU = Math.PI * 2, { sin, cos } = Math;
export const BALL_AT = 1.2, BALL_R = 0.235, BALL_CLEAR = 0.62; // how high its middle is · how large · how near one can come
const VERT = 'varying vec3 p, eye; void main(){ p=position; eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FRAG = `uniform sampler2D seen, seen2, seen3; uniform vec3 hue; uniform float t, show, lit; varying vec3 p, eye;
  float h(vec3 q){ return fract(sin(dot(q,vec3(127.1,311.7,74.7)))*43758.5453); }
  float n(vec3 q){ vec3 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float mist(vec3 q){ float a=q.y*.8+t*.16; q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz; q+=.55*vec3(n(q*1.7+vec3(0.,t*.09,3.)),n(q*1.7+vec3(5.,-t*.07,1.)),n(q*1.7+vec3(2.,t*.08,8.))); return n(q*2.2+vec3(0.,-t*.12,0.))*.6+n(q*5.+vec3(t*.1,0.,0.))*.28+n(q*11.)*.12; }
  void main(){
    float R=${BALL_R.toFixed(3)}; vec3 d=normalize(p-eye), m=normalize(p), q=refract(d,m,.75), o=p+q*(-2.*dot(q,p)), f=normalize(-eye), r=normalize(cross(f,vec3(0.,1.,0.))), u=cross(r,f);
    vec2 s=vec2(dot(p,r),dot(p,u))/R; s*=.62+.38*dot(s,s);
    float a=mist(p/R), b=mist(mix(p,o,.5)/R+3.), c=mist(o/R+7.), fog=a*.3+b*.4+c*.3, face=max(0.,dot(-d,m));
    vec3 deep=hue*(.05+1.5*pow(fog,2.6))+vec3(.55,.6,.9)*pow(b,5.)*.8;
    vec2 at=s*vec2(.5,.44)+vec2(.5,.5)+(vec2(a,b)-.5)*.03; vec4 k=texture2D(seen2,at); vec3 view=mix(texture2D(seen,at).rgb,k.rgb,k.a); k=texture2D(seen3,(at-.5)*1.08+.5); view=mix(view,k.rgb,k.a);
    float open=show*smoothstep(.3,.86,face+(fog-.5)*.5); vec3 col=mix(deep,view*.92,open);
    float rim=pow(1.-face,3.); col+=hue*rim*(.7+lit*.9)+vec3(.9,.95,1.)*rim*.25+hue*lit*.06;
    vec3 e=reflect(d,m); for(int i=0;i<5;i++){ float w=float(i)*1.2566+.31; col+=vec3(1.,.72,.42)*pow(max(0.,dot(e,normalize(vec3(sin(w),.32,cos(w))))),420.)*2.4; } col+=vec3(.7,.8,1.)*pow(max(0.,dot(e,normalize(vec3(.3,1.,.34)))),60.)*.35;
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** dot: the picture of a point of light · smooth: 0…2 · → { group, hit, orb, scry(view, hue), update(dt, still) } */
export function createBall({ mats, tile, dot, smooth = 1 }) {
  const group = new THREE.Group(), b = new Builder(), n = [20, 32, 48][smooth], top = BALL_AT - BALL_R;
  b.add('carve', lathe([[0.001, 0], [0.44, 0], [0.44, 0.05], [0.4, 0.075], [0.4, 0.1], [0.31, 0.15], [0.24, 0.19], [0.001, 0.19]], n)); for (const [r, y] of [[0.418, 0.075], [0.25, 0.19]]) b.add('metal', new THREE.TorusGeometry(r, 0.012, 8, n * 2), { p: [0, y, 0], r: [TAU / 4, 0, 0] });
  b.add('shaft', lathe([[0.001, 0.19], [0.15, 0.19], [0.105, 0.26], [0.085, 0.4], [0.09, 0.56], [0.13, 0.7], [0.001, 0.7]], n)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.add('metal', tube(Array.from({ length: 9 }, (_, j) => { const y = 0.2 + j * 0.0625, w = a + j * 0.36, r = [0.152, 0.118, 0.1, 0.094, 0.092, 0.093, 0.1, 0.116, 0.136][j]; return [sin(w) * r, y, cos(w) * r]; }), 0.0095, 40, 7)); }
  b.add('wood', lathe([[0.001, 0.7], [0.14, 0.7], [0.2, 0.75], [0.3, 0.79], [0.31, 0.82], [0.29, 0.845], [0.001, 0.845]], n)); b.add('metal', new THREE.TorusGeometry(0.306, 0.011, 8, n * 2), { p: [0, 0.815, 0], r: [TAU / 4, 0, 0] }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.add('gem', ball(0.014, 10), { p: [sin(a) * 0.312, 0.815, cos(a) * 0.312] }); }
  b.add('metal', lathe([[0.001, 0.845], [0.17, 0.845], [0.15, 0.87], [0.12, 0.885], [0.12, top + 0.008], [0.08, top - 0.004], [0.001, top - 0.004]], n));
  for (let i = 0; i < 4; i++) { // the claws that hold it
    const a = (i / 4) * TAU + 0.4, at = (r, y) => [sin(a) * r, y, cos(a) * r], on = (e, g = 0.012) => at(cos(e) * (BALL_R + g), BALL_AT + sin(e) * (BALL_R + g)); b.add('metal', tube([at(0.15, 0.855), at(0.235, 0.9), at(0.275, 0.98), on(-0.55, 0.026), on(-0.2, 0.014), on(0.06, 0.008)], 0.0105, 30, 8)); b.add('metal', ball(0.022, 12), { p: at(0.235, 0.9) }); b.add('gem', ball(0.013, 10), { p: on(0.09, 0.012) });
  }
  b.add('iron', cyl(0.1, 0.1, 0.01, n), { p: [0, 0.002, 0] }); const stand = b.build(mats, tile); stand.userData.meshes?.forEach((m) => { m.castShadow = m.receiveShadow = true; }); group.add(stand);
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { seen: { value: blank }, seen2: { value: blank }, seen3: { value: blank }, hue: { value: new THREE.Color('#9a7cff') }, t: { value: 0 }, show: { value: 0 }, lit: { value: 0 } } }), orb = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, n * 2, n), mat); orb.position.y = BALL_AT; group.add(orb);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#9a7cff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.3 })); halo.scale.setScalar(1.25); halo.position.y = BALL_AT; halo.raycast = () => {}; group.add(halo);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.5, 16), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.75; group.add(hit); group.traverse((o) => { o.userData.turns = true; });
  const rest = new THREE.Color('#9a7cff'), to = rest.clone(), u = mat.uniforms; let next = null, want = 0, lit = 0;
  return {
    group, hit, orb, light(on) { lit = on ? 1 : 0; },
    /** What it shows: one of the doors' views, or null for only mist */
    scry(view, hue) { next = view; want = view ? 1 : 0; to.set(hue || rest); },
    forget(view) { if (u.seen.value === view?.far) { u.seen.value = u.seen2.value = u.seen3.value = blank; u.show.value = 0; } if (next?.far === view?.far) next = null; },
    update(dt, still) {
      const k = still ? 1 : 1 - Math.exp(-dt * 4); if (!still) u.t.value += dt; u.hue.value.lerp(to, k); halo.material.color.copy(u.hue.value); u.lit.value += (lit - u.lit.value) * k; halo.material.opacity = 0.26 + 0.2 * u.lit.value + (still ? 0 : 0.03 * sin(u.t.value * 1.7));
      const other = next && u.seen.value !== next.far; if (other && u.show.value < 0.06) { u.seen.value = next.far; u.seen2.value = next.mid || blank; u.seen3.value = next.near || blank; } u.show.value += ((other ? 0 : want) - u.show.value) * (still ? 1 : 1 - Math.exp(-dt * (other ? 9 : 3)));
    },
    dispose() { blank.dispose(); mat.dispose(); halo.material.dispose(); },
  };
}
