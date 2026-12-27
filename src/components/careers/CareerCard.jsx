import React from 'react';
import { Plus, EyeOff } from 'lucide-react';
import { kindLabel, parseList } from '@/lib/careers';

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };

// A job group on a Careers page: its name and number of careers, a button to
// add one to it, and the cards of its careers.
export function CareerSection({ group: g, count, onAdd, children }) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b pb-2" style={{ borderColor: 'hsl(var(--border))' }}>
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-semibold" style={fg}>
            {g.icon && <span>{g.icon}</span>}{g.name}
            <span className="text-sm font-bold tabular-nums" style={{ color: g.color || 'hsl(var(--primary))' }}>{count}</span>
            {g.hidden && <EyeOff className="h-3.5 w-3.5" style={muted} />}
          </h3>
          {g.description && <p className="text-xs" style={muted}>{g.description}</p>}
        </div>
        {onAdd && (
          <button onClick={onAdd} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--primary))' }}>
            <Plus className="h-3 w-3" /> Add here
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

// A small button on a career's card.
export function CareerAction({ icon: Icon, title, onClick, danger = false }) {
  return (
    <button title={title} onClick={(e) => { e.stopPropagation(); onClick(); }} className="rounded p-1 hover:bg-[hsl(var(--muted))]"
      style={danger ? { color: 'hsl(var(--destructive))' } : muted}><Icon className="h-3.5 w-3.5" /></button>
  );
}

// A career: click to open it. `note` is a line about the planets it's on,
// `pay` its wage in words, `tint` its group's colour.
export default function CareerCard({ career: c, tint, pay = '', note = '', actions, onOpen }) {
  const duties = parseList(c.duties);
  return (
    <div role="button" tabIndex={0} onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(); }}
      className="group cursor-pointer rounded-xl border p-4 text-left transition-shadow hover:shadow-lg"
      style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', opacity: c.hidden ? 0.55 : 1 }}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          {c.image_url
            ? <img src={c.image_url} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
            : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl" style={{ background: 'hsl(var(--muted))' }}>{c.icon || '💼'}</span>}
          <div className="min-w-0">
            <h4 className="truncate font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{c.name}</h4>
            {c.kind && (
              <span className="text-[11px] font-medium" style={{ color: c.kind === 'fictional' ? tint || 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))', fontStyle: c.kind === 'fictional' ? 'italic' : 'normal' }}>
                {kindLabel(c.kind)}
              </span>
            )}
            {note && <span className="block text-[11px]" style={muted}>{note}</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">{actions}</div>
      </div>
      {c.description && <p className="mt-2 line-clamp-3 text-xs" style={muted}>{c.description}</p>}
      {duties.length > 0 && (
        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs" style={fg}>
          {duties.slice(0, 3).map((d, i) => <li key={i} className="line-clamp-1">{d}</li>)}
          {duties.length > 3 && <li className="list-none text-[11px]" style={muted}>+{duties.length - 3} more duties</li>}
        </ul>
      )}
      {(c.social_status || c.danger || pay) && (
        <div className="mt-3 flex flex-wrap gap-1 border-t pt-2" style={{ borderColor: 'hsl(var(--border))' }}>
          {c.social_status && <span className="rounded-full px-2 py-0.5 text-[10px]" style={{ background: 'hsl(var(--muted))', ...muted }}>{c.social_status}</span>}
          {c.danger && <span className="rounded-full px-2 py-0.5 text-[10px]" style={{ background: 'hsl(var(--muted))', ...muted }}>{c.danger}</span>}
          {pay && <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'hsl(var(--muted))', ...fg }}>{pay}</span>}
        </div>
      )}
    </div>
  );
}
