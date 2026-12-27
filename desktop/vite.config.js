// Builds the app for the desktop: the same source, with the library on this computer in place of the online server.
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const ROOT = path.resolve(import.meta.dirname, '..'), HOME = 'http://guardian.localhost';
const namedOf = { // (as in the main vite.config.js)
  name: 'named-of', apply: 'build',
  generateBundle: { order: 'pre', handler(_, bundle) { for (const c of Object.values(bundle)) if (c.type === 'chunk') c.code = c.code.replace(/([=(,;:?+\-*%|&<>![{}]|\breturn )of\/(?=[\w$(])/g, '$1(of)/'); } },
};
const local = { // fonts by way of this computer, which keeps them (main/server.js)
  name: 'local-fonts', enforce: 'pre',
  transform(code, id) { return id.startsWith(path.join(ROOT, 'src')) && code.includes('https://fonts.googleapis.com/') ? { code: code.replaceAll('https://fonts.googleapis.com/', `${HOME}/gfonts/`), map: null } : null; },
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/\s*<link rel="(?:preconnect|manifest)"[^>]*>/g, '').replaceAll('https://fonts.googleapis.com/', `${HOME}/gfonts/`) },
};
export default defineConfig({
  root: ROOT, configFile: false, envDir: import.meta.dirname, publicDir: path.join(ROOT, 'public'),
  build: { outDir: path.join(import.meta.dirname, 'content'), emptyOutDir: true, reportCompressedSize: false, target: 'chrome140' },
  json: { stringify: true }, define: { 'import.meta.env.VITE_DESKTOP': '"1"' },
  css: { postcss: ROOT },
  plugins: [local, react(), namedOf],
  resolve: { alias: [
    { find: '@/api/base44Client', replacement: path.join(import.meta.dirname, 'client/base44Client.js') },
    { find: '@/lib/AuthContext', replacement: path.join(import.meta.dirname, 'client/AuthContext.jsx') },
    { find: /^@\//, replacement: `${ROOT}/src/` },
  ] },
});
