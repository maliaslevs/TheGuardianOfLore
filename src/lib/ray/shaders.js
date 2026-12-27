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
export const traceShader = () => `${HEAD}${OCT}${PLACE}${TRACE}${DICE}
layout(location=0) out vec4 outA; layout(location=1) out vec4 outB;
uniform sampler2D eyeTex; uniform ivec2 size; uniform int shine;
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
  ivec2 px=ivec2(gl_FragCoord.xy); vec4 g=texelFetch(eyeTex,px,0); outA=vec4(0.,0.,0.,1.); outB=vec4(0.,0.,0.,1.); if(g.z<=0.||g.w>7.) return;
  seed=uint(px.x)*1973u+uint(px.y)*9277u+26699u; roll(); spot=uvec2(px); vec2 uv=(vec2(px)+.5)/vec2(size); vec3 n=octOut(g.xy), p=placeOf(uv,g.z), v=normalize(p-eye[3].xyz); if(dot(n,v)>0.) n=normalize(n-v*dot(n,v)*1.02); float skin=.0015+g.z*.0009; vec3 o=p+n*skin-v*skin*.5; float rough=mod(g.w,2.); bool metal=g.w>=2.;
  // the light round about: a ray sent anywhere it could come from
  vec2 r1=pair(0), r2=pair(1), r3=pair(2); vec3 d=over(n,r1); float t=1e4; seed+=uint(count)*7919u; roll(); int i=(shine&2)!=0?nearest(o,d,t,2):-1; vec3 li;
  if(i<0) li=skyOf(d)+airOf(d)*.5; else li=seen(o,d,i,t,false)+airOf(d)*(1.-exp(-t*t/(airFar*airFar)))*.9; float m=max(li.r,max(li.g,li.b)); if(m>14.) li*=14./m; outA.rgb=li;
  // the sun or the moon
  if((shine&4)!=0&&sunHue.r+sunHue.g>.001&&dot(n,sunDir)>-.05) outA.a=blocked(o,within(sunDir,sunWide,r2),1e4,1,0.)?0.:1.; else outA.a=0.;
  // the lamps
  vec3 to; float far, all; pick(o,n,r3.x,to,far,all); outB.a=(shine&8)!=0&&all>1e-5?(dark(o,to,far)?0.:1.):1.;
  // what it mirrors
  if((shine&1)!=0&&(rough<.52||metal)){ float a=rough*rough; vec2 r=pair(3); float c=sqrt((1.-r.x)/(1.+(a*a-1.)*r.x)), s=sqrt(max(0.,1.-c*c)); vec3 h=about(n,vec3(cos(6.2832*r.y)*s,sin(6.2832*r.y)*s,c)), q=reflect(v,h); if(dot(q,n)<.01) q=reflect(v,n); float f=1e4; int j=nearest(o,q,f,2); vec3 w=j<0?skyOf(q):seen(o,q,j,f,true); float mm=max(w.r,max(w.g,w.b)); if(mm>8.) w*=8./mm; outB.rgb=w; } else outB.rgb=li;
}`;
// many pictures of a ray each, laid over one another; what the eye saw a moment ago is found again where it is now
export const blendShader = () => `${HEAD}${OCT}${PLACE}
layout(location=0) out vec4 outA; layout(location=1) out vec4 outB; layout(location=2) out vec4 outN;
uniform sampler2D eyeTex, wasEye, nowA, nowB, hisA, hisB, hisN; uniform ivec2 size; uniform mat4 was; uniform vec3 wasAt; uniform vec2 wasReach; uniform float most; uniform bool same, afresh;
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy); vec4 g=texelFetch(eyeTex,px,0), a=texelFetch(nowA,px,0), b=texelFetch(nowB,px,0); outA=a; outB=b; outN=vec4(1.,0.,0.,0.); if(g.z<=0.||afresh) return;
  float n=0.; vec4 A=vec4(0.), B=vec4(0.);
  if(same){ A=texelFetch(hisA,px,0); B=texelFetch(hisB,px,0); n=texelFetch(hisN,px,0).r; }
  else {
    vec3 N=octOut(g.xy), p=placeOf((vec2(px)+.5)/vec2(size),g.z), q=(was*vec4(p,1.)).xyz; if(q.z<-.02){ vec2 uv=q.xy/(-q.z*wasReach)*.5+.5, f=uv*vec2(size)-.5; ivec2 c=ivec2(floor(f)); vec2 k=f-vec2(c); float sum=0., N0=0.;
      for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1), x=c+o; if(x.x<0||x.y<0||x.x>=size.x||x.y>=size.y) continue; vec4 h=texelFetch(wasEye,x,0); float w=(o.x==1?k.x:1.-k.x)*(o.y==1?k.y:1.-k.y); if(h.z<=0.||abs(h.z+q.z)>.02*-q.z+.01+abs(dot(normalize(p-wasAt),N))*0.||dot(octOut(h.xy),N)<.85) continue; A+=texelFetch(hisA,x,0)*w; B+=texelFetch(hisB,x,0)*w; N0+=texelFetch(hisN,x,0).r*w; sum+=w; }
      if(sum>.02){ A/=sum; B/=sum; n=N0/sum; } } }
  n=min(n,most-1.); float rough=mod(g.w,2.), m=n; if(!same) m=min(m,rough<.2?5.:rough<.5?12.:most); n+=1.; outA=mix(A,a,1./n); outB=vec4(mix(B.rgb,b.rgb,1./(m+1.)),mix(B.a,b.a,1./n)); outN=vec4(n,0.,0.,0.);
}`;
// smooths what is left of the grain, but never over an edge
export const smoothShader = () => `${HEAD}${OCT}${PLACE}
layout(location=0) out vec4 outA; layout(location=1) out vec4 outB;
uniform sampler2D eyeTex, inA, inB, hisN; uniform ivec2 size; uniform int stride;
float lum(vec3 c){ return dot(c,vec3(.3,.6,.1)); }
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy); vec4 g=texelFetch(eyeTex,px,0), a=texelFetch(inA,px,0), b=texelFetch(inB,px,0); outA=a; outB=b; if(g.z<=0.||g.w>7.) return;
  vec3 N=octOut(g.xy), p=placeOf((vec2(px)+.5)/vec2(size),g.z); float n=texelFetch(hisN,px,0).r, sure=smoothstep(12.,190.,n), flatness=.006+g.z*.004, rough=mod(g.w,2.), lA=lum(a.rgb), lB=lum(b.rgb), kv=sure*9., kl=sure*sure*7., kr=rough<.12?6.:sure*3.;
  vec3 A=a.rgb, B=b.rgb; float va=a.a, vb=b.a, w1=1., w2=1., w3=1., w4=1.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; ivec2 q=px+ivec2(x,y)*stride; if(q.x<0||q.y<0||q.x>=size.x||q.y>=size.y) continue; vec4 h=texelFetch(eyeTex,q,0); if(h.z<=0.||h.w>7.) continue;
    vec3 P=placeOf((vec2(q)+.5)/vec2(size),h.z); float w=(x==0||y==0?.6:.37)*pow(max(dot(N,octOut(h.xy)),0.),40.)*exp(-abs(dot(P-p,N))/flatness*.7)*exp(-distance(P,p)/(.12+g.z*.05)*.6); if(w<.002) continue; vec4 c=texelFetch(inA,q,0), e=texelFetch(inB,q,0);
    float k=w*exp(-abs(lum(c.rgb)-lA)/(lA+.02)*kl); A+=c.rgb*k; w1+=k; k=w*exp(-abs(c.a-a.a)*kv); va+=c.a*k; w2+=k; k=w*exp(-abs(e.a-b.a)*kv); vb+=e.a*k; w3+=k; k=w*exp(-abs(lum(e.rgb)-lB)/(lB+.02)*kr)*(abs(mod(h.w,2.)-rough)<.08?1.:0.); B+=e.rgb*k; w4+=k; }
  outA=vec4(A/w1,va/w2); outB=vec4(B/w4,vb/w3);
}`;
