import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Fish, Loader2, Palette, PawPrint, Redo2, RotateCcw, Ruler, Search, Undo2, Upload, Waves, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import RangeField from '@/components/character/controls/RangeField';
import CreatureFitter from '@/components/models/CreatureFitter';
import { FieldLabel } from '@/components/character/controls/OptionChips';
import useCharacterAssets, { onHand } from '@/hooks/useCharacterAssets';
import useMapSettings from '@/hooks/useMapSettings';
import useModelPictures from '@/hooks/useModelPictures';
import useModelShelf from '@/hooks/useModelShelf';
import useUndo from '@/hooks/useUndo';
import { propagateCardUpdate } from '@/lib/linkedLore';
import { MODEL_ACCEPT, uploadCharacterModel } from '@/lib/character/characterModelFiles';
import { creatureOf as settingFor, shapeOf } from '@/lib/creature/living';
import { modelId, seaId } from '@/lib/models/shelf';
import { CREATURES, HOMES, creatureOf } from '@/lib/sea/creatures';
import { creaturePicture, lookOf, packLook } from '@/lib/sea/cards';
import { foodOf } from '@/lib/sea/fishing';
import { lengthWords } from '@/lib/sea/facts';
import { watersChanged } from '@/lib/sea/ours';
import SpeciesView from './SpeciesView';

const TABS = [['body', 'Body', Box], ['colours', 'Colors', Palette], ['size', 'Size and movement', Ruler], ['water', 'In the water', Waves]];
const WAYS = [['still', 'Stands still'], ['fish', 'Swims like a fish'], ['tuna', 'Swims fast, with its tail'], ['shark', 'Swims like a shark'], ['eel', 'Winds like an eel'], ['puff', 'Paddles like a pufferfish'], ['ray', 'Flaps like a ray'], ['whale', 'Swims like a whale, up and down'], ['serpent', 'Rises and sinks in coils']];
const EMPTY = { of: '', look: '', paint: {}, turn: null, alive: false, long: undefined, move: '', homes: [], few: undefined, most: undefined, swims: false, food: undefined, pic: '' }, sameHue = (a, b) => (a || '').toLowerCase() === (b || '').toLowerCase();
// two whites that nobody could tell apart share one swatch
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), alike = (hues) => { const out = []; for (const h of hues) { const twin = !/^m\d/.test(h.key) && out.find((o) => o.part === h.part && rgb(o.hex).every((v, i) => Math.abs(v - rgb(h.hex)[i]) < 16)); if (twin) twin.keys.push(h.key); else out.push({ ...h, keys: [h.key] }); } return out; };
const typing = (el) => el?.isContentEditable || el?.tagName === 'TEXTAREA' || (el?.tagName === 'INPUT' && !['checkbox', 'color', 'range', 'radio', 'button'].includes(el.type));
const BIG = 1.5; // (metres: how long a land creature is until somebody says)
export const shownLook = (L) => ({ look: L.look, paint: L.paint, turn: L.turn, move: L.move || (L.swims ? 'fish' : 'still'), alive: L.alive, metre: L.long || (L.alive ? BIG : 0) });

// How a species looks in 3D, for its lore card: a built-in body or a model of one's own, a swatch for each of its colours, its
// size and how it moves, and whether it is met in the planet's waters.
export default function SpeciesLookEditor({ entry, planet = '', onClose, onSaved }) {
  const { value: L, set, undo, redo, canUndo, canRedo } = useUndo(() => ({ ...EMPTY, ...lookOf(entry) })), first = useRef(L), snap = useRef(null), file = useRef(null);
  const [tab, setTab] = useState('body'), [from, setFrom] = useState(L.look.startsWith('asset:') ? 'mine' : 'sea'), [q, setQ] = useState(''), [made, setMade] = useState(null), [busy, setBusy] = useState(''), [error, setError] = useState(''), [leaving, setLeaving] = useState(false), [fitting, setFitting] = useState(false), wanted = useRef('');
  const [assets, reloadAssets, ready] = useCharacterAssets(), { shelf } = useModelShelf(), metric = useMapSettings().units === 'km', own = L.look.startsWith('asset:'), like = creatureOf(L.of) || creatureOf(L.look);
  const changed = packLook(entry, L) !== packLook(entry, first.current), word = q.trim().toLowerCase();
  const sea = useMemo(() => HOMES.map(([k, label]) => [label, CREATURES.filter((c) => c.homes[0] === k && !shelf.off.has(seaId(c.id)) && (!word || c.name.toLowerCase().includes(word)))]).filter(([, l]) => l.length), [word, shelf]);
  const mine = useMemo(() => onHand(assets).filter((a) => !word || (a.name || '').toLowerCase().includes(word)).map((a) => ({ id: modelId(a.id), label: a.name || 'Model', kind: 'model', asset: a, picture: a.picture || '' })), [assets, word]);
  const picture = useModelPictures(from === 'mine' && tab === 'body' ? mine : [], { assets }, () => {});
  const take = (look, a = null) => { if (look === L.look) return; setMade(null); set({ look, paint: {}, turn: null, move: '', alive: false, pic: '' }, `body${look}`); wanted.current = look;
    if (a) shapeOf(a, settingFor(a)).then(({ J }) => { if (wanted.current === look && (J.legs || J.wings || J.kind === 'snake')) set({ alive: true }, `body${look}`); }).catch((err) => console.warn('No joints were found in it', err)); }, asset = own ? assets.find((a) => a.id === L.look.slice(6)) : null; // (what has legs, wings or a snake's body comes to life by itself)
  const keepJoints = async (joints) => { await base44.entities.CharacterAsset.update(asset.id, { joints }); await reloadAssets(); };

  const upload = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; setBusy('Uploading…'); setError('');
    try { const a = await uploadCharacterModel(f, 'decor', 'Species'); await reloadAssets(); setQ(''); take(`asset:${a.id}`, a); } catch (err) { console.error(err); setError(err.message || 'That file could not be uploaded. Try again in a moment.'); } setBusy('');
  };
  const save = async () => {
    setBusy('Saving…'); setError('');
    try {
      const plain = !own && !Object.keys(L.paint).length, pic = L.look && !plain ? snap.current?.() || L.pic : '', kept = await base44.entities.LoreEntry.update(entry.id, { appearance: packLook(entry, L.look || L.of ? { ...L, pic } : null) });
      await propagateCardUpdate(kept).catch((err) => console.warn('The same card on other planets keeps its old look for now', err)); watersChanged(); onSaved(kept); onClose();
    } catch (err) { console.error('The look of a species could not be saved', err); setBusy(''); setError('That could not be saved just now. Your work is still here; try again in a moment.'); }
  };
  const leave = () => (changed ? setLeaving(true) : onClose());
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape' && !typing(e.target)) { e.stopPropagation(); leave(); return; } if (!(e.metaKey || e.ctrlKey) || e.altKey || typing(e.target)) return; const k = e.key.toLowerCase(); if (k !== 'z' && k !== 'y') return; e.preventDefault(); if (k === 'y' || e.shiftKey) redo(); else undo(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });
  useEffect(() => { if (!changed) return undefined; const stay = (e) => { e.preventDefault(); e.returnValue = ''; }; window.addEventListener('beforeunload', stay); return () => window.removeEventListener('beforeunload', stay); }, [changed]);

  const paint = (keys, hex) => { const next = { ...L.paint }; for (const k of keys) if (hex) next[k] = hex; else delete next[k]; set({ paint: next }, `paint${keys[0]}`); };
  const turn = (i) => { const t = [...(made?.turn || L.turn || [0, 0, 0])]; t[i] = (t[i] + 1) % 4; set({ turn: t }); };
  const food = foodOf({ id: L.of, food: L.food }), long = L.long || like?.long || (L.alive ? BIG : 0.4), few = L.few || like?.few || 1, most = Math.max(few, L.most || like?.most || 4), homes = L.homes.length ? L.homes : like?.homes || ['reef'], times = {}; const named = alike(made?.hues || []).map((h) => { times[h.part] = (times[h.part] || 0) + 1; return { ...h, n: times[h.part] }; });
  const tile = (key, label, url, on, click) => (
    <button key={key} type="button" title={label} aria-pressed={on} onClick={click} className={`flex min-w-0 flex-col overflow-hidden rounded-lg border text-left ${on ? 'border-primary ring-2 ring-primary' : 'border-border hover:bg-muted'}`}>
      <span className="flex aspect-square w-full items-center justify-center bg-muted p-1">{url ? <img src={url} alt="" loading="lazy" className="h-full w-full object-contain" /> : <Box className={`h-6 w-6 opacity-25 ${url === undefined ? 'animate-pulse' : ''}`} />}</span>
      <span className="w-full truncate px-1 py-0.5 text-[10px] text-foreground">{label}</span>
    </button>);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background md:flex-row" role="dialog" aria-modal="true" aria-label={`How ${entry.title} looks`}>
      <div className="relative h-[42vh] shrink-0 bg-gradient-to-b from-sky-700 to-slate-900 md:h-auto md:flex-1">
        {L.look ? <SpeciesView look={shownLook(L)} assets={ready ? assets : null} onMade={setMade} snap={snap} label={entry.title} className="absolute inset-0" /> : <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm text-white/80">Choose a body on the right, or upload a 3D model of your own.</p>}
        <div className="pointer-events-none absolute inset-x-4 top-4 flex items-start gap-3">
          <div className="min-w-0 flex-1"><p className="truncate text-xs uppercase tracking-wider text-white/80 drop-shadow">3D look</p><h2 className="truncate text-xl font-bold text-white drop-shadow" title={entry.title}>{entry.title}</h2></div>
          <div className="pointer-events-auto flex shrink-0 gap-2">
            <Button variant="outline" size="icon" onClick={undo} disabled={!canUndo} className="h-8 w-8" title="Undo" aria-label="Undo"><Undo2 className="h-3.5 w-3.5" /></Button>
            <Button variant="outline" size="icon" onClick={redo} disabled={!canRedo} className="h-8 w-8" title="Redo" aria-label="Redo"><Redo2 className="h-3.5 w-3.5" /></Button>
            <Button variant="outline" size="icon" onClick={leave} className="h-8 w-8 md:hidden" aria-label="Close"><X className="h-4 w-4" /></Button>
          </div>
        </div>
        {made && L.look && <p className="pointer-events-none absolute bottom-3 left-4 text-xs text-white/80 drop-shadow">{lengthWords(long, metric)}</p>}
      </div>
      <aside className="flex min-h-0 flex-1 flex-col border-t border-border bg-card md:w-[380px] md:flex-none md:border-l md:border-t-0">
        <div className="grid grid-cols-4 gap-0.5 border-b border-border p-1.5" role="tablist" aria-label="What to change">
          {TABS.map(([id, label, Icon]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex min-w-0 flex-col items-center gap-0.5 rounded-md px-0.5 py-1.5 text-[11px] font-medium leading-tight ${tab === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}><Icon className="h-4 w-4 shrink-0" /><span>{label}</span></button>)}
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {tab === 'body' && <>
            <div className="flex gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Where the body comes from">{[['sea', 'Sea creatures', Fish], ['mine', 'My 3D models', Upload]].map(([k, label, Icon]) => <button key={k} type="button" aria-pressed={from === k} onClick={() => setFrom(k)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium ${from === k ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}><Icon className="h-3.5 w-3.5" />{label}</button>)}</div>
            {from === 'mine' && <div className="space-y-1.5">
              <Button variant="outline" className="w-full gap-2" disabled={!!busy} onClick={() => file.current?.click()}>{busy === 'Uploading…' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{busy === 'Uploading…' ? busy : 'Upload a 3D model'}</Button>
              <input ref={file} type="file" accept={MODEL_ACCEPT} className="hidden" aria-label="Upload a 3D model" onChange={upload} />
              <p className="text-xs text-muted-foreground">.glb works best; .gltf, .vrm, .obj, .fbx and .stl work too. It is kept in your 3D Models library, so any species can use it.</p></div>}
            <div className="relative"><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-40" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={from === 'sea' ? 'Search sea creatures…' : 'Search your models…'} aria-label="Search" className="h-8 pl-8 text-sm" /></div>
            {from === 'sea' ? <>{sea.map(([label, l]) => <div key={label} className="space-y-1.5"><FieldLabel>{label}</FieldLabel><div className="grid grid-cols-4 gap-1.5">{l.map((c) => tile(c.id, c.name, creaturePicture(c.id), L.look === c.id, () => take(c.id)))}</div></div>)}{!sea.length && <p className="text-sm text-muted-foreground">Nothing like “{q}”.</p>}</>
              : <div className="grid grid-cols-4 gap-1.5">{mine.map((x) => tile(x.id, x.label, picture(x), L.look === `asset:${x.asset.id}`, () => take(`asset:${x.asset.id}`, x.asset)))}{ready && !mine.length && <p className="col-span-4 text-sm text-muted-foreground">{word ? `Nothing like “${q}”.` : 'No 3D models of your own yet.'}</p>}</div>}
            {L.look && (L.of ? L.look !== L.of && <button type="button" className="text-xs underline text-muted-foreground hover:text-foreground" onClick={() => { setFrom('sea'); take(L.of); }}>Back to its own body</button> : <button type="button" className="text-xs underline text-muted-foreground hover:text-foreground" onClick={() => { setMade(null); wanted.current = ''; set({ look: '', paint: {}, turn: null, move: '', alive: false, swims: false, pic: '' }); }}>Take the 3D look away</button>)}
          </>}
          {tab === 'colours' && (!L.look ? <p className="text-sm text-muted-foreground">Choose a body first.</p> : <>
            <div role="group" aria-label="Colours" className="space-y-2">{named.map((h) => { const now = L.paint[h.keys[0]], on = now && !sameHue(now, h.hex), label = times[h.part] > 1 ? `${h.part} ${h.n}` : h.part; return (
              <label key={h.keys[0]} className="flex items-center justify-between gap-2 text-sm text-foreground"><span className="min-w-0 truncate">{label}</span><span className="flex shrink-0 items-center gap-2">{on && <button type="button" className="text-xs underline text-muted-foreground hover:text-foreground" onClick={() => paint(h.keys, '')}>Usual color</button>}<input type="color" aria-label={label} value={now || h.hex} onChange={(e) => paint(h.keys, e.target.value)} className="h-7 w-12 cursor-pointer rounded border border-border bg-transparent" /></span></label>); })}</div>
            {!made && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Reading its colours…</p>}
            {made?.hues.some((h) => h.tint) && <p className="text-xs text-muted-foreground">Where the model has a picture for a skin, the color tints it; white leaves it as it is.</p>}
            {Object.keys(L.paint).length > 0 && <Button variant="outline" size="sm" className="gap-1.5" onClick={() => set({ paint: {} })}><RotateCcw className="h-3.5 w-3.5" />All usual colours</Button>}
          </>)}
          {tab === 'size' && (!L.look ? <p className="text-sm text-muted-foreground">Choose a body first.</p> : <>
            <RangeField label={own && !L.swims ? 'Size, along its longest side' : 'Length'} value={Math.log10(long)} min={Math.log10(0.03)} max={Math.log10(40)} step={0.01} onChange={(v) => set({ long: Number((10 ** v).toPrecision(3)) })} format={() => lengthWords(long, metric)} />
            {L.long && like && <button type="button" className="text-xs underline text-muted-foreground hover:text-foreground" onClick={() => set({ long: undefined })}>Usual size ({lengthWords(like.long, metric)})</button>}
            {own ? <>
              {(!L.alive || L.swims) && <div className="space-y-1.5"><FieldLabel>{L.alive ? 'Which way it faces in the water' : 'Which way it faces'}</FieldLabel><div className="flex gap-2">{[['Turn', 1], ['Tip', 0], ['Roll', 2]].map(([label, i]) => <Button key={label} variant="outline" size="sm" onClick={() => turn(i)}>{label}</Button>)}</div><p className="text-xs text-muted-foreground">The specks drift past it as it swims. If its head doesn’t meet them first, or it lies on its back, turn it here.</p></div>}
              <div className="space-y-1.5"><FieldLabel>How it moves</FieldLabel><select aria-label="How it moves" value={L.alive ? 'alive' : shownLook(L).move} onChange={(e) => (e.target.value === 'alive' ? set({ alive: true }) : set({ move: e.target.value, alive: false }))} className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm text-foreground"><option value="alive">Comes to life: walks, runs, flies or winds</option>{WAYS.filter(([k]) => k !== 'still' || !L.swims).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
                {L.alive && <><Button variant="outline" size="sm" className="w-full gap-1.5" disabled={!asset} onClick={() => setFitting(true)}><PawPrint className="h-3.5 w-3.5" />Its joints and movement…</Button><p className="text-xs text-muted-foreground">The app found its legs, wings, head and tail by its shape. Open this if it walks backward, bends in the wrong place, or should move in another way.</p></>}</div>
              {L.alive && L.swims && <div className="space-y-1.5"><FieldLabel>In the water</FieldLabel><select aria-label="How it moves in the water" value={shownLook(L).move} onChange={(e) => set({ move: e.target.value })} className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm text-foreground">{WAYS.filter(([k]) => k !== 'still').map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></div>}
              {made?.heavy > 40000 && (!L.alive || L.swims) && <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">This model is very detailed ({made.heavy.toLocaleString()} triangles). It looks its best here; in the sea it is met in smaller numbers so that the water stays smooth.</p>}
            </> : <p className="text-xs text-muted-foreground">It moves the way this body was made to.</p>}
          </>)}
          {tab === 'water' && (!L.look ? <p className="text-sm text-muted-foreground">Choose a body first.</p> : <>
            <label className="flex items-center justify-between gap-3 text-sm text-foreground"><span>Swims in {planet ? `${planet}’s` : 'the planet’s'} waters<span className="block text-xs text-muted-foreground">Met when you dive on the 3D map, and seen from the windows of a control room under the sea.</span></span><Switch checked={L.swims} onCheckedChange={(on) => set({ swims: on, ...(on && L.move === 'still' ? { move: 'fish' } : {}) })} aria-label="Swims in the planet’s waters" /></label>
            {L.swims && <>
              <div className="space-y-1.5"><FieldLabel>Where it lives</FieldLabel><div className="flex flex-wrap gap-1.5">{HOMES.map(([k, label]) => { const on = homes.includes(k); return <button key={k} type="button" aria-pressed={on} onClick={() => { const next = on ? homes.filter((h) => h !== k) : [...homes, k]; if (next.length) set({ homes: next }); }} className={`rounded-full border px-2.5 py-1 text-xs ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground hover:bg-muted'}`}>{label}</button>; })}</div></div>
              <div className="space-y-1.5"><FieldLabel>Good to eat</FieldLabel><div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Good to eat">{[[1, 'Yes'], [2, 'Only with care'], [0, 'No']].map(([k, label]) => { const on = food === k; return <button key={k} type="button" role="radio" aria-checked={on} onClick={() => set({ food: k })} className={`rounded-full border px-2.5 py-1 text-xs ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground hover:bg-muted'}`}>{label}</button>; })}</div><p className="text-xs text-muted-foreground">You and the people of the towns catch it. They only eat what is good to eat.</p></div>
              <RangeField label="Together, at least" value={few} min={1} max={60} step={1} onChange={(v) => set({ few: v, most: Math.max(v, most) })} />
              <RangeField label="Together, at most" value={most} min={1} max={130} step={1} onChange={(v) => set({ most: v, few: Math.min(v, few) })} />
            </>}
          </>)}
        </div>
        <div className="space-y-2 border-t border-border p-3">
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          {leaving ? <div className="flex flex-wrap items-center justify-end gap-2" role="alertdialog" aria-label="Changes not saved"><p className="mr-auto text-sm text-foreground">Leave without saving?</p><Button variant="outline" onClick={() => setLeaving(false)}>Keep editing</Button><Button variant="destructive" onClick={onClose}>Leave</Button></div>
            : <div className="flex justify-end gap-2"><Button variant="outline" onClick={leave}>Cancel</Button><Button onClick={save} disabled={!!busy || (L.look && !made)}>{busy === 'Saving…' ? busy : 'Save look'}</Button></div>}
        </div>
      </aside>
      {fitting && asset && <CreatureFitter asset={asset} onSave={keepJoints} onClose={() => setFitting(false)} />}
    </div>
  );
}
