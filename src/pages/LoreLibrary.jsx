import LoadingTale from '@/components/LoadingTale';
import ToolMenu from '@/components/ui/tool-menu';
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { useParams, Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import LoreCard from '@/components/LoreCard';
import LoreEntryEditor from '@/components/LoreEntryEditor';
import SpeciesTreeView from '@/components/SpeciesTreeView';
import { Globe2, BookOpen, Plus, Search, LayoutGrid, List, ScrollText, Church, Leaf, Network, GitBranch, Layers, Wand2, Share2, Check, Users, Sun, CheckSquare, LayoutDashboard, UtensilsCrossed, Sparkles, FileInput, ChevronDown } from 'lucide-react';
import FamilyBoard from '@/components/family/FamilyBoard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import ImportLoreModal from '@/components/ImportLoreModal';
import BookImportModal from '@/components/BookImportModal';
import LoreLibrarian from '@/components/LoreLibrarian';
import RelationshipMap from '@/components/RelationshipMap';
import useLoreCategories, { matchesCategory } from '@/hooks/useLoreCategories';
import CustomCategoryChips from '@/components/lore/CustomCategoryChips';
import { syncTimelineToLore } from '@/lib/timelineLoreSync';
import useLoreDateContext from '@/hooks/useLoreDateContext';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/use-toast';
import LoreExportBar from '@/components/lore/LoreExportBar';
import { exportLoreEntries } from '@/lib/worldExport';
import { deleteLoreCards } from '@/lib/loreDelete';
import { useAIEnabled } from '@/lib/aiSettings';
import PortalLoreStrip from '@/components/lore/PortalLoreStrip';
import CardThumb from '@/components/lore/CardThumb';
import useMultiSelect, { isSelectClick } from '@/hooks/useMultiSelect';
import SelectBox from '@/components/SelectBox';
import BulkMigrateModal from '@/components/BulkMigrateModal';
import { spreadReligions } from '@/lib/universeReligions';

const CATEGORIES = [
  { id: 'all', label: 'All', icon: BookOpen },
  { id: 'character', label: 'Characters', icon: BookOpen },
  { id: 'location', label: 'Locations', icon: BookOpen },
  { id: 'faction', label: 'Factions', icon: BookOpen },
  { id: 'artifact', label: 'Artifacts', icon: BookOpen },
  { id: 'event', label: 'History & Events', icon: ScrollText },
  { id: 'religion', label: 'Religion', icon: Church },
  { id: 'deity', label: 'Deities', icon: Sun },
  { id: 'species', label: 'Species', icon: Leaf },
  { id: 'magic_system', label: 'Magic Systems', icon: Wand2 },
  { id: 'recipe', label: 'Food Recipes', icon: UtensilsCrossed },
  { id: 'spell', label: 'Spell & Ritual Recipes', icon: Sparkles },
];

export default function LoreLibrary() {
  const aiEnabled = useAIEnabled();
  const { id } = useParams();
  const [world, setWorld] = useState(null);
  const [universe, setUniverse] = useState(null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [editEntry, setEditEntry] = useState(null);
  // Section, search and view live in the address, so coming back (e.g. after
  // closing a card) returns to the same section as you left it.
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '';
  const activeCategory = params.get('cat') || 'all';
  const setParam = (k, v, dflt) => setParams((p) => { const n = new URLSearchParams(p); if (!v || v === dflt) n.delete(k); else n.set(k, v); return n; }, { replace: true });
  const setSearch = (v) => setParam('q', v, '');
  const setActiveCategory = (v) => setParam('cat', v, 'all');
  const loreCats = useLoreCategories(entries);
  const viewMode = params.get('view') || 'grid';
  const setViewMode = (v) => setParam('view', v, 'grid');
  const [showImport, setShowImport] = useState(false);
  const [showBookImport, setShowBookImport] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const sel = useMultiSelect();
  const selectedIds = sel.selected;
  const setSelectedIds = sel.setSelected;
  const [migrating, setMigrating] = useState(null); // { universes, worlds } while copying the selection
  const { setThemeName, setCustomAccent } = useTheme();
  const themeApi = useTheme();

  const { resolve } = useLoreDateContext(world?.universe_id, id);
  const { calendar, eras } = resolve(id);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const w = await base44.entities.World.get(id);
      setWorld(w);
      const u = await base44.entities.Universe.get(w.universe_id);
      setUniverse(u);
      applyWorldTheme(themeApi, w, u);
      await syncTimelineToLore(w);
      // Religions are universe-wide: bring in any made on other planets.
      await spreadReligions(w.universe_id).catch((err) => console.error(err));
      const e = await base44.entities.LoreEntry.filter({ world_id: id }, '-created_date');
      setEntries(e);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const reloadEntries = async () => {
    const e = await base44.entities.LoreEntry.filter({ world_id: id }, '-created_date');
    setEntries(e);
  };

  const handleDuplicate = async (entry) => {
    const { id: _id, created_date, updated_date, created_by_id, title, ...rest } = entry;
    const copy = await base44.entities.LoreEntry.create({
      ...rest,
      title: `${title} (Copy)`,
    });
    setEntries(prev => [copy, ...prev]);
  };

  // New entries start in the category selected on the left.
  const newEntryDefaults = activeCategory === 'all' ? null
    : activeCategory.startsWith('custom:') ? { category: 'custom', custom_category: activeCategory.slice(7) }
    : { category: activeCategory };

  const filtered = entries.filter(e => {
    const matchCat = matchesCategory(e, activeCategory);
    const matchSearch = !search || e.title.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  // select a card (Shift-click selects a range in the order shown)
  const toggleSelected = (entryId, ev) => { setSelectMode(true); sel.toggle(entryId, ev, filtered.map((x) => x.id)); };
  const openMigrate = async () => {
    const [universes, worlds] = await Promise.all([base44.entities.Universe.list('-created_date').catch(() => []), base44.entities.World.list().catch(() => [])]);
    setMigrating({ universes, worlds });
  };
  const startSelect = () => { setSelectMode(true); if (viewMode !== 'grid' && viewMode !== 'list') setViewMode('grid'); };
  const cancelSelect = () => { setSelectMode(false); setSelectedIds(new Set()); };
  // Deleting selected cards (after confirming): their timeline events go too, and
  // map pins and kingdom borders that opened them are unlinked.
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const handleDeleteSelected = async () => {
    const ids = [...selectedIds];
    setDeleting(true);
    try {
      const done = await deleteLoreCards(entries.filter((e) => ids.includes(e.id)));
      const gone = new Set(done);
      const failed = ids.length - done.length;
      setEntries((prev) => prev.filter((x) => !gone.has(x.id)));
      setSelectedIds(new Set());
      toast({
        title: `Deleted ${gone.size} card${gone.size === 1 ? '' : 's'}`,
        description: failed ? `${failed} could not be deleted. Try again.` : 'Their pins and borders were removed from every map too.',
        ...(failed ? { variant: 'destructive' } : {}),
      });
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
      cancelSelect();
    }
  };
  const handleExportSelected = () => {
    exportLoreEntries(world, entries.filter(e => selectedIds.has(e.id)));
    cancelSelect();
  };
  const navigate = useNavigate();
  // ⌘/Ctrl- or Shift-click selects instead of opening
  const openEntry = (e, ev) => (selectMode || isSelectClick(ev) ? toggleSelected(e.id, ev) : navigate(`/world/${id}/lore/${e.id}`));

  // Name this page for back arrows ("← Characters · Lore Library"), and keep
  // the scroll position per section so returning lands where you were.
  const location = useLocation();
  const catLabel = CATEGORIES.find((c) => c.id === activeCategory)?.label
    || (activeCategory.startsWith('custom:') ? activeCategory.slice(7) : null);
  usePageLabel(activeCategory === 'all' || !catLabel ? 'Lore Library' : `${catLabel} · Lore Library`);
  const mainRef = useRef(null);
  const scrollKey = `lorescroll:${location.pathname}?${params.toString()}`;
  const scrollTimer = useRef(null);
  const saveScroll = () => {
    clearTimeout(scrollTimer.current);
    const top = mainRef.current?.scrollTop || 0;
    scrollTimer.current = setTimeout(() => { try { sessionStorage.setItem(scrollKey, String(top)); } catch { /* storage unavailable */ } }, 120);
  };
  useLayoutEffect(() => {
    if (loading || !mainRef.current) return;
    let top = 0;
    try { top = Number(sessionStorage.getItem(scrollKey) || 0); } catch { top = 0; }
    mainRef.current.scrollTop = top;
  }, [loading, scrollKey]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingTale />
      </div>
    );
  }

  return (
    <div className="flex h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 px-5 py-5 border-b" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 overflow-y-auto p-4">
          <BackLink fallback={`/world/${id}`} fallbackLabel={world?.name} />
          <h2 className="mt-1 mb-4 font-bold" style={{ color: 'hsl(var(--foreground))' }}>Lore Library</h2>

          <h3 className="mb-2 text-xs uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--foreground))' }}>Categories</h3>
          <div className="space-y-1">
            {CATEGORIES.map(cat => {
              const count = cat.id === 'all' ? entries.length : entries.filter(e => matchesCategory(e, cat.id)).length;
              return (
                <button key={cat.id} onClick={() => setActiveCategory(cat.id)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm"
                  style={activeCategory === cat.id ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--sidebar-foreground))' }}>
                  <span className="flex items-center gap-2"><cat.icon className="h-4 w-4" /> {cat.label}</span>
                  <span className="text-xs opacity-60">{count}</span>
                </button>
              );
            })}
            <CustomCategoryChips variant="list" cats={loreCats} active={activeCategory} onSelect={setActiveCategory} />
          </div>

          <h3 className="mb-2 mt-5 text-xs uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--foreground))' }}>Arrange</h3>
          <Link to={`/world/${id}/boards`} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <LayoutDashboard className="h-4 w-4" /> Boards
          </Link>
        </div>
        <SidebarRailToggle />
      </aside>

      <main ref={mainRef} onScroll={saveScroll} className="flex-1 ml-60 overflow-y-auto">
        <div className="mx-auto max-w-6xl p-8">
          <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="whitespace-nowrap text-3xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>Lore Library</h1>
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{filtered.length} entries</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {aiEnabled && <LoreLibrarian worldId={id} universeId={world?.universe_id} worldName={world?.name} entries={entries} onEntryPulled={loadData} />}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
                <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search entries..." className="pl-9 w-56" />
              </div>
              <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
                <button onClick={() => setViewMode('grid')} title="Cards" aria-label="Cards" aria-pressed={viewMode === 'grid'} className="rounded-md p-1.5" style={viewMode === 'grid' ? { background: 'hsl(var(--card))' } : {}}>
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button onClick={() => setViewMode('list')} title="List" aria-label="List" aria-pressed={viewMode === 'list'} className="rounded-md p-1.5" style={viewMode === 'list' ? { background: 'hsl(var(--card))' } : {}}>
                  <List className="h-4 w-4" />
                </button>
                <button onClick={() => setViewMode('tree')} title="Family tree of species" aria-label="Family tree of species" aria-pressed={viewMode === 'tree'} className="rounded-md p-1.5" style={viewMode === 'tree' ? { background: 'hsl(var(--card))' } : {}}>
                  <GitBranch className="h-4 w-4" />
                </button>
                <button onClick={() => setViewMode('map')} title="Map of relationships" aria-label="Map of relationships" aria-pressed={viewMode === 'map'} className="rounded-md p-1.5" style={viewMode === 'map' ? { background: 'hsl(var(--card))' } : {}}>
                  <Share2 className="h-4 w-4" />
                </button>
                <button onClick={() => setViewMode('family')} title="Family boards" aria-label="Family boards" aria-pressed={viewMode === 'family'} className="rounded-md p-1.5" style={viewMode === 'family' ? { background: 'hsl(var(--card))' } : {}}>
                  <Users className="h-4 w-4" />
                </button>
              </div>
              <Button variant="outline" onClick={startSelect} disabled={selectMode || entries.length === 0} className="gap-2">
                <CheckSquare className="h-4 w-4" /> Select
              </Button>
              <ToolMenu align="end" trigger={<Button variant="outline" className="gap-2"><FileInput className="h-4 w-4" /> Bring in <ChevronDown className="h-3 w-3 opacity-60" /></Button>} items={[
                { label: 'From files', hint: 'Cards you already have in Word, Google Docs, Pages, Notion or Obsidian, using a template', icon: FileInput, run: () => navigate(`/world/${id}/settings/files`) },
                aiEnabled && { label: 'From a book', hint: 'Find the characters, places and more in a manuscript', icon: BookOpen, run: () => setShowBookImport(true) },
                { label: 'From your other worlds', hint: 'Browse the Multiversal library', icon: Layers, run: () => setShowImport(true) },
              ]} />
              <Button variant="outline" onClick={() => navigate(`/world/${id}/taxonomy`)} className="gap-2">
                <Network className="h-4 w-4" /> Taxonomy
              </Button>
              <Button onClick={() => { setEditEntry(newEntryDefaults); setShowEditor(true); }} className="gap-2">
                <Plus className="h-4 w-4" /> New Entry
              </Button>
            </div>
          </header>

          {selectMode && (
            <LoreExportBar
              selectedCount={selectedIds.size}
              visibleCount={filtered.length}
              onSelectAll={() => setSelectedIds(prev => new Set([...prev, ...filtered.map(e => e.id)]))}
              onClear={() => setSelectedIds(new Set())}
              onExport={handleExportSelected}
              onDelete={() => setConfirmDelete(true)}
              onMigrate={openMigrate}
              onCancel={cancelSelect}
            />
          )}
          <AlertDialog open={confirmDelete} onOpenChange={(o) => { if (!deleting) setConfirmDelete(o); }}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {selectedIds.size} lore card{selectedIds.size === 1 ? '' : 's'}?</AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div>
                    <p>This permanently deletes these cards and can't be undone:</p>
                    <ul className="mt-2 max-h-40 list-disc overflow-y-auto pl-5 text-sm">
                      {entries.filter((e) => selectedIds.has(e.id)).slice(0, 25).map((e) => <li key={e.id}>{e.title}</li>)}
                      {selectedIds.size > 25 && <li>…and {selectedIds.size - 25} more</li>}
                    </ul>
                    <p className="mt-2">Their map pins and kingdom borders are removed from every map and era too, along with their cards on boards.</p>
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={(ev) => { ev.preventDefault(); handleDeleteSelected(); }} disabled={deleting}
                  className="bg-red-600 text-white hover:bg-red-700">
                  {deleting ? 'Deleting…' : `Delete ${selectedIds.size}`}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {viewMode === 'grid' && !search && <PortalLoreStrip worldId={id} />}

          {viewMode === 'map' ? (
            <RelationshipMap
              worldId={id}
              universeId={world?.universe_id}
              entries={filtered}
              onEntryClick={(e) => { setEditEntry(e); setShowEditor(true); }}
            />
          ) : viewMode === 'family' ? (
            <FamilyBoard world={world} entries={entries} onEntriesChanged={reloadEntries} onEntryClick={(e) => { setEditEntry(e); setShowEditor(true); }} />
          ) : viewMode === 'tree' ? (
            <SpeciesTreeView entries={entries} onEntryClick={(e) => { setEditEntry(e); setShowEditor(true); }} />
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24" style={{ borderColor: 'hsl(var(--border))' }}>
              <BookOpen className="mb-4 h-12 w-12 opacity-20" />
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No entries yet. Create your first lore entry to get started.</p>
              <Button onClick={() => { setEditEntry(newEntryDefaults); setShowEditor(true); }} className="mt-4 gap-2">
                <Plus className="h-4 w-4" /> Create Entry
              </Button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map(e => (
                <LoreCard key={e.id} entry={e} onClick={(ev) => openEntry(e, ev)} onSelect={(ev) => toggleSelected(e.id, ev)} onDuplicate={handleDuplicate} calendar={calendar} eras={eras} resolveDate={resolve} selected={selectMode ? selectedIds.has(e.id) : undefined} />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map(e => selectMode ? (
                <button key={e.id} type="button" onClick={(ev) => toggleSelected(e.id, ev)} className="flex w-full items-center gap-4 rounded-lg border p-3 text-left hover:bg-[hsl(var(--muted))]"
                  style={{ borderColor: selectedIds.has(e.id) ? 'hsl(var(--primary))' : 'hsl(var(--border))' }}>
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border-2" style={{ borderColor: 'hsl(var(--primary))', background: selectedIds.has(e.id) ? 'hsl(var(--primary))' : 'transparent' }}>
                    {selectedIds.has(e.id) && <Check className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary-foreground))' }} />}
                  </span>
                  <div className="flex-1">
                    <h3 className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>{e.title}</h3>
                    <span className="text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{e.custom_category || e.category}</span>
                  </div>
                </button>
              ) : (
                <Link key={e.id} to={`/world/${id}/lore/${e.id}`} onClick={(ev) => { if (isSelectClick(ev)) { ev.preventDefault(); toggleSelected(e.id, ev); } }}
                  className="group relative flex items-center gap-4 rounded-lg border p-3 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
                  <SelectBox checked={false} onToggle={(ev) => toggleSelected(e.id, ev)} className="right-3 top-1/2 -translate-y-1/2" />
                  <CardThumb entry={e} className="h-12 w-12 rounded-lg" />
                  <div className="flex-1">
                    <h3 className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>{e.title}</h3>
                    <span className="text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{e.custom_category || e.category}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>

      {migrating && (
        <BulkMigrateModal
          entries={entries.filter((e) => selectedIds.has(e.id))}
          universes={migrating.universes}
          worlds={migrating.worlds}
          onClose={() => setMigrating(null)}
          onCompleted={() => { setMigrating(null); cancelSelect(); }}
        />
      )}

      {showEditor && (
        <LoreEntryEditor
          entry={editEntry}
          worldId={id}
          universeId={world?.universe_id}
          onClose={() => setShowEditor(false)}
          onSave={() => { setShowEditor(false); loadData(); }}
        />
      )}

      {showImport && (
        <ImportLoreModal
          currentWorldId={id}
          currentUniverseId={world?.universe_id}
          onClose={() => setShowImport(false)}
          onImported={() => { setShowImport(false); loadData(); }}
        />
      )}

      {showBookImport && (
        <BookImportModal
          universeId={world?.universe_id}
          worlds={world ? [world] : []}
          onClose={() => setShowBookImport(false)}
          onImported={loadData}
        />
      )}
    </div>
  );
}