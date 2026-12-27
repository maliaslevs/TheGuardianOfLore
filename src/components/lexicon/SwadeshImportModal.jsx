import React, { useState, useMemo, useEffect } from 'react';
import { X, CheckSquare, Square, Search, Download, Sparkles, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SWADESH_LIST, LOCAL_LANGUAGES } from '@/lib/swadeshList';
import { DICTIONARY_LIST } from '@/lib/dictionaryList';
import { invokeLLM } from '@/lib/llm';
import { useAIEnabled } from '@/lib/aiSettings';

// Combine Swadesh core list with expanded dictionary entries, deduplicating by word
const STATIC_WORDS = (() => {
  const seen = new Set();
  const combined = [];
  for (const item of [...SWADESH_LIST, ...DICTIONARY_LIST]) {
    const key = item.word.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(item);
    }
  }
  return combined;
})();

// The full English dictionary (WordNet definitions, CMU pronunciations), loaded
// on demand: rows are [word, part of speech, IPA, definition], most used first.
let FULL_DICTIONARY = null;
function loadFullDictionary() {
  FULL_DICTIONARY ||= import('@/data/dictionary-en.json').then((m) => (m.default || m).map(([word, pos, ipa, definition]) => ({ word, pos, ipa, definition })));
  return FULL_DICTIONARY;
}
const PAGE = 200;

const AI_DOMAINS = [
  { key: 'general', label: 'General / Mixed' },
  { key: 'nature', label: 'Nature & Wildlife' },
  { key: 'war', label: 'Warfare & Combat' },
  { key: 'emotion', label: 'Emotions & Mind' },
  { key: 'daily', label: 'Daily Life & Home' },
  { key: 'magic', label: 'Magic & Religion' },
  { key: 'trade', label: 'Trade & Craft' },
  { key: 'travel', label: 'Travel & Sea' },
  { key: 'food', label: 'Food & Drink' },
  { key: 'body', label: 'Body & Health' },
];

export default function SwadeshImportModal({ languageId, partsOfSpeech, existingWords, onClose, onImported }) {
  const aiEnabled = useAIEnabled();
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState('all');
  const [localLang, setLocalLang] = useState('en');
  const [importing, setImporting] = useState(false);
  const [fillConlang, setFillConlang] = useState(false);
  const [allWords, setAllWords] = useState(STATIC_WORDS);
  const [aiDomain, setAiDomain] = useState('general');
  const [aiCount, setAiCount] = useState(100);
  const [aiTopic, setAiTopic] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  const [loadingFull, setLoadingFull] = useState(true);
  const [shown, setShown] = useState(PAGE);

  // Add the full dictionary after the core lists (the core words stay first).
  useEffect(() => {
    let live = true;
    loadFullDictionary().then((full) => {
      if (!live) return;
      setAllWords((prev) => {
        const seen = new Set(prev.map((w) => w.word.toLowerCase()));
        return [...prev, ...full.filter((w) => !seen.has(w.word))];
      });
    }).catch((e) => console.error(e)).finally(() => live && setLoadingFull(false));
    return () => { live = false; };
  }, []);

  const existingSet = useMemo(() => new Set((existingWords || []).map(w => w.toLowerCase())), [existingWords]);

  const filtered = useMemo(() => {
    let result = allWords;
    if (posFilter !== 'all') result = result.filter(w => w.pos === posFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      // The word itself first, then words starting with it, then other words
      // containing it, then words whose definition mentions it.
      const exact = [], starts = [], inWord = [], inDef = [];
      for (const w of result) {
        const lw = w.word.toLowerCase();
        if (lw === q) exact.push(w);
        else if (lw.startsWith(q)) starts.push(w);
        else if (lw.includes(q)) inWord.push(w);
        else if (w.definition.toLowerCase().includes(q)) inDef.push(w);
      }
      result = [...exact, ...starts, ...inWord, ...inDef];
    }
    return result;
  }, [allWords, search, posFilter]);
  useEffect(() => setShown(PAGE), [search, posFilter]);
  // Position of each word in allWords (selection is by position).
  const indexOf = useMemo(() => new Map(allWords.map((w, i) => [w, i])), [allWords]);

  const generateAI = async () => {
    setGenerating(true); setGenError('');
    try {
      const topic = aiTopic.trim() || AI_DOMAINS.find(d => d.key === aiDomain)?.label || 'general vocabulary';
      const prompt = `Generate a list of ${aiCount} common English dictionary words on the theme "${topic}". For each word provide: "word" (lowercase), "definition" (one concise sentence), "pos" (exactly one of: Noun, Verb, Adjective, Adverb, Pronoun, Preposition, Conjunction, Interjection), and "ipa" (IPA pronunciation in slashes, e.g. /wɜrd/). Maximize variety and avoid duplicates. Return JSON only.`;
      const res = await invokeLLM({
        prompt,
        response_json_schema: {
          type: 'object',
          properties: {
            words: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  word: { type: 'string' },
                  definition: { type: 'string' },
                  pos: { type: 'string' },
                  ipa: { type: 'string' },
                },
              },
            },
          },
        },
      });
      const list = (res?.words || []).filter(w => w && w.word).map(w => ({
        word: String(w.word).toLowerCase(),
        definition: w.definition || '',
        pos: w.pos || 'Noun',
        ipa: w.ipa || '',
      }));
      setAllWords(prev => {
        const seen = new Set(prev.map(w => w.word));
        const additions = [];
        for (const w of list) {
          if (!seen.has(w.word)) { seen.add(w.word); additions.push(w); }
        }
        return [...additions, ...prev];
      });
      if (list.length === 0) setGenError('No words returned. Try again.');
    } catch (e) {
      console.error(e);
      setGenError('Generation failed. Try again.');
    }
    setGenerating(false);
  };

  const toggle = (idx) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(filtered.map(item => indexOf.get(item))));
  const clearAll = () => setSelected(new Set());

  const posMap = LOCAL_LANGUAGES.find(l => l.key === localLang)?.posMap || {};

  const handleImport = async () => {
    if (selected.size === 0) return;
    setImporting(true);
    try {
      const entries = [...selected].map(idx => {
        const item = allWords[idx];
        const mappedPOS = posMap[item.pos] || item.pos;
        const matchedPOS = partsOfSpeech.find(p => p.name === mappedPOS)?.name || partsOfSpeech.find(p => p.name === item.pos)?.name || partsOfSpeech[0]?.name || '';
        return {
          language_id: languageId,
          word: fillConlang ? item.word : '',
          translation: item.word,
          part_of_speech: matchedPOS,
          pronunciation: item.ipa,
          definition: item.definition,
        };
      });
      for (let i = 0; i < entries.length; i += 500) await base44.entities.Lexeme.bulkCreate(entries.slice(i, i + 500));
      onImported();
    } catch (err) { console.error(err); }
    setImporting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'hsl(var(--card-foreground))' }}>
            <Download className="h-5 w-5" /> Import Words
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="border-b px-6 py-4 space-y-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {loadingFull
              ? <span className="inline-flex items-center gap-1"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading the full English dictionary…</span>
              : <>A dictionary of {allWords.length.toLocaleString()} English words (the Swadesh core list first, then the most used words), with definitions and pronunciations.</>} {aiEnabled && 'Use "Generate More" below to add an entire AI-generated dictionary on any theme. '}Select words to import — translations, parts of speech, pronunciations, and definitions will be auto-filled from the local language.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <Label className="text-xs">Local Language (for auto-fill)</Label>
              <select value={localLang} onChange={e => setLocalLang(e.target.value)} className="mt-1 rounded-md border bg-transparent px-3 py-1.5 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                {LOCAL_LANGUAGES.map(l => <option key={l.key} value={l.key}>{l.label}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 cursor-pointer mt-5">
              <input type="checkbox" checked={fillConlang} onChange={e => setFillConlang(e.target.checked)} className="h-4 w-4 rounded" />
              <span className="text-sm" style={{ color: 'hsl(var(--foreground))' }}>Also fill conlang word with local-language word (placeholder)</span>
            </label>
          </div>
        </div>

        {aiEnabled && (
        <div className="border-b px-6 py-4 space-y-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} />
            <span className="text-sm font-semibold" style={{ color: 'hsl(var(--foreground))' }}>Generate More Words (AI Dictionary)</span>
          </div>
          <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Generate an entire dictionary's worth of words on any theme, then select and import the ones you want.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <Label className="text-xs">Theme</Label>
              <select value={aiDomain} onChange={e => setAiDomain(e.target.value)} className="mt-1 rounded-md border bg-transparent px-3 py-1.5 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                {AI_DOMAINS.map(d => <option key={d.key} value={d.key}>{d.label}</option>)}
              </select>
            </div>
            <div>
              <Label className="text-xs">Count</Label>
              <select value={aiCount} onChange={e => setAiCount(Number(e.target.value))} className="mt-1 rounded-md border bg-transparent px-3 py-1.5 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                {[50, 100, 150, 200].map(n => <option key={n} value={n}>{n} words</option>)}
              </select>
            </div>
            <div className="flex-1 min-w-40">
              <Label className="text-xs">Custom topic (optional)</Label>
              <Input value={aiTopic} onChange={e => setAiTopic(e.target.value)} placeholder="e.g. medieval cooking, ocean storms..." className="mt-1" />
            </div>
            <Button onClick={generateAI} disabled={generating} className="gap-2">
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {generating ? 'Generating...' : 'Generate'}
            </Button>
          </div>
          {genError && <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>{genError}</p>}
        </div>
        )}

        <div className="flex items-center gap-3 border-b px-6 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search words..." className="pl-9" />
          </div>
          <select value={posFilter} onChange={e => setPosFilter(e.target.value)} className="rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
            <option value="all">All Types</option>
            <option value="Noun">Nouns</option>
            <option value="Verb">Verbs</option>
            <option value="Adjective">Adjectives</option>
            <option value="Adverb">Adverbs</option>
            <option value="Pronoun">Pronouns</option>
            <option value="Preposition">Prepositions</option>
            <option value="Conjunction">Conjunctions</option>
            <option value="Interjection">Interjections</option>
          </select>
          <Button variant="outline" size="sm" onClick={selectAll}>Select All</Button>
          <Button variant="outline" size="sm" onClick={clearAll}>Clear</Button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-1 gap-1.5">
            {filtered.slice(0, shown).map((item) => {
              const idx = indexOf.get(item);
              const isSelected = selected.has(idx);
              const alreadyExists = existingSet.has(item.word.toLowerCase());
              return (
                <button key={idx} onClick={() => toggle(idx)}
                  className="flex items-start gap-3 rounded-lg border p-3 text-left transition-colors"
                  style={{
                    borderColor: isSelected ? 'hsl(var(--primary))' : 'hsl(var(--border))',
                    background: isSelected ? 'hsl(var(--muted))' : 'transparent',
                  }}>
                  {isSelected
                    ? <CheckSquare className="h-5 w-5 shrink-0 mt-0.5" style={{ color: 'hsl(var(--primary))' }} />
                    : <Square className="h-5 w-5 shrink-0 mt-0.5 opacity-30" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>{item.word}</span>
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{item.pos}</span>
                      {alreadyExists && <span className="text-[10px] font-medium" style={{ color: 'hsl(var(--accent-foreground))' }}>· exists</span>}
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>{item.definition}</p>
                    <p className="text-xs font-mono mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>{item.ipa}</p>
                  </div>
                </button>
              );
            })}
          </div>
          {filtered.length === 0 && <p className="py-6 text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{loadingFull ? 'Loading…' : 'No words match.'}</p>}
          {filtered.length > shown && (
            <div className="mt-3 flex items-center justify-center gap-3">
              <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Showing {shown.toLocaleString()} of {filtered.length.toLocaleString()}</span>
              <Button variant="outline" size="sm" onClick={() => setShown((n) => n + PAGE * 5)}>Show more</Button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <span className="text-sm font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>{selected.size} word{selected.size !== 1 ? 's' : ''} selected</span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={handleImport} disabled={importing || selected.size === 0} className="gap-2">
              {importing ? 'Importing...' : <><Download className="h-4 w-4" /> Import {selected.size > 0 ? `(${selected.size})` : ''}</>}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}