import { createElement } from 'react';
import { toast } from '@/components/ui/use-toast';
import { ToastAction } from '@/components/ui/toast';
import { chooseDialog, confirmDialog, promptDialog } from '@/lib/dialogs';
import { base44 } from '@/api/base44Client';
import { parseLook } from '@/lib/landscape/planBuilding';
import { ownHouse } from '@/lib/landscape/ownHouses';
import { partHues } from '@/lib/landscape/parts';
import { readOwnHouses, renameHouse, retireHouse, saveHouse, savedFrom } from '@/lib/savedHouses';

const MOST = 60, failed = (title, err) => { console.error(err); toast({ title, description: 'Please check your connection and try again.', variant: 'destructive' }); };
// Saves a floorplan as a ready-made house, asking what to call it. look: how it looks where it stands, if it does.
export async function askSaveHouse({ map, look: given, universeId }) {
  await readOwnHouses(); const before = savedFrom(map.id).slice(0, 4); let over = null;
  if (before.length) { over = await chooseDialog({ title: 'This floorplan is saved already', message: 'Updating it changes every one of them that stands on your maps, in all your worlds.', choices: [...before.map((h) => ({ label: `Update “${h.label}”`, value: h.key })), { label: 'Save as a new one', value: 'new' }] }); if (!over) return null; if (over === 'new') over = null; }
  const name = over ? ownHouse(over).label : (await promptDialog({ title: 'Save as a ready-made building', message: 'Its name in your list:', defaultValue: map.name || '', confirmLabel: 'Save' }))?.trim().slice(0, MOST); if (!name) return null;
  try { const look = given || await base44.entities.MapPin.filter({ linked_map_id: map.id }).then((l) => (l[0] ? parseLook(l[0].building_look) : null)), h = await saveHouse({ map, look, name, universeId, over }); toast({ title: over ? `“${name}” is updated` : `“${name}” is saved`, description: 'It is under Yours wherever you place ready-made houses or fill a town with them, in every world.' }); return h; }
  catch (err) { if (err.message === 'empty') toast({ title: 'There is nothing to save yet', description: 'Draw some walls first.' }); else failed('The building was not saved', err); return null; }
}
// A building made of a 3D model of the person's own (see FacadeDialog), among the ready-made ones. Says so when it is there; throws when it can't be saved
export async function saveOwnBuilding({ name, canvas_data }) {
  const h = await saveHouse({ map: { id: '', canvas_data, building_type: 'house' }, name }); toast({ title: `“${name}” is saved`, description: 'It is under Yours wherever you place ready-made houses or fill a town with them, in every world.' }); return h;
}
// …fitted another way: every one of them that stands changes
export const refitHouse = (h, outer) => saveHouse({ map: { ...h.map, id: h.source }, look: { wall: h.wall, roof: h.roof, ...partHues(h), wm: h.wm, rm: h.rm, outer }, name: h.label, universeId: h.universe, over: h.key });
export async function askRenameHouse(key) {
  const h = ownHouse(key), name = (await promptDialog({ title: 'Rename this building', defaultValue: h.label, confirmLabel: 'Rename' }))?.trim().slice(0, MOST); if (!name || name === h.label) return;
  try { await renameHouse(key, name); } catch (err) { failed('It was not renamed', err); }
}
export async function askRetireHouse(key) {
  const h = ownHouse(key); if (!await confirmDialog({ title: `Take “${h.label}” off your list?`, message: 'Those already on your maps stay, and so does the floorplan it was saved from.', confirmLabel: 'Take it off' })) return false;
  try {
    await retireHouse(key); toast({ title: `“${h.label}” is off your list`, action: createElement(ToastAction, { altText: 'Undo', onClick: () => retireHouse(key, false).catch((err) => failed('It was not put back', err)) }, 'Undo') }); return true;
  } catch (err) { failed('It is still on your list', err); return false; }
}
