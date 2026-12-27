import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Plus, PenTool, Type, Eye, Download, ExternalLink, ChevronRight, Brush } from 'lucide-react';
import FontCreator from './FontCreator';
import { Button } from '@/components/ui/button';
import WritingSystemEditor from './WritingSystemEditor';
import CharacterManager from './CharacterManager';
import FontManager from './FontManager';
import FontPreview from './FontPreview';
import FontTemplateExport from './FontTemplateExport';
import FontResources from './FontResources';
import { useConlangFont } from '@/lib/useConlangFont';
import { confirmDelete } from '@/lib/dialogs';

const SUB_TABS = [
  { key: 'characters', label: 'Glyphs', icon: Type },
  { key: 'creator', label: 'Font Creator', icon: Brush },
  { key: 'fonts', label: 'Fonts', icon: PenTool },
  { key: 'preview', label: 'Preview', icon: Eye },
  { key: 'export', label: 'Export', icon: Download },
  { key: 'resources', label: 'Resources', icon: ExternalLink },
];

export default function WritingSystemPanel({ languageId, language, universeId, worldId, lexemes }) {
  const [writingSystems, setWritingSystems] = useState([]);
  const [activeWSId, setActiveWSId] = useState(null);
  const [characters, setCharacters] = useState([]);
  const [fonts, setFonts] = useState([]);
  const [subTab, setSubTab] = useState('characters');
  const [showEditor, setShowEditor] = useState(false);
  const [editingWS, setEditingWS] = useState(null);
  const [loading, setLoading] = useState(true);

  const activeWS = writingSystems.find(ws => ws.id === activeWSId);
  const defaultFont = fonts.find(f => f.is_default) || fonts[0] || null;
  const activeFontFamily = useConlangFont(defaultFont);

  useEffect(() => {
    if (!languageId) return;
    loadWritingSystems();
  }, [languageId]);

  useEffect(() => {
    if (!activeWSId) {
      setCharacters([]);
      setFonts([]);
      return;
    }
    loadCharacters();
    loadFonts();
  }, [activeWSId]);

  const loadWritingSystems = async () => {
    try {
      const list = await base44.entities.WritingSystem.filter({ language_id: languageId });
      setWritingSystems(list);
      if (list.length > 0 && !activeWSId) setActiveWSId(list[0].id);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const loadCharacters = async () => {
    try {
      const list = await base44.entities.WritingCharacter.filter({ writing_system_id: activeWSId });
      list.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
      setCharacters(list);
    } catch (err) { console.error(err); }
  };

  const loadFonts = async () => {
    try {
      const list = await base44.entities.ConlangFont.filter({ writing_system_id: activeWSId });
      setFonts(list);
    } catch (err) { console.error(err); }
  };

  const saveWS = async (data) => {
    const payload = { ...data, language_id: languageId, universe_id: universeId, world_id: worldId || '' };
    if (editingWS?.id) {
      const updated = await base44.entities.WritingSystem.update(editingWS.id, payload);
      setWritingSystems(prev => prev.map(ws => ws.id === editingWS.id ? updated : ws));
    } else {
      const created = await base44.entities.WritingSystem.create(payload);
      setWritingSystems(prev => [...prev, created]);
      setActiveWSId(created.id);
    }
    setShowEditor(false);
    setEditingWS(null);
  };

  const deleteWS = async (id) => {
    const of = { writing_system_id: id };
    const [glyphs, files] = await Promise.all([base44.entities.WritingCharacter.filter(of), base44.entities.ConlangFont.filter(of)]);
    const with_ = [glyphs.length && `${glyphs.length} character${glyphs.length === 1 ? '' : 's'}`, files.length && `${files.length} font${files.length === 1 ? '' : 's'}`].filter(Boolean).join(' and ');
    if (!(await confirmDelete(`the writing system “${writingSystems.find(ws => ws.id === id)?.name || ''}”`, `${with_ ? `Its ${with_} ${glyphs.length + files.length === 1 ? 'is' : 'are'} deleted too. ` : ''}This cannot be undone.`))) return;
    for (const g of glyphs) await base44.entities.WritingCharacter.delete(g.id);
    for (const x of files) await base44.entities.ConlangFont.delete(x.id);
    await base44.entities.WritingSystem.delete(id);
    setWritingSystems(prev => prev.filter(ws => ws.id !== id));
    if (activeWSId === id) setActiveWSId(writingSystems.find(ws => ws.id !== id)?.id || null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-current border-t-transparent opacity-30" />
      </div>
    );
  }

  if (writingSystems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <PenTool className="mb-4 h-16 w-16 opacity-20" />
        <h2 className="text-xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>No Writing Systems</h2>
        <p className="mt-2 max-w-md text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Create a writing system to design custom alphabets, syllabaries, abjads, or logographies for your conlang.
        </p>
        <Button onClick={() => { setEditingWS(null); setShowEditor(true); }} className="mt-6 gap-2">
          <Plus className="h-4 w-4" /> Create Writing System
        </Button>
        {showEditor && <WritingSystemEditor onSave={saveWS} onClose={() => setShowEditor(false)} existing={editingWS} />}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select
          value={activeWSId || ''}
          onChange={e => setActiveWSId(e.target.value)}
          className="rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
        >
          {writingSystems.map(ws => <option key={ws.id} value={ws.id}>{ws.name}</option>)}
        </select>
        <Button variant="outline" size="sm" onClick={() => { setEditingWS(activeWS); setShowEditor(true); }} className="gap-2">
          <PenTool className="h-3.5 w-3.5" /> Edit
        </Button>
        <Button variant="ghost" size="sm" onClick={() => { setEditingWS(null); setShowEditor(true); }} className="gap-2">
          <Plus className="h-3.5 w-3.5" /> New
        </Button>
        <Button variant="ghost" size="sm" onClick={() => deleteWS(activeWS?.id)} className="gap-2 text-destructive">
          Delete
        </Button>
        {defaultFont && (
          <span className="ml-auto text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Font: <span className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>{defaultFont.name}</span>
          </span>
        )}
      </div>

      {activeWS && (
        <div className="mb-4 flex items-center gap-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
          <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
            {activeWS.script_type}
          </span>
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {activeWS.writing_direction === 'ltr' ? 'Left-to-Right' : activeWS.writing_direction === 'rtl' ? 'Right-to-Left' : activeWS.writing_direction === 'ttb' ? 'Top-to-Bottom' : 'Bottom-to-Top'}
          </span>
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>·</span>
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{characters.length} glyphs</span>
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>·</span>
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{fonts.length} fonts</span>
        </div>
      )}

      <div className="mb-4 inline-flex rounded-lg border p-1" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
        {SUB_TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setSubTab(key)} className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
            style={subTab === key ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {activeWS && subTab === 'characters' && (
        <CharacterManager writingSystemId={activeWS.id} characters={characters} setCharacters={setCharacters} activeFontFamily={activeFontFamily} writingDirection={activeWS.writing_direction} />
      )}
      {activeWS && subTab === 'creator' && (
        <FontCreator writingSystemId={activeWS.id} characters={characters} setCharacters={setCharacters} />
      )}
      {activeWS && subTab === 'fonts' && (
        <FontManager writingSystemId={activeWS.id} languageId={languageId} fonts={fonts} setFonts={setFonts} />
      )}
      {activeWS && subTab === 'preview' && (
        <FontPreview characters={characters} lexemes={lexemes} language={language} activeFontFamily={activeFontFamily} writingDirection={activeWS.writing_direction} writingSystem={activeWS} />
      )}
      {activeWS && subTab === 'export' && (
        <FontTemplateExport characters={characters} writingSystem={activeWS} />
      )}
      {subTab === 'resources' && <FontResources />}

      {showEditor && <WritingSystemEditor onSave={saveWS} onClose={() => setShowEditor(false)} existing={editingWS} />}
    </div>
  );
}