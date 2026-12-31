// Lore cards given to somebody else as a file: the desktop version has no community page, so that is how it shares.
//   node test/cards.test.mjs [program]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { start } from './drive.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gol-cards-')), program = process.argv[2], port = Number(process.env.GOL_PORT) || 9361; let bad = 0, app = null;
const ok = (what, is, more = '') => { console.log(is ? 'ok  ' : 'BAD ', what, is ? '' : more); if (!is) bad += 1; };
const saved = (w) => w.until("for (let i=0;i<8;i++) { const e=new Event('beforeunload',{cancelable:true}); window.dispatchEvent(e); if (e.defaultPrevented) return false; await new Promise(r=>setTimeout(r,250)); } return true", 40000);
const ask = "const ask=async(op,type,a={})=>{const r=await fetch('/api/library',{method:'POST',headers:{'x-guardian':'1'},body:JSON.stringify({op,type,...a})});return r.json()}; const top=()=>[...document.querySelectorAll('[role=dialog]')].pop()||document; const button=(t,root=top())=>[...root.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(t)); const wait=(ms)=>new Promise(r=>setTimeout(r,ms));";
try {
  app = await start(path.join(dir, 'one'), { program, port, args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost'] });
  const l = await app.win('launcher/index.html'); await l.until("return !document.getElementById('open').disabled"); await l.run("document.getElementById('open').click()"); const w = await app.win('guardian.localhost/');
  await w.until("return document.querySelector('h1')"); await w.until(`${ask} return (await ask('me')).starter_universe?.state==='done'`, 40000);
  await w.run(`${ask} const c=document.createElement('canvas'); c.width=c.height=64; c.getContext('2d').fillRect(8,8,40,40); const b=await new Promise(r=>c.toBlob(r)); const up=await (await fetch('/api/upload?name=lamp.png',{method:'POST',headers:{'x-guardian':'1','content-type':'application/octet-stream'},body:b})).json();
    const u=await ask('create','Universe',{data:{name:'Lampland'}}), p=await ask('create','World',{data:{name:'Wick',universe_id:u.id,type:'planet',body_type:'planet'}}); await ask('create','LoreEntry',{data:{title:'The First Lamp',category:'artifact',universe_id:u.id,world_id:p.id,cover_image:up.url,body:'<p>It has never gone out.</p>'}}); localStorage.setItem('cosmolore_welcome_seen','1')`);
  await saved(w); await w.go('/multiversal?view=community'); ok('the tab says how cards are swapped here', await w.until("return document.body.innerText.includes('Swap lore cards as files')")); ok('and offers nothing online', await w.run("return ![...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Browse')"));
  // (what would be saved to the downloads folder is kept in the page instead)
  await w.run(`${ask} URL.createObjectURL=((was)=>(b)=>{ if(b instanceof Blob&&b.type==='application/octet-stream') window.saved=b; return was.call(URL,b); })(URL.createObjectURL); HTMLAnchorElement.prototype.click=function(){ window.savedAs=this.download; }; button('Share my cards').click(); await wait(400); [...top().querySelectorAll('li label')].find(x=>x.textContent.includes('The First Lamp')).querySelector('button').click(); await wait(200); button('Next').click()`);
  ok('it shows what goes in the file', await w.until("return !!document.querySelector('[role=dialog] article img')")); ok('there is no button to share online', await w.run(`${ask} return !button('Share')`)); await w.run(`${ask} button('Save as a file').click()`);
  ok('the file is made', await w.until("return window.savedAs==='The First Lamp.lorecards'&&window.saved?.size>300"), await w.run('return `${window.savedAs} ${window.saved?.size}`'));
  await w.run(`${ask} await wait(300); button('Done').click(); await wait(300); const d=new DataTransfer(); d.items.add(new File([window.saved],window.savedAs)); const i=document.querySelector('input[accept=".lorecards"]'); i.files=d.files; i.dispatchEvent(new Event('change',{bubbles:true}))`);
  ok('it opens again, with its picture', await w.until("const i=document.querySelector('[role=dialog] article img'); return !!i&&i.src.startsWith('data:image/png')&&i.naturalWidth===64")); await w.run(`${ask} button('Bring into my library').click(); await wait(500); button('Lampland')?.click(); await wait(300); button('Wick').click()`);
  ok('and becomes a card with a picture of its own', await w.until(`${ask} const l=await ask('find','LoreEntry',{q:{title:'The First Lamp'}}); const p=new Set((l||[]).map(x=>x.cover_image)); return l.length===2&&p.size===2&&(await Promise.all([...p].map(async u=>(await fetch(u)).ok))).every(Boolean)`), JSON.stringify(await w.run(`${ask} return (await ask('find','LoreEntry',{q:{title:'The First Lamp'}}))`)));
  ok('no errors on the page', !w.errors.length, w.errors.join('\n'));
} catch (err) { ok('ran to the end', false, err.stack); } finally { await app?.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} went wrong` : 'all good'); process.exit(bad ? 1 : 0);
