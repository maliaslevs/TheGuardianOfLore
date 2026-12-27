import React, { useState, useMemo } from 'react';
import { X, Plus, Trash2, GitBranch, Wand2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import useDragSort, { moveItem } from '@/hooks/useDragSort';
import DragHandle from '@/components/DragHandle';
import { Label } from '@/components/ui/label';

const AFFIX_TYPE_LABELS = {
  prefix: 'Prefix',
  suffix: 'Suffix',
  infix: 'Infix',
  circumfix: 'Circumfix',
  interfix: 'Interfix',
};

function stripHyphens(form) {
  return (form || '').replace(/[-‐‒–—]/g, '');
}

function constructWord(root, affixes) {
  let word = root;
  for (const affix of affixes) {
    const form = stripHyphens(affix.form);
    switch (affix.type) {
      case 'prefix':
        word = form + word;
        break;
      case 'suffix':
        word = word + form;
        break;
      case 'infix':
      case 'interfix': {
        const idx = word.search(/[aeiouàèìòùáéíóúäëïöü]/i);
        if (idx >= 0) {
          word = word.slice(0, idx + 1) + form + word.slice(idx + 1);
        } else {
          word = form + word;
        }
        break;
      }
      case 'circumfix': {
        const parts = (affix.form || '').split('...');
        if (parts.length === 2) {
          word = stripHyphens(parts[0]) + word + stripHyphens(parts[1]);
        }
        break;
      }
      default:
        break;
    }
  }
  return word;
}

function generateEtymology(parent, affixes) {
  let parts = [`Derived from "${parent.word}"`];
  if (parent.translation) parts.push(`(${parent.translation})`);
  if (affixes.length === 0) return parts.join(' ');
  parts.push('via');
  const descriptions = affixes.map(a => {
    const formDisplay = a.type === 'prefix' ? `${a.form}-`
      : a.type === 'suffix' ? `-${a.form}`
      : a.form;
    return `${AFFIX_TYPE_LABELS[a.type] || a.type} ${formDisplay}` + (a.meaning ? ` (${a.meaning})` : '');
  });
  parts.push(descriptions.join(', '));
  return parts.join(' ');
}

export default function DerivationBuilder({ parentLexeme, affixes, partsOfSpeech, languageId, onCreated, onClose }) {
  const [selectedAffixes, setSelectedAffixes] = useState([]);
  const [manualWord, setManualWord] = useState('');
  const [translation, setTranslation] = useState('');
  const [pos, setPos] = useState(partsOfSpeech[0]?.name || '');
  const [definition, setDefinition] = useState('');
  const [etymology, setEtymology] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const constructedWord = useMemo(() => constructWord(parentLexeme.word, selectedAffixes), [parentLexeme.word, selectedAffixes]);
  const finalWord = manualWord || constructedWord;
  const autoEtymology = useMemo(() => generateEtymology(parentLexeme, selectedAffixes), [parentLexeme, selectedAffixes]);
  const etymologyValue = etymology || autoEtymology;

  const addAffix = (e) => {
    const affixId = e.target.value;
    if (!affixId) return;
    const affix = affixes.find(a => a.id === affixId);
    if (!affix) return;
    setSelectedAffixes(prev => [...prev, affix]);
    e.target.value = '';
  };

  const removeAffix = (idx) => {
    setSelectedAffixes(prev => prev.filter((_, i) => i !== idx));
  };

  const affixSort = useDragSort({ onMove: (from, to) => setSelectedAffixes(prev => moveItem(prev, from, to)) });
  const moveAffix = (idx, dir) => {
    setSelectedAffixes(prev => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return next;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleSave = async () => {
    if (!finalWord.trim()) return;
    setSaving(true);
    try {
      const rootId = parentLexeme.is_root
        ? parentLexeme.id
        : (parentLexeme.root_lexeme_id || parentLexeme.id);
      const depth = (parentLexeme.derivation_depth || 0) + 1;
      const created = await base44.entities.Lexeme.create({
        language_id: languageId,
        word: finalWord.trim(),
        translation,
        part_of_speech: pos,
        pronunciation: '',
        definition,
        etymology: etymologyValue,
        origin: 'Derivation Builder',
        notes,
        is_root: false,
        parent_lexeme_id: parentLexeme.id,
        root_lexeme_id: rootId,
        derivation_path: JSON.stringify(selectedAffixes.map(a => ({
          affix_id: a.id, name: a.name, form: a.form, type: a.type, meaning: a.meaning
        }))),
        derivation_depth: depth,
        linked_lore_entry_ids: '[]',
      });
      if (onCreated) onCreated(created);
      onClose();
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  const groupedAffixes = useMemo(() => {
    const groups = { prefix: [], suffix: [], infix: [], circumfix: [], interfix: [] };
    (affixes || []).forEach(a => {
      if (groups[a.type]) groups[a.type].push(a);
    });
    return groups;
  }, [affixes]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: 'hsl(var(--card-foreground))' }}>
            <GitBranch className="h-5 w-5" /> Create Derived Word
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Parent word */}
          <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.4)' }}>
            <Label className="text-xs uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {parentLexeme.is_root ? 'Root Word' : 'Parent Word'}
            </Label>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-xl font-bold font-mono" style={{ color: 'hsl(var(--foreground))' }}>{parentLexeme.word}</span>
              {parentLexeme.translation && <span className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{parentLexeme.translation}</span>}
            </div>
          </div>

          {/* Affix builder */}
          <div>
            <Label className="text-sm font-medium">Affixes</Label>
            <p className="text-xs mb-2" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Add affixes to construct the derived word. They are applied in order.
            </p>
            {(!affixes || affixes.length === 0) && (
              <p className="text-xs rounded-md border border-dashed p-3" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
                No affixes defined yet for this language. You can still type the word manually below.
              </p>
            )}
            {affixes && affixes.length > 0 && (
              <select
                onChange={addAffix}
                defaultValue=""
                className="w-full rounded-md border bg-transparent px-3 py-2 text-sm mb-3"
                style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
              >
                <option value="">+ Add affix…</option>
                {Object.entries(groupedAffixes).map(([type, list]) =>
                  list.length > 0 && (
                    <optgroup key={type} label={AFFIX_TYPE_LABELS[type]}>
                      {list.map(a => (
                        <option key={a.id} value={a.id}>{a.form} — {a.meaning || a.name}</option>
                      ))}
                    </optgroup>
                  )
                )}
              </select>
            )}
            {selectedAffixes.length > 0 && (
              <div className="space-y-1.5">
                {selectedAffixes.map((a, idx) => (
                  <div key={idx} {...affixSort.item(idx)} className="flex items-center gap-2 rounded-lg border px-3 py-2" style={{ borderColor: 'hsl(var(--border))', ...affixSort.style(idx) }}>
                    <DragHandle {...affixSort.handle(idx)} />
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                      {AFFIX_TYPE_LABELS[a.type]}
                    </span>
                    <span className="font-mono text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{a.form}</span>
                    {a.meaning && <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{a.meaning}</span>}
                    <div className="ml-auto flex items-center gap-1">
                      <button onClick={() => moveAffix(idx, -1)} disabled={idx === 0} className="p-1 hover:opacity-70 disabled:opacity-30 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>↑</button>
                      <button onClick={() => moveAffix(idx, 1)} disabled={idx === selectedAffixes.length - 1} className="p-1 hover:opacity-70 disabled:opacity-30 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>↓</button>
                      <button onClick={() => removeAffix(idx)} className="p-1 hover:opacity-70"><Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Result preview */}
          <div>
            <Label className="text-sm font-medium">Constructed Word</Label>
            <div className="mt-1 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary) / 0.08)' }}>
              <span className="text-lg font-bold font-mono" style={{ color: 'hsl(var(--primary))' }}>{finalWord || '—'}</span>
            </div>
            <Input
              value={manualWord}
              onChange={e => setManualWord(e.target.value)}
              placeholder="Override the constructed word manually…"
              className="mt-2 font-mono"
            />
          </div>

          {/* Translation & POS */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Translation</Label>
              <Input value={translation} onChange={e => setTranslation(e.target.value)} placeholder="Meaning…" className="mt-1" />
            </div>
            <div>
              <Label>Part of Speech</Label>
              <select value={pos} onChange={e => setPos(e.target.value)} className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                {partsOfSpeech.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
              </select>
            </div>
          </div>

          {/* Definition */}
          <div>
            <Label>Definition</Label>
            <Input value={definition} onChange={e => setDefinition(e.target.value)} placeholder="Detailed definition…" className="mt-1" />
          </div>

          {/* Etymology */}
          <div>
            <Label>Etymology (auto-generated)</Label>
            <textarea
              value={etymologyValue}
              onChange={e => setEtymology(e.target.value)}
              className="mt-1 flex min-h-[60px] w-full rounded-md border bg-transparent px-3 py-2 text-sm"
              style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
            />
          </div>

          {/* Notes */}
          <div>
            <Label>Notes</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Additional notes…" className="mt-1" />
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !finalWord.trim()} className="gap-2">
            <Wand2 className="h-4 w-4" /> {saving ? 'Creating…' : 'Create Derived Word'}
          </Button>
        </div>
      </div>
    </div>
  );
}