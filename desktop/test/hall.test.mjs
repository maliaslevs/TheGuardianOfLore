// The hall of the multiverse, without internet: a door for every universe, one to step through, and the flat map.
//   node test/hall.test.mjs [program]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { start } from './drive.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gol-hall-')), program = process.argv[2], port = Number(process.env.GOL_PORT) || 9349; let bad = 0, app = null;
// (leaving a page while it still saves makes the app ask first, and then it waits for an answer)
const saved = (w) => w.until("for (let i=0;i<8;i++) { const e=new Event('beforeunload',{cancelable:true}); window.dispatchEvent(e); if (e.defaultPrevented) return false; await new Promise(r=>setTimeout(r,250)); } return true", 40000); // (for two seconds on end: a page begins to save a moment after it opens)
const ok = (what, is, more = '') => { console.log(is ? 'ok  ' : 'BAD ', what, is ? '' : more); if (!is) bad += 1; };
const ask = "const ask=async(op,type,a={})=>{const r=await fetch('/api/library',{method:'POST',headers:{'x-guardian':'1'},body:JSON.stringify({op,type,...a})});return r.json()}; const button=(t)=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(t)); const wait=(ms)=>new Promise(r=>setTimeout(r,ms));";
try {
  app = await start(path.join(dir, 'one'), { program, port, args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost'] });
  const l = await app.win('launcher/index.html'); await l.until("return !document.getElementById('open').disabled"); await l.run("document.getElementById('open').click()"); const w = await app.win('guardian.localhost/');
  await w.until("return document.querySelector('h1')"); await w.until(`${ask} return (await ask('me')).starter_universe?.state==='done'`, 40000);
  await w.run(`${ask} for(const [name,theme] of [['The Quiet Deep','ocean'],['Fernlight','forest']]) await ask('create','Universe',{data:{name,theme}}); localStorage.setItem('cosmolore_welcome_seen','1')`);
  await saved(w); await w.go('/multiverse'); ok('the hall opens, with a door for every universe', await w.until("return document.querySelector('canvas[aria-label^=\"A round hall with 3 open doors\"]')&&true", 30000), await w.run('return document.body.innerText.slice(0,300)'));
  ok('and is ready', await w.until(`${ask} const b=button('Edit hall'); return !!b&&!b.closest('[inert]')`, 30000)); await new Promise((r) => setTimeout(r, 2500)); if (process.env.GOL_SHOT) await w.shot(process.env.GOL_SHOT);
  await w.run(`${ask} button('Look into the crystal ball').click()`); ok('the crystal ball lists them', await w.until("return !!document.querySelector('[data-universe=\"Fernlight\"] button')", 30000)); ok('and knows what day it is there', await w.until("return !!document.querySelector('[data-universe=\"Universe A\"] [data-day]')?.textContent", 20000)); await w.run("document.querySelector('[data-universe=\"Fernlight\"] button').click()"); ok('a universe can be found', await w.until("return [...document.querySelectorAll('p[role=status]')].some(p=>p.textContent.startsWith('Fernlight. Enter'))", 20000));
  await w.run("document.activeElement?.blur?.(); document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))"); ok('and stepped into', await w.until("return location.pathname.startsWith('/universe/')"));
  await saved(w); await w.go('/multiverse'); await w.until(`${ask} const b=button('Edit hall'); return !!b&&!b.closest('[inert]')`, 30000); await w.run(`${ask} button('Edit hall').click()`); await w.until(`${ask} const b=button('Branch map'); b?.click(); return !!b`); ok('the flat map is still there', await w.until(`${ask} return button('Hall of doors')&&document.body.innerText.includes('Fernlight')`));
  await w.run(`${ask} button('Hall of doors').click()`); await w.until(`${ask} const b=button('Edit hall'); return !!b&&!b.closest('[inert]')`, 30000); await w.run(`${ask} button('Edit hall').click()`); await w.until(`${ask} const b=button('Characters & creatures'); b?.click(); return !!b`); await w.until(`${ask} const b=button('Animals'); b?.click(); return !!b`); await w.until(`${ask} const b=button('Hen'); b?.click(); return !!b`); ok('an animal can live in the hall', await w.until("return document.body.innerText.includes('What it does')", 20000), await w.run('return document.body.innerText.slice(0,600)'));
  await saved(w); await w.go('/backup'); ok('one universe can be shared', await w.until(`${ask} return button('Save the file to share')&&true`)); ok('no errors on the page', !w.errors.length, w.errors.join('\n'));
} catch (err) { ok('ran to the end', false, err.stack); } finally { await app?.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} went wrong` : 'all good'); process.exit(bad ? 1 : 0);
