import React, { useEffect, useReducer, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, LocateFixed, MapPin, Move, Pause, Play, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { dockStyle } from '@/components/map/MapDock';
import { toast } from '@/components/ui/use-toast';
import { CROPS } from '@/lib/landscape/crops';
import { FARMING, familyOf } from '@/lib/farming';
import useOwnCrops from '@/components/food/useOwnCrops';
import { planField } from '@/lib/food/ownCrops';
import { ACTS, ASKED, WHENS } from '@/lib/life/acts';
import { isNews, lineOf } from '@/lib/life/diary';
import { REST, SIZES, TASKS, NAMES, amount, canSow, choresOf, daysLeft, fieldWords, harvestOf, sowNext, tired } from '@/lib/life/farm';
import { CARE, KINDS, MOST_BEASTS, PEN_SIZES, isGrown, roomIn, wordOf } from '@/lib/life/herd';
import { JOBS } from '@/lib/life/jobs';
import { BUILDS, CAPS, bedsIn, capOf, isMade, lacking, tearDown } from '@/lib/life/grow';
import { barnIn, keepsShort, priceOf } from '@/lib/life/goods';
import { envOf } from '@/lib/life/settlers';
import { knownFor } from '@/lib/life/trade';
import { HANDS, boatWords, findHand, havens, seaOf, shipWords } from '@/lib/life/harbour';
import { PACES, doingOf, freshId, iconOf } from '@/lib/life/life';
import { NEEDS, NEED_KEYS, TRAITS, moodWord, withTrait } from '@/lib/life/needs';
import { tieWord } from '@/lib/life/ties';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, field = { ...line, background: 'hsl(var(--popover))' }, main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40', sel = 'h-8 w-full min-w-0 rounded-md border px-2';
const OUTDOORS = new Set(['fields', 'beasts']); // (looked after on the 3D map)
const TABS = [['people', 'People'], ['town', 'Town'], ['fields', 'Fields'], ['beasts', 'Animals'], ['store', 'Stores'], ['diary', 'Diary']], HOURS = Array.from({ length: 25 }, (_, i) => i), hourWord = (h) => `${String(h % 24).padStart(2, '0')}:00`;
const Bar = ({ label, value }) => <div className="flex items-center gap-2"><span className="w-16 shrink-0">{label}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: 'hsl(var(--muted))' }} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}><span className="block h-full rounded-full" style={{ width: `${Math.round(value * 100)}%`, background: value < 0.25 ? 'hsl(var(--destructive))' : 'hsl(var(--primary))' }} /></span></div>;
const Pick = ({ label, value, onChange, children, disabled }) => <label className="block"><span style={muted}>{label}</span><select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={`${sel} mt-1`} style={field}>{children}</select></label>;

// A habit in the making: when this, then that
function NewHabit({ onAdd }) {
  const [h, setH] = useState({ w: 'time', a: 9, b: 11, n: 'company', s: 'winter', do: 'stroll' }), put = (p) => setH((q) => ({ ...q, ...p })), timed = h.w === 'time' || h.w === 'season';
  return (
    <div className="space-y-1.5 rounded-lg border p-2" style={line}>
      <div className="grid grid-cols-2 gap-1.5">
        <select aria-label="When" value={h.w} onChange={(e) => put({ w: e.target.value })} className={sel} style={field}>{Object.entries(WHENS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        {h.w === 'low' && <select aria-label="Which need" value={h.n} onChange={(e) => put({ n: e.target.value })} className={sel} style={field}>{NEED_KEYS.map((k) => <option key={k} value={k}>{NEEDS[k].name.toLowerCase()}</option>)}</select>}
        {h.w === 'season' && <select aria-label="Which season" value={h.s} onChange={(e) => put({ s: e.target.value })} className={sel} style={field}>{['spring', 'summer', 'autumn', 'winter', 'dry', 'rains'].map((k) => <option key={k} value={k}>{{ dry: 'the dry season', rains: 'the rainy season' }[k] || k}</option>)}</select>}
      </div>
      {timed && <div className="flex items-center gap-1.5">from<select aria-label="From" value={h.a} onChange={(e) => put({ a: +e.target.value })} className={sel} style={field}>{HOURS.slice(0, 24).map((q) => <option key={q} value={q}>{hourWord(q)}</option>)}</select>to<select aria-label="Until" value={h.b} onChange={(e) => put({ b: +e.target.value })} className={sel} style={field}>{HOURS.slice(1).map((q) => <option key={q} value={q}>{q === 24 ? '24:00' : hourWord(q)}</option>)}</select></div>}
      <div className="flex gap-1.5"><select aria-label="What to do" value={h.do} onChange={(e) => put({ do: e.target.value })} className={sel} style={field}>{ASKED.map(([k, l]) => <option key={k} value={k}>{l.toLowerCase()}</option>)}</select>
        <button className={btn} style={line} disabled={timed && h.a === h.b} onClick={() => onAdd({ w: h.w, do: h.do, ...(timed ? { a: h.a, b: h.b } : {}), ...(h.w === 'low' ? { n: h.n } : {}), ...(h.w === 'season' ? { s: h.s } : {}) })}><Plus className="h-3.5 w-3.5" /> Add</button></div>
    </div>
  );
}
const habitWords = (r) => `${r.w === 'rain' ? 'When it rains' : r.w === 'low' ? `When low on ${NEEDS[r.n]?.name.toLowerCase()}` : `${r.w === 'season' ? `In ${r.s}` : 'Every day'}, ${hourWord(r.a)}–${r.b === 24 ? '24:00' : hourWord(r.b)}`}: ${(ACTS[r.do]?.ask || r.do).toLowerCase()}`;

function Person({ t, p, life, town, worldId }) {
  const set = (f) => t.change((l) => { const q = l.people.find((o) => o.id === p.id); if (q) f(q); }), homes = town?.sites.filter((s) => s.kind === 'home') || [], ties = Object.entries(p.ties).filter(([id, v]) => Math.abs(v) >= 0.12 && life.people.some((q) => q.id === id)).sort((a, b) => b[1] - a[1]), known = t.byId.has(p.id), made = isMade(p.id);
  const orders = ASKED.filter(([k]) => !ACTS[k].only || ACTS[k].only === p.job);
  return (
    <div className="space-y-3">
      <button onClick={() => t.choose(null)} className="flex items-center gap-1 hover:underline" style={muted}><ArrowLeft className="h-3.5 w-3.5" /> Everyone</button>
      <div><p className="text-sm font-bold">{t.nameOf(p.id)}</p><p>{iconOf(p)} {doingOf(p, life, town, t.nameOf)}</p><p style={muted}>Feeling {moodWord(p)}{p.coin >= 1 ? ` · ${Math.floor(p.coin)} coins of their own` : ''}</p></div>
      {made && <label className="block"><span style={muted}>A townsperson without a lore card. Name</span><input value={p.n || ''} maxLength={60} onChange={(e) => set((q) => { q.n = e.target.value; })} className={`${sel} mt-1`} style={field} /></label>}
      {!known && !made && t.cards && <p className="rounded-lg border p-2" style={line}>This character’s card is not on this planet any more.</p>}
      <div className="space-y-1">{NEED_KEYS.map((k) => <Bar key={k} label={NEEDS[k].name} value={p.needs[k]} />)}</div>
      <div className="space-y-2 rounded-lg border p-2" style={line}>
        <Pick label="Ask them to…" value="" onChange={(k) => k && set((q) => { q.order = k; })}><option value="">choose something</option>{orders.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Pick>
        {!t.inside && <button onClick={() => t.spot({ kind: 'send', id: p.id })} className={`${btn} w-full`} style={line}><MapPin className="h-3.5 w-3.5" /> Send them somewhere</button>}
        <label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-0.5" checked={!!p.held} onChange={(e) => set((q) => { q.held = e.target.checked; if (e.target.checked && !q.order) q.act = null; })} /><span>Under my control<span className="block" style={muted}>{p.held ? 'They wait for what you ask next. Untick it and they live their own life again.' : 'They live their own life. After what you ask, they go back to it.'}</span></span></label>
      </div>
      <Pick label="Work" value={p.job} onChange={(k) => set((q) => { q.job = k; q.act = null; })}>{Object.entries(JOBS).map(([k, j]) => <option key={k} value={k}>{j.icon} {j.name}</option>)}</Pick>
      <Pick label="Lives in" value={p.home} onChange={(k) => set((q) => { q.home = k; })}><option value="">{homes.length ? 'Nowhere' : 'No houses here yet'}</option>{homes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Pick>
      <div><p style={muted}>What they are like (up to three)</p><div className="mt-1 flex flex-wrap gap-1">{Object.entries(TRAITS).map(([k, q]) => <button key={k} aria-pressed={p.traits.includes(k)} onClick={() => set((o) => { o.traits = withTrait(o.traits, k); })} className="rounded-full border px-2 py-0.5" style={p.traits.includes(k) ? main : line}>{q.name}</button>)}</div></div>
      <div className="space-y-1.5"><p style={muted}>Habits: what they do by themselves, and when</p>
        {p.habits.map((r, i) => <div key={i} className="flex items-center gap-1.5"><span className="flex-1">{habitWords(r)}</span><button aria-label="Remove this habit" onClick={() => set((q) => { q.habits = q.habits.filter((_, j) => j !== i); })} className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-3.5 w-3.5" /></button></div>)}
        {p.habits.length < 8 && <NewHabit onAdd={(r) => set((q) => { q.habits = [...q.habits, r]; })} />}</div>
      <div><p style={muted}>Knows</p>{ties.length ? <ul className="mt-1 space-y-0.5">{ties.map(([id, v]) => <li key={id} className="flex justify-between gap-2"><button className="truncate underline-offset-2 hover:underline" onClick={() => t.choose(id)}>{t.nameOf(id)}</button><span className="shrink-0" style={muted}>{tieWord(v)}</span></li>)}</ul> : <p>Nobody well yet.</p>}</div>
      <div className="grid grid-cols-2 gap-1.5">{(!t.inside || t.inside.reach(p.id)) && <button onClick={() => t.goTo(p.id)} className={btn} style={line}><LocateFixed className="h-3.5 w-3.5" /> Go to them</button>}{known && <Link to={`/world/${worldId}/lore/${p.id}`} className={btn} style={line}>Lore card</Link>}<button onClick={() => t.leaveTown(p.id)} className={`${btn} col-span-2`} style={{ ...line, color: 'hsl(var(--destructive))' }} title={made ? 'They leave for good' : 'Their card stays as it is'}><Trash2 className="h-3.5 w-3.5" /> Move out of town</button></div>
    </div>
  );
}

// Who is in the building one stands in, and in which of its rooms
function Inside({ t }) {
  const { here, name } = t.inside, rooms = [...new Map(here.map((q) => [q.room, q])).values()];
  return (
    <div className="space-y-1.5 rounded-lg border p-2" style={line}>
      <b className="block truncate">In {name} now</b>
      {!here.length && <p style={muted}>Nobody. People come here when they live, work, eat or meet here: look again at another hour.</p>}
      {rooms.map((r) => <div key={r.room}><p style={muted}>{r.roomName}{r.near ? ', where you are' : ''}</p><ul>{here.filter((q) => q.room === r.room).map((q) => <li key={q.id} className="flex items-center gap-1"><button onClick={() => t.choose(q.id)} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left hover:bg-[hsl(var(--muted))]"><span aria-hidden="true">{q.icon}</span><span className="min-w-0"><span className="block truncate font-medium">{q.name}</span><span className="block truncate" style={muted}>{q.doing}</span></span></button><button onClick={() => t.goTo(q.id)} aria-label={`Go to ${q.name}`} title={q.near ? 'Walk up to them' : 'Go to that room'} className="rounded p-1.5 hover:bg-[hsl(var(--muted))]"><LocateFixed className="h-3.5 w-3.5" /></button></li>)}</ul></div>)}
    </div>
  );
}

function People({ t, life, town }) {
  const [adding, setAdding] = useState(false), [q, setQ] = useState(''), here = new Set(life.people.map((p) => p.id)), rest = (t.cards || []).filter((e) => !here.has(e.id)), found = rest.filter((e) => e.title.toLowerCase().includes(q.trim().toLowerCase())), full = life.people.length >= t.most;
  return (
    <div className="space-y-2">
      {t.inside && <Inside t={t} />}
      {!life.people.length && <p style={muted}>Nobody lives here yet. Choose characters of this planet to move in: each finds a house, takes up the work on their card and starts living their days. Or let settlers make a start.</p>}
      {!life.people.length && <button onClick={() => t.begin(4)} className={`${btn} w-full`} style={main}><Plus className="h-3.5 w-3.5" /> Four settlers move in</button>}
      <button onClick={() => setAdding((o) => !o)} aria-expanded={adding} disabled={full} className={`${btn} w-full`} style={adding ? line : main}><UserPlus className="h-3.5 w-3.5" /> {full ? `Full: ${t.most} people` : 'Characters move in'}</button>
      {adding && <div className="space-y-1.5 rounded-lg border p-2" style={line}>
        {!t.cards ? <p style={muted}>Loading the characters…</p> : !rest.length ? <p style={muted}>{t.cards.length ? 'Every character of this planet lives here already.' : 'This planet has no character cards yet. Make some in its lore library first.'}</p> : <>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a character…" aria-label="Find a character" className="h-8 w-full rounded-md border bg-transparent px-2" style={line} />
          <ul className="max-h-44 overflow-y-auto">{found.slice(0, 80).map((e) => <li key={e.id}><button onClick={() => t.bring([e.id])} className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left hover:bg-[hsl(var(--muted))]"><Plus className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{e.title}</span></button></li>)}</ul>
          {found.length > 1 && <button onClick={() => t.bring(found.map((e) => e.id))} className={`${btn} w-full`} style={line}>{found.length > t.most - life.people.length ? `The first ${t.most - life.people.length}` : `All ${found.length}`} of these</button>}</>}
      </div>}
      {t.inside && life.people.length > 0 && <p style={muted}>Everyone in town</p>}
      <ul className="space-y-0.5">{life.people.map((p) => <li key={p.id}><button onClick={() => t.choose(p.id)} className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left hover:bg-[hsl(var(--muted))]"><span aria-hidden="true" className="text-base">{iconOf(p)}</span><span className="min-w-0"><b className="block truncate">{t.nameOf(p.id)}</b><span className="block truncate" style={muted}>{JOBS[p.job]?.name} · {doingOf(p, life, town, t.nameOf)}{p.held ? ' · under your control' : ''}</span></span></button></li>)}</ul>
    </div>
  );
}

// The town's harbour: its ship, its fishing boat, and who works there
function Harbour({ t, life, town }) {
  const P = life.port, S = seaOf(life) || {}, short = Object.keys(HANDS).filter((k) => !life.people.some((p) => p.job === k)), busy = S.q === 'load' || S.q === 'unload', cargo = ['load', 'board', 'out', 'unload'].includes(S.q) || S.q === 'away' ? Object.entries(S.load || {}) : [], to = P ? havens(life, town) : [], list = (l) => l.map(([k, n]) => amount(k, n)).join(', '), go = (id, what) => !t.inside && <button onClick={() => t.goTo(id)} aria-label={`Go to the ${what}`} title="Go to it" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><LocateFixed className="h-3.5 w-3.5" /></button>;
  if (!P) return town?.cutOff ? <p className="rounded-lg border p-2" style={line}>⚓ There is a dock near this town, but nobody can step onto it from the land. Move it so that one of its ways in touches the shore, and it becomes the town’s harbour.</p> : null;
  return (
    <div className="space-y-2 rounded-lg border p-2" style={line}>
      <div className="flex items-center justify-between gap-2"><b className="truncate">⚓ {P.name || 'The harbour'}</b>{go('port', 'harbour')}</div>
      {P.boat && <div className="flex items-center justify-between gap-2"><p>🎣 Fishing boat: {boatWords(life)}</p>{life.boat && go('port:boat', 'fishing boat')}</div>}
      {P.ship ? <>
        <div className="flex items-center justify-between gap-2"><p>⛵ Trading ship: {S.off && (S.q || 'port') === 'port' ? 'Stays in harbour' : shipWords(life)}</p>{S.q !== 'away' && go('port:ship', 'trading ship')}</div>
        {busy && <Bar label={S.q === 'load' ? 'Loaded' : 'Unloaded'} value={Math.min(1, S.done / S.todo)} />}{cargo.length > 0 && <p style={muted}>Cargo: {list(cargo)}</p>}
        {S.last && <p style={muted}>Last voyage, to {S.last.w}: {S.last.sold?.length ? `sold ${list(S.last.sold)}` : 'sold nothing'}; {S.last.got?.length ? `brought ${list(S.last.got)}` : 'brought nothing'}.</p>}
        <label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-0.5" checked={!S.off} onChange={(e) => t.change((l) => { const T = (l.trade ||= {}); (T.sea ||= { q: 'port', next: 0 }).off = !e.target.checked; })} /><span>Send the ship out to trade<span className="block" style={muted}>{to.length ? `It sails to ${to.map((o) => o.name).join(', ')}.` : P.sea === 'sea' ? 'No other town by the sea has a harbour yet, so it sails to harbours far away.' : 'No other town on this lake has a harbour yet, so it has nowhere to go.'}{life.trade?.off ? ' Trading is switched off below, so it stays in.' : ''}</span></span></label>
      </> : <p style={muted}>There is too little open water here for a trading ship.</p>}
      {short.length > 0 && <><p>Nobody here works as {short.map((k) => `a ${JOBS[k].name.toLowerCase()}`).join(' or ')} yet.{short.includes('sailor') && short.length === 1 ? ' The ship sails with a hired crew meanwhile.' : ''}</p>
        <div className="flex flex-wrap gap-1.5">{short.map((k) => <button key={k} className={btn} style={line} onClick={() => { const p = t.change((l) => findHand(l, k, isMade)); if (!p) toast({ title: 'Nobody is free for that', description: 'Everybody has work of their own. Choose somebody under People and change their work.' }); }}>{JOBS[k].icon} Find somebody {HANDS[k]}</button>)}</div></>}
    </div>
  );
}

// How the town is getting on: its beds and coins, what it builds, and whom it trades with
function Town({ t, life, town }) {
  const beds = bedsIn(town), works = life.works, open = works.filter((w) => w.done < 1), stand = works.filter((w) => w.done >= 1), T = life.trade || {}, others = town.partners?.() || [], growing = !life.grow?.off, list = (l) => l.map(([k, n]) => amount(k, n)).join(', ');
  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-3 gap-1.5 text-center">{[['People', life.people.length], ['Beds', beds], ['Coins', Math.floor(life.coin)]].map(([k, v]) => <div key={k} className="rounded-lg border p-1.5" style={line}><dt style={muted}>{k}</dt><dd className="text-sm font-bold">{v}</dd></div>)}</dl>
      <div className="space-y-2 rounded-lg border p-2" style={line}>
        <label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-0.5" checked={growing} onChange={(e) => t.change((l) => { l.grow.off = !e.target.checked; })} /><span>Let the town grow<span className="block" style={muted}>With a free bed and enough to eat, new townspeople arrive. As more people come, builders put up houses, a market, a workshop and more out of the town’s wood and stone. Your drawn map stays as it is.</span></span></label>
        {growing && <Pick label="Grow to at most" value={capOf(life)} onChange={(v) => t.change((l) => { l.grow.most = +v; })}>{CAPS.map((n) => <option key={n} value={n}>{n} people</option>)}</Pick>}
      </div>
      {open.map((w) => { const short = lacking(life, w); return <div key={w.id} className="space-y-1 rounded-lg border p-2" style={line}><div className="flex items-center justify-between gap-2"><b>🏗️ {BUILDS[w.k].name}</b>{!t.inside && <button onClick={() => t.goTo(w.id)} aria-label="Go to what is being built" title="Go to it" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><LocateFixed className="h-3.5 w-3.5" /></button>}</div><Bar label="Built" value={w.done} />{short.length > 0 ? <p>Waiting for {short.join(' and ')}</p> : !life.people.some((p) => ['builder', 'none'].includes(p.job)) && <p>Nobody here is a builder. Give somebody that work.</p>}<button onClick={() => t.change((l) => tearDown(l, w.id))} className="underline-offset-2 hover:underline" style={{ color: 'hsl(var(--destructive))' }}>Don’t build it</button></div>; })}
      {stand.length > 0 && <details><summary className="cursor-pointer">Built by the town ({stand.length})</summary><ul className="mt-1 space-y-0.5">{stand.map((w) => <li key={w.id} className="flex items-center justify-between gap-2">{t.inside ? <span>{BUILDS[w.k].name}</span> : <button onClick={() => t.goTo(w.id)} className="underline-offset-2 hover:underline">{BUILDS[w.k].name}</button>}<button aria-label={`Take this ${BUILDS[w.k].name.toLowerCase()} down`} title="Take it down" onClick={() => t.change((l) => tearDown(l, w.id))} className="rounded p-1 hover:bg-[hsl(var(--muted))]"><Trash2 className="h-3.5 w-3.5" /></button></li>)}</ul></details>}
      <Harbour t={t} life={life} town={town} />
      <div className="space-y-2 rounded-lg border p-2" style={line}>
        <label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-0.5" checked={!T.off} onChange={(e) => t.change((l) => { (l.trade ||= {}).off = !e.target.checked; })} /><span>Trade with others<span className="block" style={muted}>A merchant takes what there is too much of to another town and brings back what is missing. Without a merchant, a pedlar comes by now and then.</span></span></label>
        {T.out && <p>🛒 {T.out.p ? t.nameOf(T.out.p) : 'A merchant'} is away in {T.out.w}{Object.keys(T.out.load).length ? ` with ${list(Object.entries(T.out.load))}` : ''}.</p>}
        {T.last && <p style={muted}>Last bargain{T.last.w ? `, in ${T.last.w}` : ', with a pedlar'}: {T.last.sold?.length ? `sold ${list(T.last.sold)}` : 'sold nothing'}; {T.last.got?.length ? `bought ${list(T.last.got)}` : 'bought nothing'}.</p>}
        {others.length > 0 && <div><p style={muted}>Towns to trade with</p><ul className="mt-0.5 space-y-0.5">{others.map((o) => <li key={o.id} className="flex justify-between gap-2"><span className="truncate">{o.name}</span><span className="shrink-0" style={muted}>{o.life ? 'people live there' : `cheap ${knownFor(o)}`}</span></li>)}</ul></div>}
      </div>
    </div>
  );
}

const sizeOf = (list, f) => Math.max(0, list.findIndex(([, w, d]) => w === f.w && d === f.d)), Sizes = ({ list, value, onChange }) => <Pick label="Size" value={value} onChange={(v) => onChange(...list[+v].slice(1))}>{list.map(([n, w, d], i) => <option key={n} value={i}>{n}, {w} × {d} m</option>)}</Pick>;
const cap = (w) => w && w[0].toUpperCase() + w.slice(1);
// what is known about how it is coming on: when it is ripe, how much there will be, and what stood there before
function Outlook({ f, life, env }) {
  const next = f.state !== 'sown' ? sowNext(f, life.fields, life.store, env.season) : '', left = daysLeft(f, env, life.pace), chores = f.state === 'sown' ? choresOf(f, life, env.season) : [], F = FARMING[f.crop], lines = [];
  if (f.state === 'sown' && F) { lines.push(f.grown >= 1 ? `Ready now: about ${amount(F.gives[0], harvestOf(f, life))}` : Number.isFinite(left) && left < 9999 ? `Ripe in about ${left < 1.5 ? 'a day' : `${Math.round(left)} days`}, for about ${amount(F.gives[0], harvestOf(f, life))}` : 'It waits for a warmer season'); if (chores.length) lines.push(`To do: ${chores.map((k) => TASKS[k].name.toLowerCase()).join(', ')}`); }
  else if (f.plan !== REST) lines.push(next ? `Next: ${NAMES[next]}` : 'Nothing can be sown in this season'); const over = f.plan || next;
  if (over && over !== REST && tired(f, over)) lines.push(`${cap(NAMES[f.was[0]])} grew here last. The same kind again gives a quarter less and tires the soil`); else if (f.was?.length) lines.push(`Before: ${f.was.map((c) => NAMES[c]).filter(Boolean).join(', ')}`);
  if (FARMING[f.crop]?.again && f.state === 'sown' && f.plan && f.plan !== f.crop) lines.push(f.plan === REST ? 'It will be cleared, and then rest' : canSow(f.plan, env.season) ? `It will be cleared for ${NAMES[f.plan]}` : `It will be cleared once ${NAMES[f.plan]} can be sown`); return lines.map((l) => <p key={l} style={muted}>{l}.</p>);
}
function Fields({ t, life, env }) {
  const own = useOwnCrops(t.keeper);
  const { season } = env, [size, setSize] = useState(1), all = Object.keys(FARMING).filter((k) => CROPS[k]), may = all.filter((k) => canSow(k, season)), not = all.filter((k) => !canSow(k, season)), one = (k) => <option key={k} value={k}>{CROPS[k].name}{familyOf(k) === 'pulse' || familyOf(k) === 'meadow' ? ' (good for the soil)' : ''}</option>;
  const set = (id, f) => t.change((l) => { const q = l.fields.find((o) => o.id === id); if (q) f(q, l); }), hands = life.people.filter((p) => ['farmer', 'herder', 'none'].includes(p.job)).length;
  return (
    <div className="space-y-2">
      <Sizes list={SIZES} value={size} onChange={(w, d) => setSize(sizeOf(SIZES, { w, d }))} />
      <button onClick={() => t.addField(...SIZES[size].slice(1))} disabled={life.fields.length >= 12} className={`${btn} w-full`} style={main}><Plus className="h-3.5 w-3.5" /> New field</button>
      {!!life.fields.length && !hands && <p className="rounded-lg border p-2" style={line}>Nobody here works the land. Make someone a farmer under People.</p>}
      {life.fields.map((f, i) => <div key={f.id} className="space-y-1.5 rounded-lg border p-2" style={line}>
        <div className="flex items-baseline justify-between gap-2"><b>Field {i + 1}</b><span style={muted}>{fieldWords(f)}</span></div>
        {f.job && <p style={muted}>{TASKS[f.job]?.icon} {TASKS[f.job]?.name}, {Math.round(f.done * 100)}% done</p>}
        {f.state === 'sown' && <><Bar label="Water" value={f.water} /><Bar label="Weeded" value={1 - f.weeds} /></>}<Bar label="Soil" value={f.soil} /><Outlook f={f} life={life} env={env} />
        <Pick label="Sow next" value={f.plan} onChange={(k) => set(f.id, (q, l) => planField(l, q, k))}><option value="">Whatever the farmers think best</option><option value={REST}>Nothing. Let it rest</option><optgroup label="Can be sown now">{may.map(one)}</optgroup>{!!not.length && <optgroup label="In another season">{not.map(one)}</optgroup>}{own.length > 0 && <optgroup label="Your own plants">{own.map(([k, n]) => <option key={k} value={k}>{n}{canSow(k, season) ? '' : ' (not in this season)'}</option>)}</optgroup>}</Pick>
        <Sizes list={SIZES} value={sizeOf(SIZES, f)} onChange={(w, d) => t.resize(f, w, d)} />
        <div className="flex gap-1.5"><button onClick={() => t.goTo(f.id)} className={btn} style={line} aria-label="Go to this field" title="Go to it"><LocateFixed className="h-3.5 w-3.5" /></button><button onClick={() => t.spot({ kind: 'move', id: f.id })} className={`${btn} flex-1`} style={line}><Move className="h-3.5 w-3.5" /> Move</button><button onClick={() => t.change((l) => { l.fields = l.fields.filter((q) => q.id !== f.id); l.people.forEach((p) => { if (p.act?.task?.id === f.id) p.act = null; }); })} className={btn} style={{ ...line, color: 'hsl(var(--destructive))' }} aria-label="Give up this field" title="Give up this field"><Trash2 className="h-3.5 w-3.5" /></button></div>
      </div>)}
      {(!!life.fields.length || !!life.pens.length) && <Pick label="How fast crops and animals grow" value={life.pace} onChange={(v) => t.change((l) => { l.pace = +v; })}>{PACES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Pick>}
    </div>
  );
}

function Beasts({ t, life }) {
  const [kind, setKind] = useState('hen'), [size, setSize] = useState(1), set = (id, f) => t.change((l) => { const q = l.pens.find((o) => o.id === id); if (q) f(q, l); });
  const add = (p, k) => t.change((l) => { const same = l.beasts.filter((b) => b.pen === p.id && b.k === k); l.beasts.push({ id: freshId(), k, pen: p.id, n: '', s: same.some((b) => b.s === 'm') || !same.length ? 'f' : 'm', age: KINDS[k].grown * 1.2, well: 0.8, ready: 0, due: null }); });
  return (
    <div className="space-y-2">
      <Sizes list={PEN_SIZES} value={size} onChange={(w, d) => setSize(sizeOf(PEN_SIZES, { w, d }))} />
      <button onClick={() => t.addPen(...PEN_SIZES[size].slice(1))} disabled={life.pens.length >= 8} className={`${btn} w-full`} style={main}><Plus className="h-3.5 w-3.5" /> New paddock</button>
      {!!life.beasts.length && !life.people.some((p) => ['herder', 'farmer', 'none'].includes(p.job)) && <p className="rounded-lg border p-2" style={line}>Nobody here looks after the animals. Make someone a herder under People.</p>}
      {life.pens.map((p, i) => { const mine = life.beasts.filter((b) => b.pen === p.id), room = roomIn(life, p); return <div key={p.id} className="space-y-1.5 rounded-lg border p-2" style={line}>
        <div className="flex items-baseline justify-between gap-2"><b>Paddock {i + 1}</b><span style={muted}>{mine.length ? Object.entries(mine.reduce((n, b) => ({ ...n, [b.k]: (n[b.k] || 0) + 1 }), {})).map(([k, n]) => `${n} ${(n === 1 ? KINDS[k].name : KINDS[k].many).toLowerCase()}`).join(', ') : 'empty'}</span></div>
        {p.job && <p style={muted}>{CARE[p.job]?.icon} {CARE[p.job]?.name}</p>}{mine.every((b) => !KINDS[b.k].eats) && mine.length ? <p style={muted}>Bees look after themselves. They give honey while something is in flower.</p> : <><Bar label="Feed" value={p.feed} /><Bar label="Clean" value={p.clean} /></>}<Sizes list={PEN_SIZES} value={sizeOf(PEN_SIZES, p)} onChange={(w, d) => t.resize(p, w, d)} />
        <div className="flex gap-1.5"><select aria-label="Kind of animal" value={kind} onChange={(e) => setKind(e.target.value)} className={sel} style={field}>{Object.entries(KINDS).map(([k, q]) => <option key={k} value={k}>{q.icon} {q.name}</option>)}</select><button onClick={() => add(p, kind)} disabled={room < KINDS[kind].room || life.beasts.length >= MOST_BEASTS} title={room < KINDS[kind].room ? 'This paddock is full' : undefined} className={btn} style={line}><Plus className="h-3.5 w-3.5" /> Add</button></div>
        <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={!!p.young} onChange={(e) => set(p.id, (q) => { q.young = e.target.checked; })} /> They may have young</label>
        {!!mine.length && <details><summary className="cursor-pointer" style={muted}>Each animal</summary><ul className="mt-1 space-y-1">{mine.map((b) => <li key={b.id} className="flex items-center gap-1.5"><span aria-hidden="true">{KINDS[b.k].icon}</span><input value={b.n || ''} placeholder={wordOf(b)} aria-label={`Name of this ${wordOf(b).toLowerCase()}`} maxLength={30} onChange={(e) => { const n = e.target.value; t.change((l) => { const q = l.beasts.find((o) => o.id === b.id); if (q) q.n = n; }); }} className="h-7 min-w-0 flex-1 rounded-md border bg-transparent px-1.5" style={line} /><span className="shrink-0" style={muted}>{KINDS[b.k].still ? '' : b.s === 'f' ? '♀' : '♂'} {b.due !== null ? 'expecting' : !isGrown(b) ? 'young' : b.well > 0.6 ? 'well' : b.well > 0.35 ? 'thin' : 'poorly'}</span><button onClick={() => t.change((l) => { l.beasts = l.beasts.filter((o) => o.id !== b.id); })} aria-label={`Give away ${b.n || `this ${wordOf(b).toLowerCase()}`}`} title="Give away" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-3.5 w-3.5" /></button></li>)}</ul></details>}
        <div className="flex gap-1.5"><button onClick={() => t.goTo(p.id)} className={btn} style={line} aria-label="Go to this paddock" title="Go to it"><LocateFixed className="h-3.5 w-3.5" /></button><button onClick={() => t.spot({ kind: 'move', id: p.id })} className={`${btn} flex-1`} style={line}><Move className="h-3.5 w-3.5" /> Move</button><button disabled={!!mine.length} title={mine.length ? 'Give its animals away first' : 'Take this paddock away'} aria-label="Take this paddock away" onClick={() => t.change((l) => { l.pens = l.pens.filter((q) => q.id !== p.id); })} className={btn} style={{ ...line, color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /></button></div>
      </div>; })}
    </div>
  );
}

// The life of a town: who lives there, its fields, animals and stores, and what has happened. t: see useTownLife
export default function TownLifePanel({ t, name, clock, worldId }) {
  const [tab, setTab] = useState('people'), [all, setAll] = useState(false), [, tick] = useReducer((n) => n + 1, 0); useEffect(() => { const q = setInterval(tick, 500); return () => clearInterval(q); }, []);
  const { keeper } = t, life = keeper?.life || { people: [], fields: [], pens: [], beasts: [], store: {}, coin: 0, works: [], log: [], pace: 10 }, town = keeper?.town, p = t.chosen && life.people.find((q) => q.id === t.chosen), now = clock?.on ? clock.read() : null, stopped = !clock?.on || clock.state?.held, store = Object.entries(life.store).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]), log = life.log.filter((l) => all || isNews(l)).slice().reverse();
  const dateOf = (at) => { const r = clock.readDay(at / 24); return `${r.when}, ${r.time}`; };
  return (
    <div role="dialog" aria-label={`Life in ${name}`} className="absolute inset-x-2 bottom-24 z-20 max-h-[46vh] space-y-3 overflow-y-auto rounded-xl p-3 text-xs md:inset-x-auto md:bottom-auto md:left-4 md:top-16 md:max-h-[calc(100%-11rem)] md:w-80" style={dockStyle}>
      <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="truncate text-sm font-bold">Life in {name}</h2><p style={muted}>{now ? `${now.time}, ${now.when}` : 'The planet’s clock is off'}</p></div><button onClick={t.close} aria-label="Close" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button></div>
      {keeper && (!!life.people.length || !!life.fields.length || !!life.beasts.length || life.halt) && (life.halt
        ? <button onClick={() => keeper.pause(false)} className={`${btn} h-auto min-h-8 w-full py-1`} style={main}><Play className="h-3.5 w-3.5 shrink-0" /> {name} is paused. Let time go on</button>
        : !stopped && <button onClick={() => keeper.pause(true)} className={`${btn} w-full`} style={line} title="Time stands still in this town only. The rest of the planet goes on"><Pause className="h-3.5 w-3.5" /> Pause time in this town</button>)}
      {stopped && !life.halt && clock && <button onClick={() => { if (!clock.on) clock.start(); else clock.set({ held: false }); }} className={`${btn} w-full`} style={main}><Clock className="h-3.5 w-3.5" /> {clock.on ? 'Time stands still. Let it run' : 'Start the planet’s clock, so life can go on'}</button>}
      {keeper?.catching > 0 && <p role="status">Living through {keeper.catching > 48 ? `${Math.round(keeper.catching / 24)} days` : `${Math.round(keeper.catching)} hours`}…</p>}
      {keeper && !keeper.kept && <p className="rounded-lg border p-2" style={line}>For now this is kept on this device only. It is saved online once the app’s latest version is published.</p>}
      {t.spotting ? <div className="space-y-2"><p>{t.spotting.kind === 'send' ? `Click where ${t.nameOf(t.spotting.id)} should go.` : 'Click where its middle should be.'}</p><button onClick={() => t.spot(null)} className={`${btn} w-full`} style={line}>Cancel</button></div> : p ? <Person t={t} p={p} life={life} town={town} worldId={worldId} /> : <>
        <div role="tablist" aria-label="Town life" className="grid grid-cols-3 gap-0.5 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>{TABS.filter(([k]) => !t.inside || !OUTDOORS.has(k)).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className="rounded-md px-1 py-1 font-medium" style={tab === k ? { background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' } : muted}>{l}</button>)}</div>
        {!town ? <p style={muted}>Looking at the town…</p> : tab === 'people' ? <People t={t} life={life} town={town} /> : tab === 'town' ? <Town t={t} life={life} town={town} /> : tab === 'fields' ? <Fields t={t} life={life} env={clock ? envOf(clock, clock.on ? life.at ?? 0 : 0) : { season: null, year: 365 }} /> : tab === 'beasts' ? <Beasts t={t} life={life} /> : tab === 'store' ? (store.length ? <><p style={muted}>{barnIn(life, town) ? 'The barn keeps food fresh much longer.' : 'What is more than the town needs goes off after a while. A barn keeps it much longer.'}</p><ul className="space-y-1">{store.map(([k, v]) => <li key={k} className="flex justify-between gap-2"><span>{amount(k, Math.floor(v))}{k === 'fish' && Object.keys(life.catch || {}).length > 0 && <span className="block text-[11px]" style={muted}>{Object.entries(life.catch).sort((a, b) => b[1] - a[1]).map(([q, n]) => `${n} ${q}`).join(', ')}</span>}{keepsShort(k) && <span style={muted}> · doesn’t keep</span>}</span><span style={muted}>{Math.max(1, Math.round(v * priceOf(k)))} coins</span></li>)}</ul></> : <p style={muted}>Nothing yet. What people make, and what the fields and animals give, is kept here. People eat from it and build with it.</p>) : <>
          <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Everyday farm work too</label>
          {log.length ? <ul className="space-y-1.5">{log.map((l, i) => <li key={`${l.at}${i}`}>{lineOf(l, t.nameOf)}<span className="block" style={muted}>{dateOf(l.at)}</span></li>)}</ul> : <p style={muted}>Nothing to tell yet.</p>}</>}
      </>}
    </div>
  );
}
