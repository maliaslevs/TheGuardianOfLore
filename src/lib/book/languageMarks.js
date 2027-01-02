import { Quill } from '@/lib/book/quillFormats';
import { knownIn, wordsIn } from '@/lib/languageWords';

// The spell check is the browser's own (in the desktop app, the computer's), and
// nothing can be added to it for one universe only. But it passes over whatever
// is marked spellcheck="false", so the words of the universe's languages are
// wrapped in such a mark while a document is open. The marks are never saved:
// `withoutMarks` takes them out of everything that leaves the editor.

const TAG = 'lore-word', NAME = 'loreword';
const Inline = Quill.import('blots/inline');
class LoreWord extends Inline {
  static create() { const node = super.create(); node.setAttribute('spellcheck', 'false'); return node; }
  static formats() { return true; }
}
LoreWord.blotName = NAME;
LoreWord.tagName = TAG;
Quill.register({ [`formats/${NAME}`]: LoreWord }, true);

const MARK = new RegExp(`<${TAG}([^>]*)>([\\s\\S]*?)</${TAG}>`, 'g'), TWINS = /<span( [^>]*)>([^<]*)<\/span><span\1>/g;
export function withoutMarks(html) {
  if (!html || !html.includes(`<${TAG}`)) return html;
  let styled = false;
  let out = html.replace(MARK, (_all, attrs, inside) => {
    const own = attrs.replace(/\s*spellcheck="false"/, ''); // a colour, say, sits on the mark itself
    if (!own.trim()) return inside;
    styled = true; return `<span${own}>${inside}</span>`;
  });
  if (styled) for (let was = ''; was !== out;) { was = out; out = out.replace(TWINS, '<span$1>$2'); } // one colour over several words is one span again
  return out;
}

// Keeps the marks right as the text changes. `words()` gives the words known now.
export function markLanguages(quill, words) {
  let seen = new WeakMap(), timer = 0, waiting = true, working = false;
  const check = () => {
    timer = 0;
    if (!quill.root.isConnected) return;
    waiting = true; // until it is done
    if (quill.selection.composing || quill.selection.cursor.parent) return; // in the middle of an accent, or of choosing bold
    const range = quill.getSelection();
    if (range?.length) return; // a selection being dragged is left alone
    const known = words(), ops = [], done = []; let still = false, index = 0, kept = 0;
    for (const line of quill.getLines()) {
      const start = index, delta = line.delta(); index += line.length();
      if (seen.get(line) === delta) continue;
      let text = ''; const have = [];
      for (const op of delta.ops) {
        const piece = typeof op.insert === 'string' ? op.insert : '\uFFFC', on = !!op.attributes?.[NAME];
        for (let i = 0; i < piece.length; i++) have.push(on);
        text += piece;
      }
      const want = new Array(text.length).fill(false);
      for (const [a, b] of knownIn(text, known)) want.fill(true, a, b);
      // the word being typed waits until it is finished
      const at = range ? range.index - start : -1, typing = at > 0 && at <= text.length && wordsIn(text).find((w) => w.at < at && w.end >= at);
      if (typing) for (let i = typing.at; i < typing.end; i++) if (want[i] !== have[i]) { want[i] = have[i]; still = true; }
      for (let i = 0; i < text.length;) {
        if (want[i] === have[i]) { i += 1; continue; }
        let j = i; while (j < text.length && want[j] === want[i] && have[j] !== want[j]) j += 1;
        if (start + i > kept) ops.push({ retain: start + i - kept });
        ops.push({ retain: j - i, attributes: { [NAME]: want[i] || null } }); kept = start + j; i = j;
      }
      if (!typing) done.push(line);
    }
    if (ops.length) {
      const { history } = quill, was = history.ignoreChange; // (nothing to undo)
      working = history.ignoreChange = true;
      try { quill.updateContents({ ops }, 'silent'); } finally { history.ignoreChange = was; working = false; }
    }
    for (const line of done) seen.set(line, line.delta());
    waiting = still;
  };
  const soon = () => { timer ||= setTimeout(check, 20); };
  const changed = (what) => { if (!working && (what === 'text-change' || waiting)) soon(); };
  const composed = () => soon();
  quill.on('editor-change', changed);
  quill.root.addEventListener('compositionend', composed);
  check();
  return {
    again: () => { seen = new WeakMap(); waiting = true; soon(); },
    stop: () => { clearTimeout(timer); quill.off('editor-change', changed); quill.root.removeEventListener('compositionend', composed); },
  };
}
