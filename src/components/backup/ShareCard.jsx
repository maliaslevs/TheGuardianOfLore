import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, Share2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { makeBackup } from '@/lib/backup/download';
import { runJob } from '@/lib/backup/job';
import { isHalfMade } from '@/lib/starterUniverse';
import { contents, save, sizeOf } from './DownloadCard';
import JobProgress from './JobProgress';
import Problems from './Problems';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, BY = 'gol-share-name';
const nameKept = () => { try { return localStorage.getItem(BY) || ''; } catch { return ''; } };
const listed = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]);

function Choice({ on, onChange, title, hint, disabled }) {
  return (
    <label className="flex items-center justify-between gap-4 p-3">
      <span className="text-sm"><span className="font-medium">{title}</span><span className="block text-xs" style={muted}>{hint}</span></span>
      <Switch checked={on} onCheckedChange={onChange} disabled={disabled} aria-label={title} />
    </label>
  );
}

// One universe in a file of its own, to give to someone else. (/backup?share=<id> opens with that one chosen.)
export default function ShareCard({ job }) {
  const [params] = useSearchParams(), asked = params.get('share') || '', box = useRef(null);
  const [universes, setUniverses] = useState(null), [id, setId] = useState(asked), [by, setBy] = useState(nameKept), [note, setNote] = useState('');
  const [files, setFiles] = useState(true), [documents, setDocuments] = useState(true), [plans, setPlans] = useState(false);
  const mine = job?.kind === 'share' ? job : null, done = mine?.result, busy = !!job?.running;
  useEffect(() => {
    let on = true; base44.entities.Universe.list('name', 500).then((l) => { if (!on) return; const all = l.filter((u) => !isHalfMade(u)); setUniverses(all); setId((was) => (all.some((u) => u.id === was) ? was : all.length === 1 ? all[0].id : '')); }).catch((err) => { console.error(err); if (on) setUniverses([]); });
    return () => { on = false; };
  }, []);
  useEffect(() => { if (asked && universes) box.current?.scrollIntoView({ block: 'start' }); }, [asked, universes]);
  const start = async () => {
    try { localStorage.setItem(BY, by.trim()); } catch { /* storage unavailable */ }
    const r = await runJob('share', (o) => makeBackup({ files, only: { id, documents, plans, by, note }, ...o })); if (r) save(r);
  };
  return (
    <section ref={box} className="scroll-mt-6 rounded-2xl border p-6" style={{ ...line, background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
      <h2 className="flex items-center gap-2 text-xl font-bold"><Share2 className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> Share one universe</h2>
      <p className="mt-1 text-sm" style={muted}>Saves one universe as a file that you can give to someone else. They upload it on this page in their own app and get a copy of their own. Nothing from your other universes is in it.</p>
      <div className="mt-4 space-y-4">
        <div>
          <Label htmlFor="share-universe">Universe</Label>
          <select id="share-universe" value={id} disabled={busy || !universes} onChange={(e) => setId(e.target.value)} className="mt-1 h-10 w-full rounded-md border px-3 text-sm" style={{ ...line, background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
            <option value="">{universes ? (universes.length ? 'Choose a universe' : 'No universes yet') : 'Loading…'}</option>
            {(universes || []).map((u) => <option key={u.id} value={u.id}>{u.name || 'Untitled'}</option>)}
          </select>
        </div>
        <div className="divide-y rounded-lg border [&>*]:border-[hsl(var(--border))]" style={line}>
          <Choice on={files} onChange={setFiles} disabled={busy} title="Pictures and files" hint="Pictures, map terrain, PDFs, fonts, sounds and the 3D models it uses. Without them, the other person may see gaps." />
          <Choice on={documents} onChange={setDocuments} disabled={busy} title="Documents" hint="Your books, spreadsheets and PDFs in this universe, with your notes in them. Turn this off to share the world but not what you wrote." />
          <Choice on={plans} onChange={setPlans} disabled={busy} title="Series plans and misleads" hint="Your private plans, with the truth behind each mislead. Off unless you want the other person to know." />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label htmlFor="share-by">Your name (optional)</Label><Input id="share-by" value={by} maxLength={80} disabled={busy} onChange={(e) => setBy(e.target.value)} placeholder="As they should see it" className="mt-1" /></div>
          <div><Label htmlFor="share-note">Note (optional)</Label><Textarea id="share-note" value={note} maxLength={2000} rows={2} disabled={busy} onChange={(e) => setNote(e.target.value)} placeholder="Shown when they open the file" className="mt-1" /></div>
        </div>
      </div>
      {mine?.running ? <JobProgress job={mine} canStop /> : (
        <Button size="lg" className="mt-4 gap-2" disabled={busy || !id} onClick={start}><Share2 className="h-5 w-5" /> Save the file to share</Button>
      )}
      {mine?.error && <p role="alert" className="mt-3 text-sm" style={{ color: 'hsl(var(--destructive))' }}>The file was not made: {mine.error}</p>}
      {done && (
        <div className="mt-4 rounded-lg border p-4 text-sm" style={{ borderColor: 'hsl(var(--primary) / 0.5)' }}>
          <p className="flex items-center gap-2 font-semibold"><Check className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /> {done.universe} is ready to share ({sizeOf(done.blob.size)})</p>
          <p className="mt-1 break-words" style={muted}>It holds {contents(done.counts)}{done.files ? `, with ${done.files.toLocaleString()} ${done.files === 1 ? 'picture or file' : 'pictures and files'}` : ''}. It should be in your downloads folder as “{done.name}”. Send it any way you like, such as by email or a shared drive.</p>
          {done.left.length > 0 && <p className="mt-1" style={muted}>Left out: {listed(done.left)}.</p>}
          {done.outside > 0 && <p className="mt-1" style={muted}>{done.outside === 1 ? '1 picture is from another website and stays' : `${done.outside} pictures are from other websites and stay`} as a link.</p>}
          <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={() => save(done)}><Download className="h-4 w-4" /> Save it again</Button>
        </div>
      )}
      <Problems title="Not in the file" list={done?.problems} />
      <p className="mt-4 text-xs" style={muted}>Anyone who has the file can read everything in it, and it can’t be taken back. Your sign-in, email and AI settings are never in it. If it uses 3D models or pictures made by others, check that you may pass them on.</p>
    </section>
  );
}
