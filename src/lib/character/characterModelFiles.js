// Upload 3D character models to the user's library and download them back.
import { base44 } from '@/api/base44Client';
import { parseModel } from './loadCharacterMesh';
import { triggerDownload, safeName } from '@/lib/worldExport';

export const MODEL_FORMATS = ['glb', 'gltf', 'obj', 'fbx', 'stl'];
export const MODEL_ACCEPT = [...MODEL_FORMATS, 'vrm'].map((f) => `.${f}`).join(',');

export const MODEL_MOST = 30; // MB

// who made a model, where its file says so (as those from Sketchfab do): people may have to be named when their work is shown
async function creditIn(file, ext) {
  try {
    let text = ''; if (ext === 'glb') { const head = new DataView(await file.slice(0, 20).arrayBuffer()); if (head.getUint32(0, true) !== 0x46546c67) return ''; text = await file.slice(20, 20 + head.getUint32(12, true)).text(); } else if (ext === 'gltf') text = await file.text(); else return '';
    const { asset = {} } = JSON.parse(text), { title, author, license, source } = asset.extras || {}, one = (v) => (typeof v === 'string' ? v.trim() : ''); return [one(title) && `“${one(title)}”`, one(author) && `by ${one(author)}`, one(license), one(source)].filter(Boolean).join(', ').slice(0, 600) || one(asset.copyright).slice(0, 600);
  } catch { return ''; }
}

// Looks a file over before any of it is kept: that it is not too large, brings everything with it, opens, and has a shape.
// A model is only shapes and pictures to this app; nothing in one is ever run.
export const MOST_FACES = 1500000; // triangles
const stop = (text) => Object.assign(new Error(text), { plain: true });
export async function checkModel(file, ext) {
  if (file.size > MODEL_MOST * 1048576) throw stop(`This file is ${Math.round(file.size / 1048576)} MB. Models can be up to ${MODEL_MOST} MB.`);
  if (ext === 'glb' || ext === 'gltf') { // (one that points at other addresses would call on them each time it is shown)
    let json = null; try { if (ext === 'gltf') json = JSON.parse(await file.text()); else { const head = new DataView(await file.slice(0, 20).arrayBuffer()); if (head.getUint32(0, true) !== 0x46546c67) throw new Error('no glb'); json = JSON.parse(await file.slice(20, 20 + head.getUint32(12, true)).text()); } } catch { throw stop('This file is damaged, or is not a 3D model.'); }
    if ([...(json.buffers || []), ...(json.images || [])].some((x) => x.uri && !x.uri.startsWith('data:'))) throw stop('This model keeps some of its parts in other files. Export it as one .glb file.');
    if ((json.extensionsRequired || []).some((x) => /draco|meshopt|basisu/i.test(x))) throw stop('This model is compressed in a way the app can’t open. Export it as .glb without compression.');
  }
  const url = URL.createObjectURL(file); let faces = 0;
  try { const o = await parseModel(ext, url); o.traverse((m) => { const g = m.isMesh && m.geometry; if (g) { faces += (g.index ? g.index.count : g.attributes.position?.count || 0) / 3; g.dispose(); } }); } catch (err) { console.warn(err); throw stop('This file could not be opened as a 3D model. It may be damaged.'); } finally { URL.revokeObjectURL(url); }
  if (!faces) throw stop('There is no shape in this file.'); if (faces > MOST_FACES) throw stop(`This model has ${(faces / 1e6).toFixed(1)} million faces, too many to show smoothly. Reduce it to under ${MOST_FACES / 1e6} million and try again.`);
}

// area: what it is for, 'character' or 'decor' · category: where it goes in the Multiversal Library's 3D Models
export async function uploadCharacterModel(file, area = 'character', category = '') {
  let ext = file.name.split('.').pop().toLowerCase();
  if (ext === 'vrm') { ext = 'glb'; file = new File([file], file.name.replace(/vrm$/i, 'glb'), { type: 'model/gltf-binary' }); } // (an avatar is a .glb by another name)
  if (!MODEL_FORMATS.includes(ext)) throw new Error('Use a .glb, .gltf, .vrm, .obj, .fbx or .stl file.');
  await checkModel(file, ext);
  const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
  const credit = await creditIn(file, ext); return base44.entities.CharacterAsset.create({ name: file.name.replace(/\.[^.]+$/, ''), file_uri, format: ext, area, ...(category ? { category } : {}), ...(credit ? { credit } : {}) });
}

export async function downloadCharacterModel(asset) {
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: asset.file_uri, expires_in: 300 });
  const resp = await fetch(signed_url);
  if (!resp.ok) throw new Error('Could not download this model.');
  triggerDownload(await resp.blob(), `${safeName(asset.name)}.${asset.format}`);
}