import { useEffect, useRef, useState } from 'react';
import { useSaver } from '@/lib/saveHub';
import { STREET_KINDS, nearestOn, streetAt, streetLine, streetsOf } from '@/lib/town/streets';

const KEY = 'gol-town-streets', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const r1 = (n) => Math.round(n * 10) / 10;

// The Streets tool of a town's map. get(): the town as it is now · save(town): keeps a changed one, ground redrawn
export default function useTownStreets({ get, save, zoom, active }) {
  const [mode, setModeRaw] = useState('draw'), [draft, setDraft] = useState(null), [at, setAt] = useState(null), [sel, setSel] = useState(null), [way, setWay] = useState(() => ({ w: STREET_KINDS[1].w, t: STREET_KINDS[1].t, c: 1, ...read() })), [edit, setEdit] = useState(null); // edit: a street while it is being changed
  const wait = useRef(null), list = streetsOf(get()), one = edit?.id === sel && edit ? edit : list.find((s) => s.id === sel) || null;
  const put = (s) => { const doc = get(); save({ ...doc, streets: streetsOf(doc).map((q) => (q.id === s.id ? s : q)) }); };
  const flush = () => { const q = wait.current; if (!q) return; clearTimeout(q.t); wait.current = null; setEdit(null); if (streetsOf(get()).some((s) => s.id === q.s.id)) put(q.s); };
  const flushNow = useRef(flush); flushNow.current = flush; useEffect(() => () => flushNow.current(), []); useSaver({ busy: () => !!wait.current, flush: () => flushNow.current() });
  const drop = () => { if (wait.current) clearTimeout(wait.current.t); wait.current = null; setEdit(null); };
  const setMode = (m) => { flush(); setDraft(null); setSel(null); setModeRaw(m); };
  const changeWay = (patch) => { const n = { ...way, ...patch }; setWay(n); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* storage unavailable */ } };
  // onto a street close by, so that they join; its ends first
  const snap = (x, y, not = null) => {
    let best = { d: 9 / zoom, x, y }; for (const s of streetsOf(get())) { if (s.id === not) continue; for (const [a, b] of [s.p[0], s.p[s.p.length - 1]]) { const d = Math.hypot(a - x, b - y) * 0.6; if (d < best.d) best = { d, x: a, y: b }; } const q = nearestOn(streetLine(s), x, y); if (q.d < best.d) best = q; }
    return [r1(best.x), r1(best.y)];
  };
  const finish = () => { const p = draft || []; setDraft(null); if (p.length < 2) return; const doc = get(), id = Math.random().toString(36).slice(2, 9); save({ ...doc, streets: [...streetsOf(doc), { id, p, w: way.w, t: way.t, ...(way.c ? { c: 1 } : {}), n: doc.strokes.length }] }); };
  const down = (x, y, free = false) => {
    if (mode === 'change') { flush(); setSel(streetAt(get(), x, y, 5 / zoom)?.id || null); return; }
    const p = free ? [r1(x), r1(y)] : snap(x, y), last = draft?.[draft.length - 1]; if (last && Math.hypot(last[0] - p[0], last[1] - p[1]) < 6 / zoom) { if (draft.length > 1) finish(); return; } setDraft([...(draft || []), p]);
  };
  const move = (x, y, free = false) => { if (active && mode === 'draw') setAt(free ? [x, y] : snap(x, y)); };
  // changes to the chosen street are kept once you stop for a moment
  const change = (patch, now = false) => { const s = { ...one, ...patch }; for (const k of ['c', 'name']) if (!s[k]) delete s[k]; if (wait.current) clearTimeout(wait.current.t); wait.current = null; if (now) { setEdit(null); put(s); return; } setEdit(s); wait.current = { s, t: setTimeout(() => flushNow.current(), 450) }; };
  const remove = () => { drop(); const doc = get(); save({ ...doc, streets: streetsOf(doc).filter((s) => s.id !== sel) }); setSel(null); };
  const key = (e) => {
    if (e.key === 'Enter' && draft) { e.preventDefault(); finish(); } else if (e.key === 'Escape') { if (draft) setDraft(null); else setSel(null); }
    else if (e.key === 'Backspace' && draft) { e.preventDefault(); setDraft(draft.length > 1 ? draft.slice(0, -1) : null); } else if ((e.key === 'Delete' || e.key === 'Backspace') && one) { e.preventDefault(); remove(); }
  };
  return { mode, setMode, draft, setDraft, at, leave: () => setAt(null), way, changeWay, list, one, sel, choose: (id) => { flush(); setDraft(null); setModeRaw('change'); setSel(id); }, down, move, finish, change, remove, key, flush, drop, reset: () => { flush(); setDraft(null); setSel(null); } };
}
