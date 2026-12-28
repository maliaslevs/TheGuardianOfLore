import { invokeLLM, contextBudget } from '@/lib/llm';
import { buildContext, named, secretsText, stripHtml } from '@/lib/loreKnowledge';

// Reading a chapter against the lore: it is read in parts, each beside the lore it speaks of,
// and anything that disagrees comes back as { quote, problem, source, says, sure }.

export const plain = (s) => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
export const holds = (text, bit) => { const b = plain(bit).replace(/^["'.… ]+|["'.… ]+$/g, ''); return b.length > 3 && plain(text).includes(b); };

export const bare = (s) => { const t = String(s || '').trim(), m = t.match(/^["“]([^"“”]*)["”]$/); return m ? m[1] : t; }; // without quote marks around all of it

// The chapters of a written document, by its headings: [{ title, text }] (one, if it has none).
export function chaptersOf(html, heading = /^H[12]$/) {
  const box = new DOMParser().parseFromString(String(html || ''), 'text/html').body, out = [];
  let cur = { title: 'The beginning', html: '' };
  for (const el of box.childNodes) {
    if (heading.test(el.nodeName) && el.textContent.trim()) { out.push(cur); cur = { title: el.textContent.trim().slice(0, 80), html: '' }; }
    cur.html += el.outerHTML || el.textContent;
  }
  return [...out, cur].map((c) => ({ title: c.title, text: stripHtml(c.html) })).filter((c) => c.text.length > 1);
}

// Parts of about `size` letters, broken between paragraphs, or between sentences in a long one.
export function partsOf(text, size) {
  const out = []; let cur = '';
  const bits = text.split(/\n+/).flatMap((p) => (p.length > size ? p.match(new RegExp(`[\\s\\S]{1,${size}}(?:[.!?]["”’']?\\s|$)|[\\s\\S]{1,${size}}`, 'g')) : [p]));
  for (const b of bits) { if (cur && cur.length + b.length > size) { out.push(cur); cur = ''; } cur += (cur ? '\n' : '') + b; }
  if (cur.trim()) out.push(cur);
  return out;
}

// How it will be read: the size of a part, how much lore goes beside it, and how many at a time.
export async function readingPlan(text) {
  const budget = await contextBudget(), near = budget <= 40000;
  const part = near ? 6000 : 12000;
  return { parts: partsOf(text, part), lore: near ? budget - part - 4000 : 70000, abreast: near ? 1 : 3 };
}

// What a part speaks of, to look up: the titles it names, and its capitalised words.
function namesIn(text, items) {
  const low = text.toLowerCase(), titles = items.filter((it) => it.title.length > 2 && low.includes(it.title.toLowerCase())).map((it) => it.title);
  const caps = [...new Set(text.match(/\p{Lu}[\p{L}'’-]{2,}/gu) || [])].slice(0, 80);
  return [...new Set(titles)].slice(0, 80).join('\n') + '\n' + caps.join(' ');
}

const words = { type: 'string' };
const SCHEMA = {
  type: 'object',
  properties: {
    conflicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          quote: { type: 'string', description: 'The exact words in the chapter' }, problem: { type: 'string', description: 'What disagrees, in a sentence or two' },
          source: { type: 'string', description: 'The exact title of the lore it disagrees with' }, says: { type: 'string', description: 'The exact words there' },
          sure: { type: 'string', enum: ['clear', 'maybe'] },
        },
      },
    },
  },
  required: ['conflicts'],
};

/** Reads the parts. onPart(findings, done, total) after each; stop() says whether to leave off. Returns how many parts failed. */
export async function checkContinuity({ kb, plan, docId, title, onPart, stop = () => false }) {
  const others = { ...kb, items: kb.items.filter((it) => !it.foreign && it.kind !== 'mislead' && it.key !== `document:${docId}`) }, secrets = secretsText(kb, Math.round(plan.lore * 0.1));
  let next = 0, done = 0, failed = 0, last = null;
  const read = async () => {
    while (next < plan.parts.length && !stop()) {
      const text = plan.parts[next++];
      const lore = buildContext(others, namesIn(text, others.items), { budget: plan.lore }).text;
      try {
        const res = await invokeLLM({ model: 'claude_sonnet_4_6', response_json_schema: SCHEMA, prompt: `You check a writer's chapter against their own lore and list what disagrees. You never rewrite, judge the style or suggest new lore.

${lore}

=== THE CHAPTER (part of “${title}”) ===
${text}
=== END OF THE CHAPTER ===
${secrets ? `\n${secrets}\nPassages that lead readers to one of these false beliefs are meant to be there: they are not disagreements. Neither is a character believing one.\n` : ''}
List every place where the chapter disagrees with the lore above, or with itself: names and spellings, looks, ages, family, titles, who is alive, where things are, distances, dates and the order of events, what people know, how magic or customs work.
- Only real disagreements between two things that are written. Something the lore simply doesn't mention is not one. Nor is a character lying, being mistaken, dreaming or speaking in metaphor, or a thing that changed over time as the lore allows.
- quote: copy the words exactly from the chapter (at most 200 letters). source: the exact title from the library, or "This chapter" when it disagrees with itself. says: copy the words exactly from there.
- sure: "clear" when both can't be true; "maybe" when there could be an explanation.
- When nothing disagrees, give an empty list. That is a good answer.` });
        const list = (Array.isArray(res?.conflicts) ? res.conflicts : Array.isArray(res?.response?.conflicts) ? res.response.conflicts : []).filter((c) => c?.problem && c?.quote);
        done += 1;
        if (stop()) return;
        onPart(list.map((c) => {
          const hits = named(others.items, c.source); // (two cards may share a name)
          const src = hits.find((it) => holds(it.text, c.says)) || hits.find((it) => it.local) || hits[0], own = plain(c.source) === 'this chapter';
          return {
            quote: bare(c.quote), problem: String(c.problem).trim(), source: src?.title || (own ? 'This text' : String(c.source || '').trim()), says: bare(c.says), item: src || null,
            // checked here, so an invented quotation is never passed off as the writer's
            inText: holds(text, c.quote), inLore: own ? holds(text, c.says) : !!src && holds(src.text, c.says), sure: c.sure === 'clear' ? 'clear' : 'maybe',
          };
        }), done, plan.parts.length);
      } catch (err) {
        console.error(err); last = err; failed += 1; done += 1;
        if (!stop()) onPart([], done, plan.parts.length);
        if (failed >= 3 && failed === done) throw err; // it isn't working at all
      }
    }
  };
  await Promise.all(Array.from({ length: plan.abreast }, read));
  if (failed && failed === plan.parts.length) throw last;
  return failed;
}
