// Coloured smoke that turns slowly, thin and torn at its edges: what the Lore Librarian speaks from.
// It is drawn small and stretched, which smoke doesn't mind, so it costs next to nothing.
const VERT = 'attribute vec2 at; void main(){ gl_Position=vec4(at,0.,1.); }';
const FRAG = `precision highp float; uniform vec4 box; uniform float per, pad, t, grown; uniform vec3 hue[4], glow, deeps[3];
  float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
  float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=.5; } return s/.9375; }
  void main(){
    vec2 p=gl_FragCoord.xy/per, q=p/150.;
    vec2 w=vec2(fbm(q+vec2(t*.05,-t*.09)), fbm(q*1.1+vec2(5.2-t*.04,1.3-t*.07)));
    float f=fbm(q*1.3+2.1*w+vec2(0.,-t*.05)), g=fbm(q*2.6+3.*w.yx+vec2(t*.06,-t*.12));
    vec2 mid=(box.xy+box.zw)*.5, half_=(box.zw-box.xy)*.5; float r=min(90.,min(half_.x,half_.y)); vec2 e=abs(p-mid)-half_+r; float d=length(max(e,0.))+min(max(e.x,e.y),0.)-r;
    d+=(1.-grown)*min(half_.x,half_.y); // (it swells from the middle when it comes)
    float thick=1.-smoothstep(-pad*.25,pad*1.05,d+(f-.5)*pad*1.9+(g-.5)*pad*.9); thick=max(thick,(1.-smoothstep(-pad*.08,pad*.55,d))*.95); // (never thin behind the words)
    thick*=1.-smoothstep(pad*.3,pad*.97,d+(g-.5)*pad*.25+pad*.08);
    float a=thick*mix(.55+.45*g,1.,smoothstep(.35,.85,thick));
    float u=smoothstep(.3,.7,w.x), v=smoothstep(.3,.7,w.y), s=smoothstep(.35,.68,f);
    vec3 col=mix(mix(hue[0],hue[1],u),mix(hue[2],hue[3],u),v*.85);
    col=mix(col,glow,s*.5); col*=.93+.12*g;
    vec3 deep=mix(deeps[0],mix(deeps[1],deeps[2],v),u); col=mix(deep,col,smoothstep(.1,.8,thick)); // stronger where it thins
    gl_FragColor=vec4(col*a,a);
  }`;

// Its colours unless others are chosen (see mistColors.js): violet, rose, sea green and gold, what lights up in it, and what it is where it thins
const DREAM = { smoke: [[0.80, 0.73, 0.98], [0.99, 0.77, 0.87], [0.68, 0.90, 0.95], [1, 0.89, 0.70]], glow: [0.96, 0.95, 1], deep: [[0.60, 0.44, 0.95], [0.93, 0.50, 0.74], [0.36, 0.72, 0.86]] };

/** Fills `host` with smoke. frame(w, h) → { box: [left, bottom, right, top], pad }, in points · tints: its colours, or null · → { stir(on), still(on), tint(tints), stop() }, or null when this device can't */
export function startSmoke(host, { frame, still = false, tints = null }) {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) return null;
  const part = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; }, prog = gl.createProgram();
  gl.attachShader(prog, part(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, part(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('No smoke here', gl.getProgramInfoLog(prog)); gl.getExtension('WEBGL_lose_context')?.loseContext(); return null; }
  gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(prog, 'at'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['box', 'per', 'pad', 't', 'grown', 'hue', 'glow', 'deeps'].map((k) => [k, gl.getUniformLocation(prog, k)]));
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' }); host.appendChild(canvas);
  let t = Math.random() * 90, last = 0, ask = 0, calm = still, pace = 1, want = 1, grown = still ? 1 : 0, dead = false;
  const draw = () => { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform1f(u.t, t); gl.uniform1f(u.grown, 1 - (1 - grown) ** 3); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const dye = (c) => { const { smoke, glow, deep } = c || DREAM; gl.uniform3fv(u.hue, smoke.flat()); gl.uniform3fv(u.glow, glow); gl.uniform3fv(u.deeps, deep.flat()); }; dye(tints);
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const per = Math.min(0.6, 420 / Math.max(w, h)); canvas.width = Math.round(w * per); canvas.height = Math.round(h * per); const { box, pad } = frame(w, h); gl.uniform4f(u.box, ...box); gl.uniform1f(u.per, per); gl.uniform1f(u.pad, pad); draw(); };
  const step = (now) => { if (dead) return; ask = requestAnimationFrame(step); const dt = (now - last) / 1000; if (dt < 0.03) return; last = now; const d = Math.min(0.1, dt); pace += (want - pace) * Math.min(1, d * 2); grown = Math.min(1, grown + d / 0.9); t += d * pace; draw(); };
  const go = () => { cancelAnimationFrame(ask); if (calm) { grown = 1; draw(); } else ask = requestAnimationFrame(step); };
  const see = new ResizeObserver(size); see.observe(host); size(); go();
  return { stir(on) { want = on ? 4.5 : 1; }, still(on) { if (on !== calm) { calm = on; go(); } }, tint(c) { dye(c); draw(); }, stop() { dead = true; cancelAnimationFrame(ask); see.disconnect(); canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
