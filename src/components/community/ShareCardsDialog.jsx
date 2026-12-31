import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Download, Search, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { save } from '@/components/backup/DownloadCard';
import { ask, isOnline, keepPenName, penName } from '@/lib/community/api';
import { packed, saveCards } from '@/lib/community/file';
import { listed } from '@/lib/community/pack';
import CardPage from './CardPage';
import Window from './Window';

// (a linked copy on another planet is the same card)
const sourceOf = (e) => e.source_record_id || e.id;
const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, MOST = 25, SHOWN = 200;

// Which cards, when none were chosen yet
function Picker({ all, picked, setPicked, most }) {
  const [find, setFind] = useState(''), q = find.trim().toLowerCase(), l = all.filter((e) => !q || `${e.title} ${e.custom_category || e.category}`.toLowerCase().includes(q)), full = picked.length >= most;
  return (
    <div>
      <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" /><Input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find one of your cards" aria-label="Find one of your cards" className="pl-9" /></div>
      <ul className="mt-3 divide-y rounded-lg border [&>*]:border-[hsl(var(--border))]" style={line}>
        {l.slice(0, SHOWN).map((e) => { const on = picked.some((x) => x.id === e.id); return (
          <li key={e.id}><label className={`flex items-center gap-3 px-3 py-2 text-sm ${full && !on ? 'opacity-50' : 'cursor-pointer'}`}>
            <Checkbox checked={on} disabled={full && !on} onCheckedChange={(v) => setPicked(v ? [...picked, e] : picked.filter((x) => x.id !== e.id))} aria-label={e.title} />
            <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span><span className="shrink-0 text-xs capitalize" style={muted}>{e.custom_category || (e.category || '').replace(/_/g, ' ')}</span>
          </label></li>); })}
        {!l.length && <li className="px-3 py-6 text-center text-sm" style={muted}>{all.length ? 'No card has that name.' : 'You have no lore cards yet.'}</li>}
      </ul>
      {l.length > SHOWN && <p className="mt-2 text-xs" style={muted}>The first {SHOWN} of {l.length.toLocaleString()} are shown. Search to find another.</p>}
    </div>
  );
}
function Choice({ on, onChange, title, hint, disabled }) {
  return <label className="flex items-center justify-between gap-4 p-3"><span className="text-sm"><span className="font-medium">{title}</span><span className="block text-xs" style={muted}>{hint}</span></span><Switch checked={on} onCheckedChange={onChange} disabled={disabled} aria-label={title} /></label>;
}

// Gives lore cards to other people: on the community page, or as a file. Shows exactly what they will get.
// entries: the cards · all: the ones to choose from when there are none yet
export default function ShareCardsDialog({ entries = [], all = [], onClose, onShared }) {
  const online = isOnline(), [cards, setCards] = useState(entries), [chosen, setChosen] = useState(entries.length > 0), [at, setAt] = useState(0);
  const [name, setName] = useState(penName), [note, setNote] = useState(''), [pictures, setPictures] = useState(true), [look, setLook] = useState(true), [mayI, setMayI] = useState(false);
  const [before, setBefore] = useState(null), [busy, setBusy] = useState(''), [wrong, setWrong] = useState(''), [done, setDone] = useState(null);
  useEffect(() => { // under which name, and which of them are shared already
    if (!online) return undefined; let on = true; ask('mine').then((r) => { if (!on) return; const were = new Map(r.cards.map((c) => [c.source_id, c])); setBefore(were); for (const e of entries) { const w = were.get(sourceOf(e))?.without || ''; if (w.includes('pictures')) setPictures(false); if (w.includes('look')) setLook(false); } /* (as they were shared before) */ if (r.pen_name) setName((n) => n || r.pen_name); const same = entries.length === 1 && r.cards.find((c) => c.source_id === sourceOf(entries[0])); if (same) { setName(same.by); setNote((n) => n || same.note); } }).catch((err) => { if (on) setWrong(err.message); }); return () => { on = false; };
  }, []);
  const out = useMemo(() => (chosen ? packed(cards, { pictures, look }) : []), [chosen, cards, pictures, look]), now = out[Math.min(at, out.length - 1)], one = cards.length === 1, again = !!before && cards.length > 0 && cards.every((e) => before.has(sourceOf(e)));
  const has = (k) => cards.some((e) => (k === 'look' ? e.appearance : e.cover_image || (e.gallery || '').length > 2 || (e.body || '').includes('<img')));

  const share = async () => {
    setWrong(''); setBusy('share'); keepPenName(name); const down = []; let sent = 0;
    try {
      for (let i = 0; i < cards.length; i += 5) { const r = await ask('share', { pen_name: name, note, without: [!pictures && 'pictures', !look && 'look'].filter(Boolean), cards: cards.slice(i, i + 5).map((e, k) => ({ source_id: sourceOf(e), card: out[i + k].card })) }); sent += r.shared.length; down.push(...r.shared.filter((x) => x.down)); }
      setDone({ how: 'share', down: down.length }); onShared?.();
    } catch (err) { setWrong(`${err.message}${sent ? ` ${sent === 1 ? 'One card was' : `${sent} cards were`} shared before that.` : ''}`); if (sent) onShared?.(); }
    setBusy('');
  };
  const asFile = async () => { setWrong(''); setBusy('file'); keepPenName(name); try { const r = await saveCards(out.map((o) => o.card), { by: name.trim(), note: note.trim() }); save(r); setDone({ how: 'file', name: r.name, missing: r.missing }); } catch (err) { console.error(err); setWrong(`The file was not made: ${err.message}`); } setBusy(''); };

  if (!chosen) return (
    <Window title="Share lore cards" hint={online ? `Choose up to ${MOST} of your cards.` : 'Choose which of your cards go in the file.'} icon={Users} onClose={onClose}
      foot={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={!cards.length} onClick={() => { const was = cards.map((e) => before?.get(sourceOf(e))?.without || '').join(); if (was.includes('pictures')) setPictures(false); if (was.includes('look')) setLook(false); setAt(0); setChosen(true); }}>Next{cards.length ? ` (${cards.length})` : ''}</Button></>}>
      <Picker all={all} picked={cards} setPicked={setCards} most={online ? MOST : 500} />
    </Window>
  );
  if (done) return (
    <Window title={done.how === 'file' ? 'The file is saved' : again ? 'Renewed on the community page' : 'Shared with the community'} icon={Check} onClose={onClose}
      foot={<>{done.how === 'share' && <Button variant="outline" asChild><Link to="/multiversal?view=community&section=mine" onClick={onClose}>See what I share</Link></Button>}<Button onClick={onClose}>Done</Button></>}>
      <p className="text-sm">{done.how === 'file' ? <>It should be in your downloads folder as “{done.name}”. Send it any way you like. The other person opens it in the Multiversal Library, under Community.</>
        : <>{one ? <>“{cards[0].title}” is</> : `Your ${cards.length} cards are`} on the community page under the name {name.trim()}. When you change {one ? 'the card' : 'a card'}, share it again to renew it there. You can take it down at any time.</>}</p>
      {done.missing > 0 && <p className="mt-2 text-sm" style={muted}>{done.missing === 1 ? 'One picture' : `${done.missing} pictures`} couldn’t be put in the file.</p>}
      {done.down > 0 && <p className="mt-2 text-sm" style={{ color: 'hsl(var(--destructive))' }}>{done.down === 1 ? 'One of them was' : `${done.down} of them were`} taken down by a moderator before, and stay hidden.</p>}
    </Window>
  );
  const tooMany = online && cards.length > MOST;
  return (
    <Window wide title={again ? `Renew ${one ? 'this shared card' : `${cards.length} shared cards`}` : `Share ${one ? 'this card' : `${cards.length} cards`}`} icon={Users} busy={!!busy} onClose={onClose}
      hint={online ? 'Everyone who signs in to the app can read what you share, and take a copy into their own library.' : 'The desktop version shares cards as a file that you give to someone yourself.'}
      foot={<>
        {!entries.length && <Button variant="ghost" className="mr-auto gap-1.5" disabled={!!busy} onClick={() => setChosen(false)}><ArrowLeft className="h-4 w-4" /> Other cards</Button>}
        <Button variant={online ? 'outline' : 'default'} className="gap-1.5" disabled={!!busy} onClick={asFile}><Download className="h-4 w-4" /> {busy === 'file' ? 'Saving…' : 'Save as a file'}</Button>
        {online && <Button className="gap-1.5" disabled={!!busy || !before || !mayI || name.trim().length < 2 || tooMany} onClick={share}><Users className="h-4 w-4" /> {busy === 'share' ? 'Sharing…' : again ? 'Renew' : 'Share'}</Button>}
      </>}>
      <div className="grid gap-6 md:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
        <div className="space-y-4">
          <div><Label htmlFor="community-name">Name to share under</Label><Input id="community-name" value={name} maxLength={40} disabled={!!busy} onChange={(e) => setName(e.target.value)} placeholder="A pen name" className="mt-1" /><p className="mt-1 text-xs" style={muted}>Your account and email are never shown.</p></div>
          <div><Label htmlFor="community-note">Note (optional)</Label><Textarea id="community-note" value={note} maxLength={600} rows={3} disabled={!!busy} onChange={(e) => setNote(e.target.value)} placeholder="Shown above the card" className="mt-1" /></div>
          {(has('pictures') || has('look')) && <div className="divide-y rounded-lg border [&>*]:border-[hsl(var(--border))]" style={line}>
            {has('pictures') && <Choice on={pictures} onChange={setPictures} disabled={!!busy} title="Pictures" hint="Turn this off to share only the words." />}
            {has('look') && <Choice on={look} onChange={setLook} disabled={!!busy} title="3D look" hint="How it looks in 3D, for others to use." />}
          </div>}
          {online && <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm" style={line}><Checkbox className="mt-0.5" checked={mayI} disabled={!!busy} onCheckedChange={(v) => setMayI(!!v)} /><span>I made {one ? 'this card and its pictures' : 'these cards and their pictures'}, or may pass them on. Others may use and change them in their own worlds.</span></label>}
          {tooMany && <p role="alert" className="text-sm" style={{ color: 'hsl(var(--destructive))' }}>Share up to {MOST} cards at a time. You chose {cards.length}.</p>}
          {wrong && <p role="alert" className="text-sm" style={{ color: 'hsl(var(--destructive))' }}>{wrong}</p>}
        </div>
        <section className="min-w-0 rounded-xl border p-4" style={line} aria-label="What others will see">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={line}>
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={muted}>What others will see</h3>
            {!one && <select value={at} onChange={(e) => setAt(+e.target.value)} aria-label="Which card" className="max-w-[60%] rounded-md border px-2 py-1 text-sm" style={{ ...line, background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>{cards.map((e, i) => <option key={e.id} value={i}>{e.title}</option>)}</select>}
          </div>
          {now?.left.length > 0 && <p className="mb-3 rounded-md px-3 py-2 text-xs" style={{ background: 'hsl(var(--muted))', ...muted }}>Left out of this card: {listed(now.left)}.</p>}
          {now && <CardPage card={now.card} by={name.trim()} note={note.trim()} />}
        </section>
      </div>
    </Window>
  );
}
