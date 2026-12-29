import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, CookingPot, Search, Utensils, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { EDIT_DOCK } from '@/components/room/EditHead';
import { fetchAll } from '@/lib/fetchAll';
import { edible, goodness, iconOf, isFood, kindOf } from '@/lib/food/foods';
import { SIMPLE, WAYS, asRecipe, cook, invented, lay, nameFor, titled, written } from '@/lib/food/recipes';
import { amount } from '@/lib/life/farm';
import { put } from '@/lib/life/goods';
import { tell } from '@/lib/life/life';
import { kindsFor } from '@/lib/recipeKinds';
import { sound } from '@/lib/room/use/sounds';
import { still } from '@/lib/motion';

const small = 'flex items-center justify-center gap-1 rounded-md border border-white/20 px-2 py-1.5 hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent', main = 'flex w-full items-center justify-center gap-1.5 rounded-md bg-amber-300 px-2 py-2 font-bold text-slate-900 hover:bg-amber-200 disabled:opacity-40', field = 'h-8 w-full rounded-md border border-white/20 bg-slate-900 px-2 text-white';
const ANY = { fruit: 'any fruit', veg: 'any vegetable', grain: 'grain or flour' }, MOST = 5, cap = (s) => s.charAt(0).toUpperCase() + s.slice(1), num = (v) => Math.floor(v * 100) / 100;

// Cooking, and what there is to cook with.
//   pantry: see lib/food/pantry.js · town: { name, keeper } the town round this building, if it has any life: its stores can be used too · me: the lore card one walks as
export default function Kitchen({ tab, onTab, pantry, town, me, world, universe, onClose, style }) {
  const [mine, setMine] = useState(null), [q, setQ] = useState(''), [at, setAt] = useState(''), [chosen, setChosen] = useState({}), [busy, setBusy] = useState(null), [done, setDone] = useState(null), [say, setSay] = useState('');
  const [bits, setBits] = useState([]), [way, setWay] = useState('boil'), [name, setName] = useState(''), [kept, setKept] = useState(false), head = useRef(null), alive = useRef(true);
  const [, again] = useReducer((n) => n + 1, 0); useEffect(() => town?.keeper?.hear(again), [town?.keeper]);
  const store = town?.keeper?.life?.store, { state } = pantry, storeKey = JSON.stringify(store || {});
  const have = useMemo(() => { const h = {}; for (const l of [state.goods, store || {}]) for (const [g, n] of Object.entries(l)) if (isFood(g) && g !== 'meals' && n > 0) h[g] = (h[g] || 0) + n; return h; }, [state, storeKey]);
  useEffect(() => { head.current?.focus({ preventScroll: true }); alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { let on = true; Promise.all([fetchAll(base44.entities.Recipe, { world_id: world, kind: { $in: kindsFor('food').map((k) => k.key) } }, 'name'), fetchAll(base44.entities.LoreEntry, { world_id: world, category: 'recipe' }, 'title')]).then(([a, b]) => { if (on) setMine([...a, ...b].map(written)); }, (err) => { console.error('Your recipes did not load', err); if (on) setMine([]); }); return () => { on = false; }; }, [world]);

  const rows = useMemo(() => { const s = q.trim().toLowerCase(), of = (l) => l.map((d) => { const L = lay(d, have, chosen[d.id]); return { d, L, title: titled(d, L.slots) }; }).filter((r) => !s || r.title.toLowerCase().includes(s) || r.L.slots.some((x) => x.good.includes(s))).sort((a, b) => b.L.ready - a.L.ready); return [['Your recipes', of(mine || [])], ['Simple dishes', of(SIMPLE)]]; }, [mine, have, chosen, q]);
  const list = Object.entries(have).sort((a, b) => b[1] - a[1]), usable = bits.filter((g) => have[g] >= 1), made = usable.length ? invented(usable, way, name) : null;
  // out of the pantry first, the rest out of the town's stores
  const spend = (uses) => { const rest = []; for (const [g, n] of Object.entries(uses)) { const own = Math.min(n, pantry.state.goods[g] || 0); if (own > 0) pantry.put(g, -own); if (n - own > 1e-6) rest.push([g, n - own]); } if (rest.length) town?.keeper?.change((l) => rest.forEach(([g, n]) => put(l, g, -Math.min(n, l.store[g] || 0)))); };
  const start = async (dish, slots) => {
    if (busy) return; const { uses, plate } = cook(dish, slots); setDone(null); setKept(false); setSay(''); setBusy({ n: plate.n, i: plate.i, step: 0, way: dish.way });
    const wait = (ms) => new Promise((r) => setTimeout(r, still() ? 200 : ms)); sound('chop'); await wait(1300); if (!alive.current) return; setBusy((b) => b && { ...b, step: 1 }); sound(dish.way === 'raw' ? 'stir' : 'sizzle'); await wait(2400); if (!alive.current) return; setBusy(null);
    // (somebody in the town may have eaten it in the meantime)
    const now = town?.keeper?.life?.store || {}; if (Object.entries(uses).some(([g, n]) => (pantry.state.goods[g] || 0) + (now[g] || 0) < n - 1e-6)) { setSay('Some of it was gone before you could use it. Try something else.'); return; }
    if (!pantry.serve(plate)) { setSay('Your pantry is full of dishes. Eat some, or give them away.'); return; } spend(uses); sound('ding'); setDone({ dish, plate }); setBits([]); setName('');
  };
  const feed = (much) => { const id = me?.startsWith('e:') ? me.slice(2) : '', k = town?.keeper, p = id && k?.life?.people.find((x) => x.id === id); if (p) k.change((l) => { const x = l.people.find((y) => y.id === id); if (x) x.needs.food = Math.min(1, x.needs.food + much); }); };
  const eatDish = (d) => { pantry.take(d.id); feed(d.f * 0.6); sound('chew'); setSay(`You had some ${d.n}. ${d.f >= 1.1 ? 'It was delicious.' : 'It was good.'}`); };
  const eatGood = (g) => { pantry.put(g, -Math.min(1, pantry.state.goods[g] || 0)); feed(goodness(g) * 0.4); sound('bite'); setSay(`You ate some ${g}.`); };
  const gift = (what) => ({ ...(town.keeper.life.people.some((p) => `e:${p.id}` === me) ? { p: me.slice(2) } : {}), of: [what] });
  const giveDish = (d) => { const n = d.left; pantry.take(d.id, n); town.keeper.change((l) => { put(l, 'meals', n); tell(l, 'gift', gift([`serving${n === 1 ? '' : 's'} of ${d.n}`, n])); }); setSay(`${town.name} has ${n} more meal${n === 1 ? '' : 's'}.`); };
  const move = (g, n) => { if (n < 0) { const k = Math.min(-n, store[g] || 0); town.keeper.change((l) => put(l, g, -k)); pantry.put(g, k); setSay(`${cap(amount(g, num(k)))} taken from the stores of ${town.name}.`); } else { const k = Math.min(n, pantry.state.goods[g] || 0); pantry.put(g, -k); town.keeper.change((l) => put(l, g, k)); setSay(`${cap(amount(g, num(k)))} given to ${town.name}.`); } };
  const keep = async () => { const { dish } = done; setKept(true); try { const r = await base44.entities.Recipe.create({ world_id: world, universe_id: universe || '', ...asRecipe(dish) }); setMine((l) => [...(l || []), written({ ...asRecipe(dish), id: r.id })]); setSay(`${dish.name} is among your recipes now, in the Resource Bank under Recipes.`); } catch (err) { console.error(err); setKept(false); setSay('The recipe was not saved. Please check your connection and try again.'); } };

  const need = (s, i, d) => (
    <li key={i} className="flex items-center gap-1.5">{s.ok ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" /> : <X className="h-3.5 w-3.5 shrink-0 text-red-300" />}<span aria-hidden="true">{s.good ? iconOf(s.good) : '🧺'}</span>
      {s.need.any && s.from.length > 1 ? <select aria-label={`Which: ${ANY[s.need.any]}`} value={s.good} onChange={(e) => setChosen((c) => ({ ...c, [d.id]: { ...c[d.id], [i]: e.target.value } }))} className={`${field} h-7 flex-1`}>{s.from.map((g) => <option key={g} value={g}>{amount(g, s.n)}</option>)}</select>
        : <span className="flex-1">{s.good ? cap(amount(s.good, s.n)) : cap(ANY[s.need.any])}<span className="sr-only">{s.ok ? ', you have it' : ', missing'}</span></span>}</li>);
  const row = ({ d, L, title }) => { const on = at === d.id; return (
    <li key={d.id} className={`rounded-lg border ${on ? 'border-amber-300/60 bg-white/5' : 'border-white/10'}`}>
      <button type="button" aria-expanded={on} onClick={() => { setAt(on ? '' : d.id); setDone(null); }} className="flex w-full items-center gap-2 rounded-lg p-2 text-left hover:bg-white/10"><span className="text-base leading-none" aria-hidden="true">{d.icon}</span><span className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${L.ready ? 'font-bold' : 'opacity-60'}`}>{title}</span>{L.ready && <span className="text-[10px] text-emerald-300">You have it all</span>}<ChevronDown className={`h-3.5 w-3.5 shrink-0 opacity-60 ${on ? 'rotate-180' : ''}`} /></button>
      {on && <div className="space-y-2 p-2 pt-0"><ul className="space-y-1">{L.slots.map((s, i) => need(s, i, d))}</ul>
        {d.cupboard?.length > 0 && <p className="opacity-70">From the cupboard: {d.cupboard.join(', ')}.</p>}{d.text && <p className="line-clamp-6 opacity-80">{d.text}</p>}
        <button type="button" className={main} disabled={!L.ready || !!busy} onClick={() => start(d, L.slots)}><CookingPot className="h-4 w-4" /> {d.way === 'raw' ? 'Make it' : 'Cook it'} · {d.serves} serving{d.serves === 1 ? '' : 's'}</button></div>}
    </li>); };
  const bit = (g) => setBits((l) => (l.includes(g) ? l.filter((x) => x !== g) : l.length < MOST ? [...l, g] : l));

  return (
    <section aria-label="Kitchen" className={EDIT_DOCK} style={style} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div className="space-y-2 p-3 pb-2"><div className="flex items-center gap-1"><h2 ref={head} tabIndex={-1} className="flex-1 text-sm font-bold outline-none">Kitchen</h2><button type="button" onClick={onClose} aria-label="Close the kitchen" title="Close" className="rounded p-1.5 hover:bg-white/10"><X className="h-4 w-4" /></button></div>
        <div role="group" aria-label="Kitchen" className="flex gap-0.5 rounded-lg bg-white/5 p-1">{[['cook', 'Cook', CookingPot], ['pantry', 'Pantry', Utensils]].map(([k, l, I]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => onTab(k)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 ${tab === k ? 'bg-white/20 font-bold' : 'hover:bg-white/10'}`}><I className="h-3.5 w-3.5" /> {l}</button>)}</div></div>
      <p aria-live="polite" className={say ? 'px-3 pb-2 opacity-90' : 'sr-only'}>{say}</p>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
        {!pantry.kept && <p className="rounded-lg border border-white/15 p-2 opacity-90">For now your pantry is kept on this device only. It is saved online once the app’s latest version is published.</p>}
        {busy && <div role="status" className="space-y-2 rounded-lg border border-amber-300/50 p-3 text-center"><p className="text-3xl motion-safe:animate-bounce" aria-hidden="true">{busy.step ? busy.i : '🔪'}</p><p className="font-bold">{busy.step ? WAYS[busy.way][1] : 'Cutting everything up'}…</p></div>}
        {done && tab === 'cook' && <div className="space-y-2 rounded-lg border border-emerald-300/50 p-3"><p className="flex items-center gap-2 font-bold"><span className="text-2xl" aria-hidden="true">{done.plate.i}</span> {done.plate.n} is ready</p><p className="opacity-80">{done.plate.left} serving{done.plate.left === 1 ? '' : 's'}, in your pantry.</p>
          <div className="flex gap-1.5"><button type="button" className={`${small} flex-1`} onClick={() => { const d = pantry.state.dishes.find((x) => x.n === done.plate.n); if (d) eatDish(d); }} disabled={!state.dishes.some((x) => x.n === done.plate.n)}><Utensils className="h-3.5 w-3.5" /> Eat some</button>{done.dish.id === 'own' && <button type="button" className={`${small} flex-1`} disabled={kept} onClick={keep}>{kept ? 'Written down' : 'Write it down as a recipe'}</button>}</div></div>}
        {tab === 'cook' ? <>
          {!list.length && <p className="rounded-lg border border-white/15 p-2.5 opacity-90">There is nothing to cook with yet. Click a ripe plant in a room, a greenhouse or a garden to gather from it{town ? '' : ', or cook in a building of a town that has its own fields'}.</p>}
          <div className="relative"><Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 opacity-60" /><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="Search dishes and ingredients…" aria-label="Search dishes and ingredients" className={`${field} pl-7`} /></div>
          {rows.map(([h, l]) => <div key={h}><h3 className="mb-1 text-[11px] font-semibold opacity-70">{h}</h3>{l.length ? <ul className="space-y-1">{l.map(row)}</ul> : <p className="opacity-70">{q ? 'Nothing like that.' : mine === null ? 'Looking for your recipes…' : 'None yet. The food recipes of this planet’s Resource Bank and Lore Library show up here.'}</p>}</div>)}
          {list.length > 0 && <div className="space-y-2 rounded-lg border border-white/15 p-2.5"><h3 className="font-bold">Make something up</h3><div className="flex flex-wrap gap-1">{list.filter(([, n]) => n >= 1).map(([g]) => <button key={g} type="button" aria-pressed={bits.includes(g)} onClick={() => bit(g)} className={`rounded-full border px-2 py-0.5 ${bits.includes(g) ? 'border-amber-300 bg-white/15' : 'border-white/20 hover:bg-white/10'}`}>{iconOf(g)} {g}</button>)}</div>
            <select aria-label="How to cook it" value={way} onChange={(e) => setWay(e.target.value)} className={field}>{Object.entries(WAYS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation(); }} placeholder={nameFor(usable, way) || 'Its name'} aria-label="What it is called" className={field} />
            <button type="button" className={main} disabled={!made || !!busy} onClick={() => start(made, lay(made, have).slots)}><CookingPot className="h-4 w-4" /> {made ? `Make ${made.name}` : 'Choose what goes in'}</button></div>}
        </> : <>
          <div><h3 className="mb-1 text-[11px] font-semibold opacity-70">Cooked</h3>{state.dishes.length ? <ul className="space-y-1">{state.dishes.map((d) => <li key={d.id} className="space-y-1.5 rounded-lg border border-white/10 p-2"><p className="flex items-center gap-2"><span className="text-base" aria-hidden="true">{d.i}</span><b className="min-w-0 flex-1 [overflow-wrap:anywhere]">{d.n}</b><span className="opacity-70">{d.left} left</span></p><div className="flex gap-1.5"><button type="button" className={`${small} flex-1`} onClick={() => eatDish(d)}>Eat some</button>{town && <button type="button" className={`${small} flex-1`} onClick={() => giveDish(d)}>Give to {town.name}</button>}</div></li>)}</ul> : <p className="opacity-70">Nothing cooked yet.</p>}</div>
          <div><h3 className="mb-1 text-[11px] font-semibold opacity-70">Gathered</h3>{Object.keys(state.goods).length ? <ul className="space-y-1">{Object.entries(state.goods).sort((a, b) => b[1] - a[1]).map(([g, n]) => <li key={g} className="flex items-center gap-1.5 rounded-lg border border-white/10 p-1.5"><span aria-hidden="true">{iconOf(g)}</span><span className="min-w-0 flex-1">{cap(amount(g, num(n)))}</span>{edible(g) && kindOf(g) !== 'grain' && <button type="button" className={small} onClick={() => eatGood(g)}>Eat</button>}{town && <button type="button" className={small} onClick={() => move(g, 1)}>Give</button>}</li>)}</ul> : <p className="opacity-70">Nothing gathered yet. Click a ripe plant to pick from it.</p>}</div>
          {town && <div><h3 className="mb-1 text-[11px] font-semibold opacity-70">In the stores of {town.name}</h3>{Object.entries(store || {}).some(([g, n]) => isFood(g) && n >= 1) ? <ul className="space-y-1">{Object.entries(store).filter(([g, n]) => isFood(g) && g !== 'meals' && n >= 1).sort((a, b) => b[1] - a[1]).map(([g, n]) => <li key={g} className="flex items-center gap-1.5 rounded-lg border border-white/10 p-1.5"><span aria-hidden="true">{iconOf(g)}</span><span className="min-w-0 flex-1">{cap(amount(g, Math.floor(n)))}</span><button type="button" className={small} onClick={() => move(g, -1)} title="Take some for your pantry">Take <ArrowRight className="h-3 w-3" /></button></li>)}</ul> : <p className="opacity-70">No food there just now.</p>}</div>}
        </>}
      </div>
    </section>
  );
}
