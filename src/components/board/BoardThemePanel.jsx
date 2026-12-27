import React, { useState } from 'react';
import { Palette, Check } from 'lucide-react';
import FontSelect from '@/components/map/FontSelect';
import { BOARD_PRESETS, PATTERNS, ELEMENT_KINDS, SHADOWS, LINE_DASHES, resolveBoardTheme } from '@/lib/boardThemes';

const muted = { color: 'hsl(var(--muted-foreground))' };
const on = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' };
const off = { borderColor: 'hsl(var(--border))', ...muted };
const title = 'mb-1.5 text-[11px] font-semibold uppercase tracking-wider';
const PART_LABEL = { bg: 'Fill', text: 'Text', border: 'Edge' };

// The colours the board has now, from the app's own theme.
function appColours() {
  const css = getComputedStyle(document.body), pen = document.createElement('canvas').getContext('2d');
  const hex = (name) => { pen.fillStyle = '#808080'; pen.fillStyle = `hsl(${css.getPropertyValue(name).trim().split(/\s+/).join(', ')})`; return pen.fillStyle; };
  return { canvas: hex('--muted'), card: hex('--card'), text: hex('--foreground'), accent: hex('--primary') };
}

// A colour picker with a reset link (empty = the theme's own colour).
function Swatch({ label, value, fallback, onChange }) {
  return (
    <label className="flex flex-col items-center gap-1 text-[11px]" style={muted}>
      <input type="color" value={value || fallback} onChange={(e) => onChange(e.target.value)}
        className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" style={value ? {} : { opacity: 0.55 }} />
      <span>{label}</span>
      {value ? <button type="button" onClick={(e) => { e.preventDefault(); onChange(''); }} className="-mt-1 text-[10px] underline">auto</button> : <span className="-mt-1 text-[10px] opacity-60">auto</span>}
    </label>
  );
}

// The look of one board: a preset, then anything changed by hand: colours,
// pattern and fonts; the fill, text and edge of each kind of card, their
// corners, edges and shadows; and the arrows.
export default function BoardThemePanel({ theme, onChange }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('board');
  const [kind, setKind] = useState('lore');
  const t = theme || { preset: 'default' };
  const resolved = resolveBoardTheme(t);
  const colors = resolved?.colors || appColours();
  const drawn = !['cork', 'none'].includes(resolved?.pattern || 'dots'); // the others have no colour or strength of their own
  const set = (patch) => onChange({ preset: 'default', ...t, ...patch });
  const setKindPart = (part, value) => {
    const cards = { ...(t.cards || {}) };
    const cur = { ...(cards[kind] || {}) };
    if (value) cur[part] = value; else delete cur[part];
    cards[kind] = cur;
    set({ cards });
  };
  const panel = { background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', color: 'hsl(var(--popover-foreground))' };
  const kindDef = ELEMENT_KINDS.find((k) => k.key === kind);
  const kindSet = (k) => Object.values(t.cards?.[k] || {}).some(Boolean);
  const link = t.link || {};

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium" style={panel} title="Change how this board looks">
        <Palette className="h-3.5 w-3.5" /> Theme
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-1 max-h-[75vh] w-80 space-y-3 overflow-y-auto rounded-xl p-3 shadow-xl" style={panel}>
            <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
              {[['board', 'Board'], ['cards', 'Cards'], ['arrows', 'Arrows']].map(([k, label]) => (
                <button key={k} onClick={() => setTab(k)} className="flex-1 rounded-md px-2 py-1 text-xs font-medium" style={tab === k ? on : muted}>{label}</button>
              ))}
            </div>

            {tab === 'board' && (
              <>
                <div>
                  <p className={title} style={muted}>Style</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {BOARD_PRESETS.map((p) => {
                      const sel = (t.preset || 'default') === p.id && !t.canvas && !t.card && !t.text && !t.accent;
                      const c = p.colors;
                      return (
                        <button key={p.id} onClick={() => onChange(p.id === 'default' ? null : { preset: p.id })} title={p.label}
                          className="overflow-hidden rounded-lg border-2 text-left" style={{ borderColor: sel ? 'hsl(var(--primary))' : 'hsl(var(--border))' }}>
                          <div className="relative h-9" style={{ background: c ? c.canvas : 'hsl(var(--muted))' }}>
                            <div className="absolute left-1.5 top-1.5 h-4 w-6 rounded-sm" style={{ background: c ? c.card : 'hsl(var(--card))' }} />
                            <div className="absolute bottom-1.5 right-1.5 h-2 w-2 rounded-full" style={{ background: c ? c.accent : 'hsl(var(--primary))' }} />
                            {sel && <Check className="absolute right-1 top-1 h-3 w-3" style={{ color: c ? c.text : 'hsl(var(--foreground))' }} />}
                          </div>
                          <p className="truncate px-1 py-0.5 text-[10px]">{p.label}</p>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-[10px]" style={muted}>Picking a style starts the board afresh from it.</p>
                </div>
                <div>
                  <p className={title} style={muted}>Colours</p>
                  <div className="grid grid-cols-4 gap-2 text-[11px]" style={muted}>
                    {[['canvas', 'Background'], ['card', 'Cards'], ['text', 'Text'], ['accent', 'Accent']].map(([k, label]) => (
                      <label key={k} className="flex flex-col items-center gap-1">
                        <input type="color" value={colors[k]} onChange={(e) => set({ [k]: e.target.value, ...(!resolved?.colors ? { ...colors, [k]: e.target.value } : {}) })}
                          className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <p className={title} style={muted}>Background pattern</p>
                  <div className="flex flex-wrap gap-1">
                    {PATTERNS.map(([id, label]) => (
                      <button key={id} onClick={() => set({ pattern: id })} className="rounded-md border px-2 py-0.5 text-[11px]"
                        style={(resolved?.pattern || 'dots') === id ? on : off}>{label}</button>
                    ))}
                  </div>
                </div>
                {drawn && <label className="flex items-center justify-between text-[11px]" style={muted}>
                  <span className="font-semibold uppercase tracking-wider">Pattern colour</span>
                  <span className="flex items-center gap-1.5">
                    <input type="color" value={t.patternColor || '#888888'} onChange={(e) => set({ patternColor: e.target.value })}
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0" />
                    {t.patternColor && <button onClick={() => set({ patternColor: '' })} className="underline">auto</button>}
                  </span>
                </label>}
                {drawn && <label className="flex items-center justify-between gap-3 text-[11px]" style={muted}>
                  <span className="font-semibold uppercase tracking-wider">Pattern strength</span>
                  <input type="range" min="0.05" max="1" step="0.05" value={resolved?.patternOpacity ?? (t.patternColor ? 0.6 : 0.35)}
                    onChange={(e) => set({ patternOpacity: Number(e.target.value) })} className="w-28 accent-[hsl(var(--primary))]" />
                </label>}
                <div>
                  <p className={title} style={muted}>Text font</p>
                  <FontSelect value={resolved?.font || ''} onChange={(font) => set({ font })} allowDefault="App font" className="text-xs" />
                </div>
                <div>
                  <p className={title} style={muted}>Title font</p>
                  <FontSelect value={t.titleFont || ''} onChange={(titleFont) => set({ titleFont })} allowDefault="Same as the text" className="text-xs" />
                </div>
              </>
            )}

            {tab === 'cards' && (
              <>
                <div>
                  <p className={title} style={muted}>Kind of card</p>
                  <div className="flex flex-wrap gap-1">
                    {ELEMENT_KINDS.map((k) => (
                      <button key={k.key} onClick={() => setKind(k.key)} className="rounded-md border px-2 py-0.5 text-[11px]"
                        style={kind === k.key ? on : off}>{k.label}{kindSet(k.key) ? ' •' : ''}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className={title} style={muted}>{kindDef.label}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {kindDef.parts.map((part) => (
                      <Swatch key={part} label={PART_LABEL[part]} value={t.cards?.[kind]?.[part] || ''}
                        fallback={part === 'text' ? colors.text : part === 'border' ? colors.accent : colors.card}
                        onChange={(v) => setKindPart(part, v)} />
                    ))}
                  </div>
                  {kind === 'lore' && (
                    <label className="mt-2 flex items-center gap-2 text-[11px]" style={muted}>
                      <input type="checkbox" checked={!!t.loreByCategory} onChange={(e) => set({ loreByCategory: e.target.checked })} />
                      Tint lore cards by category (characters, places, factions…)
                    </label>
                  )}
                  <p className="mt-1 text-[10px]" style={muted}>A card’s own colours (its colour button) come first.</p>
                </div>
                <div>
                  <p className={title} style={muted}>All cards</p>
                  <label className="mb-2 flex items-center justify-between gap-3 text-[11px]" style={muted}>
                    <span>Corners</span>
                    <input type="range" min="0" max="28" step="1" value={resolved?.radius ?? 8}
                      onChange={(e) => set({ radius: Number(e.target.value) })} className="w-32 accent-[hsl(var(--primary))]" />
                    <span className="w-8 text-right tabular-nums">{resolved?.radius ?? 8}px</span>
                  </label>
                  <label className="mb-2 flex items-center justify-between gap-3 text-[11px]" style={muted}>
                    <span>Edges</span>
                    <input type="range" min="0" max="6" step="0.5" value={resolved?.borderWidth ?? 1}
                      onChange={(e) => set({ borderWidth: Number(e.target.value) })} className="w-32 accent-[hsl(var(--primary))]" />
                    <span className="w-8 text-right tabular-nums">{resolved?.borderWidth ?? 1}px</span>
                  </label>
                  <div className="flex items-center justify-between gap-2 text-[11px]" style={muted}>
                    <span>Shadow</span>
                    <span className="flex gap-1">
                      {SHADOWS.map(([id, label]) => (
                        <button key={id} onClick={() => set({ shadow: id })} className="rounded-md border px-2 py-0.5"
                          style={(resolved?.shadow || 'soft') === id ? on : off}>{label}</button>
                      ))}
                    </span>
                  </div>
                </div>
              </>
            )}

            {tab === 'arrows' && (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <Swatch label="Colour" value={link.color || ''} fallback="#f97316" onChange={(color) => set({ link: { ...link, color } })} />
                </div>
                <label className="flex items-center justify-between gap-3 text-[11px]" style={muted}>
                  <span>Thickness</span>
                  <input type="range" min="1" max="8" step="0.5" value={link.width || 2.5}
                    onChange={(e) => set({ link: { ...link, width: Number(e.target.value) } })} className="w-32 accent-[hsl(var(--primary))]" />
                  <span className="w-8 text-right tabular-nums">{link.width || 2.5}</span>
                </label>
                <div className="flex items-center justify-between gap-2 text-[11px]" style={muted}>
                  <span>Line</span>
                  <span className="flex gap-1">
                    {LINE_DASHES.map(([id, label]) => (
                      <button key={id} onClick={() => set({ link: { ...link, dash: id } })} className="rounded-md border px-2 py-0.5"
                        style={(link.dash || 'solid') === id ? on : off}>{label}</button>
                    ))}
                  </span>
                </div>
                <p className="text-[10px]" style={muted}>An arrow given its own colour keeps it.</p>
              </>
            )}

            <button onClick={() => onChange(null)} className="text-[11px] underline" style={muted}>Reset everything to the app theme</button>
          </div>
        </>
      )}
    </div>
  );
}
