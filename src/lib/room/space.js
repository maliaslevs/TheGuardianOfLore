import * as THREE from 'three';
import * as T from '@/lib/planetTextures';
import { canHaveRing } from '@/lib/bodyRules';
import { STYLE_PRESETS, activeStyle, cachedSurface, normalizeStyle } from '@/lib/planetStyle';

// What is outside the windows: stars, a nebula in the room's colours, and the
// universe's own planets with their real surfaces.

// A body's surface as the universe view paints it.
export async function bodyCanvas(world, maps = []) {
  if (!world) return cachedSurface(normalizeStyle(STYLE_PRESETS.find((p) => p.key === 'earth').style), 1024);
  const type = world.planet_type || 'habitable_planet', style = activeStyle(world), c = world.planet_color, preset = world.texture_preset;
  if (type === 'habitable_planet') return T.createHabitableTexture(c || '#1a3a5a', maps, style ? cachedSurface(style, 1024) : null);
  if (style) return cachedSurface(style, 768);
  switch (type) {
    case 'sun': return T.createSunTexture(preset || 'yellow_star', c);
    case 'moon': return T.createMoonTexture(preset || 'rocky_gray', c);
    case 'gas_giant': return T.createGasGiantTexture(c || '#7C3AED');
    case 'asteroid': return T.createAsteroidTexture(preset || 'rocky_brown', c);
    case 'comet': return T.createCometTexture(preset || 'icy_blue', c);
    case 'nebula': return T.createNebulaTexture(preset || 'emission_red', c);
    case 'black_hole': return T.createBlackHoleTexture(preset || 'stellar_mass', c);
    case 'quasar': return T.createQuasarTexture(preset || 'classic_quasar', c);
    case 'pulsar': return T.createPulsarTexture(preset || 'radio_pulsar', c);
    case 'wormhole': return T.createWormholeTexture(preset || 'blue_portal', c);
    case 'space_station': return T.createSpaceStationTexture(preset || 'ring_station', c);
    default: return T.createDeadPlanetTexture(c || '#8a7a5a');
  }
}
export const canvasTexture = (canvas) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

const NOISE = `
  float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float a=.5,v=0.; for(int i=0;i<5;i++){ v+=a*n3(p); p=p*2.03+1.7; a*=.5; } return v; }`;

// Shooting stars: thin streaks that cross the sky and are gone.
function createFalling(many = 12) {
  const group = new THREE.Group(), geo = new THREE.PlaneGeometry(1, 1), pool = Array.from({ length: many }, () => { const u = { k: { value: 0 }, hue: { value: new THREE.Color() } }, m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; uniform float k; uniform vec3 hue; void main(){ float w=clamp(1.-abs(q.y*2.-1.),0.,1.), x=clamp(q.x,0.,1.); gl_FragColor=vec4(mix(hue,vec3(1.),pow(x,14.)),clamp(pow(w,1.6)*pow(x,2.2)*k*1.5,0.,1.)); }' })); m.visible = false; m.frustumCulled = false; m.userData.turns = true; group.add(m); return { m, u, t: 9, life: 1 }; });
  const from = new THREE.Vector3(), to = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), M = new THREE.Matrix4(), p = new THREE.Vector3(); let wait = 14;
  return {
    group,
    // rate: how many a minute
    update(dt, rate) {
      if (rate > 0 && (wait -= dt) < 0) { wait = (60 / rate) * (0.3 + Math.random() * 1.4); const s = pool.find((q) => q.t > q.life); if (s) { const a = (Math.random() - 0.5) * (Math.random() < 0.65 ? 1.2 : 2.8) + (Math.random() < 0.2 ? Math.PI : 0), e = 0.08 + Math.random() * 0.62, /* (mostly where the front window looks) */ b = Math.random() < 0.5 ? -1 : 1; s.a = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); s.sweep = b * (0.45 + Math.random() * 0.5); const low = e - 0.08 - Math.random() * 0.3; s.b = new THREE.Vector3(Math.sin(a + s.sweep) * Math.cos(low), Math.sin(low), -Math.cos(a + s.sweep) * Math.cos(low)); s.t = 0; s.life = 0.7 + Math.random() * 0.9; s.long = 0.35 + Math.random() * 0.3; s.wide = 1.6 + Math.random() * 2.2; s.u.hue.value.set(['#9fc4ff', '#ffe2b0', '#b9ffe6', '#ffc3d8'][Math.floor(Math.random() * 4)]); } }
      for (const s of pool) { if (s.t > s.life) { s.m.visible = false; continue; } s.t += dt; const k = Math.min(1, s.t / s.life), tail = Math.max(0, k - s.long); from.copy(s.a).lerp(s.b, tail).normalize().multiplyScalar(372); to.copy(s.a).lerp(s.b, k).normalize().multiplyScalar(372); x.copy(to).sub(from); const L = x.length(); if (L < 0.1) continue; x.normalize(); z.copy(to).normalize(); y.crossVectors(z, x).normalize(); z.crossVectors(x, y); M.makeBasis(x, y, z); s.m.quaternion.setFromRotationMatrix(M); s.m.position.copy(p.copy(from).add(to).multiplyScalar(0.5)); s.m.scale.set(L, s.wide, 1); s.u.k.value = Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 0.7; s.m.visible = true; }
    },
    hide() { for (const s of pool) { s.t = 9; s.m.visible = false; } },
  };
}

export function createSpace() {
  const group = new THREE.Group();
  const sun = new THREE.Vector3(-0.72, 0.42, -0.12).normalize();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, flash: { value: 0 }, at: { value: new THREE.Vector3(0, 0, -1) } },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 c1; uniform vec3 c2; uniform vec3 at; uniform float flash; ${NOISE}
      void main(){ vec3 p=normalize(d); float a=fbm(p*2.4+3.); float b=fbm(p*4.2+a*1.8);
        float band=exp(-pow((p.y*.9+p.x*.35-.12)*2.1,2.));
        vec3 col=c1*.22+c1*1.5*smoothstep(.42,.8,b)*(.35+band)+c2*1.7*smoothstep(.45,.85,a)*band;
        col*=1.-.55*smoothstep(.5,.75,fbm(p*6.+9.));
        if (flash>.001) col+=(c2*1.6+vec3(.25,.35,.6))*flash*smoothstep(.55,1.,dot(p,at))*(.15+1.6*smoothstep(.38,.8,fbm(p*7.+a*2.)));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }));
  group.add(sky);
  const falling = createFalling(); group.add(falling.group);

  const N = 3200, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(380), k = 0.35 + Math.random() ** 5 * 1.6, w = Math.random();
    pos.set([v.x, v.y, v.z], i * 3); col.set([k * (0.8 + w * 0.3), k * 0.95, k * (1.15 - w * 0.3)], i * 3); size[i] = 1.2 + Math.random() ** 6 * 3.2;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3)); sg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  group.add(new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } },
    vertexShader: 'attribute float size; attribute vec3 color; varying vec3 c; uniform float px; void main(){ c=color; gl_PointSize=size*px; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 c; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(c,smoothstep(.5,.05,r)); }',
  })));

  // places for up to three bodies: one filling the front window, one each side
  const SPOTS = [{ p: [16, -43, -132], r: 49 }, { p: [-72, 9, -26], r: 17 }, { p: [86, 16, -4], r: 13 }];
  const bodies = SPOTS.map((s, i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, on: { value: 0 }, sun: { value: sun }, air: { value: new THREE.Color('#6fc3ff') }, glow: { value: 0 }, clouds: { value: 0 }, fine: { value: i ? 0.4 : 1 } },
      vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 v; varying vec3 o; void main(){ u=uv; o=normalize(position); vec4 w=modelMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*normal); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec2 u; varying vec3 n; varying vec3 v; varying vec3 o; uniform float clouds; uniform float fine; ${NOISE} uniform sampler2D map; uniform float on; uniform float glow; uniform vec3 sun; uniform vec3 air;
        void main(){ float d1=fbm(o*38.),d2=fbm(o*90.+4.); vec3 t=mix(vec3(.05,.12,.22),texture2D(map,u+(vec2(d1,d2)-.48)*.006*fine).rgb,on); t*=1.+(d2+d1-.96)*.9*fine;
          float cl=smoothstep(.5,.74,fbm(o*vec3(7.,13.,7.)+fbm(o*5.)*2.4)+(d1-.48)*.35)*clouds; t=mix(t,vec3(.78,.82,.88),cl); float day=smoothstep(-.18,.55,dot(normalize(n),sun));
          float rim=1.-max(dot(normalize(n),normalize(v)),0.);
          vec3 c=mix(t*(.03+.8*day),t*1.5,glow)+air*(pow(rim,3.2)*.7*(.12+day))*(1.-glow);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(s.r, i ? 96 : 160, i ? 64 : 110), mat);
    mesh.position.set(...s.p); mesh.rotation.z = 0.35 - i * 0.2; mesh.visible = false;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(s.r * 1.06, 128, 80), new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { air: mat.uniforms.air, sun: { value: sun } },
      vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 w=modelMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*normal); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'varying vec3 n; varying vec3 v; uniform vec3 air; uniform vec3 sun; void main(){ float d=max(-dot(normalize(n),normalize(v)),0.); float day=smoothstep(-.3,.6,dot(normalize(n),sun)); gl_FragColor=vec4(air,pow(smoothstep(0.,.42,d),2.)*.5*(.1+day)); }',
    }));
    mesh.add(halo); group.add(mesh);
    return { mesh, mat, halo, id: undefined };
  });

  let turn = 0;
  return {
    group,
    setColours(d) { sky.material.uniforms.c1.value.set(d.sky1); sky.material.uniforms.c2.value.set(d.sky2); },
    setSun(v) { sun.copy(v).normalize(); }, // where the light on the planets comes from
    // the planet for the front window first, then two others
    setBodies(worlds, mapsOf) {
      const mine = ++turn;
      bodies.forEach(async (b, i) => {
        const w = worlds[i] || null, id = w?.id || (i ? null : 'default');
        if (b.id === id) return;
        b.id = id;
        b.mesh.visible = !!id;
        if (!id) return;
        try {
          const canvas = await bodyCanvas(w, w ? mapsOf(w.id) : []);
          if (mine !== turn || b.id !== id) return;
          b.mat.uniforms.map.value?.dispose();
          b.mat.uniforms.map.value = canvasTexture(canvas); b.mat.uniforms.on.value = 1;
          const type = w?.planet_type || 'habitable_planet', st = w ? activeStyle(w) : null, star = ['sun', 'pulsar', 'quasar', 'nebula'].includes(type);
          b.mat.uniforms.glow.value = star ? 1 : 0;
          if (b.ring) { b.mesh.remove(b.ring); b.ring.geometry.dispose(); b.ring.material.dispose(); b.ring = null; }
          if (w?.has_ring && canHaveRing(type)) { // the same ring the planet view shows
            const r = SPOTS[i].r;
            b.ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.4, r * (1.4 + (w.ring_radius || 2)), 220), new THREE.MeshBasicMaterial({ color: w.ring_color || '#C4B5A0', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
            b.ring.rotation.x = Math.PI / 2; b.mesh.add(b.ring);
          }
          b.mat.uniforms.clouds.value = type === 'habitable_planet' ? Math.max(0.35, st?.clouds ?? 0.55) : 0;
          b.mat.uniforms.air.value.set(st?.glow_color || (star ? T.bodyColor(w, '#ffd9a0') : ['moon', 'dead_planet', 'asteroid'].includes(type) ? '#4a5160' : '#6fc3ff'));
        } catch (err) { console.warn('planet outside the window', err); }
      });
    },
    // the clouds between the stars light up, somewhere · how many stars fall, a minute
    flash(k, anew) { const u = sky.material.uniforms; if (anew) { const a = (Math.random() - 0.5) * 2.2, e = (Math.random() - 0.35) * 0.8; u.at.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); } u.flash.value = k; },
    falling,
    update(dt, rate = 0) { falling.update(dt, rate); bodies.forEach((b, i) => { b.mesh.rotation.y += dt * (0.006 + i * 0.006); }); },
    dispose() { turn++; bodies.forEach((b) => b.mat.uniforms.map.value?.dispose()); },
  };
}
