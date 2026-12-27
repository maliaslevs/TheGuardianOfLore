import React, { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { curlLeaf, run, slideLeaf } from '@/lib/room/inside/leaf';
import { RIBBONS, foldRows, layPages, numberOf, pageOf, placeAt, spreadAt, stepFrom, tabsOf } from '@/lib/room/inside/pages';
import { sound } from '@/lib/room/use/sounds';

const GAP = 40, SMOOTH = 34, // (milliseconds spent on measuring at a time)
  CONTENTS = '__contents', measured = new Map(); // measured: how many pages each thing took, kept while the app is open
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// How big a page is in the space there is: one page on a narrow screen, two on a wide one.
export function pageSize({ w, h, aspect: own, side = 74 }) {
  const single = w < 760 || w / h < 0.98 || own > 1.12, room = w - (single && w < 760 ? 14 : side * 2), tall = h - 64, aspect = own || (single ? Math.max(0.56, Math.min(0.74, room / tall)) : 0.74), H0 = Math.min(tall, 1040, (single ? room : room / 2) / aspect), W = Math.round(Math.min(H0 * aspect, single ? 760 : 700)), H = Math.round(W / aspect);
  const px = Math.round(W * (w < 760 ? 0.065 : 0.1)), top = Math.round(H * 0.075), foot = Math.round(H * 0.075);
  return { single, W, H, px, top, cw: W - px * 2, ch: H - top - foot, type: Math.max(13, Math.min(17.5, W / 31)) };
}

// Things are measured unseen, a few at a time, so opening a long book never holds anything up.
function Measure({ keys, S, draw, onDone }) {
  const box = useRef(null);
  useLayoutEffect(() => {
    const out = {}; for (const el of box.current.children) { const at = (m) => Math.max(0, Math.floor((m.offsetLeft + 2) / (S.cw + GAP))), marks = {}; el.querySelectorAll('[data-mark]').forEach((m) => { marks[m.dataset.mark] = at(m); }); out[el.dataset.key] = { n: Math.max(1, Math.round((el.scrollWidth + GAP) / (S.cw + GAP))), marks }; }
    onDone(out);
  }, [keys]); // eslint-disable-line
  return <div ref={box} aria-hidden="true" inert="" className="ib-measure">{keys.map((k) => <div key={k} data-key={k} className="ib-flow" style={{ width: S.cw, height: S.ch, columnWidth: S.cw, columnGap: GAP }}>{draw(k)}</div>)}</div>;
}

// One page: a window onto the columns its text runs in, or a page drawn as a picture.
const Page = memo(function Page({ p, x, S, side, shown, quiet, body, paint, version, number, head, plain, ruled, left, words, bare }) {
  const box = useRef(null), canvas = useRef(null);
  useEffect(() => { // only what can be seen on this page can be reached with the keyboard
    if (!shown || !box.current || x.k === 'end') return; const w = box.current.querySelector('.ib-window'); if (!w) return;
    const { left: l, right: r } = w.getBoundingClientRect(); w.querySelectorAll('a[href], button').forEach((e) => { const q = e.getBoundingClientRect(), mid = (q.left + q.right) / 2; e.tabIndex = mid > l && mid < r ? 0 : -1; });
  }, [shown, version, x.c, body]); // eslint-disable-line
  useEffect(() => { if (!paint || !canvas.current) return undefined; let on = true; const c = canvas.current; Promise.resolve(paint(c, S, () => on, x.c || 0)).catch((err) => console.error('This page could not be drawn', err)); return () => { on = false; }; }, [paint, S.W, S.H]); // eslint-disable-line
  return (
    <section ref={box} data-page={p} className={`ib-page ib-${side} ${plain ? 'ib-plain' : ''} ${ruled ? 'ib-ruled' : ''}`} style={{ left, width: S.W, height: S.H, visibility: shown ? 'visible' : 'hidden' }} aria-hidden={!shown || quiet || undefined} inert={shown ? undefined : ''}>
      {paint ? <><canvas ref={canvas} className={`ib-canvas ${bare ? 'ib-bare' : ''}`} role="img" aria-label={`Page ${number ?? ''}`} />{words && <p className="ib-live">{words}</p>}</> : body && <>
        {head && <p className="ib-head" aria-hidden="true" style={{ top: S.top * 0.42, left: S.px, right: S.px }}>{head}</p>}
        <div className="ib-window" style={{ left: S.px, top: S.top, width: S.cw, height: S.ch }}><div className="ib-flow" style={{ width: S.cw, height: S.ch, columnWidth: S.cw, columnGap: GAP, left: -(x.c || 0) * (S.cw + GAP) }}>{body}</div></div>
        {number !== null && <p className="ib-number" aria-hidden="true">{number}</p>}
      </>}
      <span className="ib-shade" />
    </section>
  );
});

// An open book, whose pages turn.
//   book: { id, title, subtitle, note, items, head (its own title page), list (a contents page), aspect, ruled, plain }
//   an item: { key, title, note, level, tabs, version, body() } or { …, count, paint(canvas, size, stillWanted) } for pages drawn as pictures
//   place: where to open it · mine: { ribbons } · onPlace(place, titles) after each turn · onRibbon(ribbon) · dress: what else changes how much fits on a page
//   ref: { step(±1), go(key, mark), contents(), ends(last), places() }
export default forwardRef(function Book({ book, skin, box, scale = 1, dress = '', place, mine, onPlace, onRibbon, onCut, children }, ref) {
  const S = useMemo(() => { const s = pageSize({ ...box, aspect: book.aspect }); return { ...s, type: Math.round(s.type * skin.size * scale * 10) / 10 }; }, [box, book.aspect, skin.size, scale]);
  const { items } = book, rows = useMemo(() => book.toc || foldRows(items), [book.toc, items]), head = book.head !== false, listed = book.list !== false && rows.length > 1, sizeKey = `${book.id}|${S.cw}x${S.ch}|${S.type}|${skin.titles}|${skin.words}|${dress}`;
  const nameOf = (it) => `${sizeKey}|${it.key}|${it.version || ''}`, rowsKey = `${sizeKey}|${CONTENTS}|${rows.length}|${mine?.ribbons?.length || 0}`;
  const [turn, setTurn] = useState(0), [counts, setCounts] = useState(null), [asked, setAsked] = useState(false); // counts: { key: { n, marks } } once enough is known
  const got = useCallback((it) => (it.paint ? { n: it.count || 1 } : measured.get(nameOf(it))), [sizeKey]); // eslint-disable-line
  const missing = useMemo(() => { const m = items.filter((it) => !got(it)).map((it) => it.key); if (listed && !measured.has(rowsKey)) m.unshift(CONTENTS); return m; }, [items, got, listed, rowsKey, turn]); // eslint-disable-line
  const pace = useRef({ n: 6, t: 0 }), batch = useMemo(() => { pace.current.t = performance.now(); return missing.slice(0, pace.current.n); }, [missing]), byKey = useMemo(() => new Map(items.map((it) => [it.key, it])), [items]);
  useEffect(() => { setAsked(false); const t = setTimeout(() => setAsked(true), 900); return () => clearTimeout(t); }, [sizeKey, items]);
  const known = !missing.length, opened = known || asked;
  useEffect(() => { if (opened) setCounts({ all: known, contents: listed ? measured.get(rowsKey)?.n || Math.max(1, Math.ceil(rows.length / 24)) : 0, of: Object.fromEntries(items.map((it) => [it.key, got(it)])) }); }, [opened, known, items, sizeKey]); // eslint-disable-line
  const tell = (out) => { const q = pace.current, took = performance.now() - q.t; q.n = Math.max(1, Math.min(24, Math.round(q.n * Math.max(0.3, Math.min(2, SMOOTH / Math.max(1, took)))))); for (const [k, v] of Object.entries(out)) measured.set(k === CONTENTS ? rowsKey : nameOf(byKey.get(k)), v); if (measured.size > 20000) measured.clear(); setTimeout(() => setTurn((t) => t + 1), 0); };

  // ── the pages, and which are open ──
  const list = useMemo(() => (counts ? items.map((it) => ({ ...it, count: counts.of[it.key]?.n || 1 })) : []), [counts, items]);
  const laid = useMemo(() => (counts ? layPages(list, { single: S.single, head, contents: counts.contents, right: !head }) : null), [list, counts, S.single, head]), total = laid?.list.length || 0;
  const [at, setAt] = useState(0), [next, setNext] = useState(null), where = useRef(place || null), going = useRef(null), host = useRef(null), stage = useRef(null), live = useRef({}); live.current = { at, laid, list, total, S };
  useLayoutEffect(() => { if (!laid) return; going.current?.drop(); const p = pageOf(laid, list, where.current); setNext(null); setAt(spreadAt(p ?? 0, laid.list.length, S.single)); }, [laid]); // eslint-disable-line
  const titlesAt = (a) => [...new Set((S.single ? [a] : [a, a + 1]).map((p) => laid?.list[p]).filter(Boolean).map((x) => (x.k === 'item' ? list[x.i].title : x.k === 'contents' ? 'Contents' : x.k === 'title' ? 'Title page' : '')).filter(Boolean))];
  const placesAt = (a) => (S.single ? [a] : [a, a + 1]).filter((p) => laid?.list[p] && laid.list[p].k !== 'end').map((p) => placeAt(laid.list, list, p));
  useEffect(() => { if (!laid) return; const ps = placesAt(at); if (!ps.length) return; const was = where.current, lands = was && pageOf(laid, list, was); if (lands === null || !was || spreadAt(lands, total, S.single) !== at) where.current = ps[0]; onPlace?.(where.current, titlesAt(at), { at, total, keys: [...new Set(ps.map((x) => x.i).filter(Boolean))] }); }, [at, laid]); // eslint-disable-line

  // ── turning ──
  const slides = skin.material === 'stone' || skin.material === 'light';
  const lift = (to) => { // both spreads are on the page; the leaf between them is made from copies
    const { at: from, S: Z, laid: L } = live.current, a = Math.min(from, to), b = Math.max(from, to), el = (p) => (L.list[p] ? stage.current.querySelector(`[data-page="${p}"]`) : null), pages = Z.single ? [el(a)] : [el(a), el(a + 1)];
    const leaf = slides ? slideLeaf({ pages: pages.map((page, i) => ({ page, left: i * Z.W })), W: Z.W, H: Z.H, width: Z.single ? Z.W : Z.W * 2, light: skin.material === 'light' })
      : curlLeaf({ front: Z.single ? pages[0] : pages[1], back: Z.single ? null : el(b), W: Z.W, H: Z.H, x: Z.single ? 0 : Z.W, paper: skin.paper, n: window.innerWidth < 760 ? 8 : 12 });
    host.current.replaceChildren(leaf.el); return leaf;
  };
  const bound = (to) => { const L = live.current; for (const p of L.S.single ? [to] : [to, to + 1]) { const x = L.laid.list[p]; if (x && x.k !== 'end') return placeAt(L.laid.list, L.list, p); } return null; }; // the first place on the pages it is turning to
  const settle = (to) => { flushSync(() => { setAt(to); setNext(null); }); host.current?.replaceChildren(); going.current = null; };
  const turnTo = useCallback((p) => {
    const L = live.current; if (!L.laid) return; going.current?.end(); const from = live.current.at, to = spreadAt(p, L.total, L.S.single); if (to === from) return;
    where.current = bound(to); if (still()) { settle(to); return; }
    flushSync(() => setNext(to)); const leaf = lift(to), on = to > from; leaf.set(on ? 0 : 1); sound(skin.material === 'stone' ? 'slab' : skin.material === 'light' ? 'boop' : 'page');
    let ended = false; const m = run(slides ? 380 : 520, (k) => leaf.set(on ? k : 1 - k)); const mine = going.current = { end: () => { if (!ended) { ended = true; m.end(); settle(to); } }, drop: () => { ended = true; m.end(); host.current?.replaceChildren(); going.current = null; } }; m.done.then(() => mine.end());
  }, [skin]); // eslint-disable-line
  const api = { step: (by) => { going.current?.end(); const L = live.current; turnTo(stepFrom(L.at, by, L.total, L.S.single)); }, contents: () => { const L = live.current; turnTo(L.laid?.contents ?? 0); }, ends: (last) => turnTo(last ? live.current.total - 1 : 0), places: () => placesAt(live.current.at), titles: () => titlesAt(live.current.at), now: () => { going.current?.end(); const a = live.current.at; return { place: where.current, places: placesAt(a), titles: titlesAt(a) }; },
    go: (key, mark) => { const L = live.current, s = L.laid?.start[key]; if (s === undefined) return false; const c = mark ? counts.of[key]?.marks?.[mark] || 0 : 0; turnTo(s + c); where.current = { i: key, c }; if (mark) setLit({ mark, n: Date.now() }); return true; }, to: (pl) => { const L = live.current, p = pageOf(L.laid, L.list, pl); if (p !== null) turnTo(p); } };
  useImperativeHandle(ref, () => api);
  const [lit, setLit] = useState(null); useEffect(() => { if (!lit) return undefined; const els = [...(stage.current?.querySelectorAll('.ib-pages [data-mark]') || [])].filter((e) => e.dataset.mark === lit.mark); els.forEach((e) => e.classList.add('ib-lit')); const t = setTimeout(() => { els.forEach((e) => e.classList.remove('ib-lit')); setLit(null); }, 2600); return () => { clearTimeout(t); els.forEach((e) => e.classList.remove('ib-lit')); }; }, [lit, at]);

  // ── by hand: the edge of a page is pulled over (anywhere on it, with a finger) ──
  const pull = useRef(null);
  const down = (e) => { if (e.button || !laid || (e.pointerType === 'mouse' && !e.target.closest('.ib-turn'))) return; pull.current = { x: e.clientX, y: e.clientY, id: e.pointerId, leaf: null }; };
  const moved = (e) => {
    const q = pull.current; if (!q || q.id !== e.pointerId) return; const dx = e.clientX - q.x;
    if (!q.leaf) {
      if (Math.abs(e.clientY - q.y) > 14 && Math.abs(dx) < 14) { pull.current = null; return; } if (Math.abs(dx) < 9) return;
      going.current?.end(); const L = live.current, on = dx < 0, to = stepFrom(L.at, on ? 1 : -1, L.total, L.S.single); if (to === L.at || still()) { pull.current = null; if (to !== L.at) turnTo(to); return; }
      flushSync(() => setNext(to)); q.leaf = lift(to); q.on = on; q.to = to; stage.current.setPointerCapture?.(e.pointerId); window.getSelection()?.removeAllRanges();
      let ended = false; q.end = (yes) => { if (ended) return; ended = true; pull.current = null; settle(yes ? to : live.current.at); }; going.current = { end: () => q.end(false), drop: () => { ended = true; pull.current = null; host.current?.replaceChildren(); going.current = null; } };
    }
    const wide = S.single ? S.W : S.W * 1.7; q.t = Math.max(0, Math.min(1, (q.on ? -dx : dx) / wide)); q.fast = e.timeStamp - (q.when || 0) < 60 ? (dx - (q.was || 0)) * (q.on ? -1 : 1) : 0; q.was = dx; q.when = e.timeStamp; q.leaf.set(q.on ? q.t : 1 - q.t);
  };
  const up = (e) => { const q = pull.current; if (!q || q.id !== e.pointerId) return; pull.current = null; if (!q.leaf) return; const from = q.t || 0, yes = e.type === 'pointerup' && (from > 0.42 || q.fast > 6), to = yes ? 1 : 0; dragged.current = true; stage.current?.setAttribute('data-dragged', ''); setTimeout(() => { dragged.current = false; stage.current?.removeAttribute('data-dragged'); }, 60); if (yes) { where.current = bound(q.to); sound(slides ? 'slab' : 'page'); } const m = run(120 + 260 * Math.abs(to - from), (k) => { const t = from + (to - from) * k; q.leaf.set(q.on ? t : 1 - t); }); const drop = going.current?.drop; going.current = { end: () => { m.end(); q.end(yes); }, drop: () => { drop?.(); m.end(); } }; m.done.then(() => q.end(yes)); };
  const dragged = useRef(false), rolled = useRef({ d: 0, t: 0 });
  const wheel = (e) => { if (e.ctrlKey) return; const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, r = rolled.current; if (e.timeStamp - r.t > 260) r.d = 0; r.t = e.timeStamp; if (e.timeStamp < (r.hold || 0)) return; r.d += d * (e.deltaMode === 1 ? 16 : 1); if (Math.abs(r.d) > 60) { r.hold = e.timeStamp + 420; api.step(Math.sign(r.d)); r.d = 0; } };

  // ── what is drawn ──
  const letters = useMemo(() => tabsOf(items), [items]);
  const contents = useMemo(() => counts && laid && <Contents book={book} rows={rows} list={list} laid={laid} sure={counts.all} ribbons={mine?.ribbons} onGo={(k) => api.go(k)} onTo={(r) => api.to(r.at)} onCut={onCut} />, [laid, list, counts, mine?.ribbons, book]); // eslint-disable-line
  const bodies = useRef({ key: '', of: new Map() }); if (bodies.current.key !== sizeKey || bodies.current.items !== items) bodies.current = { key: sizeKey, items, of: new Map() };
  const bodyOf = (it) => { const m = bodies.current.of; if (!m.has(it.key)) { if (m.size > 60) m.clear(); m.set(it.key, it.body()); } return m.get(it.key); };
  const draw = (k) => (k === CONTENTS ? <Contents book={book} rows={rows} list={items} laid={null} ribbons={mine?.ribbons} /> : bodyOf(byKey.get(k)));
  const two = (a) => (S.single ? [a] : [a, a + 1]), open = next === null ? two(at) : null, low = next === null ? 0 : Math.min(at, next), high = next === null ? 0 : Math.max(at, next);
  const shown = (p) => (open ? open.includes(p) : S.single || slides ? two(high).includes(p) : p === low || p === high + 1);
  const mounted = laid ? [...new Set([...two(at), ...(next === null ? [] : two(next)), ...two(at + (S.single ? 1 : 2)), ...two(at - (S.single ? 1 : 2))])].filter((p) => p >= 0 && p < total) : [], quietKey = {};
  const page = (p) => {
    const x = laid.list[p], it = x.k === 'item' ? list[x.i] : null, twice = it && !it.paint && quietKey[it.key]; if (it && shown(p)) quietKey[it.key] = true;
    const body = it ? (it.paint ? null : bodyOf(it)) : x.k === 'contents' ? contents : x.k === 'title' ? <TitlePage book={book} skin={skin} /> : x.k === 'blank' ? <></> : <Endpaper last={x.last} />;
    return <Page key={p} p={p} x={x} S={S} side={S.single ? 'right' : p % 2 ? 'right' : 'left'} left={S.single ? 0 : (p % 2) * S.W} shown={shown(p)} quiet={twice} body={body} paint={it?.paint} version={it?.version} number={it?.paint ? it.page ?? p : x.k === 'contents' && !head ? null : numberOf(laid.list, p)} words={it?.paint ? it.say?.() : null} bare={it?.bare} head={it && !it.paint && x.c > 0 ? it.title : ''} plain={x.k === 'end'} ruled={book.ruled && x.k === 'item'} />;
  };
  const far = total > 1 ? at / Math.max(1, total - (S.single ? 1 : 2)) : 0, width = S.single ? S.W : S.W * 2, ends = [at <= 0, at + (S.single ? 1 : 2) >= total];
  const ribbons = laid ? (mine?.ribbons || []).map((r) => ({ ...r, p: pageOf(laid, list, r.at) })).filter((r) => r.p !== null).sort((a, b) => a.p - b.p) : [], active = ribbons.find((r) => spreadAt(r.p, total, S.single) === at);
  return (
    <div className={`ib-desk ib-${skin.material}`} style={{ '--ib-type': `${S.type}px`, '--ib-ch': `${S.ch}px`, '--ib-w': `${S.W}px` }}>
      {batch.length > 0 && <Measure keys={batch} S={S} draw={draw} onDone={tell} />}
      {!laid ? <p className="ib-wait" role="status">Opening {book.title}…</p> : (
        <div className="ib-book" style={{ width, height: S.H, '--ib-cover': book.colour || skin.covers[0] }} onWheel={wheel} onPointerDown={down} onPointerMove={moved} onPointerUp={up} onPointerCancel={up} onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); } }}>
          <div className="ib-cover" aria-hidden="true" />
          {!S.single && <div className="ib-edge ib-edge-l" aria-hidden="true" style={{ width: 2 + 9 * far }} />}<div className="ib-edge ib-edge-r" aria-hidden="true" style={{ width: 2 + 9 * (1 - far) }} />
          {letters.length > 0 && <nav className="ib-tabs" aria-label="Jump to a letter">{letters.map((l, i) => { const s = laid.start[l.key] + (l.mark ? counts?.of[l.key]?.marks?.[l.mark] || 0 : 0), gone = !S.single && s <= at, h = Math.min(30, (S.H * 0.92) / letters.length); return <button key={`${l.key}${l.label}`} type="button" className={gone ? 'ib-gone' : ''} style={{ top: S.H * 0.03 + i * h, height: h - 1 }} onClick={() => api.go(l.key, l.mark)} aria-label={`Go to ${l.label}`}>{l.label}</button>; })}</nav>}
          <div ref={stage} className="ib-stage">
            <div className="ib-pages">{mounted.sort((a, b) => a - b).map(page)}</div>
            <div ref={host} className="ib-host" />
            {!S.single && !slides && <div className="ib-gutter" aria-hidden="true" />}
          </div>
          {active && !slides && <span className="ib-ribbon-long" aria-hidden="true" style={{ background: RIBBONS[active.h], left: S.single ? Math.max(3, S.px / 2 - 9) : S.W * (active.p % 2 ? 1 : 0) + (active.p % 2 ? 14 : S.W - 30) }} />}
          {ribbons.length > 0 && <div className="ib-ribbons" role="group" aria-label="Your ribbons">{ribbons.map((r) => <button key={`${r.h}:${r.p}`} type="button" title={`${r.t || 'Your ribbon'} · page ${numberOf(laid.list, r.p) ?? 1}`} aria-label={`Ribbon: ${r.t || 'a page'}`} aria-current={r === active || undefined} style={{ '--h': RIBBONS[r.h] }} onClick={() => api.to(r.at)} />)}</div>}
          {[['left', -1, ends[0], ChevronLeft, 'Previous page'], ['right', 1, ends[1], ChevronRight, 'Next page']].map(([side, by, over, Icon, label]) => !over && <button key={side} type="button" className={`ib-turn ib-turn-${side}`} aria-label={label} onClick={() => { if (!dragged.current) api.step(by); }}><Icon aria-hidden="true" /></button>)}
          {children}
        </div>
      )}
    </div>
  );
});

const TitlePage = ({ book, skin }) => (
  <div className="ib-title-page"><span className="ib-rule" aria-hidden="true" />{book.over && <p className="ib-over">{book.over}</p>}<h2>{book.title}</h2>{book.subtitle && <p className="ib-sub">{book.subtitle}</p>}<Ornament skin={skin} />{book.note && <p className="ib-note">{book.note}</p>}<span className="ib-rule" aria-hidden="true" /></div>
);
export const Ornament = () => <svg className="ib-ornament" viewBox="0 0 120 24" aria-hidden="true"><path d="M4 12h34M82 12h34" /><path d="M60 3c5 5 9 6 14 9-5 3-9 4-14 9-5-5-9-6-14-9 5-3 9-4 14-9z" /><circle cx="42" cy="12" r="1.8" /><circle cx="78" cy="12" r="1.8" /></svg>;
const Endpaper = ({ last }) => <div className="ib-endpaper" aria-hidden="true">{last && <Ornament />}</div>;

function Contents({ book, rows, list, laid, sure, ribbons, onGo, onTo, onCut }) {
  const kept = (ribbons || []).map((r) => ({ ...r, p: laid ? pageOf(laid, list, r.at) : 0 })).filter((r) => r.p !== null);
  return (
    <nav className="ib-contents" aria-label="Contents"><h2>{book.listName || 'Contents'}</h2>
      {kept.length > 0 && <ul className="ib-kept">{kept.map((r, i) => <li key={i}><button type="button" onClick={() => onTo(r)}><i style={{ background: RIBBONS[r.h] }} aria-hidden="true" /><span>{r.t || 'Your ribbon'}</span></button><button type="button" className="ib-cut" onClick={() => onCut?.(r)} aria-label={`Take out the ribbon at ${r.t || 'this page'}`} title="Take this ribbon out">×</button></li>)}</ul>}
      <ol>{rows.map((it) => <li key={it.key} className={it.level ? '' : 'ib-chapter'}><button type="button" onClick={() => onGo?.(it.key)}>{it.letter ? <span><strong>{it.letter}</strong> {it.title}{it.n > 1 && ` to ${it.end}`}</span> : <span>{it.title}</span>}<i aria-hidden="true" /><b>{laid && sure ? it.page ?? numberOf(laid.list, laid.start[it.key]) : ''}</b></button></li>)}</ol>
    </nav>
  );
}
