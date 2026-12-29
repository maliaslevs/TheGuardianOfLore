import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, Box, ChevronLeft, Download, Library, PersonStanding, Sprout, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import GrowsEditor from '@/components/food/GrowsEditor';
import { removeModels } from '@/lib/models/remove';

// One of your own models, in the panel of a 3D room: its name, and taking it off the lists or deleting it.
//   asset: an upload, or card: the lore card of a character · onArchiveCard(): takes that off the lists · onChanged(): an upload is different or gone · say(text)
export default function ModelEdit({ asset, card, picture, small, onArchiveCard, onChanged, onClose, say }) {
  const [name, setName] = useState(asset?.name || ''), [busy, setBusy] = useState(false), [growing, setGrowing] = useState(false), back = useRef(null), label = asset ? asset.name || 'Model' : card.title || 'Character';
  useEffect(() => { back.current?.focus({ preventScroll: true }); }, []);
  const run = async (how) => { setBusy(true); try { return await how(); } catch (err) { console.error(err); say('That was not saved. Please check your connection and try again.'); return false; } finally { setBusy(false); } };
  const put = (patch) => run(async () => { await base44.entities.CharacterAsset.update(asset.id, patch); await onChanged(); return true; });
  const rename = async () => { const v = name.trim(); if (!v) setName(asset.name || ''); else if (v !== asset.name && await put({ name: v })) say(`It is called ${v} now.`); };
  const archive = async () => { if (asset ? await put({ archived: true }) : (onArchiveCard(), true)) { say(`${label} is archived. You find it in the Multiversal Library, under 3D Models, Archived.`); onClose(); } };
  const remove = () => run(async () => { const gone = await removeModels([asset]); if (gone?.size) { await onChanged(); say(`${label} is deleted.`); onClose(); } });
  const download = () => run(async () => { const { downloadModels } = await import('@/lib/models/export'), { n } = await downloadModels([{ id: asset.id, label, kind: 'model', asset }], { assets: [asset] }); say(n ? `${label} is downloaded.` : `${label} could not be downloaded. Please check your connection and try again.`); });
  return (
    <section aria-label={`Edit ${label}`} className="space-y-2.5" onKeyDown={(e) => { if (e.key === 'Escape' && !busy) { e.stopPropagation(); onClose(); } }}>
      <button ref={back} type="button" onClick={onClose} className="flex items-center gap-1 rounded-md py-1 pr-2 font-bold hover:underline"><ChevronLeft className="h-4 w-4" /> Back to the list</button>
      <div className="flex h-44 items-center justify-center rounded-lg border border-white/10 bg-white/5 p-2">{picture ? <img src={picture} alt="" className="h-full w-full object-contain" /> : asset ? <Box className="h-10 w-10 opacity-40" /> : <PersonStanding className="h-10 w-10 opacity-40" />}</div>
      {asset ? <label className="block">Name<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={rename} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') onClose(); }} className="mt-1 h-8 w-full rounded-md border border-white/20 bg-slate-900 px-2 text-white" /></label> : <h3 className="font-bold [overflow-wrap:anywhere]">{label}</h3>}
      <div className="space-y-1.5">
        {card && <Link to={`/world/${card.world_id}/lore/${card.id}`} className={`${small} w-full`}><PersonStanding className="h-3.5 w-3.5" /> Open the character’s card</Link>}
        {asset && asset.area !== 'character' && <button type="button" disabled={busy} onClick={() => setGrowing(true)} className={`${small} w-full`}><Sprout className="h-3.5 w-3.5" /> What it grows…</button>}
        {asset && <button type="button" disabled={busy} onClick={download} className={`${small} w-full`}><Download className="h-3.5 w-3.5" /> Download</button>}
        <button type="button" disabled={busy} onClick={archive} className={`${small} w-full`}><Archive className="h-3.5 w-3.5" /> Archive</button>
        {asset && <button type="button" disabled={busy} onClick={remove} className={`${small} w-full text-red-300`}><Trash2 className="h-3.5 w-3.5" /> Delete</button>}
        <Link to={`/multiversal?view=models&section=${asset && asset.area !== 'character' ? 'decor' : 'characters'}`} className={`${small} w-full`}><Library className="h-3.5 w-3.5" /> All your 3D models</Link>
      </div>
      <p className="opacity-70">{asset ? 'Archiving takes it off your lists, and it stays wherever it is in use. Deleting is for good.' : 'Archiving only takes them off this list. Their card stays as it is, and to delete the character, delete the card.'}</p>
      {growing && <GrowsEditor asset={asset} onSave={async (grows) => { await base44.entities.CharacterAsset.update(asset.id, { grows }); await onChanged(); say(grows ? `${label} can be gathered from now.` : `${label} is only to look at now.`); }} onClose={() => setGrowing(false)} />}
    </section>
  );
}
