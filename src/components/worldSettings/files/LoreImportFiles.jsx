import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileInput, Download, Upload, Loader2, X, Check, AlertTriangle, Archive } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { loadContext, importKinds, downloadTemplate, downloadAllTemplates, planUpload, runImport, ACCEPT_IMPORT } from '@/lib/importTemplates';
import FileGroup, { EmptyNote } from './FileGroup';

// Bring in your existing lore: a Word template for each kind of thing
// (each kind of lore card, timeline events, languages, resources). Fill it in
// (or paste your notes into it), upload it, check what will happen, import.
export default function LoreImportFiles({ world }) {
  const [ctx, setCtx] = useState(null);
  const [busy, setBusy] = useState('');
  const [review, setReview] = useState(null); // { kind, plans, errors }
  const reload = () => loadContext(world).then(setCtx).catch((err) => { console.error(err); setCtx(false); });
  useEffect(() => { reload(); }, [world.id]);
  const kinds = useMemo(() => (ctx ? importKinds(ctx) : []), [ctx]);
  const groups = useMemo(() => kinds.reduce((m, k) => { (m[k.group] ||= []).push(k); return m; }, {}), [kinds]);

  const doDownload = async (kind) => {
    setBusy(`t:${kind.id}`);
    try { await downloadTemplate(kind, ctx); } catch (err) { console.error(err); toast({ title: 'Could not make the template', description: 'Please try again.', variant: 'destructive' }); }
    setBusy('');
  };
  const doAll = async () => {
    setBusy('all');
    try { await downloadAllTemplates(kinds, ctx); } catch (err) { console.error(err); toast({ title: 'Could not make the templates', variant: 'destructive' }); }
    setBusy('');
  };
  const doUpload = async (kind, files) => {
    setBusy(`u:${kind.id}`);
    try {
      const fresh = await loadContext(world); // what's on the planet right now
      setCtx(fresh);
      const freshKind = importKinds(fresh).find((k) => k.id === kind.id) || kind;
      setReview({ kind: freshKind, ctx: fresh, ...(await planUpload(freshKind, files, fresh)) });
    } catch (err) { console.error(err); toast({ title: 'Could not read the file', description: err?.message, variant: 'destructive' }); }
    setBusy('');
  };

  return (
    <FileGroup icon={FileInput} title="Bring in your existing lore"
      desc="Moving from Word, Google Docs, Pages, Notion or Obsidian? Download a template, paste your notes into it (one name per Heading 1), and upload it. You’ll see what will be made before anything changes. No AI is used.">
      {ctx === null ? <Loader2 className="h-4 w-4 animate-spin opacity-50" /> : ctx === false ? <EmptyNote>Couldn’t load this planet. Reload the page to try again.</EmptyNote> : (
        <div className="space-y-4">
          {Object.entries(groups).map(([group, list]) => (
            <div key={group}>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>{group}</h3>
              <div className="divide-y rounded-lg border" style={{ borderColor: 'hsl(var(--border))' }}>
                {list.map((k) => (
                  <div key={k.id} className="flex flex-wrap items-center gap-2 px-3 py-1.5" style={{ borderColor: 'hsl(var(--border))' }}>
                    <span className="min-w-0 flex-1 truncate text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>{k.label}</span>
                    <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-xs" disabled={!!busy} onClick={() => doDownload(k)} title={`Download the Word template for ${k.label.toLowerCase()}`}>
                      {busy === `t:${k.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Template
                    </Button>
                    <label title="Upload one or more filled-in templates (.docx, .md or .txt)"
                      className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium ${busy ? 'pointer-events-none opacity-50' : 'hover:opacity-90'}`}
                      style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                      {busy === `u:${k.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Upload
                      <input type="file" multiple accept={ACCEPT_IMPORT} className="hidden" disabled={!!busy}
                        onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) doUpload(k, files); }} />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" className="gap-1.5" disabled={!!busy} onClick={doAll}>
              {busy === 'all' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Archive className="h-3.5 w-3.5" />} All templates (.zip)
            </Button>
            <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Chapters, letters and other writing you want to keep whole go in <Link to={`/world/${world.id}/documents`} className="underline">Documents</Link> (Word, PDF and Pages files).
            </span>
          </div>
        </div>
      )}
      {review && <ImportReview {...review} world={world} onClose={(changed) => { setReview(null); if (changed) reload(); }} />}
    </FileGroup>
  );
}

const WHERE = (kind, world) => (kind.id === 'timeline' ? { to: `/world/${world.id}/timeline`, label: 'Open the timeline' }
  : kind.id === 'language' ? { to: `/universe/${world.universe_id}/library?view=languages`, label: 'Open the languages' }
    : kind.id === 'resource' ? { to: `/world/${world.id}/economy`, label: 'Open the Resource Bank' }
      : { to: `/world/${world.id}/lore`, label: 'Open the Lore Library' });

function ImportReview({ kind, ctx, plans, errors, world, onClose }) {
  const [picked, setPicked] = useState(() => new Set(plans.filter((p) => !p.dupe).map((p) => p.key)));
  const [mode, setMode] = useState('update');
  const [progress, setProgress] = useState(null);
  const [done, setDone] = useState(null);
  const existingCount = plans.filter((p) => p.existing && picked.has(p.key)).length;
  const chosen = plans.filter((p) => picked.has(p.key));
  const toggle = (key) => setPicked((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const allOn = chosen.length === plans.length;
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const thing = kind.id === 'timeline' ? 'event' : kind.id === 'language' ? 'language' : kind.id === 'resource' ? 'resource' : 'card';

  const go = async () => {
    setProgress({ at: 0, of: chosen.length, title: '' });
    const counts = await runImport(kind, chosen, mode, ctx, (at, of, title) => setProgress({ at, of, title }));
    setProgress(null);
    setDone(counts);
  };
  const where = WHERE(kind, world);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => !progress && onClose(!!done)}>
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b px-5 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>Bring in: {kind.label}</h2>
          {!progress && <button onClick={() => onClose(!!done)} className="rounded-md p-1 opacity-60 hover:opacity-100" style={{ color: 'hsl(var(--foreground))' }}><X className="h-5 w-5" /></button>}
        </div>

        {done ? (
          <div className="space-y-3 p-5 text-sm" style={{ color: 'hsl(var(--foreground))' }}>
            <p className="flex items-center gap-2 font-medium"><Check className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} />
              {[done.made && `${done.made} new`, done.updated && `${done.updated} updated`, done.skipped && `${done.skipped} skipped`].filter(Boolean).join(', ') || 'Nothing changed'}.
            </p>
            {done.failed > 0 && <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>{done.failed} couldn’t be saved. Try uploading the file again.</p>}
            <div className="flex gap-2">
              <Button asChild size="sm"><Link to={where.to}>{where.label}</Link></Button>
              <Button size="sm" variant="outline" onClick={() => onClose(true)}>Done</Button>
            </div>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
              {errors.map((e) => (
                <p key={e.file} className="flex gap-2 rounded-md border px-3 py-2 text-xs" style={{ borderColor: 'hsl(var(--destructive) / 0.5)', color: 'hsl(var(--foreground))' }}>
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'hsl(var(--destructive))' }} /><span><b>{e.file}:</b> {e.message}</span>
                </p>
              ))}
              {plans.length > 0 && (
                <>
                  <div className="flex items-center justify-between text-xs" style={muted}>
                    <span>{plans.length} {thing}{plans.length === 1 ? '' : 's'} found. Untick any you don’t want.</span>
                    <button className="underline" onClick={() => setPicked(allOn ? new Set() : new Set(plans.map((p) => p.key)))}>{allOn ? 'Untick all' : 'Tick all'}</button>
                  </div>
                  <div className="divide-y rounded-lg border" style={{ borderColor: 'hsl(var(--border))' }}>
                    {plans.map((p) => (
                      <label key={p.key} className="flex cursor-pointer items-start gap-3 px-3 py-2" style={{ borderColor: 'hsl(var(--border))' }}>
                        <input type="checkbox" checked={picked.has(p.key)} onChange={() => toggle(p.key)} className="mt-1 accent-[hsl(var(--primary))]" />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2 text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>
                            {p.title}
                            <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                              style={p.existing ? { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' } : { background: 'hsl(var(--primary) / 0.15)', color: 'hsl(var(--primary))' }}>
                              {p.existing ? 'Already here' : 'New'}
                            </span>
                          </span>
                          <span className="block text-xs" style={muted}>{p.summary}</span>
                          {p.dupe && <span className="block text-xs" style={muted}>The same name comes again later in the upload: that one is ticked instead.</span>}
                          {p.notes.map((n) => <span key={n} className="block text-xs" style={muted}>• {n}</span>)}
                        </span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="space-y-3 border-t px-5 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
              {existingCount > 0 && (
                <label className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'hsl(var(--foreground))' }}>
                  {existingCount} already here:
                  <select value={mode} onChange={(e) => setMode(e.target.value)} disabled={!!progress}
                    className="rounded-md border bg-transparent px-2 py-1 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                    <option value="update">{kind.id === 'language' ? 'Add the new words, phrases and grammar to them' : 'Update them with what the file fills in'}</option>
                    <option value="skip">Skip them</option>
                    <option value="copy">Add them again as new {thing}s</option>
                  </select>
                </label>
              )}
              <div className="flex items-center justify-end gap-3">
                {progress && <span className="mr-auto flex items-center gap-2 text-xs" style={muted}><Loader2 className="h-3.5 w-3.5 animate-spin" /> {progress.at < progress.of ? `Bringing in ${progress.at + 1} of ${progress.of}: ${progress.title}` : 'Finishing up…'}</span>}
                <Button variant="outline" size="sm" disabled={!!progress} onClick={() => onClose(false)}>Cancel</Button>
                <Button size="sm" disabled={!!progress || !chosen.length} onClick={go}>
                  Bring in {chosen.length || ''} {thing}{chosen.length === 1 ? '' : 's'}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
