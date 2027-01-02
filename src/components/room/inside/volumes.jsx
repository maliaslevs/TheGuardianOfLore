import React from 'react';
import { Pencil } from 'lucide-react';
import { MentionLink } from '@/components/mentions/MentionText';
import { parseIngredients, typeInfo } from '@/components/lore/RecipeIngredients';
import { careersInOrder, findCareer } from '@/hooks/useUniverseCareers';
import { tradeGoodsInOrder } from '@/hooks/useUniverseTradeGoods';
import { injectAutoLinks } from '@/lib/autoLink';
import { cardPicture, isDefaultPicture, pictureStyle } from '@/lib/cardPicture';
import { kindLabel, parseList } from '@/lib/careers';
import { gallery } from '@/lib/imageLibrary';
import { parseSections } from '@/lib/longTextFields';
import { CATEGORY_PLURALS } from '@/lib/loreCategoryList';
import { formatLoreDate, isDateField } from '@/lib/loreDates';
import { splitValues } from '@/lib/loreFieldOptions';
import { cardText, exactMention, splitMentions } from '@/lib/mentions';
import { cardFields } from '@/lib/planetTemplates';
import { getTypeInfo } from '@/lib/relationshipTypes';
import { isUserCategory } from '@/lib/resourceCategories';
import { byName, letterOf } from '@/lib/room/inside/pages';
import { listOf, loadGoods, loadLanguages, loadLore, loadPictures, loadTaxa, loadWords, loadWork, objectOf } from '@/lib/room/inside/library';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { formatAmount } from '@/lib/tradePrices';

// The books of a room: what is in each, and what its pages say.
//   a volume: { id, title, note, count, colour?, open(): book or a promise of one } · a book: see Book.jsx
const up = (s) => (s ? s[0].toUpperCase() + s.slice(1) : ''), many = (n, one, more = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : more}`;
const CLOSER = { role: 'button', tabIndex: 0 }; // (a picture that can be looked at closely)
const Edit = ({ to, name }) => <a href={to} className="ib-pencil" aria-label={`Edit ${name}`} title={`Edit ${name}`}><Pencil aria-hidden="true" />Edit</a>;

// ── lore cards ──
const Words = ({ text, lib, self }) => splitMentions(text, lib.index).map((p, i) => (p.entry && p.entry.id !== self ? <MentionLink key={i} entry={p.entry}>{p.text}</MentionLink> : <React.Fragment key={i}>{p.text}</React.Fragment>));
const joined = (list) => list.map((x, i) => <React.Fragment key={i}>{i > 0 && ', '}{x}</React.Fragment>);
function Value({ k, v, card, lib }) {
  if (isDateField(k, v)) return formatLoreDate(v, lib.calendarOf(card.world_id), undefined, lib.resolveOf(card.world_id));
  const cfg = lib.config(card, k); if (!cfg) return <Words text={String(v)} lib={lib} self={card.id} />;
  const from = cfg.from || [], same = (a, s) => (a || '').trim().toLowerCase() === s.toLowerCase();
  return joined((cfg.multi ? splitValues(v) : [String(v)]).map((s) => {
    const w = from.includes('planet') && lib.base.worlds.find((x) => same(x.name, s)); if (w) return <a href={`/world/${w.id}`}>{s}</a>;
    const l = from.includes('language') && lib.languages.find((x) => same(x.name, s)); if (l) return <a href={`/language/${l.id}`}>{s}</a>;
    const g = (from.includes('trade') || from.includes('currency')) && tradeGoodsInOrder(lib.goods, card.world_id).find((x) => same(x.name, s)); if (g) return <a href={`/world/${g.world_id || card.world_id}/resource/${g.id}`}>{s}</a>;
    const c = from.includes('career') && findCareer(lib.careers, s, card.world_id); if (c) return <a href={`/world/${c.world_id}/economy?tab=careers&career=${c.id}`}>{s}</a>;
    const named = exactMention(s, lib.index); return named && named.id !== card.id ? <MentionLink entry={named}>{s}</MentionLink> : <Words text={s} lib={lib} self={card.id} />;
  }));
}
const TALL = new Set(['character', 'deity', 'species', 'artifact', 'recipe', 'spell']), shut = (c) => c.auto_link === false;
export function CardPages({ card, lib }) {
  const stored = objectOf(card.structured_fields), fields = Object.entries(cardFields(lib.templatesOf(card.world_id), card.category, card.custom_category, stored, { subtype: card.species_subtype || 'animal', sentient: !!card.is_sentient })).filter(([, v]) => String(v ?? '').trim());
  const short = fields.filter(([k, v]) => !parseSections(v) && !(card.category === 'character' && k === 'Aliases')), long = fields.filter(([, v]) => parseSections(v)), pic = isDefaultPicture(card) ? '' : cardPicture(card), pics = gallery(card), rest = pics.filter((p) => p.url !== pic).slice(0, 6), tall = TALL.has(card.category);
  const html = card.body ? sanitizeHtml(shut(card) ? card.body : injectAutoLinks(card.body, lib.entries, { exclusions: listOf(card.link_exclusions), selfId: card.id, index: lib.indexFor(card.world_id) }).html) : '', plain = html && !/<(p|div|ul|ol|h\d|blockquote|table)/i.test(html);
  const said = new Set(), links = listOf(card.relationships).map((r) => ({ r, to: lib.byId.get(r.entry_id) })).filter((x) => x.to && !said.has(x.to.id) && said.add(x.to.id)), from = (lib.back.get(card.id) || []).filter((x) => !said.has(x.id) && said.add(x.id)), things = parseIngredients(card.ingredients).filter((x) => x.name), taxa = ['Kingdom', 'Phylum', 'Class', 'Order', 'Family', 'Genus'].filter((k) => stored[k]);
  return (
    <article>
      <Edit to={`/world/${card.world_id}/lore/${card.id}?edit=1`} name={card.title} />
      <p className="ib-over">{card.custom_category || (card.category || '').replace(/_/g, ' ')}{card.species_subtype ? ` · ${card.species_subtype === 'plant' ? 'flora' : 'fauna'}` : ''}{lib.base.scope === 'universe' && card.world_id ? ` · ${lib.base.nameOf(card.world_id)}` : ''}</p>
      <h2>{card.title}</h2>
      {stored.Aliases && <p className="ib-aka">Also known as {stored.Aliases}</p>}
      {pic && <figure className={`ib-pic ${tall ? 'ib-pic-tall' : 'ib-pic-wide'}`}><img src={pic} alt={card.title} {...CLOSER} style={pictureStyle(card)} /></figure>}
      {short.length > 0 && <dl className="ib-facts">{short.map(([k, v]) => <div key={k}><dt>{k}</dt><dd><Value k={k} v={v} card={card} lib={lib} /></dd></div>)}{taxa.length > 0 && <div><dt>Classification</dt><dd>{taxa.map((k) => stored[k]).join(' › ')}</dd></div>}</dl>}
      {things.length > 0 && <><h3>{card.category === 'spell' ? 'Components' : 'Ingredients'}</h3><ul className="ib-facts">{things.map((x, i) => <li key={i}>{x.quantity ? <b>{x.quantity} </b> : null}{x.good_id ? <a href={`/world/${card.world_id}/resource/${x.good_id}`}>{x.name}</a> : x.name}{x.note ? <i>, {x.note}</i> : null}</li>)}</ul></>}
      {html && <div className={`ib-prose ${plain && html.length > 180 ? 'ib-first' : ''}`} style={plain ? { whiteSpace: 'pre-line' } : undefined} dangerouslySetInnerHTML={{ __html: html }} />}
      {long.map(([k, v]) => <section key={k}><h3>{k}</h3>{parseSections(v).filter((s) => s.title || s.text).map((s, i) => <React.Fragment key={i}>{s.title && <h4>{s.title}</h4>}{s.text && <p style={{ whiteSpace: 'pre-line' }}><Words text={s.text} lib={lib} self={card.id} /></p>}</React.Fragment>)}</section>)}
      {rest.length > 0 && <div className="ib-more">{rest.map((p, i) => <figure key={i} className="ib-pic"><img src={p.url} alt={p.caption || card.title} title={p.caption || undefined} {...CLOSER} /></figure>)}</div>}
      {(links.length > 0 || from.length > 0) && <section className="ib-see"><h3>See also</h3>{links.length > 0 && <dl className="ib-facts">{links.map(({ r, to }) => <div key={to.id}><dt>{getTypeInfo(r.type, card.category).label}</dt><dd><MentionLink entry={to}>{to.title}</MentionLink>{r.note ? <i>, {r.note}</i> : null}</dd></div>)}</dl>}{from.length > 0 && <p>Also in the pages of {joined(from.slice(0, 24).map((x) => <MentionLink entry={x}>{x.title}</MentionLink>))}.</p>}</section>}
      {card.citation && <p><i>{card.citation}</i></p>}
      {!short.length && !html && !long.length && !pic && <p><i>Nothing has been written on this page yet.</i></p>}
    </article>
  );
}
const cardItem = (card, lib, level = 1) => ({ key: `card:${card.id}`, title: card.title || 'Untitled', level, version: `${card.updated_date || ''}${lib.stamp}`, over: lib.base.scope === 'universe' ? lib.base.nameOf(card.world_id) : '', say: () => cardText(card), body: () => <CardPages card={card} lib={lib} /> });
const chapter = (key, title, body, more = {}) => ({ key, title, level: 0, body, ...more });
const Opener = ({ title, note, children }) => <><h2>{title}</h2>{note && <p><i>{note}</i></p>}{children}</>;

const kindOf = (c) => (c.category === 'custom' ? `custom:${(c.custom_category || 'Other').trim()}` : c.category || 'custom:Other'), kindName = (k) => up(k.startsWith('custom:') ? k.slice(7) : CATEGORY_PLURALS[k] || k.replace(/_/g, ' '));
const ORDER = ['character', 'location', 'faction', 'artifact', 'event', 'religion', 'deity', 'species', 'magic_system', 'recipe', 'spell', 'illness', 'curse'];
async function loreShelf(base) {
  const lib = await loadLore(base); lib.stamp = `·${lib.entries.length}`;
  const own = lib.entries.filter((c) => c.title && (!base.world || c.world_id === base.world.id)), volume = (id, title, list, over) => ({ id, title, count: list.length, note: many(list.length, 'card'), open: () => ({ id, title, over, subtitle: base.name, note: many(list.length, 'card'), items: [...list].sort((a, b) => byName(a.title, b.title)).map((c) => cardItem(c, lib)) }) });
  const kinds = [...new Set(own.map(kindOf))].sort((a, b) => ((ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99)) || kindName(a).localeCompare(kindName(b))), vols = kinds.map((k) => volume(`lore:${base.id}:${k}`, kindName(k), own.filter((c) => kindOf(c) === k), 'Lore Library'));
  if (vols.length > 1) vols.push({ id: `lore:${base.id}:all`, title: 'The complete library', count: own.length, whole: true, note: `${many(own.length, 'card')} in ${many(vols.length, 'chapter')}`, open: () => ({ id: `lore:${base.id}:all`, title: 'The complete library', over: base.name, note: many(own.length, 'card'), items: kinds.flatMap((k) => { const list = own.filter((c) => kindOf(c) === k).sort((a, b) => byName(a.title, b.title)); return [chapter(`kind:${k}`, kindName(k), () => <Opener title={kindName(k)} note={many(list.length, 'card')}><p className="ib-links">{joined(list.map((c) => <MentionLink entry={c}>{c.title}</MentionLink>))}</p></Opener>, { version: lib.stamp }), ...list.map((c) => cardItem(c, lib))]; }) }) });
  // a card anywhere in the universe: its own planet's book of that kind
  const seek = (id) => { const c = lib.byId.get(id); if (!c) return null; const k = kindOf(c), mine = !base.world || c.world_id === base.world.id, vol = mine ? vols.find((v) => v.id === `lore:${base.id}:${k}`) : volume(`lore:${c.world_id}:${k}`, kindName(k), lib.entries.filter((x) => x.title && x.world_id === c.world_id && kindOf(x) === k), base.nameOf(c.world_id) || 'Another planet'); return vol && { volume: vol, key: `card:${id}` }; };
  return { title: 'Lore Library', volumes: vols, seek, empty: 'No lore cards have been written yet. The first one you make starts the first book.', all: own.map((c) => ({ title: c.title, words: () => cardText(c), id: c.id, over: kindName(kindOf(c)) })) };
}

// ── languages ──
async function languageShelf(base) {
  const list = await loadLanguages(base), open = async (l) => {
    const { words, affixes } = await loadWords(l), v = `${l.updated_date || ''}:${words.length}`, P = (s, or) => { try { return JSON.parse(s) ?? or; } catch { return or; } }, ph = P(l.phonology, null), or = P(l.orthography, null), gr = P(l.grammar, []), pb = P(l.phrasebook, []), ss = P(l.sentence_structure, null), items = [], line = (k, x) => (x?.length ? <div key={k}><dt>{k}</dt><dd>{x.join('  ')}</dd></div> : null);
    if (l.description) items.push(chapter('about', `About ${l.name}`, () => <Opener title={`About ${l.name}`}><p style={{ whiteSpace: 'pre-line' }}>{l.description}</p></Opener>, { version: v }));
    if (ph && [ph.consonants, ph.vowels, ph.syllableStructures].some((x) => x?.length)) items.push(chapter('sounds', 'Its sounds', () => <Opener title="Its sounds"><dl className="ib-facts">{line('Consonants', ph.consonants)}{line('Vowels', ph.vowels)}{line('Syllables', ph.syllableStructures)}</dl></Opener>, { version: v }));
    if (or?.rules?.some((r) => r.pattern)) items.push(chapter('spelling', 'Spelling', () => <Opener title="Spelling"><table className="ib-table"><thead><tr><th>Written</th><th>Said</th></tr></thead><tbody>{or.rules.filter((r) => r.pattern).map((r, i) => <tr key={i}><td>{r.pattern}</td><td>{r.replacement}</td></tr>)}</tbody></table></Opener>, { version: v }));
    const order = Array.isArray(ss?.pattern) ? ss.pattern : []; if ((Array.isArray(gr) && gr.length) || order.length) items.push(chapter('grammar', 'Grammar', () => <Opener title="Grammar">{order.length > 0 && <p><b>The order of a sentence:</b> {order.map((x) => ({ S: 'subject', V: 'verb', O: 'object' }[x] || x?.label || x?.name || String(x?.type || x))).join(', then ')}.</p>}{(Array.isArray(gr) ? gr : []).map((s, i) => <section key={i}><h3>{s.title}</h3><p style={{ whiteSpace: 'pre-line' }}>{s.body}</p></section>)}</Opener>, { version: v }));
    if (affixes.length) items.push(chapter('affixes', 'Beginnings and endings', () => <Opener title="Beginnings and endings">{affixes.map((a) => <p key={a.id} className="ib-word"><b>{a.form || a.name}</b> <i>{a.type}{a.grammatical_function ? `, ${a.grammatical_function}` : ''}. </i>{a.meaning}{a.example_usage ? <small> As in {a.example_usage}.</small> : null}</p>)}</Opener>, { version: v }));
    if (Array.isArray(pb) && pb.some((p) => p.phrase)) items.push(chapter('phrases', 'Phrasebook', () => <Opener title="Phrasebook">{pb.filter((p) => p.phrase).map((p, i) => <p key={i} className="ib-word"><b>{p.phrase}</b><br />{p.translation}{p.notes ? <small> ({p.notes})</small> : null}</p>)}</Opener>, { version: v, parts: pb.filter((p) => p.phrase).map((p) => ({ title: p.phrase, text: `${p.translation || ''} ${p.notes || ''}` })) }));
    const by = new Map(); [...words].filter((w) => w.word).sort((a, b) => byName(a.word, b.word)).forEach((w) => { const ch = letterOf(w.word); (by.get(ch) || by.set(ch, []).get(ch)).push(w); });
    // letters with few words share a page
    const runs = []; for (const [ch, ws] of by) { const last = runs[runs.length - 1]; if (last && last.n + ws.length <= 16) { last.of.push([ch, ws]); last.n += ws.length; } else runs.push({ of: [[ch, ws]], n: ws.length }); }
    runs.forEach(({ of, n }) => { const from = of[0][0], to = of[of.length - 1][0]; items.push(chapter(`letter:${from}`, from === to ? from : `${from} to ${to}`, () => <>{of.map(([ch, ws]) => <section key={ch}><p className="ib-letter" data-mark={`letter:${ch}`}>{ch}</p>{ws.map((w) => <p key={w.id} className="ib-word" data-mark={w.id}><b>{w.word}</b>{w.native_script ? ` ${w.native_script}` : ''}{w.pronunciation ? <small> /{String(w.pronunciation).replace(/^\/|\/$/g, '')}/</small> : null} {w.part_of_speech ? <i>{w.part_of_speech}. </i> : ''}{w.translation || ''}{w.definition && w.definition !== w.translation ? `. ${w.definition}` : ''}{w.etymology ? <small> From {w.etymology}.</small> : null}</p>)}</section>)}</>, { version: v, tabs: of.map(([ch]) => ({ label: ch, mark: `letter:${ch}` })), words: many(n, 'word'), parts: of.flatMap(([, ws]) => ws.map((w) => ({ mark: w.id, title: w.word, text: [w.translation, w.definition, w.romanization].filter(Boolean).join(' · ') }))) })); });
    return { id: `language:${l.id}`, title: l.name, over: 'Dictionary', subtitle: `of the ${l.name} language`, note: many(words.length, 'word'), page: `/language/${l.id}`, items: items.length ? items : [chapter('empty', l.name, () => <Opener title={l.name} note="No words have been written down yet." />)] };
  };
  const volumes = list.map((l) => ({ id: `language:${l.id}`, title: l.name || 'Unnamed language', note: 'Dictionary and grammar', page: `/language/${l.id}`, open: () => open(l) }));
  return { title: 'Languages', volumes, seekLanguage: (id) => volumes.find((v) => v.id === `language:${id}`), empty: 'No languages yet. Each language you make becomes a dictionary.' };
}

// ── the resource bank: an account book ──
const goodKind = (g) => (isUserCategory(g) ? `custom:${g.custom_category}` : g.category || 'other'), RARE = { very_rare: 'very rare' };
async function goodsShelf(base) {
  const goods = await loadGoods(base), id = `goods:${base.id}`, kinds = [...new Set(goods.map(goodKind))].sort((a, b) => (a === 'currency' ? -1 : b === 'currency' ? 1 : typeInfo(a).label.localeCompare(typeInfo(b).label)));
  const book = { id, title: 'Resource Bank', over: 'Accounts', subtitle: base.name, note: many(goods.length, 'entry', 'entries'), ruled: true, items: kinds.map((k) => { const list = goods.filter((g) => goodKind(g) === k).sort((a, b) => byName(a.name, b.name)), t = typeInfo(k).label; return chapter(`goods:${k}`, t, () => (
    <><h2>{typeInfo(k).icon} {t}</h2><table className="ib-table"><thead><tr><th>Item</th><th>Rarity</th><th className="ib-num">Worth</th></tr></thead><tbody>{list.map((g) => <tr key={g.id} data-mark={g.id}><td>{g.icon ? `${g.icon} ` : ''}{g.world_id ? <a href={`/world/${g.world_id}/resource/${g.id}`}>{g.name}</a> : <b>{g.name}</b>}{!base.world && g.world_id ? <i> · {base.nameOf(g.world_id)}</i> : null}<small>{[g.subcategory !== g.name && g.subcategory, g.description].filter(Boolean).join('. ')}</small></td><td>{RARE[g.rarity] || g.rarity || ''}</td><td className="ib-num">{g.base_value != null ? formatAmount(g.base_value) : '–'}{g.unit ? <small>per {g.unit}</small> : null}</td></tr>)}</tbody></table></>
  ), { version: `${list.length}:${list.reduce((m, g) => (g.updated_date > m ? g.updated_date : m), '')}`, parts: list.map((g) => ({ mark: g.id, title: g.name, text: [g.subcategory, g.description].filter(Boolean).join('. ') })) }); }) };
  return { title: 'Resource Bank', volumes: goods.length ? [{ id, title: book.title, note: book.note, open: () => book }] : [], seekGood: (g) => { const x = goods.find((y) => y.id === g); return x && { key: `goods:${goodKind(x)}`, mark: g }; }, empty: 'Nothing has been entered in the accounts yet.' };
}

// ── careers ──
async function workShelf(base) {
  const { careers, groups, names } = await loadWork(base), id = `careers:${base.id}`, sorted = careersInOrder({ careers, groups }, base.world?.id), money = (c) => (c.wage_amount != null && c.wage_amount !== '' ? `${formatAmount(c.wage_amount)} ${names.get(c.wage_currency_id)?.name || 'in base value'}${c.wage_period ? ` ${c.wage_period}` : ''}` : ''), linked = (ids) => { const l = parseList(ids).map((x) => names.get(x)).filter(Boolean); return l.length ? joined(l.map((x) => (x.to ? <a href={x.to}>{x.name}</a> : x.name))) : null; };
  const page = (c) => { const facts = [['Kind', c.kind && kindLabel(c.kind)], ['Pay', money(c)], ['Standing', c.social_status], ['Danger', c.danger], ['Workplace', c.workplace], ['Training', c.training], ['Skills', parseList(c.skills).join(', ')], ['Tools', parseList(c.tools).join(', ')], ['Works with', linked(c.resource_ids)], ['Where', linked(c.location_ids)], ['Factions', linked(c.faction_ids)], ['Who', linked(c.people_ids)], ['Species', linked(c.species_ids)], ...parseList(c.custom_fields).filter((f) => f?.label && f?.value).map((f) => [f.label, f.value])].filter(([, v]) => v), duties = parseList(c.duties), ranks = parseList(c.ranks).filter((r) => r?.title);
    return <article><Edit to={`/world/${c.world_id}/economy?tab=careers&career=${c.id}`} name={c.name} /><h2>{c.icon ? `${c.icon} ` : ''}{c.name}</h2>{c.image_url && <figure className="ib-pic ib-pic-tall"><img src={c.image_url} alt={c.name} {...CLOSER} /></figure>}{c.description && <p className={c.description.length > 180 ? 'ib-first' : ''} style={{ whiteSpace: 'pre-line' }}>{c.description}</p>}<dl className="ib-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{duties.length > 0 && <><h3>Duties</h3><div className="ib-prose"><ul>{duties.map((d, i) => <li key={i}>{d}</li>)}</ul></div></>}{ranks.length > 0 && <><h3>Ranks</h3><div className="ib-prose"><ol>{ranks.map((r, i) => <li key={i}><b>{r.title}</b>{r.description ? `: ${r.description}` : ''}</li>)}</ol></div></>}{c.notes && <p style={{ whiteSpace: 'pre-line' }}><i>{c.notes}</i></p>}</article>; };
  const known = groups.filter((g, i) => sorted.some((c) => c.group_id === g.id) && groups.findIndex((x) => x.id === g.id) === i), rest = sorted.filter((c) => !known.some((g) => g.id === c.group_id)), parts = [...known.map((g) => [g.id, `${g.icon ? `${g.icon} ` : ''}${g.name}`, g.description, sorted.filter((c) => c.group_id === g.id)]), ...(rest.length ? [['', known.length ? 'Other work' : 'Careers', '', rest]] : [])];
  const book = { id, title: 'Careers', over: 'The register of work', subtitle: base.name, note: many(sorted.length, 'career'), items: parts.flatMap(([gid, name, about, list]) => [chapter(`group:${gid}`, name, () => <Opener title={name} note={about}><p>{joined(list.map((c) => <a href={`/world/${c.world_id}/economy?tab=careers&career=${c.id}`}>{c.name}</a>))}</p></Opener>, { version: `${list.length}` }), ...list.map((c) => ({ key: `career:${c.id}`, title: c.name, level: 1, version: c.updated_date, say: () => [c.description, ...parseList(c.duties)].join(' '), body: () => page(c) }))]) };
  return { title: 'Careers', volumes: sorted.length ? [{ id, title: book.title, note: book.note, open: () => book }] : [], seekCareer: (c) => (sorted.some((x) => x.id === c) ? { key: `career:${c}` } : null), empty: 'No careers yet. They are made in the Resource Bank.' };
}

// ── taxonomy: a field guide ──
const RANKS = [['kingdom', 'Kingdoms'], ['phylum', 'Phyla'], ['class', 'Classes'], ['order', 'Orders'], ['family', 'Families'], ['genus', 'Genera']];
async function taxaShelf(base) {
  const { taxa, species, lore } = await loadTaxa(base), id = `taxa:${base.id}`, sp = species.map((c) => ({ c, f: objectOf(c.structured_fields) })), within = (rank, name) => sp.filter(({ f }) => String(f[up(rank)] || '').trim().toLowerCase() === name.trim().toLowerCase()).map(({ c }) => c); lore.stamp = '·t';
  const items = RANKS.map(([rank, title]) => { const list = taxa.filter((t) => String(t.rank).toLowerCase() === rank).sort((a, b) => byName(a.name, b.name)); return list.length ? chapter(`rank:${rank}`, title, () => <Opener title={title}>{list.map((t) => { const l = within(rank, t.name); return <div key={t.id} data-mark={t.id} style={{ breakInside: 'avoid' }}><h4>{t.name}</h4><p>{t.description}{l.length > 0 && <i> Here belong {joined(l.slice(0, 30).map((c) => <MentionLink entry={c}>{c.title}</MentionLink>))}.</i>}</p></div>; })}</Opener>, { version: `${list.length}:${species.length}`, parts: list.map((t) => ({ mark: t.id, title: t.name, text: t.description || '' })) }) : null; }).filter(Boolean);
  if (species.length) items.push(chapter('species', 'Species', () => <Opener title="Species" note={`${many(species.length, 'living thing')} described`}><p>{joined([...species].sort((a, b) => byName(a.title, b.title)).map((c) => <MentionLink entry={c}>{c.title}</MentionLink>))}</p></Opener>, { version: `${species.length}` }), ...[...species].sort((a, b) => byName(a.title, b.title)).map((c) => cardItem(c, lore)));
  const book = { id, title: 'Field Guide', over: 'Taxonomy', subtitle: `The living things of ${base.name}`, note: `${many(taxa.length, 'classification')}, ${many(species.length, 'species', 'species')}`, items };
  return { title: 'Taxonomy', volumes: items.length ? [{ id, title: book.title, note: book.note, open: () => book }] : [], seek: (c) => (species.some((x) => x.id === c) ? { volume: { id, title: book.title, open: () => book }, key: `card:${c}` } : null), empty: 'No living things have been classified yet.' };
}

// ── pictures: an album ──
async function pictureShelf(base) {
  const all = await loadPictures(), id = 'pictures', items = []; for (let i = 0; i < all.length; i += 4) { const four = all.slice(i, i + 4); items.push({ key: `photos:${four[0].id}`, title: four.map((x) => x.name).filter(Boolean)[0] || `Pictures ${i + 1} to ${i + four.length}`, level: 1, version: four.map((x) => x.id).join(), parts: four.map((x) => ({ title: x.name || 'Picture', text: [x.tags].flat().filter(Boolean).join(' ') })), body: () => <div className="ib-photos">{four.map((x) => <a key={x.id} className="ib-photo" href={x.url} data-picture={x.url} style={{ color: '#2b2318', textDecoration: 'none' }}><img src={x.url} alt={x.name || ''} loading="lazy" /><span>{x.name || '\u00a0'}</span></a>)}</div> }); }
  const book = { id, title: 'Picture Album', over: 'Images', subtitle: base.scope === 'universe' ? base.name : '', note: many(all.length, 'picture'), list: false, items };
  return { title: 'Images', volumes: all.length ? [{ id, title: book.title, note: book.note, open: () => book }] : [], empty: 'The album is empty. Pictures you add anywhere in the app are kept here.' };
}

// What stands on the shelf of each part of the library. → { title, volumes, empty, seek… }
export const SHELVES = { lore: loreShelf, languages: languageShelf, economy: goodsShelf, careers: workShelf, taxonomy: taxaShelf, images: pictureShelf };
// Everything in a book that can be looked for: its pages, and the entries on them.
export const searchable = (book) => book.items.flatMap((it) => (it.parts ? it.parts.map((p) => ({ title: p.title, words: () => p.text || '', key: it.key, mark: p.mark, over: it.title })) : [{ title: it.title, words: it.say || (() => ''), key: it.key, over: it.over || '' }]));
