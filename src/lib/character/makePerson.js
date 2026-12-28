import { wearCustoms } from './attachCustom';
import { buildFigure } from './buildFigure';
import { parseAppearance } from './catalog';
import { disposeProc } from './mesh';
import { kitsIn, listKits, loadKit } from './rig/partKits';
import { POSE_KEYS, poseOf } from './rig/pose';

// A character with everything they wear, ready to stand in a world.
//   a: their appearance · assets: the uploaded models it may use · alive(): is it still wanted?
//   → null when it isn't, or { group, rig: what takes poses, stiff: a body model without bones we know (it can't be posed),
//       failed: [names], lost: their body is a model that is no longer there, free() }
export async function makePerson(a, assets = [], alive = () => true) {
  const kits = {}, all = listKits(assets), failed = [];
  await Promise.all(kitsIn(a).map(async (id) => { const kit = all.find((k) => k.id === id); if (kit) try { kits[id] = await loadKit(kit); } catch (err) { console.warn('Could not load part file', kit.label, err); failed.push(kit.label); } }));
  if (!alive()) return null;
  const fig = buildFigure(a, kits), free = () => { disposeProc(fig.group); fig.group.traverse((o) => { if (o.userData.ownMat) [].concat(o.material).forEach((m) => m.dispose()); }); };
  let made = { rig: fig, stiff: null, failed: [] };
  if (a.customs.length) { made = await wearCustoms(fig, a, assets, alive); if (!alive()) { free(); return null; } if (made.rig !== fig) made.rig.set(poseOf(a)); }
  return { group: fig.group, rig: made.rig, stiff: made.stiff, failed: [...failed, ...made.failed], lost: made.rig === fig && !made.stiff && a.customs.some((x) => x.slot === 'body'), free };
}

// An uploaded model as a character of its own: it is their whole body.
export const bodyOnly = (id, more = {}) => ({ ...parseAppearance(''), customs: [{ id: 'body', slot: 'body', asset_id: id, scale: 1, rotX: 0, rotY: 0, offsetY: 0, color: null, ...more }] });
// everything about how someone looks except how they stand: only when this changes are they made again
export const looksOf = (a) => JSON.stringify(a, (k, v) => (k === 'species' || POSE_KEYS.includes(k) ? undefined : v));
// the uploads they are made of
export const partsNeeded = (a) => [...a.customs.map((x) => x.asset_id), ...kitsIn(a).filter((k) => k.startsWith('asset:')).map((k) => k.slice(6))];
