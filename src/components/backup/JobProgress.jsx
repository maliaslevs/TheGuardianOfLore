import React from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { stopJob } from '@/lib/backup/job';

const n = (x) => Number(x || 0).toLocaleString();
const SAY = {
  read: (j) => `Reading your universes… ${j.found ? `${n(j.found)} things so far` : ''}`,
  open: () => 'Opening the backup…',
  files: (j) => (j.total ? `Copying pictures and files… ${n(j.done)} of ${n(j.total)}` : 'Copying pictures and files…'),
  pick: () => 'Picking out this universe…',
  pack: () => 'Packing it all into one file…',
  check: (j) => (j.total ? `Checking pictures and files… ${n(j.done)} of ${n(j.total)}` : 'Checking pictures and files…'),
  write: (j) => `Adding… ${n(j.done)} of ${n(j.total)}`,
  link: () => 'Linking everything together…',
  rewind: (j) => `Putting back earlier versions… ${n(j.done)} of ${n(j.total)}`,
};

// What a backup or restore is doing, and how far it is.
export default function JobProgress({ job, canStop }) {
  const share = job.total ? Math.min(1, job.done / job.total) : null;
  return (
    <div className="mt-4 rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.4)' }}>
      <div className="flex items-center justify-between gap-3">
        <p role="status" className="flex items-center gap-2 text-sm" style={{ color: 'hsl(var(--foreground))' }}>
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> {job.stopping ? 'Stopping…' : (SAY[job.step] || (() => 'Starting…'))(job)}
        </p>
        {canStop && <Button variant="ghost" size="sm" disabled={job.stopping} onClick={stopJob}>Stop</Button>}
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full" style={{ background: 'hsl(var(--muted))' }}>
        <div className={`h-full rounded-full transition-all ${share === null ? 'w-1/4 animate-pulse' : ''}`} style={{ background: 'hsl(var(--primary))', ...(share === null ? {} : { width: `${Math.max(2, share * 100)}%` }) }} />
      </div>
      <p className="mt-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>You can look at other pages meanwhile, but keep this tab open.</p>
    </div>
  );
}
