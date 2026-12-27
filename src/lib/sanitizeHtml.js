// Allowlist sanitizer for rich-text lore HTML (rich-text editor output + auto-links).
const ALLOWED_TAGS = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'a', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'code', 'span', 'sub', 'sup', 'img', 'hr', 'div',
]);
const ALLOWED_ATTRS = new Set(['href', 'target', 'rel', 'class', 'src', 'alt', 'style', 'data-auto-link', 'data-world-id']);
const SAFE_URL = /^(https?:|mailto:|#|\/)/i;
const SAFE_IMG = /^(https?:|data:image\/(png|jpe?g|gif|webp);)/i;

function clean(node) {
  [...node.childNodes].forEach((child) => {
    if (child.nodeType === 3) return;
    if (child.nodeType !== 1) { child.remove(); return; }
    const tag = child.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      if (['script', 'style', 'iframe', 'object', 'embed', 'template', 'svg', 'math'].includes(tag)) child.remove();
      else { clean(child); child.replaceWith(...child.childNodes); }
      return;
    }
    [...child.attributes].forEach(({ name, value }) => {
      const n = name.toLowerCase();
      const v = value.trim();
      const bad = !ALLOWED_ATTRS.has(n)
        || (n === 'href' && !SAFE_URL.test(v))
        || (n === 'src' && !SAFE_IMG.test(v))
        || (n === 'style' && /url\(|expression|javascript:/i.test(v));
      if (bad) child.removeAttribute(name);
    });
    if (tag === 'a' && child.getAttribute('target') === '_blank') child.setAttribute('rel', 'noopener noreferrer');
    clean(child);
  });
}

export function sanitizeHtml(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  clean(doc.body);
  return doc.body.innerHTML;
}