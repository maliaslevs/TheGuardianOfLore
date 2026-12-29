import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArchiveRestore, ArrowLeftRight, Castle, Download, Loader2, PawPrint, PersonStanding, Scissors, Sparkles, Sprout, Sword, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import CharacterViewport from '@/components/character/CharacterViewport';
import { parseAppearance } from '@/lib/character/catalog';
import GearFinder from '@/components/character/GearFinder';
import GrowsEditor from '@/components/food/GrowsEditor';
import { WHATS, growsOf } from '@/lib/food/ownCrops';
import CategorySelect from './CategorySelect';
import CreatureFitter from './CreatureFitter';
import JointFitter from './JointFitter';
import ModelViewer from './ModelViewer';

const muted = { color: 'hsl(var(--muted-foreground))' }, head = 'text-xs font-medium uppercase tracking-wider';
const metres = (v) => `${v < 10 ? v.toFixed(2) : v.toFixed(1)} m`;

// One 3D model of the library, large, with all that can be done with it.
//   where: the category it is in as it came · usedBy: the characters that wear it · act: { rename, place, addCategory, archive, remove, move, download, customize }
export default function ModelDetails({ item, assets, archived, category, where, groups, usedBy, busy, act, onClose }) {
  const [about, setAbout] = useState(null), [fitting, setFitting] = useState(false), [gear, setGear] = useState(false), [creature, setCreature] = useState(false), [growing, setGrowing] = useState(false), grows = growsOf(item.asset), upload = item.kind === 'model', sewn = upload && !!item.asset.design, person = item.kind === 'person', ownHouse = item.kind === 'house' && item.mine;
  useEffect(() => { setAbout(null); setGear(false); }, [item.id]);
  useEffect(() => { const key = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role="dialog"], [role="alertdialog"]')?.contains(e.target)) onClose(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <section aria-label={item.label} className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl md:flex-row" style={{ background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }} onClick={(e) => e.stopPropagation()}>
        <div className="relative h-[42vh] shrink-0 md:h-[78vh] md:flex-1" style={{ background: 'radial-gradient(circle at 50% 40%, hsl(var(--muted)), hsl(var(--background)))' }}>
          {person ? <CharacterViewport appearance={parseAppearance(item.appearance)} assets={assets} className="absolute inset-0" /> : <ModelViewer key={`${item.id}|${item.asset?.pieces || ''}`} item={item} assets={assets} onAbout={setAbout} className="h-full w-full" />}
          {!person && <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs" style={muted}>Drag to turn it, scroll to come closer</p>}
        </div>
        <div className="w-full space-y-4 overflow-y-auto p-4 md:w-80">
          <div className="flex items-start gap-2">
            {upload || ownHouse ? <label className="min-w-0 flex-1"><span className={head} style={muted}>Name</span><Input key={item.id} defaultValue={item.label} maxLength={80} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== item.label) act.rename(v); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="mt-1" /></label>
              : <h2 className="min-w-0 flex-1 break-words text-lg font-bold">{item.label}</h2>}
            <button type="button" onClick={onClose} aria-label="Close" title="Close" className="rounded-md p-1.5 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button>
          </div>
          {archived && <p className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm" style={{ background: 'hsl(var(--muted))' }}><Archive className="h-4 w-4 shrink-0" /> Archived: it is no longer offered when you add things. Where it is already in use, it stays.</p>}
          <div><p className={`mb-1 ${head}`} style={muted}>Category</p><CategorySelect value={category} groups={groups} usual={where ? `Usual: ${where}` : 'No category'} onChange={act.place} onNew={act.addCategory} className="w-full" /></div>
          <div className="space-y-0.5 text-sm" style={muted}>
            <p>{sewn ? 'Clothes you designed' : upload ? `Your upload (.${item.asset.format})` : person ? 'A character you made' : ownHouse ? 'A building of yours' : 'Comes with the app'}</p>
            {item.about && <p>{item.about}</p>}
            {about && !upload && !['look', 'race'].includes(item.kind) && <p>{metres(about.size[0])} wide, {metres(about.size[2])} deep, {metres(about.size[1])} tall</p>}
            {about && <p>{about.faces.toLocaleString()} triangles</p>}
            {grows && <p>{WHATS[grows.what].name}{grows.what === 'food' ? '' : `, gives ${grows.name}`}</p>}
            {upload && item.asset.credit && <p className="[overflow-wrap:anywhere]">Made by someone else: {item.asset.credit}</p>}
          </div>
          {upload && usedBy.length > 0 && <div><p className={`mb-1 ${head}`} style={muted}>Used by</p><ul className="space-y-1">{usedBy.map((e) => <li key={e.id}><Link to={`/world/${e.world_id}/lore/${e.id}`} className="text-sm hover:underline" style={{ color: 'hsl(var(--primary))' }}>{e.title}</Link></li>)}</ul></div>}
          <div className="space-y-2">
            <Button size="sm" variant="outline" className="w-full gap-1.5" disabled={!!busy} title={upload && !sewn ? 'The file as you uploaded it' : 'As a .glb file, for Blender and other 3D programs'} onClick={act.download}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} {busy || 'Download'}</Button>
            {person && <><Button size="sm" className="w-full gap-1.5" onClick={act.customize}><Sparkles className="h-3.5 w-3.5" /> Customize</Button>{item.world && <Button size="sm" variant="outline" className="w-full gap-1.5" asChild><Link to={`/world/${item.world}/lore/${item.id.slice(7)}`}><PersonStanding className="h-3.5 w-3.5" /> Open the character’s card</Link></Button>}</>}
            {sewn && <><Button size="sm" className="w-full gap-1.5" onClick={act.studio}><Scissors className="h-3.5 w-3.5" /> Open in the fashion studio</Button><p className="text-xs" style={muted}>Put it on a character under Outfits in the character creator.</p></>}
            {upload && !sewn && <>
              {item.area === 'characters' && about && !about.bones && <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={() => setFitting(true)}><PersonStanding className="h-3.5 w-3.5" /> How it moves…</Button>}
              <Button size="sm" variant="outline" className="w-full gap-1.5" title="For animals and creatures: it gets joints, and walks, runs or flies" onClick={() => setCreature(true)}><PawPrint className="h-3.5 w-3.5" /> Bring it to life as a creature…</Button>
              {item.area === 'characters' && item.asset.category !== 'Gear' && (gear ? <GearFinder asked asset={item.asset} onChanged={act.reload} /> : <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={() => setGear(true)}><Sword className="h-3.5 w-3.5" /> Find gear on it…</Button>)}
              {item.area !== 'characters' && <Button size="sm" variant="outline" className="w-full gap-1.5" title="For fruit trees, vegetables, grain and food" onClick={() => setGrowing(true)}><Sprout className="h-3.5 w-3.5" /> What it grows…</Button>}
              {item.area !== 'characters' && <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={act.building}><Castle className="h-3.5 w-3.5" /> Use as a building…</Button>}
              <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={act.move}><ArrowLeftRight className="h-3.5 w-3.5" /> Move to {item.area === 'characters' ? 'Decor' : 'Characters'}</Button>
            </>}
            <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={() => act.archive(!archived)}>{archived ? <><ArchiveRestore className="h-3.5 w-3.5" /> Bring back</> : <><Archive className="h-3.5 w-3.5" /> Archive</>}</Button>
            {(upload || person || ownHouse) && <Button size="sm" variant="outline" className="w-full gap-1.5 text-red-500" onClick={act.remove}><Trash2 className="h-3.5 w-3.5" /> {person ? 'Delete this 3D look' : 'Delete'}</Button>}
          </div>
          {!upload && !person && <p className="text-xs" style={muted}>{ownHouse ? 'A building that still stands on a map can’t be deleted. Archive it to take it off your lists.' : 'What comes with the app can’t be deleted. Archive it to take it off your lists.'}</p>}
          {person && <p className="text-xs" style={muted}>Archiving only tidies this library. Deleting removes the 3D look for good. The lore card stays either way.</p>}
        </div>
        {growing && <GrowsEditor asset={item.asset} onSave={act.grows} onClose={() => setGrowing(false)} />}
        {creature && <CreatureFitter asset={item.asset} onSave={act.joints} onClose={() => setCreature(false)} />}
        {fitting && <JointFitter asset={item.asset} onSave={act.joints} onClose={() => setFitting(false)} />}
      </section>
    </div>
  );
}
