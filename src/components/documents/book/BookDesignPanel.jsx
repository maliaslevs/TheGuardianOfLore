import React, { useRef, useState } from 'react';
import { Copy, ImagePlus, Trash2, Upload, Loader2 } from 'lucide-react';
import { uploadToLibrary } from '@/lib/imageLibrary';
import { toast } from '@/components/ui/use-toast';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';
import { BORDERS, CAPS, LOOKS, NUMBERS, ORNAMENTS, PAPERS, TITLES, applyLook, bookOf } from '@/lib/book/settings';
import { pageGeometry } from '@/lib/book/layout';
import { loadPicture } from '@/lib/book/pictures';
import FontSelect from '@/components/map/FontSelect';
import ArtPick from './ArtPick';
import BookColours from './BookColours';
import { newId } from '@/lib/pdfDocs';

const border = { borderColor: 'hsl(var(--sidebar-border))' };
const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };

const Row = ({ label, children }) => <label className="flex items-center justify-between gap-2 text-[11px]" style={muted}><span>{label}</span>{children}</label>;
const Pick = ({ label, value, onChange, options }) => (
  <Row label={label}>
    <select value={value} onChange={(e) => onChange(e.target.value)} className="w-36 rounded-md border px-1.5 py-1 text-xs" style={{ ...fg, ...border, background: 'hsl(var(--sidebar-background))' }}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </Row>
);
const Tick = ({ label, checked, onChange }) => <label className="flex items-center gap-2 text-[11px]" style={muted}><input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} /> {label}</label>;
const Slide = ({ label, value, onChange, min, max, step, show }) => (
  <Row label={label}><span className="flex items-center gap-1.5"><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-24" /><span className="w-10 text-right tabular-nums">{show}</span></span></Row>
);
const Part = ({ title, children }) => <div className="space-y-2"><p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>{title}</p>{children}</div>;

// Everything about how the pages look: never changes the text itself.
export default function BookDesignPanel({ ps, setPage, page, pageCount, selected, onSelect, meta, info, scope, onScope, chapterId, found }) {
  const book = bookOf(ps);
  const [picking, setPicking] = useState(''); // '' | bg | picture
  const set = (patch) => setPage((p) => ({ book: { ...(p.book || {}), ...(typeof patch === 'function' ? patch(p.book || {}) : patch) } }));
  const m = book.margins || { top: ps.margin, bottom: ps.margin, inside: ps.margin, outside: ps.margin };
  const pic = book.pictures.find((p) => p.id === selected);
  const setPic = (patch) => set({ pictures: book.pictures.map((p) => (p.id === selected ? { ...p, ...patch } : p)) });
  const ornaments = [['', 'None'], ...ORNAMENTS.map((o) => [o.id, o.label || { asterisks: 'Asterisks', stars: 'Stars', diamond: 'Diamond', leaf: 'Ivy leaf', asterism: 'Three stars' }[o.id]])];
  const [mine, setMine] = useState(null); // { look, kept }: the writer's own choices a look left alone
  const choose = (look, all = false) => { const { patch, kept } = applyLook(book, look, { all }); set(patch); setMine(kept.length ? { look, kept } : null); };
  const picked = (assets) => {
    const kind = picking;
    setPicking('');
    if (!assets.length) return;
    if (kind === 'bg') { set({ bg_url: assets[0].url }); return; }
    const made = assets.map((a, i) => ({ id: newId(), url: a.url, x: 0.35 + i * 0.03, y: 0.35 + i * 0.03, w: 0.3, rot: 0, opacity: 1, behind: true, wrap: true, on: 'page', page }));
    set({ pictures: [...book.pictures, ...made] });
    onSelect(made[made.length - 1].id);
  };
  // the same picture at the other corner of the page, turned to match
  const opposite = async () => {
    const got = await loadPicture(pic.url), geo = pageGeometry(ps);
    if (!got) return;
    const high = (pic.w * geo.W * got.h) / got.w / geo.H, copy = { ...pic, id: newId(), x: 1 - pic.x - pic.w, y: 1 - pic.y - high, rot: (pic.rot || 0) > 0 ? pic.rot - 180 : (pic.rot || 0) + 180 };
    set((b) => ({ pictures: [...(b.pictures || []), copy] }));
    onSelect(copy.id);
  };
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const upload = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    try {
      const assets = await Promise.all(files.map((f) => uploadToLibrary(f, meta)));
      const made = assets.map((a, i) => ({ id: newId(), url: a.url, x: 0.35 + i * 0.03, y: 0.35 + i * 0.03, w: 0.3, rot: 0, opacity: 1, behind: true, wrap: true, on: 'page', page }));
      set({ pictures: [...book.pictures, ...made] });
      onSelect(made[made.length - 1].id);
    } catch (err) {
      toast({ title: 'Couldn’t upload the picture', description: err.message, variant: 'destructive' });
    }
    setUploading(false);
  };
  const btn = 'flex w-full items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))]';

  return (
    <div className="space-y-5">
      <Part title="Ready-made looks">
        <div className="grid grid-cols-2 gap-1">{LOOKS.map((l) => <button key={l.id} type="button" onClick={() => choose(l)} aria-pressed={book.look === l.id} className="rounded-md border px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))]" style={{ ...fg, ...border }}>{l.label}</button>)}</div>
        {mine && mine.look.id === book.look && (
          <p className="text-[11px]" style={muted}>Your own {mine.kept.length > 1 ? `${mine.kept.slice(0, -1).join(', ')} and ${mine.kept.at(-1)}` : mine.kept[0]} stayed as you set {mine.kept.length > 1 || mine.kept[0].endsWith('s') ? 'them' : 'it'}.{' '}
            <button type="button" className="underline" onClick={() => choose(mine.look, true)}>Use everything from {mine.look.label}</button></p>
        )}
      </Part>
      <BookColours ps={ps} set={set} page={page} info={info} scope={scope} onScope={onScope} chapterId={chapterId} found={found} />
      <Part title="Book margins">
        {[['inside', 'Inside (binding)'], ['outside', 'Outside'], ['top', 'Top'], ['bottom', 'Bottom']].map(([k, l]) => (
          <Slide key={k} label={l} min={0.25} max={2} step={0.05} value={m[k]} show={`${+Number(m[k]).toFixed(2)} in`} onChange={(v) => set({ margins: { ...m, [k]: v } })} />
        ))}
        {book.margins && <button type="button" className="text-[11px] underline" style={muted} onClick={() => set({ margins: null })}>Use the page margin ({ps.margin} in) on every side</button>}
      </Part>
      <Part title="Paragraphs">
        <Tick label="Straight edges on both sides (justified)" checked={book.justify} onChange={(v) => set({ justify: v })} />
        <Tick label="Indent the first line" checked={book.indent} onChange={(v) => set({ indent: v })} />
        <ArtPick kind="ornament" label="Scene breaks (***)" value={book.scene_break} onChange={(v) => set({ scene_break: v })} options={[['', 'As typed'], ...ornaments.slice(1)]} />
        <Slide label="Ornament size" min={0.6} max={2.5} step={0.1} value={book.ornament_size} show={`${Math.round(book.ornament_size * 100)}%`} onChange={(v) => set({ ornament_size: v })} />
      </Part>
      <Part title="Chapters (Heading 1)">
        <Pick label="Start on" value={book.chapter_start} onChange={(v) => set({ chapter_start: v })} options={[['flow', 'The same page'], ['page', 'A new page'], ['right', 'A right-hand page']]} />
        <Tick label="Centre the title" checked={book.chapter_align === 'center'} onChange={(v) => set({ chapter_align: v ? 'center' : '' })} />
        <Pick label="Number over it" value={book.chapter_label} onChange={(v) => set({ chapter_label: v })} options={[['', 'None'], ['words', `${book.chapter_word} One`], ['digits', `${book.chapter_word} 1`], ['roman', `${book.chapter_word} I`], ['digit', 'Just 1']]} />
        {book.chapter_label && book.chapter_label !== 'digit' && <Row label="Words for them"><span className="flex w-36 gap-1">{[['chapter_word', 'Word for a chapter'], ['part_word', 'Word for a part']].map(([k, l]) => <input key={k} value={book[k]} aria-label={l} title={l} onChange={(e) => set({ [k]: e.target.value })} className="w-1/2 rounded-md border bg-transparent px-1.5 py-1 text-xs" style={{ ...fg, ...border }} />)}</span></Row>}
        <ArtPick kind="title" label="Title design" value={book.title_style} onChange={(v) => set({ title_style: v })} options={TITLES} />
        <ArtPick kind="ornament" label="Over the title" value={book.chapter_over} onChange={(v) => set({ chapter_over: v })} options={ornaments} />
        <ArtPick kind="ornament" label="Under the title" value={book.chapter_ornament} onChange={(v) => set({ chapter_ornament: v })} options={ornaments} />
        <ArtPick kind="ornament" label="Where it ends" value={book.chapter_end} onChange={(v) => set({ chapter_end: v })} options={ornaments} />
        <Tick label="Large first letter" checked={book.drop_cap} onChange={(v) => set({ drop_cap: v })} />
        {book.drop_cap && <>
          <ArtPick kind="cap" label="Its look" value={book.cap_style} onChange={(v) => set({ cap_style: v })} options={CAPS} />
          <Slide label="Its height" min={2} max={6} step={1} value={book.cap_lines} show={`${book.cap_lines} lines`} onChange={(v) => set({ cap_lines: v })} />
          <div className="text-[11px]" style={muted}>Its font<FontSelect value={book.cap_font} onChange={(v) => set({ cap_font: v || '' })} allowDefault="Same as headings" className="mt-0.5 text-xs" /></div>
        </>}
        <Tick label="First words in small capitals" checked={book.lead_in} onChange={(v) => set({ lead_in: v })} />
        <Slide label="Space above" min={0} max={0.5} step={0.02} value={book.chapter_space} show={`${Math.round(book.chapter_space * 100)}%`} onChange={(v) => set({ chapter_space: v })} />
        <Tick label="A page listing the chapters, at the front" checked={book.contents} onChange={(v) => set({ contents: v })} />
        {book.contents && <Row label="Its title"><input value={book.contents_title} onChange={(e) => set({ contents_title: e.target.value })} className="w-36 rounded-md border bg-transparent px-1.5 py-1 text-xs" style={{ ...fg, ...border }} /></Row>}
      </Part>
      <Part title="Top line and page numbers">
        <Row label="Author"><input value={book.author} onChange={(e) => set({ author: e.target.value })} className="w-36 rounded-md border bg-transparent px-1.5 py-1 text-xs" style={{ ...fg, ...border }} /></Row>
        {[['head_left', 'Left pages'], ['head_right', 'Right pages']].map(([k, l]) => (
          <React.Fragment key={k}>
            <Pick label={l} value={book[k]} onChange={(v) => set({ [k]: v })} options={[['', 'Nothing'], ['title', 'Title'], ['author', 'Author'], ['chapter', 'Chapter'], ['custom', 'My own words']]} />
            {book[k] === 'custom' && <Row label=""><input value={book[`${k}_text`]} aria-label={`Words on ${l.toLowerCase()}`} onChange={(e) => set({ [`${k}_text`]: e.target.value })} className="w-36 rounded-md border bg-transparent px-1.5 py-1 text-xs" style={{ ...fg, ...border }} /></Row>}
          </React.Fragment>
        ))}
        {(book.head_left || book.head_right) && <>
          <Pick label="Lettering" value={book.head_style} onChange={(v) => set({ head_style: v })} options={[['', 'Plain'], ['italic', 'Italic'], ['caps', 'Capitals']]} />
          <Tick label="A line under it" checked={book.head_rule} onChange={(v) => set({ head_rule: v })} />
        </>}
        <Pick label="Page numbers" value={book.num_pos} onChange={(v) => set({ num_pos: v })} options={[['', 'None'], ['bottom-center', 'Bottom, centred'], ['bottom-outside', 'Bottom, outside'], ['top-outside', 'Top, outside']]} />
        {book.num_pos && <Pick label="Style" value={book.num_style} onChange={(v) => set({ num_style: v })} options={NUMBERS} />}
        {(book.num_pos || book.head_left || book.head_right) && <Slide label="Size" min={0.55} max={1.3} step={0.01} value={book.head_size} show={`${Math.round(book.head_size * 100)}%`} onChange={(v) => set({ head_size: v })} />}
        {book.num_pos && <Row label="Page 1 is page"><input type="number" min="1" max={Math.max(1, pageCount)} value={book.num_from} onChange={(e) => set({ num_from: Math.max(1, Number(e.target.value) || 1) })} className="w-16 rounded-md border bg-transparent px-1.5 py-1 text-xs" style={{ ...fg, ...border }} /></Row>}
      </Part>
      <Part title="Decoration">
        <ArtPick kind="border" label="Border" value={book.border} onChange={(v) => set({ border: v })} options={BORDERS} />
        {book.border && <Slide label="From the edge" min={0.15} max={1} step={0.05} value={book.border_inset} show={`${book.border_inset} in`} onChange={(v) => set({ border_inset: v })} />}
        {book.border && <Slide label="Thickness" min={0.5} max={3} step={0.1} value={book.border_weight} show={`${Math.round(book.border_weight * 100)}%`} onChange={(v) => set({ border_weight: v })} />}
        {book.border && <Pick label="Show it on" value={book.border_on} onChange={(v) => set({ border_on: v })} options={[['', 'Every page'], ['opening', 'Chapter openings only'], ['text', 'All but openings']]} />}
        {book.border && book.border !== 'around' && <Tick label="Stops around pictures on the page" checked={book.border_break} onChange={(v) => set({ border_break: v })} />}
        {book.border && <Tick label="Text keeps clear of the border" checked={book.border_wrap} onChange={(v) => set({ border_wrap: v })} />}
        {book.border && (book.border_wrap || book.border_break || book.border === 'around') && <Slide label="Space beside it" min={0} max={36} step={1} value={book.border_gap} show={`${book.border_gap} pt`} onChange={(v) => set({ border_gap: v })} />}
        {book.border && (book.border === 'around' || book.border_break) && <>
          <p className="text-[11px]" style={muted}>{book.pictures.length ? 'The border follows the visible shape of each picture. A PNG with a see-through background works best.' : 'Add a picture to a page (below) and drag it onto the border: the border stops around its shape.'}</p>
        </>}
        {book.border && <Tick label="No border on the first page" checked={book.border_skip_first} onChange={(v) => set({ border_skip_first: v })} />}
        <ArtPick kind="paper" label="Paper" value={book.paper_look} onChange={(v) => set({ paper_look: v })} options={PAPERS} />
        <button type="button" className={btn} style={{ ...fg, ...border }} onClick={() => setPicking('bg')}><ImagePlus className="h-3.5 w-3.5" /> {book.bg_url ? 'Change the background picture' : 'Background picture'}</button>
        {book.bg_url && <Slide label="Strength" min={0.05} max={1} step={0.05} value={book.bg_opacity} show={`${Math.round(book.bg_opacity * 100)}%`} onChange={(v) => set({ bg_opacity: v })} />}
        {book.bg_url && <button type="button" className="text-[11px] underline" style={muted} onClick={() => set({ bg_url: '' })}>Remove the background picture</button>}
        <button type="button" className={btn} style={{ ...fg, ...border }} onClick={() => setPicking('picture')}><ImagePlus className="h-3.5 w-3.5" /> Add a picture to page {page + 1}</button>
        <button type="button" className={btn} style={{ ...fg, ...border }} disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Upload a picture to page {page + 1}</button>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={upload} />
        <p className="text-[11px]" style={muted}>Click a page to choose it, or drop picture files straight onto a page. Drag pictures to move them; click one for its size, and to have text go around its shape. Pictures added in Write move along with the text instead.</p>
        {pic && (
          <div className="space-y-2 rounded-md border p-2" style={border}>
            <p className="text-xs font-semibold" style={fg}>Selected picture</p>
            <Pick label="Show on" value={pic.on} onChange={(v) => setPic({ on: v, ...(v === 'page' ? { page } : {}) })} options={[['page', `Only page ${(pic.on === 'page' ? pic.page : page) + 1}`], ['left', 'All left pages'], ['right', 'All right pages'], ['all', 'Every page']]} />
            <Slide label="Size" min={0.03} max={1.6} step={0.01} value={pic.w} show={`${Math.round(pic.w * 100)}%`} onChange={(v) => setPic({ w: v })} />
            <Slide label="Turn" min={-180} max={180} step={1} value={pic.rot} show={`${pic.rot}°`} onChange={(v) => setPic({ rot: v })} />
            <Slide label="Strength" min={0.05} max={1} step={0.05} value={pic.opacity} show={`${Math.round(pic.opacity * 100)}%`} onChange={(v) => setPic({ opacity: v })} />
            <Tick label="Behind the text" checked={pic.behind} onChange={(v) => setPic({ behind: v })} />
            <Tick label="Text goes around its shape" checked={pic.wrap} onChange={(v) => setPic({ wrap: v })} />
            {pic.wrap && !book.border && <Slide label="Space around it" min={0} max={36} step={1} value={book.border_gap} show={`${book.border_gap} pt`} onChange={(v) => set({ border_gap: v })} />}
            <Tick label="Mirrored" checked={pic.flip} onChange={(v) => setPic({ flip: v })} />
            {book.border && (book.border === 'around' || book.border_break) && <Tick label="The border stops around it" checked={pic.cut !== false} onChange={(v) => setPic({ cut: v })} />}
            <button type="button" className={btn} style={{ ...fg, ...border }} onClick={opposite}><Copy className="h-3.5 w-3.5" /> Copy to the opposite corner</button>
            <button type="button" className={btn} style={{ ...fg, ...border }} onClick={() => { set({ pictures: book.pictures.filter((p) => p.id !== pic.id) }); onSelect(null); }}><Trash2 className="h-3.5 w-3.5" /> Remove from the pages</button>
          </div>
        )}
      </Part>
      <ImagePickerDialog open={!!picking} onClose={() => setPicking('')} onPick={picked} meta={meta} />
    </div>
  );
}