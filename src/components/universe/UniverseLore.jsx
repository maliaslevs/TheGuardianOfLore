import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ChevronDown, Plus, LayoutGrid, List, GitBranch, Share2, CheckSquare, FileInput, Layers, Network, Pencil, Trash2, Sparkles, Link2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { quietLast } from '@/lib/sea/cards';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import ToolMenu from '@/components/ui/tool-menu';
import UniverseFrame, { FrameSearch, FrameLoading, FrameEmpty } from '@/components/universe/UniverseFrame';
import ChoosePlanet from '@/components/universe/ChoosePlanet';
import LoreCategoryList from '@/components/lore/LoreCategoryList';
import LoreCard, { CardAction } from '@/components/LoreCard';
import LoreRow from '@/components/lore/LoreRow';
import LoreExportBar from '@/components/lore/LoreExportBar';
import LoreEntryEditor from '@/components/LoreEntryEditor';
import SpeciesTreeView from '@/components/SpeciesTreeView';
import RelationshipMap from '@/components/RelationshipMap';
import SyncLoreModal from '@/components/SyncLoreModal';
import BulkMigrateModal from '@/components/BulkMigrateModal';
import ShareCardsDialog from '@/components/community/ShareCardsDialog';
import ImportLoreModal from '@/components/ImportLoreModal';
import BookImportModal from '@/components/BookImportModal';
import LoreLibrarian from '@/components/LoreLibrarian';
import useLoreCategories, { matchesCategory } from '@/hooks/useLoreCategories';
import useLoreDateContext from '@/hooks/useLoreDateContext';
import useMultiSelect, { isSelectClick } from '@/hooks/useMultiSelect';
import useLongList from '@/hooks/useLongList';
import { confirmLoreDelete } from '@/lib/confirmLoreDelete';
import { exportLoreEntries } from '@/lib/worldExport';
import { useAIEnabled } from '@/lib/aiSettings';
import { fetchAll } from '@/lib/fetchAll';

const LOOKS = [['grid', LayoutGrid, 'Cards'], ['list', List, 'List'], ['tree', GitBranch, 'Family tree of species'], ['map', Share2, 'Map of relationships']];
const MOST_LINKED = 600; // more cards than this and the relationship map can't keep up

// A universe's Lore Library: the cards of every planet, or of the one chosen.
// Opening it only reads (a planet's own page also brings its cards up to date).
export default function UniverseLore({ lib }) {
  const { universe, universes, allWorlds, habitable, planet, here, placeName, params, set } = lib;
  const navigate = useNavigate();
  const aiEnabled = useAIEnabled();
  const [entries, setEntries] = useState(null);
  const [open, setOpen] = useState({}); // the window in front: { edit, sync, copy, pick, browse, book }
  const [selecting, setSelecting] = useState(false);
  const sel = useMultiSelect();
  const search = params.get('q') || '';
  const category = params.get('cat') || 'all';
  const look = params.get('show') || 'grid';
  const cats = useLoreCategories(entries || []);
  const { resolve } = useLoreDateContext(universe.id);

  // (copies no planet has were made by a switch that is gone: they are never listed)
  const load = useCallback(() => fetchAll(base44.entities.LoreEntry, { universe_id: universe.id }, '-updated_date')
    .then((all) => setEntries(quietLast(all.filter((e) => e.world_id || !e.is_multiversal_copy))))
    .catch((err) => { console.error(err); toast({ title: 'The lore cards could not be loaded', description: 'They are safe. Check your connection and reload the page.', variant: 'destructive' }); setEntries((was) => was || []); }), [universe.id]);
  useEffect(() => { load(); }, [load]);

  // A card linked to other planets is one card: list the original once, with how
  // many planets it is linked to. On one planet, everything it has is listed.
  const { onPlanet, linked } = useMemo(() => {
    const all = entries || [], ids = new Set(all.map((e) => e.id)), times = {};
    all.forEach((e) => { if (e.source_record_id && e.world_id) times[e.source_record_id] = (times[e.source_record_id] || 0) + 1; });
    return { linked: times, onPlanet: all.filter((e) => (planet ? here(e.world_id) : !ids.has(e.source_record_id))) };
  }, [entries, planet]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return onPlanet.filter((e) => matchesCategory(e, category)
      && (!q || [e.title, e.body, e.custom_category].some((t) => t?.toLowerCase().includes(q))));
  }, [onPlanet, category, search]);
  const list = useLongList(entries && filtered, `${universe.id}:lore:${planet}:${category}:${look}:${search}`);
  const counts = useMemo(() => lib.count(entries), [entries]); // eslint-disable-line react-hooks/exhaustive-deps
  const order = useMemo(() => filtered.map((e) => e.id), [filtered]);
  const chosen = () => entries.filter((e) => sel.has(e.id));

  const toggle = (e, ev) => { setSelecting(true); sel.toggle(e.id, ev, order); };
  const stop = () => { setSelecting(false); sel.clear(); };
  const startSelecting = () => { setSelecting(true); if (look !== 'grid' && look !== 'list') set({ show: '' }); };
  const openCard = (e, ev) => {
    if (selecting || isSelectClick(ev)) toggle(e, ev);
    else if (e.world_id) navigate(`/world/${e.world_id}/lore/${e.id}`);
    else setOpen({ edit: e });
  };
  const remove = async (cards) => {
    const done = await confirmLoreDelete(cards);
    if (!done.size) return;
    setEntries((prev) => prev.filter((e) => !done.has(e.id)));
    sel.drop([...done]);
  };
  // A new card goes on the planet being looked at; from "All planets", ask which.
  const onOne = (title, then) => { const w = habitable.find((x) => x.id === planet); if (w) then(w); else setOpen({ pick: { title, then } }); };
  const fresh = category === 'all' ? {} : category.startsWith('custom:') ? { category: 'custom', custom_category: category.slice(7) } : { category };
  const create = () => onOne('New lore card', (w) => setOpen({ edit: { ...fresh, world_id: w.id } }));
  const actions = (e) => (<>
    <CardAction icon={Pencil} title="Edit this card" onClick={() => setOpen({ edit: e })} />
    <CardAction icon={Sparkles} title="Sync: put this card on another planet too" onClick={() => setOpen({ sync: e })} />
    <CardAction icon={Trash2} title="Delete this card" danger onClick={() => remove([e])} />
  </>);
  const where = (e) => (planet && planet !== 'none' ? '' : placeName(e.world_id));
  const close = () => setOpen({});
  const saved = () => { close(); load(); };
  const linkedCards = useMemo(() => (look === 'map' ? filtered.filter((e) => e.relationships && e.relationships !== '[]').length : 0), [look, filtered]);

  return (
    <UniverseFrame lib={lib} count={entries && `${filtered.length} ${filtered.length === 1 ? 'entry' : 'entries'}`} counts={entries && counts} scroll={list.scroll}
      rail={<LoreCategoryList entries={onPlanet} cats={cats} active={category} onSelect={(c) => set({ cat: c === 'all' ? '' : c })} />}
      tools={<>
        {aiEnabled && <LoreLibrarian universeId={universe.id} worldName="" />}
        <FrameSearch value={search} onChange={(v) => set({ q: v })} placeholder="Search entries..." />
        <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }} role="group" aria-label="How the cards are shown">
          {LOOKS.map(([k, Icon, label]) => (
            <button key={k} onClick={() => set({ show: k === 'grid' ? '' : k })} title={label} aria-label={label} aria-pressed={look === k} className="rounded-md p-1.5" style={look === k ? { background: 'hsl(var(--card))' } : {}}>
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
        <Button variant="outline" onClick={startSelecting} disabled={selecting || !entries?.length} className="gap-2"><CheckSquare className="h-4 w-4" /> Select</Button>
        <ToolMenu align="end" trigger={<Button variant="outline" className="gap-2"><FileInput className="h-4 w-4" /> Bring in <ChevronDown className="h-3 w-3 opacity-60" /></Button>} items={[
          { label: 'From files', hint: 'Cards you already have in Word, Google Docs, Pages, Notion or Obsidian, using a template', icon: FileInput, run: () => onOne('Bring in cards from files', (w) => navigate(`/world/${w.id}/settings/files`)) },
          aiEnabled && { label: 'From a book', hint: 'Find the characters, places and more in a manuscript', icon: BookOpen, run: () => setOpen({ book: true }) },
          { label: 'From your other worlds', hint: 'Browse the Multiversal library', icon: Layers, run: () => onOne('Bring in cards from your other worlds', (w) => setOpen({ browse: w })) },
        ]} />
        <Button variant="outline" onClick={() => navigate(`/universe/${universe.id}/taxonomy`)} className="gap-2"><Network className="h-4 w-4" /> Taxonomy</Button>
        <Button onClick={create} className="gap-2"><Plus className="h-4 w-4" /> New Entry</Button>
      </>}>
      {selecting && (
        <LoreExportBar selectedCount={sel.count} visibleCount={filtered.length} onSelectAll={() => sel.selectAll(order)} onClear={sel.clear} onCancel={stop}
          onExport={() => { exportLoreEntries(planet && planet !== 'none' ? allWorlds.find((w) => w.id === planet) : universe, chosen()); stop(); }}
          onMigrate={() => setOpen({ copy: chosen() })} onShare={() => setOpen({ share: chosen() })} onDelete={() => remove(chosen())} />
      )}

      {!entries ? <FrameLoading /> : look === 'map' ? (
        linkedCards > MOST_LINKED
          ? <FrameEmpty icon={Share2}>{linkedCards} cards have relationships: too many to draw together. Choose a planet or a category on the left.</FrameEmpty>
          : <RelationshipMap worldId={planet && planet !== 'none' ? planet : ''} universeId={universe.id} entries={filtered} onEntryClick={(e) => setOpen({ edit: e })} />
      ) : look === 'tree' ? (
        <SpeciesTreeView entries={onPlanet} onEntryClick={(e) => setOpen({ edit: e })} />
      ) : !filtered.length ? (
        <FrameEmpty icon={BookOpen}>
          {onPlanet.length ? 'No entries match.' : 'No entries yet. Create your first lore entry to get started.'}
          <div><Button onClick={create} className="mt-4 gap-2"><Plus className="h-4 w-4" /> Create Entry</Button></div>
        </FrameEmpty>
      ) : look === 'list' ? (
        <div className="space-y-2">
          {list.shown.map((e) => (
            <LoreRow key={e.id} entry={e} to={e.world_id && `/world/${e.world_id}/lore/${e.id}`} onOpen={() => setOpen({ edit: e })} note={where(e)} actions={actions(e)}
              onToggle={(ev) => toggle(e, ev)} selected={selecting ? sel.has(e.id) : undefined} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.shown.map((e) => {
            const { calendar, eras } = resolve(e.world_id);
            return (
              <LoreCard key={e.id} entry={e} onClick={(ev) => openCard(e, ev)} onSelect={(ev) => toggle(e, ev)} selected={selecting ? sel.has(e.id) : undefined}
                calendar={calendar} eras={eras} resolveDate={resolve} actions={actions(e)}
                note={(where(e) || linked[e.id] > 0) && <>
                  {where(e) && <span className="truncate">📍 {where(e)}</span>}
                  {linked[e.id] > 0 && <span className="flex shrink-0 items-center gap-0.5" title={`Also on ${linked[e.id]} other planet${linked[e.id] === 1 ? '' : 's'}`}><Link2 className="h-3 w-3" /> {linked[e.id]}</span>}
                </>} />
            );
          })}
        </div>
      )}
      {(look === 'grid' || look === 'list') && list.more}

      {open.pick && <ChoosePlanet title={open.pick.title} worlds={habitable} onClose={close} onPick={(w) => { close(); open.pick.then(w); }} />}
      {open.edit && <LoreEntryEditor entry={open.edit} worldId={open.edit.world_id} universeId={universe.id} onClose={close} onSave={saved} />}
      {open.sync && <SyncLoreModal entry={open.sync} universes={universes} worlds={allWorlds} onClose={close} onSynced={saved} />}
      {open.share && <ShareCardsDialog entries={open.share} onClose={close} />}
      {open.copy && <BulkMigrateModal entries={open.copy} universes={universes} worlds={allWorlds} onClose={close} onCompleted={() => { stop(); saved(); }} />}
      {open.browse && <ImportLoreModal currentWorldId={open.browse.id} currentUniverseId={universe.id} onClose={close} onImported={saved} />}
      {open.book && <BookImportModal universeId={universe.id} worlds={habitable} onClose={close} onImported={load} />}
    </UniverseFrame>
  );
}
