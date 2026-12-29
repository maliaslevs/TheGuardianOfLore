import React, { useState } from 'react';

const WORD = 45, ALL = 4200; // milliseconds from one word to the next · and at most for the whole answer

// Words that come out of the mist one after another when they are new, and simply stand there after that. **Bold** is understood.
export default function Spoken({ text, at = 0 }) {
  const [fresh] = useState(() => Date.now() - at < 1500);
  const parts = text.split(/\*\*([^*\n]+)\*\*/); if (!fresh) return parts.map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t));
  const step = Math.min(WORD, ALL / Math.max(1, text.split(/\s+/).length)); let n = 0;
  return parts.map((t, i) => { const words = t.split(/(\s+)/).map((w, j) => (w.trim() ? <span key={j} className="mist-word" style={{ animationDelay: `${Math.round(n++ * step)}ms` }}>{w}</span> : w)); return i % 2 ? <b key={i}>{words}</b> : <React.Fragment key={i}>{words}</React.Fragment>; });
}
