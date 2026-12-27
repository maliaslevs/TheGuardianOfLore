import { Quill } from 'react-quill';

// Two additions to the text editor: pictures remember how text wraps around
// them, and a page break can be put anywhere.

const BaseImage = Quill.import('formats/image');
const KEEP = ['alt', 'height', 'width', 'data-wrap', 'data-shape', 'data-gap', 'data-pic'];
class WrapImage extends BaseImage {
  static formats(node) {
    return KEEP.reduce((f, a) => { if (node.hasAttribute(a)) f[a] = node.getAttribute(a); return f; }, {});
  }
  format(name, value) {
    if (!KEEP.includes(name)) { super.format(name, value); return; }
    if (value || value === 0) this.domNode.setAttribute(name, value); else this.domNode.removeAttribute(name);
  }
}
WrapImage.blotName = 'image';
WrapImage.tagName = 'IMG';

const BlockEmbed = Quill.import('blots/block/embed');
class PageBreak extends BlockEmbed {
  static value() { return true; }
}
PageBreak.blotName = 'pagebreak';
PageBreak.tagName = 'hr';
PageBreak.className = 'page-break';

// A chapter's title keeps an id (its colours and notes go with it when it moves
// or is renamed) and may open a part of the book.
const { Attributor, Scope } = Quill.import('parchment');
const ChapterId = new Attributor.Attribute('chapter', 'data-chapter', { scope: Scope.BLOCK });
const PartMark = new Attributor.Attribute('part', 'data-part', { scope: Scope.BLOCK });

Quill.register({ 'formats/image': WrapImage, 'formats/pagebreak': PageBreak, 'formats/chapter': ChapterId, 'formats/part': PartMark }, true);
Quill.import('ui/icons').pagebreak = '<svg viewBox="0 0 18 18"><path class="ql-stroke" d="M4 2v4h10V2M4 16v-4h10v4"/><path class="ql-stroke" stroke-dasharray="2 2" d="M1 9h16"/></svg>';

export function insertPageBreak(quill) {
  const at = (quill.getSelection(true) || { index: quill.getLength() }).index;
  quill.insertEmbed(at, 'pagebreak', true, 'user');
  quill.setSelection(at + 1, 0, 'silent');
}
export { Quill };
