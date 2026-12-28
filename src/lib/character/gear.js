// Gear that came with an uploaded character: found, saved as a model of its own (category "Gear"), and taken off the body.
// CharacterAsset.pieces (JSON): { seen: it was looked at, off: [{ name, tris (see pieces.js), part: how big, next to the body, high: is it long and upright, gear: the model it became }] }
import { base44 } from '@/api/base44Client';
import { uploadCharacterModel } from './characterModelFiles';
import { readModel } from './loadCharacterMesh';
import { findPieces, liftPiece, packTris } from './pieces';
import { piecesOf } from './piecesOf';
import { IN_HAND, SIDE_OF, isTall, sharedHold, usualSize } from './heldThings';

export const GEAR = 'Gear';
export const isGear = (a) => a.category === GEAR && a.area !== 'decor';
const SIZE = { rightHand: 0.7, leftHand: 0.7, back: 0.8, head: 0.4, chest: 0.4, waist: 0.5 }; // (see SLOT_SIZE in attachCustom)
const put = async (id, patch) => { const r = await base44.entities.CharacterAsset.update(id, patch); return r?.id ? r : base44.entities.CharacterAsset.get(id); };

// what was just uploaded: its gear is saved by itself. Of older models it is only pointed out.
export const fresh = new Set();

const looks = new Map();
// → { object, found }: the model as it is in its file, and the pieces on it that were not taken off yet
export function lookFor(asset) {
  const key = `${asset.id}|${asset.pieces || ''}`; if (!looks.has(key)) { const p = readModel(asset, { whole: true }).then((object) => { const off = new Set(piecesOf(asset).off.map((o) => JSON.stringify(o.tris))); return { object, found: findPieces(object).map((f) => ({ ...f, pack: packTris(object, f.tris) })).filter((f) => f.pack && !off.has(JSON.stringify(f.pack))) }; }); looks.clear(); looks.set(key, p); p.catch(() => looks.delete(key)); }
  return looks.get(key);
}

async function fileOf(object, name) {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js'), make = async (more) => new Blob([await new GLTFExporter().parseAsync(object, { binary: true, ...more })], { type: 'model/gltf-binary' });
  let blob = await make({}); if (blob.size > 30 * 1048576) blob = await make({ maxTextureSize: 2048 }); // (it brings the pictures of the whole model with it)
  return new File([blob], `${name.replace(/[\\/:*?"<>|.]+/g, ' ').trim() || 'Gear'}.glb`, { type: blob.type });
}

// Saves pieces as gear and takes them off the body → { asset: the body as it is now, gear: [models] }
export async function keepAsGear(asset, object, list) {
  // first that it was looked at: where that can't be kept, taking it off can't be either
  const now = piecesOf(asset); let body = await put(asset.id, { pieces: JSON.stringify({ ...now, seen: 1 }) }); if (!body?.pieces) throw new Error('This needs the newest version of the app’s data. Press Publish in Base44, then try again.');
  const gear = [], off = [...now.off]; let bad = null;
  for (const [i, f] of list.entries()) try {
    const name = f.name || `${asset.name || 'Character'}, piece ${off.length + 1}`, made = await uploadCharacterModel(await fileOf(liftPiece(object, f), name), 'character', GEAR); gear.push(made);
    const [w, h, d] = f.size; off.push({ name: made.name, tris: f.pack, part: +f.part.toFixed(4), long: h > 2 * Math.max(w, d) ? 1 : 0, gear: made.id });
  } catch (err) { console.error('A piece could not be saved as gear', i, err); bad = err; }
  if (gear.length) try { body = await put(asset.id, { pieces: JSON.stringify({ seen: 1, off }), picture: '' }); } catch (err) { for (const g of gear) await base44.entities.CharacterAsset.delete(g.id).catch(() => {}); throw err; }
  if (!gear.length && bad) throw bad; fresh.delete(asset.id); return { asset: body, gear };
}
// It is a part of the character after all. drop: the model it became goes too
export async function putBack(asset, piece, drop = false) {
  const p = piecesOf(asset), body = await put(asset.id, { pieces: JSON.stringify({ seen: 1, off: p.off.filter((o) => JSON.stringify(o.tris) !== JSON.stringify(piece.tris)) }), picture: '' });
  if (drop && piece.gear) await base44.entities.CharacterAsset.delete(piece.gear).catch((err) => console.warn('The gear stayed in the library', err)); return body;
}
export const leaveOn = (asset) => put(asset.id, { pieces: JSON.stringify({ ...piecesOf(asset), seen: 1 }) });

// Straight after an upload → { asset, gear, rest: what may be gear too, but that is for you to say }
const going = new Map();
export function gearFrom(asset) {
  if (!going.has(asset.id)) { const p = lookFor(asset).then(async ({ object, found }) => { const list = found.filter((f) => f.apart && f.sure); if (list.length) return { ...(await keepAsGear(asset, object, list)), rest: found.filter((f) => !list.includes(f)) }; fresh.delete(asset.id); return { asset, gear: [], rest: found }; }); going.set(asset.id, p); p.finally(() => going.delete(asset.id)).catch(() => {}); }
  return going.get(asset.id);
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// Gear put on a character, as big as it was beside the body it came with → a change for its appearance
export function wearGear(a, gear, slot, assets) {
  let from = null, scale = 1; for (const b of assets) { const o = piecesOf(b).off.find((x) => x.gear === gear.id); if (o) { from = o; const on = a.customs.find((c) => c.slot === 'body'); scale = (o.part * 1.8 * (on?.scale || 1)) / SIZE[slot]; break; } }
  const hand = !!SIDE_OF[slot], set = hand && sharedHold(gear); if (set?.size) scale = set.size; else if (hand && !from) scale = usualSize(gear.name) / IN_HAND;
  scale = Math.min(3, Math.max(0.1, +scale.toFixed(2)));
  return { ...(hand ? { [slot]: 'none' } : {}), customs: [...a.customs.filter((c) => c.asset_id !== gear.id && !(hand && c.slot === slot)), { id: uid(), asset_id: gear.id, slot, scale, rotX: 0, rotY: 0, offsetY: 0, color: null, ...(hand && { tall: !!from?.long || isTall(gear.name) }) }] };
}
