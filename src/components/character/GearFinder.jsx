import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Sword, X } from 'lucide-react';
import { fresh, gearFrom, keepAsGear, leaveOn, lookFor, putBack } from '@/lib/character/gear';
import { piecesOf } from '@/lib/character/piecesOf';

const btn = 'rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50', link = 'text-xs font-medium text-primary underline-offset-2 hover:underline disabled:opacity-50';
export const WEAR = [['rightHand', 'Right hand'], ['leftHand', 'Left hand'], ['back', 'Back'], ['waist', 'Waist'], ['chest', 'Chest'], ['head', 'Head']];
const percent = (f) => `${Math.max(1, Math.round(f.part * 100))}% as big as the body`;

// Points out the separate pieces of an uploaded character, such as a sword beside it, and saves them as gear.
// A model that was just uploaded has that done by itself; an older one is only looked at.
//   asset: the body · onChanged(): the library changed · onWear(gear, slot): puts it on (in the creator) · onDropped(id): gear that is gone again
//   asked: it was opened to look for gear, so it also says when there is none, and what was taken off before
export default function GearFinder({ asset, onChanged, onWear = null, onDropped = () => {}, asked = false }) {
  const [found, setFound] = useState(null), [off, setOff] = useState(new Set()), [made, setMade] = useState([]), [busy, setBusy] = useState(''), [error, setError] = useState(''), [closed, setClosed] = useState(false), [worn, setWorn] = useState({});
  const now = useRef(null); now.current = { asset, onChanged }; const known = piecesOf(asset), look = asked || !known.seen;
  useEffect(() => {
    if (!look) return undefined; let on = true;
    const show = (f) => { setFound(f); setOff(new Set(f.map((x, i) => (x.apart ? -1 : i)).filter((i) => i >= 0))); };
    const go = async () => {
      if (fresh.has(asset.id)) { setBusy('look'); const got = await gearFrom(asset); if (!on) return; setBusy(''); if (got.gear.length) { setMade(got.gear); show(got.rest); await now.current.onChanged(); return; } }
      const { found: f } = await lookFor(now.current.asset); if (!on) return; show(f);
      if (!f.length && !piecesOf(now.current.asset).seen && !fresh.has(asset.id)) leaveOn(now.current.asset).catch(() => {}); // (nothing on it: no need to look again)
    };
    go().catch((err) => { console.error('Could not look for gear', err); if (!on) return; setBusy(''); if (asked || fresh.has(asset.id)) setError(err?.message?.startsWith('This needs') ? err.message : 'Its separate pieces could not be saved as gear just now. Please try again.'); });
    return () => { on = false; };
  }, [asset.id, asset.pieces, look]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (what, how) => { setBusy(what); setError(''); try { await how(); } catch (err) { console.error(err); setError(err?.message?.startsWith('This needs') ? err.message : 'That could not be saved. Please check your connection and try again.'); } setBusy(''); };
  const save = () => act('save', async () => { const { object } = await lookFor(asset), got = await keepAsGear(asset, object, found.filter((_, i) => !off.has(i))); setMade((m) => [...m, ...got.gear]); setFound([]); await onChanged(); });
  const undo = (g) => act(g.id, async () => { const p = known.off.find((o) => o.gear === g.id); if (p) await putBack(asset, p, true); setMade((m) => m.filter((x) => x.id !== g.id)); onDropped(g.id); await onChanged(); });
  const back = (p) => act(JSON.stringify(p.tris), async () => { await putBack(asset, p); await onChanged(); });
  const skip = () => act('skip', async () => { setClosed(true); await leaveOn(asset); await onChanged(); });

  const news = made.filter((g) => known.off.some((o) => o.gear === g.id)), before = asked ? known.off.filter((o) => !news.some((g) => g.id === o.gear)) : [], left = found || [];
  if (closed && !asked) return null; const quiet = !news.length && !left.length && !error && busy !== 'look'; if (quiet && !asked) return null;
  const n = left.length - off.size;
  return (
    <section aria-label="Gear on this model" aria-live="polite" className="space-y-3 rounded-lg border border-primary/40 bg-background p-3 text-sm text-foreground">
      {busy === 'look' && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Looking for separate pieces…</p>}
      {news.length > 0 && <div className="space-y-2">
        <p className="flex items-start gap-2 font-medium"><Sword className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span className="flex-1">{news.length === 1 ? 'A separate piece was saved as gear' : `${news.length} separate pieces were saved as gear`}</span>{!asked && <button type="button" onClick={() => setMade([])} aria-label="Close" className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}</p>
        {news.map((g) => (
          <div key={g.id} className="space-y-1.5 border-t border-border pt-2">
            <p className="text-xs font-medium [overflow-wrap:anywhere]">{g.name}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {onWear && WEAR.slice(0, 3).map(([slot, label]) => <button key={slot} type="button" className={btn} aria-pressed={worn[g.id] === slot} style={worn[g.id] === slot ? { borderColor: 'hsl(var(--primary))' } : undefined} onClick={() => { setWorn({ ...worn, [g.id]: slot }); onWear(g, slot); }}>{label}</button>)}
              <button type="button" className={link} disabled={!!busy} onClick={() => undo(g)}>It’s part of the character</button>
            </div>
          </div>))}
        <p className="text-xs text-muted-foreground">{onWear ? 'You find it in the Gear tab, for any character.' : 'You find it under the category Gear, and in the character creator’s Gear tab.'}</p>
      </div>}
      {left.length > 0 && <div className="space-y-2">
        <p className="font-medium">{left.length === 1 ? 'One piece of this model could be gear' : `${left.length} pieces of this model could be gear`}</p>
        {left.map((f, i) => <label key={i} className="flex cursor-pointer items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5" checked={!off.has(i)} onChange={() => { const s = new Set(off); if (!s.delete(i)) s.add(i); setOff(s); }} /><span><span className="font-medium">{f.name || `Piece ${i + 1}`}</span><span className="block text-muted-foreground">{f.apart ? 'Apart from the body' : 'Touches the body, so there may be a gap where it was'}, {percent(f)}</span></span></label>)}
        <div className="flex flex-wrap items-center gap-2"><button type="button" className={`${btn} inline-flex items-center gap-1.5`} disabled={!!busy || !n} onClick={save}>{busy === 'save' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sword className="h-3.5 w-3.5" />} Save as gear</button>{!asked && <button type="button" className={link} disabled={!!busy} onClick={skip}>Leave it as it is</button>}</div>
      </div>}
      {before.length > 0 && <div className="space-y-1.5"><p className="text-xs font-medium text-muted-foreground">Taken off before</p>{before.map((p) => <div key={JSON.stringify(p.tris)} className="flex items-center gap-2 text-xs"><span className="min-w-0 flex-1 truncate">{p.name}</span><button type="button" className={link} disabled={!!busy} onClick={() => back(p)}>Put back on the model</button></div>)}</div>}
      {asked && !found && !error && busy !== 'look' && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Looking for separate pieces…</p>}
      {asked && found && !left.length && !news.length && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Check className="h-3.5 w-3.5" /> No {before.length ? 'other ' : ''}separate pieces on this model.</p>}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </section>
  );
}
