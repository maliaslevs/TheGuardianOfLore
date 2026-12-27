/**
 * Scans rich-text body HTML for mentions of other lore entry titles
 * and wraps them in clickable <a> links with data attributes.
 *
 * Returns { html, detected } where detected is an array of entry IDs
 * that were linked.
 */
import { buildMentionIndex } from '@/lib/mentions';

export function injectAutoLinks(html, entries, { exclusions = [], selfId = null, preferWorldId = null, index: shared = null } = {}) {
  if (!html || !entries || entries.length === 0) return { html: html || '', detected: [] };

  // Titles and other names (aliases), longest first, whole words in any alphabet.
  // (shared: an index of all of them, made once for many texts; the card's own names are passed over)
  const index = shared || buildMentionIndex(entries, { selfId, exclusions, preferWorldId });
  const self = shared && selfId ? shared.familyOf(selfId) : null, passed = (e) => shared && (e.id === selfId || exclusions.includes(e.id) || shared.familyOf(e.id) === self);
  if (!index) return { html, detected: [] };
  const regex = index.regex;

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div id="__root">${html}</div>`, 'text/html');
  const root = doc.getElementById('__root');

  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const tag = node.parentNode.tagName;
      if (tag === 'A' || tag === 'SCRIPT' || tag === 'STYLE') {
        return NodeFilter.FILTER_REJECT;
      }
      return node.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    },
  });

  const textNodes = [];
  let current;
  while ((current = walker.nextNode())) textNodes.push(current);

  const detected = new Set();

  textNodes.forEach((textNode) => {
    const text = textNode.textContent;
    regex.lastIndex = 0;
    if (!regex.test(text)) return;
    regex.lastIndex = 0;

    const frag = doc.createDocumentFragment();
    let lastIndex = 0;
    let match;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        frag.appendChild(doc.createTextNode(text.slice(lastIndex, match.index)));
      }
      const matchedText = match[0];
      const entry = index.byName.get(matchedText.toLowerCase());
      if (entry && !passed(entry)) {
        const a = doc.createElement('a');
        a.setAttribute('data-auto-link', entry.id);
        a.setAttribute('data-world-id', entry.world_id);
        a.setAttribute('href', `/world/${entry.world_id}/lore/${entry.id}`);
        a.className = 'auto-lore-link';
        a.textContent = matchedText;
        frag.appendChild(a);
        detected.add(entry.id);
      } else {
        frag.appendChild(doc.createTextNode(matchedText));
      }
      lastIndex = match.index + matchedText.length;
    }
    if (lastIndex < text.length) {
      frag.appendChild(doc.createTextNode(text.slice(lastIndex)));
    }
    textNode.parentNode.replaceChild(frag, textNode);
  });

  return { html: root.innerHTML, detected: [...detected] };
}
