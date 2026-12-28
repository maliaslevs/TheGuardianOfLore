import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, Fish, Loader2, Search } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';
import RangeField from '@/components/character/controls/RangeField';
import useMapSettings from '@/hooks/useMapSettings';
import { confirmDialog } from '@/lib/dialogs';
import { fetchAll } from '@/lib/fetchAll';
import { deleteLoreCards } from '@/lib/loreDelete';
import { useSaver } from '@/lib/saveHub';
import { CREATURES, HOMES, readSea } from '@/lib/sea/creatures';
import { creaturePicture, kindsFrom, missingCards, speciesPicture, untouched } from '@/lib/sea/cards';
import { lengthWords } from '@/lib/sea/facts';
import { addSeaCards, saveSea, watersChanged } from '@/lib/sea/ours';

// Which creatures live in a planet's waters, how many of them and how large, and the species cards they have. Every change is kept at once.
//   world: the planet · onCards(): its species cards have changed
export default function SeaLifeDialog({ world, onClose, onCards }) {
  const [sea, setSea] = useState(() => readSea(world.sea_life)), [cards, setCards] = useState(null), [q, setQ] = useState(''), [busy, setBusy] = useState(''), [failed, setFailed] = useState(false), metric = useMapSettings().units === 'km', wait = useRef(null), now = useRef(sea);
  const load = () => fetchAll(base44.entities.LoreEntry, { world_id: world.id, category: 'species' }, 'title').then(setCards).catch((err) => { console.error(err); setCards([]); });
  useEffect(() => { base44.entities.World.get(world.id).then((w) => { if (!wait.current) { now.current = readSea(w.sea_life); setSea(now.current); } }).catch(() => {}); load(); }, [world.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = async () => { clearTimeout(wait.current); if (!wait.current) return; wait.current = null; try { await saveSea(world, now.current); setFailed(false); } catch (err) { console.error('The sea life was not saved', err); setFailed(true); } };
  const sendNow = useRef(send); sendNow.current = send; useEffect(() => () => { sendNow.current(); }, []);
  useSaver({ busy: () => !!wait.current, failed: () => failed, flush: () => { if (failed) wait.current = wait.current || 1; return send(); } });
  const change = (patch) => { now.current = readSea({ ...now.current, ...patch }); setSea(now.current); clearTimeout(wait.current); wait.current = setTimeout(() => send(), 600); };
  const flip = (ids, on) => { const off = new Set(sea.off); ids.forEach((id) => (on ? off.delete(id) : off.add(id))); change({ off: [...off], on: CREATURES.filter((c) => c.tale && !off.has(c.id)).map((c) => c.id) }); };

  const kinds = useMemo(() => kindsFrom(cards || []), [cards]), byCard = useMemo(() => new Map((cards || []).map((c) => [c.id, c])), [cards]), word = q.trim().toLowerCase();
  const found = kinds.filter((c) => !word || c.name.toLowerCase().includes(word)), groups = [...HOMES.map(([k, label]) => [k, label, found.filter((c) => c.homes[0] === k && !c.tale)]), ['tales', 'Out of the old stories', found.filter((c) => c.tale)]].filter(([, , l]) => l.length), living = kinds.filter((c) => !sea.off.includes(c.id)).length;
  const missing = cards ? missingCards(cards, sea) : [], quiet = (cards || []).filter(untouched);
  const add = async () => { setBusy('add'); try { const n = await addSeaCards(world, cards, { metric, sea }); await load(); onCards?.(); toast({ title: `Added ${n} species card${n === 1 ? '' : 's'}` }); } catch (err) { console.error(err); toast({ title: 'Not all of them could be added', description: 'Try again in a moment; none is added twice.', variant: 'destructive' }); await load(); } setBusy(''); };
  const clear = async () => {
    if (!(await confirmDialog({ title: `Delete ${quiet.length} species card${quiet.length === 1 ? '' : 's'}?`, message: 'These are the sea creature cards that came with the planet and that you have not changed. The creatures stay in the water, and you can add the cards again here at any time.', confirmLabel: 'Delete them', danger: true }))) return;
    setBusy('clear'); try { await deleteLoreCards(quiet); } catch (err) { console.error(err); toast({ title: 'Not all of them could be deleted', description: 'Try again in a moment.', variant: 'destructive' }); } watersChanged(world.id); await load(); onCards?.(); setBusy('');
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="flex max-h-[92dvh] max-w-3xl flex-col gap-4 overflow-hidden">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Fish className="h-5 w-5" />Sea life of {world.name}</DialogTitle>
          <DialogDescription>What you meet when you dive on the 3D map, in lakes, and outside the windows of a control room under the sea. Open a creature’s card to change its colors, its size or its whole 3D model.</DialogDescription></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-3">
          <RangeField label="How many" value={sea.much} min={0} max={2} step={0.05} onChange={(v) => change({ much: v })} format={(v) => (v === 0 ? 'None' : `${Math.round(v * 100)}%`)} />
          <RangeField label="How large" value={sea.size} min={0.5} max={3} step={0.05} onChange={(v) => change({ size: v })} format={(v) => (v === 1 ? 'Life size' : `${Math.round(v * 100)}%`)} />
          <RangeField label="Shipwrecks" value={sea.wrecks} min={0} max={2} step={0.25} onChange={(v) => change({ wrecks: v })} format={(v) => (v === 0 ? 'None' : v < 1 ? 'Hardly any' : v === 1 ? 'A few' : v < 2 ? 'Many' : 'A graveyard of ships')} />
        </div>
        <div className="flex items-center gap-3"><div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sea creatures…" aria-label="Search sea creatures" className="pl-9" /></div><span className="text-xs tabular-nums text-muted-foreground" role="status">{living} of {kinds.length} live here</span></div>
        <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">
          {!cards && <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Looking into the water…</p>}
          {cards && groups.map(([k, label, l]) => { const ids = l.map((c) => c.id), all = ids.every((id) => !sea.off.includes(id)); return (
            <section key={k} aria-label={label}>
              <div className="mb-1.5 flex items-center justify-between"><h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</h3><button type="button" className="text-xs underline text-muted-foreground hover:text-foreground" onClick={() => flip(ids, !all)}>{all ? 'None of these' : 'All of these'}</button></div>
              {k === 'tales' && <p className="mb-1.5 text-xs text-muted-foreground">These are only met where you let them in. Choose one to put it in the water.</p>}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{l.map((c) => { const on = !sea.off.includes(c.id), card = byCard.get(c.card), url = card ? speciesPicture(card) : creaturePicture(c.id); return (
                <div key={c.id} className="group relative">
                  <button type="button" role="switch" aria-checked={on} aria-label={`${c.name} lives here`} onClick={() => flip([c.id], !on)} className={`flex h-full w-full flex-col overflow-hidden rounded-lg border text-left ${on ? 'border-primary' : 'border-border opacity-55'}`}>
                    <span className="flex h-20 w-full items-center justify-center bg-muted p-1.5">{url ? <img src={url} alt="" loading="lazy" className={`h-full w-full object-contain ${on ? '' : 'grayscale'}`} /> : <Fish className="h-6 w-6 opacity-30" />}</span>
                    <span className="w-full px-1.5 py-1"><span className="block truncate text-[11px] font-medium text-foreground">{c.name}</span><span className="block text-[10px] text-muted-foreground">{lengthWords(c.long * sea.size, metric)}</span></span>
                  </button>
                  {on && <Check className="pointer-events-none absolute left-1.5 top-1.5 h-4 w-4 rounded-full bg-primary p-0.5 text-primary-foreground" />}
                  {card && <Link to={`/world/${world.id}/lore/${card.id}`} onClick={onClose} title={`Open the card of ${c.name}`} aria-label={`Open the card of ${c.name}`} className="absolute right-1 top-1 rounded-md bg-background/80 p-1 text-foreground opacity-0 focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"><ExternalLink className="h-3.5 w-3.5" /></Link>}
                </div>); })}</div>
            </section>); })}
          {cards && !groups.length && <p className="py-6 text-center text-sm text-muted-foreground">Nothing like “{q}”.</p>}
        </div>
        {cards && <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <p className="mr-auto min-w-0">{missing.length ? `${missing.length} of the built-in creatures ${missing.length === 1 ? 'has' : 'have'} no species card in the Lore Library.` : 'Every built-in creature has a species card in the Lore Library.'}{failed && <span role="alert" className="block text-destructive">Your last change is not saved yet. Press Save to try again.</span>}</p>
          {missing.length > 0 && <Button size="sm" variant="outline" disabled={!!busy} onClick={add}>{busy === 'add' ? 'Adding…' : `Add the missing card${missing.length === 1 ? '' : 's'} (${missing.length})`}</Button>}
          {quiet.length > 0 && <Button size="sm" variant="ghost" disabled={!!busy} onClick={clear}>{busy === 'clear' ? 'Deleting…' : `Delete the untouched cards (${quiet.length})`}</Button>}
        </div>}
      </DialogContent>
    </Dialog>
  );
}
