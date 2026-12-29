import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { seeded } from '@/lib/room/builder';

// The gold in the floor of the hall, kept as how far every point is from the nearest edge, so that the edges stay sharp however near one is.
// It is worked out once, when the floor is first seen.
// inlay() in hallArt.js paints the same pattern as a picture, which is what one sees from further off: change them together.
const TAU = Math.PI * 2, SIGNS = 24;

/** The three strokes on the stem of a sign: [which side, 1: half a ring, how much a straight one slopes] */
export function strokesOf(i) { const r = seeded(i * 31 + 7); return [0, 1, 2].map(() => { const s = r() < 0.5 ? -1 : 1, round = r() < 0.45; return [s, round ? 1 : 0, round ? 0 : r() - 0.5]; }); }

const f = (v) => { const t = String(+v.toFixed(6)); return /[.e]/.test(t) ? t : `${t}.`; }, RIM = 2 / 0.985, REACH = 8; // (REACH: over how many of its dots the distance is kept)
/** GLSL · wheel(p): how far it is to the edge of the gold and of the joints, less than 0 inside. p: from the middle, 1 at the rim, y towards the viewer */
export const wheelGLSL = (S) => {
  const W = 1 / (1024 * 0.985), w = (v) => f(v * W), pi = f(TAU / 2), rings = (list) => list.map(([k, t]) => `d=min(d,abs(r-${f(k)})-${w(t / 2)});`).join(' ');
  const strokes = Array.from({ length: SIGNS }, (_, i) => strokesOf(i)).flat(), K = 34 * W;
  return `
  const vec3 STROKES[${strokes.length}]=vec3[${strokes.length}](${strokes.map((q) => `vec3(${q.map(f).join(',')})`).join(',')});
  float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a, e=b-a; return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.)); }
  vec2 spun(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(p.x*c+p.y*s,p.y*c-p.x*s); }
  float nth(vec2 p, float n, float from){ return floor((atan(p.y,p.x)-from)/${f(TAU)}*n+.5); } // which of n parts of the ring it is in
  vec2 part(vec2 p, float n, float from){ return spun(p,nth(p,n,from)*${f(TAU)}/n+from); }
  float starry(vec2 p, float R, float q, float n){ p=part(p,n,0.); p.y=abs(p.y); vec2 a=vec2(R,0.), e=q*vec2(cos(${pi}/n),sin(${pi}/n))-a; return dot(p-a,vec2(e.y,-e.x))/length(e); }
  float ray(vec2 p, float n, float from, float thin, float tip){ p=part(p,n,from); vec2 a=vec2(.09,0.), b=vec2(.14,thin*.55), c=vec2(tip,0.), e=b-a, g=c-b; // one half is filled, of the other the edge
    float full=max(max(-p.y,dot(p-a,vec2(-e.y,e.x))/length(e)),dot(p-b,vec2(-g.y,g.x))/length(g)); vec2 m=vec2(p.x,-p.y); return min(full,min(seg(m,a,b),min(seg(m,b,c),seg(m,a,c)))-${w(1.5)}); }
  float sign24(vec2 p){ float i=nth(p,${SIGNS}.,0.), d; vec2 q=(spun(p,i*${f(TAU / SIGNS)})-vec2(.62,0.)).yx*vec2(1.,-1.); int at=int(mod(i,${SIGNS}.))*3; d=seg(q,vec2(0.,${f(-K / 2)}),vec2(0.,${f(K / 2)}));
    for(int j=0;j<3;j++){ vec3 s=STROKES[at+j]; vec2 o=q-vec2(0.,(float(j)-1.)*${f(K * 0.32)}); if(s.y>.5){ float side=o.y*s.x; d=min(d, side>0. ? abs(length(o)-${f(K * 0.17)}) : length(vec2(abs(o.x)-${f(K * 0.17)},o.y))); } else d=min(d,seg(o,vec2(0.),vec2(s.x*${f(K * 0.32)},s.z*${f(K * 0.4)}))); }
    return d-${f(K * 0.05)}; }
  vec2 wheel(vec2 p){ float r=length(p), d=9., j=9.; vec2 q;
    ${[0.42, 0.6, 0.8].map((k) => `j=min(j,abs(r-${f(k)})-${w(1.5)});`).join(' ')} q=part(p,${S * 2}.,${f(TAU / S / 4)}); if(r<1.) j=min(j,seg(q,vec2(.42,0.),vec2(1.,0.))-${w(1.5)});
    if(r>.09){ // (the middle covers what is under it)
      ${rings([[0.965, 9], [0.945, 3], [0.72, 6], [0.7, 2.5], [0.53, 2.5], [0.4, 9], [0.385, 3], [0.265, 3], [0.25, 8]])}
      if(r>.68){ q=part(p,${S}.,${f(-TAU / 4)}); d=min(d,seg(q,vec2(.73,0.),vec2(.935,0.))-${w(1.5)}); q.x-=.835; d=min(d,min(starry(q,${w(34)},${w(11)},4.),abs(length(q)-${w(46)})-${w(1.5)}));
        q=part(p,${S}.,${f(-TAU / 4 + TAU / S / 2)}); d=min(d,length(q-vec2(.835,0.))-${w(9)}); q.x-=.72; d=min(d,(q.x>0. ? abs(length(q)-.075) : length(vec2(q.x,abs(q.y)-.075)))-${w(1.5)}); }
      else if(r>.56){ d=min(d,sign24(p)); q=part(p,${SIGNS}.,${f(TAU / SIGNS / 2)}); d=min(d,starry(q-vec2(.62,0.),${w(8)},${w(3)},4.)); }
      if(r<.56) d=min(d,min(ray(p,8.,${f(TAU / 16)},.06,${f(0.38 * 0.94 * 0.98)}),ray(p,8.,0.,.085,mod(nth(p,8.,0.),2.)>.5?${f(0.52 * 0.94)}:.52)));
      if(r>.35&&r<.41){ q=part(p,72.,0.); float l=mod(nth(p,72.,0.),6.)>.5?.009:.015; vec2 o=abs(q-vec2(.365+l,0.))-vec2(l,${w(1.5)}); d=min(d,max(o.x,o.y)); }
    } else d=9.;
    d=min(d,min(abs(r-.09)-${w(3.5)},starry(p,.075,.03,8.)));
    return vec2(d,j); }
`; };

/** → { map, before(renderer): call it before the floor is drawn, glsl, dispose }
 *  glsl · inlaid(art, edges, uv): what the picture of the floor (pixels wide) holds there, with sharp edges where it would be stretched */
export function createEdges(S, pixels, size) {
  const target = new THREE.WebGLRenderTarget(size, size, { format: THREE.RGFormat, depthBuffer: false, generateMipmaps: false }), one = RIM / size; let done = false, from = null; const again = () => { done = false; };
  return {
    map: target.texture,
    before(renderer) {
      if (done) return; done = true; if (!from) { from = renderer.domElement; from.addEventListener('webglcontextrestored', again); }
      const quad = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 u; ${wheelGLSL(S)} void main(){ gl_FragColor=vec4(.5+wheel(vec2(u.x-.5,.5-u.y)*${f(RIM)})/${f(one * REACH)},0.,1.); }` })), was = renderer.getRenderTarget();
      renderer.setRenderTarget(target); quad.render(renderer); renderer.setRenderTarget(was); quad.material.dispose(); quad.dispose();
    },
    glsl: `
  vec3 inlaid(sampler2D art, sampler2D edges, vec2 at){ vec3 a=texture2D(art,at).rgb; vec2 u=dFdx(at), v=dFdy(at); float px=max(sqrt(max(dot(u,u),dot(v,v))),1e-6), near=1.-smoothstep(.5,1.,px*${f(pixels)});
    vec2 k=clamp(.5-(texture2D(edges,at).rg-.5)*${f(REACH / size)}/px,0.,1.); a.rb=mix(a.rb,vec2(k.x,.8*k.y*(1.-k.x)),near); return a; }
`,
    dispose() { from?.removeEventListener('webglcontextrestored', again); target.dispose(); },
  };
}
