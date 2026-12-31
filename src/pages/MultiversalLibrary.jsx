import LoadingTale from '@/components/LoadingTale';
import { fetchAll } from '@/lib/fetchAll';
import React, { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { quietLast } from '@/lib/sea/cards';
import { Armchair, Box, PersonStanding, Search, Layers, Sparkles, Plus, CheckSquare, Square, Copy, Coins, BookOpen, Languages, Link2, Images, LayoutDashboard, FileText, X, Pencil, Trash2, Briefcase, Users } from 'lucide-react';
import LoreEntryEditor from '@/components/LoreEntryEditor';
import { confirmLoreDelete } from '@/lib/confirmLoreDelete';
import BoardsLibraryView from '@/components/multiversal/BoardsLibraryView';
import DocumentsLibraryView from '@/components/multiversal/DocumentsLibraryView';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import LoreCard from '@/components/LoreCard';
import SyncLoreModal from '@/components/SyncLoreModal';
import NewCardPlaceModal, { cardPlanets } from '@/components/lore/NewCardPlaceModal';
import { LORE_FILTERS } from '@/lib/loreCategoryList';
import BulkMigrateModal from '@/components/BulkMigrateModal';
import MultiversalEconomicBank from '@/components/MultiversalEconomicBank';
import MultiversalCareers from '@/components/careers/MultiversalCareers';
import LanguageLibrary from '@/components/LanguageLibrary';
import { useTheme } from '@/lib/ThemeContext';
import useLoreCategories, { matchesCategory } from '@/hooks/useLoreCategories';
import CustomCategoryChips from '@/components/lore/CustomCategoryChips';
import RecordsBanner from '@/components/multiverse/RecordsBanner';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import ModelsLibrary from '@/components/models/ModelsLibrary';
import ImagesLibraryView from '@/components/gallery/ImagesLibraryView';
import useMultiSelect, { isSelectClick } from '@/hooks/useMultiSelect';
import SelectionBar from '@/components/SelectionBar';
import CommunityView from '@/components/community/CommunityView';
import ShareCardsDialog from '@/components/community/ShareCardsDialog';

// Everything in every universe. One universe has its own library, which looks
// like its planets' pages: src/pages/UniverseLibrary.jsx.
export default function MultiversalLibrary() {
  const [entries, setEntries] = useState([]);
  const [universes, setUniverses] = useState([]);
  const [worlds, setWorlds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [syncEntry, setSyncEntry] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const sel = useMultiSelect();
  const selectedIds = sel.selected;
  const setSelectedIds = sel.setSelected;
  const [showBulkMigrate, setShowBulkMigrate] = useState(false);
  const [editing, setEditing] = useState(null); // the lore card being edited
  const [sharing, setSharing] = useState(false); // the chosen cards, given to other people
  const [newOn, setNewOn] = useState(null); // the planet a new lore card is being written for
  // The tab (?view=) and an optional universe (?universe=) live in the address,
  // so a universe's homepage can open the library focused on that universe.
  const [params, setParams] = useSearchParams();
  const VIEWS = ['lore', 'economy', 'languages', 'boards', 'documents', 'images', 'models', 'community'];
  const view = VIEWS.includes(params.get('view')) ? params.get('view') : 'lore';
  const universeFilter = params.get('universe') || '';
  const setParam = (k, v) => setParams((prev) => { const n = new URLSearchParams(prev); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  const setView = (v) => setParam('view', v === 'lore' ? '' : v);
  const econSection = params.get('section') === 'careers' ? 'careers' : 'products';
  const modelArea = params.get('section') === 'decor' ? 'decor' : 'characters';
  const setUniverseFilter = (u) => setParam('universe', u);
  const { setThemeName, theme } = useTheme();
  const loreCats = useLoreCategories(entries);
  usePageLabel('Multiversal Library');

  // A linked copy is the same card: list the original once and count where it appears.
  const sourceEntries = useMemo(() => entries.filter(e => !e.source_record_id && !e.is_multiversal_copy), [entries]);
  const linkedCounts = useMemo(() => {
    const counts = {};
    entries.forEach(e => {
      if (e.source_record_id && e.world_id) counts[e.source_record_id] = (counts[e.source_record_id] || 0) + 1;
    });
    return counts;
  }, [entries]);

  useEffect(() => { setThemeName('cosmic'); loadData(); }, []); // eslint-disable-line

  // The old "Auto-sync new items" switch made hidden copies of new cards. It is gone, so it is turned off for good.
  useEffect(() => {
    base44.entities.AppSetting.filter({ key: 'multiversal_auto_sync' })
      .then((l) => Promise.all(l.filter((x) => x.value === 'true').map((x) => base44.entities.AppSetting.update(x.id, { value: 'false' })))).catch(() => {});
  }, []);

  const loadData = async () => {
    try {
      const [us, ws, allEntries] = await Promise.all([
        base44.entities.Universe.list('-created_date'),
        base44.entities.World.list(),
        fetchAll(base44.entities.LoreEntry, null, '-updated_date'),
      ]);
      setUniverses(us);
      setWorlds(ws);
      setEntries(quietLast(allEntries));
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  // Delete lore cards (after confirming): their pins, borders, board cards and timeline events go too.
  const deleteCards = async (list) => {
    const done = await confirmLoreDelete(list);
    setEntries((prev) => prev.filter((e) => !done.has(e.id)));
    setSelectedIds((prev) => new Set([...prev].filter((id) => !done.has(id))));
  };

  // A new card opens the normal editor once its planet is known (no question when there is only one).
  const cardBodies = useMemo(() => new Set(entries.map((e) => e.world_id)), [entries]);
  const startCard = () => {
    const only = universeFilter ? cardPlanets(worlds, universeFilter, cardBodies) : [];
    if (only.length === 1) setNewOn(only[0]); else setShowCreate(true);
  };

  const universeName = (uid) => universes.find(u => u.id === uid)?.name || 'Unknown';
  const worldName = (wid) => worlds.find(w => w.id === wid)?.name || (wid ? 'Planet deleted' : ''); // its lore is kept

  const filtered = useMemo(() => {
    let result = universeFilter ? sourceEntries.filter(e => e.universe_id === universeFilter) : sourceEntries;
    if (category !== 'all') result = result.filter(e => matchesCategory(e, category));
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(e =>
        e.title?.toLowerCase().includes(q) ||
        e.body?.toLowerCase().includes(q) ||
        e.custom_category?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [sourceEntries, search, category, universeFilter]);

  const grouped = useMemo(() => {
    if (!filtered.length) return [];
    const map = {};
    filtered.forEach(e => {
      const uid = e.universe_id || '__unknown__';
      if (!map[uid]) map[uid] = { universe: universes.find(u => u.id === uid), entries: [] };
      map[uid].entries.push(e);
    });
    return Object.values(map);
  }, [filtered, universes]);

  return (
    <div className="min-h-screen" style={{ background: theme.bgGradient || 'hsl(var(--background))' }}>
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="mb-6"><BackLink fallback="/" fallbackLabel="The Guardian of Lore" className="text-sm hover:opacity-70" /></div>

        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-3 text-4xl font-bold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}>
              <Layers className="h-9 w-9" style={{ color: theme.accent }} />
              Multiversal Library
            </h1>
            <p className="mt-2 text-lg" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {view === 'lore'
                ? 'Every lore card across every universe — link a card into any world and it stays in step with the original.'
                : view === 'economy'
                ? 'Every trade good and career across every universe — browse the multiversal economy.'
                : view === 'images'
                ? 'Every picture you have added to a lore card, shared across all your universes — reuse any of them on any card.'
                : view === 'models'
                ? 'Every 3D model there is, for your characters and for your rooms and maps. Add your own, sort them into categories, and archive what you don’t use.'
                : view === 'community'
                ? 'Lore cards that other people chose to share, to read and to bring into your own worlds. Yours stay private unless you share them here.'
                : view === 'boards'
                ? 'Every board on every planet: open any of them to arrange and connect your lore.'
                : view === 'documents'
                ? 'Every document on every planet: the PDFs, written documents, spreadsheets and imports, with their folders.'
                : 'Constructed languages across every universe — design, track, and sync conlangs.'}
            </p>
          </div>
          {view === 'lore' && (
            <Button onClick={startCard} disabled={loading} className="gap-2 shrink-0">
              <Plus className="h-4 w-4" /> New Card
            </Button>
          )}
          {selectedIds.size > 0 && (
            <Button onClick={() => setShowBulkMigrate(true)} className="gap-2 shrink-0" variant="secondary">
              <Copy className="h-4 w-4" /> {selectedIds.size} Selected
            </Button>
          )}
        </header>

        <RecordsBanner low />

        <div className="mb-6 flex flex-wrap items-center gap-4">
          <div className="inline-flex flex-wrap rounded-lg border p-1" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
            <button onClick={() => setView('lore')}
              className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors"
              style={view === 'lore'
                ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
                : { color: 'hsl(var(--muted-foreground))' }}>
              <BookOpen className="h-4 w-4" /> Lore
            </button>
            <button onClick={() => setView('economy')}
              className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors"
              style={view === 'economy'
                ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
                : { color: 'hsl(var(--muted-foreground))' }}>
              <Coins className="h-4 w-4" /> Economy
            </button>
            <button onClick={() => setView('languages')}
              className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors"
              style={view === 'languages'
                ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
                : { color: 'hsl(var(--muted-foreground))' }}>
              <Languages className="h-4 w-4" /> Languages
            </button>
            <button onClick={() => setView('boards')}
              className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors"
              style={view === 'boards'
                ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
                : { color: 'hsl(var(--muted-foreground))' }}>
              <LayoutDashboard className="h-4 w-4" /> Boards
            </button>
            <button onClick={() => setView('documents')}
              className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors"
              style={view === 'documents'
                ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
                : { color: 'hsl(var(--muted-foreground))' }}>
              <FileText className="h-4 w-4" /> Documents
            </button>
            <button onClick={() => setView('images')}
              className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors"
              style={view === 'images'
                ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
                : { color: 'hsl(var(--muted-foreground))' }}>
              <Images className="h-4 w-4" /> Images
            </button>
            <button onClick={() => setView('models')}
              className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors"
              style={view === 'models'
                ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
                : { color: 'hsl(var(--muted-foreground))' }}>
              <Box className="h-4 w-4" /> 3D Models
            </button>
            <button onClick={() => setView('community')}
              className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors"
              style={view === 'community'
                ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
                : { color: 'hsl(var(--muted-foreground))' }}>
              <Users className="h-4 w-4" /> Community
            </button>
          </div>
          {view !== 'images' && view !== 'models' && view !== 'community' && (
            <label className="flex items-center gap-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Universe
              <select value={universeFilter} onChange={(e) => setUniverseFilter(e.target.value)}
                className="rounded-md border px-2 py-1.5 text-sm" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}>
                <option value="">All universes</option>
                {universes.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
              {universeFilter && <button onClick={() => setUniverseFilter('')} title="Show all universes" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-3.5 w-3.5" /></button>}
            </label>
          )}
        </div>

        {view === 'lore' && (
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:min-w-[260px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search all lore across all universes..."
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {LORE_FILTERS.map(c => (
              <button
                key={c.value}
                onClick={() => setCategory(c.value)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium transition-colors"
                style={category === c.value
                  ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                  : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}
              >
                {c.label}
              </button>
            ))}
            <CustomCategoryChips cats={loreCats} active={category} onSelect={setCategory} />
          </div>

        </div>
        )}

        {view === 'lore' && (
          <SelectionBar count={selectedIds.size} total={filtered.length} noun="card"
            onSelectAll={() => sel.selectAll(filtered.map((e) => e.id))} onClear={sel.clear}>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setShowBulkMigrate(true)}>
              <Copy className="h-3.5 w-3.5" /> Copy to a universe
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setSharing(true)}>
              <Users className="h-3.5 w-3.5" /> Share
            </Button>
            <Button size="sm" variant="destructive" className="gap-1.5" onClick={() => deleteCards(entries.filter((e) => selectedIds.has(e.id)))}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          </SelectionBar>
        )}

        {view === 'economy' ? (
          <>
            <div className="mb-5 flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))', width: 'fit-content' }} role="group" aria-label="Economy section">
              {[['products', 'Products', Coins], ['careers', 'Careers', Briefcase]].map(([k, label, Icon]) => (
                <button key={k} onClick={() => setParam('section', k === 'products' ? '' : k)} aria-pressed={econSection === k}
                  className="flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition-colors"
                  style={econSection === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
            {econSection === 'careers'
              ? <MultiversalCareers universes={universes} worlds={worlds} universeId={universeFilter} />
              : <MultiversalEconomicBank universes={universes} worlds={worlds} theme={theme} universeId={universeFilter} />}
          </>
        ) : view === 'languages' ? (
          <LanguageLibrary universes={universes} worlds={worlds} theme={theme} universeId={universeFilter} />
        ) : view === 'boards' ? (
          loading ? null : <BoardsLibraryView universes={universes} worlds={worlds} universeId={universeFilter} />
        ) : view === 'documents' ? (
          loading ? null : <DocumentsLibraryView universes={universes} worlds={worlds} universeId={universeFilter} />
        ) : view === 'models' ? (
          <>
            <div className="mb-5 flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))', width: 'fit-content' }} role="group" aria-label="3D models for">
              {[['characters', 'Characters', PersonStanding], ['decor', 'Decor', Armchair]].map(([k, label, Icon]) => (
                <button key={k} onClick={() => setParam('section', k === 'characters' ? '' : k)} aria-pressed={modelArea === k}
                  className="flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition-colors"
                  style={modelArea === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
            {loading ? <div className="flex justify-center py-24"><LoadingTale /></div>
              : <ModelsLibrary key={modelArea} area={modelArea} entries={entries} onEntry={(e) => setEntries((l) => l.map((x) => (x.id === e.id ? { ...x, ...e } : x)))} />}
          </>
        ) : view === 'community' ? (
          loading ? <div className="flex justify-center py-24"><LoadingTale /></div>
            : <CommunityView universes={universes} worlds={worlds} entries={sourceEntries} used={cardBodies} onBrought={(made) => setEntries((l) => [...made, ...l])} />
        ) : view === 'images' ? (
          loading ? null : <ImagesLibraryView entries={entries} universes={universes} />
        ) : loading ? (
          <div className="flex items-center justify-center py-32">
            <LoadingTale />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-32" style={{ borderColor: 'hsl(var(--border))' }}>
            <Layers className="mb-4 h-16 w-16 opacity-20" />
            <h2 className="text-xl font-semibold" style={{ color: 'hsl(var(--muted-foreground))' }}>No lore entries found</h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Create lore in any universe to populate the multiversal library.</p>
          </div>
        ) : (
          <div className="space-y-10">
            {grouped.map(group => (
              <section key={group.universe?.id || '__unknown__'}>
                <div className="mb-4 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 opacity-50" style={{ color: theme.accent }} />
                  <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>
                    {group.universe?.name || 'Multiversal Archive'}
                  </h2>
                  <span className="rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                    {group.entries.length}
                  </span>
                  {group.universe && (
                    <Link to={`/universe/${group.universe.id}`} className="ml-auto text-xs hover:underline" style={{ color: theme.accent }}>
                      Open universe →
                    </Link>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {group.entries.map(entry => {
                    const isSelected = selectedIds.has(entry.id);
                    // Shift-click selects everything between this card and the last one clicked
                    const toggleSelect = (e) => { e.stopPropagation(); sel.toggle(entry.id, e, filtered.map((x) => x.id)); };
                    return (
                    <div key={entry.id} className="relative">
                      <button
                        onClick={toggleSelect}
                        className="absolute left-2 top-2 z-10 flex items-center justify-center rounded-lg p-1.5 backdrop-blur-md transition-colors"
                        style={isSelected
                          ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                          : { background: 'rgba(0,0,0,0.5)', color: 'white' }}
                      >
                        {isSelected ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                      </button>
                      <LoreCard
                        entry={{ ...entry, _universeName: universeName(entry.universe_id), _worldName: worldName(entry.world_id) }}
                        onClick={(ev) => { if (selectedIds.size > 0 || isSelectClick(ev)) { toggleSelect(ev); } else if (entry.world_id) { window.location.href = `/world/${entry.world_id}/lore/${entry.id}`; } else { setEditing(entry); } }}
                      />
                      <div className="absolute right-2 top-2 z-10 flex items-center gap-1">
                        <button onClick={(e) => { e.stopPropagation(); setEditing(entry); }} title="Edit this card"
                          className="rounded-lg p-1.5 backdrop-blur-md transition-colors hover:opacity-90" style={{ background: 'rgba(0,0,0,0.5)', color: 'white' }}>
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); deleteCards([entry]); }} title="Delete this card"
                          className="rounded-lg p-1.5 backdrop-blur-md transition-colors hover:opacity-90" style={{ background: 'rgba(0,0,0,0.5)', color: '#fca5a5' }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setSyncEntry(entry); }}
                          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium backdrop-blur-md transition-colors hover:opacity-90"
                          style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}
                        >
                          <Sparkles className="h-3 w-3" /> Sync
                        </button>
                      </div>
                      {worldName(entry.world_id) && (
                        <div className="absolute bottom-2 left-2 z-10 rounded-full px-2 py-0.5 text-[10px] backdrop-blur-md" style={{ background: 'rgba(0,0,0,0.5)', color: 'white' }}>
                          {worldName(entry.world_id)}
                        </div>
                      )}
                      {linkedCounts[entry.id] > 0 && (
                        <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] backdrop-blur-md" style={{ background: 'rgba(0,0,0,0.5)', color: 'white' }}>
                          <Link2 className="h-3 w-3" /> {linkedCounts[entry.id]}
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {syncEntry && (
        <SyncLoreModal
          entry={syncEntry}
          universes={universes}
          worlds={worlds}
          onClose={() => setSyncEntry(null)}
          onSynced={() => setSyncEntry(null)}
        />
      )}

      {showCreate && (
        <NewCardPlaceModal
          universes={universes}
          worlds={worlds}
          universeId={universeFilter}
          used={cardBodies}
          onClose={() => setShowCreate(false)}
          onPick={(w) => { setShowCreate(false); setNewOn(w); }}
        />
      )}

      {newOn && (
        <LoreEntryEditor
          worldId={newOn.id}
          universeId={newOn.universe_id}
          onClose={() => setNewOn(null)}
          onSave={() => { setNewOn(null); loadData(); }}
        />
      )}

      {editing && (
        <LoreEntryEditor
          entry={editing}
          worldId={editing.world_id}
          universeId={editing.universe_id}
          onClose={() => setEditing(null)}
          onSave={() => { setEditing(null); loadData(); }}
        />
      )}

      {sharing && <ShareCardsDialog entries={entries.filter((e) => selectedIds.has(e.id))} onClose={() => setSharing(false)} />}

      {showBulkMigrate && (
        <BulkMigrateModal
          entries={filtered.filter(e => selectedIds.has(e.id))}
          universes={universes}
          worlds={worlds}
          onClose={() => setShowBulkMigrate(false)}
          onCompleted={() => { setShowBulkMigrate(false); setSelectedIds(new Set()); loadData(); }}
        />
      )}
    </div>
  );
}