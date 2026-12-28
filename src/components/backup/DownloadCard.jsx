import React, { useState } from 'react';
import { Check, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { makeBackup } from '@/lib/backup/download';
import { runJob } from '@/lib/backup/job';
import { isNamed, nameOf } from '@/lib/backup/records';
import JobProgress from './JobProgress';
import Problems from './Problems';

// (not triggerDownload: a large file needs its address for longer than a second)
export const save = ({ blob, name }) => { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 600000); };
export const sizeOf = (b) => (b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : b < 1e9 ? `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0)} MB` : `${(b / 1e9).toFixed(1)} GB`);
const MAIN = ['Universe', 'World', 'LoreEntry', 'WorldMap', 'TimelineEvent', 'Document', 'TradeGood', 'Language'];
// "2 universes, 14 planets and other bodies, … and 310 other things"
export function contents(counts = {}) {
  const list = MAIN.filter((t) => counts[t]).map((t) => `${counts[t].toLocaleString()} ${nameOf(t, counts[t])}`), rest = Object.entries(counts).reduce((n, [t, c]) => n + (MAIN.includes(t) && isNamed(t) ? 0 : c), 0);
  if (rest) list.push(`${rest.toLocaleString()} other ${rest === 1 ? 'thing' : 'things'}`);
  return list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] || 'nothing yet';
}

export default function DownloadCard({ job }) {
  const [files, setFiles] = useState(true), mine = job?.kind === 'download' ? job : null, done = mine?.result, busy = !!job?.running;
  const start = async () => { const r = await runJob('download', (o) => makeBackup({ files, ...o })); if (r) save(r); };
  return (
    <section className="rounded-2xl border p-6" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
      <h2 className="flex items-center gap-2 text-xl font-bold"><Download className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> Download everything</h2>
      <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
        Saves one file to your computer with all your universes: planets, landmasses and maps, lore cards, timelines, trade, careers, languages, documents, boards, rooms, templates and themes.
      </p>
      <label className="mt-4 flex items-center justify-between gap-4 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
        <span className="text-sm"><span className="font-medium">Include pictures and files</span>
          <span className="block text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Pictures, map terrain, PDFs, fonts, sounds and 3D models. Leave this on for a full backup: without it, the file only holds links to them.</span></span>
        <Switch checked={files} onCheckedChange={setFiles} disabled={busy} aria-label="Include pictures and files" />
      </label>
      {mine?.running ? <JobProgress job={mine} canStop /> : (
        <Button size="lg" className="mt-4 gap-2" disabled={busy} onClick={start}><Download className="h-5 w-5" /> Download everything</Button>
      )}
      {mine?.error && <p role="alert" className="mt-3 text-sm" style={{ color: 'hsl(var(--destructive))' }}>The backup was not made: {mine.error}</p>}
      {done && (
        <div className="mt-4 rounded-lg border p-4 text-sm" style={{ borderColor: 'hsl(var(--primary) / 0.5)' }}>
          <p className="flex items-center gap-2 font-semibold"><Check className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /> Your backup is ready ({sizeOf(done.blob.size)})</p>
          <p className="mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>It holds {contents(done.counts)}{done.files ? `, with ${done.files.toLocaleString()} pictures and files` : ''}. It should be in your downloads folder as “{done.name}”. Keep a copy somewhere other than this computer too.</p>
          {done.outside > 0 && <p className="mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>{done.outside === 1 ? '1 picture is from another website and stays' : `${done.outside} pictures are from other websites and stay`} as a link.</p>}
          <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={() => save(done)}><Download className="h-4 w-4" /> Save it again</Button>
        </div>
      )}
      <Problems title="Not in the backup" list={done?.problems} />
      <p className="mt-4 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Not included: your sign-in details and your AI settings and keys. Anyone you give the file to can read what is in it.</p>
    </section>
  );
}
