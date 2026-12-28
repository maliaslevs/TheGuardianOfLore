// A file from someone else may hold text that runs as a program once it is shown. This takes
// that out of everything in it, and leaves all other text exactly as it was.
import { through } from './links';

const MAYBE = /<[a-z!/?]|\\u00|script\s*:|text\/html/i, OUT = 'script,iframe,frame,frameset,object,embed,applet,base,meta,link,style,noscript,template,portal';
const squash = (s) => s.replace(/[\u0000-\u0020\u007f-\u00a0\u200b-\u200f\u2028\u2029\ufeff]+/g, '').toLowerCase(); // eslint-disable-line no-control-regex
const runs = (s) => /^(javascript|vbscript|livescript|data:(text\/html|text\/xml|application\/xhtml|application\/xml|image\/svg))/.test(squash(s).replace(/^(javascript|vbscript|livescript)(?!:)/, '-'));

function tidyPage(html) {
  const page = new DOMParser().parseFromString(html, 'text/html'); let hit = false;
  for (const el of page.querySelectorAll(OUT)) { hit = true; el.remove(); }
  for (const el of page.querySelectorAll('*')) for (const { name, value } of [...el.attributes]) {
    const n = name.toLowerCase(), shape = el.namespaceURI !== 'http://www.w3.org/1999/xhtml';
    if (n.startsWith('on') || n === 'srcdoc' || (!['alt', 'title'].includes(n) && runs(value) && !(n === 'src' && el.localName === 'img')) || (shape && /(java|vb)script:/.test(squash(value)))) { hit = true; el.removeAttribute(name); }
  }
  if (hit) for (const el of page.querySelectorAll('svg,math')) el.remove(); // (these can read differently once written out again)
  return hit ? page.body.innerHTML : null;
}
function safeText(s) {
  if (runs(s) && !/^\s*data:image\/svg/i.test(s)) return '';
  if (!/<[a-z!/?]/i.test(s)) return s;
  let now = s; for (let go = 0; go < 6; go++) { const next = tidyPage(now); if (next === null) return now; now = next; }
  return now.replace(/<[^>]*>?/g, '');
}
function deep(v) {
  if (typeof v === 'string') return through(v, clean);
  if (Array.isArray(v)) { let same = true; const out = v.map((x) => { const n = deep(x); if (n !== x) same = false; return n; }); return same ? v : out; }
  if (v && typeof v === 'object') { let same = true; const out = {}; for (const [k, x] of Object.entries(v)) { const n = deep(x); if (n !== x) same = false; Object.defineProperty(out, k, { value: n, enumerable: true, configurable: true, writable: true }); } return same ? v : out; }
  return v;
}
function clean(s) {
  if (!MAYBE.test(s) && !runs(s)) return s;
  if (/^\s*[[{"]/.test(s)) { let o; try { o = JSON.parse(s); } catch { return safeText(s); } const n = deep(o); return n === o ? s : JSON.stringify(n); }
  return safeText(s);
}

// → [the record made harmless (the same one if nothing was wrong), whether something was]
export function harmless(r) {
  let hit = false; const out = {};
  for (const [k, v] of Object.entries(r)) {
    if (typeof v === 'string' && (/^\s*(zip:|parts:|mparts:|#in-parts:)/.test(v) || /^canvas_data_\d/.test(k))) { hit = true; continue; } // (ways the server's fields are packed: a backup always has these texts whole, so one that doesn't could hide something)
    const n = typeof v === 'string' ? through(v, clean) : deep(v); if (n !== v) hit = true; out[k] = n;
  }
  return hit ? [out, true] : [r, false];
}
