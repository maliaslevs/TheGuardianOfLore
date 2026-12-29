import * as THREE from 'three';
import { base44 } from '@/api/base44Client';
import { sunward } from '@/lib/landscape/plantKit';
import { createBench } from './bench';

// Downloads things of the 3D Models library. An upload comes back as the very file it was; whatever the app builds
// itself (characters, clothes, buildings, furniture…) is written as a .glb, which Blender and most other programs open.
// Several at once come in one .zip.
const PLAIN = ['uv', 'uv1'], own = (m) => m && !m.isShaderMaterial && !m.isPointsMaterial && !m.isLineBasicMaterial;
const picture = (t) => (t && t.image && !t.isRenderTargetTexture && !t.isCompressedTexture && !t.isCubeTexture && (t.image.width || t.image.videoWidth) ? t : null);
// a material as other programs know it: what this app adds while drawing isn't in any file
function plainly(m, tint = null) {
  const q = new THREE.MeshStandardMaterial({ name: m.name, color: m.color ? m.color.clone() : '#ffffff', roughness: m.roughness ?? 0.9, metalness: m.metalness ?? 0, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, vertexColors: m.vertexColors });
  if (tint) q.color.multiply(tint); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) q[k] = picture(m[k]); if (q.normalMap && m.normalScale) q.normalScale.copy(m.normalScale);
  if (m.emissive && (q.emissiveMap || !m.emissiveMap)) { q.emissive.copy(m.emissive); q.emissiveIntensity = m.emissiveIntensity ?? 1; } return q;
}
// skin moved by bones, as it is just now
function posed(m) {
  const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, at = new Float32Array(p.count * 3), to = new Float32Array(p.count * 3), v = new THREE.Vector3(), w = new THREE.Vector3(); m.skeleton.update();
  for (let i = 0; i < p.count; i++) { m.getVertexPosition(i, v); v.toArray(at, i * 3); if (n) { // (a normal is moved like a short step away from its point)
    w.fromBufferAttribute(p, i).addScaledVector(v.fromBufferAttribute(n, i), 0.001); m.applyBoneTransform(i, w); v.fromBufferAttribute(p, i); m.applyBoneTransform(i, v); w.sub(v).normalize().toArray(to, i * 3); } }
  return { position: new THREE.BufferAttribute(at, 3), ...(n ? { normal: new THREE.BufferAttribute(to, 3) } : {}) };
}
function shapeOf(m, coloured) {
  const g = new THREE.BufferGeometry(), A = m.geometry.attributes, moved = m.isSkinnedMesh || m.morphTargetInfluences?.some(Boolean) ? posed0(m) : null;
  g.setAttribute('position', moved?.position || A.position); if (moved?.normal || A.normal) g.setAttribute('normal', moved?.normal || A.normal); for (const k of PLAIN) if (A[k]) g.setAttribute(k, A[k]);
  if (coloured && A.color) {
    if (A.edge && A.two && A.three) { const c = new Float32Array(A.color.count * 3); for (let i = 0; i < A.color.count; i++) { const s = A.edge.getX(i) > 0 ? A.two : A.edge.getY(i) > 0 ? A.three : A.color; c[i * 3] = s.getX(i); c[i * 3 + 1] = s.getY(i); c[i * 3 + 2] = s.getZ(i); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); } // (bands and soles)
    else g.setAttribute('color', A.color);
  }
  if (m.geometry.index) g.setIndex(m.geometry.index); for (const q of m.geometry.groups) g.addGroup(q.start, q.count, q.materialIndex); if (!g.attributes.normal) g.computeVertexNormals(); return g;
}
const posed0 = (m) => { if (m.isSkinnedMesh) return posed(m); const p = m.geometry.attributes.position, at = new Float32Array(p.count * 3), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) m.getVertexPosition(i, v).toArray(at, i * 3); return { position: new THREE.BufferAttribute(at, 3) }; };

/** A copy of what is shown as plain shapes: no bones, no copies of one shape, nothing that is only an effect on the screen. */
export function plainCopy(object, name = '') {
  const out = new THREE.Group(), mats = new Map(), M = new THREE.Matrix4(), tint = new THREE.Color(); out.name = name; object.updateMatrixWorld(true);
  const mat = (m, by = null) => { const k = `${m.uuid}${by ? by.getHexString() : ''}`; if (!mats.has(k)) mats.set(k, plainly(m, by)); return mats.get(k); };
  object.traverseVisible((m) => {
    if (!m.isMesh || !m.geometry?.attributes.position?.count || m.userData.screenOnly) return; const list = [].concat(m.material); if (!list.every(own) || list.every((q) => q.visible === false || (q.transparent && q.opacity < 0.02) || q.colorWrite === false)) return;
    const g = shapeOf(m, list.some((q) => q.vertexColors)); if (g.attributes.normal && list.some((q) => q.customProgramCacheKey?.() === 'leaflight')) g.setIndex(new THREE.BufferAttribute(sunward(g), 1)); // (leaves: every one with its lit side out)
    const put = (matrix, by) => { const made = list.map((q) => mat(q, by)), s = new THREE.Mesh(g, Array.isArray(m.material) ? made : made[0]); s.name = m.name; s.matrixAutoUpdate = false; s.matrix.copy(matrix); out.add(s); };
    if (!m.isInstancedMesh) { put(m.matrixWorld); return; }
    for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); if (Math.abs(M.determinant()) < 1e-12) continue; if (m.instanceColor) m.getColorAt(i, tint); put(M.premultiply(m.matrixWorld), m.instanceColor ? tint : null); }
  });
  return { object: out, free: () => mats.forEach((m) => m.dispose()) };
}
async function glbOf(object, name, credit) {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js'), { object: copy, free } = plainCopy(object, name); if (!copy.children.length) throw new Error('Nothing to write');
  if (credit) copy.userData.credit = credit;
  try { return new Blob([await new GLTFExporter().parseAsync(copy, { binary: true, onlyVisible: false })], { type: 'model/gltf-binary' }); } finally { free(); }
}
const original = async (asset) => {
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: asset.file_uri, expires_in: 300 }), r = await fetch(signed_url); if (!r.ok) throw new Error(`The file could not be read (${r.status})`); return r.blob();
};
export const fileName = (s) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80) || 'Model'; // eslint-disable-line no-control-regex
const isUpload = (x) => x.kind === 'model' && !x.asset.design;

/** Files of these things. items: as in ModelsLibrary · onStep(done) → { files: [{ name, blob }], failed: [labels] } */
export async function filesOf(items, { assets = [], onStep, onFile } = {}) {
  const files = [], failed = [], taken = new Set(); let bench = null;
  const nameIt = (label, ext) => { const base = fileName(label); let n = 1, name = `${base}.${ext}`; while (taken.has(name.toLowerCase())) name = `${base} ${++n}.${ext}`; taken.add(name.toLowerCase()); return name; };
  try {
    for (const [i, x] of items.entries()) {
      onStep?.(i); await new Promise((r) => { setTimeout(r, 0); }); let made = null;
      try {
        if (isUpload(x)) files.push({ name: nameIt(x.label, x.asset.format || 'glb'), blob: await original(x.asset) });
        else { bench ||= createBench(); made = await bench.make(x, { assets }); const credit = x.kind === 'sea' ? x.about : x.asset?.credit; files.push({ name: nameIt(x.label, 'glb'), blob: await glbOf(made.object, x.label, credit), credit }); }
        await onFile?.(files);
      } catch (err) { console.error('Could not be downloaded', x.label, err); failed.push(x.label); } finally { made?.free(); }
    }
  } finally { bench?.dispose(); }
  return { files, failed };
}
// (its address is kept a good while: a large file is still being written after a second)
const save = (blob, name) => { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 600000); };
export const MOST = 200, PART = 250 * 1048576; // how many at once, and how much goes into one .zip before the next is begun
/** One comes as its own file, several as a .zip (or more than one, when they are large) → { n, failed, zips } */
export async function downloadModels(items, more = {}) {
  if (items.length === 1) { const { files, failed } = await filesOf(items, more); if (files.length) save(files[0].blob, files[0].name); return { n: files.length, failed, zips: 0 }; }
  let n = 0, zips = 0; const pack = async (files, last) => {
    if (!files.length) return; const zip = new (await import('jszip')).default(), credits = files.filter((f) => f.credit); for (const f of files) zip.file(f.name, f.blob); if (credits.length) zip.file('Credits.txt', credits.map((f) => `${f.name}: ${f.credit}`).join('\r\n'));
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 3 } }); n += files.length; zips += 1; files.length = 0; save(blob, last && zips === 1 ? '3D models.zip' : `3D models, part ${zips}.zip`);
  };
  const { files, failed } = await filesOf(items, { ...more, onFile: async (all) => { if (all.reduce((v, f) => v + f.blob.size, 0) > (more.part || PART)) await pack(all, false); } }); await pack(files, true);
  return { n, failed, zips };
}
