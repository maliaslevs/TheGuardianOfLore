// Makes content/: the app itself, the kinds of record it keeps, its fonts, and which version it is.
// Then dist/guardian-app-<version>.zip and dist/update.json, which are what a release on GitHub needs.
import { build as bundle } from 'esbuild';
import { zipSync } from 'fflate';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { counted, SHELL } from '../main/updates.js';

const HERE = path.resolve(import.meta.dirname, '..'), ROOT = path.resolve(HERE, '..'), OUT = path.join(HERE, 'content'), DIST = path.join(HERE, 'dist');
const { version } = JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8')), put = (name, v) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(v));

process.chdir(ROOT); await build({ configFile: path.join(HERE, 'vite.config.js'), logLevel: 'warn' });

const kinds = {}, dir = path.join(ROOT, 'base44/entities');
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.jsonc'))) {
  const { name, properties } = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); // (none has a comment in it; this stops if one ever does)
  kinds[name] = { ids: Object.keys(properties).filter((k) => k.endsWith('_id')), defaults: Object.fromEntries(Object.entries(properties).filter(([, p]) => p.default !== undefined).map(([k, p]) => [k, p.default])) };
}
put('entities.json', kinds);

const tmp = path.join(OUT, 'fonts.tmp.mjs'); await bundle({ entryPoints: [path.join(ROOT, 'src/lib/fonts.js')], bundle: true, platform: 'node', format: 'esm', outfile: tmp, logLevel: 'error', alias: { '@': path.join(ROOT, 'src') } });
const { ALL_FONTS } = await import(pathToFileURL(tmp).href); fs.rmSync(tmp);
const also = [...`${fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8')}${fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')}`.matchAll(/fonts\.googleapis\.com\/css2\?([^'"]+)/g)].flatMap((m) => new URLSearchParams(m[1].replaceAll('&amp;', '&')).getAll('family'));
put('fonts.json', { families: [...new Set([...also, ...ALL_FONTS.filter((f) => f.google).map((f) => new URLSearchParams(`f=${f.google}`).get('f'))])] });
put('version.json', { version: counted(version), shell: SHELL });

const files = {}, add = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) add(p); else files[path.relative(OUT, p).split(path.sep).join('/')] = fs.readFileSync(p); } }; add(OUT);
const zip = zipSync(files, { level: 9 }), file = `guardian-app-${version}.zip`; fs.mkdirSync(DIST, { recursive: true }); fs.writeFileSync(path.join(DIST, file), zip);
const notes = path.join(HERE, 'whats-new.txt'); fs.writeFileSync(path.join(DIST, 'update.json'), JSON.stringify({ version: counted(version), shell: SHELL, file, size: zip.length, sha256: createHash('sha256').update(zip).digest('hex'), notes: fs.existsSync(notes) ? fs.readFileSync(notes, 'utf8').trim() : '' }, null, 2));
console.log(`Version ${version}: ${Object.keys(files).length} files, ${(zip.length / 1e6).toFixed(1)} MB as an update`);
