import LoadingTale from '@/components/LoadingTale';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Upload, Trash2, Loader2, Images, Globe2, Sparkles } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listLibrary, uploadToLibrary, backfillLibrary, missingFromLibrary, gallery } from '@/lib/imageLibrary';
import useLongList from '@/hooks/useLongList';
import { RailHeading, RailChoice } from '@/components/AppRail';
import UniverseFrame, { FrameSearch, FrameLoading, FrameEmpty } from '@/components/universe/UniverseFrame';
import useMultiSelect, { isSelectClick } from '@/hooks/useMultiSelect';
import SelectBox from '@/components/SelectBox';
import SelectionBar from '@/components/SelectionBar';
import { confirmDialog, promptDialog } from '@/lib/dialogs';
import { toast } from '@/components/ui/use-toast';

// The Images library in the Multiversal Library: every picture you've added to a
// lore card, shared across all your universes. Pictures already on cards are
// added automatically the first time it's opened. With `lib` (see
// UniverseLibrary) it's one universe's pictures, laid out like its planets'
// pages: those on its cards are listed without adding them to the library, which
// happens once one is given a name or tags.
export default function ImagesLibraryView({ entries: given = null, universes, lib = null }) {
  const [assets, setAssets] = useState([]);
  const [read, setRead] = useState([]); // the universe's cards
  const entries = given || read;
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [open, setOpen] = useState(null);
  const sel = useMultiSelect();
  const fileRef = useRef(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        let list = await listLibrary();
        if (lib) {
          const cards = await fetchAll(base44.entities.LoreEntry, { universe_id: lib.universe.id }, '-updated_date');
          if (live) setRead(cards);
        } else if (await backfillLibrary(entries, list)) list = await listLibrary();
        if (live) setAssets(list);
      } catch (err) { console.error(err); }
      if (live) setLoading(false);
    })();
    return () => { live = false; };
  }, [given, lib?.universe.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // which cards use each picture
  const usedBy = useMemo(() => {
    const m = new Map();
    for (const e of entries) for (const p of gallery(e)) {
      if (!m.has(p.url)) m.set(p.url, []);
      m.get(p.url).push(e);
    }
    return m;
  }, [entries]);

  // Every picture to choose from; in a universe, those that are its own (or the one planet's).
  const every = !lib || (lib.params.get('from') === 'all' && !lib.planet);
  const pictures = useMemo(() => (lib ? [...assets, ...missingFromLibrary(entries, assets).map((a) => ({ ...a, id: `card:${a.url}`, onCard: true }))] : assets), [assets, entries, lib]);
  const planetsOf = (a) => {
    const on = (usedBy.get(a.url) || []).map((e) => e.world_id);
    return on.length ? on : a.universe_id === lib.universe.id ? [a.world_id] : [];
  };
  const ours = useMemo(() => (lib ? pictures.filter((a) => planetsOf(a).length) : pictures), [pictures, usedBy, lib]); // eslint-disable-line react-hooks/exhaustive-deps
  const scoped = useMemo(() => (every ? pictures : lib.planet ? ours.filter((a) => planetsOf(a).some(lib.here)) : ours), [every, pictures, ours, lib?.planet]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.filter((a) => !q || (a.name || '').toLowerCase().includes(q) || (a.tags || '').toLowerCase().includes(q)
      || (usedBy.get(a.url) || []).some((e) => (e.title || '').toLowerCase().includes(q)));
  }, [scoped, search, usedBy]);
  const list = useLongList(loading ? null : shown, `${lib?.universe.id}:images:${lib?.planet}:${every}:${search}`);

  const upload = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    try { for (const f of files) { const a = await uploadToLibrary(f, lib ? { universe_id: lib.universe.id, world_id: lib.planet && lib.planet !== 'none' ? lib.planet : '' } : {}); setAssets((prev) => [a, ...prev]); } } catch (err) { console.error(err); }
    setUploading(false);
  };
  // A picture only on a card so far joins the library when something about it is changed.
  const joining = useRef({});
  const inLibrary = (a) => {
    if (!a.onCard) return a;
    const { id, onCard, ...record } = a; // eslint-disable-line no-unused-vars
    joining.current[id] ||= base44.entities.MediaAsset.create(record).then((made) => {
      setAssets((prev) => [made, ...prev]);
      setOpen((o) => (o?.id === id ? made : o));
      return made;
    });
    return joining.current[id];
  };
  const update = async (picture, patch) => {
    let a;
    try { a = await inLibrary(picture); } catch (err) { console.error(err); delete joining.current[picture.id]; return; }
    setAssets((prev) => prev.map((x) => (x.id === a.id ? { ...x, ...patch } : x)));
    setOpen((o) => (o?.id === a.id ? { ...o, ...patch } : o));
    await base44.entities.MediaAsset.update(a.id, patch).catch((err) => console.error(err));
  };
  const remove = async (a) => {
    const n = (usedBy.get(a.url) || []).length;
    if (!(await confirmDialog({ title: `Remove “${a.name || 'this picture'}” from the Images library?`, message: n ? `It stays on the ${n} card${n === 1 ? '' : 's'} that use it.` : '', confirmLabel: 'Remove', danger: true }))) return;
    setAssets((prev) => prev.filter((x) => x.id !== a.id));
    setOpen(null);
    await base44.entities.MediaAsset.delete(a.id).catch((err) => console.error(err));
  };
  const shownIds = shown.map((a) => a.id);
  const removeSelected = async () => {
    // in a universe, a picture on one of its cards is listed for as long as it's there
    const list = assets.filter((a) => sel.has(a.id) && !(lib && usedBy.has(a.url)));
    const onCards = list.filter((a) => (usedBy.get(a.url) || []).length).length;
    if (!list.length && sel.count) { toast({ title: 'These pictures are on lore cards', description: 'Take them off the cards to remove them from here.' }); return; }
    if (!list.length || !(await confirmDialog({ title: `Remove ${list.length} picture${list.length === 1 ? '' : 's'} from the Images library?`, message: onCards ? `${onCards} of them stay on the cards that use them.` : '', confirmLabel: 'Remove', danger: true }))) return;
    setAssets((prev) => prev.filter((a) => !sel.has(a.id)));
    sel.clear();
    await Promise.all(list.map((a) => base44.entities.MediaAsset.delete(a.id).catch((err) => console.error(err))));
  };
  // add tags to every selected picture (comma-separated)
  const tagSelected = async () => {
    const add = await promptDialog({ title: 'Add tags to the selected pictures', message: 'Separate several with commas.', placeholder: 'e.g. portrait, castle' });
    const tags = String(add || '').split(',').map((t) => t.trim()).filter(Boolean);
    if (!tags.length) return;
    for (const a of pictures.filter((x) => sel.has(x.id))) {
      const have = (a.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
      const next = [...new Set([...have, ...tags])].join(', ');
      if (next !== (a.tags || '')) await update(a, { tags: next });
    }
  };
  const uName = (id) => universes.find((u) => u.id === id)?.name;
  const muted = { color: 'hsl(var(--muted-foreground))' };

  const card = (a) => {
    const used = usedBy.get(a.url) || [];
    return (
      <div key={a.id} className="group relative">
      <SelectBox checked={sel.has(a.id)} show={sel.count > 0} onToggle={(e) => sel.toggle(a.id, e, shownIds)} />
      <button type="button" onClick={(e) => (sel.count > 0 || isSelectClick(e) ? sel.toggle(a.id, e, shownIds) : setOpen(a))} className="w-full overflow-hidden rounded-xl border text-left"
        style={{ borderColor: sel.has(a.id) ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--card))', boxShadow: sel.has(a.id) ? '0 0 0 2px hsl(var(--primary))' : undefined }}>
        <img src={a.url} alt={a.name || ''} loading="lazy" className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
        <div className="p-2">
          <p className="truncate text-xs font-medium" style={{ color: 'hsl(var(--card-foreground))' }}>{a.name || 'Picture'}</p>
          <p className="truncate text-[10px]" style={muted}>{used.length ? `On ${used.length} card${used.length === 1 ? '' : 's'}` : lib ? `Not on a card in ${lib.universe.name}` : 'Not on any card'}</p>
        </div>
      </button>
      </div>
    );
  };
  const uploadButton = (
    <>
      <Button onClick={() => fileRef.current?.click()} disabled={uploading} className="gap-2">
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload pictures
      </Button>
      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={upload} />
    </>
  );
  const selection = (
    <SelectionBar count={sel.count} total={shownIds.length} noun="picture" onSelectAll={() => sel.selectAll(shownIds)} onClear={sel.clear}>
      <Button size="sm" variant="outline" onClick={tagSelected}>Add tags</Button>
      <Button size="sm" variant="destructive" className="gap-1.5" onClick={removeSelected}><Trash2 className="h-3.5 w-3.5" /> Remove</Button>
    </SelectionBar>
  );
  const details = open && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setOpen(null)}>
        <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl md:flex-row" style={{ background: 'hsl(var(--card))' }} onClick={(e) => e.stopPropagation()}>
          <div className="flex flex-1 items-center justify-center bg-black/40 p-2">
            <img src={open.url} alt={open.name || ''} className="max-h-[70vh] max-w-full object-contain" />
          </div>
          <div className="w-full space-y-3 overflow-y-auto p-4 md:w-72">
            <div>
              <label className="text-xs font-medium uppercase tracking-wider" style={muted}>Name</label>
              <Input key={`n${open.id}`} defaultValue={open.name || ''} onBlur={(e) => e.target.value !== (open.name || '') && update(open, { name: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="text-xs font-medium uppercase tracking-wider" style={muted}>Tags</label>
              <Input key={`t${open.id}`} defaultValue={open.tags || ''} placeholder="e.g. portrait, castle, map" onBlur={(e) => e.target.value !== (open.tags || '') && update(open, { tags: e.target.value })} className="mt-1" />
            </div>
            <p className="text-xs" style={muted}>
              {open.width && open.height ? `${open.width} × ${open.height} px` : ''}{open.universe_id && uName(open.universe_id) ? ` · first added in ${uName(open.universe_id)}` : ''}
            </p>
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wider" style={muted}>Used on</p>
              {(usedBy.get(open.url) || []).length === 0 ? <p className="text-xs" style={muted}>No cards yet. Add it from any card's Pictures.</p> : (
                <ul className="space-y-1">
                  {(usedBy.get(open.url) || []).map((e) => (
                    <li key={e.id}><Link to={`/world/${e.world_id}/lore/${e.id}`} className="text-sm hover:underline" style={{ color: 'hsl(var(--primary))' }}>{e.title}</Link>{lib && lib.planetName(e.world_id) && <span className="text-xs" style={muted}> · {lib.planetName(e.world_id)}</span>}</li>
                  ))}
                </ul>
              )}
            </div>
            {lib && usedBy.has(open.url) ? <p className="text-xs" style={muted}>It’s listed here for as long as a card uses it.</p> : (
              <Button variant="outline" size="sm" onClick={() => remove(open)} className="w-full gap-1 text-red-500">
                <Trash2 className="h-3.5 w-3.5" /> Remove from library
              </Button>
            )}
          </div>
        </div>
      </div>
    );

  if (lib) {
    const counts = {};
    ours.forEach((a) => new Set(planetsOf(a).map((w) => (lib.planetName(w) ? w : 'none'))).forEach((w) => { counts[w] = (counts[w] || 0) + 1; }));
    return (
      <UniverseFrame lib={lib} count={loading ? '' : `${shown.length} picture${shown.length === 1 ? '' : 's'}`} counts={loading ? null : counts} where={every ? 'from every universe' : ''} scroll={list.scroll}
        rail={<>
          <RailHeading>Pictures from</RailHeading>
          <div className="space-y-1">
            <RailChoice icon={Sparkles} label="This universe" count={ours.length} active={!every} onClick={() => lib.set({ from: '' })} />
            <RailChoice icon={Globe2} label="Every universe" count={pictures.length} active={every} onClick={() => lib.set({ from: 'all', planet: '' })} />
          </div>
        </>}
        tools={<><FrameSearch value={search} onChange={setSearch} placeholder="Search pictures…" />{uploadButton}</>}>
        {selection}
        {loading ? <FrameLoading /> : !shown.length ? <FrameEmpty icon={Images}>{scoped.length ? 'No pictures match.' : 'No pictures yet. Pictures you add to lore cards appear here.'}</FrameEmpty>
          : <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">{list.shown.map(card)}</div>}
        {list.more}
        {details}
      </UniverseFrame>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search pictures by name, tag or card…" className="pl-9" />
        </div>
        {uploadButton}
      </div>
      {selection}
      {loading ? (
        <div className="flex justify-center py-24"><LoadingTale /></div>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24" style={{ borderColor: 'hsl(var(--border))' }}>
          <Images className="mb-3 h-14 w-14 opacity-20" />
          <p className="text-sm" style={muted}>{assets.length ? 'No pictures match.' : 'No pictures yet. Pictures you add to lore cards appear here.'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {shown.map(card)}
        </div>
      )}

      {details}
    </div>
  );
}
