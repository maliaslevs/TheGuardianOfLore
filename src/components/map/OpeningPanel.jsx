import React, { useState } from 'react';
import { CopyPlus, Sparkles, Trash2 } from 'lucide-react';
import DoorColours from '@/components/map/DoorColours';
import { OPENING_KINDS, OPENING_GROUPS, openingBase, openingKind, openingHeights, isDoor, isWindow, newSeed } from '@/lib/floorplan';

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };
const border = { borderColor: 'hsl(var(--border))' };
const box = 'h-7 w-16 rounded border bg-transparent px-1 text-xs';
const r2 = (n) => Math.round(n * 100) / 100;

// A number you can type in peace: it counts once you press Enter, step it or leave the box.
function NumberBox({ value, min, step, onChange }) {
  const [text, setText] = useState(null);
  const done = () => { const v = parseFloat(text); setText(null); if (v >= min && v !== value) onChange(v); };
  return (
    <input type="number" min={min} step={step} value={text ?? value} className={box} style={{ ...border, ...fg }} onBlur={() => text !== null && done()} onKeyDown={(e) => { if (e.key === 'Enter') done(); }}
      onChange={(e) => { if (e.nativeEvent.inputType) setText(e.target.value); else { setText(null); const v = parseFloat(e.target.value); if (v >= min) onChange(v); } }} />
  );
}

// The chosen door, window or archway on a floorplan: its kind, size and which way it opens.
//   tall: how much taller than usual the rooms beside it are · most: the highest it can reach, in metres
//   leads: [{ side, name, link, open() }]: where it leads from each of its sides
//   opening: the wall's opening · plan: for its scale · update(patch) · copyRow: its Copy and Cut buttons · onCopy(): put in more like it · onRemove()
export default function OpeningPanel({ opening, plan, tall = 1, most = Infinity, leads = [], update, copyRow = null, onCopy, onRemove }) {
  const [lo, up] = openingHeights(opening, tall), hi = Math.min(up, most), win = isWindow(opening.kind), own = opening.lo != null || opening.hi != null;
  const num = (label, value, set, min = 0) => (
    <div className="mb-2 flex items-center gap-1 text-xs" style={muted}>
      <span className="w-14">{label}</span>
      <NumberBox min={min} step={0.1} value={r2(value)} onChange={set} />
      <span>m</span>
    </div>
  );
  return (
    <div className="mb-4 rounded-lg border p-2" style={border}>
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider" style={muted}>{openingKind(opening.kind).label}</p>
      <select value={opening.kind} onChange={(e) => update({ kind: e.target.value, lo: undefined, hi: undefined })}
        className="mb-2 h-8 w-full rounded-md border bg-transparent px-2 text-sm" style={{ ...border, ...fg }}>
        {OPENING_GROUPS.map((grp) => <optgroup key={grp} label={grp}>{OPENING_KINDS.filter((k) => k.group === grp).map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</optgroup>)}
      </select>
      <div className="mb-2 flex items-center gap-1 text-xs" style={muted}>
        <span className="w-14">Width</span>
        <NumberBox min={0.2} step={0.25} value={r2(opening.width)} onChange={(v) => update({ width: v })} />
        <span>squares ({+(opening.width * plan.unit).toFixed(1)} {plan.unit_label})</span>
      </div>
      {win && num('Sill', lo, (v) => update({ lo: Math.min(v, Math.min(hi, most) - 0.2), hi }))}
      {num(win ? 'Top' : 'Height', hi, (v) => update({ hi: Math.max(Math.min(v, most), lo + 0.2), ...(win ? { lo } : {}) }), 0.4)}
      <p className="mb-2 text-[10px]" style={muted}>Drag the white squares at its ends to resize it on the plan.{win && ' Windows at different heights can go over one another; click again to choose the next one.'}{own && <> <button className="underline" onClick={() => update({ lo: undefined, hi: undefined })}>Usual height</button></>}</p>
      {isDoor(opening.kind) && (
        <div className="mb-2 flex gap-3 text-xs">
          <button className="underline" onClick={() => update({ flip: (opening.flip || 0) ^ 1 })}>Open the other way</button>
          {openingBase(opening.kind) === 'door' && <button className="underline" onClick={() => update({ flip: (opening.flip || 0) ^ 2 })}>Hinge on the other side</button>}
        </div>
      )}
      {openingKind(opening.kind).form === 'cave' && <button className="mb-2 text-xs underline" onClick={() => update({ sd: newSeed() })}>Another shape</button>}
      <div className="mb-3 text-xs" style={muted}><DoorColours key={opening.id} opening={opening} update={update} /></div>
      {leads.length > 0 && <div className="mb-3 text-xs" style={muted}><p className="mb-1">Leads somewhere far away</p>{leads.map((l) => <button key={l.side} onClick={l.open} className="mb-1 flex w-full items-center gap-1.5 rounded border px-2 py-1 text-left hover:bg-[hsl(var(--muted))]" style={{ ...border, ...fg }}><Sparkles className="h-3 w-3 shrink-0" style={{ color: l.link?.g || 'hsl(var(--primary))' }} /><span className="min-w-0 flex-1 break-words">{l.name}: {l.link ? l.link.n : 'link to another door…'}</span></button>)}</div>}
      {opening.kind === 'secret' && <p className="mb-2 text-[10px]" style={muted}>The wall looks whole; an S marks the hidden door.</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
        {copyRow}
        <button onClick={onCopy} className="flex items-center gap-1 underline" style={fg} title="Copy it with its size, then click the walls where the copies should go (⌘D)">
          <CopyPlus className="h-3.5 w-3.5" /> Duplicate
        </button>
        <button onClick={onRemove} className="flex items-center gap-1" style={{ color: 'hsl(var(--destructive))' }}>
          <Trash2 className="h-3.5 w-3.5" /> Remove
        </button>
      </div>
    </div>
  );
}