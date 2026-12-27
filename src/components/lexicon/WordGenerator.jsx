import React, { useState, useMemo, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import {
  X, Sparkles, Dices, Copy, Check, Star, RefreshCw, Plus, Pencil, Wand2, AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { generateWords, generateSimilar, regenerateOne, getStyles, hasConlangPhonology } from '@/lib/wordGenerator';

export default function WordGenerator({
  language,
  lexemes,
  partsOfSpeech,
  onImported,
  onEditExisting,
  onClose,
}) {
  const styles = useMemo(() => getStyles(), []);
  const usingPhonology = useMemo(() => hasConlangPhonology(language), [language]);

  const [style, setStyle] = useState('pronounceable');
  const [count, setCount] = useState(10);
  const [minLength, setMinLength] = useState(3);
  const [maxLength, setMaxLength] = useState(8);
  const [syllables, setSyllables] = useState('');
  const [seed, setSeed] = useState('');
  const [generated, setGenerated] = useState([]);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [importing, setImporting] = useState(null); // word string being imported via form
  const [importForm, setImportForm] = useState({ word: '', translation: '', part_of_speech: '', definition: '' });
  const [duplicateWarn, setDuplicateWarn] = useState(null); // { word, existingLexeme }
  const [saving, setSaving] = useState(false);

  const existingWordsLower = useMemo(
    () => new Set(lexemes.map((l) => (l.word || '').toLowerCase())),
    [lexemes]
  );

  const options = useMemo(() => ({
    language,
    style,
    count,
    minLength: Math.min(minLength, maxLength),
    maxLength: Math.max(minLength, maxLength),
    syllables: syllables ? Number(syllables) : undefined,
    seed: seed || undefined,
  }), [language, style, count, minLength, maxLength, syllables, seed]);

  const handleGenerate = useCallback(() => {
    const words = generateWords(options);
    setGenerated(words.map((w, i) => ({ id: `${Date.now()}-${i}`, ...w })));
    setHasGenerated(true);
  }, [options]);

  const updateWord = (id, newWord, extra = {}) => {
    setGenerated((prev) => prev.map((w) => (w.id === id ? { ...w, word: newWord, ...extra } : w)));
  };

  const handleRegenerate = (id, currentWord) => {
    const newWord = regenerateOne({ ...options, count: 1, seed: `${seed}-${id}-${Date.now()}` });
    if (newWord) updateWord(id, newWord);
  };

  const handleSimilar = (id, currentWord) => {
    const newWord = generateSimilar(currentWord, { ...options, seed: `${seed}-sim-${id}-${Date.now()}` });
    if (newWord) updateWord(id, newWord);
  };

  const handleCopy = async (id, word) => {
    try {
      await navigator.clipboard.writeText(word);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch { /* ignore */ }
  };

  const handleToggleFavorite = (id) => {
    setGenerated((prev) => prev.map((w) => (w.id === id ? { ...w, favorite: !w.favorite } : w)));
  };

  // ── Import flows ──────────────────────────────────────────────────
  const checkDuplicate = (word) => {
    const existing = lexemes.find((l) => (l.word || '').toLowerCase() === word.toLowerCase());
    return existing || null;
  };

  const startQuickImport = (word) => {
    const dup = checkDuplicate(word);
    if (dup) {
      setDuplicateWarn({ word, existingLexeme: dup });
      return;
    }
    doCreateLexeme(word, '', partsOfSpeech[0]?.name || '', '');
  };

  const startEditImport = (word) => {
    const dup = checkDuplicate(word);
    if (dup) {
      setDuplicateWarn({ word, existingLexeme: dup });
      return;
    }
    setImportForm({ word, translation: '', part_of_speech: partsOfSpeech[0]?.name || '', definition: '' });
    setImporting(word);
  };

  const doCreateLexeme = async (word, translation, pos, definition) => {
    setSaving(true);
    try {
      const created = await base44.entities.Lexeme.create({
        language_id: language.id,
        word,
        translation,
        part_of_speech: pos,
        definition,
        pronunciation: '',
        etymology: '',
        origin: 'Word Generator',
        notes: 'Generated word',
        linked_lore_entry_ids: '[]',
      });
      if (onImported) onImported(created);
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  const submitImportForm = async () => {
    if (!importForm.word.trim()) return;
    await doCreateLexeme(importForm.word.trim(), importForm.translation, importForm.part_of_speech, importForm.definition);
    setImporting(null);
    setImportForm({ word: '', translation: '', part_of_speech: '', definition: '' });
  };

  const createDuplicateAnyway = async () => {
    if (!duplicateWarn) return;
    await doCreateLexeme(duplicateWarn.word, '', partsOfSpeech[0]?.name || '', '');
    setDuplicateWarn(null);
  };

  const editExistingInstead = () => {
    if (!duplicateWarn) return;
    if (onEditExisting) onEditExisting(duplicateWarn.existingLexeme);
    setDuplicateWarn(null);
  };

  const favoritesCount = generated.filter((w) => w.favorite).length;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>

        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'hsl(var(--border))', background: 'linear-gradient(135deg, hsl(263 70% 15%), hsl(220 70% 10%))' }}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: 'hsl(var(--primary))' }}>
              <Wand2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Word Generator</h2>
              <p className="text-xs text-white/60">
                {usingPhonology ? 'Using this conlang\u2019s phonology' : 'Using default Latin alphabet — define phonology for better results'}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-white/60 hover:text-white">
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex flex-1 overflow-hidden">
          {/* Options sidebar */}
          <div className="w-64 shrink-0 overflow-y-auto border-r p-5 space-y-4"
            style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>

            <div>
              <Label className="text-xs uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>Generation Style</Label>
              <div className="mt-2 space-y-1">
                {styles.map((s) => (
                  <button key={s.key} onClick={() => setStyle(s.key)}
                    className="w-full rounded-lg px-3 py-2 text-left text-sm transition-colors"
                    style={style === s.key
                      ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                      : { color: 'hsl(var(--foreground))' }}>
                    <span className="font-medium">{s.label}</span>
                    <span className="block text-[11px] opacity-60">{s.description}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Min length</Label>
                <Input type="number" min={1} value={minLength} onChange={(e) => setMinLength(Number(e.target.value))} className="mt-1 h-8" />
              </div>
              <div>
                <Label className="text-xs">Max length</Label>
                <Input type="number" min={1} value={maxLength} onChange={(e) => setMaxLength(Number(e.target.value))} className="mt-1 h-8" />
              </div>
            </div>

            <div>
              <Label className="text-xs">Words to generate</Label>
              <Input type="number" min={1} max={50} value={count} onChange={(e) => setCount(Math.min(50, Math.max(1, Number(e.target.value))))} className="mt-1 h-8" />
            </div>

            <div>
              <Label className="text-xs">Syllables <span className="opacity-50">(optional)</span></Label>
              <Input type="number" min={1} value={syllables} onChange={(e) => setSyllables(e.target.value)} placeholder="Auto" className="mt-1 h-8" />
            </div>

            <div>
              <Label className="text-xs">Random seed <span className="opacity-50">(optional)</span></Label>
              <Input value={seed} onChange={(e) => setSeed(e.target.value)} placeholder="For reproducible results" className="mt-1 h-8" />
            </div>

            <Button onClick={handleGenerate} className="w-full gap-2">
              <Dices className="h-4 w-4" /> Generate
            </Button>

            {favoritesCount > 0 && (
              <p className="text-center text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {favoritesCount} favorited
              </p>
            )}
          </div>

          {/* Generated words */}
          <div className="flex-1 overflow-y-auto p-5">
            {!hasGenerated ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <Sparkles className="mb-3 h-12 w-12 opacity-20" />
                <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  Pick a style and click <span className="font-medium">Generate</span> to create inspiration words.
                </p>
                <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  Generated words are temporary — import the ones you like.
                </p>
              </div>
            ) : generated.length === 0 ? (
              <p className="py-12 text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                No words generated. Try adjusting length or style.
              </p>
            ) : (
              <div className="space-y-2">
                {generated.map((item) => (
                  <div key={item.id}
                    className="flex items-center gap-3 rounded-lg border px-4 py-2.5 transition-colors hover:bg-[hsl(var(--muted))]"
                    style={{ borderColor: 'hsl(var(--border))' }}>
                    <button onClick={() => handleToggleFavorite(item.id)} className="shrink-0" title="Favorite">
                      <Star className={`h-4 w-4 ${item.favorite ? 'fill-current' : ''}`}
                        style={{ color: item.favorite ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))' }} />
                    </button>
                    <span className="min-w-[100px] flex-1 font-mono text-base font-medium" style={{ color: 'hsl(var(--foreground))' }}>
                      {item.word}
                    </span>

                    <div className="flex items-center gap-0.5">
                      <IconBtn icon={Plus} title="Import to lexicon" onClick={() => startQuickImport(item.word)} />
                      <IconBtn icon={Pencil} title="Edit before importing" onClick={() => startEditImport(item.word)} />
                      <IconBtn icon={RefreshCw} title="Regenerate" onClick={() => handleRegenerate(item.id, item.word)} />
                      <IconBtn icon={Wand2} title="Generate similar" onClick={() => handleSimilar(item.id, item.word)} />
                      <IconBtn icon={copiedId === item.id ? Check : Copy} title="Copy" onClick={() => handleCopy(item.id, item.word)} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t px-6 py-3"
          style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {generated.length} word{generated.length !== 1 ? 's' : ''} · Unimported words are discarded on close
          </p>
          <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
        </div>
      </div>

      {/* Edit-before-import form */}
      {importing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setImporting(null)} />
          <div className="relative z-10 w-full max-w-md rounded-xl border shadow-2xl p-5"
            style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
            <h3 className="mb-4 text-base font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Import Word</h3>
            <div className="space-y-3">
              <div>
                <Label className="text-xs">Word</Label>
                <Input value={importForm.word} onChange={(e) => setImportForm({ ...importForm, word: e.target.value })} className="mt-1 font-mono" autoFocus />
              </div>
              <div>
                <Label className="text-xs">Translation</Label>
                <Input value={importForm.translation} onChange={(e) => setImportForm({ ...importForm, translation: e.target.value })} placeholder="Meaning..." className="mt-1" />
              </div>
              <div>
                <Label className="text-xs">Part of Speech</Label>
                <select value={importForm.part_of_speech} onChange={(e) => setImportForm({ ...importForm, part_of_speech: e.target.value })}
                  className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                  style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                  {partsOfSpeech.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <Label className="text-xs">Definition</Label>
                <Input value={importForm.definition} onChange={(e) => setImportForm({ ...importForm, definition: e.target.value })} placeholder="Detailed definition..." className="mt-1" />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setImporting(null)}>Cancel</Button>
              <Button size="sm" onClick={submitImportForm} disabled={saving || !importForm.word.trim()}>
                {saving ? 'Saving...' : 'Import'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate warning */}
      {duplicateWarn && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDuplicateWarn(null)} />
          <div className="relative z-10 w-full max-w-sm rounded-xl border shadow-2xl p-5"
            style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
            <div className="mb-3 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" style={{ color: 'hsl(var(--destructive))' }} />
              <h3 className="text-base font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Word Already Exists</h3>
            </div>
            <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              <span className="font-mono font-medium" style={{ color: 'hsl(var(--foreground))' }}>{duplicateWarn.word}</span> is already in your lexicon.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Button size="sm" onClick={editExistingInstead} className="gap-2">
                <Pencil className="h-3.5 w-3.5" /> Edit existing word
              </Button>
              <Button size="sm" variant="outline" onClick={createDuplicateAnyway} disabled={saving} className="gap-2">
                <Plus className="h-3.5 w-3.5" /> Create duplicate anyway
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDuplicateWarn(null)}>Cancel</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function IconBtn({ icon: Icon, title, onClick }) {
  return (
    <button onClick={onClick} title={title}
      className="rounded-md p-1.5 transition-colors hover:bg-[hsl(var(--accent))]"
      style={{ color: 'hsl(var(--muted-foreground))' }}>
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}