// The rays themselves. Everything is worked out on the graphics card, from three pictures made of numbers:
// `boxTex` (boxes within boxes, see bvh.js), `triTex` (triangles, colours) and `eyeTex` (what the eye sees: which way it faces, how far off, how rough).
export const WIDE = 2048; // of the pictures that hold the boxes and triangles
const HEAD = `precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265
`;
export const FLAT = 'in vec3 position; void main(){ gl_Position = vec4(position.xy, 0., 1.); }';
// which way something faces, in two numbers
export const OCT = `
vec2 octIn(vec3 n){ n /= abs(n.x)+abs(n.y)+abs(n.z); vec2 p = n.z >= 0. ? n.xy : (1.-abs(n.yx))*vec2(n.x>=0.?1.:-1., n.y>=0.?1.:-1.); return p; }
vec3 octOut(vec2 p){ vec3 n = vec3(p, 1.-abs(p.x)-abs(p.y)); float t = max(-n.z, 0.); n.x += n.x>=0.?-t:t; n.y += n.y>=0.?-t:t; return normalize(n); }
`;
// where a point of the picture is · eye: the camera, reach: how wide and high it sees, at a distance of one
const PLACE = `uniform mat4 eye; uniform vec2 reach;
vec3 placeOf(vec2 uv, float d){ vec2 q = (uv*2.-1.)*reach; return (eye*vec4(q*d, -d, 1.)).xyz; }
`;
const TRACE = `
uniform sampler2D boxTex, triTex; uniform bool some;
ivec2 cell(int i){ return ivec2(i & ${WIDE - 1}, i >> 11); }
float enter(vec3 lo, vec3 hi, vec3 o, vec3 inv, float far){ vec3 a=(lo-o)*inv, b=(hi-o)*inv, m=min(a,b), M=max(a,b); float t0=max(max(m.x,m.y),max(m.z,0.)), t1=min(min(M.x,M.y),min(M.z,far)); return t0<=t1 ? t0 : 1e30; }
float meet(vec3 o, vec3 d, int i, float far){
  vec3 a=texelFetch(triTex,cell(i*3),0).xyz, e1=texelFetch(triTex,cell(i*3+1),0).xyz, e2=texelFetch(triTex,cell(i*3+2),0).xyz, p=cross(d,e2); float det=dot(e1,p); if(abs(det)<1e-14) return -1.;
  float k=1./det; vec3 s=o-a; float u=dot(s,p)*k; if(u<0.||u>1.) return -1.; vec3 q=cross(s,e1); float v=dot(d,q)*k; if(v<0.||u+v>1.) return -1.; float t=dot(e2,q)*k; return t>0.&&t<far ? t : -1.;
}
// what is in the two boxes at "at": the one to look into now, and one to come back to (0: nothing)
#define BOXES(FAR) { vec4 a=texelFetch(boxTex,cell(at*4),0), b=texelFetch(boxTex,cell(at*4+1),0), c=texelFetch(boxTex,cell(at*4+2),0), e=texelFetch(boxTex,cell(at*4+3),0); float t0=enter(a.xyz,b.xyz,o,inv,FAR), t1=enter(c.xyz,e.xyz,o,inv,FAR); int w0=int(a.w), w1=int(c.w); if(t1<t0){ int w=w0; w0=w1; w1=w; float t=t0; t0=t1; t1=t; } if(t1<1e29&&w1!=0) st[n++]=w1; at=t0<1e29?w0:0; if(at==0){ if(n==0) break; at=st[--n]; } }
// the nearest thing a ray meets that has one of the flags, or -1
int nearest(vec3 o, vec3 d, inout float far, int want){
  if(!some) return -1; vec3 inv=1./(d+vec3(equal(d,vec3(0.)))*1e-9); int st[24]; int n=0, at=0, got=-1; bool first=true;
  for(int k=0;k<500;k++){
    if(at>0||first){ first=false; BOXES(far) } else { int v=-at, f=v>>3, m=v&7; for(int i=f;i<f+m;i++){ float t=meet(o,d,i,far); if(t>0.&&(int(texelFetch(triTex,cell(i*3+2),0).w)&want)!=0){ far=t; got=i; } } if(n==0) break; at=st[--n]; }
  } return got;
}
// is there anything in between? · near: within this of the end, what is part of a lamp lets it through
bool blocked(vec3 o, vec3 d, float far, int want, float near){
  if(!some) return false; vec3 inv=1./(d+vec3(equal(d,vec3(0.)))*1e-9); int st[24]; int n=0, at=0; bool first=true;
  for(int k=0;k<500;k++){
    if(at>0||first){ first=false; BOXES(far) } else { int v=-at, f=v>>3, m=v&7; for(int i=f;i<f+m;i++){ float t=meet(o,d,i,far); if(t<=0.) continue; int g=int(texelFetch(triTex,cell(i*3+2),0).w); if((g&want)==0) continue; if(near>0.&&((g&8)!=0||((g&4)!=0&&far-t<near))) continue; return true; } if(n==0) break; at=st[--n]; }
  } return false;
}
`;
const DICE = `
uint seed; uint roll(){ seed=seed*747796405u+2891336453u; uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u; return (w>>22u)^w; }
float chance(){ return float(roll()>>8)/16777216.; }
// evenly spread over many pictures: each point of the picture starts somewhere of its own
uniform float count; uvec2 spot; vec2 pair(int k){ vec2 q=vec2(spot), o=fract(vec2(dot(q,vec2(.7548776662,.5698402910)),dot(q,vec2(.4142135624,.7320508076)))+vec2(float(k)*.381966,float(k)*.723607)+vec2(chance(),chance())*.14); return fract(o+vec2(.7548776662,.5698402910)*(count+float(k)*17.)); }
vec3 about(vec3 n, vec3 v){ vec3 t=normalize(abs(n.y)<.99?cross(vec3(0,1,0),n):cross(vec3(1,0,0),n)), b=cross(n,t); return t*v.x+b*v.y+n*v.z; }
vec3 over(vec3 n, vec2 r){ float a=2.*PI*r.x, k=sqrt(r.y); return about(n, vec3(cos(a)*k, sin(a)*k, sqrt(max(0.,1.-r.y)))); }
vec3 within(vec3 d, float wide, vec2 r){ float a=2.*PI*r.x, k=sqrt(r.y)*wide; return normalize(about(d, vec3(cos(a)*k, sin(a)*k, 1.))); }
`;
export const LAMPS = 16;
export const SHOWN = 2.1; // the brightest the sky is in a mirror: it lights the room far more strongly than it looks out of the window
export const traceShader = () => `${HEAD}${OCT}${PLACE}${TRACE}${DICE}
layout(location=0) out vec4 outA; layout(location=1) out vec4 outB; layout(location=2) out vec4 outC; // outC: how far off what is mirrored is
uniform sampler2D eyeTex; uniform ivec2 size, off; uniform int shine; // off: which of each four points of the picture has its turn
uniform vec3 sunDir, sunHue; uniform float sunWide, sunGlow; uniform vec3 skyTop, skyLow, skyGround; // sunGlow: how far the sky is lit up about it
uniform int lampN; uniform vec4 lampP[${LAMPS}], lampC[${LAMPS}]; // where, reach · colour, falling off
uniform vec3 airUp, airDown; uniform float airFar; // the light that is about in the room anyway, and how far off a wall keeps it away
vec3 unpack(float v){ float b=floor(v/65536.), g=floor((v-b*65536.)/256.), r=v-b*65536.-g*256.; vec3 c=vec3(r,g,b)/255.; return c*c; }
vec3 skyOf(vec3 d){ vec3 c=d.y>0. ? mix(skyLow,skyTop,pow(min(1.,d.y*1.7),.55)) : mix(skyLow*.6,skyGround,smoothstep(0.,-.12,d.y)); return c+sunHue*pow(max(dot(d,sunDir),0.),6.)*sunGlow; }
vec3 airOf(vec3 d){ return mix(airDown,airUp,d.y*.5+.5); }
float fall(vec4 L, vec4 C, float d){ float k=1./max(pow(d,C.w),.01); if(L.w>0.){ float q=d/L.w; q*=q; q=clamp(1.-q*q,0.,1.); k*=q*q; } return k; }
// one lamp, picked by how much light it gives here → its light, had nothing been in the way · all: that of all of them
vec3 pick(vec3 p, vec3 n, float r, out vec3 to, out float far, out float all){
  all=0.; int got=-1; vec3 e=vec3(0.); float own=0.; for(int i=0;i<lampN;i++){ vec3 v=lampP[i].xyz-p; float d=length(v), c=dot(n,v)/max(d,1e-4); if(c<=0.) continue; vec3 l=lampC[i].rgb*fall(lampP[i],lampC[i],d)*c; float w=dot(l,vec3(.3,.5,.2)); if(w<=1e-5) continue; all+=w; float q=w/all; if(r<q){ got=i; e=l; own=w; r/=q; } else r=(r-q)/(1.-q); }
  if(got<0){ to=n; far=0.; return vec3(0.); } vec2 a=vec2(chance(),chance()); float z=a.x*2.-1., s=sqrt(1.-z*z), f=a.y*6.2832; vec3 v=lampP[got].xyz+vec3(s*cos(f),s*sin(f),z)*.055-p; far=length(v); to=v/far; return e*(all/own);
}
bool dark(vec3 p, vec3 to, float far){ return blocked(p,to,max(.001,far-.07),2,.55); }
// what is seen where a ray ends
vec3 seen(vec3 o, vec3 d, int i, float t, bool full){
  vec4 a=texelFetch(triTex,cell(i*3),0), b=texelFetch(triTex,cell(i*3+1),0), c=texelFetch(triTex,cell(i*3+2),0); vec3 n=normalize(cross(b.xyz,c.xyz)); if(dot(n,d)>0.) n=-n; vec3 hue=unpack(a.w), own=unpack(b.w)*6., p=o+d*t+n*.004, e=vec3(0.);
  float s=dot(n,sunDir); bool sun=s>0.&&sunHue.g+sunHue.r>.001; vec3 to; float far, all; vec3 l=pick(p,n,chance(),to,far,all); bool lamp=all>1e-4;
  float k=1.; if(!full&&sun&&lamp){ k=2.; if(chance()<.5) sun=false; else lamp=false; }
  if(sun&&!blocked(p,within(sunDir,sunWide,vec2(chance(),chance())),1e4,1,0.)) e+=sunHue*s*k;
  if(lamp&&!dark(p,to,far)) e+=min(l,vec3(24.))*k;
  return own*(full?1.:.45)+hue*(e/PI+airOf(n)*1.15);
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy)*2+off; vec4 g=texelFetch(eyeTex,px,0); outA=vec4(0.,0.,0.,1.); outB=vec4(0.,0.,0.,1.); outC=vec4(0.); if(g.z<=0.||g.w>7.) return;
  seed=uint(px.x)*1973u+uint(px.y)*9277u+26699u; roll(); spot=uvec2(px); vec2 uv=(vec2(px)+.5)/vec2(size); vec3 n=octOut(g.xy), p=placeOf(uv,g.z), v=normalize(p-eye[3].xyz); if(dot(n,v)>0.) n=normalize(n-v*dot(n,v)*1.02); float skin=.0015+g.z*.0009; vec3 o; float rough=mod(g.w,2.); bool metal=g.w>=2.;
  // Not always from the middle of the point, but from anywhere in it: else every edge of a shadow would show how coarse the points are.
  // (only over what lies in the same plane, so that nothing starts from inside a thing next to it)
  { vec2 j=pair(4)-.5; for(int k=0;k<2;k++){ ivec2 to=clamp(px+(k==0?ivec2(j.x<0.?-1:1,0):ivec2(0,j.y<0.?-1:1)),ivec2(0),size-1); vec4 h=texelFetch(eyeTex,to,0); vec3 P=placeOf((vec2(to)+.5)/vec2(size),h.z); if(h.z<=0.||abs(dot(P-p,n))>.003+g.z*.0015||dot(octOut(h.xy),n)<.97) j[k]=0.; }
    vec3 e=eye[3].xyz, w=placeOf((vec2(px)+.5+j)/vec2(size),1.)-e; float c=dot(w,n); if(c<-.02){ vec3 P=e+w*(dot(p-e,n)/c); if(distance(P,p)<.02+g.z*.03) p=P; } o=p+n*skin-v*skin*.5; }
  // the light round about: a ray sent anywhere it could come from
  vec2 r1=pair(0), r2=pair(1), r3=pair(2); vec3 d=over(n,r1); float t=1e4; seed+=uint(count)*7919u; roll(); int i=(shine&2)!=0?nearest(o,d,t,2):-1; vec3 li;
  if(i<0) li=skyOf(d)+airOf(d)*.5; else li=seen(o,d,i,t,false)+airOf(d)*(1.-exp(-t*t/(airFar*airFar)))*.9; float m=max(li.r,max(li.g,li.b)); if(m>14.) li*=14./m; outA.rgb=li;
  // the sun or the moon
  if((shine&4)!=0&&sunHue.r+sunHue.g>.001&&dot(n,sunDir)>-.05) outA.a=blocked(o,within(sunDir,sunWide,r2),1e4,1,0.)?0.:1.; else outA.a=0.;
  // the lamps
  vec3 to; float far, all; pick(o,n,r3.x,to,far,all); outB.a=(shine&8)!=0&&all>1e-5?(dark(o,to,far)?0.:1.):1.;
  // what it mirrors
  if((shine&1)!=0&&(rough<.52||metal)){ float a=rough*rough; vec2 r=pair(3); float c=sqrt((1.-r.x)/(1.+(a*a-1.)*r.x)), s=sqrt(max(0.,1.-c*c)); vec3 h=about(n,vec3(cos(6.2832*r.y)*s,sin(6.2832*r.y)*s,c)), q=reflect(v,h); if(dot(q,n)<.01) q=reflect(v,n); float f=1e4; int j=nearest(o,q,f,2); vec3 w=j<0?skyOf(q):seen(o,q,j,f,true); float mm=max(w.r,max(w.g,w.b)), top=j<0?${SHOWN.toFixed(1)}:6.; if(mm>top) w*=top/mm; outB.rgb=w; outC.r=min(f,60.); } else outB.rgb=li;
}`;
// Many pictures of a ray each, laid over one another; what the eye saw a moment ago is found again where it is now.
// Only one point in four had its turn, so the rest go on with what they have, or with what those round them were told.
//   outN: how many rays it has had · the mean of the squares of the light, and of what is mirrored: how much they differ from one another · how many rays the mirrored has had
export const blendShader = () => `${HEAD}${OCT}${PLACE}
layout(location=0) out vec4 outA; layout(location=1) out vec4 outB; layout(location=2) out vec4 outN;
uniform sampler2D eyeTex, wasEye, nowA, nowB, nowC, hisA, hisB, hisN; uniform ivec2 size, wasSize, off; uniform mat4 was, wasPlace; uniform vec2 wasReach; uniform float most; uniform bool same, afresh;
float lum(vec3 c){ return dot(c,vec3(.3,.6,.1)); }
vec3 N, p; float z, rough;
// what was known of the place that was seen at uv → how much of it could be used
float before(vec2 uv, bool mirrored, out vec4 A, out vec4 B, out vec4 M){
  A=B=M=vec4(0.); vec2 f=uv*vec2(wasSize)-.5; ivec2 c=ivec2(floor(f)); vec2 k=f-vec2(c); float sum=0.;
  for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1), x=c+o; if(x.x<0||x.y<0||x.x>=wasSize.x||x.y>=wasSize.y) continue; vec4 h=texelFetch(wasEye,x,0); if(h.z<=0.||h.w>7.) continue; float fits=dot(octOut(h.xy),N)<(mirrored?.985:.85)?1e-3:1.; if(mirrored&&(fits<1.||abs(mod(h.w,2.)-rough)>.06)) continue;
    vec2 q=((vec2(x)+.5)/vec2(wasSize)*2.-1.)*wasReach; vec3 P=(wasPlace*vec4(q*h.z,-h.z,1.)).xyz; if(abs(dot(P-p,N))>.008+z*.006){ if(mirrored) continue; fits=1e-3; } if(!mirrored&&distance(P,p)>.03+z*.06) continue; // (fits: a wire is too thin to be found again just so, but what was close by will do for it)
    float w=((o.x==1?k.x:1.-k.x)*(o.y==1?k.y:1.-k.y)+.001)*fits; A+=texelFetch(hisA,x,0)*w; B+=texelFetch(hisB,x,0)*w; M+=texelFetch(hisN,x,0)*w; sum+=w; }
  if(sum>0.){ A/=sum; B/=sum; M/=sum; } return sum;
}
bool onto(vec3 at, out vec2 uv){ vec3 q=(was*vec4(at,1.)).xyz; if(q.z>-.02) return false; uv=q.xy/(-q.z*wasReach)*.5+.5; return true; }
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy), last=size/2-1, home=min(px>>1,last); vec4 g=texelFetch(eyeTex,px,0); outA=vec4(0.,0.,0.,1.); outB=vec4(0.,0.,0.,1.); outN=vec4(0.); if(g.z<=0.||g.w>7.) return;
  N=octOut(g.xy); z=g.z; rough=mod(g.w,2.); p=placeOf((vec2(px)+.5)/vec2(size),z); bool mine=all(equal(px&1,off)), shiny=rough<.52||g.w>=2.;
  vec4 a=texelFetch(nowA,home,0), b=texelFetch(nowB,home,0), A=a, B=b, M=vec4(0.); float hit=texelFetch(nowC,home,0).r, n=0., m=0.; bool any=mine; vec2 uv;
  bool here=same; if(same){ vec4 h=texelFetch(wasEye,px,0); here=h.z>0.&&abs(h.z-z)<.004+z*.004&&dot(octOut(h.xy),N)>.9; } // (nobody moved, but something else may stand here now: grass has gone under the snow, a chair has been put away)
  if(!afresh){ if(here){ A=texelFetch(hisA,px,0); B=texelFetch(hisB,px,0); M=texelFetch(hisN,px,0); n=M.r; m=M.a; } else if(onto(p,uv)){ float found=before(uv,false,A,B,M); if(found>0.){ n=found>.02?M.r:min(M.r,1.); m=min(M.a,found>.02?(rough<.2?2.:rough<.35?4.:most):1.); } } }
  // those round about that had their turn just now, and lie on the same thing: for what is seen for the first time, and to know what may be mirrored here
  if(n<=0.||m<=0.||(shiny&&!here)){ vec4 a2=vec4(0.), b2=vec4(0.); float hit2=0., sum=0., sumB=0., many=0.; vec3 m1=vec3(0.), m2=vec3(0.);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 t=home+ivec2(x,y); if(t.x<0||t.y<0||t.x>last.x||t.y>last.y) continue; ivec2 e=t*2+off; vec4 h=texelFetch(eyeTex,e,0); if(h.z<=0.||h.w>7.) continue; vec3 P=placeOf((vec2(e)+.5)/vec2(size),h.z); vec2 far=vec2(e-px); float w=pow(max(dot(N,octOut(h.xy)),0.),24.)*exp(-abs(dot(P-p,N))/(.004+z*.003))*exp(-dot(far,far)*.3); bool fits=w>1e-3; if(!fits){ if(distance(P,p)>.05+z*.08) continue; w=1e-5; }
      a2+=texelFetch(nowA,t,0)*w; sum+=w; float v=fits&&abs(mod(h.w,2.)-rough)<.06?w:w*1e-3; vec4 c=texelFetch(nowB,t,0); b2+=c*v; hit2+=texelFetch(nowC,t,0).r*v; sumB+=v; if(fits&&v==w){ m1+=c.rgb; m2+=c.rgb*c.rgb; many+=1.; } }
    if(!mine&&sum>0.){ any=sum>1e-3; a=a2/sum; b=b2/sumB; hit=hit2/sumB; }
    if(shiny&&!here&&!afresh){
      // what is mirrored doesn't move as the mirror does, but as if it stood behind it
      if(rough<.35&&hit>0.){ vec4 A2, B2, M2; if(onto(p+normalize(p-eye[3].xyz)*hit,uv)&&before(uv,true,A2,B2,M2)>.3){ B.rgb=B2.rgb; M.b=M2.b; m=min(M2.a,most); } }
      if(m>0.&&many>2.){ vec3 c=m1/many, s=sqrt(max(m2/many-c*c,vec3(0.)))*(rough<.2?1.6:2.6)+c*.04+.01; B.rgb=clamp(B.rgb,c-s,c+s); } } }
  float lA=lum(a.rgb), lB=lum(b.rgb); n=min(n,most); m=min(m,most);
  if(n<=0.){ n=mine?1.:any?.5:.1; A=a; B.a=b.a; M.g=lA*lA; } else if(mine){ n+=1.; A=mix(A,a,1./n); B.a=mix(B.a,b.a,1./n); M.g=mix(M.g,lA*lA,1./n); }
  if(m<=0.){ m=mine?1.:any?.5:.1; B.rgb=b.rgb; M.b=lB*lB; } else if(mine){ m+=1.; B.rgb=mix(B.rgb,b.rgb,1./m); M.b=mix(M.b,lB*lB,1./m); }
  outA=A; outB=B; outN=vec4(n,M.g,M.b,m);
}`;
// Smooths what is left of the grain, but never over an edge: neither of a thing, nor of a shadow. How far apart two points may be
// and still be the same but for grain is told by how much the rays of each differed (inV: the light, the sun, the lamps, what is mirrored).
export const smoothShader = () => `${HEAD}${OCT}${PLACE}
layout(location=0) out vec4 outA; layout(location=1) out vec4 outB; layout(location=2) out vec4 outV;
uniform sampler2D eyeTex, inA, inB, inV; uniform ivec2 size; uniform int stride; uniform bool first; // first: inV is still what blendShader() knows
float lum(vec3 c){ return dot(c,vec3(.3,.6,.1)); }
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy); vec4 g=texelFetch(eyeTex,px,0), a=texelFetch(inA,px,0), b=texelFetch(inB,px,0), V=texelFetch(inV,px,0); outA=a; outB=b; outV=vec4(0.); if(g.z<=0.||g.w>7.) return;
  vec3 N=octOut(g.xy), p=placeOf((vec2(px)+.5)/vec2(size),g.z); float flatness=.006+g.z*.004, rough=mod(g.w,2.), lA=lum(a.rgb), lB=lum(b.rgb);
  if(first){
    float n=max(V.r,.5), m=max(V.a,.5); vec4 own=vec4(max(V.g-lA*lA,0.)/n,a.a*(1.-a.a)/n,b.a*(1.-b.a)/n,max(V.b-lB*lB,0.)/m), s=vec4(lA,a.a,b.a,lB), s2=s*s; float sum=1.;
    if(n<16.){ for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; ivec2 q=px+ivec2(x,y)*(1+((x+y)&1)); if(q.x<0||q.y<0||q.x>=size.x||q.y>=size.y) continue; vec4 h=texelFetch(eyeTex,q,0); if(h.z<=0.||h.w>7.||dot(N,octOut(h.xy))<.95||abs(h.z-g.z)>.02+g.z*.02) continue; vec4 c=texelFetch(inA,q,0), e=texelFetch(inB,q,0), v=vec4(lum(c.rgb),c.a,e.a,lum(e.rgb)); s+=v; s2+=v*v; sum+=1.; }
      s/=sum; vec4 round=max(s2/sum-s*s,vec4(0.)); own=mix(own,max(own,round*vec4(2.,1.,1.6,1.2)),vec4(vec3(1.-smoothstep(4.,16.,n)),1.-smoothstep(3.,12.,m))); }
    own.x*=1.+30.*(1.-smoothstep(1.,8.,n)); own.w*=1.+6.*(1.-smoothstep(1.,8.,m)); V=own; // (what has only just come into view knows little of itself)
  } else { vec4 s=V*2.; float sum=2.; for(int i=0;i<4;i++){ ivec2 q=clamp(px+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0),ivec2(0),size-1); vec4 h=texelFetch(eyeTex,q,0); if(h.z<=0.||abs(h.z-g.z)>.02+g.z*.02) continue; s+=texelFetch(inV,q,0); sum+=1.; } V=s/sum; }
  vec4 most=vec4(4.,2.2,2.6,3.)*sqrt(V)+vec4(.012*lA+.0015,.012,.012,.015*lB+.002), W=vec4(1.); if(first){ vec2 own=clamp(vec2(texelFetch(inV,px,0).ra),.0,1.); own=mix(vec2(1e-3),vec2(1.),smoothstep(.1,.5,own)); W=own.xxxy; if(own.x<.5) most.xyz=vec3(1e3); if(own.y<.5) most.w=1e3; } // (what no ray has told of yet, on a thing too thin for its neighbours to, isn't dark: it is not known)
  vec4 v=V*W*W; vec3 A=a.rgb*W.x, B=b.rgb*W.w; float va=a.a*W.y, vb=b.a*W.z;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; ivec2 q=px+ivec2(x,y)*stride; if(q.x<0||q.y<0||q.x>=size.x||q.y>=size.y) continue; vec4 h=texelFetch(eyeTex,q,0); if(h.z<=0.||h.w>7.) continue;
    vec3 P=placeOf((vec2(q)+.5)/vec2(size),h.z); float w=(x==0||y==0?.6:.37)*pow(max(dot(N,octOut(h.xy)),0.),40.)*exp(-abs(dot(P-p,N))/flatness*.7)*exp(-distance(P,p)/(.12+g.z*.05)*.6); if(w<.002) continue; vec4 c=texelFetch(inA,q,0), e=texelFetch(inB,q,0), t=texelFetch(inV,q,0);
    vec4 k=w*exp(-abs(vec4(lum(c.rgb)-lA,c.a-a.a,e.a-b.a,lum(e.rgb)-lB))/most); if(abs(mod(h.w,2.)-rough)>=.08) k.w=0.; if(first) k*=mix(vec4(1e-3),vec4(1.),smoothstep(.1,.5,t.rrra)); A+=c.rgb*k.x; va+=c.a*k.y; vb+=e.a*k.z; B+=e.rgb*k.w; W+=k; if(!first) v+=t*k*k; else v+=V*k*k; }
  outA=vec4(A/W.x,va/W.y); outB=vec4(B/W.w,vb/W.z); outV=v/(W*W);
}`;
