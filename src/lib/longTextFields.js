// A "long text" field stores its value as JSON: {"sections":[{title, text}]}.
export function parseSections(val) {
  if (typeof val !== 'string' || !val.startsWith('{"sections"')) return null;
  try { return JSON.parse(val).sections || []; } catch { return null; }
}

// Template fields that can be long text even though they normally use a dropdown.
const LONG_TEXT_TEMPLATE_FIELDS = { artifact: ['Origin'] };
export const canBeLongText = (category, key, hasConfig) =>
  !hasConfig || !!LONG_TEXT_TEMPLATE_FIELDS[category]?.includes(key);

export const serializeSections = (sections) => JSON.stringify({ sections });

// Plain text version, for anywhere a field must be shown as one line.
export const sectionsToText = (sections) =>
  sections.map(s => [s.title, s.text].filter(Boolean).join(': ')).filter(Boolean).join('\n');
// Turns rich text (HTML, e.g. an old Body) into long-text sections: each heading
// starts a titled section; paragraphs and list items become its text.
// Returns { sections, images: [src…] }.
export function htmlToSections(html) {
  const d = document.createElement('div');
  d.innerHTML = html || '';
  const images = [...d.querySelectorAll('img')].map((i) => i.getAttribute('src')).filter(Boolean);
  const sections = [];
  let cur = { title: '', text: '' };
  const push = () => { if (cur.title || cur.text.trim()) sections.push({ title: cur.title, text: cur.text.trim() }); };
  for (const node of d.childNodes) {
    const tag = node.nodeName;
    if (/^H[1-6]$/.test(tag)) { push(); cur = { title: node.textContent.trim(), text: '' }; continue; }
    if (tag === 'UL' || tag === 'OL') {
      [...node.children].forEach((li, i) => { cur.text += `${tag === 'OL' ? `${i + 1}.` : '•'} ${li.textContent.trim()}\n`; });
      cur.text += '\n';
      continue;
    }
    const t = (node.textContent || '').trim();
    if (t) cur.text += `${t}\n\n`;
  }
  push();
  return { sections: sections.length ? sections : [{ title: '', text: (d.textContent || '').trim() }], images };
}
