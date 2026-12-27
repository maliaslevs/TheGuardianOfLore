import React, { useMemo } from 'react';
import { FilePlus2 } from 'lucide-react';
import useModelShelf from '@/hooks/useModelShelf';
import { houseId, shelveGroups } from '@/lib/models/shelf';
import useShellPictures from '@/hooks/useShellPictures';
import { houseShell, shellsFor } from '@/lib/landscape/houseShells';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const Tile = ({ on, label, title, onClick, children }) => (
  <button type="button" onClick={onClick} aria-pressed={on} title={title} className="flex flex-col items-center rounded-lg border p-1 text-center text-[11px] leading-tight hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--foreground))', ...(on ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--muted))' } : { borderColor: 'transparent' }) }}>{children}<span lang="en" className="line-clamp-2 w-full hyphens-auto break-words">{label}</span></button>);

// What a new floorplan of a kind of building starts from: an empty sheet, or one of the ready-made buildings with its rooms drawn.
//   value: the building's key, '' for an empty sheet · onChange(key, building)
export default function TemplatePicker({ type, value, onChange, furnished, onFurnished }) {
  const { shelf } = useModelShelf(), groups = useMemo(() => shelveGroups(shellsFor(type), shelf, (s) => houseId(s.key), (g) => `${g} (buildings)`), [type, shelf]), pics = useShellPictures(groups.flatMap(([, l]) => l.map((s) => s.key))), one = value && houseShell(value);
  return (
    <div className="mt-3 text-xs" style={muted}>
      <span className="mb-1 block font-medium">Template</span>
      <div className="max-h-64 overflow-y-auto rounded-lg border p-2" style={line}>
        <div className="grid grid-cols-4 gap-1"><Tile on={!value} label="Empty sheet" title="Draw every room yourself" onClick={() => onChange('')}><span className="flex h-14 w-14 items-center justify-center"><FilePlus2 className="h-6 w-6" style={muted} /></span></Tile>{groups.length === 1 && groups[0][1].map((s) => <Tile key={s.key} on={value === s.key} label={s.label} title={s.about} onClick={() => onChange(s.key, s)}>{pics[s.key] ? <img src={pics[s.key]} alt="" className="h-14 w-14" /> : <span className="h-14 w-14" />}</Tile>)}</div>
        {groups.length > 1 && groups.map(([g, list]) => <div key={g} role="group" aria-label={g} className="mt-2"><div className="mb-0.5 font-semibold">{g}</div><div className="grid grid-cols-4 gap-1">{list.map((s) => <Tile key={s.key} on={value === s.key} label={s.label} title={s.about} onClick={() => onChange(s.key, s)}>{pics[s.key] ? <img src={pics[s.key]} alt="" className="h-14 w-14" /> : <span className="h-14 w-14" />}</Tile>)}</div></div>)}
      </div>
      {one && <><p className="mt-2">{one.about ? `${one.about}. ` : ''}{one.floors.length > 1 ? `${one.floors.length} floors. ` : ''}Everything in it can be changed afterwards.</p>
        <label className="mt-2 flex items-center gap-2" style={{ color: 'hsl(var(--foreground))' }}><input type="checkbox" checked={furnished} onChange={(e) => onFurnished(e.target.checked)} /> Furnish the rooms</label></>}
    </div>);
}
