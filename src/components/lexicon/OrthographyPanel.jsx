import React, { useState } from 'react';
import { Plus, Trash2, Wand2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';
import { pronounce } from '@/lib/orthography';

const muted = { color: 'hsl(var(--muted-foreground))' };

// Spelling rules, which work out how the language's words are said.
export default function OrthographyPanel({ orthography, onUpdate, lexemes = [], setLexemes }) {
  const o = orthography || { rules: [] };
  const [rules, setRules] = useState(o.rules || []);
  const [word, setWord] = useState('');
  const [filling, setFilling] = useState(false);

  const save = (next) => { setRules(next); onUpdate({ ...o, rules: next }); };
  const type = (idx, field, value) => setRules((l) => l.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  const keep = () => { if (JSON.stringify(rules) !== JSON.stringify(o.rules || [])) save(rules); };
  const unsaid = lexemes.filter((l) => l.word?.trim() && !l.pronunciation?.trim());
  const sample = word.trim() || lexemes[0]?.word || '';
  const said = pronounce(sample, rules);

  const fill = async () => {
    setFilling(true);
    try {
      const rows = unsaid.map((l) => ({ id: l.id, pronunciation: pronounce(l.word, rules) })).filter((r) => r.pronunciation);
      for (let i = 0; i < rows.length; i += 500) await base44.entities.Lexeme.bulkUpdate(rows.slice(i, i + 500));
      const by = new Map(rows.map((r) => [r.id, r.pronunciation]));
      setLexemes?.((prev) => prev.map((l) => (by.has(l.id) ? { ...l, pronunciation: by.get(l.id) } : l)));
      toast({ title: `Filled in ${rows.length} pronunciation${rows.length === 1 ? '' : 's'}` });
    } catch (err) { console.error(err); toast({ title: 'Not all were saved', description: 'Please try again.', variant: 'destructive' }); }
    setFilling(false);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
        <Label className="text-base font-semibold">Spelling to sound</Label>
        <p className="mb-3 text-xs" style={muted}>How each spelling is said. New words get their pronunciation from these rules; longer spellings are tried first, and letters without a rule stay as they are.</p>
        {rules.length === 0 ? (
          <p className="py-4 text-center text-sm" style={muted}>No rules yet.</p>
        ) : (
          <div className="space-y-2">
            {rules.map((rule, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Input value={rule.pattern} onChange={(e) => type(idx, 'pattern', e.target.value)} onBlur={keep} placeholder="spelling (e.g. sh)" aria-label="Spelling" className="flex-1 font-mono" />
                <span style={muted}>→</span>
                <Input value={rule.replacement} onChange={(e) => type(idx, 'replacement', e.target.value)} onBlur={keep} placeholder="sound (e.g. ʃ)" aria-label="Sound" className="flex-1 font-mono" />
                <button onClick={() => save(rules.filter((_, i) => i !== idx))} title="Delete this rule" className="p-1.5 hover:opacity-70"><Trash2 className="h-4 w-4" style={{ color: 'hsl(var(--destructive))' }} /></button>
              </div>
            ))}
          </div>
        )}
        <Button variant="outline" size="sm" onClick={() => setRules((l) => [...l, { pattern: '', replacement: '' }])} className="mt-2 gap-1"><Plus className="h-3 w-3" /> Add Rule</Button>
      </div>

      {rules.some((r) => r.pattern?.trim()) && (
        <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Label className="text-base font-semibold">Try it</Label>
          <div className="mt-2 flex items-center gap-3">
            <Input value={word} onChange={(e) => setWord(e.target.value)} placeholder={lexemes[0]?.word || 'Type a word'} className="max-w-xs" />
            <span style={muted}>→</span>
            <span className="font-mono text-lg" style={{ color: 'hsl(var(--foreground))' }}>{said || '…'}</span>
          </div>
          {unsaid.length > 0 && (
            <Button variant="outline" size="sm" onClick={fill} disabled={filling} className="mt-3 gap-1.5"><Wand2 className="h-3.5 w-3.5" /> {filling ? 'Filling in…' : `Fill in the ${unsaid.length} word${unsaid.length === 1 ? '' : 's'} without a pronunciation`}</Button>
          )}
        </div>
      )}
    </div>
  );
}
