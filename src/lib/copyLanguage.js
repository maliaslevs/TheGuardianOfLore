import { base44 } from '@/api/base44Client';

const OWN = ['id', 'created_date', 'updated_date', 'created_by', 'created_by_id', 'is_sample', 'app_id', 'entity_name'];
const bare = (r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => !OWN.includes(k) && v != null));
const some = async (list, n, fn) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(...(await Promise.all(list.slice(i, i + n).map(fn)))); return out; };
const every = async (entity, where) => { const out = []; for (;;) { const page = await entity.filter(where, 'created_date', 1000, out.length); out.push(...page); if (page.length < 1000) return out; } };

// A whole copy of a language in another universe or planet: its words with their roots and recordings,
// affixes, grammar, sentence order, phrasebook, writing systems with their glyphs, and fonts.
export async function copyLanguage(language, { universeId, worldId = '', onStep } = {}) {
  const e = base44.entities, at = { language_id: language.id };
  onStep?.('Reading the language…');
  const [words, affixes, systems, fonts] = await Promise.all([every(e.Lexeme, at), every(e.Affix, at), every(e.WritingSystem, at), every(e.ConlangFont, at)]);
  const chars = systems.length ? await every(e.WritingCharacter, { writing_system_id: { $in: systems.map((s) => s.id) } }) : [];
  const made = await e.Language.create({ ...bare(language), universe_id: universeId, world_id: worldId, is_multiversal_copy: true, source_record_id: language.id });
  try {
    const here = universeId === language.universe_id, ids = new Map(); // lore links only hold within one universe
    onStep?.('Copying affixes and scripts…');
    await some(affixes, 6, async (a) => { const n = await e.Affix.create({ ...bare(a), language_id: made.id, universe_id: universeId }); ids.set(a.id, n.id); });
    await some(systems, 4, async (s) => { const n = await e.WritingSystem.create({ ...bare(s), language_id: made.id, universe_id: universeId, world_id: worldId }); ids.set(s.id, n.id); });
    for (let i = 0; i < chars.length; i += 200) await e.WritingCharacter.bulkCreate(chars.slice(i, i + 200).map((c) => ({ ...bare(c), writing_system_id: ids.get(c.writing_system_id) })));
    if (fonts.length) await e.ConlangFont.bulkCreate(fonts.map((f) => ({ ...bare(f), language_id: made.id, writing_system_id: ids.get(f.writing_system_id) || '' })));
    for (let i = 0; i < words.length; i += 200) {
      onStep?.(`Copying words… ${Math.min(i + 200, words.length)} of ${words.length}`);
      const got = await e.Lexeme.bulkCreate(words.slice(i, i + 200).map((w) => ({ ...bare(w), language_id: made.id, parent_lexeme_id: '', root_lexeme_id: '', ...(here ? {} : { linked_lore_entry_ids: '[]' }), is_multiversal_copy: true, source_record_id: w.id })));
      got.forEach((n) => ids.set(n.source_record_id, n.id));
    }
    // words that come from others, joined to the copies of those
    const joined = words.filter((w) => (w.parent_lexeme_id || w.root_lexeme_id || (w.derivation_path || '[]') !== '[]') && ids.has(w.id)).map((w) => {
      let path = typeof w.derivation_path === 'string' ? w.derivation_path : JSON.stringify(w.derivation_path || []); for (const [was, now] of ids) if (path.includes(was)) path = path.split(was).join(now);
      return { id: ids.get(w.id), parent_lexeme_id: ids.get(w.parent_lexeme_id) || '', root_lexeme_id: ids.get(w.root_lexeme_id) || '', derivation_path: path };
    });
    if (joined.length) onStep?.('Joining words to their roots…');
    for (let i = 0; i < joined.length; i += 500) await e.Lexeme.bulkUpdate(joined.slice(i, i + 500));
    return { language: made, words: words.length };
  } catch (err) { err.partial = made.id; throw err; }
}
