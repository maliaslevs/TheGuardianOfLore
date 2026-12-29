// Starts the app with a library of its own (never the real one) and lets a test press its buttons.
import { spawn } from 'node:child_process';
import path from 'node:path';
// (with the computer's screen locked every window counts as hidden and draws nothing, so the launcher would never make way: these keep them drawing)
const AWAKE = ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'];
const HERE = path.resolve(import.meta.dirname, '..'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
export { wait };
export async function start(dir, { program, port = 9333, env = {}, args: more = [] } = {}) {
  const args = [`--user-data-dir=${dir}`, `--remote-debugging-port=${port}`, ...AWAKE, ...more], child = spawn(program || path.join(HERE, 'node_modules/.bin/electron'), program ? args : ['.', ...args], { cwd: HERE, env: { ...process.env, ...env } }); let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  const gone = new Promise((r) => child.on('exit', r)), targets = async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === 'page');
  async function win(match, ms = 25000) {
    for (const end = Date.now() + ms; ;) {
      const t = await targets().then((l) => l.find((x) => x.url.includes(match)), () => null);
      if (t) {
        const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); let n = 0; const due = new Map(), errors = []; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { due.get(m.id)?.(m); due.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value || a.description).join(' ')); };
        const send = (method, params = {}) => new Promise((r) => { due.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); }); await send('Runtime.enable');
        const run = async (code) => { const m = await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || m.result.exceptionDetails.text); return m.result?.result?.value; };
        const until = async (code, limit = 20000) => { for (const stop = Date.now() + limit; Date.now() < stop;) { try { const v = await run(code); if (v) return v; } catch { /* between pages */ } await wait(150); } return null; };
        const shot = async (file) => { const m = await send('Page.captureScreenshot', { format: 'png' }); (await import('node:fs')).writeFileSync(file, Buffer.from(m.result.data, 'base64')); };
        return { run, until, shot, send, errors, go: (at) => run(`location.href=${JSON.stringify(at)}`) };
      }
      if (Date.now() > end) throw new Error(`No window for ${match}\n${log}`); await wait(200);
    }
  }
  return { win, targets, log: () => log, gone, stop: async () => { child.kill('SIGTERM'); await Promise.race([gone, wait(6000).then(() => child.kill('SIGKILL'))]); } };
}
