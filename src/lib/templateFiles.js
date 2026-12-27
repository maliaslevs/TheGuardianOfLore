// Download and upload planet templates and map templates as JSON files.
import { base44 } from '@/api/base44Client';
import { triggerDownload, safeName } from '@/lib/worldExport';

const KIND = 'guardian-of-lore-template';
const STRIP = ['id', 'created_date', 'updated_date', 'created_by_id', 'created_by', 'is_sample', '_type'];
const LABEL = { WorldTemplate: 'planet template', MapTemplate: 'map template' };

export async function listTemplates(world) {
  const [planet, map] = await Promise.all([
    base44.entities.WorldTemplate.filter({ universe_id: world.universe_id }, 'name', 500),
    base44.entities.MapTemplate.filter({ universe_id: world.universe_id }, 'name', 500),
  ]);
  return [...planet.map((t) => ({ ...t, _type: 'WorldTemplate' })), ...map.map((t) => ({ ...t, _type: 'MapTemplate' }))]
    .map((t) => ({ ...t, _label: `${t.name} (${LABEL[t._type]})` }));
}

export function downloadTemplate(t) {
  const data = { ...t };
  STRIP.forEach((k) => delete data[k]);
  delete data._label;
  const file = { kind: KIND, version: 1, type: t._type, data };
  triggerDownload(new Blob([JSON.stringify(file)], { type: 'application/json' }), `${safeName(t.name)}_template.json`);
}

export async function uploadTemplate(world, file) {
  let d;
  try { d = JSON.parse(await file.text()); } catch { d = null; }
  if (d?.kind !== KIND || !LABEL[d.type]) throw new Error('This file is not a template from The Guardian of Lore.');
  const data = { ...d.data, universe_id: world.universe_id };
  if (d.type === 'MapTemplate' && data.world_id) data.world_id = world.id;
  return base44.entities[d.type].create(data);
}