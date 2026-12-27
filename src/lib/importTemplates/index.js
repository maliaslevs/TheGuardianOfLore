// Download a kind's import template, read uploaded files into a plan to show
// first, then bring the chosen items in.
import { buildDocx, saveBlob } from './docxWriter';
import { readBlocks, splitItems, baseName } from './readFile';

export { loadContext, importKinds } from './kinds';
export { ACCEPT_IMPORT } from './readFile';

export async function downloadTemplate(kind, ctx) {
  saveBlob(await buildDocx(kind.template(ctx)), kind.fileName);
}

export async function downloadAllTemplates(kinds, ctx) {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  for (const k of kinds) zip.file(k.fileName, await buildDocx(k.template(ctx)));
  saveBlob(await zip.generateAsync({ type: 'blob' }), `${ctx.world.name || 'Planet'} – import templates.zip`);
}

// Each file read into items, each item into a plan (or an error for the file).
export async function planUpload(kind, files, ctx) {
  const plans = [];
  const errors = [];
  for (const file of files) {
    try {
      const items = splitItems(await readBlocks(file), baseName(file));
      const mine = items.map((it) => kind.plan(it, ctx)).filter(Boolean).filter((p) => p.title?.trim());
      if (!mine.length) errors.push({ file: file.name, message: 'Nothing to bring in: put each name in the Heading 1 style (Markdown: a line starting with “# ”).' });
      mine.forEach((p) => plans.push({ ...p, file: file.name, key: `${file.name}#${plans.length}` }));
    } catch (err) {
      errors.push({ file: file.name, message: err?.message || 'This file couldn’t be read.' });
    }
  }
  // the same name twice in one upload: the later one is the one kept
  const seen = new Map();
  plans.forEach((p, i) => { const k = p.title.trim().toLowerCase(); if (seen.has(k)) plans[seen.get(k)].dupe = true; seen.set(k, i); });
  return { plans, errors };
}

// mode for items already there: 'update' | 'skip' | 'copy'
export async function runImport(kind, plans, mode, ctx, onProgress = () => {}) {
  const results = [];
  const counts = { made: 0, updated: 0, skipped: 0, failed: 0 };
  for (let i = 0; i < plans.length; i++) {
    const p = plans[i];
    onProgress(i, plans.length, p.title);
    if (p.existing && mode === 'skip') { counts.skipped++; continue; }
    try {
      const m = p.existing ? mode : 'new';
      results.push(await kind.apply(p, m, ctx));
      counts[m === 'update' ? 'updated' : 'made']++;
    } catch (err) { console.error(err); counts.failed++; }
  }
  onProgress(plans.length, plans.length, '');
  if (kind.finish && results.length) { try { await kind.finish(results, ctx); } catch (err) { console.error(err); } }
  return counts;
}
