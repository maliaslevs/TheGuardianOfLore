import LoadingTale from '@/components/LoadingTale';
import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { Copy, Search, Plus, Sparkles, Languages, Trash2 } from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { deleteLanguage } from '@/lib/deleteLanguage';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import LanguageCard from '@/components/LanguageCard';
import CreateLanguageModal from '@/components/CreateLanguageModal';
import useMultiSelect, { isSelectClick } from '@/hooks/useMultiSelect';
import SelectBox from '@/components/SelectBox';
import SelectionBar from '@/components/SelectionBar';
import { confirmDialog } from '@/lib/dialogs';
import { toast } from '@/components/ui/use-toast';
import SyncLanguageModal from '@/components/SyncLanguageModal';
import { CardAction } from '@/components/LoreCard';
import useLongList from '@/hooks/useLongList';
import UniverseFrame, { FrameSearch, FrameLoading, FrameEmpty } from '@/components/universe/UniverseFrame';

// The languages of every universe, or (with `lib`, see UniverseLibrary) of one
// universe, laid out like its planets' pages.
export default function LanguageLibrary({ universes, worlds, theme, universeId = '', lib = null }) {
  const [languages, setLanguages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [syncLang, setSyncLang] = useState(null);
  const [deletingLang, setDeletingLang] = useState(null);
  const sel = useMultiSelect();
  const navigate = useNavigate();
  const go = (id) => { if (lib) navigate(`/language/${id}`); else window.location.href = `/language/${id}`; };

  useEffect(() => { loadLanguages(); }, []);

  const loadLanguages = async () => {
    try {
      const all = await fetchAll(base44.entities.Language, lib ? { universe_id: universeId } : null, '-updated_date');
      setLanguages(all);
    } catch (err) { console.error(err); toast({ title: 'The languages could not be loaded', description: 'They are safe. Check your connection and reload the page.', variant: 'destructive' }); }
    setLoading(false);
  };

  const deleteSelected = async () => {
    const list = languages.filter((l) => sel.has(l.id));
    if (!list.length || !(await confirmDialog({ title: `Delete ${list.length} language${list.length === 1 ? '' : 's'}?`, message: 'Their words, affixes, writing systems and fonts are deleted too. This cannot be undone.', danger: true }))) return;
    for (const l of list) await deleteLanguage(l.id).catch((err) => console.error(err));
    setLanguages((prev) => prev.filter((l) => !sel.has(l.id)));
    sel.clear();
  };

  const universeName = (uid) => universes.find(u => u.id === uid)?.name || 'Unknown';
  const worldName = (wid) => worlds.find(w => w.id === wid)?.name || '';

  const filtered = useMemo(() => {
    const inUniverse = lib ? languages.filter(l => lib.here(l.world_id)) : universeId ? languages.filter(l => l.universe_id === universeId) : languages;
    if (!search.trim()) return inUniverse;
    const q = search.toLowerCase();
    return inUniverse.filter(l =>
      l.name?.toLowerCase().includes(q) || l.description?.toLowerCase().includes(q)
    );
  }, [languages, search, universeId, lib?.planet]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useLongList(loading ? null : filtered, `${universeId}:languages:${lib?.planet}:${search}`);

  const grouped = useMemo(() => {
    if (!filtered.length) return [];
    const map = {};
    filtered.forEach(l => {
      const uid = l.universe_id || '__unknown__';
      if (!map[uid]) map[uid] = { universe: universes.find(u => u.id === uid), languages: [] };
      map[uid].languages.push(l);
    });
    return Object.values(map);
  }, [filtered, universes]);

  const selection = (
    <SelectionBar count={sel.count} total={filtered.length} noun="language" onSelectAll={() => sel.selectAll(filtered.map((l) => l.id))} onClear={sel.clear}>
      <Button size="sm" variant="destructive" className="gap-1.5" onClick={deleteSelected}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
    </SelectionBar>
  );
  const openLanguage = (lang, e) => { if (sel.count > 0 || isSelectClick(e)) sel.toggle(lang.id, e, filtered.map((l) => l.id)); else go(lang.id); };
  const dialogs = (
    <>
      {deletingLang && (
        <ConfirmDialog title={`Delete ${deletingLang.name}?`}
          message="Its words, affixes, writing systems and fonts are deleted too. This cannot be undone."
          onCancel={() => setDeletingLang(null)}
          onConfirm={async () => {
            await deleteLanguage(deletingLang.id);
            setLanguages(prev => prev.filter(l => l.id !== deletingLang.id));
            setDeletingLang(null);
          }} />
      )}

      {showCreate && (
        <CreateLanguageModal
          universes={lib ? [lib.universe] : universes}
          worlds={worlds}
          startWorld={lib && lib.planet !== 'none' ? lib.planet : ''}
          onClose={() => setShowCreate(false)}
          onCreated={(id) => { setShowCreate(false); go(id); }}
        />
      )}

      {syncLang && (
        <SyncLanguageModal
          language={syncLang}
          universes={universes}
          worlds={worlds}
          onClose={() => setSyncLang(null)}
          onSynced={() => { setSyncLang(null); loadLanguages(); }}
        />
      )}
    </>
  );

  if (lib) {
    return (
      <UniverseFrame lib={lib} count={loading ? '' : `${filtered.length} language${filtered.length === 1 ? '' : 's'}`} counts={loading ? null : lib.count(languages)} scroll={list.scroll}
        tools={<>
          <FrameSearch value={search} onChange={setSearch} placeholder="Search languages..." />
          <Button onClick={() => setShowCreate(true)} className="gap-2"><Plus className="h-4 w-4" /> New Language</Button>
        </>}>
        {selection}
        {loading ? <FrameLoading /> : !filtered.length ? (
          <FrameEmpty icon={Languages}>{languages.length ? 'No languages match.' : 'No languages yet. Create your first constructed language to get started.'}</FrameEmpty>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.shown.map((lang) => (
              <div key={lang.id} className="group relative rounded-2xl" style={sel.has(lang.id) ? { boxShadow: '0 0 0 2px hsl(var(--primary))' } : undefined}>
                <SelectBox checked={sel.has(lang.id)} show={sel.count > 0} onToggle={(e) => sel.toggle(lang.id, e, filtered.map((l) => l.id))} />
                <LanguageCard language={lang} universeName={null} worldName={lib.planet && lib.planet !== 'none' ? '' : lib.placeName(lang.world_id)} onClick={(e) => openLanguage(lang, e)} />
                {!sel.count && (
                  <div className="absolute right-2 top-2 z-10 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                    <CardAction icon={Copy} title="Copy this language to another universe or planet" onClick={() => setSyncLang(lang)} />
                    <CardAction icon={Trash2} title="Delete language" danger onClick={() => setDeletingLang(lang)} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {list.more}
        {dialogs}
      </UniverseFrame>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search languages..." className="pl-9" />
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2 shrink-0">
          <Plus className="h-4 w-4" /> New Language
        </Button>
      </div>

      {selection}

      {loading ? (
        <div className="flex items-center justify-center py-32">
          <LoadingTale />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-32" style={{ borderColor: 'hsl(var(--border))' }}>
          <Languages className="mb-4 h-16 w-16 opacity-20" />
          <h2 className="text-xl font-semibold" style={{ color: 'hsl(var(--muted-foreground))' }}>No languages yet</h2>
          <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Create your first constructed language to get started.</p>
        </div>
      ) : (
        <div className="space-y-10">
          {grouped.map(group => (
            <section key={group.universe?.id || '__unknown__'}>
              <div className="mb-4 flex items-center gap-2">
                <Sparkles className="h-4 w-4 opacity-50" style={{ color: theme?.accent }} />
                <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>
                  {group.universe?.name || 'Multiversal Archive'}
                </h2>
                <span className="rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                  {group.languages.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {group.languages.map(lang => (
                  <div key={lang.id} className="group relative rounded-xl" style={sel.has(lang.id) ? { boxShadow: '0 0 0 2px hsl(var(--primary))' } : undefined}>
                    <SelectBox checked={sel.has(lang.id)} show={sel.count > 0} onToggle={(e) => sel.toggle(lang.id, e, filtered.map((l) => l.id))} />
                    <LanguageCard
                      language={lang}
                      universeName={universeName(lang.universe_id)}
                      worldName={worldName(lang.world_id)}
                      onClick={(e) => openLanguage(lang, e)}
                    />
                    <button
                      onClick={(e) => { e.stopPropagation(); setSyncLang(lang); }} title="Copy this language to another universe or planet"
                      className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium backdrop-blur-md transition-colors hover:opacity-90"
                      style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}
                    >
                      <Copy className="h-3 w-3" /> Copy to…
                    </button>
                    <button title="Delete language"
                      onClick={(e) => { e.stopPropagation(); setDeletingLang(lang); }}
                      className="absolute bottom-2 right-2 z-10 rounded-lg p-1.5 hover:bg-[hsl(var(--muted))]"
                      style={{ color: 'hsl(var(--destructive))' }}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {dialogs}
    </div>
  );
}
