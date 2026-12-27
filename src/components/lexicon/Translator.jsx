import React, { useState, useMemo, useCallback } from 'react';
import { ArrowRightLeft, Languages, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { buildMaps, getStems, translateText } from '@/lib/translate';

export default function Translator({ lexemes, sentenceStructure, languageName }) {
  const [input, setInput] = useState('');
  const [direction, setDirection] = useState('auto'); // 'auto', 'en-conlang', 'conlang-en'
  const [output, setOutput] = useState('');
  const [matched, setMatched] = useState({ hit: 0, miss: 0 });
  const [copied, setCopied] = useState(false);

  const pattern = sentenceStructure?.pattern || ['S', 'V', 'O'];

  const lookupMaps = useMemo(() => buildMaps(lexemes), [lexemes]);

  const detectDirection = useCallback((text) => {
    const words = text.match(/[\w'-]+/g) || [];
    let enHits = 0, conHits = 0;
    words.forEach(w => {
      const stems = getStems(w);
      if (stems.some(s => lookupMaps.enToCon[s])) enHits++;
      if (stems.some(s => lookupMaps.conToEn[s])) conHits++;
    });
    return enHits >= conHits ? 'en-conlang' : 'conlang-en';
  }, [lookupMaps]);

  const translate = useCallback(() => {
    if (!input.trim()) { setOutput(''); setMatched({ hit: 0, miss: 0 }); return; }

    const dir = direction === 'auto' ? detectDirection(input) : direction;
    const isEnToCon = dir === 'en-conlang';

    const { output: out, hits, misses } = translateText(input, { maps: lookupMaps, isEnToCon, pattern });
    setOutput(out);
    setMatched({ hit: hits, miss: misses });
  }, [input, direction, lookupMaps, pattern, detectDirection]);

  const copyOutput = () => {
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const activeDir = direction === 'auto' ? detectDirection(input || '') : direction;

  return (
    <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
      <div className="mb-3 flex items-center gap-2">
        <Languages className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} />
        <h4 className="text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>Translator</h4>
        <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>→ {languageName || 'Conlang'}</span>
      </div>

      <div className="mb-3 flex gap-1.5">
        {[
          { key: 'auto', label: 'Auto-detect' },
          { key: 'en-conlang', label: `English → ${languageName || 'Conlang'}` },
          { key: 'conlang-en', label: `${languageName || 'Conlang'} → English` },
        ].map(opt => (
          <button key={opt.key} onClick={() => setDirection(opt.key)}
            className="rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
            style={direction === opt.key
              ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
              : { color: 'hsl(var(--muted-foreground))' }}>
            {opt.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={activeDir === 'en-conlang' ? 'Type an English sentence...' : 'Type a sentence in your conlang...'}
            className="min-h-[80px] w-full resize-y rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
            onKeyDown={e => { if (e.key === 'Enter' && e.ctrlKey) translate(); }}
          />
        </div>
        <div>
          <div className="relative min-h-[80px] w-full resize-y rounded-md border px-3 py-2 text-sm overflow-auto"
            style={{ borderColor: 'hsl(var(--input))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}>
            {output || <span style={{ color: 'hsl(var(--muted-foreground))' }}>Translation will appear here...</span>}
            {output && (
              <button onClick={copyOutput} className="absolute right-2 top-2 p-1 hover:opacity-70" title="Copy">
                {copied ? <Check className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} /> : <Copy className="h-3.5 w-3.5" style={{ color: 'hsl(var(--muted-foreground))' }} />}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {matched.hit + matched.miss > 0 && (
            <span>{matched.hit} matched · {matched.miss} untranslated · order: {pattern.join('-')}</span>
          )}
        </div>
        <Button onClick={translate} disabled={!input.trim()} size="sm" className="gap-2">
          <ArrowRightLeft className="h-4 w-4" /> Translate
        </Button>
      </div>
    </div>
  );
}