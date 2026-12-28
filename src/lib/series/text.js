import { bookAt, bookName, clean, strengthOf } from '@/lib/series/shelf';
import { judge } from '@/lib/series/judge';

// Series and misleads in words, for the Lore Librarian. The false belief is always marked as false, so nothing takes it for lore.
const place = (books, key, chapter) => { const i = bookAt(books, key); return [i >= 0 && bookName(books[i], i), clean(chapter) && `“${clean(chapter)}”`].filter(Boolean).join(', '); };

export function misleadText(m, { books, series, titles = {} }) {
  const about = m.about.map((id) => titles[id]).filter(Boolean).join(', '), j = judge(m, books);
  return [
    'A planned mislead: the writer’s secret, not lore, and not to be found in any book.',
    series ? `Runs through the series: ${series.name}` : books[0] && `In the book: ${books[0].title}`,
    about && `About: ${about}`,
    `What readers should believe (it is NOT true): ${clean(m.assume) || '(not written down)'}`,
    `The truth: ${clean(m.truth) || '(not written down)'}`,
    place(books, m.plant_book, m.plant_chapter) && `Begins in: ${place(books, m.plant_book, m.plant_chapter)}`,
    `The truth comes out in: ${place(books, m.reveal_book, m.reveal_chapter) || '(not decided)'}`,
    `How noticeable it should be: ${strengthOf(m).label.toLowerCase()}`,
    clean(m.plan) && `The writer’s plan: ${clean(m.plan)}`,
    j.tone !== 'none' && `When last checked: ${j.label}. ${j.notes.map((n) => n.text).join(' ')}`,
  ].filter(Boolean).join('\n');
}

export const seriesText = (s, books) => [
  'The writer’s private plan for a series of books.',
  clean(s.plot) && `Overall plot:\n${clean(s.plot)}`,
  ...s.details.filter((d) => clean(d.text)).map((d) => `${clean(d.title) || 'Notes'}:\n${clean(d.text)}`),
  books.length && `Books:\n${books.map((b, i) => `- ${bookName(b, i)}${b.doc ? '' : ' (not written yet)'}${clean(b.plot) ? `. What happens: ${clean(b.plot)}` : ''}`).join('\n')}`,
].filter(Boolean).join('\n');
