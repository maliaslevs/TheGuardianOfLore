// Finding mentions of lore cards in any text: a card is mentioned by its title
// or by one of its other names (an Aliases / Also known as / Nickname / Titles
// field). Matching ignores case, respects whole words in any alphabet, and
// prefers the longest name, so "Aria Stormwind" wins over "Aria".
import { parseSections, sectionsToText } from '@/lib/longTextFields';

const ALIAS_FIELD = /^(aliases?|also known as|aka|a\.k\.a\.?|nicknames?|other names?|titles?|epithets?)$/i;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const parse = (s) => { try { return s ? JSON.parse(s) : {}; } catch { return {}; } };

// All the names a card goes by.
export function mentionNames(entry) {
  const names = [];
  if (entry?.title?.trim()) names.push(entry.title.trim());
  const fields = parse(entry?.structured_fields);
  for (const [k, v] of Object.entries(fields || {})) {
    if (!ALIAS_FIELD.test(k.trim()) || typeof v !== 'string') continue;
    for (const n of v.split(/[,;\n]/)) {
      const t = n.trim();
      if (t.length >= 3) names.push(t);
    }
  }
  return [...new Set(names)];
}

export const familyOf = (e) => e.source_record_id || e.id;

// An index for linking text: which card each name points to (preferring the
// card on `preferWorldId` when two share a name) and one regex for them all.
export function buildMentionIndex(entries, { selfId = null, exclusions = [], preferWorldId = null } = {}) {
  if (!entries?.length) return null;
  const self = selfId ? entries.find((e) => e.id === selfId) : null;
  const selfFamily = self ? familyOf(self) : selfId;
  const byName = new Map();
  for (const e of entries) {
    if (!e?.id || e.id === selfId || familyOf(e) === selfFamily || exclusions.includes(e.id)) continue;
    for (const n of mentionNames(e)) {
      if (n.length < 2) continue;
      const key = n.toLowerCase();
      const prev = byName.get(key);
      if (!prev || (preferWorldId && e.world_id === preferWorldId && prev.world_id !== preferWorldId)) byName.set(key, e);
    }
  }
  if (!byName.size) return null;
  const names = [...byName.keys()].sort((a, b) => b.length - a.length).map(esc);
  const regex = new RegExp(`(?<![\\p{L}\\p{N}_])(${names.join('|')})(?![\\p{L}\\p{N}_])`, 'giu');
  return { regex, byName };
}

// Splits text into plain parts and mentions: [{ text }, { text, entry }, …].
export function splitMentions(text, index) {
  const s = String(text ?? '');
  if (!index || !s) return [{ text: s }];
  const out = [];
  let last = 0;
  index.regex.lastIndex = 0;
  for (let m = index.regex.exec(s); m; m = index.regex.exec(s)) {
    const entry = index.byName.get(m[0].toLowerCase());
    if (!entry) continue;
    if (m.index > last) out.push({ text: s.slice(last, m.index) });
    out.push({ text: m[0], entry });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out;
}

// The card a whole value names exactly (for field bubbles like "Allegiance: House Vane").
export const exactMention = (value, index) => (index ? index.byName.get(String(value).trim().toLowerCase()) || null : null);

const stripHtml = (html) => {
  if (!html) return '';
  const d = document.createElement('div');
  d.innerHTML = html;
  return d.textContent || '';
};

// Plain text of a card that may mention others: its main text and its fields.
// Cached per card record (records are replaced, not changed, when edited).
const textCache = new WeakMap();
export function cardText(entry) {
  if (entry && textCache.has(entry)) return textCache.get(entry);
  const fields = parse(entry?.structured_fields);
  // (stored dates like "100-1-1@Second Age" are left out)
  const vals = Object.values(fields || {}).filter((v) => typeof v === 'string' && !/^-?\d+-\d+-\d+(@|#|$)/.test(v.trim()))
    .map((v) => { const sections = parseSections(v); return sections ? sectionsToText(sections) : v; }); // long text as words, not its JSON
  const text = [stripHtml(entry?.body), ...vals].join('\n');
  if (entry) textCache.set(entry, text);
  return text;
}

// Cards and timeline events that mention `target` (by any of its names).
// Cards that switched auto-linking off, or excluded this card, are left out.
// Returns { cards: [{ entry, snippet }], events: [{ event, snippet }] }.
export function findMentionsOf(target, entries, events = [], preferWorldId = null) {
  const names = mentionNames(target);
  if (!names.length) return { cards: [], events: [] };
  const rx = new RegExp(`(?<![\\p{L}\\p{N}_])(${names.sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\p{L}\\p{N}_])`, 'iu');
  const fam = familyOf(target);
  const snip = (text, m) => {
    const a = Math.max(0, m.index - 50), b = Math.min(text.length, m.index + m[0].length + 60);
    return `${a > 0 ? '…' : ''}${text.slice(a, b).replace(/\s+/g, ' ').trim()}${b < text.length ? '…' : ''}`;
  };
  const byFamily = new Map();
  for (const c of entries) {
    if (familyOf(c) === fam || c.auto_link === false) continue;
    let excl = [];
    try { excl = JSON.parse(c.link_exclusions || '[]') || []; } catch { excl = []; }
    if (excl.includes(target.id)) continue;
    const text = cardText(c);
    const m = rx.exec(text);
    if (!m) continue;
    const k = familyOf(c);
    const prev = byFamily.get(k);
    if (!prev || (preferWorldId && c.world_id === preferWorldId && prev.entry.world_id !== preferWorldId)) byFamily.set(k, { entry: c, snippet: snip(text, m) });
  }
  const evs = [];
  for (const ev of events) {
    if (ev.source_lore_entry_id && (ev.source_lore_entry_id === target.id || ev.source_lore_entry_id === fam)) continue; // its own event
    const text = `${ev.title || ''}\n${stripHtml(ev.description)}`;
    const m = rx.exec(text);
    if (m) evs.push({ event: ev, snippet: snip(text, m) });
  }
  return {
    cards: [...byFamily.values()].sort((a, b) => a.entry.title.localeCompare(b.entry.title)),
    events: evs,
  };
}
