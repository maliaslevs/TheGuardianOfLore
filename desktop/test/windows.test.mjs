// Several windows at once: from the menu, from the program started again, from a page; where they stand,
// what they are called, and what one says when the other has changed what it shows. (needs content/)
//   node test/windows.test.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { start, wait } from './drive.mjs';

const HERE = path.resolve(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gol-windows-')), PORT = 9351, NODE = 9352; let bad = 0;
const ok = (what, is, more = '') => { console.log(is ? 'ok  ' : 'BAD ', what, is ? '' : more); if (!is) bad += 1; };
const connect = async (url) => { // a window, or the program behind them
  const ws = new WebSocket(url); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); let n = 0; const due = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); due.get(m.id)?.(m); due.delete(m.id); };
  const run = async (code) => { const m = await new Promise((r) => { due.set(++n, r); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true, userGesture: true } })); }); if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || 'stopped'); return m.result?.result?.value; };
  const until = async (code, limit = 20000) => { for (const end = Date.now() + limit; Date.now() < end;) { try { const v = await run(code); if (v) return v; } catch { /* between pages */ } await wait(150); } return null; };
  return { run, until };
};
let app = null;
try {
  app = await start(dir, { port: PORT, args: [`--inspect=${NODE}`] }); const l = await app.win('launcher/index.html'); await l.until("return document.getElementById('open') && !document.getElementById('open').disabled"); await l.run("document.getElementById('open').click()");
  const seen = new Map(), next = async () => { for (const end = Date.now() + 20000; Date.now() < end;) { const t = (await app.targets()).find((x) => x.url.includes('guardian.localhost') && !seen.has(x.id)); if (t) { const w = await connect(t.webSocketDebuggerUrl); seen.set(t.id, w); return w; } await wait(150); } throw new Error('no new window'); };
  const back = await connect((await (await fetch(`http://127.0.0.1:${NODE}/json`)).json())[0].webSocketDebuggerUrl), E = "const E=process.getBuiltinModule('node:module').createRequire(process.cwd()+'/x.js')('electron');";
  await back.run(`${E} globalThis.__out=[]; E.shell.openExternal=async(u)=>{globalThis.__out.push(u)}; return 1`); // (nothing may reach the real browser)
  const menu = (label) => back.run(`${E} for(const m of E.Menu.getApplicationMenu().items) for(const i of m.submenu?.items||[]) if(i.label===${JSON.stringify(label)}){ i.click(); return i.accelerator; } return null`);
  const bounds = () => back.run(`${E} return E.BrowserWindow.getAllWindows().map((w)=>({...w.getBounds(),title:w.getTitle(),shown:w.isVisible()}))`);

  const one = await next(); ok('the app opens', await one.until("return document.body.innerText.includes('universe')")); await wait(700);
  ok('New window, from the menu', (await menu('New window')) === 'CmdOrCtrl+N'); const two = await next(); await two.until("return document.body.innerText.includes('universe')"); await wait(500);
  let b = await bounds(); ok('  it stands beside the first, not over it', b.length === 2 && b.every((w) => w.shown) && (b[0].x !== b[1].x || b[0].y !== b[1].y) && (b[0].width !== b[1].width || b[0].height !== b[1].height), JSON.stringify(b));

  const again = spawn(path.join(HERE, 'node_modules/.bin/electron'), ['.', `--user-data-dir=${dir}`], { cwd: HERE, stdio: 'ignore' }), code = new Promise((r) => again.on('exit', r)); const three = await next(); ok('the program started again gives another window', await three.until("return document.body.innerText.includes('universe')")); ok('  and that second program is gone', (await Promise.race([code, wait(8000).then(() => 'still there')])) === 0);

  const ask = "const ask=async(op,type,a={})=>(await(await fetch('/api/library',{method:'POST',headers:{'x-guardian':'1'},body:JSON.stringify({op,type,...a})})).json());";
  const made = await one.run(`${ask} const u=await ask('create','Universe',{data:{name:'The Quiet Deep'}}), p=await ask('create','World',{data:{name:'Thessaly',universe_id:u.id}}), c=await ask('create','LoreEntry',{data:{title:'Orla',category:'character',world_id:p.id,universe_id:u.id}}); return {u:u.id,p:p.id,c:c.id}`), card = `/world/${made.p}/lore/${made.c}`;
  await one.run(`location.href=${JSON.stringify(card)}`); await one.until("return document.body.innerText.includes('Orla')"); ok('a window is called after its page', await one.until("return document.title==='Orla · The Guardian of Lore'"), await one.run('return document.title'));
  const locked = await back.run(`${E} const w=E.BrowserWindow.getAllWindows().find((w)=>w.webContents.getURL().includes('/lore/')); w.focus(); await new Promise((r)=>setTimeout(r,400)); if (E.BrowserWindow.getFocusedWindow()) return false; w.emit('focus'); return true`); if (locked) console.log('     (the screen is locked, so no window can have the focus: the program is told which one was used last)'); ok('This page in a new window', (await menu('This page in a new window')) === 'CmdOrCtrl+Shift+N'); const four = await next(); ok('  shows the same page', await four.until(`return location.pathname===${JSON.stringify(card)}&&document.body.innerText.includes('Orla')`));
  ok('the button in the page says window, and opens one', await one.run("const b=[...document.querySelectorAll('button')].find((x)=>/^Open this page in a new window$/.test(x.title||x.getAttribute('aria-label')||'')); if(!b) return false; b.click(); return true")); const five = await next(); ok('  the same page again', await five.until(`return location.pathname===${JSON.stringify(card)}&&document.title.startsWith('Orla')`), await five.run("return location.href+' | '+document.title+' | '+document.body.innerText.slice(0,200)").catch(String));

  // the card is changed in one window
  const press = (text) => `const b=[...document.querySelectorAll('button')].find((x)=>x.textContent.trim()===${JSON.stringify(text)}&&!x.disabled&&x.offsetParent); if(!b) return false; b.click(); return true`; const NOTE = "return [...document.querySelectorAll('[role=status]')].some((x)=>x.innerText.includes('changed in another window'))";
  await four.until("return document.body.innerText.includes('Orla')"); await wait(800); ok('nothing is said before anything changed', !(await four.run(NOTE)));
  ok('editing the card', await one.until(press('Edit'))); ok('  a new name', await one.until("const i=[...document.querySelectorAll('input')].find((x)=>x.value==='Orla'); if(!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Orla the Tall'); i.dispatchEvent(new Event('input',{bubbles:true})); return true")); await wait(200); ok('  saved', await one.until("const b=[...document.querySelectorAll('button')].filter((x)=>/^Save/.test(x.textContent.trim())&&!('saveAll' in x.dataset)&&!x.disabled&&x.offsetParent).at(-1); if(!b) return false; b.click(); return true"));
  ok('the other window says so', await four.until(NOTE), await four.run('return document.body.innerText.slice(0,300)')); ok('  the one it was changed in doesn’t', !(await one.run(NOTE))); if (process.env.GOL_SHOTS) { const w = await app.win(card); void w; await back.run(`${E} const w=E.BrowserWindow.getAllWindows().filter((x)=>x.webContents.getURL().includes('/lore/')); let i=0; for(const x of w){ const p=await x.webContents.capturePage(); process.getBuiltinModule('node:fs').writeFileSync(${JSON.stringify(process.env.GOL_SHOTS)}+'/window'+(i++)+'.png',p.toPNG()); }`); }
  await four.run(press('Show the latest')); ok('  and shows it anew', await four.until("return document.body.innerText.includes('Orla the Tall')&&![...document.querySelectorAll('[role=status]')].some((x)=>x.innerText.includes('another window'))"));
  ok('a page that has nothing to do with it stays quiet', !(await two.run(NOTE)));
  const out = await back.run('return globalThis.__out'); ok('none of it went to the web browser', out && !out.length, JSON.stringify(out));
  b = await bounds(); ok('five windows, each with its name', b.length === 5 && b.filter((w) => w.title.startsWith('Orla')).length === 3, JSON.stringify(b.map((w) => w.title)));
} catch (err) { ok(`stopped: ${err.stack}`, false); console.log(app?.log()); }
await app?.stop(); if (fs.existsSync(path.join(dir, 'problems.log'))) { ok('no problems written down', false); console.log(fs.readFileSync(path.join(dir, 'problems.log'), 'utf8').slice(0, 1500)); }
fs.rmSync(dir, { recursive: true, force: true }); console.log(bad ? `${bad} BAD` : 'all ok'); process.exit(bad ? 1 : 0);
