import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Plus, Sprout, Pencil, Trash2, ChevronDown, Search, MoreVertical, Paintbrush, SprayCan } from 'lucide-react';
import BiomeEditor, { askDeleteBiome } from '@/components/map/BiomeEditor';
import { hexToRgb, BIOME_GROUPS, BUILTIN_BIOMES } from '@/lib/biomes';
import { patternCss } from '@/lib/biomePatterns';

const muted = { color: 'hsl(var(--muted-foreground))' };
const same = (a, b) => { const x = hexToRgb(a), y = hexToRgb(b); return x[0] === y[0] && x[1] === y[1] && x[2] === y[2]; };

// The paint brush's biome picker: a searchable menu of every biome (built-in
// and this universe's own) with colour previews, grouped by kind. Your own
// biomes have a ⋮ menu to edit or delete them. Next to it: a free colour and
// the eraser. Painting a biome's colour paints that biome.
const MODES = [
  { id: 'brush', label: 'Brush', icon: Paintbrush, title: 'Paint the biome solidly' },
  { id: 'blend', label: 'Blend', icon: SprayCan, title: 'Lay the biome down softly and let borders run into each other' },
  { id: 'erase', label: 'Eraser', icon: Eraser, title: 'Erase paint' },
];

// mode: 'brush' | 'blend' | 'erase' · follow, onFollow: whether painting replaces the trees planted there · inEra: an era is being painted
export default function PaintPalette({ paintColor, isErasing, onColor, onToggleErase, biomeSet, onRecolour, mode = isErasing ? 'erase' : 'brush', onMode, amount = 0.8, onAmount, follow = true, onFollow, inEra = false }) {
  const [editing, setEditing] = useState(null); // null | 'new' | biome record
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [menuFor, setMenuFor] = useState(null); // biome id whose ⋮ menu is open
  const boxRef = useRef(null);
  const searchRef = useRef(null);
  const biomes = biomeSet?.biomes || BUILTIN_BIOMES;
  const selected = !isErasing && biomes.find((b) => same(b.color, paintColor));

  useEffect(() => {
    if (!open) return undefined;
    setTimeout(() => searchRef.current?.focus(), 0);
    const away = (e) => { if (!boxRef.current?.contains(e.target)) { setOpen(false); setMenuFor(null); } };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [open]);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const shown = biomes.filter((b) => !term || `${b.name} ${b.group || ''}`.toLowerCase().includes(term));
    const order = ['Your biomes', ...BIOME_GROUPS];
    const byGroup = new Map();
    shown.forEach((b) => { const g = b.group || 'Other'; if (!byGroup.has(g)) byGroup.set(g, []); byGroup.get(g).push(b); });
    return [...byGroup.entries()].sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  }, [biomes, q]);
  const first = groups[0]?.[1]?.[0];

  const pick = (b) => { onColor(b.color); setOpen(false); setQ(''); setMenuFor(null); };
  // Edit the stored record (with its description), not the trimmed menu copy.
  const edit = (b) => { setMenuFor(null); setOpen(false); setEditing(biomeSet?.custom?.find((c) => c.id === b.id) || b); };
  const remove = async (b) => {
    setMenuFor(null);
    setOpen(false);
    const ans = await askDeleteBiome(b, !!onRecolour);
    if (!ans) return;
    const oldLookup = biomeSet.lookup;
    if (ans.erase) await onRecolour?.(b.id, oldLookup, null);
    await biomeSet.deleteBiome(b.id);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium" style={muted}>Biome</span>
      <div className="relative" ref={boxRef}>
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open}
          className="flex h-8 min-w-[11rem] items-center gap-2 rounded-md border px-2 text-xs font-medium"
          style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
          {isErasing
            ? <Eraser className="h-4 w-4" style={muted} />
            : <span className="h-4 w-4 shrink-0 rounded border" style={{ background: selected ? patternCss(selected, 5) : paintColor, borderColor: 'hsl(var(--border))' }} />}
          <span className="min-w-0 flex-1 truncate text-left">{isErasing ? 'Eraser' : selected ? selected.name : 'Custom colour'}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0" style={muted} />
        </button>
        {open && (
          <div className="absolute left-0 top-full z-40 mt-1 w-72 overflow-hidden rounded-lg border shadow-xl"
            style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }}>
            <div className="flex items-center gap-2 border-b px-2" style={{ borderColor: 'hsl(var(--border))' }}>
              <Search className="h-3.5 w-3.5 shrink-0" style={muted} />
              <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search biomes…"
                onKeyDown={(e) => { if (e.key === 'Enter' && first) pick(first); if (e.key === 'Escape') setOpen(false); }}
                className="h-9 w-full bg-transparent text-sm outline-none" style={{ color: 'hsl(var(--popover-foreground))' }} />
            </div>
            <div className="max-h-80 overflow-y-auto p-1">
              {groups.length === 0 && <p className="px-2 py-3 text-xs" style={muted}>No biome matches “{q}”.</p>}
              {groups.map(([g, list]) => (
                <div key={g}>
                  <p className="px-2 pb-0.5 pt-2 text-[10px] font-semibold uppercase tracking-wider" style={muted}>{g}</p>
                  {list.map((b) => {
                    const isSel = selected?.id === b.id;
                    return (
                      <div key={b.id} className="relative flex items-center rounded-md hover:bg-[hsl(var(--muted))]"
                        style={isSel ? { background: 'hsl(var(--muted))' } : {}}>
                        <button onClick={() => pick(b)} className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm">
                          <span className="h-5 w-5 shrink-0 rounded border" style={{ background: patternCss(b, 6), borderColor: 'hsl(var(--border))' }} />
                          <span className="min-w-0 flex-1 truncate">{b.name}</span>
                        </button>
                        {b.custom && biomeSet && (
                          <button onClick={() => setMenuFor((v) => (v === b.id ? null : b.id))} title="Edit or delete"
                            className="mr-1 shrink-0 rounded p-1 hover:bg-[hsl(var(--background))]">
                            <MoreVertical className="h-3.5 w-3.5" style={muted} />
                          </button>
                        )}
                        {b.builtin && biomeSet?.plantBuiltin && (
                          <button onClick={() => edit(b)} title={`Choose the trees and bushes that grow on ${b.name}`} aria-label={`What grows on ${b.name}`}
                            className="mr-1 shrink-0 rounded p-1 hover:bg-[hsl(var(--background))]">
                            <Sprout className="h-3.5 w-3.5" style={b.plants ? { color: 'hsl(var(--primary))' } : muted} />
                          </button>
                        )}
                        {menuFor === b.id && (
                          <div className="absolute right-1 top-full z-50 w-32 rounded-md border p-1 shadow-lg"
                            style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }}>
                            <button onClick={() => edit(b)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))]">
                              <Pencil className="h-3 w-3" /> Edit
                            </button>
                            <button onClick={() => remove(b)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))]"
                              style={{ color: 'hsl(var(--destructive))' }}>
                              <Trash2 className="h-3 w-3" /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            {biomeSet && (
              <button onClick={() => { setOpen(false); setEditing('new'); }}
                className="flex w-full items-center gap-2 border-t px-3 py-2 text-left text-xs font-medium hover:bg-[hsl(var(--muted))]"
                style={{ borderColor: 'hsl(var(--border))' }}>
                <Plus className="h-3.5 w-3.5" /> New biome
              </button>
            )}
          </div>
        )}
      </div>
      <label className="flex cursor-pointer items-center gap-1 text-xs" style={muted} title="Paint any colour (not a named biome)">
        Custom
        <input type="color" value={paintColor.startsWith('#') ? paintColor : '#000000'}
          onChange={e => onColor(e.target.value)}
          className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0" />
      </label>
      {onMode ? (
        <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
          {MODES.map(({ id, label, icon: Icon, title }) => (
            <button key={id} onClick={() => onMode(id)} title={title}
              className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-medium"
              style={mode === id ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : muted}>
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      ) : (
        <button onClick={onToggleErase} title="Erase Paint"
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs"
          style={isErasing ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : muted}>
          <Eraser className="h-3.5 w-3.5" /> Erase
        </button>
      )}
      {mode === 'blend' && onAmount && (
        <label className="block w-full min-w-[12rem] text-xs" title="Drag along a border and the biomes run softly into each other. Go over it again to soften it more.">
          <span className="flex justify-between gap-3">How much {selected ? selected.name : 'colour'} <span className="tabular-nums" style={muted}>{amount < 0.03 ? 'none, only soften borders' : `${Math.round(amount * 100)}%`}</span></span>
          <input type="range" min="0" max="1" step="0.05" value={amount} onChange={(e) => onAmount(Number(e.target.value))} className="mt-1 w-full" />
        </label>
      )}
      {mode !== 'erase' && onFollow && (inEra
        ? <p className="w-full text-xs" style={muted}>In this era, the trees of a biome replace the ones planted there. Other eras keep theirs.</p>
        : <label className="flex w-full cursor-pointer items-center gap-2 text-xs" title="Trees planted with the tree brush make way for the ones that grow on the biome you paint">
          <input type="checkbox" checked={follow} onChange={(e) => onFollow(e.target.checked)} className="accent-[hsl(var(--primary))]" /> Replace planted trees with the biome’s own
        </label>)}
      {editing && biomeSet && (
        <BiomeEditor
          biome={editing === 'new' ? null : editing}
          biomes={biomes}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            if (editing.builtin) { await biomeSet.plantBuiltin(editing, data.plants); return; }
            if (editing === 'new') { const rec = await biomeSet.addBiome(data); onColor(rec.color); return; }
            const oldLookup = biomeSet.lookup; // reads the old colour as this biome
            const recolour = !same(editing.color, data.color);
            await biomeSet.updateBiome(editing.id, data);
            if (recolour) {
              if (same(paintColor, editing.color)) onColor(data.color);
              onRecolour?.(editing.id, oldLookup, data.color);
            }
          }}
          onDelete={editing === 'new' ? null : async (erase) => {
            const oldLookup = biomeSet.lookup;
            if (erase) await onRecolour?.(editing.id, oldLookup, null);
            await biomeSet.deleteBiome(editing.id);
          }}
          canRecolour={!!onRecolour}
        />
      )}
    </div>
  );
}
