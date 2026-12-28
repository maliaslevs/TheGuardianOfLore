// Universe A, without internet: a new library gets it once, one with work in it too, and once deleted it stays away.
//   node test/starter.test.mjs [program]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { start } from './drive.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gol-starter-')), program = process.argv[2], port = Number(process.env.GOL_PORT) || 9347; let bad = 0, app = null;
const ok = (what, is, more = '') => { console.log(is ? 'ok  ' : 'BAD ', what, is ? '' : more); if (!is) bad += 1; };
const ask = "const ask=async(op,type,a={})=>{const r=await fetch('/api/library',{method:'POST',headers:{'x-guardian':'1'},body:JSON.stringify({op,type,...a})});return r.json()}; const cards=()=>[...document.querySelectorAll('h3')].map(h=>h.textContent); const button=(t,at=document)=>[...at.querySelectorAll('button')].find(b=>b.textContent.trim()===t);";
const count = `${ask} const n=async(t)=>(await ask('find',t,{q:{}})).length; return {universes:(await ask('find','Universe',{q:{}})).map(u=>u.name),worlds:await n('World'),events:await n('TimelineEvent'),state:(await ask('me')).starter_universe?.state}`;
async function open() {
  app = await start(path.join(dir, 'one'), { program, port, args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost'] });
  const l = await app.win('launcher/index.html'); await l.until("return !document.getElementById('open').disabled"); await l.run("document.getElementById('open').click()"); return app.win('guardian.localhost/');
}
try {
  let w = await open(); ok('a new library gets Universe A', await w.until(`${ask} return cards().includes('Universe A')&&!document.querySelector('[role=status]')`, 40000)); let c = await w.run(count);
  ok('with its planets and history', c.universes.length === 1 && c.worlds > 30 && c.events > 80 && c.state === 'done', JSON.stringify(c)); ok('its picture is there without internet', await w.until("const i=document.querySelector('img[alt=\"Universe A\"]'); return i?.complete&&i.naturalWidth>0", 8000));
  if (process.env.GOL_SHOT) await w.shot(process.env.GOL_SHOT);
  await w.run(`${ask} button('Skip for now')?.click(); const a=[...document.querySelectorAll('h3')].find(h=>h.textContent==='Universe A').closest('a'); a.querySelector('button').click(); await new Promise(r=>setTimeout(r,300)); button('Delete',a).click(); await new Promise(r=>setTimeout(r,300)); button('Delete Universe').click()`);
  ok('it can be deleted', await w.until(`${ask} return !(await ask('find','Universe',{q:{}})).length`)); c = await w.run(count); ok('and leaves nothing behind', !c.worlds && !c.events, JSON.stringify(c));
  await w.run(`${ask} await ask('create','Universe',{data:{name:'The Quiet Deep'}})`); await app.stop(); w = await open();
  ok('opened again, it stays away', await w.until(`${ask} return cards().includes('The Quiet Deep')`)); await new Promise((r) => setTimeout(r, 2500)); c = await w.run(count); ok('also after a while', c.universes.join() === 'The Quiet Deep', JSON.stringify(c));
  await w.run(`${ask} await ask('setMe',undefined,{data:{starter_universe:null}}); location.reload()`); // (as in a library from before this version)
  ok('a library with work in it gets it beside that', await w.until(`${ask} const l=cards(); return l.includes('Universe A')&&l.includes('The Quiet Deep')`, 40000)); ok('no errors on the page', !w.errors.length, w.errors.join('\n'));
} catch (err) { ok('ran to the end', false, err.stack); } finally { await app?.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} went wrong` : 'all good'); process.exit(bad ? 1 : 0);
