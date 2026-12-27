// The backup or restore that is going on. It lives here rather than on the page,
// so it carries on while you look at something else in the app.
import { useSyncExternalStore } from 'react';
import { toast } from '@/components/ui/use-toast';

let job = null; // { kind, step, done, total, found, result, error, running }
const subs = new Set(), tell = () => subs.forEach((f) => f());
const guard = (e) => { e.preventDefault(); e.returnValue = ''; };

export const useBackupJob = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => job);
export const clearJob = (kind) => { if (job && !job.running && (!kind || job.kind === kind)) { job = null; tell(); } };
export const stopJob = () => { if (job?.running) { job = { ...job, stopping: true }; tell(); } };

let last = 0;
// work({ onStep, stopped }) → its result, or null if it failed or was stopped (the page shows why)
export async function runJob(kind, work, doneMessage) {
  if (job?.running) return null;
  job = { kind, running: true, step: '', done: 0, total: 0 }; tell(); window.addEventListener('beforeunload', guard);
  const onStep = (s) => { const now = performance.now(), next = { ...job, ...s }; if (s.step === job.step && now - last < 80 && s.done !== s.total) { job.done = s.done; return; } last = now; job = next; tell(); };
  try { const result = await work({ onStep, stopped: () => !!job.stopping }); job = { kind, running: false, result }; if (doneMessage) toast({ title: doneMessage }); return result; }
  catch (err) { if (!err.stopped) console.error(err); job = err.stopped ? null : { kind, running: false, error: err.message || 'Please try again.' }; if (!err.stopped && doneMessage) toast({ title: 'The backup needs your attention', description: err.message, variant: 'destructive' }); return null; }
  finally { window.removeEventListener('beforeunload', guard); tell(); }
}
