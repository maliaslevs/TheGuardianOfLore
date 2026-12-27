import React from 'react';
import { BookmarkPlus, MoreVertical, PaintRoller } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/use-toast';
import useMapSettings, { saveMapSettings } from '@/hooks/useMapSettings';
import { confirmDialog, promptDialog } from '@/lib/dialogs';
import useSwatch from '@/hooks/useSwatch';
import { FINISH, finishOf } from '@/lib/room/finishes';

// Paints saved under a name, on the user's account: they are there in every room of every world.
//   { id, name, paint: a surface's style (see surfaces.js), made: what the wall is made of, where that was known }
const MOST = 80, NAME = 60, KEEP = ['c', 'f', 'src', 'ar', 'z', 'r', 'm', 'o', 'g', 'k', 'w', 'u', 't'], PATTERNS = Object.fromEntries(FINISH);
const good = (list) => (Array.isArray(list) ? list.filter((p) => p?.id && p.paint && typeof p.paint === 'object') : []);
export const paintOf = (s) => Object.fromEntries(KEEP.filter((k) => s?.[k] !== undefined).map((k) => [k, s[k]]));
export const usePaints = () => good(useMapSettings().paint_presets);
const flat = (p, made) => JSON.stringify([KEEP.map((k) => p[k] ?? null), made || '']);

const LIKE = { brick: 'bricks', stone: 'blocks', planks: 'boards', logs: 'boards', rock: 'rock', plating: 'plating', plaster: 'plaster', timber: 'plaster', panel: 'grain' }; // how a material looks where there is no pattern over it
// the paint for something that is not a wall of that material (furniture, a floor): the material becomes the pattern that looks like it
export const paintFor = (p) => (!p.paint.f && LIKE[p.made] ? { ...p.paint, f: LIKE[p.made] } : p.paint);
function Swatch({ paint, made }) {
  const f = paint.f || LIKE[made], drawn = useSwatch(f && f !== 'pic' && f !== 'plain' && finishOf(f) ? f : ''), src = f === 'pic' ? paint.src : drawn;
  return <span className="relative mb-1 block h-9 w-full overflow-hidden rounded" style={{ background: paint.c || '#d8d2c4' }}>{src && <img src={src} alt="" className="h-full w-full object-cover" style={paint.c ? { mixBlendMode: 'multiply' } : undefined} />}</span>;
}

// now: { paint, made } of the surface chosen, or null · hand: the one being painted with · materials: [[key, label]]
export default function SavedPaints({ now, hand, onHand, usualName, materials }) {
  const list = usePaints(), held = list.find((p) => p.id === hand), madeOf = (p) => materials.find(([k]) => k === p.made)?.[1];
  const change = async (fn) => { try { await saveMapSettings((s) => ({ paint_presets: fn(good(s.paint_presets)) })); return true; } catch (err) { console.error(err); toast({ title: 'Your paints could not be saved', description: 'Please check your connection and try again.', variant: 'destructive' }); return false; } };
  const ask = async (title, was) => (await promptDialog({ title, message: 'Name for the paint:', defaultValue: was, confirmLabel: 'Save' }))?.trim().slice(0, NAME);
  const add = async () => {
    if (list.length >= MOST) { toast({ title: `You already have ${MOST} saved paints`, description: 'Delete one you no longer use first.' }); return; }
    const keep = now, name = await ask('Save this paint', usualName); if (!name) return;
    if (await change((l) => [...l, { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, ...keep }])) toast({ title: `Saved “${name}”`, description: 'Choose it under My paints, then click any wall to paint it.' });
  };
  const rename = async (p) => { const name = await ask('Rename the paint', p.name); if (name) change((l) => l.map((q) => (q.id === p.id ? { ...q, name } : q))); };
  const update = async (p) => { if (await change((l) => l.map((q) => (q.id === p.id ? { id: q.id, name: q.name, ...now } : q)))) toast({ title: `Updated “${p.name}”` }); };
  const remove = async (p) => { if (await confirmDialog({ title: `Delete the paint “${p.name}”?`, message: 'Walls you painted with it stay as they are.', confirmLabel: 'Delete', danger: true })) { if (hand === p.id) onHand(null); change((l) => l.filter((q) => q.id !== p.id)); } };
  return (
    <section aria-label="My paints" className="space-y-1.5 rounded-lg bg-white/5 p-2">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-sm font-bold">My paints</h3>
        <button disabled={!now} onClick={add} title={now ? 'Save the colour, pattern, shine and wall material of the chosen surface under a name' : 'Choose a surface first, then save its paint'} className="flex items-center gap-1 rounded-md border border-white/20 px-2 py-1 hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent"><BookmarkPlus className="h-3.5 w-3.5" /> Save this paint</button>
      </div>
      {!list.length && <p className="opacity-70">None yet. Set up a wall the way you like it, then save it here to paint others with one click, in any room.</p>}
      {held && <div role="status" className="flex items-center gap-2 rounded-md px-2 py-1.5" style={{ background: 'rgba(255,210,74,.18)' }}><PaintRoller className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1">Painting with <b>{held.name}</b>. Click any surface.</span><button className="shrink-0 rounded-md border border-white/30 px-2 py-1 hover:bg-white/10" onClick={() => onHand(null)}>Stop</button></div>}
      {list.length > 0 && <ul className="grid max-h-52 grid-cols-3 gap-1.5 overflow-y-auto">
        {list.map((p) => { const on = p.id === hand, tells = [madeOf(p) && `${madeOf(p)} wall`, p.paint.f === 'pic' ? 'your picture' : p.paint.f && PATTERNS[p.paint.f]].filter(Boolean).join(', '); return (
          <li key={p.id} className="relative">
            <button aria-pressed={on} onClick={() => onHand(on ? null : p)} title={`Paint with “${p.name}”${tells ? ` (${tells})` : ''}`} className={`w-full rounded-md border p-1 leading-tight ${on ? 'border-[#ffd24a]' : 'border-white/15 hover:border-white/50'}`}><Swatch paint={p.paint} made={p.made} /><span className="block truncate">{p.name}</span></button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><button aria-label={`Options for ${p.name}`} className="absolute right-1 top-1 rounded bg-black/60 p-0.5 hover:bg-black/90"><MoreVertical className="h-3.5 w-3.5" /></button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem disabled={!now || flat(p.paint, p.made) === flat(now.paint, now.made)} onSelect={() => update(p)}>Update with the chosen surface</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => rename(p)}>Rename</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => remove(p)} style={{ color: 'hsl(var(--destructive))' }}>Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ); })}
      </ul>}
    </section>
  );
}
