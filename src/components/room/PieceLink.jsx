import React, { useState } from 'react';
import { BookOpen, Check, Search } from 'lucide-react';
import { usualLink } from '@/lib/room/decor';
import { RECORDS_NAME, RECORDS_ROLE } from '@/lib/multiverse/records';
import { KITCHEN, usuallyCooks } from '@/lib/food/cookers';
import MapLinkList from '@/components/room/MapLinkList';

const SHOWN = 40;

// What a piece of furniture opens when it is clicked: what it usually does,
// another part of the library, one of your documents, or nothing.
//   cooks: this room is on a planet, where there is a pantry · sections: the library's, as this room has them · onChange(o): undefined for the usual
export default function PieceLink({ item, decor, sections, docs, cooks = false, onChange, className }) {
  const [wants, setWants] = useState(false); // choosing a document
  const [wantsM, setWantsM] = useState(false); // choosing a map
  const [q, setQ] = useState('');
  const tools = sections.filter((s) => s.role && s.role !== RECORDS_ROLE && s.role !== 'librarian'), asks = sections.some((s) => s.role === 'librarian'), back = sections.some((s) => s.role === RECORDS_ROLE), papers = sections.some((s) => s.role === 'documents');
  const roles = decor.usual(item).map((id) => sections.find((s) => s.id === id)).filter(Boolean), usual = usualLink(item, decor.scope), own = ((item.lo || /^[es]:/.test(item.who || '')) && (item.who?.startsWith('s:') ? 'Its species card' : item.who ? 'Their lore card' : 'Its lore card')) || (item.go && `The way ${item.to === 'both' ? 'up and down' : item.to === 'down' ? 'down' : 'up'}`) || (cooks && usuallyCooks(item) && 'The kitchen') || roles.map((s) => s.title).join(' and ') || sections.find((s) => s.role === usual)?.title || '';
  const map = item.o?.startsWith('m:') ? item.o.slice(2) : '', wantsMap = wantsM || !!map;
  const doc = item.o?.startsWith('d:') ? item.o.slice(2) : '', wantsDoc = !wantsMap && (wants || !!doc || (papers && usual === 'doc' && item.o === undefined));
  const value = wantsDoc ? 'doc' : wantsMap ? 'map' : item.o ?? (usual === 'doc' ? 'none' : '');
  const choose = (v) => { setWants(v === 'doc'); setWantsM(v === 'map'); if (v === 'map') return; if (v === 'doc') { if (usual === 'doc') onChange(undefined); return; } onChange(v === '' ? undefined : v); };
  const s = q.trim().toLowerCase(), found = docs.filter((d) => !s || String(d.title || 'Untitled').toLowerCase().includes(s)), list = found.slice(0, SHOWN);
  return (
    <div className="space-y-1.5">
      <label className="block">Opens
        <select value={value} onChange={(e) => choose(e.target.value)} className={`${className} mt-1`}>
          {usual !== 'doc' && <option value="">{own ? `${own} (as usual)` : 'Nothing'}</option>}
          {(own || usual === 'doc') && <option value="none">Nothing</option>}
          {papers && <option value="doc">One of your documents</option>}
          <option value="map">One of your maps</option>
          {(cooks || item.o === KITCHEN) && <option value={KITCHEN}>The kitchen: cook, and see your pantry</option>}
          {asks && <option value="librarian">The Lore Librarian: ask about your lore</option>}
          {back && <option value={RECORDS_ROLE}>The way back to the {RECORDS_NAME}</option>}
          <optgroup label="A part of the library">{tools.map((t) => <option key={t.role} value={t.role}>{t.title}</option>)}</optgroup>
        </select></label>
      {wantsMap && <MapLinkList value={map} onPick={(id) => onChange(`m:${id}`)} className={className} />}
      {wantsDoc && papers && (!docs.length ? <p className="opacity-75">You have no documents here yet. Write one first, then choose it here.</p> : (
        <div className="rounded-md border border-white/15 p-1.5">
          <div className="relative"><Search className="absolute left-2 top-2 h-3.5 w-3.5 opacity-60" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a document…" aria-label="Find a document" className={`${className} pl-7`} /></div>
          <ul aria-label="Your documents" className="mt-1 max-h-40 space-y-0.5 overflow-y-auto">{list.map((d) => <li key={d.id}><button type="button" aria-pressed={d.id === doc} onClick={() => { setWants(false); onChange(`d:${d.id}`); }} className={`flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left hover:bg-white/10 ${d.id === doc ? 'bg-white/15 font-bold' : ''}`}>{d.id === doc ? <Check className="h-3.5 w-3.5 shrink-0" /> : <BookOpen className="h-3.5 w-3.5 shrink-0 opacity-60" />}<span className="truncate">{d.title || 'Untitled'}</span></button></li>)}</ul>
          {found.length > SHOWN && <p className="mt-1 px-1.5 opacity-70">{found.length - SHOWN} more. Type part of a title to find them.</p>}
          {!found.length && <p className="px-1.5 py-1 opacity-75">Nothing matches “{q}”.</p>}
        </div>))}
    </div>
  );
}