import React from 'react';
import { Check, GitFork, RotateCcw } from 'lucide-react';
import { HALL_THEMES, lookOf, PARTS } from '@/lib/multiverse/looks';
import EditHead, { EDIT_DOCK } from '@/components/room/EditHead';
import { WalkAsSetting } from '@/components/room/WalkAs';
import DetailSetting from '@/components/DetailSetting';
import { LessMovement } from '@/components/SoundSettings';

// The settings of the hall, a tab of "Edit the hall": a theme to start from, any part of it in a colour of your own, who you walk as, and the flat map. Seen at once, kept on the account.
export default function HallSettings({ look, onChange, onClose, onClassic, style }) {
  const now = lookOf(look), own = look?.own || {}, changed = PARTS.some(([k]) => own[k]) || now.bright !== 1 || Object.keys(now.each).length > 0, single = Object.keys(now.each).length;
  const set = (k, v) => onChange((was) => { const next = { ...(was?.own || {}) }; if (v) next[k] = v; else delete next[k]; return { ...(was || {}), theme: lookOf(was).theme, own: next }; });
  return (
    <section aria-label="Settings of the Akashic Records" className={EDIT_DOCK} style={style}>
      <EditHead onClose={onClose} />
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pb-3">
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Themes">
          {Object.entries(HALL_THEMES).map(([id, t]) => (
            <button key={id} type="button" aria-pressed={now.theme === id} onClick={() => onChange((was) => ({ theme: id, own: {}, bright: was?.bright || 1, ...(was?.each ? { each: was.each } : {}) }))} className="overflow-hidden rounded-lg border text-left hover:brightness-125" style={{ borderColor: now.theme === id ? '#ffd24a' : 'rgba(255,255,255,.2)' }}>
              <span className="flex h-6" aria-hidden="true">{[t.sky, t.walls, t.wood, t.carpet, t.metal, t.light].map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</span>
              <span className="flex items-center justify-between px-2 py-1"><span className="truncate">{t.name}</span>{now.theme === id && <Check className="h-3 w-3 shrink-0" />}</span>
            </button>
          ))}
        </div>
        <div>
          <h3 className="mb-1 font-bold">Your own colours</h3>
          {PARTS.map(([k, name]) => {
            const mix = k === 'doors' || k === 'books';
            return (
              <div key={k} className="flex h-8 items-center gap-2">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2"><input type="color" value={now[k] || '#7a4a26'} onChange={(e) => set(k, e.target.value)} className="h-6 w-8 cursor-pointer rounded border border-white/30 bg-transparent" style={now[k] ? undefined : { opacity: 0.45 }} /><span className="truncate">{name}</span></label>
                {mix && <button type="button" aria-pressed={!now[k]} className="rounded border border-white/25 px-1.5 py-0.5 hover:bg-white/10" style={now[k] ? undefined : { borderColor: '#ffd24a' }} title="Many colours" onClick={() => set(k, 'mixed')}>Mixed</button>}
                <button type="button" className="rounded p-1 hover:bg-white/15 disabled:invisible" disabled={!own[k]} aria-label={`${name}: back to the theme’s colour`} title="Back to the theme’s colour" onClick={() => set(k, null)}><RotateCcw className="h-3 w-3" /></button>
              </div>
            );
          })}
          <p className="mt-1 opacity-70">{single ? `${single} closed ${single === 1 ? 'door has a colour' : 'doors have colours'} of ${single === 1 ? 'its' : 'their'} own.` : 'Go up to a closed door to give that one a colour of its own.'}{single > 0 && <button type="button" className="ml-1.5 underline" onClick={() => onChange((was) => { const next = { ...was }; delete next.each; return next; })}>Make them like the others</button>}</p>
          <label className="mt-2 block">Brightness of the lamps<input type="range" min="0.5" max="1.6" step="0.05" value={now.bright} onChange={(e) => { const v = Number(e.target.value); onChange((was) => ({ ...(was || {}), theme: lookOf(was).theme, bright: v })); }} className="mt-1 w-full" /></label>
          {changed && <button type="button" className="mt-2 w-full rounded-md border border-white/30 px-2 py-1.5 hover:bg-white/10" onClick={() => onChange((was) => ({ theme: lookOf(was).theme, own: {}, bright: 1 }))}>Undo my changes to this theme</button>}
        </div>
        <WalkAsSetting />
        <DetailSetting />
        <div className="border-t border-white/15 pt-3"><LessMovement /></div>
        <div className="border-t border-white/15 pt-3"><button type="button" className="flex w-full items-center gap-2 rounded-md border border-white/20 p-2 text-left hover:bg-white/10" onClick={onClassic}><GitFork className="h-4 w-4 shrink-0" /><span><b className="block">Branch map</b>Your universes as a flat, branching map. The app remembers which you like.</span></button></div>
      </div>
    </section>
  );
}
