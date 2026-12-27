import React, { useState } from 'react';
import { Textarea } from '@/components/ui/textarea';
import GlyphSvg from './GlyphSvg';
import { tokenizeSounds } from '@/lib/glyphStrokes';

// Type the sounds of a word; each matching drawn character stacks in a column.
export default function SoundWriter({ characters }) {
  const [text, setText] = useState('');
  const drawn = characters.filter((c) => c.strokes && c.transliteration);
  const tokens = tokenizeSounds(text, drawn);
  const muted = { color: 'hsl(var(--muted-foreground))' };

  return (
    <div className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
      <h3 className="font-semibold" style={{ color: 'hsl(var(--foreground))' }}>Sound Writer</h3>
      <p className="mb-3 text-xs" style={muted}>Type the sounds a word makes. Spaces start a new column.</p>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. sha lom" className="font-mono" />
      <div className="mt-4 flex min-h-[120px] flex-wrap items-start gap-6 rounded-lg p-4" style={{ background: 'hsl(var(--muted) / 0.4)', color: 'hsl(var(--foreground))' }}>
        {tokens.length === 0 && <p className="text-sm" style={muted}>Your writing appears here.</p>}
        {splitWords(tokens).map((word, wi) => (
          <div key={wi} className="flex flex-col items-center gap-1">
            {word.map((t, i) => t.type === 'char' ? (
              <div key={i} title={t.sound}><GlyphSvg strokes={t.char.strokes} size={48} /></div>
            ) : (
              <div key={i} className="flex h-12 w-12 items-center justify-center rounded border border-dashed font-mono text-sm" title="No character for this sound yet" style={{ ...muted, borderColor: 'hsl(var(--border))' }}>{t.text}</div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function splitWords(tokens) {
  const words = [[]];
  for (const t of tokens) {
    if (t.type === 'space') { if (words[words.length - 1].length) words.push([]); }
    else words[words.length - 1].push(t);
  }
  return words.filter((w) => w.length);
}