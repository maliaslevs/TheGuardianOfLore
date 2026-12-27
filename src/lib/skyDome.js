import * as THREE from 'three';

// The sky: its colours, the sun, clouds and stars. u: { top, low, sun, dir, stars, cover (how far it is clouded over), t }, which can be changed at any time
export const skyColours = () => ({ top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) }, stars: { value: 0 }, cover: { value: 0 }, flash: { value: 0 }, t: { value: 0 } });
export function skyDome(u, r = 2800) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, low, sun, dir; uniform float stars, cover, flash, t;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(low, top, pow(clamp(y*1.7,0.,1.),.55)); float s=max(dot(v,normalize(dir)),0.);
        c+=sun*(pow(s,9.)*.35+pow(s,90.)*.5+smoothstep(.9992,.9996,s)*3.)*(1.-cover*.93);
        vec2 q=v.xz/(y+.12); float k=smoothstep(.5-cover*.42,.82-cover*.2,fbm(q*.9+vec2(t*.004,0.)))*smoothstep(0.,.14,y); c=mix(c, mix(low*1.08, sun, .22+pow(s,4.)*.5), k*(1.-stars*.75)*.72*(1.-cover*.45));
        vec3 g=floor(v*210.); float kk=fract(sin(dot(g,vec3(12.98,78.23,37.71)))*43758.5), st=step(.98,kk)*smoothstep(.36,.06,length(fract(v*210.)-.5))*(.45+.55*fract(kk*917.)); c+=stars*st*(1.-k)*smoothstep(.02,.25,y)*vec3(.9,.95,1.);
        c+=vec3(.55,.62,.85)*flash*(.25+.75*fbm(q*1.6+3.))*smoothstep(0.,.3,y+.12);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); sky.renderOrder = -10; return sky;
}
