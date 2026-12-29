import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Blend, Boxes, Download, Dumbbell, Loader2, PersonStanding, Redo2, RotateCcw, Ruler, Scissors, Shirt, Smile, Sparkles, Sword, Undo2, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { parseAppearance } from '@/lib/character/catalog';
import useCharacterAssets from '@/hooks/useCharacterAssets';
import useUndo from '@/hooks/useUndo';
import { wearGear } from '@/lib/character/gear';
import { holdsAny, withHold } from '@/lib/character/heldThings';
import { onLand } from '@/lib/character/merfolk';
import CharacterViewport from './CharacterViewport';
import GearFinder from './GearFinder';
import { PictureDesk } from '@/hooks/usePictureDesk';
import StartPanel from './panels/StartPanel';
import BodyPanel from './panels/BodyPanel';
import FeaturesPanel from './panels/FeaturesPanel';
import LimitsPanel from './panels/LimitsPanel';
import PartsPanel from './panels/PartsPanel';
import TypicalPanel from './panels/TypicalPanel';
import SpeciesGate from './SpeciesGate';
import useSpecies from '@/hooks/useSpecies';
import { LIMITS, asTypical, bare, guessKind, lookOfKind, openSpecies, packSpecies, rangesOf, within } from '@/lib/character/species';
import FacePanel from './panels/FacePanel';
import HairPanel from './panels/HairPanel';
import OutfitPanel from './panels/OutfitPanel';
import GearPanel from './panels/GearPanel';
import MeshPanel from './panels/MeshPanel';
import PosePanel from './panels/PosePanel';
import { editTargets } from '@/lib/character/rig/bodyShape';
import { changesOf } from '@/lib/character/rig/pose';
import { downloadFigure } from '@/lib/character/rig/exportRig';

const TABS = [
  { id: 'start', label: 'People', Icon: Users, Panel: StartPanel, of: 'character' },
  { id: 'typical', label: 'Species', Icon: Users, Panel: TypicalPanel, of: 'species' },
  { id: 'limits', label: 'Limits', Icon: Ruler, Panel: LimitsPanel, of: 'species' },
  { id: 'features', label: 'Features', Icon: Sparkles, Panel: FeaturesPanel },
  { id: 'face', label: 'Face', Icon: Smile, Panel: FacePanel },
  { id: 'body', label: 'Body', Icon: Dumbbell, Panel: BodyPanel },
  { id: 'parts', label: 'Parts', Icon: Blend, Panel: PartsPanel },
  { id: 'hair', label: 'Hair', Icon: Scissors, Panel: HairPanel },
  { id: 'outfit', label: 'Outfits', Icon: Shirt, Panel: OutfitPanel },
  { id: 'gear', label: 'Gear', Icon: Sword, Panel: GearPanel },
  { id: 'pose', label: 'Pose', Icon: PersonStanding, Panel: PosePanel },
  { id: 'models', label: 'Models', Icon: Boxes, Panel: MeshPanel },
];
const typing = (el) => el?.isContentEditable || el?.tagName === 'TEXTAREA' || (el?.tagName === 'INPUT' && !['checkbox', 'color', 'range', 'radio', 'button'].includes(el.type));

const anySize = (key) => [LIMITS[key].lo, LIMITS[key].hi];

// The creator for a character, or for the typical models of a species. A character belongs to a species: it is asked for when
// they have none, and they begin with its model.
export default function CharacterCreator({ entry: given, onClose, onSaved }) {
  const [entry, setEntry] = useState(given), kind = entry.category === 'species' ? 'species' : 'character', { ready, failed, cards, mine, reload, add } = useSpecies(entry, kind === 'character');
  if (kind === 'species') return <Studio entry={entry} kind={kind} species={NONE} onClose={onClose} onSaved={onSaved} />;
  if (!ready && !failed) return <div className="fixed inset-0 z-50 flex items-center justify-center gap-2 bg-background text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" /> Opening the creator…</div>;
  if (!mine.length && !(failed && entry.appearance)) return <SpeciesGate entry={entry} cards={cards} failed={failed} onRetry={reload} onClose={onClose} onChosen={(updated, card) => { add(card); setEntry(updated); onSaved(updated); }} />;
  return <Studio entry={entry} kind={kind} species={mine} onClose={onClose} onSaved={onSaved} />;
}
const NONE = [];

function Studio({ entry, kind, species, onClose, onSaved }) {
  const main = species[0], own = kind === 'species', typical = (now = null) => (own ? { ...lookOfKind(guessKind(entry.title)), species: now.species } : main ? asTypical(main.looks[0].look, null, `${main.id}:${main.looks[0].id}`) : parseAppearance(''));
  const { value: a, set: put, undo, redo, canUndo, canRedo } = useUndo(() => (own ? openSpecies(entry) : entry.appearance ? bare(parseAppearance(entry.appearance)) : typical()));
  const range = useMemo(() => (own ? anySize : rangesOf(species)), [own, species]);
  // sizes stay within those of the species, whatever changes them
  const set = useCallback((patch, tag) => (own ? put(patch, tag) : typeof patch === 'function' ? put((now) => { const next = patch(now); return within(now, now.from && !next.from ? { ...next, from: now.from } : next, range); }, tag) : put((now) => ({ ...now, ...within(now, patch, range) }), tag ?? Object.keys(patch).sort().join())), [own, put, range]);
  const from = species.flatMap((s) => s.looks.map((l) => ({ id: `${s.id}:${l.id}`, s, look: l.look }))), begun = from.find((x) => x.id === a.from) || from[0], other = !own && !!a.from && !!main && !species.some((s) => a.from.startsWith(`${s.id}:`));
  const usual = begun?.look.body, limited = species.map((s) => s.title).join(' or ');
  const tabs = TABS.filter((t) => !t.of || t.of === kind), [tab, setTab] = useState(own ? 'typical' : entry.appearance ? 'face' : 'start');
  const [saving, setSaving] = useState(false), [error, setError] = useState(''), [leaving, setLeaving] = useState(false);
  const [part, setPart] = useState(null); // the body part being edited or posed (a bone id)
  const [body, setBody] = useState(null); // what can be posed (see CharacterViewport's onRig)
  const [asked, setGrip] = useState(null), grip = asked && (tab === 'gear' || tab === 'pose') && holdsAny(a, asked.side) ? asked : null; // how something is held is being set: { side, mode }
  const figureRef = useRef(null), pulls = useRef(0), first = useRef(a);
  const [assets, reloadAssets] = useCharacterAssets();
  const whole = a.customs.find((c) => c.slot === 'body'), model = whole && assets.find((x) => x.id === whole.asset_id);
  const { Panel } = TABS.find((t) => t.id === tab);
  if (import.meta.env.DEV) Object.assign(window, { __pickJoint: setPart, __picked: part });
  const ashore = useMemo(() => onLand(a), [a]); // (with a tail and legs for the shore, one dresses them with their legs)
  const changed = a !== first.current && JSON.stringify(a) !== JSON.stringify(first.current);

  const save = async () => {
    setSaving(true); setError('');
    try { const updated = await base44.entities.LoreEntry.update(entry.id, { appearance: own ? packSpecies(a, await base44.entities.LoreEntry.get(entry.id).catch(() => entry)) : JSON.stringify(a) }); onSaved(updated); onClose(); }
    catch (err) { console.error('Could not save the appearance', err); setSaving(false); setError(err.plain ? err.message : 'That could not be saved just now. Your work is still here; try again in a moment.'); }
  };
  const leave = () => (changed ? setLeaving(true) : onClose());

  useEffect(() => {
    const key = (e) => { if (!(e.metaKey || e.ctrlKey) || e.altKey || typing(e.target)) return; const k = e.key.toLowerCase(); if (k !== 'z' && k !== 'y') return; e.preventDefault(); if (k === 'y' || e.shiftKey) redo(); else undo(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [undo, redo]);
  useEffect(() => { // closing the page with work that isn't saved
    if (!changed) return undefined; const stay = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', stay); return () => window.removeEventListener('beforeunload', stay);
  }, [changed]);

  // one pull on the figure is one step back
  const onPose = (pose, done) => { set(changesOf(a, pose), `pull${pulls.current}`); if (done) pulls.current += 1; };

  const onHold = (hold, done) => { set((now) => ({ ...now, ...withHold(now, grip.side, hold) }), `pull${pulls.current}`); if (done) pulls.current += 1; };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background md:flex-row">
      <div className="relative h-[45vh] shrink-0 bg-muted md:h-auto md:flex-1">
        <CharacterViewport appearance={tab === 'outfit' ? ashore : a} assets={assets} className="absolute inset-0" figureRef={figureRef} close={tab === 'face' || tab === 'hair'}
          selected={tab === 'body' && part ? editTargets(part, a.shape) : []}
          holding={grip ? { ...grip, onHold } : null} posing={tab === 'pose' && !grip && !body?.stiff ? { joint: part, onPose } : null} onRig={setBody}
          onPickPart={grip ? null : (id) => { setPart(id); if (id && tab !== 'pose') setTab(body?.rig?.kind === 'model' ? 'pose' : 'body'); }} />
        <div className="pointer-events-none absolute inset-x-4 top-4 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs uppercase tracking-wider text-white/80 drop-shadow">{own ? 'Species model' : 'Character Creator'}</p>
            <h2 className="truncate text-xl font-bold text-white drop-shadow" title={entry.title}>{entry.title}</h2>
          </div>
          <div className="pointer-events-auto flex shrink-0 gap-2">
            <Button variant="outline" size="icon" onClick={undo} disabled={!canUndo} className="h-8 w-8" title="Undo" aria-label="Undo"><Undo2 className="h-3.5 w-3.5" /></Button>
            <Button variant="outline" size="icon" onClick={redo} disabled={!canRedo} className="h-8 w-8" title="Redo" aria-label="Redo"><Redo2 className="h-3.5 w-3.5" /></Button>
            <Button variant="outline" size="sm" onClick={() => downloadFigure(figureRef.current, entry.title)} className="gap-1 px-2 sm:px-3" title="Download this character, in this pose, as a 3D file (.glb) for Blender or 3D printing" aria-label="Download as .glb"><Download className="h-3.5 w-3.5" /><span className="hidden sm:inline">.glb</span></Button>
            <Button variant="outline" size="sm" onClick={() => set((now) => typical(now))} className="gap-1 px-2 sm:px-3" title={`Start again with ${own ? 'a plain figure' : 'the species’ own model'} (Undo brings this one back)`} aria-label="Reset"><RotateCcw className="h-3.5 w-3.5" /><span className="hidden sm:inline">Reset</span></Button>
            <Button variant="outline" size="icon" onClick={leave} className="h-8 w-8 md:hidden" aria-label="Close"><X className="h-4 w-4" /></Button>
          </div>
        </div>
      </div>
      <aside className="flex min-h-0 flex-1 flex-col border-t border-border bg-card md:w-[380px] md:flex-none md:border-l md:border-t-0">
        <div className="grid grid-cols-6 gap-0.5 border-b border-border p-1.5 md:grid-cols-5" role="tablist" aria-label="What to change">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => { setTab(t.id); setGrip(null); }}
              className={`flex min-w-0 flex-col items-center gap-0.5 rounded-md px-0.5 py-1.5 text-[10px] font-medium md:text-xs ${tab === t.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>
              <t.Icon className="h-4 w-4" /><span className="max-w-full truncate">{t.label}</span>
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {model && <div className="mb-4 empty:hidden"><GearFinder key={model.id} asset={model} onChanged={reloadAssets} onWear={(gear, slot) => set((was) => ({ ...was, ...wearGear(was, gear, slot, assets) }))} onDropped={(id) => set((was) => ({ ...was, customs: was.customs.filter((c) => c.asset_id !== id) }))} /></div>}
          {other && <p className="mb-4 rounded-md border border-border bg-muted/40 p-2 text-xs text-foreground">Their species is now {limited}, but this look was begun from another. <button type="button" className="underline" onClick={() => set((now) => asTypical(main.looks[0].look, now, `${main.id}:${main.looks[0].id}`))}>Begin from {main.title}</button> <button type="button" className="underline" onClick={() => set((now) => ({ ...now, from: `${main.id}:${main.looks[0].id}` }))}>Keep this look</button></p>}
          <PictureDesk assets={assets}><Panel a={a} set={set} name={entry.title} assets={assets} reloadAssets={reloadAssets} part={part} setPart={setPart} body={body} grip={grip} setGrip={setGrip} species={species} range={range} usual={usual} limited={limited} /></PictureDesk>
        </div>
        <div className="space-y-2 border-t border-border p-3">
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          {leaving ? (
            <div className="flex flex-wrap items-center justify-end gap-2" role="alertdialog" aria-label="Changes not saved">
              <p className="mr-auto text-sm text-foreground">Leave without saving?</p>
              <Button variant="outline" onClick={() => setLeaving(false)}>Keep editing</Button><Button variant="destructive" onClick={onClose}>Leave</Button>
            </div>
          ) : (
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={leave}>Cancel</Button>
              <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : own ? 'Save species model' : 'Save appearance'}</Button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
