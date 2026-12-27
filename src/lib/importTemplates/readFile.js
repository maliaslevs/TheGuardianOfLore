// Reads a filled-in import template (Word .docx, or Markdown/plain text from
// Notion, Obsidian and the like) into a flat list of blocks, then splits it
// into items: each Heading 1 starts one item (a card, an event, a language…).
//
// block: { type: 'h1'|'h2'|'h3'|'p'|'li', text }
//      | { type: 'img', src }          (src: a data: URL until it is uploaded)
//      | { type: 'table', rows: [[text…]…] }
// Grey "Import Note" paragraphs from the template are left out.

export const ACCEPT_IMPORT = '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.md,.markdown,.txt,text/markdown,text/plain';
const ext = (f) => (f?.name || '').toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || '';
export const baseName = (f) => (f?.name || '').replace(/\.[^.]+$/, '').trim();
const clean = (s) => String(s ?? '').replace(/ /g, ' ').replace(/[ \t]+/g, ' ').trim();

export async function readBlocks(file) {
  const kind = ext(file);
  if (kind === 'docx') return docxBlocks(file);
  if (['md', 'markdown', 'txt'].includes(kind) || /^text\//.test(file.type)) return markdownBlocks(await file.text());
  if (kind === 'doc') throw new Error('Older Word files (.doc) can’t be read. In Word, choose File › Save As › Word Document (.docx), then upload that.');
  if (kind === 'pages') throw new Error('Pages files can’t be read here. In Pages, choose File › Export To › Word, then upload that.');
  if (kind === 'pdf') throw new Error('PDFs can’t be split into cards. Copy the text into the template (or upload the PDF in Documents to keep it as it is).');
  throw new Error('Upload the template as a Word file (.docx) or a Markdown/text file (.md, .txt).');
}

async function docxBlocks(file) {
  const mammoth = (await import('mammoth')).default;
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, {
    styleMap: [
      "p[style-name='Import Note'] => p.import-note:fresh",
      "p[style-name='Import Note Title'] => p.import-note:fresh",
      "p[style-name='Title'] => p.import-note:fresh",
    ],
  });
  const d = document.createElement('div');
  d.innerHTML = value || '';
  const out = [];
  const imgs = (el) => el.querySelectorAll?.('img').forEach((i) => { const src = i.getAttribute('src'); if (src) out.push({ type: 'img', src }); });
  for (const el of d.children) {
    const tag = el.tagName.toLowerCase();
    if (el.classList.contains('import-note')) continue;
    if (/^h[1-6]$/.test(tag)) {
      const text = clean(el.textContent);
      if (text) out.push({ type: tag === 'h1' ? 'h1' : tag === 'h2' ? 'h2' : 'h3', text });
      imgs(el);
    } else if (tag === 'ul' || tag === 'ol') {
      el.querySelectorAll('li').forEach((li) => { const text = clean(li.textContent); if (text) out.push({ type: 'li', text }); });
      imgs(el);
    } else if (tag === 'table') {
      const rows = [...el.querySelectorAll('tr')].map((tr) => [...tr.children].map((c) => clean(c.textContent)));
      if (rows.some((r) => r.some(Boolean))) out.push({ type: 'table', rows });
      imgs(el);
    } else {
      // a paragraph can hold line breaks (Shift+Enter): each line counts on its own
      const html = el.innerHTML.replace(/<br\s*\/?>/gi, '\n');
      const tmp = document.createElement('div'); tmp.innerHTML = html;
      tmp.textContent.split('\n').map(clean).filter(Boolean).forEach((text) => out.push({ type: 'p', text }));
      imgs(el);
    }
  }
  return out;
}

export function markdownBlocks(text) {
  const out = [];
  let table = null;
  const endTable = () => { if (table) { out.push({ type: 'table', rows: table }); table = null; } };
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  let i = 0;
  // Obsidian / Notion front matter (--- key: value ---) reads as field lines
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((l, j) => j > 0 && l.trim() === '---');
    if (end > 0) { for (const l of lines.slice(1, end)) if (clean(l)) out.push({ type: 'p', text: clean(l).replace(/^"(.*)"$/, '$1') }); i = end + 1; }
  }
  for (; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    if (/^\|.*\|$/.test(line)) {
      if (/^\|[\s:|-]+\|$/.test(line)) continue; // the |---|---| line
      (table ||= []).push(line.slice(1, -1).split('|').map((c) => clean(c.replace(/\*\*|__/g, ''))));
      continue;
    }
    endTable();
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) continue;
    for (const m of line.matchAll(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) out.push({ type: 'img', src: m[1] });
    const t = clean(line.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\*\*|__/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\[\[([^\]|]+)(\|([^\]]+))?\]\]/g, (_, a, __, b) => b || a));
    let m;
    if ((m = t.match(/^(#{1,6})\s+(.*)$/))) { if (m[2]) out.push({ type: m[1].length === 1 ? 'h1' : m[1].length === 2 ? 'h2' : 'h3', text: clean(m[2]) }); }
    else if ((m = t.match(/^(?:[-*+]|\d+[.)])\s+(.*)$/))) { if (m[1]) out.push({ type: 'li', text: clean(m[1].replace(/^\[[ xX]\]\s*/, '')) }); }
    else if (t) out.push({ type: 'p', text: t.replace(/^>\s*/, '') });
  }
  endTable();
  return out;
}

// Items: each Heading 1 and what follows it. A file with no Heading 1 at all is
// one item named after the file (one card per file, e.g. a folder of notes).
export function splitItems(blocks, fileName = '') {
  const items = [];
  let cur = null;
  for (const b of blocks) {
    if (b.type === 'h1') { cur = { title: b.text, blocks: [] }; items.push(cur); continue; }
    if (cur) cur.blocks.push(b);
  }
  if (!items.length && blocks.length && fileName) items.push({ title: fileName, blocks });
  return items;
}

// ── Reading one item ──
// Field lines ("Species: Verdanian Elf") come first, under the item's name.
// A line counts as a field when its label is one the item knows, or while
// only field lines have come so far (so a new field is kept too). Other text
// is the item's main text. Each Heading 2 starts a long-text section (its
// Heading 3s are titled parts of it); tables and lists under it stay with it.
const FIELD_LINE = /^([^:]{1,60}?)\s*[:：]\s*(.*)$/;
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

export function readItem(item, knownFields = []) {
  const known = new Map(knownFields.map((f) => [norm(f), f]));
  const fields = {};          // label -> value (labels as the app names them when known)
  const main = [];            // main text parts: [{ title, text }]
  const sections = [];        // [{ name, parts: [{ title, text }], tables: [rows], list: [text] }]
  const images = [];
  let sec = null;
  let onlyFields = true;
  const addText = (parts, title, text) => {
    const last = parts[parts.length - 1];
    if (last && last.title === title) last.text = last.text ? `${last.text}\n\n${text}` : text;
    else parts.push({ title, text });
  };
  let subTitle = '';
  for (const b of item.blocks) {
    if (b.type === 'img') { images.push(b.src); continue; }
    if (b.type === 'h2') { sec = { name: b.text, parts: [], tables: [], list: [] }; sections.push(sec); subTitle = ''; onlyFields = false; continue; }
    if (b.type === 'h3') { subTitle = b.text; if (sec) addText(sec.parts, subTitle, ''); else addText(main, subTitle, ''); onlyFields = false; continue; }
    if (b.type === 'table') { if (sec) sec.tables.push(b.rows); else sections.push({ name: '', parts: [], tables: [b.rows], list: [] }); continue; }
    const text = b.type === 'li' ? `• ${b.text}` : b.text;
    if (!sec && b.type === 'p') {
      const m = b.text.match(FIELD_LINE);
      if (m) {
        const label = m[1].trim();
        const knownName = known.get(norm(label));
        const looksLikeLabel = /^[\p{Lu}\p{N}]/u.test(label) && label.split(/\s+/).length <= 5 && !/[.!?]$/.test(label);
        if (knownName || (onlyFields && looksLikeLabel)) { fields[knownName || label] = m[2].trim(); continue; }
      }
    }
    onlyFields = false;
    if (sec) { sec.list.push(b.text); addText(sec.parts, subTitle, text); } // list: each line or bullet on its own
    else addText(main, subTitle, text);
  }
  const trimParts = (parts) => parts.map((p) => ({ title: p.title, text: p.text.trim() })).filter((p) => p.title || p.text);
  return {
    title: item.title,
    fields,
    main: trimParts(main),
    sections: sections.map((s) => ({ ...s, parts: trimParts(s.parts) })),
    images,
  };
}

export const sectionByName = (read, ...names) => read.sections.find((s) => names.some((n) => norm(s.name) === norm(n)));
export { norm };
