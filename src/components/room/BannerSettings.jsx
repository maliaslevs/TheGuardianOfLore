import React, { useState } from 'react';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';
import { BEASTS, FIELDS } from '@/lib/room/heraldry';

// What hangs on a tower's banner or in a genie's room: a beast, a tree of life or a picture of your
// own, and its colours (which follow the room's until you choose others).
export default function BannerSettings({ design: d, onChange }) {
  const [picking, setPicking] = useState(false);
  const pick = 'mt-1 w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white', beast = d.banner !== 'own' && d.banner !== 'tree';
  const colours = [...(beast ? [['banner_beast', 'Beast and border', d.metal]] : [['banner_beast', 'Border', d.metal]]), ['banner_one', 'Cloth', d.fabric], ...(d.banner_field === 'plain' || d.banner_field === 'stars' ? [] : [['banner_two', 'Second colour', d.accent]])];
  return (
    <div className="space-y-2 border-t border-white/15 pt-3">
      <h3 className="font-bold">Banner</h3>
      <label className="block">Shows
        <select value={d.banner} onChange={(e) => { onChange({ banner: e.target.value }); if (e.target.value === 'own' && !d.banner_picture) setPicking(true); }} className={pick}>
          {BEASTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}<option value="tree">Tree of life</option><option value="own">My own picture…</option>
        </select></label>
      {d.banner === 'own' && <button type="button" onClick={() => setPicking(true)} className="flex w-full items-center gap-2 rounded-md border border-white/20 px-2 py-1.5 text-left hover:bg-white/10">{d.banner_picture && <img src={d.banner_picture} alt="" className="h-8 w-8 rounded object-contain" />}{d.banner_picture ? 'Change the picture' : 'Choose a picture'}</button>}
      {d.banner !== 'tree' && <>
        <label className="block">Pattern<select value={d.banner_field} onChange={(e) => onChange({ banner_field: e.target.value })} className={pick}>{FIELDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        {colours.map(([k, label, usual]) => <label key={k} className="flex items-center justify-between gap-2">{label}<input type="color" value={d[k] || usual} onChange={(e) => onChange({ [k]: e.target.value })} className="h-7 w-12 cursor-pointer rounded border border-white/20 bg-transparent" /></label>)}
        {(d.banner_one || d.banner_two || d.banner_beast) && <button type="button" onClick={() => onChange({ banner_one: '', banner_two: '', banner_beast: '' })} className="rounded-md border border-white/20 px-2 py-1 hover:bg-white/10">Use the room’s colours</button>}
      </>}
      <ImagePickerDialog open={picking} onClose={() => setPicking(false)} onPick={(list) => { setPicking(false); const a = [].concat(list || [])[0]; if (a?.url) onChange({ banner: 'own', banner_picture: a.url }); }} />
    </div>
  );
}
