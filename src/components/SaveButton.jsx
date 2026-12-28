import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertTriangle, Check, Loader2, Save } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { buttonShown, hasButton, lastSaved, onSaveState, saveAll, saveState } from '@/lib/saveHub';

// The app saves by itself; this saves everything at once, and says whether it worked.
let going = null;
export function saveEverything() {
  going ||= saveAll().then((r) => {
    if (r.why) toast({ title: 'Not everything is saved yet', description: r.why, variant: 'destructive' });
    else if (r.lost.length) toast({ title: 'One of your earlier changes was not saved', description: `It was a change to ${r.lost.map(nameOf).join(', ')}. Everything else is saved. Please check it and make that change again.`, variant: 'destructive' });
    return r;
  }).finally(() => { going = null; });
  return going;
}
// A form that is open here with a Save button of its own is saved along with the rest. (On a page whose bar has our button, only a window's: elsewhere there it may mean a new brush or paint.)
const OWN = /^save( changes| entry| level| glyph| calendar| configuration| appearance)?$/i;
const ownButton = () => [...document.querySelectorAll('button')].filter((b) => !b.disabled && !b.hasAttribute('data-save-all') && OWN.test(b.textContent.trim()) && b.getClientRects().length && (!hasButton() || b.closest('[role="dialog"], .fixed.inset-0'))).pop();
const saveHere = async () => { const own = ownButton(); if (own) { own.click(); await new Promise((r) => setTimeout(r, 60)); } return { ...await saveEverything(), own: !!own }; };
const NAMES = { MapPin: 'a pin or building', WorldMap: 'a map', Territory: 'a border', MapLabel: 'a map label', World: 'the planet’s settings', Universe: 'the universe’s settings', LoreEntry: 'a lore card', TimelineEvent: 'a timeline event', Document: 'a document', BookSeries: 'a series plan', Mislead: 'a mislead', TimelineBoardCard: 'a board card', TimelineBoardLink: 'a board arrow' };
const nameOf = (n) => NAMES[n] || `“${n.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()}”`;

function useSaveState() {
  const [state, setState] = useState(saveState), [, again] = useState(0);
  useEffect(() => onSaveState((s) => { setState(s); again((n) => n + 1); }), []);
  return state;
}

const LOOK = { saved: [Check, 'Saved'], saving: [Loader2, 'Saving…'], failed: [AlertTriangle, 'Not saved'] };
// className, style: those of the buttons beside it
export default function SaveButton({ className = '', style, corner = false }) {
  const state = useSaveState(), [busy, setBusy] = useState(false), [done, setDone] = useState(false), at = lastSaved();
  useEffect(() => (corner ? undefined : buttonShown()), [corner]);
  useEffect(() => { if (!done) return undefined; const t = setTimeout(() => setDone(false), 2500); return () => clearTimeout(t); }, [done]);
  const press = async () => { setBusy(true); setDone(false); const r = await (corner ? saveHere : saveEverything)(); setBusy(false); setDone(r.ok); };
  const [Icon, said] = LOOK[busy ? 'saving' : state], bad = state === 'failed' && !busy, key = /Mac|iP/.test(navigator.platform || '') ? '⌘S' : 'Ctrl+S';
  return (
    <button type="button" data-save-all onClick={press} disabled={busy} className={className} style={{ ...style, ...(bad ? { background: 'hsl(var(--destructive))', color: 'hsl(var(--destructive-foreground))' } : {}) }}
      title={bad ? `Something has not been saved. Click to try again (${key})` : `Save everything now (${key})${at ? ` · last saved ${new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}`}>
      {busy || state === 'saving' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : bad ? <Icon className="h-3.5 w-3.5" /> : done ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
      <span role="status">{bad ? 'Not saved · try again' : busy || state === 'saving' ? said : done ? 'Saved' : 'Save'}</span>
    </button>
  );
}


// ⌘S / Ctrl+S works on every page. Pages that only show things have no need of the button.
const NONE = /^\/($|about|backup|multiverse$|off|login|register|forgot|reset|mfa|oauth)/i;
export function SaveCorner() {
  const { pathname } = useLocation(); useSaveState();
  useEffect(() => {
    const key = (e) => { if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 's') return; e.preventDefault(); if (e.repeat) return; saveHere().then((r) => { if (r.ok && !r.own) toast({ title: 'Everything is saved' }); }); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  if (NONE.test(pathname) || hasButton()) return null;
  return <SaveButton corner className="save-corner fixed bottom-4 right-4 z-40 flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium shadow-lg transition hover:brightness-110" style={{ background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))', borderColor: 'hsl(var(--border))' }} />;
}
