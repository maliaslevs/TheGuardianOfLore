import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Languages, X } from 'lucide-react';
import { meaningOf, wordsIn } from '@/lib/languageWords';

const AROUND = 60;
// The chosen stretch of text, with any word it cuts through made whole
function wholeWords(quill, { index, length }) {
  const from = Math.max(0, index - AROUND), a = index - from, b = a + length;
  const text = quill.getContents(from, length + a + AROUND).ops.map((o) => (typeof o.insert === 'string' ? o.insert : '\uFFFC')).join(''); // (a picture counts as one letter)
  const cut = wordsIn(text).filter((w) => w.at < b && w.end > a);
  return cut.length ? text.slice(Math.min(a, cut[0].at), Math.max(b, cut.at(-1).end)) : '';
}

// What highlighted words of an invented language mean, just below them.
export default function WordMeanings({ quill, range, wrapRef, vocabulary, worldId }) {
  const [shown, setShown] = useState(null), [closed, setClosed] = useState(null), [place, setPlace] = useState(null), box = useRef(null);
  useEffect(() => { // once the mouse has come to rest
    if (!range?.length || !quill) { setShown(null); return undefined; }
    const t = setTimeout(() => setShown(range), 180);
    return () => clearTimeout(t);
  }, [range, quill]);
  const meaning = useMemo(() => (shown && quill?.root.isConnected && shown.length < 5000 ? meaningOf(wholeWords(quill, shown), vocabulary, worldId) : null), [shown, quill, vocabulary, worldId]);
  useLayoutEffect(() => {
    if (!meaning || !wrapRef.current || !box.current) return;
    const b = quill.getBounds(shown.index, shown.length), paper = wrapRef.current.getBoundingClientRect(), text = quill.container.getBoundingClientRect(), wide = box.current.offsetWidth;
    setPlace({ top: text.top - paper.top + b.bottom + 8, left: Math.max(8, Math.min(text.left - paper.left + b.left, paper.width - wide - 8)) });
  }, [meaning, shown, quill, wrapRef]);
  if (!meaning || closed === shown) return null;
  const muted = { color: 'hsl(var(--muted-foreground))' };
  return (
    <div ref={box} role="status" onMouseDown={(e) => e.preventDefault()} className="absolute z-20 w-80 max-w-[calc(100%-16px)] rounded-lg border p-3 text-left text-sm shadow-xl"
      style={{ ...(place || { top: 0, left: 8 }), visibility: place ? 'visible' : 'hidden', background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
      <div className="mb-1 flex items-center gap-1.5 text-xs" style={muted}>
        <Languages className="h-3.5 w-3.5" /> <span className="flex-1 truncate">{meaning.language}</span>
        <button type="button" onClick={() => setClosed(shown)} title="Close" aria-label="Close" className="rounded p-0.5 hover:bg-[hsl(var(--muted))]"><X className="h-3.5 w-3.5" /></button>
      </div>
      <p className="max-h-40 overflow-y-auto leading-snug">{meaning.text}</p>
      {meaning.words.length > 1 && (
        <dl className="mt-2 grid max-h-40 grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 overflow-y-auto border-t pt-2 text-xs" style={{ borderColor: 'hsl(var(--border))' }}>
          {meaning.words.map((w) => <React.Fragment key={w.word}><dt className="font-medium">{w.word}</dt><dd style={muted}>{w.meanings.join('; ') || 'no translation yet'}</dd></React.Fragment>)}
        </dl>
      )}
      {meaning.words.length === 1 && meaning.words[0].meanings.join('; ') !== meaning.text && <p className="mt-1 text-xs" style={muted}>{meaning.words[0].meanings.join('; ') || 'No translation yet'}</p>}
    </div>
  );
}
