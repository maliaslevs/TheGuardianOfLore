import React, { useState } from 'react';
import { BookmarkPlus, ChevronDown, ChevronRight, MoreVertical } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/use-toast';
import useMapSettings, { saveMapSettings } from '@/hooks/useMapSettings';
import { confirmDialog, promptDialog } from '@/lib/dialogs';
import { TREES } from '@/lib/landscape/trees';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, MOST = 60, NAME = 60;
const kindsOf = (b) => (b.mode === 'one' ? [b.one] : b.kinds).filter((k) => TREES[k]);
const lookIn = (b, k) => [k, ...(b.colours[k] || [TREES[k].bark, TREES[k].leaf])];
const good = (list) => (Array.isArray(list) ? list.filter((p) => p?.id && p.brush) : []), shown = (b) => (b.mode === 'blend' ? [] : kindsOf(b).slice(0, 3).map((k) => lookIn(b, k)));
export const savedLooks = (list) => good(list).flatMap((p) => shown(p.brush)); // the trees to have pictures of
// the saved brushes that plant something, as what a biome can grow: { id, name, plants }
export const savedWoods = (list) => good(list).filter((p) => p.brush.mode !== 'blend' && kindsOf(p.brush).length).map(({ id, name, brush: b }) => ({ id, name, plants: { mix: kindsOf(b).map((k) => lookIn(b, k)), ...(b.mode === 'one' ? {} : { thick: b.thick }), size: b.scale, vary: b.vary } }));
// What a saved brush keeps. For blending, the trees don't matter: only the brush itself.
const keep = ({ mode, size, kinds, one, colours, thick, scale, vary, soft, rows, way, grown }) => {
  if (mode === 'blend') return { mode, size, soft }; const used = mode === 'one' ? [one] : kinds, own = Object.fromEntries(used.filter((k) => colours[k]).map((k) => [k, colours[k]]));
  return mode === 'one' ? { mode, one, colours: own, scale, vary } : { mode, size, kinds, colours: own, thick, scale, vary, ...(rows && { rows, way, grown: grown ?? 1 }) };
};
// Its own colours come with it; a tree it shows in the usual ones goes back to those.
const patchOf = (b, now) => {
  if (b.mode === 'blend') return b; const used = kindsOf(b), colours = { ...now.colours }; if (!used.length) return null; for (const k of used) delete colours[k];
  return { ...b, ...(b.mode === 'one' ? {} : { kinds: used, rows: !!b.rows }), colours: { ...colours, ...b.colours } };
};
const same = (a, b) => { const flat = (q) => JSON.stringify(Object.entries(q).map(([k, v]) => [k, k === 'kinds' ? [...v].sort() : k === 'colours' ? Object.entries(v).sort() : v]).sort()); return flat(a) === flat(b); };
const tell = (b) => {
  if (b.mode === 'blend') return 'Blend'; const names = kindsOf(b).map((k) => TREES[k].name), size = Math.round(b.scale * 100);
  return `${b.mode === 'one' ? 'Single ' : ''}${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}${size === 100 ? '' : ` · ${size}%`}`;
};

// Tree brushes saved under a name, on the user's account: they are there on every map and device.
//   shot(look): the picture of a tree, once it is drawn
export default function SavedTreeBrushes({ brush, onBrush, shot }) {
  const { tree_brushes: saved } = useMapSettings(), list = good(saved), [open, setOpen] = useState(true), now = keep(brush);
  const change = async (fn) => { try { await saveMapSettings((s) => ({ tree_brushes: fn(Array.isArray(s.tree_brushes) ? s.tree_brushes : []) })); return true; } catch (err) { console.error(err); toast({ title: 'Your brushes could not be saved', description: 'Please check your connection and try again.', variant: 'destructive' }); return false; } };
  const ask = async (title, was) => (await promptDialog({ title, message: 'Name for the brush:', defaultValue: was, confirmLabel: 'Save' }))?.trim().slice(0, NAME);
  const add = async () => {
    if (list.length >= MOST) { toast({ title: `You already have ${MOST} saved brushes`, description: 'Delete one you no longer use first.' }); return; }
    const first = brush.mode === 'blend' ? 'Soft blend' : `${TREES[kindsOf(brush)[0]].name}${brush.mode === 'one' ? '' : ' wood'}`, name = await ask('Save this brush', first); if (!name) return;
    setOpen(true); if (await change((l) => [...l, { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, brush: now }])) toast({ title: `Saved “${name}”` });
  };
  const rename = async (p) => { const name = await ask('Rename the brush', p.name); if (name) change((l) => l.map((q) => (q.id === p.id ? { ...q, name } : q))); };
  const update = async (p) => { if (await change((l) => l.map((q) => (q.id === p.id ? { ...q, brush: now } : q)))) toast({ title: `Updated “${p.name}”` }); };
  const remove = async (p) => { if (await confirmDialog({ title: `Delete the brush “${p.name}”?`, message: 'The trees you planted with it stay.', confirmLabel: 'Delete', danger: true })) change((l) => l.filter((q) => q.id !== p.id)); };
  const Fold = open ? ChevronDown : ChevronRight;
  return (
    <section aria-label="My brushes" className="space-y-1 rounded-lg border p-1.5" style={line}>
      <div className="flex items-center gap-1">
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex h-7 min-w-0 flex-1 items-center gap-1 rounded px-1 text-left font-medium hover:bg-[hsl(var(--muted))]"><Fold className="h-3.5 w-3.5 shrink-0" /> My brushes{list.length > 0 && <span style={muted}>{list.length}</span>}</button>
        <button onClick={add} title="Save the trees, colours, thickness and sizes set below under a name" className="flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))]" style={line}><BookmarkPlus className="h-3.5 w-3.5" /> Save this brush</button>
      </div>
      {open && !list.length && <p className="px-1 pb-0.5" style={muted}>None yet. Set up a brush below, then save it to use it on any map.</p>}
      {open && list.length > 0 && (
        <ul className="max-h-36 space-y-0.5 overflow-y-auto">
          {list.map((p) => { const is = same(p.brush, now), looks = shown(p.brush); return (
            <li key={p.id} className="flex items-center rounded-md" style={is ? { background: 'hsl(var(--primary) / 0.16)' } : undefined}>
              <button onClick={() => { const patch = patchOf(p.brush, brush); if (patch) onBrush(patch); }} aria-pressed={is} title={`Use “${p.name}”`} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-0.5 text-left hover:bg-[hsl(var(--muted))]">
                <span className="flex w-14 shrink-0 justify-center -space-x-3">{looks.map((l) => (shot(l) ? <img key={l[0]} src={shot(l)} alt="" className="h-7 w-7 object-contain" /> : <span key={l[0]} className="h-7 w-7" />))}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-[10px]" style={muted}>{tell(p.brush)}</span></span>
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><button aria-label={`Options for ${p.name}`} className="shrink-0 rounded p-1 hover:bg-[hsl(var(--muted))]"><MoreVertical className="h-3.5 w-3.5" /></button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem disabled={is} onSelect={() => update(p)}>Update with the settings now</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => rename(p)}>Rename</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => remove(p)} style={{ color: 'hsl(var(--destructive))' }}>Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ); })}
        </ul>
      )}
    </section>
  );
}
