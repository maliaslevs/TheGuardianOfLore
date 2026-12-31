import * as THREE from 'three';

// Where the land outside is dug away: under a room's pools, which reach deeper than the ground runs beneath the house.
//   rings: [[x, z]…] in metres about the middle of the room → what `dug` needs, or null
export function digsOf(rings) {
  if (!rings?.length) return null; const all = rings.flat(), xs = all.map((p) => p[0]), zs = all.map((p) => p[1]), x0 = Math.min(...xs) - 0.2, z0 = Math.min(...zs) - 0.2, w = Math.max(...xs) + 0.2 - x0, d = Math.max(...zs) + 0.2 - z0, N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 3; for (const r of rings) { g.beginPath(); r.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](((x - x0) / w) * N, ((z - z0) / d) * N)); g.closePath(); g.fill(); g.stroke(); }
  const map = new THREE.CanvasTexture(c); map.flipY = false; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; return { map: { value: map }, box: { value: new THREE.Vector4(x0, z0, w, d) }, free: () => map.dispose() };
}
// The ground's material (or the sea's own shader, which knows where it is as `w`) with those places left out
export function dug(m, digs) {
  if (!digs) return m; const first = m.onBeforeCompile, was = m.customProgramCacheKey, sea = !!m.isShaderMaterial, keep = Object.assign({}, first);
  m.onBeforeCompile = (s, r) => {
    first?.call(m, s, r); s.uniforms.digMap = digs.map; s.uniforms.digBox = digs.box; const at = sea ? 'w.xz' : 'digAt';
    if (!sea) s.vertexShader = `varying vec2 digAt;\n${s.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\n digAt=(modelMatrix*vec4(transformed,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main(){').replace('void main(){', `uniform sampler2D digMap; uniform vec4 digBox; ${sea ? '' : 'varying vec2 digAt;'}\nvoid main(){ vec2 dq=(${at}-digBox.xy)/digBox.zw; if(dq.x>0.&&dq.y>0.&&dq.x<1.&&dq.y<1.&&texture2D(digMap,dq).r>.5) discard;`);
  };
  Object.assign(m.onBeforeCompile, keep); m.customProgramCacheKey = () => `${was ? was.call(m) : ''}|dug`; return m;
}
