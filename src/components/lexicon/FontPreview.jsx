import React, { useState } from 'react';
import { getDirectionStyle } from '@/lib/useConlangFont';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import GlyphSvg from './GlyphSvg';
import NativeGlyph from './NativeGlyph';

const safeParse = (str, fallback) => {
  try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
};

export default function FontPreview({ characters, lexemes, language, activeFontFamily, writingDirection, writingSystem }) {
  const [customText, setCustomText] = useState('');
  const [displayMode, setDisplayMode] = useState('both');
  const dirStyle = getDirectionStyle(writingDirection);
  const fontStyle = { fontFamily: activeFontFamily || 'inherit' };
  const phrasebook = safeParse(language?.phrasebook, []);

  const drawn = characters.some(c => c.strokes && c.transliteration);
  const sampleWords = lexemes.filter(l => l.native_script || drawn).slice(0, 10);
  const dictionaryEntries = lexemes.filter(l => l.native_script || l.romanization || drawn).slice(0, 8);
  const native = (l) => l.native_script ? <span className="text-xl" style={{ ...fontStyle, ...dirStyle }}>{l.native_script}</span> : drawn ? <NativeGlyph bare text={l.romanization || l.word} characters={characters} direction={writingDirection} /> : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border p-1" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          {['native', 'translit', 'both'].map(mode => (
            <button key={mode} onClick={() => setDisplayMode(mode)} className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
              style={displayMode === mode ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
              {mode === 'native' ? 'Native Only' : mode === 'translit' ? 'Translit Only' : 'Both'}
            </button>
          ))}
        </div>
        {!activeFontFamily && (
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>No font loaded — using system fallback</span>
        )}
      </div>

      {/* Alphabet Preview */}
      {characters.length > 0 && (
        <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>Alphabet</h3>
          <div className="flex flex-wrap gap-3">
            {characters.map(c => (
              <div key={c.id} className="flex flex-col items-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-lg text-3xl" style={{ background: 'hsl(var(--card))', ...fontStyle, ...dirStyle }}>
                  {c.strokes ? <GlyphSvg strokes={c.strokes} size={40} /> : c.glyph || '—'}
                </div>
                {(displayMode !== 'native') && (
                  <span className="mt-1 text-xs font-mono" style={{ color: 'hsl(var(--muted-foreground))' }}>{c.transliteration}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sample Words */}
      {sampleWords.length > 0 && (
        <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>Sample Words</h3>
          <div className="space-y-2">
            {sampleWords.map(l => (
              <div key={l.id} className="flex items-baseline gap-3">
                {displayMode !== 'translit' && native(l)}
                {(displayMode === 'translit' || displayMode === 'both') && (
                  <span className="text-sm font-mono" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    {l.romanization || l.word}
                  </span>
                )}
                <span className="text-sm" style={{ color: 'hsl(var(--foreground))' }}>— {l.translation}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Example Sentences from Phrasebook */}
      {phrasebook.length > 0 && (
        <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>Example Sentences</h3>
          <div className="space-y-2">
            {phrasebook.slice(0, 6).map((p, i) => (
              <div key={i} className="flex flex-col gap-1">
                <span className="text-lg" style={{ ...fontStyle, ...dirStyle }}>{p.phrase}</span>
                <span className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{p.translation}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dictionary Entries */}
      {dictionaryEntries.length > 0 && (
        <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>Dictionary Entries</h3>
          <div className="space-y-3">
            {dictionaryEntries.map(l => (
              <div key={l.id} className="border-b pb-2 last:border-0" style={{ borderColor: 'hsl(var(--border))' }}>
                <div className="flex items-baseline gap-3">
                  {displayMode !== 'translit' && native(l)}
                  {(displayMode === 'translit' || displayMode === 'both') && (
                    <span className="text-sm font-mono" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {l.romanization || l.word}
                    </span>
                  )}
                  <span className="text-xs uppercase" style={{ color: 'hsl(var(--muted-foreground))' }}>{l.part_of_speech}</span>
                </div>
                <p className="mt-1 text-sm" style={{ color: 'hsl(var(--foreground))' }}>{l.translation}</p>
                {l.definition && <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{l.definition}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Custom Text Preview */}
      <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>Custom Text</h3>
        <Label>Type text to preview in your font</Label>
        <Input value={customText} onChange={e => setCustomText(e.target.value)} placeholder="Type here..." className="mt-1 mb-3" />
        <div className="min-h-[60px] rounded-lg border p-4 text-center text-3xl" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', ...fontStyle, ...dirStyle }}>
          {customText && drawn && !activeFontFamily ? <NativeGlyph text={customText} characters={characters} direction={writingDirection} /> : customText || '—'}
        </div>
      </div>

      {characters.length === 0 && sampleWords.length === 0 && dictionaryEntries.length === 0 && phrasebook.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12">
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Add characters, words with native script, or phrasebook entries to see the preview.
          </p>
        </div>
      )}
    </div>
  );
}