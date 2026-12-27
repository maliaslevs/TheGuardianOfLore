import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { hold, letGo } from '@/lib/saveHub';

// Saves small changes to a record (a pin moved, a map renamed…) so that a short
// loss of connection doesn't lose them. One at a time for each record, so an older
// change never lands after a newer one. What can't be saved is kept and sent again
// until it is (see lib/saveHub.js), and you are told.
const lines = new Map(); // 'Entity:id' → { patch: still to send, kept: refused so far, what, done }
const gone = (err) => (err?.status || err?.response?.status) === 404;

const run = async (key, entity, id, line) => {
  let ok = true;
  while (line.patch) {
    const p = { ...line.kept, ...line.patch }; line.patch = null; line.kept = null;
    try { await base44.entities[entity].update(id, p); ok = true; letGo(key); } catch (err) {
      if (gone(err)) { letGo(key); break; } // it has been deleted since
      console.error(`${entity} not saved`, err); ok = false; line.kept = { ...p };
    }
  }
  if (!line.kept) { lines.delete(key); return ok; }
  if (!line.told) { line.told = true; toast({ title: 'Not saved yet', description: `${line.what} could not be saved. It is kept while this page is open and sent again by itself.`, variant: 'destructive' }); }
  line.done = null;
  hold(key, async () => { line.patch ||= {}; if (!(await (line.done ||= run(key, entity, id, line)))) throw new Error(`${line.what} is still not saved`); });
  return false;
};

// → a promise: true once saved, false when it wasn't yet. what: named in the message, e.g. "The pin’s new place"
export default function steadySave(entity, id, patch, what = 'Your last change') {
  const key = `${entity}:${id}`; let at = lines.get(key);
  if (at) { at.patch = { ...at.patch, ...patch }; at.what = what; return (at.done ||= run(key, entity, id, at)); }
  at = { patch: { ...patch }, kept: null, what, told: false, done: null }; lines.set(key, at); at.done = run(key, entity, id, at); return at.done;
}
