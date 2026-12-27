import { chapterOf, isChapter } from './layout';

// Chapters of a written document: every Heading 1 starts one, and it runs to
// the next. These take the document's text (HTML) and give it back changed.

const open = (html) => new DOMParser().parseFromString(html || '', 'text/html').body;
const words = (nodes) => nodes.reduce((n, el) => n + (el.textContent.match(/\S+/g) || []).length, 0);
const isBreak = (n) => n?.nodeName === 'HR';
export const newChapterId = () => Math.random().toString(36).slice(2, 10);

const LOOKS_LIKE = /^(chapter|part|prologue|epilogue|interlude)\b.{0,80}$/i;
const looksLikeTitle = (n) => (n.nodeName === 'P' || n.nodeName === 'H2' || n.nodeName === 'H3') && LOOKS_LIKE.test(n.textContent.trim()) && !/[.,;]$/.test(n.textContent.trim());

// { front: nodes before the first chapter, groups: [nodes of each] }. A page break right before a title goes with it.
function split(root) {
  const front = [], groups = [];
  for (const n of [...root.children]) {
    if (isChapter(n)) {
      const from = groups.length ? groups[groups.length - 1] : front, g = [];
      if (isBreak(from[from.length - 1])) g.push(from.pop());
      groups.push([...g, n]);
    } else (groups.length ? groups[groups.length - 1] : front).push(n);
  }
  return { front, groups };
}
const head = (g) => g.find(isChapter);
const join = (front, groups) => [...front, ...groups.flat()].map((n) => n.outerHTML).join('');

// → { front: words before the first, chapters: [{ i, id, title, part, words, sections }], likely: lines that look like titles but aren't }
export function listChapters(html) {
  const root = open(html), { front, groups } = split(root);
  const chapters = groups.map((g, i) => ({ i, ...chapterOf(head(g)), words: words(g.filter((n) => n !== head(g))), sections: g.filter((n) => n.nodeName === 'H2' && n.textContent.trim()).map((n) => n.textContent.trim()) }));
  return { front: words(front), chapters, likely: [...root.children].filter((n) => !isChapter(n) && looksLikeTitle(n)).length };
}

// A chapter with all its own; a part with all its chapters: [first, last]
export function reach(list, i) {
  let end = i;
  if (list[i]?.part) while (list[end + 1] && !list[end + 1].part) end++;
  return [i, end];
}
// The new order after dragging `from` to where `to` is. A part never lands inside another one.
export function moved(list, from, to) {
  const [a, b] = reach(list, from), all = list.map((_, i) => i);
  if (to >= a && to <= b) return all;
  const block = all.slice(a, b + 1), rest = all.filter((i) => i < a || i > b);
  let at = to > from ? rest.indexOf(to) + 1 : rest.indexOf(to);
  if (list[from].part) while (at < rest.length && !list[rest[at]].part && at > 0) at++;
  return [...rest.slice(0, at), ...block, ...rest.slice(at)];
}
export function reorder(html, order) {
  const { front, groups } = split(open(html));
  const next = order.map((i) => groups[i]);
  // the book doesn't open with an empty page: a break that comes first goes to the chapter that was first
  if (!front.length && next[0] !== groups[0] && isBreak(next[0][0]) && !isBreak(groups[0][0])) groups[0].unshift(next[0].shift());
  return join(front, next);
}

function change(html, i, fn) {
  const root = open(html), { front, groups } = split(root);
  fn({ root, front, groups, g: groups[i], h: groups[i] && head(groups[i]) });
  return join(front, groups);
}
export const rename = (html, i, title) => change(html, i, ({ h }) => {
  let el = h;
  while (el.children.length === 1 && el.firstChild === el.lastChild) el = el.firstElementChild; // keeps its colour or italics
  el.textContent = title;
});
const made = (root, title, text = true) => {
  const h = root.ownerDocument.createElement('h1'), p = root.ownerDocument.createElement('p');
  h.textContent = title; h.setAttribute('data-chapter', newChapterId());
  p.innerHTML = '<br>';
  return text ? [h, p] : [h];
};
export const addAfter = (html, i, title, part = false) => change(html, 0, ({ root, front, groups }) => {
  const g = made(root, title);
  if (part) g[0].setAttribute('data-part', '1');
  if (groups[i] && groups.length > 1 && isBreak(groups[groups.length - 1][0])) g.unshift(root.querySelector('hr').cloneNode());
  if (i < 0 || !groups.length) { if (!groups.length && front.length && !words(front) && !front.some((n) => n.querySelector('img'))) front.length = 0; groups.unshift(g); } else groups.splice(i + 1, 0, g);
});
export const duplicate = (html, i) => change(html, i, ({ g, groups }) => {
  const copy = g.map((n) => n.cloneNode(true)), h = head(copy);
  h.setAttribute('data-chapter', newChapterId());
  h.append(' (copy)');
  groups.splice(i + 1, 0, copy);
});
export const remove = (html, i) => change(html, i, ({ groups, front }) => {
  groups.splice(i, 1);
  if (i === 0 && !front.length && groups[0] && isBreak(groups[0][0])) groups[0].shift();
});
export const setPart = (html, i, on) => change(html, i, ({ h }) => { if (on) h.setAttribute('data-part', '1'); else h.removeAttribute('data-part'); });
const retag = (n, tag) => { const h = n.ownerDocument.createElement(tag); h.append(...n.childNodes); for (const a of n.attributes) if (a.name === 'class' || a.name === 'style') h.setAttribute(a.name, a.value); return h; };
// The title becomes a section heading of the chapter before it.
export const joinBefore = (html, i) => change(html, i, ({ g, h, groups }) => { if (isBreak(g[0])) g.shift(); g[g.indexOf(h)] = retag(h, 'h2'); });
// The other way round: the k-th section of a chapter becomes a chapter.
export const sectionToChapter = (html, i, k) => change(html, i, ({ g }) => {
  const s = g.filter((n) => n.nodeName === 'H2' && n.textContent.trim())[k], h = retag(s, 'h1');
  h.setAttribute('data-chapter', newChapterId());
  g[g.indexOf(s)] = h;
});
// Lines such as “Chapter 3” that were typed as plain text become titles.
export function findTitles(html) {
  const root = open(html);
  for (const n of [...root.children]) {
    if (isChapter(n) || !looksLikeTitle(n)) continue;
    const h = retag(n, 'h1');
    if (h.children.length === 1 && h.firstChild === h.lastChild && h.firstElementChild.nodeName === 'STRONG') h.firstElementChild.replaceWith(...h.firstElementChild.childNodes);
    h.setAttribute('data-chapter', newChapterId());
    if (/^part\b/i.test(h.textContent.trim())) h.setAttribute('data-part', '1');
    n.replaceWith(h);
  }
  return root.innerHTML;
}
// Makes sure a chapter has an id no other one has. → { html, id }
export function withId(html, i) {
  const { groups } = split(open(html)), heads = groups.map(head), id = heads[i]?.getAttribute('data-chapter');
  if (id && heads.findIndex((h) => h.getAttribute('data-chapter') === id) === i) return { html, id };
  const fresh = newChapterId();
  return { html: change(html, i, ({ h }) => h.setAttribute('data-chapter', fresh)), id: fresh };
}
