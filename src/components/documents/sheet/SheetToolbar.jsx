import React, { useState } from 'react';
import {
  Undo2, Redo2, Bold, Italic, Underline, Strikethrough, Baseline, PaintBucket, Grid2x2, AlignLeft, AlignCenter, AlignRight, WrapText, TableCellsMerge, Snowflake,
  ArrowDownUp, Sigma, Search, ZoomIn, ZoomOut, Rows3, X, ChevronUp, ChevronDown, AlignVerticalJustifyCenter,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { FORMATS } from '@/lib/sheets/format';

const COLORS = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#78716c', '#fecaca', '#fed7aa', '#fef3c7', '#d9f99d', '#a7f3d0', '#cffafe', '#bfdbfe', '#ddd6fe', '#fbcfe8', '#e7e5e4', '#7f1d1d', '#7c2d12', '#78350f', '#365314', '#064e3b', '#164e63', '#1e3a8a', '#4c1d95', '#831843', '#1c1917'];

export function ToolButton({ label, on, children, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={on} {...props}
      className="flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 text-xs transition hover:bg-[hsl(var(--muted))] disabled:opacity-35"
      style={on ? { background: 'hsl(var(--primary) / 0.25)' } : undefined}>{children}</button>
  );
}
const Bar = () => <span className="mx-0.5 h-5 w-px shrink-0" style={{ background: 'hsl(var(--border))' }} />;
const I = 'h-4 w-4';

function ColorButton({ label, icon: Icon, value, onPick, none, back }) {
  const [open, setOpen] = useState(false);
  const pick = (c) => { setOpen(false); onPick(c); };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" title={label} aria-label={label} className="flex h-8 w-8 shrink-0 flex-col items-center justify-center rounded-md hover:bg-[hsl(var(--muted))]">
          <Icon className={I} /><span className="mt-0.5 h-1 w-4 rounded-sm border" style={{ background: value || 'transparent', borderColor: 'hsl(var(--border))' }} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-3" onCloseAutoFocus={(e) => { e.preventDefault(); back(); }}>
        <p className="mb-2 text-xs font-medium">{label}</p>
        <div className="grid grid-cols-10 gap-1">
          {COLORS.map((c) => <button key={c} type="button" title={c} aria-label={c} onClick={() => pick(c)} className="h-5 w-5 rounded border" style={{ background: c, borderColor: value === c ? 'hsl(var(--foreground))' : 'hsl(var(--border))' }} />)}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 text-xs">
          <button type="button" onClick={() => pick('')} className="rounded-md border px-2 py-1 hover:bg-muted">{none}</button>
          <label className="flex items-center gap-1.5">Any colour <input type="color" value={value || '#3b82f6'} onChange={(e) => onPick(e.target.value)} className="h-6 w-8 cursor-pointer rounded border bg-transparent" /></label>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function MenuItems({ items, Item, Separator }) {
  return items.map((x, i) => (x === '-' ? <Separator key={i} /> : (
    <Item key={x.label} disabled={x.disabled} onSelect={x.run} className="gap-2">{x.label}{x.keys && <span className="ml-auto pl-4 text-xs opacity-60">{x.keys}</span>}</Item>
  )));
}

function ToolMenu({ label, icon: Icon, text, items, back, children }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" title={label} aria-label={label} className="flex h-8 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs hover:bg-[hsl(var(--muted))]"><Icon className={I} />{text && <span className="hidden xl:inline">{text}</span>}</button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-[70vh] min-w-52 overflow-y-auto" onCloseAutoFocus={(e) => { e.preventDefault(); back(); }}>
        {items && <MenuItems items={items} Item={DropdownMenuItem} Separator={DropdownMenuSeparator} />}
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const TOTALS = [['SUM', 'Sum', 'adds them up'], ['AVERAGE', 'Average', 'the mean'], ['COUNT', 'Count', 'how many numbers'], ['MIN', 'Smallest', ''], ['MAX', 'Largest', '']];
const HELP = [['IF(test, yes, no)', 'one thing or another'], ['COUNTIF(cells, "elf")', 'how many match'], ['SUMIF(cells, "elf", amounts)', 'adds up the matching ones'], ['XLOOKUP(name, names, values)', 'finds a name and gives its value'], ['TEXTJOIN(", ", TRUE, cells)', 'joins words together'], ['ROUND(number, 2)', 'rounds it'], ['RANDBETWEEN(1, 20)', 'rolls a d20']];

export default function SheetToolbar({ s, on, history, zoom, setZoom, menus, find, back }) {
  const fmt = s.nf || '';
  return (
    <div className="flex items-center gap-0.5 overflow-x-auto border-b px-2 py-1 md:flex-wrap md:overflow-visible" role="toolbar" aria-label="Spreadsheet tools"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--card-foreground))' }}>
      <ToolButton label="Undo (Ctrl/⌘ Z)" disabled={!history.undo} onClick={on.undo}><Undo2 className={I} /></ToolButton>
      <ToolButton label="Redo (Ctrl/⌘ Shift Z)" disabled={!history.redo} onClick={on.redo}><Redo2 className={I} /></ToolButton>
      <Bar />
      <ToolButton label="Bold (Ctrl/⌘ B)" on={!!s.b} onClick={() => on.toggle('b')}><Bold className={I} /></ToolButton>
      <ToolButton label="Italic (Ctrl/⌘ I)" on={!!s.i} onClick={() => on.toggle('i')}><Italic className={I} /></ToolButton>
      <ToolButton label="Underline (Ctrl/⌘ U)" on={!!s.u} onClick={() => on.toggle('u')}><Underline className={I} /></ToolButton>
      <ToolButton label="Strikethrough" on={!!s.x} onClick={() => on.toggle('x')}><Strikethrough className={I} /></ToolButton>
      <select title="Text size" aria-label="Text size" value={s.size || ''} onChange={(e) => { on.style({ size: Number(e.target.value) || 0 }); back(); }} className="h-8 shrink-0 rounded-md border bg-transparent px-1 text-xs" style={{ borderColor: 'hsl(var(--border))' }}>
        <option value="">Size</option>
        {[...new Set([8, 9, 10, 11, 12, 14, 16, 18, 24, 32, ...(s.size ? [s.size] : [])])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      <ColorButton label="Text colour" icon={Baseline} value={s.color} none="Automatic" onPick={(color) => on.style({ color })} back={back} />
      <ColorButton label="Cell colour" icon={PaintBucket} value={s.bg} none="No colour" onPick={(bg) => on.style({ bg })} back={back} />
      <ToolMenu label="Borders" icon={Grid2x2} back={back} items={[['all', 'All borders'], ['out', 'Around the outside'], ['t', 'Top'], ['b', 'Bottom'], ['none', 'No borders']].map(([k, label]) => ({ label, run: () => on.borders(k) }))} />
      <Bar />
      <ToolButton label="Align left" on={s.al === 'left'} onClick={() => on.style({ al: s.al === 'left' ? '' : 'left' })}><AlignLeft className={I} /></ToolButton>
      <ToolButton label="Centre" on={s.al === 'center'} onClick={() => on.style({ al: s.al === 'center' ? '' : 'center' })}><AlignCenter className={I} /></ToolButton>
      <ToolButton label="Align right" on={s.al === 'right'} onClick={() => on.style({ al: s.al === 'right' ? '' : 'right' })}><AlignRight className={I} /></ToolButton>
      <ToolMenu label="Up and down" icon={AlignVerticalJustifyCenter} back={back} items={[['top', 'Top'], ['middle', 'Middle'], ['', 'Bottom']].map(([va, label]) => ({ label, run: () => on.style({ va }) }))} />
      <ToolButton label="Wrap long text onto more lines" on={!!s.wrap} onClick={() => on.toggle('wrap')}><WrapText className={I} /></ToolButton>
      <ToolButton label={menus.merged ? 'Split the merged cells' : 'Merge the selected cells'} on={menus.merged} disabled={!menus.canMerge} onClick={on.merge}><TableCellsMerge className={I} /></ToolButton>
      <Bar />
      <select title="How numbers look" aria-label="How numbers look" value={fmt} onChange={(e) => { on.style({ nf: e.target.value }); back(); }} className="h-8 w-28 shrink-0 overflow-hidden whitespace-nowrap rounded-md border bg-transparent px-1 text-xs" style={{ borderColor: 'hsl(var(--border))' }}>
        {FORMATS.map(([v, label, eg]) => <option key={label} value={v}>{label}{eg ? ` · ${eg}` : ''}</option>)}
        {!FORMATS.some(([v]) => v === fmt) && <option value={fmt}>Custom ({fmt})</option>}
      </select>
      <ToolMenu label="Totals and formulas" icon={Sigma} text="Formulas" back={back}>
        {TOTALS.map(([fn, label, note]) => <DropdownMenuItem key={fn} onSelect={() => on.total(fn)}>{label}{note && <span className="ml-auto pl-4 text-xs opacity-60">{note}</span>}</DropdownMenuItem>)}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-normal opacity-70">Type = in a cell to start a formula, such as:</DropdownMenuLabel>
        {HELP.map(([f, note]) => <DropdownMenuItem key={f} onSelect={() => on.formula(f)} className="gap-4"><code className="text-xs">={f}</code><span className="ml-auto text-xs opacity-60">{note}</span></DropdownMenuItem>)}
      </ToolMenu>
      <ToolMenu label="Rows and columns" icon={Rows3} text="Rows & columns" items={menus.rows} back={back} />
      <ToolMenu label="Sort" icon={ArrowDownUp} text="Sort" items={menus.sort} back={back}>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={menus.header} onCheckedChange={on.header}>The top row is headings</DropdownMenuCheckboxItem>
      </ToolMenu>
      <ToolMenu label="Freeze rows and columns" icon={Snowflake} text="Freeze" items={menus.freeze} back={back} />
      <ToolButton label="Find (Ctrl/⌘ F)" on={find} onClick={on.find}><Search className={I} /></ToolButton>
      <div className="ml-auto flex shrink-0 items-center rounded-lg border px-0.5" style={{ borderColor: 'hsl(var(--border))' }}>
        <button type="button" title="Zoom out" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(2)))} className="rounded p-1 hover:bg-[hsl(var(--muted))]"><ZoomOut className={I} /></button>
        <button type="button" title="Actual size" onClick={() => setZoom(1)} className="w-10 text-xs tabular-nums">{Math.round(zoom * 100)}%</button>
        <button type="button" title="Zoom in" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(2)))} className="rounded p-1 hover:bg-[hsl(var(--muted))]"><ZoomIn className={I} /></button>
      </div>
    </div>
  );
}

export function FindBar({ query, setQuery, count, at, go, onClose }) {
  return (
    <div className="absolute right-4 top-8 z-20 flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs shadow-lg" role="search" style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderColor: 'hsl(var(--border))' }}>
      <Search className="h-3.5 w-3.5 opacity-60" />
      <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find in every sheet…" aria-label="Find in every sheet" className="w-40 bg-transparent px-1 py-0.5 outline-none"
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); go(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { e.preventDefault(); onClose(); } }} />
      <span className="min-w-12 text-center tabular-nums opacity-70" aria-live="polite">{query ? (count ? `${at + 1} of ${count}` : 'None') : ''}</span>
      <button type="button" title="Previous" aria-label="Previous" disabled={!count} onClick={() => go(-1)} className="rounded p-1 hover:bg-muted disabled:opacity-40"><ChevronUp className="h-3.5 w-3.5" /></button>
      <button type="button" title="Next" aria-label="Next" disabled={!count} onClick={() => go(1)} className="rounded p-1 hover:bg-muted disabled:opacity-40"><ChevronDown className="h-3.5 w-3.5" /></button>
      <button type="button" title="Close" aria-label="Close" onClick={onClose} className="rounded p-1 hover:bg-muted"><X className="h-3.5 w-3.5" /></button>
    </div>
  );
}
