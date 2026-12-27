import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown, Search } from 'lucide-react';
import { FONT_CATEGORIES, ensureAllFonts, ensureFont, fontByCss, primaryFamily } from '@/lib/fonts';

const FIELD = { background: '#0f172a', borderColor: 'rgba(255,255,255,0.2)', color: '#fff' };
const PLAIN = 'ui-sans-serif, system-ui, sans-serif';
const hush = (e) => e.stopPropagation(); // presses and keys here must not reach the board, map or ship behind

// The app's one font menu: searchable, grouped, every font shown in itself.
// It looks the same everywhere, whatever theme the page behind it has.
// `allowDefault` adds a first option (value '') such as "Map style".
export default function FontSelect({ value, onChange, allowDefault = null, className = '', style = {} }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const listRef = useRef(null), id = useId();
  useEffect(() => { if (value) ensureFont(value); }, [value]);

  // one flat list to move through with the arrow keys; `group` starts a heading
  const rows = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = (...text) => { const t = text.join(' ').toLowerCase(); return words.every((w) => t.includes(w)); };
    const out = [];
    if (allowDefault && hit(allowDefault, 'default')) out.push({ css: '', label: allowDefault });
    FONT_CATEGORIES.forEach((c) => c.fonts.filter((f) => hit(f.label, f.family || '', c.label)).forEach((f, i) => out.push({ ...f, group: i ? null : c.label, small: c.id === 'handwritten' })));
    return out;
  }, [query, allowDefault]);

  const current = value ? fontByCss(value)?.label || primaryFamily(value) : allowDefault || 'Choose a font';
  const change = (o) => {
    setOpen(o);
    if (!o) return;
    ensureAllFonts(); setQuery('');
    setAt(Math.max(0, FONT_CATEGORIES.flatMap((c) => c.fonts).findIndex((f) => f.css === value) + (allowDefault ? 1 : 0)));
  };
  const pick = (r) => { if (!r) return; ensureFont(r.css); onChange(r.css); setOpen(false); };
  const show = (i) => listRef.current?.querySelector(`[data-row="${i}"]`)?.scrollIntoView({ block: 'nearest' });
  const keys = (e) => {
    const go = { ArrowDown: at + 1, ArrowUp: at - 1, PageDown: at + 8, PageUp: at - 8 }[e.key];
    if (go !== undefined) { e.preventDefault(); const n = Math.max(0, Math.min(rows.length - 1, go)); setAt(n); show(n); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(rows[at]); }
  };

  return (
    <Popover.Root open={open} onOpenChange={change}>
      <Popover.Trigger asChild>
        <button type="button" aria-haspopup="listbox"
          className={`flex w-full items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left text-sm ${className}`} style={{ ...FIELD, ...style }}>
          <span className="truncate" style={{ fontFamily: value || PLAIN }}>{current}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
        </button>
      </Popover.Trigger>
      <Popover.Portal container={document.fullscreenElement || undefined}>
        <Popover.Content data-font-menu align="start" sideOffset={4} collisionPadding={8}
          onOpenAutoFocus={() => setTimeout(() => listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' }), 0)}
          onPointerDown={hush} onMouseDown={hush} onClick={hush} onDoubleClick={hush} onWheel={hush} onKeyDown={hush}
          className="z-[200] flex flex-col overflow-hidden rounded-xl border shadow-2xl outline-none"
          style={{ ...FIELD, fontFamily: PLAIN, width: 'max(16rem, var(--radix-popover-trigger-width))', maxHeight: 'min(22rem, var(--radix-popover-content-available-height))' }}>
          <div className="flex items-center gap-2 border-b px-3 py-2" style={{ borderColor: FIELD.borderColor }}>
            <Search className="h-3.5 w-3.5 shrink-0 opacity-60" />
            <input value={query} onChange={(e) => { setQuery(e.target.value); setAt(0); listRef.current?.scrollTo(0, 0); }} onKeyDown={keys} placeholder="Search fonts…"
              role="combobox" aria-label="Search fonts" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={rows[at] ? `${id}-${at}` : undefined}
              className="w-full bg-transparent text-xs text-white outline-none placeholder:text-white/50" />
          </div>
          <div ref={listRef} id={`${id}-list`} role="listbox" aria-label="Fonts" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
            {rows.map((r, i) => (
              <React.Fragment key={`${r.label}${r.css}`}>
                {r.group && <p role="presentation" className="px-2 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-white/50">{r.group}</p>}
                <button type="button" tabIndex={-1} role="option" id={`${id}-${i}`} data-row={i} aria-selected={(value || '') === r.css}
                  onPointerMove={() => at !== i && setAt(i)} onClick={() => pick(r)}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[15px] leading-snug text-white"
                  style={{ background: at === i ? 'rgba(255,255,255,0.14)' : undefined, fontFamily: r.css || PLAIN, fontSize: r.small ? 19 : undefined }}>
                  <span className="truncate">{r.label}</span>{(value || '') === r.css && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              </React.Fragment>
            ))}
            {!rows.length && <p className="px-2 py-4 text-center text-xs text-white/60">No fonts match “{query}”.</p>}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
