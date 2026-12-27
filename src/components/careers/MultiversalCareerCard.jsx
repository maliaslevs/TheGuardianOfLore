import React from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Trash2, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { kindLabel, parseList } from '@/lib/careers';
import { formatAmount, currencyLabel } from '@/lib/tradePrices';

const muted = { color: 'hsl(var(--muted-foreground))' };
const DANGER = {
  safe: { bg: 'rgba(74,222,128,0.15)', text: '#4ade80' },
  'some risk': { bg: 'rgba(251,191,36,0.15)', text: '#fbbf24' },
  dangerous: { bg: 'rgba(249,115,22,0.15)', text: '#f97316' },
  deadly: { bg: 'rgba(239,68,68,0.15)', text: '#ef4444' },
};

function Detail({ label, children }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[10px] uppercase tracking-wide" style={muted}>{label}</p>
      <div className="text-xs" style={{ color: 'hsl(var(--foreground))' }}>{children}</div>
    </div>
  );
}

// One career in a universe, merged across every planet that has it (as the
// trade product cards are). Click to open its details inside the card.
// `copies`: the planets' records of it; `places`: [{ id, name, own }] where it is.
export default function MultiversalCareerCard({ career: c, copies, places, currencies = [], expanded, onToggle, onEdit, onRemove, accent }) {
  const duties = parseList(c.duties);
  const skills = parseList(c.skills);
  const tools = parseList(c.tools);
  const ranks = parseList(c.ranks).filter((r) => r?.title);
  const danger = DANGER[String(c.danger || '').toLowerCase()];
  const cur = currencies.find((x) => x.id === c.wage_currency_id);
  const pay = c.wage_amount != null && c.wage_amount !== '' ? `${formatAmount(c.wage_amount)} ${currencyLabel(cur)}${c.wage_period ? ` ${c.wage_period}` : ''}` : '';
  const extra = parseList(c.custom_fields).filter((f) => f?.label || f?.value);

  return (
    <div className={`group relative cursor-pointer rounded-xl border p-4 transition-all hover:border-[hsl(var(--primary))] ${expanded ? 'sm:col-span-2 lg:col-span-3 xl:col-span-4' : ''}`}
      style={{ borderColor: expanded ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--muted))' }}
      onClick={onToggle} role="button" tabIndex={0} aria-expanded={expanded}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onToggle(); }}>
      <div className="absolute right-2 top-2 z-10 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <button title={copies.length > 1 ? 'Edit career (every planet’s copy)' : 'Edit career'} onClick={(e) => { e.stopPropagation(); onEdit(); }}
          className="rounded-lg p-1.5 hover:bg-[hsl(var(--card))]" style={muted}>
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button title="Remove career" onClick={(e) => { e.stopPropagation(); onRemove(); }}
          className="rounded-lg p-1.5 hover:bg-[hsl(var(--card))]" style={{ color: 'hsl(var(--destructive))' }}>
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-3">
        {c.image_url
          ? <img src={c.image_url} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
          : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-2xl" style={{ background: 'hsl(var(--card))' }}>{c.icon || '💼'}</span>}
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-semibold leading-snug" style={{ color: 'hsl(var(--card-foreground))' }}>{c.name}</h3>
          {c.kind && <p className="truncate text-xs" style={muted}>{kindLabel(c.kind)}</p>}
        </div>
      </div>

      {c.description && <p className={`mt-2 text-xs ${expanded ? '' : 'line-clamp-2'}`} style={muted}>{c.description}</p>}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: 'hsl(var(--border))' }}>
        <span className="text-xs font-medium" style={{ color: 'hsl(var(--foreground))' }}>{pay || c.social_status || '—'}</span>
        <div className="flex flex-wrap gap-1">
          {pay && c.social_status && <span className="rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--card))', ...muted }}>{c.social_status}</span>}
          {c.danger && <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={danger ? { background: danger.bg, color: danger.text } : { background: 'hsl(var(--card))', ...muted }}>{c.danger}</span>}
        </div>
      </div>

      <div className="mt-2">
        <p className="mb-1 text-[10px] uppercase tracking-wide" style={muted}>{places.length ? `On ${places.length} planet${places.length !== 1 ? 's' : ''}` : 'Not on any planet or universe'}</p>
        <div className="flex flex-wrap gap-1">
          {places.map((p) => (
            <span key={p.id} className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'hsl(var(--card))', color: accent }}>📍 {p.name}</span>
          ))}
        </div>
      </div>

      {expanded && (
        <div className="mt-4 space-y-4 border-t pt-4" style={{ borderColor: 'hsl(var(--border))' }} onClick={(e) => e.stopPropagation()}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Detail label="Duties">
              {duties.length ? <ul className="list-disc space-y-0.5 pl-4">{duties.map((d, i) => <li key={i}>{d}</li>)}</ul> : '—'}
            </Detail>
            <Detail label="Skills">{skills.length ? skills.join(', ') : '—'}</Detail>
            <Detail label="Tools and equipment">{tools.length ? tools.join(', ') : '—'}</Detail>
            <Detail label="Training">{c.training || '—'}</Detail>
            <Detail label="Workplace">{c.workplace || '—'}</Detail>
            <Detail label="Social standing and danger">{[c.social_status, c.danger].filter(Boolean).join(' · ') || '—'}</Detail>
            {pay && <Detail label="Typical pay">{pay}</Detail>}
            {ranks.length > 0 && <Detail label="Ranks">{ranks.map((r) => r.title).join(' → ')}</Detail>}
            {extra.map((f, i) => <Detail key={i} label={f.label || 'Field'}>{f.value || '—'}</Detail>)}
            {c.notes && <Detail label="Notes"><span className="whitespace-pre-wrap">{c.notes}</span></Detail>}
          </div>

          <Detail label="Planets">
            <div className="flex flex-wrap gap-2">
              {!places.length && 'None. Edit the career to give it one.'}
              {places.map((p) => (
                <Link key={p.id} to={`/world/${p.id}/economy?tab=careers${p.own ? `&career=${p.own.id}` : ''}`}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium hover:opacity-80" style={{ background: 'hsl(var(--card))', color: 'hsl(var(--primary))' }}>
                  📍 {p.name}{!p.own && <span className="font-normal" style={muted}> (shared)</span>} <ExternalLink className="h-3 w-3" />
                </Link>
              ))}
            </div>
          </Detail>

          <div className="flex justify-end gap-2">
            <button onClick={onEdit} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
              <Pencil className="h-3.5 w-3.5" /> Edit career
            </button>
          </div>
        </div>
      )}

      <div className="mt-3 flex items-center justify-center gap-1 text-[11px]" style={muted}>
        {expanded ? <><ChevronUp className="h-3 w-3" /> Close</> : <><ChevronDown className="h-3 w-3" /> Details</>}
      </div>
    </div>
  );
}
