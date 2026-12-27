import React from 'react';
import { MADE_OF, insideOn, materialOf } from '@/lib/room/inside/skins';

const field = 'mt-1 h-9 w-full rounded-md border border-white/20 bg-slate-900 px-2';

// What opening something in the room does: a book to read, a scroll to
// unroll, or the app's own page on a screen. And what those things are made of.
export default function InsideSettings({ design, onChange }) {
  const on = insideOn(design), usual = MADE_OF.find(([k]) => k === materialOf({ ...design, inside_look: undefined }))[1];
  return (
    <div className="space-y-2 border-y border-white/15 py-3">
      <h3 className="font-bold">Books, scrolls and maps</h3>
      <label className="block">Opening one
        <select value={on ? 'objects' : 'pages'} onChange={(e) => onChange({ inside: e.target.value })} className={field}>
          <option value="objects">Opens it in your hands, to read</option>
          <option value="pages">Shows its page on a screen</option>
        </select></label>
      {on && <label className="block">Made of
        <select value={design.inside_look || ''} onChange={(e) => onChange({ inside_look: e.target.value || undefined })} className={field}>
          <option value="">As suits this room ({usual.toLowerCase()})</option>
          {MADE_OF.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select></label>}
    </div>
  );
}
