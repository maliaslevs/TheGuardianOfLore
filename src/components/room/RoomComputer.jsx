import React, { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { ArrowLeft, BookOpen, Briefcase, ChevronsDown, Clock, Coins, ExternalLink, FileText, Globe2, Image, LayoutDashboard, Languages, Map as MapIcon, Monitor, Network, RotateCw, Settings, X } from 'lucide-react';
import { COMPUTER } from '@/lib/room/computer';
import { dressScreen } from '@/lib/room/screenTheme';

const roleOf = (a) => a.role || a.id; // what it is; `id` is where in the room it stands
const ICONS = { home: Globe2,  lore: BookOpen, timeline: Clock, documents: FileText, boards: LayoutDashboard, languages: Languages, economy: Coins, taxonomy: Network, images: Image, registry: Globe2, map: MapIcon, careers: Briefcase, settings: Settings };
const OFF = '/off'; // an empty page, so whatever was open gets to save and close itself
const pathOf = (l) => l.pathname + l.search + l.hash;

// A working computer on one of the room's screens: the whole app, with a bar
// along the top and its programs along the bottom. It stays switched on while
// you walk about, so work in progress is always saved and it reopens at once.
//   apps: [{ id, title, to }] · at: the screen in use (or null) · page: a page inside it to open · rect: where that screen is
export default forwardRef(function RoomComputer({ apps, at, page: inside, rect, design, look, onStandUp, onFold, onFull, foldLabel = 'Close and see outside' }, ref) {
  const frame = useRef(null), loaded = useRef(false);
  const [first, setFirst] = useState(null); // the page it was switched on with
  const [path, setPath] = useState('');
  const [back, setBack] = useState(false);
  const [on, setOn] = useState(false);
  const [stuck, setStuck] = useState(false);
  const app = apps.find((a) => a.id === at), start = app && (inside || app.to);
  const dress = useRef(look); dress.current = look; // the room's own colours and fonts

  const win = () => { try { const w = frame.current?.contentWindow; return w && w.location.origin === window.location.origin ? w : null; } catch { return null; } };
  const show = useCallback((to) => { // go to a page without starting the app again
    const w = win(); if (!w || !loaded.current) return false;
    if (pathOf(w.location) !== to) { w.history.pushState({ usr: null, key: Math.random().toString(36).slice(2), idx: (w.history.state?.idx || 0) + 1 }, '', to); w.dispatchEvent(new w.PopStateEvent('popstate', { state: w.history.state })); }
    return true;
  }, []);
  // Close what is open, letting it save. False if the person chose to stay.
  const close = useCallback(() => {
    const w = win(); if (!w || !loaded.current) return true;
    const e = new w.Event('beforeunload', { cancelable: true }); w.dispatchEvent(e);
    if (e.defaultPrevented && !window.confirm('The last change on this screen is still saving. Leave it anyway?')) return false;
    show(OFF); return true;
  }, [show]);
  useImperativeHandle(ref, () => ({ close, used: () => loaded.current }), [close]);

  useEffect(() => { if (!app) return; if (!first) setFirst(start); else if (show(start)) frame.current?.focus(); }, [app?.id, start]);
  useEffect(() => {
    if (!at) return undefined;
    const since = Date.now(); let ok = false;
    const t = setInterval(() => {
      const w = win(), ready = w && w.location.href !== 'about:blank' && w.document.getElementById('root')?.childElementCount > 0;
      if (ready) {
        dressScreen(w.document, dress.current);
        if (!loaded.current) { loaded.current = true; frame.current.focus(); }
        if (!ok) { ok = true; setOn(true); setStuck(false); }
        const p = pathOf(w.location); setPath(p === OFF ? '' : p); setBack((w.history.state?.idx || 0) > 0);
      } else if (Date.now() - since > 15000) setStuck(true);
    }, 200);
    return () => clearInterval(t);
  }, [at]);
  useEffect(() => {
    if (!at) return undefined;
    const esc = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) onStandUp(); };
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc);
  }, [at, onStandUp]);

  if (!first && !app) return null;
  const small = !rect || rect.width < 620;
  const box = small ? { left: 6, top: 6, width: window.innerWidth - 12, height: window.innerHeight - 12 } : rect;
  const zoom = small ? 1 : Math.min(1, box.width / 1180);
  const page = path.split('?')[0], spot = (a) => a.to.split('?')[0]; // the program showing: its own page, or one inside it
  const here = apps.filter((a) => page === spot(a) && (!a.to.includes('?') || path.includes(a.to.split('?')[1]))).pop() || apps.find((a) => roleOf(a) !== 'home' && page.startsWith(`${spot(a)}/`));
  const bar = 'flex h-7 items-center gap-1.5 rounded px-2 hover:bg-white/15 disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';
  return (
    <section aria-label={`${app?.title || 'Computer'} screen`} className="absolute z-40 flex flex-col overflow-hidden rounded-lg text-xs shadow-2xl transition-[opacity,clip-path] duration-300 motion-reduce:transition-none"
      style={{ ...box, visibility: at ? 'visible' : 'hidden', color: look.text, fontFamily: look.words, opacity: at ? 1 : 0, clipPath: at ? 'inset(0)' : 'inset(49% 0)', background: look.glass, border: `2px solid ${design.screens}`, boxShadow: `0 0 40px ${design.screens}55` }}>
      <div className="flex h-10 shrink-0 items-center gap-1 px-2" style={{ borderBottom: `1px solid ${design.screens}66`, background: `linear-gradient(${design.screens}2e, transparent)` }}>
        <button className={bar} disabled={!back} onClick={() => win()?.history.back()} title="Back" aria-label="Back"><ArrowLeft className="h-4 w-4" /></button>
        <button className={bar} onClick={() => win()?.location.reload()} title="Reload this screen" aria-label="Reload this screen"><RotateCw className="h-3.5 w-3.5" /></button>
        <h2 className="min-w-0 flex-1 truncate px-2 font-semibold" style={{ fontFamily: design.font_title, color: design.screens }}>{here?.title || app?.title}</h2>
        <button className={bar} onClick={() => { const p = path || start; if (close()) onFull(p); }} title="Leave the room and open this as an ordinary page" aria-label="Open as a full page"><ExternalLink className="h-3.5 w-3.5" /><span className="hidden lg:inline">Full page</span></button>
        {onFold && <button className={bar} onClick={() => { if (close()) onFold(at); }} title={foldLabel} aria-label={foldLabel}><ChevronsDown className="h-4 w-4" /><span className="hidden lg:inline">{foldLabel}</span></button>}
        <button className={bar} onClick={() => { if (close()) onStandUp(true); }} title="Step back from the screen" aria-label="Step back from the screen"><X className="h-4 w-4" /></button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {first && <iframe ref={frame} name={COMPUTER} src={first} title={here?.title || app?.title || 'Computer'} allow="clipboard-read; clipboard-write; fullscreen" className="absolute left-0 top-0 border-0 bg-transparent" style={{ width: `${100 / zoom}%`, height: `${100 / zoom}%`, transform: `scale(${zoom})`, transformOrigin: '0 0' }} />}
        {!on && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3" style={{ background: look.glass, color: design.screens, fontFamily: design.font_title }}>
          <Monitor className="h-8 w-8 animate-pulse" />{stuck ? 'This screen could not start.' : 'Starting up…'}
          {stuck && <button className="rounded-md border px-3 py-1.5" style={{ borderColor: design.screens }} onClick={() => onFull(start)}>Open it as a full page</button>}
        </div>}
        <div className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 60px ${design.screens}22` }} />
      </div>
      <nav aria-label="Programs" className="flex h-11 shrink-0 items-center gap-1 overflow-x-auto overflow-y-hidden px-2" style={{ borderTop: `1px solid ${design.screens}66`, scrollbarWidth: 'thin', scrollbarColor: `${design.screens}88 transparent` }}>
        {apps.map((a) => { const Icon = ICONS[roleOf(a)] || Monitor, yes = here?.id === a.id; return (
          <button key={a.id} onClick={() => show(a.to)} aria-current={yes ? 'page' : undefined} title={a.title} className="flex h-8 shrink-0 items-center gap-1.5 rounded px-2 hover:bg-white/15" style={yes ? { background: `${design.screens}33`, boxShadow: `inset 0 -2px ${design.screens}` } : undefined}>
            <Icon className="h-3.5 w-3.5" style={{ color: design.screens }} /><span className={small ? 'sr-only' : ''}>{a.title}</span>
          </button>); })}
      </nav>
    </section>
  );
});
