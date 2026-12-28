import { useCallback, useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { hold, letGo, touched, useSaver } from '@/lib/saveHub';
import { Misleads, Series, allSeries, clean, docsIn, ensureSeries, loadShelf, onPlans, readMislead, stored } from '@/lib/series/shelf';

const OF = { series: Series, mislead: Misleads };
const gone = (err) => (err?.status || err?.response?.status) === 404;

// The series, misleads and documents of a universe, changed at once on the page and saved shortly after.
export default function useSeriesShelf(universeId, { on = true } = {}) {
  const [shelf, setShelf] = useState(null), [error, setError] = useState(''), [trouble, setTrouble] = useState('');
  const now = useRef(null); now.current = shelf;
  const put = useCallback((fn) => { const next = fn(now.current); now.current = next; setShelf(next); }, []);
  const waiting = useRef(new Map()), out = useRef(new Set()), failed = useRef(false), timer = useRef(0), away = useRef(false);

  const load = useCallback(async () => {
    try {
      const s = await loadShelf(universeId), mine = (kind, r) => ({ ...r, ...waiting.current.get(`${kind}:${r.id}`)?.patch }); // (what is typed meanwhile stays)
      if (away.current) return;
      setError(''); put(() => ({ ...s, series: s.series.map((r) => mine('series', r)), misleads: s.misleads.map((r) => mine('mislead', r)) }));
    } catch (err) { console.error(err); setError('Your series could not be loaded. They are safe. Check your connection and try again.'); }
  }, [universeId, put]);
  useEffect(() => { if (on && universeId) { now.current = null; setShelf(null); load(); } }, [on, universeId, load]);

  const send = useCallback(async () => {
    clearTimeout(timer.current);
    const jobs = [...waiting.current]; waiting.current.clear();
    jobs.forEach(([k]) => out.current.add(k));
    let bad = false;
    await Promise.all(jobs.map(async ([key, { kind, id, patch }]) => {
      try { letGo(`${kind}:${id}`); await OF[kind].update(id, stored(patch)); setTrouble(''); } catch (err) {
        if (gone(err)) return;
        console.error(err); bad = true;
        if (err.tooLong) setTrouble(err.message);
        else if (away.current) { hold(`${kind}:${id}`, () => OF[kind].update(id, stored(patch))); return; }
        const newer = waiting.current.get(key); waiting.current.set(key, { kind, id, patch: { ...patch, ...newer?.patch } });
      } finally { out.current.delete(key); }
    }));
    failed.current = bad; touched();
    if (bad && !away.current) timer.current = setTimeout(send, 8000); // tried again by itself
  }, []);
  useEffect(() => (on ? onPlans(async () => { await send(); load(); }) : undefined), [on, send, load]);
  const later = useCallback((kind, id, patch) => {
    const key = `${kind}:${id}`; waiting.current.set(key, { kind, id, patch: { ...waiting.current.get(key)?.patch, ...patch } });
    clearTimeout(timer.current); timer.current = setTimeout(send, 700); touched();
  }, [send]);
  useSaver({ busy: () => waiting.current.size > 0 || out.current.size > 0, failed: () => failed.current, flush: send });
  useEffect(() => { away.current = false; return () => { away.current = true; send(); }; }, [send]);

  // A series that only documents name gets its record when something is first written about it.
  const seriesFor = useCallback(async (s) => {
    if (s.id) return s;
    const made = await ensureSeries(s);
    put((x) => ({ ...x, series: x.series.map((y) => (!y.id && clean(y.name) === clean(s.name) ? { ...made, ...Object.fromEntries(['plot', 'details', 'books'].filter((k) => y[k] !== s[k]).map((k) => [k, y[k]])) } : y)) }));
    return now.current.series.find((y) => y.id === made.id) || made;
  }, [put]);

  const changeSeries = useCallback(async (s, patch) => {
    const same = (y) => (s.id ? y.id === s.id : clean(y.name) === clean(s.name));
    put((x) => ({ ...x, series: x.series.map((y) => (same(y) ? { ...y, ...patch } : y)) }));
    const id = s.id || (await seriesFor(s)).id;
    const as = now.current.series.find((y) => y.id === id) || patch; // (more may have been typed while it was being made)
    later('series', id, Object.fromEntries(Object.keys(patch).map((k) => [k, as[k]])));
    return id;
  }, [put, later, seriesFor]);
  const addSeries = useCallback(async (name) => {
    const had = now.current.series.find((s) => clean(s.name).toLowerCase() === clean(name).toLowerCase()); if (had) return had;
    const made = await ensureSeries({ universe_id: universeId, name });
    put((x) => ({ ...x, series: allSeries([...x.series.filter((s) => s.id && s.id !== made.id), made], x.docs, universeId) }));
    return made;
  }, [put, universeId]);
  // The new name goes to its documents first: they belong to the series by it.
  const renameSeries = useCallback(async (s, name) => {
    const books = docsIn(s.name, now.current.docs);
    await Promise.all(books.map((d) => base44.entities.Document.update(d.id, { series: name })));
    const kept = await seriesFor(s); await Series.update(kept.id, { name });
    put((x) => ({ ...x, docs: x.docs.map((d) => (books.some((b) => b.id === d.id) ? { ...d, series: name } : d)), series: allSeries(x.series.filter((y) => y.id).map((y) => (y.id === kept.id ? { ...y, name } : y)), x.docs.map((d) => (books.some((b) => b.id === d.id) ? { ...d, series: name } : d)), universeId) }));
    return kept.id;
  }, [put, seriesFor, universeId]);
  // The plan goes; the books stay, in no series.
  const removeSeries = useCallback(async (s) => {
    const books = docsIn(s.name, now.current.docs), mine = now.current.misleads.filter((m) => s.id && m.series_id === s.id);
    await Promise.all(books.map((d) => base44.entities.Document.update(d.id, { series: '', series_number: null })));
    for (const m of mine) { waiting.current.delete(`mislead:${m.id}`); await Misleads.delete(m.id); }
    if (s.id) { waiting.current.delete(`series:${s.id}`); await Series.delete(s.id); }
    await load();
  }, [load]);

  const changeDoc = useCallback(async (id, patch) => {
    put((x) => ({ ...x, docs: x.docs.map((d) => (d.id === id ? { ...d, ...patch } : d)) }));
    await base44.entities.Document.update(id, patch);
  }, [put]);

  const changeMislead = useCallback((id, patch) => {
    put((x) => ({ ...x, misleads: x.misleads.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
    later('mislead', id, patch);
  }, [put, later]);
  const addMislead = useCallback(async (rec) => {
    const made = readMislead(await Misleads.create(stored({ universe_id: universeId, strength: 'even', ...rec })));
    put((x) => ({ ...x, misleads: [...x.misleads, made] }));
    return made;
  }, [put, universeId]);
  const removeMislead = useCallback(async (id) => {
    waiting.current.delete(`mislead:${id}`); await Misleads.delete(id);
    put((x) => ({ ...x, misleads: x.misleads.filter((m) => m.id !== id) }));
  }, [put]);

  return { shelf, now, error, trouble, load, changeSeries, addSeries, renameSeries, removeSeries, seriesFor, changeDoc, changeMislead, addMislead, removeMislead };
}
