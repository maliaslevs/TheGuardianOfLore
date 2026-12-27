// How a word is said, from the language's own spelling rules (Orthography tab): the longest
// rule that fits comes first, and letters no rule matches are kept as they are.
export const rulesOf = (language) => { try { return (JSON.parse(language?.orthography || 'null')?.rules || []).filter((r) => r.pattern?.trim()); } catch { return []; } };

export function pronounce(word, rules) {
  const list = rules.filter((r) => r.pattern?.trim()).map((r) => [r.pattern.trim().toLowerCase(), (r.replacement || '').trim()]).sort((a, b) => b[0].length - a[0].length);
  if (!list.length || !word?.trim()) return '';
  const w = word.trim().toLowerCase(); let out = '';
  for (let i = 0; i < w.length;) { const hit = list.find(([p]) => w.startsWith(p, i)); if (hit) { out += hit[1]; i += hit[0].length; } else out += w[i++]; }
  return out;
}
