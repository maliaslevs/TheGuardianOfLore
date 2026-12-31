import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Eye, Flag, FolderOpen, Globe2, RotateCcw, Search, ShieldAlert, Trash2, Upload, Users } from 'lucide-react';
import LoadingTale from '@/components/LoadingTale';
import LoreCard, { CardAction } from '@/components/LoreCard';
import NewCardPlaceModal from '@/components/lore/NewCardPlaceModal';
import SelectionBar from '@/components/SelectionBar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToastAction } from '@/components/ui/toast';
import { toast } from '@/components/ui/use-toast';
import { ask, isOnline } from '@/lib/community/api';
import { bringIn } from '@/lib/community/bring';
import { openCards } from '@/lib/community/file';
import { openCard, ourPicture } from '@/lib/community/pack';
import { confirmDialog, promptDialog } from '@/lib/dialogs';
import { LORE_FILTERS } from '@/lib/loreCategoryList';
import CardPage, { PLAIN } from './CardPage';
import ShareCardsDialog from './ShareCardsDialog';
import Window from './Window';

const muted = { color: 'hsl(var(--muted-foreground))' }, FILTERS = [...LORE_FILTERS, { value: 'custom', label: 'Other kinds' }];
const sorry = (err) => toast({ title: 'That didn’t work', description: err.message, variant: 'destructive' });
// what a list says of a card, in the form a card's tile reads
const tile = (r) => ({ id: r.id, title: r.title, category: r.category, custom_category: r.custom_category, species_subtype: r.species_subtype, structured_fields: r.facts, cover_image: ourPicture(r.cover_image) ? r.cover_image : '', cover_crop: r.cover_crop, appearance: r.thumb ? JSON.stringify({ creature: { pic: r.thumb } }) : '' });

function Empty({ icon: Icon, title, children }) {
  return <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-20 text-center" style={{ borderColor: 'hsl(var(--border))' }}><Icon className="mb-4 h-14 w-14 opacity-20" /><h2 className="text-xl font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{title}</h2><div className="mt-1 max-w-md text-sm" style={muted}>{children}</div></div>;
}

// The community page, as a tab of the Multiversal Library: other people's lore cards to read and copy, and your own to share.
// entries: your lore cards · used: planets that hold cards · onBrought(cards): new cards were made in your library
export default function CommunityView({ universes, worlds, entries, used, onBrought }) {
  const online = isOnline(), [params, setParams] = useSearchParams(), go = useNavigate(), pick = useRef(null);
  const [moderator, setModerator] = useState(false), asked = params.get('section'), at = online && (asked === 'mine' || (asked === 'reported' && moderator)) ? asked : 'browse';
  const [find, setFind] = useState(''), [words, setWords] = useState(''), [kind, setKind] = useState('all'), [list, setList] = useState(null), [wrong, setWrong] = useState(null), [more, setMore] = useState(false), [turn, setTurn] = useState(0);
  const [chosen, setChosen] = useState(new Set()), [open, setOpen] = useState(null), [bringing, setBringing] = useState(null), [busy, setBusy] = useState(false), [sharing, setSharing] = useState(null), [fromFile, setFromFile] = useState(null), asking = useRef(0);
  const again = useCallback(() => setTurn((n) => n + 1), []);
  const section = (s) => { setChosen(new Set()); setParams((p) => { const n = new URLSearchParams(p); if (s === 'browse') n.delete('section'); else n.set('section', s); return n; }, { replace: true }); };
  useEffect(() => { const t = setTimeout(() => setWords(find.trim()), 350); return () => clearTimeout(t); }, [find]);

  const load = async (skip = 0) => {
    const me = ++asking.current; if (!skip) { setList(null); setWrong(null); }
    try { const r = await ask(at === 'browse' ? 'list' : at, at === 'browse' ? { search: words, category: kind === 'all' ? '' : kind, skip } : {}); if (me !== asking.current) return; setList((l) => (skip ? { ...r, cards: [...l.cards, ...r.cards.filter((c) => !l.cards.some((x) => x.id === c.id))] } : r)); setModerator(!!r.moderator); }
    catch (err) { if (me !== asking.current) return; if (skip) sorry(err); else setWrong(err); }
  };
  useEffect(() => { if (online) load(); }, [at, words, kind, turn]);

  const look = async (r) => { setOpen({ row: r, card: null }); try { const x = await ask('get', { id: r.id }); setOpen((o) => (o?.row.id === r.id ? { row: { ...r, ...x }, card: openCard(x.card) } : o)); } catch (err) { setOpen(null); sorry(err); if (err.status === 404) again(); } };
  // One or more cards to a planet of your own
  const bring = async (world) => {
    const what = bringing; setBringing(null); setBusy(true);
    try {
      const items = what.items || []; if (what.ids) for (const id of what.ids) { const x = await ask('get', { id }); items.push({ card: x.card, by: x.by }); }
      const { made, failed } = await bringIn(items, world); if (made.length) { onBrought?.(made); setChosen(new Set()); setOpen(null); }
      if (made.length) toast({ title: made.length === 1 ? `“${made[0].title}” is in your library` : `${made.length} cards are in your library`, description: `On ${world.name}.${failed ? ` ${failed} could not be brought in.` : ''}`, action: <ToastAction altText="Open" onClick={() => go(made.length === 1 ? `/world/${world.id}/lore/${made[0].id}` : `/world/${world.id}/lore`)}>Open</ToastAction> });
      else throw new Error('Nothing was brought in. Try again.');
    } catch (err) { sorry(err); }
    setBusy(false);
  };
  const takeDown = async (r) => { if (!(await confirmDialog({ title: `Take down “${r.title}”?`, message: 'Nobody can find it on the community page anymore. Your own card stays as it is, and so do copies that others already took.', confirmLabel: 'Take down', danger: true }))) return; try { await ask('remove', { id: r.id }); setOpen(null); again(); } catch (err) { sorry(err); } };
  const report = async (r) => { const why = await promptDialog({ title: `Report “${r.title}”`, message: 'What is wrong with it? A moderator will read this. Whoever shared the card isn’t told who reported it.', placeholder: 'For example: it is copied from a book', confirmLabel: 'Report' }); if (why === null) return; try { await ask('report', { id: r.id, why }); setOpen(null); again(); toast({ title: 'Thank you', description: 'A moderator will look at it.' }); } catch (err) { sorry(err); } };
  const decide = async (r, keep) => { try { await ask('decide', { id: r.id, keep }); setOpen(null); again(); } catch (err) { sorry(err); } };
  const fileIn = async (f) => { if (!f) return; setBusy(true); try { setFromFile({ at: 0, ...(await openCards(f)) }); } catch (err) { sorry(err); } setBusy(false); };

  const cards = list?.cards || [], ids = cards.map((c) => c.id), toggle = (id) => setChosen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const tab = (k, label, Icon) => <button key={k} onClick={() => section(k)} aria-pressed={at === k} className="flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors" style={at === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : muted}><Icon className="h-4 w-4" /> {label}</button>;
  const said = (r) => (at === 'browse' ? `by ${r.by}` : at === 'reported' ? `by ${r.by} · ${r.reports === 1 ? '1 report' : `${r.reports} reports`}${r.down ? ', taken down' : r.fine ? ', kept' : r.hidden ? ', hidden until you decide' : ''}` : r.down ? 'Taken down by a moderator' : r.hidden ? 'Hidden until a moderator has looked' : `Shared ${r.shared ? new Date(r.shared).toLocaleDateString() : ''} as ${r.by}`);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        {online && <div className="flex flex-wrap gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }} role="group" aria-label="Community section">{tab('browse', 'Browse', Globe2)}{tab('mine', 'What I share', Users)}{moderator && tab('reported', 'Reported', ShieldAlert)}</div>}
        <div className="ml-auto flex flex-wrap gap-2">
          <input ref={pick} type="file" accept=".lorecards" className="hidden" onChange={(e) => { fileIn(e.target.files?.[0]); e.target.value = ''; }} />
          <Button variant="outline" className="gap-2" disabled={busy} onClick={() => pick.current?.click()}><FolderOpen className="h-4 w-4" /> Open a card file</Button>
          <Button className="gap-2" disabled={busy} onClick={() => setSharing([])}><Upload className="h-4 w-4" /> Share my cards</Button>
        </div>
      </div>

      {!online ? (
        <Empty icon={Users} title="Swap lore cards as files">The desktop version keeps everything on your computer, so it has no community page. Choose Share my cards to save some as a file for someone else, or Open a card file to look at theirs and bring them into your library. Files work between the desktop and the online version.</Empty>
      ) : (
        <>
          {at === 'browse' && (
            <div className="mb-5 space-y-3">
              <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} /><Input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search the community’s lore cards, or the name of someone who shares…" aria-label="Search the community" className="pl-9" /></div>
              <div className="flex flex-wrap gap-1.5">{FILTERS.map((c) => <button key={c.value} onClick={() => setKind(c.value)} aria-pressed={kind === c.value} className="rounded-lg px-3 py-1.5 text-xs font-medium transition-colors" style={kind === c.value ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', ...muted }}>{c.label}</button>)}</div>
            </div>
          )}
          {at === 'browse' && <SelectionBar count={chosen.size} total={ids.length} noun="card" onSelectAll={() => setChosen(new Set(ids))} onClear={() => setChosen(new Set())}><Button size="sm" className="gap-1.5" disabled={busy} onClick={() => setBringing({ ids: [...chosen], n: chosen.size })}><Download className="h-3.5 w-3.5" /> {busy ? 'Bringing in…' : 'Bring into my library'}</Button></SelectionBar>}
          {wrong ? <Empty icon={Users} title={wrong.message}>{wrong.off ? 'It starts working once this version of the app is published. Until then you can swap cards as files with the buttons above.' : <Button variant="outline" size="sm" className="mt-3 gap-1.5" onClick={again}><RotateCcw className="h-3.5 w-3.5" /> Try again</Button>}</Empty>
            : !list ? <div className="flex justify-center py-24"><LoadingTale /></div>
              : !cards.length ? (at === 'browse' ? <Empty icon={Globe2} title={words || kind !== 'all' ? 'No shared cards like that' : 'Nobody has shared a card yet'}>{words || kind !== 'all' ? 'Try other words, or another kind of card.' : 'Be the first: choose Share my cards.'}</Empty> : at === 'mine' ? <Empty icon={Users} title="You don’t share anything">Your lore is private. A card only shows here after you choose it under Share my cards, or press Share on its own page.</Empty> : <Empty icon={ShieldAlert} title="Nothing was reported">Cards that people report show here, for you to keep or take down.</Empty>)
                : (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {cards.map((r) => (
                        <LoreCard key={r.id} entry={tile(r)} calendar={PLAIN} onClick={() => (chosen.size ? toggle(r.id) : look(r))} selected={chosen.size ? chosen.has(r.id) : undefined} onSelect={at === 'browse' ? () => toggle(r.id) : undefined}
                          note={<span className="min-w-0"><span className="block truncate" style={r.hidden ? { color: 'hsl(var(--destructive))' } : undefined}>{said(r)}</span>{at !== 'reported' && r.excerpt && <span className="mt-1 line-clamp-2">{r.excerpt}</span>}{r.why?.map((w, i) => <span key={i} className="mt-1 line-clamp-3 italic">“{w}”</span>)}</span>}
                          actions={at === 'mine' ? (r.down ? null : <CardAction icon={Trash2} danger title="Take it down" onClick={() => takeDown(r)} />) : at === 'browse' ? <CardAction icon={Eye} title="Read it" onClick={() => look(r)} /> : null} />
                      ))}
                    </div>
                    {list.more && <div className="mt-8 flex justify-center"><Button variant="outline" disabled={more} onClick={async () => { setMore(true); await load(cards.length); setMore(false); }}>{more ? 'Loading…' : list.total ? `Show more (${cards.length} of ${list.total.toLocaleString()})` : 'Show more'}</Button></div>}
                  </>
                )}
          <p className="mt-10 text-xs" style={muted}>Share only what you made or may pass on, and keep it kind. Cards that several people report are hidden until a moderator has looked at them.</p>
        </>
      )}

      {open && (
        <Window title={open.row.mine ? 'Your shared card' : 'From the community'} icon={Users} onClose={() => setOpen(null)} foot={open.card && <>
          {!open.row.mine && at !== 'reported' && <Button variant="ghost" className="mr-auto gap-1.5" onClick={() => report(open.row)}><Flag className="h-4 w-4" /> Report</Button>}
          {at === 'reported' && <><Button variant="outline" onClick={() => decide(open.row, true)}>Keep it</Button><Button variant="destructive" onClick={() => decide(open.row, false)}>Take it down</Button></>}
          {open.row.mine && !open.row.down && at !== 'reported' && <Button variant="outline" className="mr-auto gap-1.5" onClick={() => takeDown(open.row)}><Trash2 className="h-4 w-4" /> Take it down</Button>}
          {at !== 'reported' && <Button className="gap-1.5" disabled={busy} onClick={() => setBringing({ items: [{ card: open.card, by: open.row.by }], n: 1 })}><Download className="h-4 w-4" /> {busy ? 'Bringing in…' : 'Bring into my library'}</Button>}
        </>}>
          {open.card ? <CardPage card={open.card} by={open.row.by} note={open.row.note} /> : <div className="flex justify-center py-16"><LoadingTale /></div>}
        </Window>
      )}
      {fromFile && (
        <Window title={fromFile.cards.length === 1 ? 'A card from a file' : `${fromFile.cards.length} cards from a file`} hint={fromFile.by ? `Shared by ${fromFile.by}` : ''} icon={FolderOpen} onClose={() => setFromFile(null)} foot={<>
          <Button variant="outline" onClick={() => setFromFile(null)}>Close</Button>
          {fromFile.cards.length > 1 && <Button variant="outline" disabled={busy} onClick={() => setBringing({ items: [{ ...fromFile.cards[fromFile.at], by: fromFile.by }], n: 1 })}>Bring in this one</Button>}
          <Button className="gap-1.5" disabled={busy} onClick={() => setBringing({ items: fromFile.cards.map((c) => ({ ...c, by: fromFile.by })), n: fromFile.cards.length })}><Download className="h-4 w-4" /> {busy ? 'Bringing in…' : fromFile.cards.length === 1 ? 'Bring into my library' : 'Bring in all'}</Button>
        </>}>
          {fromFile.cards.length > 1 && <select value={fromFile.at} onChange={(e) => setFromFile((f) => ({ ...f, at: +e.target.value }))} aria-label="Which card" className="mb-4 w-full rounded-md border px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>{fromFile.cards.map((c, i) => <option key={i} value={i}>{c.card.title}</option>)}</select>}
          <CardPage key={fromFile.at} card={fromFile.cards[fromFile.at].card} note={fromFile.note} />
        </Window>
      )}
      {sharing && <ShareCardsDialog entries={sharing} all={entries} onClose={() => setSharing(null)} onShared={again} />}
      {bringing && <NewCardPlaceModal universes={universes} worlds={worlds} used={used} title={bringing.n === 1 ? 'Bring this card into your library' : `Bring ${bringing.n} cards into your library`} question="Which planet should it go to?" onClose={() => setBringing(null)} onPick={bring} />}
    </div>
  );
}
