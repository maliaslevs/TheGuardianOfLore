// Upload 3D character models to the user's library and download them back.
import { base44 } from '@/api/base44Client';
import { triggerDownload, safeName } from '@/lib/worldExport';

export const MODEL_FORMATS = ['glb', 'gltf', 'obj', 'fbx', 'stl'];
export const MODEL_ACCEPT = [...MODEL_FORMATS, 'vrm'].map((f) => `.${f}`).join(',');

// area: what it is for, 'character' or 'decor' · category: where it goes in the Multiversal Library's 3D Models
export async function uploadCharacterModel(file, area = 'character', category = '') {
  let ext = file.name.split('.').pop().toLowerCase();
  if (ext === 'vrm') { ext = 'glb'; file = new File([file], file.name.replace(/vrm$/i, 'glb'), { type: 'model/gltf-binary' }); } // (an avatar is a .glb by another name)
  if (!MODEL_FORMATS.includes(ext)) throw new Error('Use a .glb, .gltf, .vrm, .obj, .fbx or .stl file.');
  const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
  return base44.entities.CharacterAsset.create({ name: file.name.replace(/\.[^.]+$/, ''), file_uri, format: ext, area, ...(category ? { category } : {}) });
}

export async function downloadCharacterModel(asset) {
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: asset.file_uri, expires_in: 300 });
  const resp = await fetch(signed_url);
  if (!resp.ok) throw new Error('Could not download this model.');
  triggerDownload(await resp.blob(), `${safeName(asset.name)}.${asset.format}`);
}