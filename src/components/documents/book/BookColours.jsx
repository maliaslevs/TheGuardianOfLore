import React, { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { ELEMENTS, bookOf, coloursFor, isRight } from '@/lib/book/settings';

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };
const line = { borderColor: 'hsl(var(--sidebar-border))' };
const OWN = { paper: 'paper', accent: 'accent' }; // the whole book keeps these two beside the rest

// Colours of the pages and of everything on them, for the whole book or only
// some of it. `found` is what was double-clicked on a page: { el, n }.
export default function BookColours({ ps, set, page, info, scope, onScope, chapterId, found }) {
  const book = bookOf(ps), tints = book.tints || {};
  const rows = useRef({});
  const scopes = [['book', 'The whole book'], ['left', 'Left pages'], ['right', 'Right pages'], ['opening', 'Pages where a chapter opens'],
    ...(info?.chapter ? [['chapter', `Chapter: ${info.chapter}`]] : []), ['page', `Only page ${page + 1}`]];
  const at = scopes.some(([v]) => v === scope) ? scope : 'book';
  const key = at === 'page' ? `page:${page}` : at === 'chapter' ? `chapter:${info.chapterId}` : at;
  const mine = at === 'chapter' && !info.chapterId ? {} : tints[key] || {};
  const own = (el) => (at === 'book' && OWN[el] ? book[OWN[el]] : mine[el]);
  // what is seen there now, set or not
  const seen = at === 'book' ? coloursFor({ ...book, tints: { book: tints.book } }, null, 0)
    : at === 'page' ? coloursFor(book, info, page)
      : at === 'chapter' ? coloursFor({ ...book, tints: { ...tints, [`page:${page}`]: undefined } }, { chapterId: info.chapterId, opens: false }, page)
        : coloursFor({ ...book, tints: { ...tints, opening: at === 'opening' ? tints.opening : undefined } }, { opens: at === 'opening' }, at === 'left' ? 1 : at === 'right' ? 0 : isRight(page) ? 0 : 1);
  const paint = (el, colour) => {
    if (at === 'book' && OWN[el]) { set({ [OWN[el]]: colour }); return; }
    const k = at === 'chapter' ? `chapter:${chapterId()}` : key; // (gives the chapter an id if it has none yet)
    set((b) => {
      const next = { ...(b.tints?.[k] || {}), [el]: colour };
      if (!colour) delete next[el];
      const all = { ...(b.tints || {}), [k]: next };
      if (!Object.keys(next).length) delete all[k];
      return { tints: all };
    });
  };
  const clear = () => set((b) => { const all = { ...(b.tints || {}) }; delete all[key]; return { tints: all }; });
  useEffect(() => { if (found) rows.current[found.el]?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [found]);

  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>Colours</p>
      <label className="block text-[11px]" style={muted}>For
        <select value={at} onChange={(e) => onScope(e.target.value)} aria-label="Which pages to colour" className="mt-0.5 w-full rounded-md border px-1.5 py-1 text-xs" style={{ ...fg, ...line, background: 'hsl(var(--sidebar-background))' }}>
          {scopes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {ELEMENTS.map(([el, name]) => {
        const set1 = own(el), fixed = at === 'book' && OWN[el];
        return (
          <div key={el} ref={(n) => { rows.current[el] = n; }} className="flex items-center gap-2 rounded px-1 text-[11px]" style={{ ...muted, ...(found?.el === el ? { outline: '2px solid hsl(var(--primary))' } : {}) }}>
            <label className="flex flex-1 items-center justify-between gap-2"><span style={set1 && !fixed ? fg : undefined}>{name}</span>
              <input type="color" value={/^#[0-9a-f]{6}$/i.test(set1 || '') ? set1 : seen[el]} onChange={(e) => paint(el, e.target.value)} className="h-6 w-9 cursor-pointer" style={{ opacity: set1 ? 1 : 0.55 }} /></label>
            <button type="button" onClick={() => paint(el, '')} title="Back to how the rest is" aria-label={`${name}: back to how the rest is`} className="rounded p-0.5 hover:bg-[hsl(var(--muted))]" style={{ visibility: set1 && !fixed ? 'visible' : 'hidden' }}><RotateCcw className="h-3 w-3" /></button>
          </div>
        );
      })}
      {Object.keys(mine).length > 0 && <button type="button" className="text-[11px] underline" style={muted} onClick={clear}>Clear all colours set here</button>}
      <p className="text-[11px]" style={muted}>Double-click something on a page to find its colour here. Faded squares follow the rest. Words you coloured yourself in Write keep their own colour.</p>
    </div>
  );
}
