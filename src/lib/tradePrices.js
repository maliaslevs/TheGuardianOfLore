// Prices of trade goods in each kingdom (TradePrice records): a good's price
// in a region (a location or faction card), in a currency (a resource of the
// Currency category). A currency's base value is what one of it is worth in
// base value, so prices in different currencies can be compared. A place's
// own currency is the one its card's Primary Currency field names, else a
// currency assigned to it (the currency's settlement) in the Resource Bank.

export const isCurrency = (g) => g?.category === 'currency';

// what one of this currency is worth in base value (no currency: base value itself)
const rate = (currency) => (currency && Number(currency.base_value) > 0 ? Number(currency.base_value) : 1);

export const toBase = (amount, currency) => Number(amount) * rate(currency);
export const fromBase = (base, currency) => Number(base) / rate(currency);
// the price the good's base value suggests, in this currency
export const suggestedPrice = (good, currency) => fromBase(Number(good?.base_value ?? 1), currency);

export const PRIMARY_CURRENCY = 'Primary Currency';

// The currency a place's card names as its Primary Currency (one of these), or null.
export function primaryCurrencyOf(entry, currencies) {
  let f = entry?.structured_fields;
  try { f = typeof f === 'string' ? JSON.parse(f || '{}') : f || {}; } catch { f = {}; }
  const name = String(f?.[PRIMARY_CURRENCY] || '').trim().toLowerCase();
  if (!name) return null;
  const named = currencies.filter((c) => (c.name || '').trim().toLowerCase() === name);
  return named.find((c) => c.world_id) || named[0] || null; // a planet's own copy first
}

// A region's own currency: its Primary Currency, else one assigned to it;
// failing those, the same for each place it is part of (nearest first).
// `regions`: the place cards, to read their Primary Currency from.
export function regionCurrency(regionId, currencies, partOfIds = [], regions = []) {
  for (const id of [regionId, ...partOfIds]) {
    const c = primaryCurrencyOf(regions.find((r) => r.id === id), currencies) || currencies.find((x) => x.settlement_id === id);
    if (c) return c;
  }
  return null;
}

// 12, 1.5, 0.25, 0.0042, 1,250
export function formatAmount(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0';
  const abs = Math.abs(v);
  const digits = abs >= 100 ? 0 : abs >= 1 ? 2 : Math.min(6, 2 - Math.floor(Math.log10(abs)));
  return v.toLocaleString(undefined, { maximumFractionDigits: digits });
}

export const currencyLabel = (c) => (c ? `${c.icon ? `${c.icon} ` : ''}${c.name}` : 'base value');
export const formatPrice = (amount, currency) => `${formatAmount(amount)} ${currency ? currencyLabel(currency) : 'base value'}`;
