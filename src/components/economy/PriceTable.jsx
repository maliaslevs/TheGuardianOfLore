import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coins, Pencil, Plus, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import GoodIcon from '@/components/GoodIcon';
import { isCurrency, toBase, fromBase, suggestedPrice, regionCurrency, primaryCurrencyOf, formatAmount, formatPrice, currencyLabel } from '@/lib/tradePrices';
import { confirmDelete } from '@/lib/dialogs';

// The documented prices of trade goods, kingdom by kingdom, each in its own
// currency. On a resource (good): one row per kingdom, compared in any
// currency. On a kingdom, region or faction card (region): one row per good.

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };
const field = 'w-full rounded-lg border px-2.5 py-1.5 text-sm';
const fieldStyle = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' };

function PriceForm({ row, good, region, goods, regions, currencies, partOf, onSave, onCancel }) {
  const [goodId, setGoodId] = useState(row?.good_id || good?.id || '');
  const [regionId, setRegionId] = useState(row?.region_id || region?.id || '');
  const ownCurrency = (rid) => regionCurrency(rid, currencies, partOf(rid), region ? [region, ...regions] : regions)?.id || '';
  const [currencyId, setCurrencyId] = useState(row ? row.currency_id || '' : ownCurrency(region?.id || ''));
  const [touched, setTouched] = useState(!!row);
  const [amount, setAmount] = useState(row?.amount ?? '');
  const [unit, setUnit] = useState(row?.unit || '');
  const [note, setNote] = useState(row?.note || '');
  const g = good || goods.find((x) => x.id === goodId);
  const cur = currencies.find((c) => c.id === currencyId) || null;
  const pickRegion = (rid) => { setRegionId(rid); if (!touched) setCurrencyId(ownCurrency(rid)); };
  const ok = goodId && regionId && amount !== '' && Number(amount) >= 0;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) onSave({ good_id: goodId, region_id: regionId, currency_id: currencyId, amount: Number(amount), unit: unit.trim(), note: note.trim() }); }}
      className="space-y-2 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--primary))' }}>
      <div className="grid gap-2 sm:grid-cols-2">
        {!region && (
          <label className="text-xs" style={muted}>Kingdom or place
            <select value={regionId} onChange={(e) => pickRegion(e.target.value)} className={`${field} mt-0.5`} style={fieldStyle}>
              <option value="">— Choose —</option>
              {regions.map((r) => <option key={r.id} value={r.id}>{r.category === 'faction' ? '⚑ ' : '📍 '}{r.title}</option>)}
            </select>
          </label>
        )}
        {!good && (
          <label className="text-xs" style={muted}>Trade good
            <select value={goodId} onChange={(e) => setGoodId(e.target.value)} className={`${field} mt-0.5`} style={fieldStyle}>
              <option value="">— Choose —</option>
              {goods.filter((x) => !isCurrency(x)).map((x) => <option key={x.id} value={x.id}>{x.icon ? `${x.icon} ` : ''}{x.name}</option>)}
            </select>
          </label>
        )}
        <label className="text-xs" style={muted}>Currency
          <select value={currencyId} onChange={(e) => { setTouched(true); setCurrencyId(e.target.value); }} className={`${field} mt-0.5`} style={fieldStyle}>
            <option value="">Base value (no currency)</option>
            {currencies.map((c) => <option key={c.id} value={c.id}>{currencyLabel(c)}{c.settlement_id && regions.find((r) => r.id === c.settlement_id) ? ` (${regions.find((r) => r.id === c.settlement_id).title})` : ''}</option>)}
          </select>
        </label>
        <div className="flex gap-2">
          <label className="flex-1 text-xs" style={muted}>Price
            <input type="number" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus
              placeholder={g ? formatAmount(suggestedPrice(g, cur)) : ''} className={`${field} mt-0.5`} style={fieldStyle} />
          </label>
          <label className="w-28 text-xs" style={muted}>per
            <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={g?.unit || 'unit'} className={`${field} mt-0.5`} style={fieldStyle} />
          </label>
        </div>
      </div>
      {g && <p className="text-[11px]" style={muted}>Its base value ({formatAmount(g.base_value ?? 1)} per {g.unit || 'unit'}) would be about {formatPrice(suggestedPrice(g, cur), cur)}.</p>}
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional): when, which market, why it differs…" className={field} style={fieldStyle} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" disabled={!ok}>{row ? 'Save' : 'Add price'}</Button>
      </div>
    </form>
  );
}

export default function PriceTable({ worldId, universeId, good = null, region = null, partOfIds = [] }) {
  const [prices, setPrices] = useState([]);
  const [goods, setGoods] = useState([]);
  const [regions, setRegions] = useState([]);
  const [editing, setEditing] = useState(null); // 'new' or a price id
  const [compareId, setCompareId] = useState(null);

  const load = useCallback(async () => {
    if (!worldId) return;
    const [p, g, loc, fac] = await Promise.all([
      base44.entities.TradePrice.filter({ world_id: worldId }).catch(() => []),
      (universeId ? base44.entities.TradeGood.filter({ universe_id: universeId }, 'name') : base44.entities.TradeGood.filter({ world_id: worldId }, 'name')).catch(() => []),
      base44.entities.LoreEntry.filter({ world_id: worldId, category: 'location' }, 'title').catch(() => []),
      base44.entities.LoreEntry.filter({ world_id: worldId, category: 'faction' }, 'title').catch(() => []),
    ]);
    setPrices(p.filter((x) => (good ? x.good_id === good.id : x.region_id === region?.id)));
    // this planet's goods and the universe-wide ones
    setGoods(g.filter((x) => x.name && (!x.world_id || x.world_id === worldId)));
    setRegions([...loc, ...fac]);
  }, [worldId, universeId, good, region]);
  useEffect(() => { load(); }, [load]);

  const currencies = useMemo(() => goods.filter(isCurrency), [goods]);
  const byId = (list, id) => list.find((x) => x.id === id) || null;
  // the places a region is part of aren't known here except for this card's own
  const partOf = (rid) => (region && rid === region.id ? partOfIds : []);
  const goodOf = (p) => good || byId(goods, p.good_id);
  const rows = prices
    .map((p) => ({ p, g: goodOf(p), r: region || byId(regions, p.region_id), c: byId(currencies, p.currency_id) }))
    .filter((x) => x.g && x.r)
    .sort((a, b) => (good ? a.r.title.localeCompare(b.r.title) : a.g.name.localeCompare(b.g.name)));

  // on a resource, prices compare in one currency (by default the most used)
  const used = rows.map((x) => x.p.currency_id).filter(Boolean);
  const common = used.sort((a, b) => used.filter((v) => v === b).length - used.filter((v) => v === a).length)[0] || '';
  const compare = byId(currencies, compareId ?? common);
  const bases = rows.map((x) => toBase(x.p.amount, x.c));
  const cheapest = good && rows.length > 1 ? Math.min(...bases) : null;
  const dearest = good && rows.length > 1 ? Math.max(...bases) : null;

  const save = async (data) => {
    try {
      if (editing === 'new') await base44.entities.TradePrice.create({ ...data, world_id: worldId, universe_id: universeId || '' });
      else await base44.entities.TradePrice.update(editing, data);
      setEditing(null);
      load();
    } catch (err) { console.error(err); }
  };
  const remove = async (id) => {
    const row = rows.find((x) => x.p.id === id);
    if (!(await confirmDelete(`the price of ${row?.g?.name || 'this resource'} in ${row?.r?.title || 'this place'}`))) return;
    try { await base44.entities.TradePrice.delete(id); load(); } catch (err) { console.error(err); }
  };
  const formProps = { good, region, goods, regions, currencies, partOf, onSave: save, onCancel: () => setEditing(null) };
  const own = region ? regionCurrency(region.id, currencies, partOfIds, [region, ...regions]) : null;
  const ownIsPrimary = !!own && primaryCurrencyOf(region, currencies)?.id === own.id;

  return (
    <div className="mb-6 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Coins className="h-4 w-4" style={{ color: '#eab308' }} />
        <h3 className="text-sm font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{good ? 'Prices by kingdom' : 'Local prices'}</h3>
        {region && <span className="text-xs" style={muted}>{own ? `Currency here: ${currencyLabel(own)}${ownIsPrimary ? '' : ' (from the Resource Bank)'}` : 'No currency of its own yet: set this card’s Primary Currency, or assign one to it in the Resource Bank.'}</span>}
        {good && rows.length > 0 && currencies.length > 0 && (
          <label className="ml-auto flex items-center gap-1.5 text-xs" style={muted}>Compare in
            <select value={compare?.id || ''} onChange={(e) => setCompareId(e.target.value)} className="rounded-md border bg-transparent px-1.5 py-0.5 text-xs" style={{ ...fieldStyle, background: 'transparent' }}>
              <option value="">Base value</option>
              {currencies.map((c) => <option key={c.id} value={c.id}>{currencyLabel(c)}</option>)}
            </select>
          </label>
        )}
        {editing !== 'new' && (
          <Button type="button" variant="outline" size="sm" className={`gap-1 ${good && rows.length > 0 && currencies.length > 0 ? '' : 'ml-auto'}`} onClick={() => setEditing('new')}>
            <Plus className="h-3.5 w-3.5" /> Add a price
          </Button>
        )}
      </div>

      {rows.length === 0 && editing !== 'new' && (
        <p className="text-xs" style={muted}>
          {good ? 'No prices documented yet. Add what it costs in each kingdom, in that kingdom’s own currency.' : 'No prices documented here yet. Add what goods cost in this place, in its own currency.'}
        </p>
      )}

      <div className="space-y-1.5">
        {rows.map(({ p, g, r, c }, i) => (editing === p.id ? <PriceForm key={p.id} row={p} {...formProps} /> : (
          <div key={p.id} className="group flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg border px-3 py-2" style={{ borderColor: 'hsl(var(--border))' }}>
            {good ? (
              <Link to={`/world/${worldId}/lore/${r.id}`} className="min-w-[8rem] text-sm font-medium hover:underline" style={fg}>{r.category === 'faction' ? '⚑' : '📍'} {r.title}</Link>
            ) : (
              <Link to={`/world/${g.world_id || worldId}/resource/${g.id}`} className="flex min-w-[8rem] items-center gap-1.5 text-sm font-medium hover:underline" style={fg}>
                <GoodIcon good={g} className="h-5 w-5 rounded-full text-sm" /> {g.name}
              </Link>
            )}
            <span className="text-sm tabular-nums" style={fg}>{formatPrice(p.amount, c)} <span style={muted}>/ {p.unit || g.unit || 'unit'}</span></span>
            {good && compare?.id !== (c?.id || undefined) && (compare || c) && (
              <span className="text-xs tabular-nums" style={muted}>≈ {formatPrice(fromBase(bases[i], compare), compare)}</span>
            )}
            {(() => {
              const base = Number(g.base_value ?? 1);
              if (!(base > 0) || p.unit) return null;
              const pct = Math.round((toBase(p.amount, c) / base) * 100);
              return <span className="text-[11px]" style={{ color: pct > 110 ? '#f97316' : pct < 90 ? '#22c55e' : 'hsl(var(--muted-foreground))' }} title="Compared with its base value">{pct}% of base value</span>;
            })()}
            {cheapest != null && bases[i] === cheapest && cheapest !== dearest && <span className="rounded-full px-1.5 text-[10px]" style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e' }}>cheapest</span>}
            {dearest != null && bases[i] === dearest && cheapest !== dearest && <span className="rounded-full px-1.5 text-[10px]" style={{ background: 'rgba(249,115,22,0.15)', color: '#f97316' }}>dearest</span>}
            <span className="ml-auto flex items-center gap-0.5 opacity-60 group-hover:opacity-100">
              <button type="button" onClick={() => setEditing(p.id)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Edit this price"><Pencil className="h-3.5 w-3.5" style={muted} /></button>
              <button type="button" onClick={() => remove(p.id)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Remove this price"><Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} /></button>
            </span>
            {p.note && <p className="w-full text-xs" style={muted}>{p.note}</p>}
          </div>
        )))}
        {editing === 'new' && <PriceForm {...formProps} />}
      </div>
      {currencies.length === 0 && (
        <p className="mt-2 text-[11px]" style={muted}>Tip: add currencies in the Resource Bank (Currency category). A currency’s base value sets its exchange rate. A kingdom’s Primary Currency (on its card) is the currency its prices start in.</p>
      )}
    </div>
  );
}
