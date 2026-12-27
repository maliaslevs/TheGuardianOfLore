import { parseLoreDate } from '@/lib/loreDates';

// The eras a lore card's own dates place it in: its Founding Date (or another
// start date) for when it begins, and a destruction / abandonment / end date
// for when it's gone. Used for map pins that have no era range of their own.
const START = /^(founding|founded|established|built|birth|start|creation|formed)/i;
const END = /(destr|fall|fell|abandon|ruin|collapse|end|death|gone|lost)/i;

export function cardEraRange(entry, eras) {
  let fields = {};
  try { fields = JSON.parse(entry?.structured_fields || '{}'); } catch { fields = {}; }
  const eraOf = (v) => {
    const name = parseLoreDate(v)?.era;
    if (!name) return '';
    return eras.find((e) => e.name === name || e.abbreviation === name)?.id || '';
  };
  let from = '', until = '';
  for (const [k, v] of Object.entries(fields)) {
    if (!v || !/date/i.test(k)) continue;
    if (!from && START.test(k)) from = eraOf(v);
    else if (!until && END.test(k)) until = eraOf(v);
  }
  return { from, until };
}
