// Which universe somebody means, when there are several to ask about.
const plain = (s) => String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
const has = (text, name) => { const i = text.indexOf(name); if (i < 0) return false; const edge = (c) => !c || !/[\p{L}\p{N}]/u.test(c); return (edge(text[i - 1]) && edge(text[i + name.length])) || has(text.slice(i + 1), name); };

/** The universes named in the text, longest names first */
export function universesIn(text, universes) {
  let t = plain(text); const out = [];
  for (const u of [...universes].filter((x) => plain(x.name).length > 2).sort((a, b) => b.name.length - a.name.length)) { const name = plain(u.name); if (has(t, name)) { out.push(u); t = t.split(name).join(' ￿ '); } }
  return out;
}

/** “Take me to Fernlight”, or only its name → that universe. Anything else is a question → null */
export function wayTo(text, universes) {
  const t = plain(text).replace(/[.!?]+$/, '').trim(), said = t.replace(/^((please|now|ok|okay|crystal ball|librarian),? )*((take|bring|lead|walk|guide) me( back)?|(i want to |let me |let's |let us |i'd like to )?(go|walk|travel|return|step)( back)?|enter)( into| in| to)? /, '').replace(/,? please$/, '');
  return universes.find((u) => { const n = plain(u.name); if (!n) return false; if (n === t) return true; if (said === t || !said.includes(n)) return false; const [before, ...after] = said.split(n); return /^(the )?(door (of|to|for) )?(the )?(universe )?(of )?$/.test(before) && /^('s)?( universe)?( door)?$/.test(after.join(n)); }) || null;
}
