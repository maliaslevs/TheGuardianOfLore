import * as THREE from 'three';
import { byDetail, isPlain } from '@/lib/detailSetting';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Builder, seeded } from '@/lib/room/builder';
import { archOf, ball, cyl, edging, fillBooks, freeAll, lathe, openWall, rod, shelves, slab, std, tube } from '@/lib/room/roomKit';
import { addBook, layBooks, lying } from '@/lib/room/bookArt';
import { woodGrain } from '@/lib/room/officeArt';
import { ashlar } from '@/lib/room/towerArt';
import { inlay, night, plate, script, spark } from './hallArt';
import { createEdges } from './inlayLines';
import { DOOR, EYE, FLAT, hueOf, paintPlace, picturePlace, STEP } from './visions';
import { placeAll, viewsOf } from './slots';
import { doorKey, HALL_THEMES, lookOf } from './looks';
import { bayOf, buildStairs, createFeet, stairsFor, roundBall } from './stairs';
import { BALL_CLEAR, createBall } from './ball';
import { buildFrame, createGlass } from './lookingGlass';
import { createVistas, parseView, pictureOf, STILL_DEEP, STILL_EYE, STILL_HIGH } from './portalView';
import { bodiesOf } from './furnish';

// The hall between the universes: a round hall many storeys high under a dome of stars, with a door for every universe
// and bookcases between the doors. Built from code; metres, the first door towards −z. Run by room/engine.js.
//   Each ring is made of as many parts as it has doors: a door, a bookcase, and a column at each corner. A part is built once and set down wherever it is needed.
const TAU = Math.PI * 2, { sin, cos, max, min, abs, hypot } = Math;
const A = 0.86, SPRING = 2.1, WP = 2.6, WC = 2.1, LOW = 4.75, UP = 3.95, LEDGE = 0.72, WALK = 1.5, RAIL = 0.92, DISC = 1.55; // half a door · where its arch begins · how wide door and bookcase are with their wall · the height of the ground floor and of the others · how far the ledges come out, and those one can walk on · the height of their railing · the disc that lifts you
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
const WOODS = ['#7a2f2a', '#2f4a72', '#7a4a26', '#2f5a4a', '#5a3568', '#8a5a2c', '#3d3a5e', '#6a2540'], COVERS = ['#7a2a26', '#27466f', '#2f5b41', '#8a5a28', '#5a3566', '#3d2f28'].map(C);

const ALIVE = 4; // so many doors at once draw the 3D scene behind them anew with every picture
const VERT = 'varying vec3 p, eye; void main(){ p=position; eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
// Through a door: a place that lies behind it as it does in `lieOf` (visions.js), seen from wherever the eye is, and the skin of light that closes it
const FRAG = `uniform sampler2D far, mid, near, farther, wider, stand, still, live; uniform vec4 rows; uniform vec2 size; uniform vec4 lie; uniform vec3 hue; uniform float t, open, lit, scene, now, land, wings, deep, stands, stars; varying vec3 p, eye;
  // where a point behind the door (z: how far) is in the picture, which was painted from ${EYE} m before the door; overhead, above the picture, the sky is drawn out, or its stars go on (and so they do below, in space)
  vec2 spot(vec3 w){ float k=${EYE.toFixed(1)}/(${EYE.toFixed(1)}+w.z), v=(lie.x+(w.y-lie.x)*k)/${DOOR.toFixed(1)}; if(wings>0.){ if(v<0.){ float s=mod(-v/.12,2.); v=.12*(s<1.?s:2.-s); } if(stars>0.){ if(v>.88){ float s=mod((v-.88)/.118,2.); v=.88+.118*(s<1.?s:2.-s); } } else if(v>.8) v=.8+.19*(1.-exp((.8-v)/.19)); } return vec2(w.x*k/${(DOOR * 0.6667).toFixed(4)}+.5, v); }
  vec4 pic(sampler2D a, sampler2D b, vec2 q){ vec4 c=texture2D(a,q); return wings>0. ? mix(texture2D(b,vec2((q.x+1.)/3.,q.y)),c,smoothstep(0.,.06,min(q.x,1.-q.x))) : c; }
  float n(vec2 q){ return sin(q.x*3.1+t*.7)*sin(q.y*2.7-t*.55)+.5*sin(q.x*6.3-t*.9+q.y*4.); }
  void main(){
    float e=p.y>${SPRING.toFixed(2)} ? ${A.toFixed(2)}-length(p.xy-vec2(0.,${SPRING.toFixed(2)})) : min(${A.toFixed(2)}-abs(p.x), p.y+.12);
    vec3 d=normalize(p-eye); vec2 go=clamp(d.xy/max(.04,-d.z),-14.,14.), wave=vec2(n(p.xy),n(p.yx+4.))*.012*(exp(-e*5.)+.12), o=p.xy+wave;
    vec3 c=pic(far,farther,spot(vec3(o+go*lie.w,lie.w))).rgb;
    float z=lie.y; if(land>0.){ float m=lie.z/(lie.y-${STEP.toFixed(1)}), l=go.y<0. ? -o.y/go.y : 1e4, s=m-go.y>0. ? (o.y+m*${STEP.toFixed(1)})/(m-go.y) : 1e4; z=min(lie.y,l<${STEP.toFixed(1)} ? max(0.,l) : max(${STEP.toFixed(1)},s)); } // (level, then the slope, then what stands behind it)
    vec4 m=pic(mid,wider,spot(vec3(o+go*z,z))); c=mix(c,m.rgb,m.a);
    vec4 it=vec4(0.); if(scene>0.){ vec2 w=vec2(0.,1.6)+(o+go*deep-vec2(0.,1.6))*${((STILL_EYE + STILL_DEEP)).toFixed(2)}/(${STILL_EYE.toFixed(2)}+deep), q=vec2(w.x/${(STILL_HIGH * 0.6667).toFixed(4)}+.5,(w.y+${(STILL_DEEP * 0.3).toFixed(4)})/${STILL_HIGH.toFixed(2)}); vec4 a=texture2D(still,clamp(q,0.,1.))*step(abs(q.x-.5),.5)*step(abs(q.y-.5),.5); if(now>0.) a=mix(a,texture2D(live,gl_FragCoord.xy/size+wave*.3),now); it=a*scene; }
    bool set=false; for(int i=0;i<4;i++){ float f=float(i), r=i<1?rows.x:i<2?rows.y:i<3?rows.z:rows.w; if(!set && deep>r){ set=true; c=c*(1.-it.a)+it.rgb; } // what stands on the land, the farthest first, and among it the 3D scene
      if(stands>0.){ vec2 q=spot(vec3(o+go*r,r)), g=vec2((q.x+1.)/3.,q.y); m=texture2D(stand,(clamp(g,.004,.996)+vec2(mod(f,2.),i<2?1.:0.))*.5); c=mix(c,m.rgb,m.a*step(abs(g.x-.5),.5)*step(abs(g.y-.5),.5)); } }
    if(!set) c=c*(1.-it.a)+it.rgb;
    m=texture2D(near,spot(vec3(o+go*.45,.45))); c=mix(c,m.rgb,m.a*(1.-scene));
    float a=atan(p.y-1.6,p.x), r=length(vec2(p.x*1.7,p.y-1.6)), swirl=.5+.5*sin(a*3.+r*5.-t*1.4+n(p.xy*1.3)); vec3 veil=hue*(.12+.5*swirl*swirl*exp(-r*.5));
    c=mix(veil,c*.98,open);
    vec3 bow=.5+.5*cos(6.2832*(e*2.6+clamp(go.x,-1.6,1.6)*.55+p.y*.16+t*.03+vec3(0.,.33,.67)));
    c+=hue*(exp(-e*20.)*(1.+lit)+exp(-e*5.)*(.08+.22*lit))+bow*exp(-e*10.)*.24+c*lit*.14;
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// The light a door throws on the floor before it, and the colours it is broken into
const POOL_V = 'varying vec2 u; varying vec3 c; void main(){ u=uv*2.-1.; c=instanceColor; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }';
const POOL_F = `varying vec2 u; varying vec3 c; void main(){ float y=clamp(u.y*.5+.5,0.,1.), w=exp(-(u.x*(2.4-1.1*(1.-y)))*(u.x*(2.4-1.1*(1.-y))))*pow(y,1.7)*smoothstep(1.,.96,y), b=length(vec2(u.x*1.9,(u.y-.62)*5.)); vec3 bow=.5+.5*cos(6.2832*(u.x*.9+vec3(.05,.38,.7)));
  float star=exp(-abs(u.y-.62)*26.)*exp(-abs(u.x)*2.4)+exp(-b*b*7.)*.8; gl_FragColor=vec4(c*w*.34+bow*star*.3,1.); }`;
const FLOOR_V = 'uniform mat4 textureMatrix; varying vec4 r; varying vec3 w; void main(){ r=textureMatrix*vec4(position,1.); w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const floorF = (glsl) => `${glsl} uniform sampler2D tDiffuse, art, edges; uniform float size; uniform vec3 slate, gilt; varying vec4 r; varying vec3 w;
  void main(){ vec3 a=inlaid(art,edges,vec2(w.x,-w.z)/size+.5); vec2 h=fract(sin(vec2(dot(gl_FragCoord.xy,vec2(12.99,78.23)),dot(gl_FragCoord.xy,vec2(39.35,11.13))))*43758.5)-.5, q=r.xy/r.w+vec2(a.g-.5,a.r*.6-.2)*.006+h*vec2(.0016,.0036); vec3 s=vec3(0.); for(int i=-2;i<=2;i++) for(int j=-1;j<=1;j++) s+=texture2D(tDiffuse,q+vec2(float(j)*.0016,float(i)*.0036)).rgb; s/=15.;
    vec3 v=normalize(cameraPosition-w); float f=.2+.66*pow(clamp(1.-v.y,0.,1.),2.2), d=length(w.xz)/size*2.;
    vec3 stone=mix(vec3(.028,.022,.036),vec3(.085,.056,.058),a.g*1.2)*(1.-.72*a.b)*(1.1-.35*d)*slate, gold=vec3(.62,.36,.11)*gilt*(.34+.5*max(max(s.r,s.g),s.b));
    gl_FragColor=vec4(mix(mix(stone,s,f),gold+s*vec3(.95,.72,.4)*min(gilt,vec3(2.))*.75,a.r*.85),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** @returns what room/engine.js runs (its `room`), and besides: spot(id), pose(id), through(id), rideTo(storey), onArrive */
export function createHall({ universes, stardate = () => '', look = null }) {
  const plan = placeAll(universes), { around: S, storeys, used, places, glass: G } = plan, views = viewsOf(universes), rnd = seeded(77), group = new THREE.Group(), textures = [], fine = byDetail(0, 1, 2);
  // corners on a circle of R, so that a door's wall and a bookcase's together take one part of the ring
  let lo = 1, hi = 60; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (Math.asin(WP / 2 / m) + Math.asin(WC / 2 / m) > TAU / S / 2) lo = m; else hi = m; }
  const R = hi, half = Math.asin(WP / 2 / R), DP = R * cos(half), DC = R * cos(TAU / S / 2 - half), unit = TAU / S, base = (s) => (s ? LOW + (s - 1) * UP : 0), TOP = base(storeys), all = Array.from({ length: S }, (_, k) => k);
  const wall = (a, d, y = 0, turn = 0) => new THREE.Matrix4().makeRotationY(-a + turn).setPosition(sin(a) * d, y, -cos(a) * d), doorAt = (k, s) => wall(k * unit, DP, base(s)), caseAt = (k, s) => wall((k + 0.5) * unit, DC, base(s));
  const corners = all.flatMap((k) => [k * unit - half, k * unit + half]), ribs = corners.map((a) => (a / TAU + 1.5) % 1).sort((a, b) => a - b); // (ribs: the same, as the writing between them counts)

  const high = max(1, used - 1), edge = (s) => DP - (s >= 1 && s <= high ? WALK : LEDGE), stairs = stairsFor({ around: S, top: high, base, edge }); // (one can walk about up to the highest floor in use, and always on the second)

  const grain = woodGrain(6), block = ashlar(8); block.repeat.set(1, 1); textures.push(grain, block);
  const mats = {
    wall: std({ map: block, bumpMap: block, bumpScale: 1.2, color: '#5d5058', roughness: 0.9 }), stone: std({ map: block, color: '#8a7672', roughness: 0.75 }), carve: std({ color: '#7d6862', roughness: 0.62 }), shaft: std({ color: '#5d4a56', roughness: 0.28, metalness: 0.1 }),
    wood: std({ map: grain, color: '#6d4430', roughness: 0.42 }), door: std({ map: grain, color: '#ffffff', roughness: 0.4 }), metal: std({ color: '#d8a24a', roughness: 0.3, metalness: 0.9 }), iron: std({ color: '#2b2520', roughness: 0.5, metalness: 0.7 }), glass: std({ color: '#ffdca0', emissive: '#ff9d3c', emissiveIntensity: 0.55, transparent: true, opacity: 0.34, roughness: 0.15, depthWrite: false }),
    flame: new THREE.MeshBasicMaterial({ color: C('#ffc36a').multiplyScalar(3.4) }), wax: std({ color: '#f0e2c0', emissive: '#7a4414', emissiveIntensity: 0.6 }), leaf: std({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide }), paper: std({ color: '#d8c9a4', roughness: 0.95 }), dark: std({ color: '#241712', roughness: 0.6 }), gem: std({ color: '#cfe4ff', emissive: '#7a9cff', emissiveIntensity: 0.5, roughness: 0.08, metalness: 0.2 }),
    rug: std({ color: '#7a2a26', roughness: 0.95 }), red: std({ color: '#7a2a26', roughness: 0.55 }), blue: std({ color: '#27466f', roughness: 0.55 }), green: std({ color: '#2f5b41', roughness: 0.55 }), tan: std({ color: '#8a5a28', roughness: 0.55 }), trunk: std({ color: '#3a2a1c', roughness: 0.9 }),
  };
  const TILE = { wall: 2.4, stone: 2.4, wood: 1.3, door: 1.3 };
  // builds something once, and puts it in every one of `list` · tint(i): a colour of its own for one of its materials
  const stamp = (list, make, tint = null, away = false) => { // (away: seen only from a distance)
    if (!list.length) return []; const b = away ? new Builder(null) : new Builder(); make(b); const made = b.build(mats, TILE), out = [];
    made.userData.meshes?.forEach((o) => { const m = new THREE.InstancedMesh(o.geometry, o.material, list.length); m.name = o.name; Object.assign(m.userData, o.userData); list.forEach((q, i) => { m.setMatrixAt(i, q); if (tint?.[0] === o.name) m.setColorAt(i, tint[1](i)); }); m.receiveShadow = true; m.castShadow = !['glass', 'flame'].includes(o.name); m.computeBoundingSphere(); group.add(m); out.push(m); }); return out;
  };
  const once = (make) => { const b = new Builder(); make(b); const g = b.build(mats, TILE); g.userData.meshes?.forEach((m) => { m.receiveShadow = true; m.castShadow = true; }); group.add(g); return g; };

  // ── doors ── the frame is the same for all
  const arch = (g = 0) => archOf((A + g) * 2, 0, SPRING), openings = Array.from({ length: storeys }, (_, s) => all.map((k) => ({ k, s }))).flat(), has = new Map(places.map((p) => [`${p.storey}:${p.k}`, p]));
  const hoop = (b, mat, g0, g1, deep, z, bevel = 0.012) => { const s = new THREE.Shape(), o = arch(g1), q = arch(g0); o.pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); [...q.pts].reverse().forEach(([x, y]) => s.lineTo(x, y)); s.closePath(); b.add(mat, slab(s, deep, bevel), { p: [0, 0, z] }); };
  const frame = (tall) => (b) => {
    openWall(b, 'wall', WP + 0.02, tall, 0.42, [arch()]); hoop(b, 'stone', 0.0, 0.07, 0.06, -0.02); hoop(b, 'carve', 0.07, 0.2, 0.12, -0.02, 0.02); hoop(b, 'metal', 0.105, 0.13, 0.025, 0.115, 0.006); hoop(b, 'carve', 0.2, 0.245, 0.17, -0.02, 0.014); edging(b, 'metal', arch(-0.012), 0.013, 0.05, true);
    for (const x of [-1, 1]) { b.box('carve', 0.3, 0.34, 0.24, { p: [x * (A + 0.13), 0.17, 0.08] }, 0.02); b.box('carve', 0.29, 0.09, 0.23, { p: [x * (A + 0.13), SPRING + 0.01, 0.07] }, 0.02); b.box('metal', 0.3, 0.018, 0.24, { p: [x * (A + 0.13), SPRING - 0.045, 0.07] }, 0.005); b.box('carve', 0.27, 0.05, 0.21, { p: [x * (A + 0.13), SPRING - 0.08, 0.07] }, 0.015); }
    const top = SPRING + A; for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI; if (i === 6) continue; b.add('metal', ball(0.019, 10), { p: [cos(a) * (A + 0.165), SPRING + sin(a) * (A + 0.165), 0.115] }); }
    const k = new THREE.Shape(); [[-0.1, 0], [0.1, 0], [0.15, 0.32], [-0.15, 0.32]].forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y))); b.add('carve', slab(k, 0.16, 0.018), { p: [0, top - 0.03, 0.03] }); b.add('gem', new THREE.OctahedronGeometry(0.052, fine), { p: [0, top + 0.12, 0.225], s: [0.8, 1.25, 0.5] }); b.add('metal', new THREE.TorusGeometry(0.062, 0.011, 8, 28), { p: [0, top + 0.12, 0.21], s: [0.85, 1.25, 1] });
    for (const s of [-1, 1]) { b.add('metal', tube([[s * 0.17, top + 0.09, 0.05], [s * 0.36, top + 0.2, 0.06], [s * 0.6, top + 0.13, 0.05], [s * 0.72, top - 0.02, 0.05], [s * 0.62, top - 0.05, 0.05], [s * 0.57, top + 0.03, 0.05]], 0.013, 36, 7)); b.add('metal', ball(0.026, 10), { p: [s * 0.57, top + 0.03, 0.05] }); b.add('metal', tube([[s * 0.72, top - 0.02, 0.05], [s * 0.93, top - 0.2, 0.05], [s * 1.05, top - 0.42, 0.05], [s * 0.97, top - 0.5, 0.05], [s * 0.93, top - 0.42, 0.05]], 0.011, 30, 7)); }
    b.box('stone', A * 2 + 0.5, 0.035, 0.5, { p: [0, 0.017, -0.1] }, 0.012); b.box('metal', A * 2, 0.012, 0.03, { p: [0, 0.038, 0.1] }, 0.003);
  };
  stamp(all.map((k) => doorAt(k, 0)), frame(LOW)); stamp(openings.filter((o) => o.s).map((o) => doorAt(o.k, o.s)), frame(UP), null, true);
  // one half of a pair of doors, its hinge at x = 0 and the door going towards +x (or, side −1, −x)
  const leaf = (side, far) => (b) => {
    const w = A - 0.012, over = (x) => SPRING + Math.sqrt(max(0, A * A - (A - x) ** 2)) - 0.02, outline = (g, low, high = 9) => { const s = new THREE.Shape(), pts = [[g, low]], n = 20; for (let i = 0; i <= n; i++) { const x = g + (w - 2 * g) * (i / n); pts.push([x, min(high, over(x) - g)]); } pts.push([w - g, low]); (side < 0 ? pts.map(([x, y]) => [-x, y]).reverse() : pts).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
    b.add('door', slab(outline(0.004, 0.045), 0.055, 0.005), { p: [0, 0, -0.03] });
    for (const z of far ? [1] : [-1, 1]) {
      for (const [y0, y1] of [[0.14, 0.78], [0.9, 1.3]]) { b.box('door', w - 0.2, y1 - y0, 0.03, { p: [side * w / 2, (y0 + y1) / 2, z * 0.032] }, 0.014); b.box('door', w - 0.3, y1 - y0 - 0.1, 0.03, { p: [side * w / 2, (y0 + y1) / 2, z * 0.045] }, 0.012); }
      b.add('door', slab(outline(0.1, 1.42), 0.016, 0.008), { p: [0, 0, z > 0 ? 0.026 : -0.052] }); b.add('door', slab(outline(0.15, 1.47), 0.014, 0.007), { p: [0, 0, z > 0 ? 0.044 : -0.066] });
      const m = (x, y) => [side * x, y, z * 0.066]; const c = w * 0.52; b.add('metal', tube([m(c, 1.56), m(c, 1.9), m(c, 2.18)], 0.008, 10, 6)); for (const e of [-1, 1]) for (const [y, k] of [[1.58, 1], [1.95, 0.62]]) b.add('metal', tube([m(c, y), m(c + e * 0.13 * k, y + 0.09 * k), m(c + e * 0.18 * k, y + 0.24 * k), m(c + e * 0.1 * k, y + 0.33 * k), m(c + e * 0.045 * k, y + 0.26 * k), m(c + e * 0.09 * k, y + 0.21 * k)], 0.0085, 24, 6)); b.add('metal', new THREE.OctahedronGeometry(0.045), { p: m(c, 2.24), s: [0.7, 1.3, 0.3] }); b.add('metal', ball(0.022, 10), { p: m(c, 1.56) });
      b.add('metal', new THREE.OctahedronGeometry(0.06), { p: m(w / 2, 1.1), s: [1.4, 1, 0.3] }); b.add('metal', new THREE.TorusGeometry(0.1, 0.007, 6, 30), { p: m(w / 2, 1.1) });
      b.add('metal', ball(0.032, 14), { p: [side * (w - 0.075), 1.12, z * 0.085] }); b.box('metal', 0.05, 0.2, 0.012, { p: [side * (w - 0.075), 1.12, z * 0.05] }, 0.004);
    }
    for (const y of [0.84, 1.36]) { b.box('iron', 0.4, 0.045, 0.014, { p: [side * 0.21, y, 0.066] }, 0.004); b.add('iron', cyl(0.018, 0.018, 0.13, 10), { p: [side * 0.008, y, 0.04] }); }
  };
  const inFront = (m, x, z, turn) => m.clone().multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z)), shut = openings.filter((o) => !has.has(`${o.s}:${o.k}`)), wide = places.filter((p) => !p.storey), paint = (k, s) => C(WOODS[(k * 5 + s * 3) % WOODS.length]);
  const leaves = []; // the doors' own colours, to change them later
  for (const side of [-1, 1]) { // (the left one is hinged at −x)
    const list = [...shut.map((o) => ({ m: inFront(doorAt(o.k, o.s), -side * A, -0.12, 0), c: paint(o.k, o.s), far: o.s > 0, shut: `${o.s}:${o.k}` })), ...wide.map((p) => ({ m: inFront(doorAt(p.k, 0), -side * (A + 0.02), 0.13, -side * 1.98), c: C(p.u.accent_color || views.get(p.u.id).accent || '#7a4a26').lerp(C('#5a3a28'), 0.62) }))];
for (const far of [false, true]) { const some = list.filter((q) => !!q.far === far); leaves.push([stamp(some.map((q) => q.m), leaf(side, far), ['door', (i) => some[i].c], far).find((m) => m.name === 'door'), some]); }
  }
  if (shut.length) { const m = new THREE.InstancedMesh(new THREE.ShapeGeometry(new THREE.Shape(arch().pts.map(([x, y]) => new THREE.Vector2(x, y)))), new THREE.MeshBasicMaterial({ color: '#0a0610' }), shut.length); shut.forEach((o, i) => m.setMatrixAt(i, inFront(doorAt(o.k, o.s), 0, -0.3, 0))); group.add(m); }

  // ── bookcases ── where one can walk full of real books; higher up simpler ones, which are never seen from near
  const cases = openings.filter((o) => o.s || o.k !== G).map(({ k, s }) => ({ k, s, m: caseAt(k, s) })), glassAt = caseAt(G, 0), bayRows = [];
  const bookcase = (b, first) => {
    const rows = shelves(b, { w: 1.62, top: 3.04, foot: 0.52, rows: 7, bays: 2, d: 0.33 }); if (first) bayRows.push(...rows);
    top(b);
  }, top = (b) => {
    const crest = new THREE.Shape(); crest.moveTo(-0.8, 0); crest.lineTo(0.8, 0); crest.quadraticCurveTo(0.74, 0.1, 0.5, 0.1); crest.quadraticCurveTo(0.24, 0.12, 0.17, 0.3); crest.quadraticCurveTo(0, 0.4, -0.17, 0.3); crest.quadraticCurveTo(-0.24, 0.12, -0.5, 0.1); crest.quadraticCurveTo(-0.74, 0.1, -0.8, 0); b.add('wood', slab(crest, 0.05, 0.012), { p: [0, 3.1, 0.24] }); b.add('metal', new THREE.TorusGeometry(0.082, 0.012, 8, 32), { p: [0, 3.27, 0.31] }); b.add('gem', ball(0.06, 16), { p: [0, 3.27, 0.3], s: [1, 1, 0.5] });
    for (const s of [-1, 1]) { b.add('metal', tube([[s * 0.13, 3.2, 0.31], [s * 0.3, 3.17, 0.31], [s * 0.52, 3.16, 0.31], [s * 0.66, 3.13, 0.31]], 0.008, 20, 6)); b.add('metal', ball(0.045, 14), { p: [s * 0.8, 3.18, 0.2] }); b.add('wood', cyl(0.03, 0.05, 0.06, 12), { p: [s * 0.8, 3.12, 0.2] }); }
  };
  const farcase = (b) => { // the same from across the hall
    const w = 1.62, d = 0.35; b.box('wood', w + 0.12, 0.5, d + 0.08, { p: [0, 0.25, d / 2 + 0.02] }, 0); b.box('wood', w + 0.18, 0.05, d + 0.14, { p: [0, 0.53, d / 2 + 0.05] }, 0); b.box('wood', w, 2.52, 0.03, { p: [0, 1.78, 0.02] }, 0); for (const x of [-w / 2, 0, w / 2]) b.box('wood', 0.07, 2.52, d, { p: [x, 1.78, d / 2 + 0.01] }, 0); const gap = (3.04 - 0.52 - 0.1) / 7; for (let j = 1; j < 7; j++) { b.box('wood', w, 0.03, d - 0.02, { p: [0, 0.555 + j * gap, d / 2] }, 0); b.box('metal', w - 0.05, 0.007, 0.007, { p: [0, 0.555 + j * gap, d] }, 0); }
    for (const [e, y, h] of [[0.03, 3.0, 0.07], [0.09, 3.065, 0.06], [0.16, 3.115, 0.04]]) b.box('wood', w + e * 2, h, d + e, { p: [0, y, (d + e) / 2] }, 0); for (let i = 0; i < 4; i++) b.box('wood', 0.34, 0.34, 0.03, { p: [-0.6 + i * 0.4, 0.27, d + 0.055] }, 0); top(b);
  };
  const back = (tall) => (b) => b.box('wall', WC + 0.02, tall, 0.3, { p: [0, tall / 2, -0.15] }, 0);
  stamp(cases.filter((c) => !c.s).map((c) => c.m), (b) => { bookcase(b, true); back(LOW)(b); }); stamp([glassAt], (b) => { back(LOW)(b); buildFrame(b); }); stamp(cases.filter((c) => c.s && c.s <= high).map((c) => c.m), (b) => { bookcase(b); back(UP)(b); }); stamp(cases.filter((c) => c.s > high).map((c) => c.m), (b) => { farcase(b); back(UP)(b); }, null, true);
  let dyeNear = null, dyeFar = null; const rowsOf = (some) => some.flatMap((c) => bayRows.map((r) => ({ ...r, m: r.m.clone().premultiply(c.m) }))), hidden = [];
  { const set = fillBooks(rowsOf(cases.filter((c) => c.s <= high)), 11); set.paint(COVERS); dyeNear = set.paint; set.meshes.forEach((m) => { m.computeBoundingSphere(); m.castShadow = false; group.add(m); if (m.name.startsWith('book')) hidden.push(m); }); }
  { // rounded spines in four pieces, and two gold bands
    const list = rowsOf(cases.filter((c) => c.s > high)).flatMap((r, i) => layBooks(r.w, r.h, r.d, 900 + i, { gaps: 0.1 }).map((q) => ({ ...q, m: q.m.premultiply(r.m) }))), n = 4, P = [], G = [], quad = (to, a, b2, c2, d) => to.push(...a, ...b2, ...c2, ...a, ...c2, ...d), z = (x) => 0.5 - 0.09 * (2 * x) ** 2;
    for (let i = 0; i < n; i++) { const a = i / n - 0.5, e = (i + 1) / n - 0.5; quad(P, [a, -0.5, z(a)], [e, -0.5, z(e)], [e, 0.5, z(e)], [a, 0.5, z(a)]); quad(P, [a, 0.5, z(a)], [e, 0.5, z(e)], [e, 0.5, -0.5], [a, 0.5, -0.5]); for (const y of [-0.36, 0.3]) quad(G, [a, y, z(a) + 0.006], [e, y, z(e) + 0.006], [e, y + 0.03, z(e) + 0.006], [a, y + 0.03, z(a) + 0.006]); }
    for (const x of [-0.5, 0.5]) { const q = [[x, -0.5, z(x)], [x, -0.5, -0.5], [x, 0.5, -0.5], [x, 0.5, z(x)]]; quad(P, ...(x < 0 ? q.reverse() : q)); }
    const geo = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); return g; }, cover = std({ roughness: 0.55 }), c = C('#fff');
    const body = new THREE.InstancedMesh(geo(P), cover, list.length), gilt = new THREE.InstancedMesh(geo(G), mats.metal, list.length); list.forEach((q, i) => { body.setMatrixAt(i, q.m); gilt.setMatrixAt(i, q.m); body.setColorAt(i, c.copy(COVERS[q.c % COVERS.length]).multiplyScalar(q.v)); }); dyeFar = (dyes) => { list.forEach((q, i) => body.setColorAt(i, c.copy(dyes[q.c % dyes.length]).multiplyScalar(q.v))); body.instanceColor.needsUpdate = true; }; for (const m of [body, gilt]) { m.computeBoundingSphere(); group.add(m); } hidden.push(gilt);
  }

  // ── columns, ledges, cornices ──
  const column = (h) => (b) => {
    b.box('carve', 0.46, 0.3, 0.46, { p: [0, 0.15, 0] }, 0.02); b.add('carve', lathe([[0.001, 0.3], [0.21, 0.3], [0.225, 0.34], [0.205, 0.38], [0.18, 0.39], [0.175, 0.42], [0.195, 0.45], [0.18, 0.48], [0.15, 0.5]], 30)); b.add('metal', new THREE.TorusGeometry(0.152, 0.012, 8, 36), { p: [0, 0.51, 0], r: [TAU / 4, 0, 0] });
    const s = new THREE.Shape(), n = 14; for (let i = 0; i < n * 6; i++) { const a = (i / (n * 6)) * TAU, r = 0.148 - 0.013 * abs(sin((a * n) / 2)) ** 0.6; if (i) s.lineTo(cos(a) * r, sin(a) * r); else s.moveTo(r, 0); } s.closePath(); b.add('shaft', new THREE.ExtrudeGeometry(s, { depth: h - 1.0, bevelEnabled: false }), { p: [0, h - 0.48, 0], r: [TAU / 4, 0, 0] });
    b.add('metal', new THREE.TorusGeometry(0.15, 0.014, 8, 36), { p: [0, h - 0.49, 0], r: [TAU / 4, 0, 0] }); b.add('carve', lathe([[0.145, h - 0.48], [0.15, h - 0.36], [0.18, h - 0.22], [0.245, h - 0.13], [0.001, h - 0.12]], 30));
    for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) { const a = ((i + j * 0.5) / 8) * TAU, y = h - 0.47 + j * 0.12, o = (r, q) => [cos(a) * r, q, sin(a) * r]; b.add(j ? 'metal' : 'carve', tube([o(0.152, y), o(0.172, y + 0.1), o(0.215 + j * 0.02, y + 0.17), o(0.235 + j * 0.02, y + 0.14)], 0.021 - j * 0.007, 10, 6)); }
    b.box('carve', 0.5, 0.07, 0.5, { p: [0, h - 0.085, 0] }, 0.015); b.box('carve', 0.44, 0.05, 0.44, { p: [0, h - 0.025, 0] }, 0.01);
  };
  const columnAt = (s) => corners.map((a) => wall(a, R - 0.13, base(s)));
  stamp(columnAt(0), column(3.68)); stamp(Array.from({ length: storeys - 1 }, (_, i) => columnAt(i + 1)).flat(), column(UP - 0.36), null, true);
  const N = 96, turned = (b, mat, pts, n = N) => { b.add(mat, lathe([...pts].reverse(), n)); /* (facing inwards) */ };
  once((b) => {
    turned(b, 'carve', [[R + 0.2, 3.68], [DP - 0.33, 3.68], [DP - 0.36, 3.72], [DP - 0.31, 3.76], [DP - 0.1, 3.78]]); turned(b, 'metal', [[DP - 0.35, 3.735], [DP - 0.372, 3.75], [DP - 0.35, 3.765]]);
    for (let s = 1; s <= storeys; s++) { const y = base(s), IN = edge(s); turned(b, 'carve', [[DP - 0.05, y - 0.42], [DP - 0.2, y - 0.4], [DP - 0.25, y - 0.33], [DP - 0.42, y - 0.3], [DP - 0.45, y - 0.2], [IN + 0.08, y - 0.16], [IN + 0.02, y - 0.1], [IN + 0.03, y - 0.05], [IN, y - 0.04], [IN, y], [R + 0.2, y]]); turned(b, 'metal', [[IN + 0.014, y - 0.075], [IN - 0.004, y - 0.062], [IN + 0.014, y - 0.05]]); }
  });
  { const list = []; for (let s = 1; s <= storeys; s++) for (let i = 0; i < S * 14; i++) list.push(wall((i / (S * 14)) * TAU, DP - 0.46, base(s) - 0.245)); stamp(list, (b) => { b.box('carve', 0.11, 0.075, 0.12, {}, 0); }, null, true); }
  // the edge of each ledge: gilded ironwork, low where nobody comes and higher where one can walk, with openings for the stairs
  const ironwork = (w, h) => (b) => {
    rod(b, 'metal', [-w / 2, h, 0], [w / 2, h, 0], h > 0.6 ? 0.024 : 0.016); rod(b, 'iron', [-w / 2, 0.05, 0], [w / 2, 0.05, 0], 0.01); rod(b, 'iron', [-w / 2, 0.02, 0], [-w / 2, h + 0.02, 0], h > 0.6 ? 0.016 : 0.012); b.add('metal', ball(h > 0.6 ? 0.036 : 0.026, 12), { p: [-w / 2, h + 0.05, 0] });
    if (h > 0.6) { rod(b, 'iron', [-w / 2, h - 0.13, 0], [w / 2, h - 0.13, 0], 0.008); for (const e of [-0.375, -0.125, 0.125, 0.375]) b.add('metal', new THREE.TorusGeometry(0.045, 0.007, 6, 20), { p: [w * e, h - 0.068, 0] }); rod(b, 'iron', [0, 0.05, 0], [0, h - 0.13, 0], 0.009); }
    const k = h > 0.6 ? 1.9 : 1; for (const e of [-1, 1]) b.add('iron', tube([[0, 0.06 * k, 0], [e * w * 0.3, 0.12 * k, 0], [e * w * 0.36, 0.25 * k, 0], [e * w * 0.18, 0.3 * k, 0], [e * w * 0.13, 0.22 * k, 0], [e * w * 0.2, 0.19 * k, 0]], 0.008, 22, 6)); b.add('metal', new THREE.OctahedronGeometry(0.035), { p: [0, 0.34 * k, 0], s: [0.8, 1.3, 0.5] });
  };
  { const n = S * 6, list = [], turnOf = (i) => (i / n) * TAU; for (let s = high + 1; s < storeys; s++) for (let i = 0; i < n; i++) list.push(wall(turnOf(i + 0.5), edge(s) + 0.05, base(s))); stamp(list, ironwork((TAU * (edge(high + 1) + 0.05)) / n, 0.4), null, true);
    const r = edge(1) + 0.05, w = (TAU * r) / n, gap = Math.asin(1.2 / r), near = (i, s) => stairs.find((c) => (c.s === s || c.s + 1 === s) && abs(Math.atan2(sin(turnOf(i) - c.a), cos(turnOf(i) - c.a))) < gap), rails = [];
    for (let s = 1; s <= high; s++) for (let i = 0; i < n; i++) if (!near(i, s) && !near(i + 1, s)) rails.push(wall(turnOf(i + 0.5), r, base(s))); stamp(rails, ironwork(w, RAIL));
    once((b) => { for (let s = 1; s <= high; s++) for (const c of stairs) { if (c.s !== s && c.s + 1 !== s) continue; for (const e of [-1, 1]) { // what is left between the railing and the stairs
      let i = Math.round((c.a / TAU) * n); while (near(i, s) || near(i + e, s)) i += e; const q = turnOf(i), y = base(s), P = (h) => [sin(q) * r, y + h, -cos(q) * r], z = c.r + 0.4, Q = (h) => [sin(c.a) * z + cos(c.a) * e * 1.15, y + h, -cos(c.a) * z + sin(c.a) * e * 1.15]; for (const [h, t, m] of [[RAIL, 0.024, 'metal'], [RAIL - 0.13, 0.008, 'iron'], [0.05, 0.01, 'iron']]) rod(b, m, P(h), Q(h), t); rod(b, 'iron', P(0), P(RAIL), 0.016); b.add('metal', ball(0.036, 12), { p: P(RAIL + 0.05) }); rod(b, 'iron', Q(0), Q(RAIL), 0.016); b.add('metal', ball(0.036, 12), { p: Q(RAIL + 0.05) }); } }
      // a carpet along the galleries, and a round landing under stairs that begin on one
      for (let s = 1; s <= high; s++) { const y = base(s), a = DP - 1.2, e = DP - 0.52; b.add('rug', new THREE.RingGeometry(a, e, N), { p: [0, y + 0.006, 0], r: [-TAU / 4, 0, 0] }); for (const q of [a + 0.05, e - 0.05]) b.add('metal', new THREE.RingGeometry(q - 0.012, q + 0.012, N), { p: [0, y + 0.009, 0], r: [-TAU / 4, 0, 0] }); }
      for (const c of stairs) if (c.s) b.add('carve', lathe([[0.001, -0.5], [0.1, -0.46], [0.2, -0.36], [0.7, -0.2], [1.1, -0.15], [1.24, -0.1], [1.27, -0.05], [1.27, -0.004], [0.001, -0.004]], 48), { p: [sin(c.a) * c.r, c.y, -cos(c.a) * c.r] });
    });
    stamp(Array.from({ length: high }, (_, i) => corners.map((a) => wall(a, DP - 0.06, base(i + 1)))).flat(), (b) => { const s = new THREE.Shape(); s.moveTo(0, -0.24); s.lineTo(1.2, -0.17); s.quadraticCurveTo(1.18, -0.3, 0.95, -0.32); s.quadraticCurveTo(0.5, -0.36, 0.36, -0.62); s.quadraticCurveTo(0.3, -0.8, 0.0, -0.82); s.closePath(); b.add('carve', slab(s, 0.12, 0.014), { p: [0.06, 0, 0], r: [0, -TAU / 4, 0] }); b.add('metal', ball(0.05, 14), { p: [0, -0.33, 1.04] }); }); // brackets that carry the galleries
    for (const c of stairs) { const b = new Builder(null); buildStairs(b, c, fine); const g = b.build(mats, TILE); g.userData.meshes?.forEach((m) => { m.receiveShadow = true; m.castShadow = true; }); g.applyMatrix4(wall(c.a, c.r, c.y)); group.add(g); }
  }
  const band = []; { const written = script(undefined, ribs, TAU * DP); written.repeat.x = -1; band.push(written); const g = new THREE.CylinderGeometry(DP - 0.09, DP - 0.09, 0.56, 128, 1, true), m = new THREE.Mesh(g, std({ map: written, emissiveMap: written, emissive: '#ffb45a', emissiveIntensity: 0.75, roughness: 0.5, side: THREE.BackSide })); m.position.y = 4.05; group.add(m); band.push(m.material); }

  // ── lanterns ──
  const sparks = [], lantern = (b, y = 0, k = 1) => { const q = (v) => v * k; b.add('metal', lathe([[0.001, y + q(0.225)], [q(0.115), y + q(0.225)], [q(0.1), y + q(0.24)], [q(0.03), y + q(0.31)], [0.001, y + q(0.34)]], 6)); b.add('metal', lathe([[0.001, y], [q(0.105), y], [q(0.105), y + q(0.02)], [0.001, y + q(0.025)]], 6)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; rod(b, 'metal', [sin(a) * q(0.096), y + q(0.02), cos(a) * q(0.096)], [sin(a) * q(0.096), y + q(0.23), cos(a) * q(0.096)], q(0.007), q(0.007), 6); } b.add('glass', new THREE.CylinderGeometry(q(0.09), q(0.09), q(0.2), 6, 1, true), { p: [0, y + q(0.125), 0] }); b.add('wax', cyl(q(0.034), q(0.036), q(0.09), 14), { p: [0, y + q(0.07), 0] }); b.add('flame', lathe([[0.001, 0], [q(0.014), q(0.016)], [q(0.01), q(0.036)], [0.001, q(0.062)]], 10), { p: [0, y + q(0.12), 0] }); b.add('metal', new THREE.TorusGeometry(q(0.03), q(0.006), 6, 20), { p: [0, y + q(0.365), 0] }); };
  { const list = []; for (let s = 0; s < storeys; s++) corners.forEach((a, i) => { if (s && (i + s) % 2) return; list.push(wall(a, R - 0.28, base(s) + 1.72)); sparks.push([sin(a) * (R - 0.53), base(s) + 1.89, -cos(a) * (R - 0.53), s ? 0.75 : 0.95]); }); stamp(list, (b) => { b.box('metal', 0.07, 0.3, 0.03, { p: [0, 0.42, 0.01] }, 0.01); b.add('metal', tube([[0, 0.34, 0.02], [0, 0.42, 0.13], [0, 0.55, 0.2], [0, 0.55, 0.26], [0, 0.43, 0.25]], 0.012, 26, 7)); const q = Object.create(b); q.add = (m, g, at) => { const M = at instanceof THREE.Matrix4 ? at.clone() : new THREE.Matrix4().compose(V(...(at?.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(at?.r || [0, 0, 0]))), V(...(Array.isArray(at?.s) ? at.s : [at?.s || 1, at?.s || 1, at?.s || 1]))); b.add(m, g, new THREE.Matrix4().makeTranslation(0, 0.05, 0.25).multiply(M)); return q; }; lantern(q); }); }
  // on the floor between the doors: books in piles, with a lantern on them
  const bays = new Set(stairs.filter((c) => !c.s).map((c) => bayOf(c, S))), piles = all.filter((k) => (k % 2 === 0 || S > 10) && !bays.has(k) && k !== G).map((k) => (k + 0.5) * unit), pileAt = piles.map((a, i) => wall(a + (i % 2 ? 0.55 : -0.55) / DC, DC - 0.72, 0, (i % 5) * 0.4)); piles.forEach((_, i) => { const p = V(0, 0.52, 0).applyMatrix4(pileAt[i]); sparks.push([p.x, p.y, p.z, 0.8]); });
  stamp(pileAt, (b) => { let y = 0; ['red', 'blue', 'tan', 'green', 'red', 'dark'].forEach((c, i) => { const t = 0.05 + ((i * 7) % 4) * 0.009, h = 0.44 - i * 0.026; addBook(b, lying(0.01 * ((i % 3) - 1), y, 0.01 * (i % 2), t, h, h * 0.72, i * 0.55 - 0.7), { cover: c, page: 'paper', gilt: 'metal', g: i % 4 }); y += t; }); lantern(b, y, 1.15); });

  // ── ivy ── hanging over some of the ledges
  { const L = [], c = C('#fff'), n = byDetail(16, 30, 44), stems = [], shape = new THREE.Shape(); [[0, 0], [0.5, 0.18], [0.62, 0.5], [0.3, 0.55], [0, 1], [-0.3, 0.55], [-0.62, 0.5], [-0.5, 0.18]].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    for (let s = 1; s <= min(storeys, 5); s++) corners.forEach((a0) => { const IN = edge(s); if (rnd() > 0.42 || stairs.some((c) => (c.s === s || c.s + 1 === s) && abs(Math.atan2(sin(a0 - c.a), cos(a0 - c.a))) * IN < 1.7)) return; for (let j = 0; j < 3; j++) { const a = a0 + ((rnd() - 0.5) * 0.9) / R, long = 0.5 + rnd() * 1.5, pts = []; let u = a; for (let q = 0; q <= 8; q++) { u += ((rnd() - 0.5) * 0.09) / R; pts.push([sin(u) * (IN - 0.03 + 0.02 * sin(q)), base(s) + 0.03 - (long * q) / 8, -cos(u) * (IN - 0.03 + 0.02 * sin(q))]); } stems.push(pts); for (let q = 0; q < n * (long / 1.4); q++) { const t = rnd() * 7.99, f = Math.floor(t), p = V(...pts[f]).lerp(V(...pts[f + 1]), t - f), size = 0.05 + rnd() * 0.05; L.push([new THREE.Matrix4().compose(p.add(V((rnd() - 0.5) * 0.07, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.07)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5 + rnd(), -a + (rnd() - 0.5) * 1.6, Math.PI + (rnd() - 0.5) * 1.8)), V(size, size, size)), rnd()]); } } });
    if (L.length) { const m = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape), mats.leaf, L.length); L.forEach(([q, k], i) => { m.setMatrixAt(i, q); m.setColorAt(i, c.set('#2c4a22').lerp(C(k > 0.9 ? '#b0703a' : '#6f9a48'), k)); }); m.computeBoundingSphere(); group.add(m); once((b) => stems.forEach((p) => b.add('trunk', tube(p, 0.006, 16, 5)))); } }

  // ── the night above ──
  const skyPx = byDetail(1024, 2048, 2048); let sky = night(skyPx); const RISE = R * 0.6, domeMat = new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, color: '#cfcfe6' }); sky.repeat.set(2, 1);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 0.1, 72, 28, 0, TAU, 0, TAU / 4), domeMat); dome.scale.y = RISE / R; dome.position.y = TOP; group.add(dome);
  once((b) => { const on = (a, t, r = R) => [sin(a) * r * cos(t), TOP + RISE * sin(t) * (r / R), -cos(a) * r * cos(t)]; for (let i = 0; i < S; i++) { const a = (i + 0.5) * unit; b.add('metal', tube(Array.from({ length: 11 }, (_, j) => on(a, (j / 10) * 1.44)), 0.05, 40, 7)); } for (const t of [0.42, 0.86, 1.24]) b.add('metal', new THREE.TorusGeometry(R * cos(t), 0.04, 8, 90), { p: [0, TOP + RISE * sin(t), 0], r: [TAU / 4, 0, 0] }); b.add('metal', new THREE.TorusGeometry(R * cos(1.44), 0.11, 10, 60), { p: [0, TOP + RISE * sin(1.44), 0], r: [TAU / 4, 0, 0] }); });
  const hung = new THREE.Group(), swing = []; group.add(hung);
  const hang = (x, z, y, make, turn) => { const b = new Builder(), g = new THREE.Group(); make(b); g.add(b.build(mats, TILE)); g.position.set(x, y, z); const up = RISE * Math.sqrt(max(0, 1 - (x * x + z * z) / R / R)) + TOP; const line = new THREE.Mesh(cyl(0.006, 0.006, up - y, 6), mats.metal); line.position.set(x, (up + y) / 2, z); hung.add(line, g); swing.push([g, turn]); g.traverse((o) => { o.userData.turns = true; }); };
  const starred = (k) => (b) => { for (const [n, r, q] of [[4, k, 0.17], [4, k * 0.62, 0.2]]) { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU + (r < k ? TAU / 8 : 0), e = i % 2 ? r * q * 1.5 : r; if (i) s.lineTo(cos(a) * e, sin(a) * e); else s.moveTo(cos(a) * e, sin(a) * e); } s.closePath(); for (const [x, y] of [[0, 0], [0, TAU / 4], [TAU / 4, TAU / 8]]) b.add('metal', slab(s, 0.012, 0.012), { p: [0, -k, 0], r: [x, y, 0] }); } };
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = R * (0.24 + 0.5 * ((i * 0.618) % 1)); hang(sin(a) * r, cos(a) * r, TOP + 0.6 - ((i * 1.37) % 3.6), starred(0.13 + (i % 4) * 0.045), 0.25 + (i % 3) * 0.12); }
  hang(-R * 0.3, -R * 0.36, TOP - 1.1, (b) => { const s = new THREE.Shape(); s.absarc(0, 0, 0.42, 0.75, TAU - 0.75, false); s.absarc(0.21, 0, 0.35, TAU - 0.95, 0.95, true); b.add('metal', slab(s, 0.05, 0.025), { p: [0, -0.44, 0] }); }, 0.12);
  hang(R * 0.24, -R * 0.3, TOP - 1.5, (b) => { for (const [r, x, z] of [[0.52, 0, 0], [0.49, TAU / 4, 0], [0.46, 0.4, 0.5], [0.43, TAU / 4, 1.1]]) { b.add('metal', new THREE.TorusGeometry(r, 0.016, 8, 72), { p: [0, -0.55, 0], r: [x, z, 0] }); } b.add('gem', ball(0.15, 24), { p: [0, -0.55, 0] }); rod(b, 'metal', [-0.3, -0.95, 0], [0.3, -0.15, 0], 0.01); }, 0.3);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.5, r = R * 0.62, y = LOW + 1.1 + (i % 3) * 1.3; hang(sin(a) * r, cos(a) * r, y, (b) => lantern(b, -0.75, 2), 0.05); sparks.push([sin(a) * r, y - 0.48, cos(a) * r, 1.9]); }

  // ── the points of light round every flame, and dust in the air ──
  const dot = spark(); textures.push(dot); const points = (list, size, colour, power) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((p) => p.slice(0, 3)), 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(list.map((p) => p[3] || 1), 1)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dot: { value: dot }, c: { value: C(colour) }, size: { value: size }, power: { value: power }, t: { value: 0 }, high: { value: 900 } }, vertexShader: 'attribute float k; uniform float size, t, high; varying float g; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); g=.86+.14*sin(t*7.+position.x*9.+position.z*5.)*sin(t*3.1+position.x*4.); gl_Position=projectionMatrix*q; gl_PointSize=min(high*.5, size*k*high*projectionMatrix[1][1]*.5/max(.2,-q.z)); }', fragmentShader: 'uniform sampler2D dot; uniform vec3 c; uniform float power; varying float g; void main(){ gl_FragColor=vec4(c*texture2D(dot,gl_PointCoord).a*power*g,1.); }' }), o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; o.onBeforeRender = (r) => { const T = r.getRenderTarget(); m.uniforms.high.value = T ? T.height : r.domElement.height; }; group.add(o); return o; };
  const glows = points(sparks, 1.15, '#ff9a3c', 0.42), dust = points(Array.from({ length: byDetail(90, 220, 340) }, () => { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (DP - 0.8); return [sin(a) * r, rnd() ** 1.4 * TOP, cos(a) * r, 0.5 + rnd()]; }), 0.045, '#ffd9a0', 0.8);

  // ── what is behind the doors ──
  const veil = (u) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { far: { value: null }, mid: { value: null }, near: { value: null }, farther: { value: null }, wider: { value: null }, stand: { value: null }, rows: { value: new THREE.Vector4(3, 3, 3, 3) }, stands: { value: 0 }, stars: { value: 0 }, lie: { value: new THREE.Vector4(1.6, 1.25, 0, 3) }, land: { value: 0 }, wings: { value: 0 }, deep: { value: 1 }, hue: { value: C(u).multiplyScalar(1) }, t: { value: 0 }, open: { value: 0 }, lit: { value: 0 }, still: { value: null }, live: { value: null }, size: { value: new THREE.Vector2(1, 1) }, scene: { value: 0 }, now: { value: 0 } } });
  const archShape = new THREE.ShapeGeometry(new THREE.Shape(arch().pts.map(([x, y]) => new THREE.Vector2(x, y)))), reach = new THREE.BoxGeometry(WP - 0.5, 3.6, 0.5), unseen = new THREE.MeshBasicMaterial({ visible: false }), stations = new Map(), targets = [], doors = [], byId = new Map();
  const station = (id, k, s, more = {}, m = doorAt(k, s)) => { const q = new THREE.Mesh(reach, unseen); q.applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.8, 0))); q.userData = { station: id }; group.add(q); targets.push(q); const a = k * unit; stations.set(id, { id, k, s, a, look: V(0, 1.6, 0).applyMatrix4(m), stand: V(sin(a) * (DP - 3.7), 0, -cos(a) * (DP - 3.7)), ...more }); };
  const plates = []; const plaque = (m, name, small, hue, up = 3.445) => { const t = plate(name, small, hue); const o = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.316, 0.04), [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? std({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.16, roughness: 0.4 }) : mats.metal))); o.applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, up, 0.24))); group.add(o); plates.push({ mat: o.material[4], t, of: [name, small, hue] }); return o; };
  const nameOf = new Map(universes.map((u) => [u.id, u.name])), jobs = [], sizes = places.length > 24 ? 0.5 : places.length > 12 || isPlain() ? 0.7 : 1; let dead = false;
  let vistas = null, reflecting = 0; const here = V(0, 0, 0), eye = V(0, 0, 0);
  const gaze = (d) => orb.scry(d?.view ? { far: d.view.far, mid: d.view.flat || d.view.mid, near: d.vista?.shot.texture || d.view.near } : null, d?.hue);
  // how it lies behind the door, and what stands in it upon that land; a flat picture hangs behind whatever stands before it
  const lay = (d) => { const l = d.view?.lie || FLAT, q = d.mat.uniforms, s = d.look.scene; if (d.vista && s) { d.vista.place(s, l); q.deep.value = d.vista.deep; } q.lie.value.set(l.eye, l.mid, l.y, l === FLAT && d.vista ? min(14, Math.max(l.far, d.vista.back + 0.6)) : l.far); q.land.value = l.land; q.rows.value.set(...l.rows); q.stars.value = l.stars ? 1 : 0; q.wings.value = d.view?.farther ? 1 : 0; };
  const show = (d) => { d.shows = (d.shows || 0) + 1; const mine = d.shows; jobs.push(async () => { // paints, or fetches, what is behind a door
    const { u } = d, v = views.get(u.id), src = pictureOf(d.look, u), own = src ? await picturePlace(src, d.first, sizes) : null, gone = () => dead || d.shows !== mine; if (gone()) { own?.dispose(); return; } const at = d.look.place, w = own || paintPlace(at?.p || v.place, at?.s || v.seed, sizes, at), q = d.mat.uniforms, old = d.view; d.view = w; q.far.value = w.far; q.mid.value = w.mid; q.near.value = w.near; q.farther.value = w.farther || w.far; q.wider.value = w.wider || w.mid; q.stand.value = w.stand || w.mid; q.stands.value = w.stand ? 1 : 0; lay(d); d.hue = (!own && at && w.hue) || v.accent || w.hue; q.hue.value.set(d.hue); d.shown = true; orb.forget(old); old?.dispose(); hued(); if (gazing === d) gaze(d);
    const s = d.look.scene, was = d.vista; if (!s) { d.vista = null; q.scene.value = 0; was?.dispose(); lay(d); if (gazing === d) gaze(d); return; } if (was && was.src === s.src) return; vistas ||= createVistas(); try { const it = await vistas.open(s, doorAt(d.k, d.storey)); if (gone()) { it.dispose(); return; } was?.dispose(); it.src = s.src; d.vista = it; lay(d); q.still.value = it.shot.texture; q.live.value = it.shot.texture; q.scene.value = 1; if (gazing === d) gaze(d); } catch (err) { console.warn('The 3D scene behind a door could not be opened', err); d.vista = null; q.scene.value = 0; was?.dispose(); ship.onBad?.(u.id, err); }
  }); };
  for (const p of places) {
    const { u, k, storey } = p, v = views.get(u.id), m = doorAt(k, storey), mat = veil(v.accent || hueOf(v.place)), o = new THREE.Mesh(archShape, mat), d = { ...p, mat, o, lit: 0, to: 0, hue: v.accent || hueOf(v.place), first: v.accent || hueOf(v.place), shown: false, wake: 0 }; o.applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.26))); group.add(o); doors.push(d); byId.set(u.id, d);
    const from = u.parent_universe_id && nameOf.has(u.parent_universe_id) && u.parent_universe_id !== u.id ? u.parent_universe_id : ''; d.from = from; station(`u:${u.id}`, k, storey, { u }); plaque(m, u.name, from ? `branched from ${nameOf.get(from) || 'another universe'}${stardate(u) ? `, ${stardate(u)}` : ''}` : '', d.hue);
    d.look = parseView(u.portal_view); show(d); o.onBeforeRender = (renderer, scene, camera) => { // a 3D scene behind it: alive in the doors nearest to you, a still picture in the others
      const q = mat.uniforms, it = d.vista; q.now.value = 0; if (it && !reflecting) { here.setFromMatrixPosition(o.matrixWorld); eye.setFromMatrixPosition(camera.matrixWorld); it.far = eye.distanceTo(here); vistas.still(renderer, it, scene.environment); if (d.alive && d.wake > 0.01) { const to = renderer.getRenderTarget(); if (to) q.size.value.set(to.width, to.height); else renderer.getDrawingBufferSize(q.size.value); q.live.value = vistas.look(renderer, it, camera, scene.environment, q.size.value, o); q.now.value = d.wake; } } mat.uniformsNeedUpdate = true; };
  }
  shut.forEach((o) => { if (o.s > high) return; station(o.s ? `new:${o.k}:${o.s}` : `new:${o.k}`, o.k, o.s); });
  for (const c of stairs) { const q = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, c.rise + 0.9, 20), unseen); q.position.set(sin(c.a) * c.r, c.y + (c.rise + 0.9) / 2, -cos(c.a) * c.r); q.userData = { station: c.id }; group.add(q); targets.push(q); }
  station('exit', G + 0.5, 0, { d: DC }, glassAt); plaque(glassAt, 'The way out', 'to your list of universes', '#8fb4ff', 3.53);
  const pools = wide.length && new THREE.InstancedMesh(new THREE.PlaneGeometry(2.9, 3.1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: POOL_V, fragmentShader: POOL_F }), wide.length); if (pools) { wide.forEach((p, i) => { pools.setMatrixAt(i, doorAt(p.k, 0).multiply(new THREE.Matrix4().makeRotationX(-TAU / 4).setPosition(0, 0.014, 1.6))); pools.setColorAt(i, C('#000')); }); pools.renderOrder = 2; pools.frustumCulled = false; group.add(pools); }

  // golden threads from a universe to those that branched from it
  const threads = doors.filter((d) => d.from).map((d) => { const f = byId.get(d.from), on = (q, h, r = DP - 0.42) => V(sin(q.k * unit) * r, base(q.storey) + h, -cos(q.k * unit) * r), a = on(f, 3.645), e = on(d, 3.645); let turn = ((d.k - f.k) * unit) % TAU; if (turn > Math.PI) turn -= TAU; if (turn < -Math.PI) turn += TAU; const n = 40, pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = f.k * unit + turn * t, r = DP - 0.42 - (f.storey === d.storey ? 0.03 : 0.75) * sin(t * Math.PI) ** 0.5; return V(sin(q) * r, a.y + (e.y - a.y) * t, -cos(q) * r); }); const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, 0.012, 7), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: 'varying float u; void main(){ u=uv.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float u; uniform float t; void main(){ float p=pow(.5+.5*cos(6.2832*(u*2.-t*.22)),24.); gl_FragColor=vec4(vec3(1.,.62,.2)*(.75+p*3.2),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.userData.turns = true; group.add(m); return m; });

  // ── the floor ──
  const art = inlay(byDetail(1024, 2048, 2048), S); textures.push(art); const edges = createEdges(S, art.image.width, byDetail(2048, 3072, 3072)), SIZE = (DP + 0.1) * 2, round = new THREE.CircleGeometry(R + 0.1, 96);
  const mirror = new Reflector(round, { textureWidth: byDetail(512, 1024, 1536), textureHeight: byDetail(512, 1024, 1536), clipBias: 0.002, shader: { name: 'InlaidFloor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, art: { value: art }, edges: { value: null }, size: { value: SIZE }, slate: { value: null }, gilt: { value: null } }, vertexShader: FLOOR_V, fragmentShader: floorF(edges.glsl) } }); mirror.material.uniforms.art.value = art; mirror.material.uniforms.edges.value = edges.map; { const draw = mirror.onBeforeRender; mirror.onBeforeRender = function (renderer, ...more) { edges.before(renderer); draw.call(this, renderer, ...more); }; } const slate = mirror.material.uniforms.slate.value = V(1, 1, 1), giltOf = mirror.material.uniforms.gilt.value = V(1, 1, 1); mirror.rotation.x = -TAU / 4; group.add(mirror);
  { const draw = mirror.onBeforeRender; mirror.onBeforeRender = function (...a) { if (reflecting) return; reflecting = 1; hidden.forEach((m) => { m.visible = false; }); try { draw.apply(this, a); } finally { reflecting = 0; hidden.forEach((m) => { m.visible = true; }); } }; }
  const flat = (r) => { const g = new THREE.CircleGeometry(r, 72), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / SIZE + 0.5, p.getY(i) / SIZE + 0.5); return g; }, floorMat = std({ map: art, roughness: 0.3, metalness: 0.25 }), plain = new THREE.Mesh(flat(R + 0.1), floorMat); plain.rotation.x = -TAU / 4; plain.visible = false; plain.receiveShadow = true; plain.onBeforeRender = edges.before; group.add(plain);
  floorMat.onBeforeCompile = (q) => { q.uniforms.edges = { value: edges.map }; q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D edges;\n${edges.glsl}`).replace('#include <map_fragment>', 'vec3 cut=inlaid(map,edges,vMapUv); diffuseColor.rgb*=pow(mix((vec3(38.,28.,34.)+vec3(70.,50.,46.)*cut.g)/255.*(1.-cut.b*.6),vec3(224.,164.,78.)/255.,cut.r),vec3(2.2));'); };

  // ── the magic mirror ── (while it is drawn, the floor in it is the plain one, and none reflects another)
  const glass = createGlass({ px: byDetail(384, 640, 896), busy: () => !!reflecting, around(on) { reflecting = on ? 1 : 0; hidden.forEach((m) => { m.visible = !on; }); if (polished) { mirror.visible = !on; plain.visible = on; } } }); glass.glass.applyMatrix4(glassAt.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.055))); group.add(glass.glass);

  // ── the disc in the middle, that rises to the higher doors ──
  const disc = new THREE.Group(); { const top = new THREE.Mesh(flat(DISC), floorMat); top.onBeforeRender = edges.before; top.rotation.x = -TAU / 4; const b = new Builder(); b.add('metal', lathe([[0.001, -0.7], [0.06, -0.6], [0.12, -0.42], [DISC * 0.4, -0.34], [DISC * 0.8, -0.2], [DISC * 0.86, -0.13], [DISC, -0.09], [DISC + 0.05, -0.07], [DISC + 0.05, -0.02], [DISC, 0]], 72)); b.add('gem', ball(0.13, 20), { p: [0, -0.68, 0] }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.add('gem', ball(0.035, 12), { p: [sin(a) * (DISC + 0.045), -0.045, cos(a) * (DISC + 0.045)] }); } disc.add(top, b.build(mats, TILE)); disc.traverse((o) => { o.userData.turns = true; }); disc.visible = false; group.add(disc); }
  const orb = createBall({ mats, tile: TILE, dot, smooth: fine }); group.add(orb.group); orb.hit.userData.station = 'ball'; targets.push(orb.hit); let gazing = null; // (it goes up and down with the disc)

  // ── light ── most of it warm, from the lamps; the rest from the doors, and a little from the night
  const lights = [], light = (x, y, z, c, k, reach) => { const l = new THREE.PointLight(c, k, reach, 1.6); l.position.set(x, y, z); l.userData.k = k; group.add(l); lights.push(l); return l; };
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.31; light(sin(a) * (DP - 1.5), 2.7, -cos(a) * (DP - 1.5), '#ff9d4e', 8.5 * (R / 7.7), 11); } for (let s = 1; s < storeys && s < 5; s++) { const a = s * 2.2; light(sin(a) * R * 0.32, base(s) + 1.5, cos(a) * R * 0.32, '#ff9d50', 10 * (R / 7.7) ** 1.5, 17); }
  const tinted = [0, 1, 2].map((i) => { const a = (i - 1) * 0.95; const l = light(sin(a) * (DP - 1.6), 1.9, -cos(a) * (DP - 1.6), '#8f78ff', 0, 8); l.userData.a = a; return l; });
  const hemi = new THREE.HemisphereLight('#6a78d8', '#3a2430', 0.4); group.add(hemi); const moon = new THREE.SpotLight('#a9b8ff', 260 * (TOP / 16.6) ** 2, 0, 0.62, 0.7, 2); moon.position.set(R * 0.3, TOP + RISE * 0.7, R * 0.34); moon.target.position.set(-R * 0.12, 0, -R * 0.3); moon.castShadow = true; moon.shadow.mapSize.setScalar(byDetail(1024, 2048, 2048)); moon.shadow.camera.near = 1; moon.shadow.camera.far = TOP * 2.2; moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03; group.add(moon, moon.target);
  dome.castShadow = false;
  function hued() { // the colours the doors have now
    const c = C('#fff'); if (pools) { wide.forEach((p, i) => { const d = byId.get(p.u.id); pools.setColorAt(i, c.set(d.hue).multiplyScalar(d.shown ? 1 : 0.4)); }); pools.instanceColor.needsUpdate = true; }
    tinted.forEach((l) => { let best = null, far = 9; wide.forEach((p) => { let q = abs(p.k * unit - l.userData.a) % TAU; q = min(q, TAU - q); if (q < far) { far = q; best = byId.get(p.u.id); } }); if (!best || far > 0.6) { l.intensity = 0; return; } l.color.set(best.hue); l.intensity = 6; });
  }
  hued();

  // the bookcases one can come to are the way to the Multiversal Library
  cases.forEach((c) => { if (c.s > high) return; const q = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.0, 0.42), unseen); q.applyMatrix4(c.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.55, 0.21))); q.userData = { station: 'library' }; group.add(q); targets.push(q); });

  // ── colours ── each material keeps to what it is in candlelight, moved as far as the colour of its part has moved
  const FIRST = HALL_THEMES.candle, was = new Map(), white = C('#fff'), shift = (obj, key, part, now, most = 1.2) => { const o = obj[key]; if (!was.has(o)) was.set(o, o.clone()); const a = was.get(o), f = C(FIRST[part]), t = C(now); for (const k of ['r', 'g', 'b']) o[k] = min(max(most, a[k]), (a[k] * t[k]) / f[k]); return o; };
  const dyes = (hue) => (hue ? [0.6, 0.85, 1.1, 0.72, 1.3, 0.5].map((k, i) => { const c = C(hue), h = c.getHSL({}); return c.setHSL((h.h + (i % 3 - 1) * 0.025 + 1) % 1, h.s, min(0.75, h.l * k)); }) : COVERS), drawn = { metal: FIRST.metal, sky: FIRST.sky, books: null, doors: null, each: '{}', wood: FIRST.wood }; let later = 0;
  const closed = (c, first, key, L) => { c.copy(first); if (L.each[key]) c.set(L.each[key]); else if (L.doors) c.lerp(C(L.doors), 0.86); return c; }; // the colour of a closed door
  const redraw = (L) => { // what is painted, and takes a moment
    if (dead) return; if (drawn.metal !== L.metal) { drawn.metal = L.metal; const first = L.metal === FIRST.metal, ink = `#${C(L.metal).lerp(white, 0.35).getHexString()}`, t = script(first ? undefined : ink, ribs, TAU * DP); t.repeat.x = -1; band[0].dispose(); band[0] = t; Object.assign(band[1], { map: t, emissiveMap: t }); plates.forEach((p) => { p.t.dispose(); p.t = plate(...p.of, first ? undefined : L.metal); Object.assign(p.mat, { map: p.t, emissiveMap: p.t }); }); }
    if (drawn.sky !== L.sky) { drawn.sky = L.sky; const t = night(skyPx, L.sky === FIRST.sky ? '' : L.sky); t.repeat.set(2, 1); sky.dispose(); sky = t; domeMat.map = t; }
  };
  const setLook = (kept, now = false) => {
    const L = lookOf(kept); for (const m of ['wall', 'stone', 'carve', 'shaft']) shift(mats[m], 'color', 'walls', L.walls); shift(mats.wood, 'color', 'wood', L.wood); shift(mats.metal, 'color', 'metal', L.metal); shift(mats.rug, 'color', 'carpet', L.carpet);
    shift(band[1], 'emissive', 'light', L.metal === FIRST.metal ? FIRST.light : L.light); if (L.metal !== FIRST.metal) band[1].emissive.set('#ffffff');
    const at = (v, part, to) => { const f = C(FIRST[part]), t = C(to); v.set(min(6, t.r / f.r), min(6, t.g / f.g), min(6, t.b / f.b)); }; at(slate, 'floor', L.floor); at(giltOf, 'metal', L.metal); shift(floorMat, 'color', 'floor', L.floor, 2);
    for (const [m, k, most] of [['flame', 'color', 3.6], ['wax', 'emissive'], ['glass', 'color'], ['glass', 'emissive']]) shift(mats[m], k, 'light', L.light, most); shift(glows.material.uniforms.c, 'value', 'light', L.light); for (const l of lights) if (!tinted.includes(l)) { shift(l, 'color', 'light', L.light); const g = l.color.r * 0.3 + l.color.g * 0.6 + l.color.b * 0.1, w = was.get(l.color); l.userData.k = (l.userData.k0 ??= l.userData.k) * L.bright * min(1.6, max(0.6, (w.r * 0.3 + w.g * 0.6 + w.b * 0.1) / g)); l.intensity = l.userData.k; } hemi.intensity = 0.4 * L.bright; glows.material.uniforms.power.value = 0.42 * min(1.2, L.bright);
    if (drawn.books !== L.books) { drawn.books = L.books; const d = dyes(L.books); dyeNear(d); dyeFar(d); } const each = JSON.stringify(L.each); if (drawn.doors !== L.doors || drawn.each !== each || drawn.wood !== L.wood) { drawn.doors = L.doors; drawn.each = each; drawn.wood = L.wood; const c = C('#fff'), a = C(FIRST.wood), w = C(L.wood); for (const [m, some] of leaves) { if (!m) continue; some.forEach((q, i) => { c.copy(q.c); if (q.shut) closed(c, q.c, q.shut, L); else for (const k of ['r', 'g', 'b']) c[k] = min(1, (c[k] * w[k]) / a[k]); m.setColorAt(i, c); }); m.instanceColor.needsUpdate = true; } }
    clearTimeout(later); if (now) redraw(L); else later = setTimeout(() => redraw(L), 220);
  };

  // ── moving about ──
  let storey = 0, lift = 0, aboard = null, afloat = false, t = 0, polished = true, passing = false, busy = false, wait = 0, still0 = false, lookAt = null; const loose = V(0, 0, 0), spotOf = V(0, 0, 0); let settle = 7;
  // on foot, or on the disc in the middle (aboard: the one who stands on it; the disc comes to fetch them wherever they are)
  const outside = (me, s) => { // the walls: through an open door, along the others and the bookcases
    const r = hypot(me.x, me.z), a = Math.atan2(me.x, -me.z), aside = r * sin(a - (G + 0.5) * unit); if (!s && cos(a - (G + 0.5) * unit) > 0 && abs(aside) < 0.55 && r > DC - 1.1) { if (r > DC - 0.45 && ship.onArrive) { const f = ship.onArrive; passing = true; setTimeout(() => f('exit'), 0); } return; } /* up to the magic mirror, and through it */ const k = ((Math.round(a / unit) % S) + S) % S, off = r * sin(a - Math.round(a / unit) * unit), door = has.get(`${s}:${k}`); if (door && abs(off) < 0.5) { if (r > DP - 0.35 && ship.onArrive) { const f = ship.onArrive; passing = true; setTimeout(() => f(`u:${door.u.id}`), 0); } return; }
    const far = s ? DP - 0.66 : DP - 0.95, m = abs(off) < 0.85 && r > DP - 0.9 && door ? r : far; if (r > m) { me.x *= m / r; me.z *= m / r; } else if (door && r > DP - (s ? 0.62 : 0.9)) { const e = Math.sign(off) * 0.48, c = k * unit, q = r * cos(a - c); me.x = sin(c) * q + cos(c) * e; me.z = -cos(c) * q + sin(c) * e; }
  };
  const feet = createFeet({ stairs, base, edge, reach: DP, outside, firm: pileAt.map((q) => ({ x: q.elements[12], z: q.elements[14], r: 0.26 })) }), wayOf = new Map(stairs.map((c) => [c.id, c])), walking = () => !aboard, at = () => (aboard ? storey : feet.s);
  const hop = (r) => (storey ? 1.15 * Math.exp(-(((r - edge(storey)) / 0.5) ** 2)) : 0); // over the railing, between the open middle and a gallery
  const placeOf = (id) => stations.get(id), rad = (s) => (!s ? DP - 3.7 : aboard ? DISC - 0.35 : DP - 1.12), poseOf = (q, r = rad(q.s)) => ({ x: sin(q.a) * r, z: -cos(q.a) * r, yaw: -q.a, pitch: q.s && !aboard ? 0.1 : 0.03 });
  const nearStairs = (me) => { if (aboard) return null; if (feet.st) return feet.st; let best = null, far = 1.9; for (const c of stairs) { if (c.s !== feet.s && c.s + 1 !== feet.s) continue; const dx = sin(c.a) * c.r - me.x, dz = -cos(c.a) * c.r - me.z, d = hypot(dx, dz), face = (-sin(me.yaw) * dx - cos(me.yaw) * dz) / (d || 1); if (d < far && face > 0.5) { far = d; best = c; } } return best; };
  const part = (pace) => { // the disc and the ball fly to where they belong now, rather than being there at once
    const at = disc.position.clone(); if (aboard) { const r = hypot(aboard.x, aboard.z), off = max(0, r - (DISC - 0.35)); disc.position.set(r ? (aboard.x * off) / r : 0, lift, r ? (aboard.z * off) / r : 0); } else disc.position.set(0, 0.002, 0); loose.add(at).sub(disc.position); settle = pace; };
  const ship = {
    group, stations, shadows: true, sunless: true, night: true, open: true, shine: 0.2, high: TOP + 3, floor: plain, plan, used, reach: DP,
    home: { x: 0, z: DP - 3, yaw: 0, pitch: 0.14 }, front: { x: 0, z: 0, yaw: 0, pitch: 0.1 }, bounds: { x: R + 2, z0: -R - 2, z1: R + 2 }, blocks: [{ x: 0, z: 0, r: BALL_CLEAR }], bodies: null, onArrive: null, onBad: null,
    clearWay(o, d, far) { const m = DP - 0.55, a = d.x * d.x + d.z * d.z, b = o.x * d.x + o.z * d.z, c = o.x * o.x + o.z * o.z - m * m; return a < 1e-6 ? far : max(0, min(far, (Math.sqrt(max(0, b * b - a * c)) - b) / a)); }, // how far one can look that way before the wall
    ground: (x, z) => (aboard ? lift + hop(hypot(x, z)) : feet.y), free: (x, z, y, r) => feet.free(x, z, y, r), levelOf: (y) => feet.levelOf(y), get storey() { return at(); }, get floors() { return high + 1; }, get aboard() { return !!aboard; }, get lifting() { return !!aboard && abs(lift - base(storey)) > 0.02; }, spot: (id) => placeOf(id) || wayOf.get(id),
    near(me) { // the door before you, or else the stairs
      let best = null, k = aboard || !feet.s ? DP + 2 : 2.4; const r = hypot(me.x, me.z), s = at(), way = nearStairs(me); if (feet.st && !aboard) return way; stations.forEach((q) => { if (q.s !== s) return; const dx = sin(q.a) * DP - me.x, dz = -cos(q.a) * DP - me.z, d = hypot(dx, dz), face = (-sin(me.yaw) * dx - cos(me.yaw) * dz) / d; if (face > 0.9 && d < k && (s || r > DP - 5)) { k = d; best = q; } }); { const d = r, face = (sin(me.yaw) * me.x + cos(me.yaw) * me.z) / (r || 1); if ((aboard ? r < 1.6 : !feet.s) && d < 2.3 && face > 0.86 && !(best && k < d)) return { id: 'ball' }; } if (best || way || aboard) return best || way; const a = Math.atan2(me.x, -me.z), c = (Math.floor(a / unit) + 0.5) * unit, dx = sin(c) * DC - me.x, dz = -cos(c) * DC - me.z, d = hypot(dx, dz); return d < 2.4 && (-sin(me.yaw) * dx - cos(me.yaw) * dz) / d > 0.85 ? { id: 'library' } : null;
    },
    // on foot: whether one is, the way to a door on the same floor, up or down a staircase · board: onto the disc
    get walking() { return walking(); }, get climbing() { return !!feet.st && !aboard; }, stairs, upFrom: (id) => { const c = wayOf.get(id); return feet.st === c ? feet.th < c.turn / 2 : feet.s === c.s; },
    walk(id, me) { const to = poseOf(placeOf(id)), { path, long } = feet.way(me, to); return { to: { ...to, path }, ms: feet.s ? max(700, min(4200, long * 230)) : 1300 }; }, climb: (id, me) => feet.climb(wayOf.get(id), me),
    board(me) { if (aboard) return; lift = feet.y; storey = feet.s; aboard = me; afloat = false; part(7); },
    round: (me, to) => ({ ...to, path: roundBall({ x: me.x, z: me.z }, to).path }), // straight there, but not through the ball
    // the crystal ball: the way to it, and whose view it shows
    toBall(me, low = false) { /* low: a panel covers the lower half */ const r = hypot(me.x, me.z), a = r < 0.05 ? 0 : Math.atan2(me.x, me.z), to = { x: sin(a) * 1.16, z: cos(a) * 1.16, yaw: low ? a : a - 0.2, pitch: low ? -0.66 : -0.26 }, w = aboard ? roundBall({ x: me.x, z: me.z }, to) : feet.way(me, to); return { to: { ...to, path: w.path }, ms: max(500, min(1500, w.long * 330)) }; }, gaze(id) { gazing = id ? byId.get(id) || null : null; gaze(gazing); },
    // another picture, or a 3D scene, behind a door: only moved (live), or fetched anew
    usualView: (id) => views.get(id) || null, setView(id, kept) { const d = byId.get(id); if (!d) return; const was = d.look, next = parseView(kept); d.look = next; const same = was.pic === next.pic && was.src === next.src && JSON.stringify(was.place) === JSON.stringify(next.place) && was.scene?.src === next.scene?.src; if (same && (d.vista || !next.scene)) { if (next.scene) lay(d); return; } show(d); }, shore(id) { const c = wayOf.get(id), a = c.a - (c.s === storey ? 0.3 * c.hand : 0), r = edge(storey) + 0.72; return { x: sin(a) * r, z: -cos(a) * r, yaw: -a, pitch: 0 }; },
    pose: (id) => poseOf(placeOf(id)), through: (id) => { passing = true; return { ...poseOf(placeOf(id), DP + 0.1), pitch: 0 }; }, stay() { passing = false; },
    begin(id) { if (id && typeof id === 'object') { const s = max(0, min(high, Number(id.s) || 0)), p = { x: Number(id.x) || 0, z: Number(id.z) || 0, yaw: Number(id.yaw) || 0, pitch: Number(id.pitch) || 0 }; feet.put(s); feet.keep(p); return p; } const q = placeOf(id); if (!q) return null; feet.put(q.s); return poseOf(q); }, rideTo(s) { storey = max(0, min(high, s)); }, setStill(v) { still0 = v; },
    keep(me) {
      if (passing) return; if (!aboard) { feet.keep(me); return; }
      const r = hypot(me.x, me.z), m = storey && !ship.lifting ? DP - 0.7 : DISC - 0.3; if (r > m) { me.x *= m / r; me.z *= m / r; } // (upstairs the disc carries one on to the galleries)
    },
    setLook, doorHue(id, kept) { const q = placeOf(id); return q ? `#${closed(C('#fff'), paint(q.k, q.s), doorKey(id), lookOf(kept)).getHexString()}` : '#7a4a26'; }, targets: () => targets, highlight(id) { lookAt = id; orb.light(id === 'ball'); glass.light(id === 'exit'); doors.forEach((d) => { d.to = id === `u:${d.u.id}` ? 1 : 0; }); },
    setPolish(on) { polished = on; mirror.visible = polished; plain.visible = !mirror.visible; glows.visible = dust.visible = on; },
    get waiting() { return jobs.length + (busy ? 1 : 0); }, get looking() { return lookAt; },
    update(dt, still) {
      const y = base(storey), r = aboard ? hypot(aboard.x, aboard.z) : 0, off = max(0, r - (DISC - 0.35)); if (aboard && (still || still0)) lift = y; else if (aboard && lift !== y && !off) { const d = y - lift, v = max(0.25, min(3.6, abs(d) * 1.7)) * dt; lift = abs(d) <= v ? y : lift + Math.sign(d) * v; } if (aboard) { disc.position.set(r ? (aboard.x * off) / r : 0, lift + hop(r) + 0.002, r ? (aboard.z * off) / r : 0); if (!storey && lift < 0.01 && !passing) { aboard = null; lift = 0; feet.put(0); } else if (r < edge(storey) - 0.6) afloat = true; else if (afloat && storey && r > edge(storey) + 0.6) { aboard = null; feet.put(storey); part(2.2); } }
      if (aboard) spotOf.copy(disc.position); else spotOf.set(0, 0.002, 0); if (still || still0) loose.set(0, 0, 0); else loose.multiplyScalar(Math.exp(-dt * settle)); if (loose.lengthSq() < 1e-5) loose.set(0, 0, 0); disc.position.copy(spotOf).add(loose); disc.visible = disc.position.y > 0.012; orb.group.position.copy(disc.position); orb.group.position.y -= 0.002; orb.update(dt, still); glass.update(dt, still);
      { const at = doors.filter((d) => d.vista && d.vista.far < 16).sort((a, b) => a.vista.far - b.vista.far).slice(0, ALIVE); doors.forEach((d) => { if (!d.vista) return; d.vista.far = 99; d.alive = at.includes(d); d.wake = !d.alive ? 0 : still ? 1 : min(1, d.wake + dt * 2.2); }); }
      if (!busy && jobs.length && ++wait > 2) { wait = 0; busy = true; jobs.shift()().catch((err) => console.warn('A door could not be painted', err)).finally(() => { busy = false; }); }
      doors.forEach((d) => { const k = still ? 1 : 1 - Math.exp(-dt * 7); d.lit += (d.to - d.lit) * k; const q = d.mat.uniforms; q.lit.value = d.lit; if (d.shown && q.open.value < 1) q.open.value = still ? 1 : min(1, q.open.value + dt * 0.9); });
      if (still) return; t += dt; doors.forEach((d) => { d.mat.uniforms.t.value = t; }); threads.forEach((m) => { m.material.uniforms.t.value = t; }); glows.material.uniforms.t.value = t; dust.position.y = sin(t * 0.13) * 0.25; dust.rotation.y = t * 0.006; swing.forEach(([g, w], i) => { g.rotation.y = i + sin(t * w) * 0.9 + t * w * 0.2; }); lights.slice(0, 5).forEach((l, i) => { l.intensity = l.userData.k * (1 + 0.035 * sin(t * 8.3 + i * 2) * sin(t * 3.7 + i)); });
    },
    dispose() { dead = true; clearTimeout(later); jobs.length = 0; band[0].dispose(); sky.dispose(); plates.forEach((p) => p.t.dispose()); doors.forEach((d) => d.view?.dispose()); mirror.dispose(); edges.dispose(); glass.dispose(); orb.dispose(); vistas?.dispose(); moon.shadow.map?.dispose(); archShape.dispose(); freeAll(group, mats, textures); },
  };
  ship.bodies = bodiesOf({ S, R, DP, DC, WP, WC, LOW, UP, TOP, high, base, edge, doorAt, caseAt, wall, corners, stairs, G }); setLook(look, true);
  return ship;
}
/** What is outside a hall with no windows: nothing. */
export const nowhere = () => ({ group: new THREE.Group(), far: 160, fixed: true, update() {}, dispose() {} });
