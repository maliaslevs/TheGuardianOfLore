import React from 'react';
import CaseBooks from '@/components/room/CaseBooks';
import { BOOKENDS, BOOKEND_HUES, CASE_STYLES, FINISHES, caseOpt, shelvesOf, styleOf } from '@/lib/room/decor/bookcase';

const field = 'w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white';

// Everything about a bookcase you build yourself: its kind, size, number of
// shelves, wood and finish, bookends, shelf labels and books.
export default function CaseEditor({ it, edit, docs, tones, colour }) {
  const st = styleOf(it), n = shelvesOf(it);
  const slide = (label, value, min, max, step, onChange, text) => (
    <label className="block"><span className="flex justify-between"><span>{label}</span><span className="opacity-70">{text}</span></span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-0.5 w-full" /></label>
  );
  // fewer shelves: the books of the ones taken away go onto the last one left
  const setShelves = (v) => { const bk = it.bk || []; edit({ n: v, ...(bk.length > v ? { bk: [...bk.slice(0, v - 1), [...(bk[v - 1] || []), ...bk.slice(v).flat()]] } : {}) }); };
  const pick = (label, k, list) => <label className="block">{label}<select value={caseOpt(it, k)} onChange={(e) => edit({ [k]: e.target.value })} className={`${field} mt-1`}>{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;

  return (
    <div className="space-y-2.5">
      <label className="block">Kind<select value={st} onChange={(e) => edit({ st: e.target.value })} className={`${field} mt-1`}>{CASE_STYLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      {slide('Width', caseOpt(it, 'w'), 0.3, 4, 0.05, (v) => edit({ w: v }), `${caseOpt(it, 'w').toFixed(2)} m`)}
      {st === 'case' && slide('Height', caseOpt(it, 'ht'), 0.5, 3.2, 0.05, (v) => edit({ ht: v }), `${caseOpt(it, 'ht').toFixed(2)} m`)}
      {st !== 'row' && slide('Shelves', n, 1, 8, 1, setShelves, n)}
      {pick('Finish', 'fin', FINISHES)}
      {colour('c', 'Wood colour', caseOpt(it, 'fin') === 'stone' ? tones.stone : tones.wood)}
      {st === 'wall' && colour('d', 'Bracket colour', tones.metal)}
      {pick('Bookends', 'be', BOOKENDS)}
      {caseOpt(it, 'be') !== 'none' && colour('bc', 'Bookend colour', (caseOpt(it, 'be') === 'wood' && it.c) || BOOKEND_HUES(tones)[caseOpt(it, 'be')])}
      <CaseBooks it={it} docs={docs} onChange={edit} />
    </div>
  );
}