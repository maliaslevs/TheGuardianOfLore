import React from 'react';
import { MIST_LOOKS, dressMist } from '@/lib/ai/mistColors';

const field = 'flex items-center gap-2', well = 'h-8 w-10 shrink-0 cursor-pointer rounded border bg-transparent p-0.5';

// The colours of the Lore Librarian, chosen inside its own cloud so that they show at once.
// look: see mistColors.js · onLook(look) · onDone()
export default function LibrarianColors({ look, onLook, onDone }) {
  const own = (change) => onLook({ ...look, ...change, id: '' });
  return (
    <div className="mist-fade flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5 text-sm">
      <div role="group" aria-label="Ready-made colours" className="grid grid-cols-2 gap-2">
        {MIST_LOOKS.map((l) => (
          <button key={l.id} type="button" aria-pressed={look.id === l.id} onClick={() => onLook(l)} className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left hover:bg-[hsl(var(--muted))]" style={{ borderColor: look.id === l.id ? 'hsl(var(--primary))' : 'hsl(var(--border))', boxShadow: look.id === l.id ? '0 0 0 1px hsl(var(--primary))' : 'none' }}>
            <span aria-hidden="true" className="h-7 w-7 shrink-0 rounded-full" style={{ background: `conic-gradient(from 30deg, ${[...l.smoke, l.smoke[0]].join(', ')})`, boxShadow: `inset 0 0 0 2px ${l.accent}` }} />
            <span className="truncate">{l.name}</span>
          </button>
        ))}
      </div>
      <fieldset>
        <legend className="mb-1.5 font-semibold">Or your own: the smoke</legend>
        <div className="flex gap-2">{look.smoke.map((c, i) => <input key={i} type="color" aria-label={`Smoke colour ${i + 1}`} value={c} onChange={(e) => own({ smoke: look.smoke.map((v, j) => (j === i ? e.target.value : v)) })} className={well} style={{ borderColor: 'hsl(var(--border))' }} />)}</div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-1.5 font-semibold">The words</legend>
        <label className={field}><input type="color" value={look.words} onChange={(e) => own({ words: e.target.value })} className={well} style={{ borderColor: 'hsl(var(--border))' }} /> What the Librarian says</label>
        <label className={field}><input type="color" value={look.accent} onChange={(e) => own({ accent: e.target.value })} className={well} style={{ borderColor: 'hsl(var(--border))' }} /> Your questions, and the buttons</label>
        {!look.id && dressMist(look).changed && <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>The words are a little {dressMist(look).vars.colorScheme === 'dark' ? 'lighter' : 'darker'} than you chose, so that they can be read on this smoke.</p>}
      </fieldset>
      <button type="button" onClick={onDone} className="mt-auto self-end rounded-full px-4 py-1.5 text-xs font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>Done</button>
    </div>
  );
}
