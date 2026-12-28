import React, { useRef, useState } from 'react';
import useMapSettings from '@/hooks/useMapSettings';
import { hallOf } from '@/lib/backup/hall';
import { Check, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { confirmDialog } from '@/lib/dialogs';
import { lookAt, openBackup, restoreBackup } from '@/lib/backup/restore';
import { clearJob, runJob } from '@/lib/backup/job';
import JobProgress from './JobProgress';
import Problems from './Problems';
import { contents, sizeOf } from './DownloadCard';

const num = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const muted = { color: 'hsl(var(--muted-foreground))' };
const box = { borderColor: 'hsl(var(--border))' };

function Tick({ checked, onChange, title, hint, disabled }) {
  return (
    <label className={`flex items-start gap-3 rounded-lg border p-3 ${disabled ? 'opacity-60' : 'cursor-pointer'}`} style={box}>
      <Checkbox className="mt-0.5" checked={checked} disabled={disabled} onCheckedChange={(v) => onChange(!!v)} />
      <span className="min-w-0 text-sm"><span className="font-medium">{title}</span>{hint && <span className="block text-xs" style={muted}>{hint}</span>}</span>
    </label>
  );
}
function Way({ on, onPick, title, hint, children }) {
  return (
    <div className="rounded-lg border p-3" style={{ borderColor: on ? 'hsl(var(--primary))' : 'hsl(var(--border))' }}>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input type="radio" name="backup-way" className="mt-1" checked={on} onChange={onPick} style={{ accentColor: 'hsl(var(--primary))' }} />
        <span><span className="font-medium">{title}</span><span className="block text-xs" style={muted}>{hint}</span></span>
      </label>
      {on && children && <div className="ml-7 mt-3">{children}</div>}
    </div>
  );
}

const stateOf = (u, as, gift) => {
  if (as === 'copies') return `${num(u.total, 'thing', 'things')}, added as a separate universe`;
  if (u.gone) return `Not in your account: all of it ${gift ? 'is added' : 'comes back'} (${num(u.total, 'thing', 'things')})${u.clash ? '. You have another universe with this name' : ''}`;
  return [u.missing ? `${num(u.missing, 'thing is', 'things are')} missing here` : 'Nothing is missing', u.changed && `${num(u.changed, 'thing has', 'things have')} changed since`].filter(Boolean).join(' · ');
};

export default function UploadCard({ job }) {
  const input = useRef(null), [backup, setBackup] = useState(null), [look, setLook] = useState(null), [size, setSize] = useState(0);
  const [picked, setPicked] = useState(new Set()), [shared, setShared] = useState(true), [settings, setSettings] = useState(false), [hall, setHall] = useState(false), hallNow = hallOf(useMapSettings()), [as, setAs] = useState('missing'), [rewind, setRewind] = useState(false);
  const mine = job?.kind === 'restore' ? job : null, busy = !!job?.running, done = !mine?.running && mine?.result?.added !== undefined ? mine.result : null;
  const gift = backup?.share || null; // a universe that someone shared, rather than a backup of one's own
  const day = backup && new Date(backup.info.exported_at).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' });

  const choose = async (file) => {
    if (!file) return; setBackup(null); setLook(null); clearJob('restore'); setSize(file.size);
    const r = await runJob('restore', async ({ onStep }) => { onStep({ step: 'open' }); const b = await openBackup(file); return { b, l: await lookAt(b, onStep) }; });
    if (!r) return; clearJob('restore');
    setBackup(r.b); setLook(r.l); setAs('missing'); setRewind(false); setShared(r.l.shared.total > 0);
    setSettings(!!Object.keys(r.b.info.settings || {}).length && !r.l.here.Universe.length); setHall(!!r.b.hall && !hallNow); setPicked(new Set(r.l.universes.map((u) => u.id)));
  };

  const lines = look ? look.universes.filter((u) => picked.has(u.id)) : [], known = !!look?.universes.some((u) => !u.gone);
  const sum = (k) => lines.reduce((n, u) => n + u[k], 0) + (shared && look ? look.shared[k] : 0);
  const adds = as === 'copies' ? lines.reduce((n, u) => n + u.total, 0) + (shared && look ? look.shared.missing : 0) : sum('missing'), backs = as === 'missing' && rewind ? sum('changed') : 0;
  const go = async () => {
    if (backs && !(await confirmDialog({ title: gift ? `Replace ${num(backs, 'thing', 'things')}?` : `Put back ${num(backs, 'earlier version', 'earlier versions')}?`, danger: true, confirmLabel: gift ? 'Replace them' : 'Put them back',
      message: `${gift ? 'They become as they are in the shared file, and your own changes to them are lost.' : `Whatever changed since ${day} goes back to how it was then, and the changes are lost.`} What you added ${gift ? 'yourself' : 'since'} stays.\n\nTo be able to undo this, download a backup of how things are now first.` }))) return;
    const r = await runJob('restore', async ({ onStep }) => { const o = await restoreBackup(backup, look, { universes: picked, shared, settings, hall, as, rewind }, onStep); return o; }, backup.share ? 'The shared universe has been added' : 'Your backup has been brought back');
    if (r) { setBackup(null); setLook(null); }
    else setLook(null); // it has to be compared again
  };

  return (
    <section className="rounded-2xl border p-6" style={{ ...box, background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}
      onDragOver={(e) => { if (!busy) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (!busy) choose(e.dataTransfer.files?.[0]); }}>
      <h2 className="flex items-center gap-2 text-xl font-bold"><Upload className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> Upload a backup or a shared universe</h2>
      <p className="mt-1 text-sm" style={muted}>Brings back what a backup holds, or adds a universe that someone shared with you. You see what is in it and choose what to bring back before anything changes.</p>
      <input ref={input} type="file" className="hidden" aria-label="Backup file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; choose(f); }} />

      {mine?.running ? <JobProgress job={mine} /> : (
        <Button variant={look ? 'outline' : 'default'} size={look ? 'sm' : 'lg'} className="mt-4 gap-2" disabled={busy} onClick={() => input.current?.click()}><Upload className="h-4 w-4" /> {look ? 'Choose another file' : 'Choose a file'}</Button>
      )}
      {mine?.error && <p role="alert" className="mt-3 text-sm" style={{ color: 'hsl(var(--destructive))' }}>{mine.error}</p>}

      {look && backup && !mine?.running && (
        <div className="mt-5 space-y-4">
          <div>
            <h3 className="font-semibold">{gift ? `${look.universes[0]?.name || 'A universe'}, shared ${gift.by ? `by ${gift.by} ` : ''}on ${day}` : `Backup from ${day}`}</h3>
            {gift?.note && <blockquote className="my-2 max-h-48 overflow-y-auto whitespace-pre-wrap break-words border-l-2 pl-3 text-sm" style={{ borderColor: 'hsl(var(--primary))' }}>{gift.note}</blockquote>}
            <p className="text-sm" style={muted}>{contents(backup.info.counts)}{backup.files.size ? `, with ${num(backup.files.size, 'picture or file', 'pictures and files')}` : ', without pictures and files'} ({sizeOf(size)}).</p>
            {gift && !known && <p className="mt-1 text-sm" style={muted}>It becomes a universe of your own. What you change in it changes nothing for the person who made it.</p>}
            {backup.cleaned > 0 && <p className="mt-1 text-sm" style={muted}>{backup.cleaned === 1 ? 'One text in this file held code that could run by itself. It was' : `${backup.cleaned.toLocaleString()} texts in this file held code that could run by themselves. It was`} taken out.</p>}
          </div>
          {known && (
            <div className="space-y-2" role="radiogroup" aria-label="How to bring it back">
              <Way on={as === 'missing'} onPick={() => setAs('missing')} title={gift ? 'Add what is new' : 'Bring back what is missing'} hint={`Adds what is in ${gift ? 'this file but not' : 'the backup but no longer'} in your account, also things you deleted yourself. What you have now stays as it is.`}>
                {sum('changed') > 0 && <Tick checked={rewind} onChange={setRewind} title={gift ? `Also replace ${num(sum('changed'), 'thing that is', 'things that are')} different here` : `Also put back earlier versions of ${num(sum('changed'), 'thing', 'things')}`} hint={gift ? 'They become as they are in this file, and your own changes to them are lost. What you added yourself stays.' : 'What changed since the backup goes back to how it was then. What you added since stays.'} />}
              </Way>
              <Way on={as === 'copies'} onPick={() => setAs('copies')} title={gift ? 'Add as a separate universe' : 'Add as separate universes'} hint={gift ? 'Leaves the one you have alone and adds this one next to it.' : 'Leaves your universes alone and adds the ones from the backup next to them, so you can compare or take things over.'} />
            </div>
          )}
          <div className="space-y-2">
            <p className="text-sm font-medium">{gift ? 'What to add' : 'What to bring back'}</p>
            {look.universes.map((u) => <Tick key={u.id} checked={picked.has(u.id)} onChange={(v) => setPicked((s) => { const n = new Set(s); if (v) n.add(u.id); else n.delete(u.id); return n; })} title={u.name} hint={stateOf(u, as, gift)} />)}
            {look.shared.total > 0 && <Tick checked={shared} onChange={setShared} title={gift ? 'What it uses from the Multiversal Library' : 'Shared by all universes'} hint={`${gift ? '3D models, saved buildings and categories. Without them, parts of this universe may be missing.' : 'Multiversal Library copies, templates, themes and 3D models.'} ${gift ? (look.shared.missing ? `${num(look.shared.missing, 'is', 'are')} new to you.` : 'You have all of these.') : stateOf({ ...look.shared, gone: false }, 'missing')}`} />}
            {Object.keys(backup.info.settings || {}).length > 0 && <Tick checked={settings} onChange={setSettings} title="Map Studio settings and shortcuts" hint="Replaces your units and shortcuts with the backup’s. Tree brushes are added to yours." />}
            {backup.hall && <Tick checked={hall} onChange={setHall} title="How the Akashic Records are furnished" hint={hallNow ? 'Replaces the furniture and colours of your hall with the backup’s.' : 'The furniture, characters, paint and colours of the hall.'} />}
          </div>
          <Button size="lg" className="gap-2" disabled={busy || (!adds && !backs && !settings && !hall)} onClick={go}><Upload className="h-5 w-5" />
            {adds || backs ? (gift ? [adds && `Add ${num(adds, 'thing', 'things')}`, backs && `${adds ? 'and replace' : 'Replace'} ${num(backs, 'thing', 'things')}`] : [adds && `Bring back ${num(adds, 'thing', 'things')}`, backs && `${adds ? 'and put' : 'Put'} back ${num(backs, 'earlier version', 'earlier versions')}`]).filter(Boolean).join(' ') : settings && hall ? 'Bring back the settings and the hall' : settings ? 'Bring back the settings' : hall ? 'Bring back the hall' : gift ? 'You already have all of it' : 'Nothing to bring back'}
          </Button>
        </div>
      )}

      {done && (
        <div className="mt-4 rounded-lg border p-4 text-sm" style={{ borderColor: 'hsl(var(--primary) / 0.5)' }}>
          <p className="flex items-center gap-2 font-semibold"><Check className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /> {done.problems.length ? 'Done, except for what is listed below' : 'All done'}</p>
          <p className="mt-1" style={muted}>{[`${num(done.added, 'thing was', 'things were')} added`, done.back && `${num(done.back, 'thing was', 'things were')} put back to an earlier version`, done.uploaded && `${num(done.uploaded, 'file was', 'files were')} uploaded again`].filter(Boolean).join(', ')}.</p>
          <Link to="/" className="mt-2 inline-block underline">See your universes</Link>
        </div>
      )}
      <Problems title="Not added" list={done?.problems} />
    </section>
  );
}
