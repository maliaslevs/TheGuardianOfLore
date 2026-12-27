import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Pencil } from 'lucide-react';

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// The whole of time on one long scroll, unrolled between two rollers. On a
// narrow screen it hangs down instead.
//   rows: [{ ev, date, local, place, color, era, cards }] in order · place: { i: event } where it was left · onPlace(place)
//   ref: { go(event), step(±1), ends(last) }
export default forwardRef(function TimeScroll({ rows, skin, box, place, onPlace, planet }, ref) {
  const paper = useRef(null), roll = useRef(null), tall = box.w < 760, first = useRef(place?.i), told = useRef(0);
  const parts = useMemo(() => { const out = []; let era = null, n = 0, col = 0; for (const r of rows) { const id = r.era?.id || ''; if (id && id !== era) { col += out.length ? 2 : 1; out.push({ k: 'era', id, era: r.era, col }); } // (room for the words of the event before it)
    if (id) era = id; out.push({ k: 'event', id: r.ev.id, r, above: n++ % 2 === 0, col: ++col }); } return out; }, [rows]);
  const eras = useMemo(() => parts.filter((p) => p.k === 'era').map((p) => p.era).filter((e, i, l) => l.findIndex((x) => x.id === e.id) === i), [parts]);
  const find = (id) => paper.current?.querySelector(`[data-part="${CSS.escape(id)}"]`), smooth = () => (calm() ? 'auto' : 'smooth');
  const spot = (el) => (el.querySelector('.ts-dot') || el).getBoundingClientRect(); // (an event is only its parts: it has no size of its own)
  const go = (id, how = smooth()) => { const el = find(id), p = paper.current; if (!el) return false; const a = spot(el), b = p.getBoundingClientRect(); p.scrollBy({ left: tall ? 0 : a.left + a.width / 2 - b.left - b.width / 2, top: tall ? a.top - b.top - 40 : 0, behavior: how }); return true; };
  useImperativeHandle(ref, () => ({ go: (id) => { const ok = go(id), at = find(id), el = at?.querySelector('article') || at; if (el) { el.classList.remove('ib-lit'); void el.offsetWidth; el.classList.add('ib-lit'); setTimeout(() => el.classList.remove('ib-lit'), 2600); } return ok; }, step: (by) => { const p = paper.current, d = by * (tall ? p.clientHeight : p.clientWidth) * 0.7; p.scrollBy({ [tall ? 'top' : 'left']: d, behavior: smooth() }); }, ends: (last) => paper.current.scrollTo({ [tall ? 'top' : 'left']: last ? 1e7 : 0, behavior: smooth() }) }));
  useEffect(() => { if (first.current) go(first.current, 'auto'); first.current = null; paper.current?.focus({ preventScroll: true }); }, [tall]); // eslint-disable-line
  useEffect(() => { // the wheel runs along it
    const p = paper.current; if (!p || tall) return undefined; const wheel = (e) => { if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return; e.preventDefault(); p.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1); };
    p.addEventListener('wheel', wheel, { passive: false }); return () => p.removeEventListener('wheel', wheel);
  }, [tall]);
  const moved = () => { const p = paper.current; roll.current?.style.setProperty('--roll', `${-(tall ? p.scrollTop : p.scrollLeft)}px`); clearTimeout(told.current); told.current = setTimeout(() => { const b = p.getBoundingClientRect(), mid = tall ? b.top + 60 : b.left + b.width / 2; let best = null, near = 1e9; p.querySelectorAll('[data-part]').forEach((el) => { const r = spot(el), d = Math.abs((tall ? r.top : r.left + r.width / 2) - mid); if (d < near) { near = d; best = el.dataset.part; } }); if (best) onPlace?.({ i: best }); }, 140); };
  useEffect(() => () => clearTimeout(told.current), []);
  return (
    <div className={`ts ts-${skin.material} ${tall ? 'ts-tall' : ''}`} ref={roll}>
      <div className="ts-roller ts-a" aria-hidden="true" />
      <div ref={paper} className="ts-paper" tabIndex={0} role="region" aria-label="Every event in order. Use the arrow keys to move along the scroll." onScroll={moved}>
        <ol className={rows.length > 260 ? 'ts-many' : ''}>
          {parts.map((p, i) => (p.k === 'era' ? (
            <li key={`era:${p.id}:${i}`} data-part={`era:${p.id}`} className="ts-era" style={{ '--c': p.era.color || skin.main, gridColumn: p.col }}><h2>{p.era.name}</h2>{p.era.abbreviation && <p>{p.era.abbreviation}</p>}</li>
          ) : (
            <li key={p.id} data-part={p.id} className={`ts-event ${p.above ? 'ts-up' : 'ts-down'}`} style={{ '--c': p.r.color || skin.main }}>
              <i className="ts-dot" aria-hidden="true" style={{ gridColumn: p.col }} />
              <article style={{ gridColumn: p.col }}><p className="ts-date">{p.r.date}</p><h3>{p.r.ev.title || 'An event'}<a className="ib-pencil" href={`${p.r.ev.world_id ? `/world/${p.r.ev.world_id}` : `/universe/${p.r.ev.universe_id}`}/timeline?event=${p.id}`} aria-label={`Edit ${p.r.ev.title || 'this event'}`} title="Edit this event"><Pencil aria-hidden="true" /></a></h3>
                {(p.r.local || p.r.place !== planet) && <p className="ts-local">{[p.r.local, p.r.place !== planet && !p.r.local.includes(p.r.place) && p.r.place].filter(Boolean).join(' · ')}</p>}
                {p.r.ev.description && <p className="ts-said">{p.r.ev.description}</p>}
                {p.r.cards.length > 0 && <p className="ts-cards">{p.r.cards.slice(0, 6).map((c, k) => <React.Fragment key={c.id}>{k > 0 && ', '}<a href={`/world/${c.world_id}/lore/${c.id}`}>{c.title}</a></React.Fragment>)}</p>}
              </article>
            </li>
          )))}
        </ol>
      </div>
      <div className="ts-roller ts-b" aria-hidden="true" />
      {eras.length > 1 && <nav className="ts-eras" aria-label="Go to an era">{eras.map((x) => <button key={x.id} type="button" className="ib-tool" onClick={() => go(`era:${x.id}`)}><i style={{ background: x.color || skin.main }} aria-hidden="true" />{x.name}</button>)}</nav>}
    </div>
  );
});
