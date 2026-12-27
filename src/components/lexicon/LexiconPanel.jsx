import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, Search, X, ChevronDown, ChevronRight, Download, BookOpen, Wand2, Dices, Crown, GitBranch, ArrowUpDown, ArrowUp as ArrowUpAsc, ArrowDown } from 'lucide-react';
import SwadeshImportModal from '@/components/lexicon/SwadeshImportModal';
import WordGenerator from '@/components/lexicon/WordGenerator';
import LoreLinker from '@/components/lexicon/LoreLinker';
import DerivationBuilder from '@/components/lexicon/DerivationBuilder';
import DerivationLinker from '@/components/lexicon/DerivationLinker';
import WordFamilyTree from '@/components/lexicon/WordFamilyTree';
import SpeakButton from '@/components/lexicon/SpeakButton';
import NativeGlyph from '@/components/lexicon/NativeGlyph';
import PronunciationAudio from '@/components/lexicon/PronunciationAudio';
import DictateIpaButton from '@/components/lexicon/DictateIpaButton';
import { generateWords } from '@/lib/wordGenerator';
import { useConlangFont, getDirectionStyle } from '@/lib/useConlangFont';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { pronounce, rulesOf } from '@/lib/orthography';
import NameInput from '@/components/NameInput';
import { confirmDelete, confirmDialog } from '@/lib/dialogs';
import { toast } from '@/components/ui/use-toast';

const parseLinkedIds = (str) => {
  try {
    if (!str) return [];
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
};

export default function LexiconPanel({ language, languageId, universeId, worldId, lexemes, setLexemes, partsOfSpeech, onUpdatePOS, affixes }) {
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [showPOS, setShowPOS] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showSwadesh, setShowSwadesh] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);
  const [showDerivation, setShowDerivation] = useState(false);
  const [derivationParent, setDerivationParent] = useState(null);
  const [loreMap, setLoreMap] = useState({});
  const [writingSystems, setWritingSystems] = useState([]);
  const [activeWSId, setActiveWSId] = useState(null);
  const [fonts, setFonts] = useState([]);
  const [glyphChars, setGlyphChars] = useState([]);
  const [displayMode, setDisplayMode] = useState('both');
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const SortIcon = ({ column }) => {
    if (sortKey !== column) return <ArrowUpDown className="ml-1 inline h-3 w-3 opacity-40" />;
    return sortDir === 'asc'
      ? <ArrowUpAsc className="ml-1 inline h-3 w-3" />
      : <ArrowDown className="ml-1 inline h-3 w-3" />;
  };

  useEffect(() => {
    if (!languageId) return;
    base44.entities.WritingSystem.filter({ language_id: languageId }).then(list => {
      setWritingSystems(list);
      if (list.length > 0) setActiveWSId(list[0].id);
    }).catch(() => {});
  }, [languageId]);

  useEffect(() => {
    if (!activeWSId) { setFonts([]); return; }
    base44.entities.ConlangFont.filter({ writing_system_id: activeWSId }).then(setFonts).catch(() => {});
    base44.entities.WritingCharacter.filter({ writing_system_id: activeWSId }).then(setGlyphChars).catch(() => {});
  }, [activeWSId]);

  const activeWS = writingSystems.find(ws => ws.id === activeWSId);
  const hasGlyphs = useMemo(() => glyphChars.some((c) => c.strokes && c.transliteration), [glyphChars]);
  const defaultFont = fonts.find(f => f.is_default) || fonts[0] || null;
  const activeFontFamily = useConlangFont(defaultFont);
  const dirStyle = getDirectionStyle(activeWS?.writing_direction);

  useEffect(() => {
    if (!universeId) return;
    const ids = new Set();
    lexemes.forEach(l => parseLinkedIds(l.linked_lore_entry_ids).forEach(id => ids.add(id)));
    if (ids.size === 0) return;
    base44.entities.LoreEntry.filter({ universe_id: universeId })
      .then(entries => {
        const map = {};
        entries.forEach(e => { map[e.id] = e; });
        setLoreMap(map);
      })
      .catch(() => {});
  }, [lexemes, universeId]);

  // words whose part of speech is blank, or no longer on the list
  const noPart = (l) => !partsOfSpeech.some(p => p.name === l.part_of_speech);
  const filtered = useMemo(() => {
    let result = lexemes;
    if (posFilter === '') result = result.filter(noPart);
    else if (posFilter !== 'all') result = result.filter(l => l.part_of_speech === posFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(l =>
        l.word?.toLowerCase().includes(q) ||
        l.native_script?.toLowerCase().includes(q) ||
        l.romanization?.toLowerCase().includes(q) ||
        l.translation?.toLowerCase().includes(q) ||
        l.pronunciation?.toLowerCase().includes(q) ||
        l.definition?.toLowerCase().includes(q)
      );
    }
    if (sortKey) {
      result = [...result].sort((a, b) => {
        let va = a[sortKey] || '';
        let vb = b[sortKey] || '';
        if (sortKey === 'lore') {
          va = parseLinkedIds(a.linked_lore_entry_ids).length;
          vb = parseLinkedIds(b.linked_lore_entry_ids).length;
        }
        if (typeof va === 'string') va = va.toLowerCase();
        if (typeof vb === 'string') vb = vb.toLowerCase();
        if (va < vb) return sortDir === 'asc' ? -1 : 1;
        if (va > vb) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return result;
  }, [lexemes, search, posFilter, sortKey, sortDir, partsOfSpeech]);

  const posColor = (posName) => partsOfSpeech.find(p => p.name === posName)?.color || '#6B7280';
  const posGloss = (posName) => partsOfSpeech.find(p => p.name === posName)?.gloss || posName?.slice(0, 4);

  const startNew = () => setEditing({ word: '', translation: '', part_of_speech: partsOfSpeech[0]?.name || '', pronunciation: '', definition: '', etymology: '', origin: '', notes: '', linked_lore_entry_ids: '[]', native_script: '', romanization: '', is_root: false, parent_lexeme_id: '', root_lexeme_id: '', derivation_path: '[]', derivation_depth: 0 });

  const familyRoot = useMemo(() => {
    if (!editing) return null;
    if (editing.is_root) return editing;
    if (editing.root_lexeme_id) {
      const root = lexemes.find(l => l.id === editing.root_lexeme_id);
      if (root) return root;
    }
    if (editing.parent_lexeme_id) {
      const parent = lexemes.find(l => l.id === editing.parent_lexeme_id);
      if (parent) return parent;
    }
    const hasChildren = lexemes.some(l => l.parent_lexeme_id === editing.id);
    if (hasChildren) return editing;
    return null;
  }, [editing, lexemes]);

  const derivationPath = useMemo(() => {
    if (!editing?.derivation_path) return [];
    if (Array.isArray(editing.derivation_path)) return editing.derivation_path;
    try { return JSON.parse(editing.derivation_path); } catch { return []; }
  }, [editing]);

  const rules = useMemo(() => rulesOf(language), [language]);
  const saveLexeme = async () => {
    if (!editing.word.trim()) return;
    if (editing.is_root && !(await askRoot(lexemes.find(l => l.id === editing.id)))) return;
    setSaving(true);
    try {
      const payload = {
        word: editing.word, native_script: editing.native_script || '', romanization: editing.romanization || '', translation: editing.translation, part_of_speech: editing.part_of_speech,
        pronunciation: editing.pronunciation?.trim() || editing.id ? editing.pronunciation : pronounce(editing.word, rules), // a new word is said as it is spelled
        pronunciation_audio_url: editing.pronunciation_audio_url || '', pronunciation_audio_ipa: editing.pronunciation_audio_ipa || '',
        definition: editing.definition, etymology: editing.etymology, origin: editing.origin, notes: editing.notes,
        linked_lore_entry_ids: JSON.stringify(editing.linked_lore_entry_ids || []),
        is_root: editing.is_root || false,
        parent_lexeme_id: editing.is_root ? '' : (editing.parent_lexeme_id || ''),
        root_lexeme_id: editing.is_root ? '' : (editing.root_lexeme_id || ''),
        derivation_path: editing.is_root ? '[]' : (typeof editing.derivation_path === 'string' ? editing.derivation_path : JSON.stringify(editing.derivation_path || [])),
        derivation_depth: editing.is_root ? 0 : (editing.derivation_depth || 0),
      };
      if (editing.id) {
        const updated = await base44.entities.Lexeme.update(editing.id, payload);
        setLexemes(prev => prev.map(l => l.id === editing.id ? updated : l));
      } else {
        const created = await base44.entities.Lexeme.create({ ...payload, language_id: languageId });
        setLexemes(prev => [...prev, created]);
      }
      setEditing(null);
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  const deleteLexeme = async (id) => {
    const lex = lexemes.find(l => l.id === id), from = lexemes.filter(l => l.parent_lexeme_id === id).length;
    if (!(await confirmDelete(`“${lex?.word || 'this word'}”`, `${from ? `${from} ${from === 1 ? 'word comes' : 'words come'} from it and will stay, without a parent word.\n` : ''}This cannot be undone.`))) return;
    try {
      await base44.entities.Lexeme.delete(id);
      setLexemes(prev => prev.filter(l => l.id !== id));
    } catch (err) { console.error(err); }
  };

  const addPOS = () => { let name = 'New', n = 2; while (partsOfSpeech.some(p => p.name === name)) name = `New ${n++}`; onUpdatePOS([...partsOfSpeech, { name, gloss: 'new', color: '#6B7280' }]); };
  const updatePOS = (idx, field, value) => {
    const next = [...partsOfSpeech];
    next[idx] = { ...next[idx], [field]: value };
    onUpdatePOS(next);
  };
  const count = (n) => `${n} ${n === 1 ? 'word' : 'words'}`;
  // Moves the words marked with one part of speech to another ('' for none).
  const moveWords = async (from, to) => {
    const words = lexemes.filter(l => l.part_of_speech === from);
    for (let i = 0; i < words.length; i += 200) await base44.entities.Lexeme.bulkUpdate(words.slice(i, i + 200).map(l => ({ id: l.id, part_of_speech: to })));
    if (words.length) setLexemes(prev => prev.map(l => (l.part_of_speech === from ? { ...l, part_of_speech: to } : l)));
    if (posFilter === from) setPosFilter(to || 'all');
  };
  const renamePOS = async (idx, text) => {
    const was = partsOfSpeech[idx].name, name = text.trim();
    if (!name) return false;
    if (name === was) return true;
    if (partsOfSpeech.some((p, i) => i !== idx && p.name === name)) { toast({ title: `“${name}” is already a part of speech` }); return false; }
    try { await moveWords(was, name); } catch (err) { console.error(err); toast({ title: 'Not renamed', description: 'Please try again.', variant: 'destructive' }); return false; }
    updatePOS(idx, 'name', name);
    return true;
  };
  const removePOS = async (idx) => {
    const { name } = partsOfSpeech[idx], n = lexemes.filter(l => l.part_of_speech === name).length;
    if (!(await confirmDialog({ title: `Remove “${name}”?`, danger: true, confirmLabel: 'Remove',
      message: n ? `${count(n)} ${n === 1 ? 'is' : 'are'} marked “${name}”. ${n === 1 ? 'It stays' : 'They stay'} in the lexicon with no part of speech, and can be found under “No part of speech”.` : 'No words use it.' }))) return;
    try { await moveWords(name, ''); } catch (err) { console.error(err); toast({ title: 'Not removed', description: 'Please try again.', variant: 'destructive' }); return; }
    onUpdatePOS(partsOfSpeech.filter((_, i) => i !== idx));
  };

  const openLexeme = (lex) => setEditing({ ...lex, linked_lore_entry_ids: parseLinkedIds(lex.linked_lore_entry_ids) });

  // A root word comes from no other word, so its parent and affixes are cleared: ask when it has any.
  async function askRoot(lex) {
    if (!lex || lex.is_root) return true;
    let steps = []; try { steps = JSON.parse(lex.derivation_path || '[]'); } catch { /* none */ }
    if (!lex.parent_lexeme_id && !(Array.isArray(steps) && steps.length)) return true;
    const parent = lexemes.find(l => l.id === lex.parent_lexeme_id)?.word;
    return confirmDialog({ title: `Make “${lex.word}” a root word?`, danger: true, confirmLabel: 'Make it a root',
      message: `It is built from ${parent ? `“${parent}”` : 'another word'}. A root word has no parent, so that link and its affixes will be cleared. Words built from “${lex.word}” are not changed.` });
  }

  const toggleRoot = async (lex) => {
    const newIsRoot = !lex.is_root;
    if (newIsRoot && !(await askRoot(lex))) return;
    const payload = newIsRoot
      ? { is_root: true, parent_lexeme_id: '', root_lexeme_id: '', derivation_path: '[]', derivation_depth: 0 }
      : { is_root: false };
    try {
      const updated = await base44.entities.Lexeme.update(lex.id, payload);
      setLexemes(prev => prev.map(l => l.id === lex.id ? updated : l));
    } catch (err) { console.error(err); }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search lexicon..." className="pl-9" />
        </div>
        <select value={posFilter} onChange={e => setPosFilter(e.target.value)} className="rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
          <option value="all">All Parts of Speech</option>
          {partsOfSpeech.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
          {(posFilter === '' || lexemes.some(noPart)) && <option value="">No part of speech</option>}
        </select>
        <Button onClick={startNew} className="gap-2"><Plus className="h-4 w-4" /> Add Word</Button>
        <Button variant="outline" onClick={() => setShowGenerator(true)} className="gap-2"><Wand2 className="h-4 w-4" /> Generate Words</Button>
        <Button variant="outline" onClick={() => setShowSwadesh(true)} className="gap-2"><Download className="h-4 w-4" /> Import Word</Button>
        {writingSystems.length > 0 && (
          <>
            <select value={activeWSId || ''} onChange={e => setActiveWSId(e.target.value)} className="rounded-md border bg-transparent px-2 py-1.5 text-xs" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
              {writingSystems.map(ws => <option key={ws.id} value={ws.id}>{ws.name}</option>)}
            </select>
            <div className="inline-flex rounded-md border p-0.5" style={{ borderColor: 'hsl(var(--border))' }}>
              {['native', 'translit', 'both'].map(m => (
                <button key={m} onClick={() => setDisplayMode(m)} className="rounded px-2 py-1 text-xs font-medium transition-colors"
                  style={displayMode === m ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                  {m === 'native' ? 'Native' : m === 'translit' ? 'Translit' : 'Both'}
                </button>
              ))}
            </div>
          </>
        )}
        <button onClick={() => setShowPOS(!showPOS)} className="flex items-center gap-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {showPOS ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />} Parts of Speech
        </button>
      </div>

      {showPOS && (
        <div className="mb-4 rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          <div className="space-y-2">
            {partsOfSpeech.map((pos, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input type="color" value={pos.color} onChange={e => updatePOS(idx, 'color', e.target.value)} className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0" />
                <NameInput name={pos.name} label="Part of speech" onRename={(name) => renamePOS(idx, name)} className="flex-1" />
                <Input value={pos.gloss} onChange={e => updatePOS(idx, 'gloss', e.target.value)} className="w-20" placeholder="gloss" />
                <button onClick={() => removePOS(idx)} className="p-1.5 hover:opacity-70"><Trash2 className="h-4 w-4" style={{ color: 'hsl(var(--destructive))' }} /></button>
              </div>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={addPOS} className="mt-2 gap-1"><Plus className="h-3 w-3" /> Add</Button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16" style={{ borderColor: 'hsl(var(--border))' }}>
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{lexemes.length === 0 ? 'No words yet. Add your first word!' : 'No matches found.'}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'hsl(var(--border))' }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'hsl(var(--muted))' }}>
                <th className="px-4 py-2 text-left font-medium whitespace-nowrap" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  <button onClick={() => toggleSort('word')} className="inline-flex items-center hover:opacity-70">Word<SortIcon column="word" /></button>
                </th>
                <th className="px-4 py-2 text-left font-medium whitespace-nowrap" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  <button onClick={() => toggleSort('translation')} className="inline-flex items-center hover:opacity-70">Translation<SortIcon column="translation" /></button>
                </th>
                <th className="px-4 py-2 text-left font-medium whitespace-nowrap" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  <button onClick={() => toggleSort('part_of_speech')} className="inline-flex items-center hover:opacity-70">POS<SortIcon column="part_of_speech" /></button>
                </th>
                <th className="px-4 py-2 text-left font-medium whitespace-nowrap" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  <button onClick={() => toggleSort('pronunciation')} className="inline-flex items-center hover:opacity-70">Pronunciation<SortIcon column="pronunciation" /></button>
                </th>
                <th className="px-4 py-2 text-left font-medium whitespace-nowrap" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  <button onClick={() => toggleSort('definition')} className="inline-flex items-center hover:opacity-70">Definition<SortIcon column="definition" /></button>
                </th>
                <th className="px-4 py-2 text-center font-medium whitespace-nowrap" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  <button onClick={() => toggleSort('lore')} className="inline-flex items-center hover:opacity-70">Lore<SortIcon column="lore" /></button>
                </th>
                <th className="px-4 py-2 w-10"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(l => (
                <tr key={l.id} onClick={() => openLexeme(l)} className="cursor-pointer border-t hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
                  <td className="px-4 py-2 font-medium" style={{ color: 'hsl(var(--foreground))' }}>
                    {l.is_root && <Crown className="mr-1 inline h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />}
                    {l.parent_lexeme_id && <GitBranch className="mr-1 inline h-3 w-3" style={{ color: 'hsl(var(--muted-foreground))' }} />}
                    {writingSystems.length > 0 && l.native_script && displayMode !== 'translit' && (
                      <span className="block text-lg leading-tight" style={{ fontFamily: activeFontFamily || 'inherit', ...dirStyle }}>{l.native_script}</span>
                    )}
                    {!l.native_script && displayMode !== 'translit' && hasGlyphs && <NativeGlyph bare text={l.romanization || l.word} characters={glyphChars} direction={activeWS?.writing_direction} />}
                    {(displayMode !== 'native' || (!l.native_script && !hasGlyphs)) && <span>{l.word}</span>}
                    {writingSystems.length > 0 && l.romanization && displayMode === 'both' && !l.native_script && (
                      <span className="block text-xs opacity-60">{l.romanization}</span>
                    )}
                  </td>
                  <td className="px-4 py-2" style={{ color: 'hsl(var(--foreground))' }}>{l.translation}</td>
                  <td className="px-4 py-2">
                    {l.part_of_speech && (
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: posColor(l.part_of_speech), color: 'white' }}>{posGloss(l.part_of_speech)}</span>
                    )}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    <div className="flex items-center gap-2">
                      <SpeakButton ipa={l.pronunciation} audioUrl={l.pronunciation_audio_url} audioIpa={l.pronunciation_audio_ipa} className="p-1" />
                      <span>{l.pronunciation}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{l.definition}</td>
                  <td className="px-4 py-2 text-center">
                    {(() => {
                      const ids = parseLinkedIds(l.linked_lore_entry_ids);
                      if (ids.length === 0) return null;
                      const titles = ids.map(id => loreMap[id]?.title).filter(Boolean);
                      return (
                        <span title={titles.join(', ')} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                          <BookOpen className="h-3 w-3" /> {ids.length}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-1">
                      <button onClick={(e) => { e.stopPropagation(); toggleRoot(l); }} className="p-1 hover:opacity-70" title={l.is_root ? 'Unmark as root' : 'Mark as root word'}>
                        <Crown className="h-3.5 w-3.5" style={{ color: l.is_root ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))' }} fill={l.is_root ? 'currentColor' : 'none'} />
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); deleteLexeme(l.id); }} className="p-1 hover:opacity-70"><Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setEditing(null)} />
          <div className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
            <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
              <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: 'hsl(var(--card-foreground))' }}>
                {editing.is_root && <Crown className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} />}
                {editing.id ? 'Edit Word' : 'New Word'}
              </h2>
              <div className="flex items-center gap-2">
                {!editing.id && (
                  <Button variant="outline" size="sm" onClick={() => { setEditing(null); setShowSwadesh(true); }} className="gap-2">
                    <Download className="h-4 w-4" /> Import Word
                  </Button>
                )}
                <Button variant="ghost" size="icon" onClick={() => setEditing(null)}><X className="h-5 w-5" /></Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4 p-6">
                <div>
                  <Label>Word (Conlang)</Label>
                  <div className="mt-1 flex gap-2">
                    <Input value={editing.word} onChange={e => setEditing({ ...editing, word: e.target.value })} autoFocus />
                    <Button type="button" variant="outline" size="icon" onClick={() => {
                      const result = generateWords({ language, style: 'naturalistic', count: 1, minLength: 3, maxLength: 8 });
                      if (result[0]?.word) setEditing(prev => ({ ...prev, word: result[0].word }));
                    }} title="Generate random word" className="shrink-0">
                      <Dices className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div>
                  <Label>Translation</Label>
                  <Input value={editing.translation} onChange={e => setEditing({ ...editing, translation: e.target.value })} className="mt-1" />
                </div>
                {writingSystems.length > 0 && (
                  <>
                    <div>
                      <Label>Native Glyph</Label>
                      <NativeGlyph text={editing.romanization || editing.word} characters={glyphChars} direction={activeWS?.writing_direction} />
                      <Input value={editing.native_script || ''} onChange={e => setEditing({ ...editing, native_script: e.target.value })} placeholder="Or type it in the script's own letters" className="mt-1" style={{ fontFamily: activeFontFamily || 'inherit', ...dirStyle }} />
                    </div>
                    <div>
                      <Label>Romanization</Label>
                      <Input value={editing.romanization || ''} onChange={e => setEditing({ ...editing, romanization: e.target.value })} placeholder="Latin romanization" className="mt-1 font-mono" />
                    </div>
                  </>
                )}
                <div>
                  <Label>Part of Speech</Label>
                  <select value={editing.part_of_speech} onChange={e => setEditing({ ...editing, part_of_speech: e.target.value })} className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                    {noPart(editing) && <option value={editing.part_of_speech || ''}>{editing.part_of_speech ? `${editing.part_of_speech} (not on the list)` : 'None'}</option>}
                    {partsOfSpeech.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Pronunciation (IPA)</Label>
                  <div className="mt-1 flex items-center gap-1">
                    <Input value={editing.pronunciation} onChange={e => setEditing({ ...editing, pronunciation: e.target.value })} placeholder={pronounce(editing.word, rules)} className="font-mono" />
                    {rules.length > 0 && <Button type="button" variant="outline" size="icon" className="shrink-0" disabled={!editing.word?.trim()} title="Work it out from the spelling (Orthography tab)" onClick={() => setEditing((prev) => ({ ...prev, pronunciation: pronounce(prev.word, rules) }))}><Wand2 className="h-4 w-4" /></Button>}
                    <SpeakButton ipa={editing.pronunciation} audioUrl={editing.pronunciation_audio_url} audioIpa={editing.pronunciation_audio_ipa} />
                    <DictateIpaButton word={editing.word} onResult={(ipa) => setEditing(prev => ({ ...prev, pronunciation: ipa }))} />
                  </div>
                  <PronunciationAudio ipa={editing.pronunciation} audioUrl={editing.pronunciation_audio_url} audioIpa={editing.pronunciation_audio_ipa}
                    onChange={(patch) => setEditing(prev => ({ ...prev, ...patch }))} />
                </div>
                <div className="col-span-2">
                  <Label>Definition</Label>
                  <Input value={editing.definition} onChange={e => setEditing({ ...editing, definition: e.target.value })} placeholder="What this word means..." className="mt-1" />
                </div>
                <div className="col-span-2">
                  <Label>Etymology</Label>
                  <Input value={editing.etymology} onChange={e => setEditing({ ...editing, etymology: e.target.value })} placeholder="Linguistic origin / root..." className="mt-1" />
                </div>
                <div className="col-span-2">
                  <Label>Origin (in-universe)</Label>
                  <Input value={editing.origin} onChange={e => setEditing({ ...editing, origin: e.target.value })} placeholder="In-universe source (e.g. 'Ancient Vothric')" className="mt-1" />
                </div>
                <div className="col-span-2">
                  <Label>Notes</Label>
                  <Input value={editing.notes} onChange={e => setEditing({ ...editing, notes: e.target.value })} placeholder="Additional notes..." className="mt-1" />
                </div>
                <div className="col-span-2">
                  <Label className="flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" /> Linked Lore Entries</Label>
                  <div className="mt-1">
                    <LoreLinker
                      universeId={universeId}
                      worldId={worldId}
                      selectedIds={editing.linked_lore_entry_ids || []}
                      onChange={(ids) => setEditing({ ...editing, linked_lore_entry_ids: ids })}
                    />
                  </div>
                </div>
              </div>

              {/* Root & Derivation Section */}
              <div className="border-t px-6 pb-6 pt-4" style={{ borderColor: 'hsl(var(--border))' }}>
                <label className="mb-4 flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editing.is_root || false} onChange={e => setEditing({ ...editing, is_root: e.target.checked })} className="h-4 w-4 rounded" />
                  <Crown className="h-4 w-4" style={{ color: editing.is_root ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))' }} />
                  <span className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>Designate as Root Word</span>
                </label>

                {!editing.is_root && (
                  <DerivationLinker
                    lexemes={lexemes}
                    affixes={affixes}
                    editingId={editing.id}
                    currentParentId={editing.parent_lexeme_id}
                    currentDerivationPath={editing.derivation_path}
                    onChange={({ parent_lexeme_id, root_lexeme_id, derivation_path, derivation_depth }) =>
                      setEditing(prev => ({
                        ...prev,
                        parent_lexeme_id,
                        root_lexeme_id,
                        derivation_path: Array.isArray(derivation_path) ? JSON.stringify(derivation_path) : derivation_path,
                        derivation_depth,
                        is_root: false,
                      }))
                    }
                    onGoToRoot={() => {
                      const root = lexemes.find(l => l.id === editing.root_lexeme_id || l.id === editing.parent_lexeme_id);
                      if (root) openLexeme(root);
                    }}
                  />
                )}

                {familyRoot && (
                  <div className="mb-4">
                    <WordFamilyTree
                      rootLexeme={familyRoot}
                      allLexemes={lexemes}
                      selectedId={editing.id}
                      onSelect={(lex) => openLexeme(lex)}
                      onNavigateToRoot={() => {
                        if (familyRoot && familyRoot.id !== editing.id) openLexeme(familyRoot);
                      }}
                      affixes={affixes}
                      languageId={languageId}
                      onLexemeCreated={(created) => setLexemes(prev => [...prev, created])}
                    />
                  </div>
                )}

                {editing.id && (
                  <Button variant="outline" onClick={() => { setDerivationParent(editing); setShowDerivation(true); }} className="w-full gap-2">
                    <GitBranch className="h-4 w-4" /> Create Derived Word
                  </Button>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
              <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button onClick={saveLexeme} disabled={saving || !editing.word.trim()}>{saving ? 'Saving...' : 'Save'}</Button>
            </div>
          </div>
        </div>
      )}

      {showDerivation && derivationParent && (
        <DerivationBuilder
          parentLexeme={derivationParent}
          affixes={affixes || []}
          partsOfSpeech={partsOfSpeech}
          languageId={languageId}
          onCreated={(created) => setLexemes(prev => [...prev, created])}
          onClose={() => { setShowDerivation(false); setDerivationParent(null); }}
        />
      )}

      {showGenerator && (
        <WordGenerator
          language={language}
          lexemes={lexemes}
          partsOfSpeech={partsOfSpeech}
          onImported={(created) => setLexemes(prev => [...prev, created])}
          onEditExisting={(existing) => { openLexeme(existing); setShowGenerator(false); }}
          onClose={() => setShowGenerator(false)}
        />
      )}

      {showSwadesh && (
        <SwadeshImportModal
          languageId={languageId}
          partsOfSpeech={partsOfSpeech}
          existingWords={lexemes.map(l => l.translation)}
          onClose={() => setShowSwadesh(false)}
          onImported={() => { setShowSwadesh(false); window.location.reload(); }}
        />
      )}
    </div>
  );
}