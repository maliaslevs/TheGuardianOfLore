import LoadingTale from '@/components/LoadingTale';
import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, ExternalLink, FileQuestion, Globe2, Library, Pencil, Plus, Trash2, VenetianMask, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import BackLink from '@/components/BackLink';
import LoreLibrarian from '@/components/LoreLibrarian';
import SaveButton from '@/components/SaveButton';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import { RailChoice, RailHeading } from '@/components/AppRail';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import MisleadsBoard from '@/components/series/MisleadsBoard';
import { Grow, field, line, muted } from '@/components/series/MisleadCard';
import useSeriesShelf from '@/hooks/useSeriesShelf';
import { bookAt, booksOf, clean, isBook, misleadsOf, newKey, single } from '@/lib/series/shelf';
import { useAIEnabled } from '@/lib/aiSettings';
import { applyUniverseTheme } from '@/lib/applyWorldTheme';
import { confirmDelete, confirmDialog, promptDialog } from '@/lib/dialogs';
import { usePageLabel } from '@/lib/navHistory';
import { useTheme } from '@/lib/ThemeContext';

const fg = { color: 'hsl(var(--foreground))' }, panel = { ...line, background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' };
const TABS = [['plot', 'The plot'], ['books', 'Books'], ['misleads', 'Misleads']];
const oops = (what) => (err) => { console.error(err); toast({ title: what, description: err?.message && err.tooLong ? err.message : 'Please try again.', variant: 'destructive' }); };

function Plot({ series, change }) {
  const sections = series.details, set = (list) => change({ details: list });
  return (
    <div className="space-y-5">
      <section className="rounded-xl border p-5" style={panel}>
        <h2 className="mb-1 font-semibold">The overall plot</h2>
        <p className="mb-2 text-xs" style={muted}>The whole story from the first book to the last: what it is about, how it turns, and how it ends.</p>
        <Grow aria-label="The overall plot" rows={8} value={series.plot || ''} onChange={(plot) => change({ plot })} placeholder="Write as much or as little as you like. The Librarian reads it when you ask about your books." />
      </section>
      {sections.map((s, i) => (
        <section key={s.id} className="rounded-xl border p-5" style={panel}>
          <div className="mb-2 flex items-center gap-2">
            <input aria-label="Section title" value={s.title} onChange={(e) => set(sections.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)))} placeholder="Section title" className="min-w-0 flex-1 bg-transparent font-semibold outline-none" />
            {i > 0 && <button type="button" onClick={() => { const l = [...sections]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; set(l); }} className="text-xs hover:underline" style={muted}>Move up</button>}
            <button type="button" aria-label={`Delete the section ${s.title}`} onClick={async () => { if (!clean(s.text) || await confirmDelete(`“${s.title || 'this section'}”`, 'Its text goes with it. This can’t be undone.')) set(sections.filter((x) => x.id !== s.id)); }} className="rounded p-1 hover:opacity-70" style={muted}><Trash2 className="h-4 w-4" /></button>
          </div>
          <Grow aria-label={s.title || 'Section'} rows={3} value={s.text} onChange={(text) => set(sections.map((x) => (x.id === s.id ? { ...x, text } : x)))} />
        </section>
      ))}
      <Button variant="outline" className="gap-2" onClick={() => set([...sections, { id: newKey(), title: '', text: '' }])}><Plus className="h-4 w-4" /> Add a section</Button>
    </div>
  );
}

function Books({ series, books, api, misleads, onMislead }) {
  const { docs } = api.shelf, free = docs.filter((d) => isBook(d) && !clean(d.series)).sort((a, b) => clean(a.title).localeCompare(clean(b.title), undefined, { numeric: true }));
  const next = Math.max(0, ...books.map((b) => b.number || 0), books.some((b) => b.number == null) ? books.length : 0) + 1;
  // what is planned for one book, kept with the series
  const keep = (b, patch) => {
    const now = api.now.current.series.find((s) => clean(s.name) === clean(series.name)), kept = now?.books || [], at = kept.findIndex((x) => x.key === b.key), was = at >= 0 ? kept[at] : { key: b.key, doc: b.doc?.id || '', number: b.number, title: b.title, plot: b.plot }, one = { ...was, ...patch };
    return api.changeSeries(now || series, { books: at >= 0 ? kept.map((x, i) => (i === at ? one : x)) : [...kept, one] });
  };
  const number = (b, v) => { const n = v === '' || !Number.isFinite(+v) ? null : +v; if (b.doc) api.changeDoc(b.doc.id, { series_number: n }).catch(oops('The number could not be saved')); else keep(b, { number: n }); };
  const join = async (id, b = null) => {
    const d = docs.find((x) => x.id === id); if (!d) return;
    try { if (b) await keep(b, { doc: id, title: d.title || b.title }); await api.changeDoc(id, { series: series.name, series_number: b?.number ?? next }); } catch (err) { oops('That book could not be added')(err); }
  };
  const leave = async (b) => {
    if (b.doc) { if (await confirmDialog({ title: `Take “${b.title}” out of the series?`, message: 'The book itself stays in your documents.', confirmLabel: 'Take it out' })) await api.changeDoc(b.doc.id, { series: '', series_number: null }).catch(oops('That could not be saved')); return; }
    if (clean(b.plot) && !(await confirmDelete(`“${b.title}”`, 'What you planned for this book goes with it. This can’t be undone.'))) return;
    api.changeSeries(series, { books: series.books.filter((x) => x.key !== b.key) });
  };
  const pick = (label, b) => free.length > 0 && (
    <select aria-label={label} value="" onChange={(e) => join(e.target.value, b)} className="max-w-[16rem] rounded-md border px-2 py-1.5 text-sm" style={field}>
      <option value="">{label}</option>{free.map((d) => <option key={d.id} value={d.id}>{d.title || 'Untitled'}</option>)}
    </select>
  );
  return (
    <div className="space-y-4">
      {books.length === 0 && <p className="text-sm" style={muted}>No books yet. Add documents you have written, or books you only have in mind.</p>}
      {books.map((b, i) => {
        const here = misleads.map((m) => [m, bookAt(books, m.reveal_book) === i ? 'the truth comes out' : bookAt(books, m.plant_book) === i ? 'begins' : bookAt(books, m.plant_book) >= 0 && bookAt(books, m.plant_book) < i && bookAt(books, m.reveal_book) > i ? 'is kept up' : '']).filter(([, w]) => w);
        return (
          <section key={b.key} data-book={b.title} className="flex gap-4 rounded-xl border p-4" style={panel}>
            <div className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded border" style={{ ...line, background: 'hsl(var(--muted))' }}>
              {b.doc?.cover_url || b.doc?.thumbnail_url ? <img src={b.doc.cover_url || b.doc.thumbnail_url} alt="" className="h-full w-full object-cover" /> : b.doc ? <BookOpen className="h-6 w-6 opacity-40" /> : <FileQuestion className="h-6 w-6 opacity-40" />}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1 text-xs" style={muted}>Book <input aria-label={`Number of ${b.title}`} type="number" min={0} step="any" defaultValue={b.number ?? ''} key={b.number ?? ''} onBlur={(e) => { if (e.target.value !== String(b.number ?? '')) number(b, e.target.value); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="w-14 rounded-md border px-1.5 py-1 text-sm" style={field} /></label>
                {b.doc ? <Link to={`/world/${b.doc.world_id}/documents/${b.doc.id}`} className="flex min-w-0 items-center gap-1.5 truncate font-semibold hover:underline">{b.title} <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" /></Link>
                  : <input aria-label="Title of the planned book" value={b.title} onChange={(e) => keep(b, { title: e.target.value })} className="min-w-0 flex-1 rounded-md border px-2 py-1 font-semibold" style={field} />}
                <button type="button" onClick={() => leave(b)} aria-label={b.doc ? `Take ${b.title} out of the series` : `Remove ${b.title}`} title={b.doc ? 'Take it out of the series' : 'Remove this planned book'} className="ml-auto rounded p-1 hover:opacity-70" style={muted}><X className="h-4 w-4" /></button>
              </div>
              <Grow aria-label={`What happens in ${b.title}`} rows={3} value={b.plot} onChange={(plot) => keep(b, { plot })} placeholder="What happens in this book?" />
              {!b.doc && <div className="flex flex-wrap items-center gap-2 text-xs" style={muted}>Not written yet. {pick('It is this document…', b)}</div>}
              {here.length > 0 && <p className="text-xs" style={muted}>{here.map(([m, w], k) => <React.Fragment key={m.id}>{k > 0 && ' · '}<button type="button" onClick={onMislead} className="underline">{m.title || 'Unnamed mislead'}</button> {w}</React.Fragment>)}</p>}
            </div>
          </section>
        );
      })}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" className="gap-2" onClick={() => api.changeSeries(series, { books: [...(series.books || []), { key: newKey(), doc: '', number: next, title: `Untitled book ${next}`, plot: '' }] })}><Plus className="h-4 w-4" /> Plan a new book</Button>
        {pick('Add a document you have…')}
      </div>
    </div>
  );
}

// A universe's series of books: the overall plot, what happens in each book, and the misleads that run through them.
export default function SeriesPage() {
  const { id } = useParams(), themeApi = useTheme(), aiEnabled = useAIEnabled(), [params, setParams] = useSearchParams();
  const [universe, setUniverse] = useState(null), api = useSeriesShelf(id), { shelf } = api;
  usePageLabel('Series & misleads');
  useEffect(() => { base44.entities.Universe.get(id).then((u) => { setUniverse(u); applyUniverseTheme(themeApi, u); }, console.error); }, [id]); // eslint-disable-line
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'plot';
  const go = (at, t = tab) => setParams({ ...at, tab: t }, { replace: true }), at = (s) => (s.id ? { s: s.id } : { name: s.name });

  if (api.error && !shelf) return <div className="flex h-screen flex-col items-center justify-center gap-3" style={fg}><p>{api.error}</p><Button onClick={api.load}>Try again</Button></div>;
  if (!shelf) return <div className="flex h-screen items-center justify-center"><LoadingTale /></div>;

  // single books that have misleads of their own, and misleads whose book or series is gone
  const kept = new Set(shelf.series.filter((s) => s.id).map((s) => s.id)), alone = shelf.misleads.filter((m) => !kept.has(m.series_id));
  const asked = shelf.docs.find((d) => d.id === params.get('book')), books1 = [...new Map([...(asked && !clean(asked.series) ? [asked] : []), ...alone.map((m) => shelf.docs.find((d) => d.id === m.document_id)).filter((d) => d && !clean(d.series))].map((d) => [d.id, d])).values()];
  const lost = alone.filter((m) => !shelf.docs.some((d) => d.id === m.document_id)), wantLost = params.get('lost') && lost.length > 0;
  const series = wantLost ? null : shelf.series.find((s) => (params.get('s') ? s.id === params.get('s') : params.get('name') ? s.name === params.get('name') : asked && clean(asked.series) && clean(s.name) === clean(asked.series))) || (!asked && shelf.series[0]) || null;
  const book = !wantLost && !series ? asked || books1[0] || null : null, books = series ? booksOf(series, shelf.docs) : book ? single(book) : [];
  const scope = { series, books, universeId: id, ...(wantLost ? { lost } : {}) }, misleads = series || book ? misleadsOf(scope, shelf.misleads) : [];
  const change = (patch) => api.changeSeries(series, patch).then((sid) => { if (!series.id) go({ s: sid }); }).catch(oops('That could not be saved'));

  const add = async () => {
    const name = await promptDialog({ title: 'New series', message: 'What is it called? You can change this later.', placeholder: 'Name of the series', confirmLabel: 'Make it' });
    if (!clean(name)) return;
    try { go(at(await api.addSeries(clean(name))), 'plot'); } catch (err) { oops('The series could not be made')(err); }
  };
  const rename = async () => {
    const name = clean(await promptDialog({ title: 'Rename the series', message: 'Its books are renamed with it.', defaultValue: series.name, confirmLabel: 'Rename' }));
    if (!name || name === series.name) return;
    if (shelf.series.some((s) => s !== series && clean(s.name).toLowerCase() === name.toLowerCase())) { toast({ title: `There is already a series called “${name}”`, variant: 'destructive' }); return; }
    try { go({ s: await api.renameSeries(series, name) }); } catch (err) { oops('It could not be renamed')(err); }
  };
  const remove = async () => {
    if (!(await confirmDelete(`the series “${series.name}”`, `Its plot, notes and ${misleads.length ? `${misleads.length} mislead${misleads.length === 1 ? '' : 's'}` : 'plans'} are deleted. ${books.some((b) => b.doc) ? 'The books stay in your documents, without a series. ' : ''}This can’t be undone.`))) return;
    try { await api.removeSeries(series); go({}); } catch (err) { oops('It could not be deleted')(err); }
  };
  const move = (m) => (
    <select aria-label="Move it to" value="" onChange={(e) => { const [k, v] = e.target.value.split(':'); if (v) api.changeMislead(m.id, { series_id: k === 's' ? v : '', document_id: k === 'd' ? v : '', plant_book: '', plant_chapter: '', reveal_book: '', reveal_chapter: '', check: { books: {} } }); }} className="max-w-[16rem] rounded-md border px-2 py-1.5 text-xs" style={field}>
      <option value="">Move it to…</option>
      {shelf.series.filter((s) => s.id).map((s) => <option key={s.id} value={`s:${s.id}`}>The series {s.name}</option>)}
      {shelf.docs.filter((d) => isBook(d) && !clean(d.series)).map((d) => <option key={d.id} value={`d:${d.id}`}>{d.title || 'Untitled'}</option>)}
    </select>
  );

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200" style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}><Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} /></div>
          <span className="text-lg font-bold" style={fg}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div><BackLink fallback={`/universe/${id}/home`} fallbackLabel={universe?.name || 'Universe'} /><h2 className="mt-1 font-bold" style={fg}>Series & misleads</h2></div>
          <div><RailHeading>Series</RailHeading>
            <div className="space-y-1">{shelf.series.map((s) => <RailChoice key={s.id || s.name} icon={Library} label={s.name} active={s === series} onClick={() => go(at(s))} count={booksOf(s, shelf.docs).length} />)}</div>
            <button type="button" onClick={add} className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}><Plus className="h-4 w-4 opacity-70" /> New series</button></div>
          {books1.length > 0 && <div><RailHeading>Single books</RailHeading><div className="space-y-1">{books1.map((d) => <RailChoice key={d.id} icon={BookOpen} label={d.title || 'Untitled'} active={book?.id === d.id} onClick={() => go({ book: d.id }, 'misleads')} count={alone.filter((m) => m.document_id === d.id).length} />)}</div></div>}
          {lost.length > 0 && <div><RailHeading>Their book is gone</RailHeading><RailChoice icon={VenetianMask} label="Misleads without a book" active={!!wantLost} onClick={() => go({ lost: '1' }, 'misleads')} count={lost.length} /></div>}
        </div>
        <SidebarRailToggle />
      </aside>
      <main className="ml-60 min-w-0 flex-1">
        <div className="mx-auto max-w-5xl p-4 sm:p-8">
          <header className="mb-6 flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider" style={muted}>{series ? 'Series' : book ? 'Book' : 'Series & misleads'}</p>
              <h1 className="flex items-center gap-2 text-3xl font-bold" style={fg}><span className="min-w-0 break-words">{series?.name || book?.title || (wantLost ? 'Misleads without a book' : 'No series yet')}</span>
                {series && <button type="button" onClick={rename} aria-label="Rename the series" className="rounded p-1 opacity-60 hover:opacity-100"><Pencil className="h-4 w-4" /></button>}</h1>
              {series && <p className="text-sm" style={muted}>{books.length} book{books.length === 1 ? '' : 's'} · {misleads.length} mislead{misleads.length === 1 ? '' : 's'} · private: none of this is ever in a book</p>}
              {book && <p className="text-sm" style={muted}>This book is in no series. To plan its plot across several books, <button type="button" onClick={add} className="underline">make a series</button> and add it there.</p>}
            </div>
            {aiEnabled && <LoreLibrarian universeId={id} worldName="" buttonLabel="Ask the Librarian" focusKeys={series ? [`series:${series.id || series.name}`] : book ? [`document:${book.id}`] : []} focusLabel={series ? `the plan of the series “${series.name}”` : ''} />}
            <SaveButton className="flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium hover:bg-[hsl(var(--muted))]" style={{ ...line, ...fg, background: 'hsl(var(--popover))' }} />
            {series && <button type="button" onClick={remove} aria-label="Delete the series" title="Delete the series" className="rounded-lg border p-2 hover:bg-[hsl(var(--muted))]" style={{ ...line, color: 'hsl(var(--destructive))', background: 'hsl(var(--popover))' }}><Trash2 className="h-3.5 w-3.5" /></button>}
          </header>
          {api.trouble && <p role="alert" className="mb-4 text-sm" style={{ color: 'hsl(var(--destructive))' }}>{api.trouble}</p>}
          {series && (
            <div className="mb-6 flex flex-wrap gap-1" role="tablist">{TABS.map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(at(series), k)} className="rounded-lg px-4 py-2 text-sm font-medium" style={tab === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', ...muted }}>{label}{k === 'misleads' && misleads.length ? ` (${misleads.length})` : ''}</button>
            ))}</div>
          )}
          {!series && !book && !wantLost && (
            <div className="rounded-2xl border-2 border-dashed px-6 py-16 text-center" style={line}>
              <Library className="mx-auto mb-3 h-12 w-12 opacity-30" style={fg} />
              <p className="mx-auto mb-4 max-w-md text-sm" style={muted}>Plan a whole series in one place: the overall plot, what happens in each book, and the misleads you plant for your readers, tracked until the book where the truth comes out.</p>
              <Button className="gap-2" onClick={add}><Plus className="h-4 w-4" /> New series</Button>
            </div>
          )}
          {series && tab === 'plot' && <Plot key={series.name} series={series} change={change} />}
          {series && tab === 'books' && <Books series={series} books={books} api={api} misleads={misleads} onMislead={() => go(at(series), 'misleads')} />}
          {((series && tab === 'misleads') || book || wantLost) && <MisleadsBoard key={series ? series.name : book?.id || 'lost'} scope={scope} api={api} places={wantLost ? move : null} />}
        </div>
      </main>
    </div>
  );
}
