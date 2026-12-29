import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArchiveRestore, Box, Castle, Download, Layers, Loader2, PencilLine, Plus, Scissors, Search, Trash2, Upload, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import CharacterCreator from '@/components/character/CharacterCreator';
import LoadingTale from '@/components/LoadingTale';
import { ICONS } from '@/components/map/Catalogue';
import SelectBox from '@/components/SelectBox';
import SelectionBar from '@/components/SelectionBar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';
import useCharacterAssets from '@/hooks/useCharacterAssets';
import useLongList from '@/hooks/useLongList';
import useModelPictures from '@/hooks/useModelPictures';
import useModelShelf from '@/hooks/useModelShelf';
import useMultiSelect, { isSelectClick } from '@/hooks/useMultiSelect';
import { useOwnVersion } from '@/hooks/useOwnHouses';
import { findIn } from '@/lib/catalogue';
import { WEAR_KINDS, kindOf, pieceNamed } from '@/lib/character/wearKinds';
import { MODEL_ACCEPT, MODEL_MOST as BIGGEST, uploadCharacterModel } from '@/lib/character/characterModelFiles';
import { fresh, gearFrom } from '@/lib/character/gear';
import { hasLook, personTitle } from '@/lib/character/species';
import { confirmDialog, promptDialog } from '@/lib/dialogs';
import { ownHouses, retiredHouses } from '@/lib/landscape/ownHouses';
import { APP_SECTIONS, CHARACTER_SECTIONS } from '@/lib/models/list';
import { removeHouses, removeLooks, removeModels, wearersOf } from '@/lib/models/remove';
import { houseId, modelId, personId, shelve } from '@/lib/models/shelf';
import { readOwnHouses, renameHouse, retireHouse } from '@/lib/savedHouses';
import FacadeDialog from '@/components/map/FacadeDialog';
import { saveOwnBuilding } from '@/lib/saveHouseDialog';
import CategorySelect from './CategorySelect';
import ModelDetails from './ModelDetails';

const FashionStudio = lazy(() => import('@/components/fashion/FashionStudio'));

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const mark = 'flex h-6 w-6 items-center justify-center rounded-md border transition-opacity', markOn = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--card) / 0.9)', color: 'hsl(var(--card-foreground))' };
const ROOM = 18000; // letters: how big a small picture may be on its record
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const oops = (title, err) => { console.error(err); toast({ title, description: 'Please check your connection and try again.', variant: 'destructive' }); };
const uses = (entry, id) => !!entry.appearance && entry.appearance.includes(id);
// which area an upload is in. Older ones don't say: those a character wears are for characters
const areaOf = (a, entries) => (a.area ? (a.area === 'character' ? 'characters' : 'decor') : entries.some((e) => uses(e, a.id)) ? 'characters' : 'decor');

// Every 3D model there is, for characters or for rooms and maps ("decor"): what you uploaded or made, and what comes with the app.
//   area: 'characters' | 'decor' · entries: all lore cards · onEntry(card): one was changed
export default function ModelsLibrary({ area, entries, onEntry }) {
  const [assets, reload, ready, setAssets] = useCharacterAssets(), keeper = useModelShelf(), { shelf } = keeper, houses = useOwnVersion();
  const [at, setAt] = useState(''), [search, setSearch] = useState(''), [openId, setOpenId] = useState(null), [creating, setCreating] = useState(null), [facing, setFacing] = useState(null), [designing, setDesigning] = useState(null), [busy, setBusy] = useState(''), [uploading, setUploading] = useState('');
  const sel = useMultiSelect(), file = useRef(null), characters = area === 'characters';
  useEffect(() => { if (!characters) readOwnHouses(); }, [characters]);

  // what there is
  const mine = useMemo(() => assets.filter((a) => areaOf(a, entries) === area).map((a) => ({ id: modelId(a.id), label: a.name || 'Model', words: a.design ? `your clothes designed fashion studio wardrobe ${a.category || ''}` : `your model upload ${a.format} ${a.category || ''}`, kind: 'model', asset: a, area, picture: a.picture || '', away: !!a.archived })), [assets, entries, area]);
  const people = useMemo(() => (characters ? entries.filter((e) => hasLook(e) && !e.source_record_id && !e.is_multiversal_copy).map((e) => ({ id: personId(e.id), label: personTitle(e), words: e.category === 'species' ? 'your species typical person' : 'your character person', kind: 'person', appearance: e.appearance, world: e.world_id, entry: e })) : []), [entries, characters]);
  const built = useMemo(() => { const one = (h) => ({ id: houseId(h.key), label: h.label, words: 'your building house', kind: 'house', house: h.key, version: h.map.id, mine: true, away: h.retired }); return characters ? [] : [...ownHouses(), ...retiredHouses()].map(one); }, [characters, houses]); // eslint-disable-line react-hooks/exhaustive-deps
  const app = characters ? CHARACTER_SECTIONS : APP_SECTIONS;
  const usual = useMemo(() => new Map(app.flatMap((s) => s.parts.flatMap(([, l]) => l.map((x) => [x.id, s.group || s.label]))).reverse()), [app]); // (the first section it is in)
  const all = useMemo(() => new Map([...mine, ...people, ...built, ...app.flatMap((s) => s.parts.flatMap(([, l]) => l))].map((x) => [x.id, x])), [mine, people, built, app]);
  const isAway = (x) => (x.kind === 'model' || x.mine ? !!x.away : shelf.off.has(x.id));
  const catOf = (x) => (x.kind === 'model' ? x.asset.category || '' : shelf.at.get(x.id) || '');

  // where it is
  const kinds = useMemo(() => app.map((s) => s.label), [app]);
  const names = useMemo(() => [...new Set([...shelf.own[area], ...mine.map((x) => x.asset.category).filter(Boolean), ...[...shelf.at].filter(([id]) => all.has(id)).map(([, c]) => c)])].filter((c) => !kinds.includes(c)).sort((a, b) => a.localeCompare(b)), [shelf, mine, all, area, kinds]);
  const sections = useMemo(() => {
    const yours = [{ key: 'mine', label: 'Your uploads and designs', icon: 'Box', team: 'Yours', all: true, parts: [['', mine.filter((x) => !x.away)]] },
      ...(characters ? [{ key: 'people', label: 'Your characters', icon: 'PersonStanding', team: 'Yours', all: true, parts: [['', people]] }] : [{ key: 'built', label: 'Your buildings', icon: 'Castle', team: 'Yours', all: true, parts: [['', built.filter((x) => !x.away)]] }])];
    return shelve([...yours, ...app], shelf, { empty: names, more: new Map(mine.filter((x) => x.asset.category).map((x) => [x.id, x.asset.category])) });
  }, [mine, people, built, app, shelf, names, characters]);
  const gone = useMemo(() => [...all.values()].filter(isAway), [all, shelf]); // eslint-disable-line react-hooks/exhaustive-deps
  const everything = useMemo(() => [...new Map(sections.flatMap((s) => s.parts.flatMap(([, l]) => l.map((x) => [x.id, x])))).values()], [sections]);
  const here = sections.find((s) => s.key === at), away = at === 'away';
  const looked = search.trim(), list = useMemo(() => {
    const from = away ? gone : everything; if (looked) return findIn(from, looked).map((x) => ({ x, head: '' }));
    return here ? here.parts.flatMap(([head, l]) => l.map((x) => ({ x, head }))) : from.map((x) => ({ x, head: '' }));
  }, [away, gone, everything, here, looked]);
  const long = useLongList(ready ? list : null, `models:${area}:${at}:${looked}`), ids = list.map((q) => q.x.id);
  const shown = useMemo(() => (ready ? long.shown.map((q) => q.x) : []), [long.shown, ready]);

  // changes
  const put = async (id, patch) => { setAssets((l) => l.map((a) => (a.id === id ? { ...a, ...patch } : a))); await base44.entities.CharacterAsset.update(id, patch); };
  const picture = useModelPictures(shown, { assets }, (x, url, { bones }) => { // a small picture is kept with an upload
    if (x.kind !== 'model') return; const a = x.asset, patch = { ...(url.length <= ROOM ? { picture: url } : {}), ...(a.area ? {} : { area: bones || area === 'characters' ? 'character' : 'decor' }) };
    if (Object.keys(patch).length) put(a.id, patch).catch((err) => console.warn('The small picture was not kept', err));
  });
  const change = async (list, how, title) => { try { await how(list); } catch (err) { oops(title, err); reload().catch(() => {}); } };
  const split = (list) => [list.filter((x) => x.kind === 'model'), list.filter((x) => x.mine), list.filter((x) => x.kind !== 'model' && !x.mine)];
  const archive = (list, on) => change(list, async () => {
    const [ups, own, rest] = split(list); if (rest.length) keeper.archive(rest.map((x) => x.id), on);
    for (const x of ups) await put(x.asset.id, { archived: on }); for (const x of own) await retireHouse(x.house, on);
    toast({ title: list.length === 1 ? `“${list[0].label}” is ${on ? 'archived' : 'back'}` : `${list.length} models are ${on ? 'archived' : 'back'}`, description: on ? 'You find what you archive at the bottom of the list on the left.' : undefined });
  }, on ? 'That could not be archived' : 'That could not be brought back');
  const place = (list, category) => change(list, async () => { const [ups, own, rest] = split(list), kept = [...own, ...rest]; if (kept.length) keeper.place(kept.map((x) => x.id), category); for (const x of ups) await put(x.asset.id, { category }); }, 'The category was not saved');
  const move = (list) => change(list, async () => {
    for (const x of list) await put(x.asset.id, { area: characters ? 'decor' : 'character', category: '' });
    toast({ title: `${list.length === 1 ? `“${list[0].label}” is` : `${list.length} models are`} under ${characters ? 'Decor' : 'Characters'} now` });
  }, 'That could not be moved');
  const wearers = (list) => wearersOf(entries, list.map((x) => x.asset));
  const remove = async (list) => {
    const gone = await removeModels(list.map((x) => ({ ...x.asset, area: characters ? 'character' : 'decor' })), entries); if (!gone) return false;
    setAssets((l) => l.filter((a) => !gone.has(a.id))); sel.drop(list.filter((x) => gone.has(x.asset.id)).map((x) => x.id)); return gone.size === list.length;
  };
  // your own things can be deleted: an upload, the look of a character (their card stays), a saved building
  const mayGo = (x) => x.kind === 'model' || x.kind === 'person' || (x.kind === 'house' && !!x.mine);
  const removeAny = async (list) => {
    const of = (kind) => list.filter((x) => x.kind === kind), [ups, looks, own] = [of('model'), of('person'), of('house')], gone = new Set();
    if (ups.length && await remove(ups)) ups.forEach((x) => gone.add(x.id));
    if (looks.length) { const l = await removeLooks(looks.map((x) => x.entry), onEntry); looks.filter((x) => l?.has(x.entry.id)).forEach((x) => gone.add(x.id)); }
    if (own.length) { const l = await removeHouses(own.map((x) => ({ id: x.id, key: x.house, label: x.label }))); own.filter((x) => l?.has(x.id)).forEach((x) => gone.add(x.id)); }
    if (gone.size) sel.drop([...gone]); return gone.size === list.length;
  };
  const download = async (list) => {
    if (busy) return; setBusy(list.length > 1 ? `Getting 1 of ${list.length}…` : 'Getting it…');
    try {
      const { MOST, downloadModels } = await import('@/lib/models/export'); if (list.length > MOST) { toast({ title: `Up to ${MOST} models can be downloaded at once`, description: `You have selected ${list.length.toLocaleString()}. Please choose fewer.` }); return; }
      const { n, failed, zips } = await downloadModels(list, { assets, onStep: (i) => { if (list.length > 1) setBusy(`Getting ${i + 1} of ${list.length}…`); } });
      if (failed.length) toast({ title: n ? `${many(n, 'model')} downloaded, ${failed.length} left out` : list.length === 1 ? 'It could not be downloaded' : 'Nothing could be downloaded', description: `${failed.slice(0, 5).map((f) => `“${f}”`).join(', ')}${failed.length > 5 ? ` and ${failed.length - 5} more` : ''} could not be read. Please check your connection and try again.`, variant: 'destructive' });
      else toast({ title: n === 1 ? `“${list[0].label}” is downloaded` : `${many(n, 'model')} downloaded`, description: n > 1 ? zips > 1 ? `They are in ${zips} .zip files.` : 'They are together in one .zip file.' : undefined });
    } catch (err) { oops('That could not be downloaded', err); } finally { setBusy(''); }
  };
  const upload = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = ''; if (!files.length) return;
    const category = here && !['mine', 'people', 'built'].includes(here.key) ? here.label : '', bad = [], gear = [], sorted = new Set(); let n = 0;
    for (const [i, f] of files.entries()) {
      setUploading(files.length > 1 ? `Uploading ${i + 1} of ${files.length}…` : 'Uploading…');
      if (f.size > BIGGEST * 1048576) { bad.push(`${f.name} is ${Math.round(f.size / 1048576)} MB; models can be up to ${BIGGEST} MB.`); continue; }
      try { const worn = characters && !category ? WEAR_KINDS[pieceNamed(f.name)]?.category || '' : '', a = await uploadCharacterModel(f, characters ? 'character' : 'decor', category || worn); if (worn) sorted.add(worn); setAssets((l) => [a, ...l]); n++;
        if (characters && a.category !== 'Gear' && !kindOf(a)) { fresh.add(a.id); try { const got = await gearFrom(a); if (got.gear.length) { gear.push(...got.gear); setAssets((l) => [...got.gear, ...l.map((x) => (x.id === a.id ? got.asset : x))]); } } catch (err) { console.warn('Its gear could not be saved', err); } fresh.delete(a.id); } } catch (err) { console.error(err); bad.push(err?.plain || err?.message?.startsWith('Use a') ? `${f.name}: ${err.message}` : `${f.name} could not be uploaded.`); }
    }
    setUploading(''); if (n) { setSearch(''); if (!category) setAt('mine'); toast({ title: `${many(n, 'model')} added`, description: [category && `Under “${category}”.`, sorted.size && `Sorted by name under ${[...sorted].map((s) => `“${s}”`).join(', ')}.`, gear.length && `Saved as gear, from pieces beside the body: ${gear.map((g) => `“${g.name}”`).join(', ')}.`].filter(Boolean).join(' ') || undefined }); } if (bad.length) toast({ title: n ? 'Some were left out' : 'Nothing was added', description: bad.slice(0, 4).join(' '), variant: 'destructive' });
  };
  // your own categories
  const ask = async (title, defaultValue = '') => String(await promptDialog({ title, defaultValue, placeholder: 'e.g. Throne room, Elven guard', confirmLabel: defaultValue ? 'Rename' : 'Create' }) || '').trim().slice(0, 40);
  const addCategory = async () => { const name = await ask('New category'); if (!name) return; if (!kinds.includes(name)) keeper.addCategory(area, name); setSearch(''); setAt(kinds.includes(name) ? app.find((s) => s.label === name).key : `own:${name}`); };
  const inIt = (name) => mine.filter((x) => x.asset.category === name);
  const renameCategory = async (name) => { const to = await ask('Rename this category', name); if (!to || to === name) return; await change(null, async () => { keeper.renameCategory(area, name, to); setAt(kinds.includes(to) ? app.find((s) => s.label === to).key : `own:${to}`); for (const x of inIt(name)) await put(x.asset.id, { category: to }); }, 'Not everything in it was renamed'); };
  const dropCategory = async (name) => { if (!(await confirmDialog({ title: `Remove the category “${name}”?`, message: 'What is in it goes back to its usual place. No model is deleted.', confirmLabel: 'Remove' }))) return; setAt(''); await change(null, async () => { keeper.dropCategory(area, name); for (const x of inIt(name)) await put(x.asset.id, { category: '' }); }, 'The category was not removed'); };

  const chosen = [...sel.selected].map((id) => all.get(id)).filter(Boolean), ups = chosen.filter((x) => x.kind === 'model'), open = openId && all.get(openId);
  const groups = [['Your categories', names], ['Kinds', kinds]];
  const act = open && {
    rename: (name) => change(null, () => (open.mine ? renameHouse(open.house, name) : put(open.asset.id, { name })), 'The name was not saved'), place: (c) => place([open], c), addCategory: (n) => keeper.addCategory(area, n), archive: (on) => archive([open], on),
    remove: async () => { if (await removeAny([open])) setOpenId(null); }, move: async () => { setOpenId(null); await move([open]); }, customize: () => { setOpenId(null); setCreating(open.entry); },
    studio: () => { setDesigning({ asset: open.asset }); setOpenId(null); },
    building: () => { setFacing({ asset: open.asset }); setOpenId(null); },
    reload, joints: (joints) => put(open.asset.id, { joints }), grows: (grows) => put(open.asset.id, { grows }),
    download: () => download([open]),
  };

  const link = (key, label, Icon, n) => { const on = !looked && at === key; return (
    <button key={key || 'all'} type="button" onClick={() => { setSearch(''); setAt(key); sel.clear(); }} aria-current={on ? 'true' : undefined} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm leading-tight hover:bg-[hsl(var(--muted))]" style={on ? { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))', fontWeight: 600 } : { color: 'hsl(var(--foreground))' }}>
      <Icon className="h-4 w-4 shrink-0 opacity-70" /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{label}</span><span className="text-xs tabular-nums" style={muted}>{n}</span></button>); };
  const count = (s) => new Set(s.parts.flatMap(([, l]) => l.map((x) => x.id))).size, teams = [...new Set(sections.map((s) => s.team))].sort((a, b) => (b === 'Yours') - (a === 'Yours') || (b === 'Your categories') - (a === 'Your categories'));

  const card = (x) => { const url = picture(x), I = ICONS[x.kind === 'person' ? 'PersonStanding' : 'Box'], on = sel.has(x.id), where = catOf(x) || usual.get(x.id); return (
    <div key={x.id} className="group relative">
      <SelectBox checked={on} show={sel.count > 0} onToggle={(e) => sel.toggle(x.id, e, ids)} />
      <button type="button" onClick={(e) => (sel.count > 0 || isSelectClick(e) ? sel.toggle(x.id, e, ids) : setOpenId(x.id))} title={x.label} className="flex h-full w-full flex-col overflow-hidden rounded-xl border text-left" style={{ borderColor: on ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--card))', boxShadow: on ? '0 0 0 2px hsl(var(--primary))' : undefined }}>
        <span className="flex aspect-square w-full items-center justify-center p-1.5" style={{ background: 'hsl(var(--muted))' }}>{url ? <img src={url} alt="" className="h-full w-full object-contain transition-transform group-hover:scale-105" /> : <I className={`h-8 w-8 opacity-25 ${url === undefined ? 'animate-pulse' : ''}`} style={{ color: 'hsl(var(--foreground))' }} />}</span>
        <span className="block w-full p-2"><span className="block truncate text-xs font-medium" style={{ color: 'hsl(var(--card-foreground))' }}>{x.label}</span><span className="block truncate text-[10px]" style={muted}>{where || (x.kind === 'model' ? (x.asset.design ? 'Your design' : 'Your upload') : x.kind === 'person' ? 'Your character' : 'Your building')}</span></span>
      </button>
      {sel.count === 0 && <span className="absolute right-1.5 top-1.5 z-10 flex gap-1">
        <button type="button" onClick={() => setOpenId(x.id)} aria-label={`Edit ${x.label}`} title="Edit" className={`${mark} ${x.kind === 'model' ? '' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100'}`} style={markOn}><PencilLine className="h-3.5 w-3.5" /></button>
        <button type="button" disabled={!!busy} onClick={() => download([x])} aria-label={`Download ${x.label}`} title="Download" className={`${mark} disabled:opacity-50 ${x.kind === 'model' ? '' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100'}`} style={markOn}><Download className="h-3.5 w-3.5" /></button>
        {mayGo(x) && <button type="button" onClick={() => removeAny([x])} aria-label={`Delete ${x.label}`} title={x.kind === 'person' ? 'Delete this 3D look' : 'Delete'} className={`${mark} hover:text-red-500 ${x.kind === 'model' ? '' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100'}`} style={markOn}><Trash2 className="h-3.5 w-3.5" /></button>}</span>}
    </div>); };
  const parts = []; for (const { x, head } of long.shown) { if (!parts.length || parts[parts.length - 1][0] !== head) parts.push([head, []]); parts[parts.length - 1][1].push(x); }
  const nothing = looked ? `Nothing like “${looked}”. Try another word.` : away ? 'Nothing is archived. What you archive is kept here, and can be brought back.' : here?.own ? 'Nothing in this category yet. Open a model, or select several, and choose it as their category.' : here?.key === 'mine' ? `No uploads yet. Add your own models with “Upload models”. A single .glb file works best.` : here?.key === 'people' ? 'No characters in 3D yet. Open a character’s lore card and choose “Create appearance”.' : here?.key === 'built' ? 'No buildings of your own yet. Upload one with “A building of your own”, or open a floorplan and choose “Save as ready-made”.' : 'Everything here is archived or has another category.';

  if (!ready) return <div className="flex justify-center py-24"><LoadingTale /></div>;
  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={away ? 'Search what is archived…' : characters ? 'Search characters, clothes and gear…' : 'Search furniture, plants, buildings and doors…'} aria-label="Search 3D models" className="pl-9 pr-9" />{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear the search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 opacity-60 hover:opacity-100"><X className="h-4 w-4" /></button>}</div>
        {!characters && here?.key === 'built' && <Button variant="outline" onClick={() => setFacing({})} className="gap-2"><Castle className="h-4 w-4" /> A building of your own</Button>}
        {characters && <Button variant="outline" onClick={() => setDesigning({})} className="gap-2"><Scissors className="h-4 w-4" /> Design clothes</Button>}
        <Button onClick={() => file.current?.click()} disabled={!!uploading} className="gap-2" title=".glb, .gltf, .vrm, .obj, .fbx or .stl files">{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {uploading || 'Upload models'}</Button>
        <input ref={file} type="file" accept={MODEL_ACCEPT} multiple className="hidden" aria-label="Upload 3D models" onChange={upload} />
      </div>
      <div className="flex flex-col gap-5 md:flex-row md:items-start">
        <nav aria-label="Categories" className="max-h-56 shrink-0 overflow-y-auto rounded-xl border p-2 md:sticky md:top-4 md:max-h-[calc(100vh-2rem)] md:w-60" style={{ ...line, background: 'hsl(var(--card))' }}>
          {link('', 'Everything', Layers, everything.length)}
          {teams.map((t) => <div key={t} className="mt-3"><p className="px-2 pb-1 text-[11px] font-semibold" style={muted}>{t}</p>{sections.filter((s) => s.team === t).map((s) => link(s.key, s.group || s.label, ICONS[s.icon] || Box, count(s)))}</div>)}
          <div className="mt-3 border-t pt-2" style={line}>
            <button type="button" onClick={addCategory} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--foreground))' }}><Plus className="h-4 w-4 opacity-70" /> New category</button>
            {link('away', 'Archived', Archive, gone.length)}
          </div>
        </nav>
        <div className="min-w-0 flex-1">
          <SelectionBar count={sel.count} total={ids.length} noun="model" onSelectAll={() => sel.selectAll(ids)} onClear={sel.clear}>
            <CategorySelect placeholder="Set category…" groups={groups} usual="Usual place" onChange={async (c) => { await place(chosen, c); sel.clear(); }} onNew={(n) => keeper.addCategory(area, n)} />
            <Button size="sm" variant="outline" className="gap-1.5" onClick={async () => { await archive(chosen, !away); sel.clear(); }}>{away ? <><ArchiveRestore className="h-3.5 w-3.5" /> Bring back</> : <><Archive className="h-3.5 w-3.5" /> Archive</>}</Button>
            <Button size="sm" variant="outline" className="gap-1.5" disabled={!!busy} onClick={() => download(chosen)}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} {busy || 'Download'}</Button>
            {ups.length > 0 && ups.length === chosen.length && !ups.some((x) => x.asset.design) && <Button size="sm" variant="outline" onClick={async () => { await move(ups); sel.clear(); }}>Move to {characters ? 'Decor' : 'Characters'}</Button>}
            {chosen.length > 0 && chosen.every(mayGo) && <Button size="sm" variant="destructive" className="gap-1.5" onClick={() => removeAny(chosen)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>}
          </SelectionBar>
          <div className="mb-3 flex min-h-8 flex-wrap items-center gap-2"><h2 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>{looked ? `“${looked}”` : away ? 'Archived' : here?.group || here?.label || 'Everything'}</h2><span className="text-sm" style={muted}>{many(list.length, 'model')}</span>
            {here?.own && !looked && <><Button size="sm" variant="ghost" className="gap-1.5" onClick={() => renameCategory(here.label)}><PencilLine className="h-3.5 w-3.5" /> Rename</Button><Button size="sm" variant="ghost" className="gap-1.5" onClick={() => dropCategory(here.label)}><X className="h-3.5 w-3.5" /> Remove category</Button></>}</div>
          {!list.length && <p className="rounded-2xl border border-dashed px-6 py-20 text-center text-sm" style={{ ...line, ...muted }}>{nothing}</p>}
          {parts.map(([head, l], i) => <section key={`${head}${i}`} className="mb-5">{head && <h3 className="mb-2 text-sm font-semibold" style={muted}>{head}</h3>}<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{l.map(card)}</div></section>)}
          {long.more}
        </div>
      </div>
      {open && <ModelDetails item={open} assets={assets} archived={isAway(open)} category={catOf(open)} where={usual.get(open.id) || ''} groups={groups} usedBy={open.kind === 'model' ? wearers([open]) : []} busy={busy} act={act} onClose={() => setOpenId(null)} />}
      {facing && <FacadeDialog asset={facing.asset} onCancel={() => setFacing(null)} onDone={async (v) => { await saveOwnBuilding(v); setFacing(null); setSearch(''); setAt('built'); }} />}
      {designing && <Suspense fallback={null}><FashionStudio asset={designing.asset} assets={assets} onClose={() => setDesigning(null)} onSaved={async (made) => { await reload(); if (made.id !== designing.asset?.id) { setSearch(''); setAt('mine'); } toast({ title: `“${made.name}” is in your wardrobe`, description: 'Put it on a character under Outfits in the character creator.' }); }} /></Suspense>}
      {creating && <CharacterCreator entry={creating} onClose={() => { setCreating(null); reload().catch(() => {}); }} onSaved={onEntry} />}
    </div>
  );
}
