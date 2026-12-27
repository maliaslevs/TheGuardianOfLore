import React from 'react';
import { gallery } from '@/lib/imageLibrary';

const strip = (html) => {
  if (!html) return '';
  const d = document.createElement('div');
  d.innerHTML = html;
  return (d.textContent || '').replace(/\s+/g, ' ').trim();
};

// What a mention shows on hover: the card's picture, name, category and a
// short taste of it, without leaving the page.
export default function MentionPreview({ entry }) {
  if (!entry) return null;
  let fields = {};
  try { fields = JSON.parse(entry.structured_fields || '{}'); } catch { fields = {}; }
  const facts = Object.entries(fields).filter(([, v]) => typeof v === 'string' && v.trim() && v.length < 60 && !v.startsWith('[')).slice(0, 3);
  const text = strip(entry.body);
  const pic = gallery(entry)[0]?.url;
  return (
    <div className="w-64 text-left">
      {pic && <img src={pic} alt="" className="mb-2 h-28 w-full rounded-md object-cover" />}
      <p className="font-semibold leading-tight" style={{ color: 'hsl(var(--popover-foreground))' }}>{entry.title}</p>
      <p className="mb-1 text-[11px] capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{entry.custom_category || entry.category}</p>
      {facts.length > 0 && (
        <dl className="mb-1 space-y-0.5 text-[11px]">
          {facts.map(([k, v]) => (
            <div key={k} className="flex gap-1"><dt style={{ color: 'hsl(var(--muted-foreground))' }}>{k}:</dt><dd className="truncate" style={{ color: 'hsl(var(--popover-foreground))' }}>{v}</dd></div>
          ))}
        </dl>
      )}
      {text && <p className="line-clamp-4 text-xs" style={{ color: 'hsl(var(--popover-foreground))' }}>{text.slice(0, 220)}</p>}
      <p className="mt-1.5 text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>Click to open the card</p>
    </div>
  );
}
