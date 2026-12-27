// The whole program, without internet: files, a backup moved to another library, closing and opening, an update.
//   node test/app.test.mjs [program]   (the finished program, or this folder's own when left out)
import { strToU8, unzipSync, zipSync } from 'fflate';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Library } from '../main/library.js';
import { start, wait } from './drive.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gol-app-')), program = process.argv[2], CONTENT = path.resolve(import.meta.dirname, '../content'); let bad = 0; const at = (n) => path.join(dir, n);
const ok = (what, is, more = '') => { console.log(is ? 'ok  ' : 'BAD ', what, is ? '' : more); if (!is) bad += 1; };
const srv = http.createServer((q, s) => { // an AI program on this computer, and GitHub
  if (q.url === '/v1/models') { s.end('{"data":[{"id":"hermes"}]}'); return; } if (q.url === '/closed') { s.end('{}'); return; } if (q.url === '/open') { s.setHeader('access-control-allow-origin', q.headers.origin || '-'); s.end('{}'); return; }
  const f = rel[q.url.split('/').at(-1)]; if (q.url.endsWith('/latest')) s.end(JSON.stringify({ assets: Object.keys(rel).map((name) => ({ name, browser_download_url: `${gh}/test/downloads/releases/download/v/${name}` })) })); else if (f) s.end(f); else { s.writeHead(404); s.end(); }
}); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const gh = `http://127.0.0.1:${srv.address().port}`;
const files = {}; for (const n of fs.readdirSync(CONTENT, { recursive: true })) if (fs.statSync(path.join(CONTENT, n)).isFile()) files[n.split(path.sep).join('/')] = fs.readFileSync(path.join(CONTENT, n));
files['version.json'] = strToU8('{"version":"99.0.0","shell":1}'); files['index.html'] = Buffer.from(files['index.html'].toString().replace('</head>', '<meta name="made" content="99" /></head>')); const zip = Buffer.from(zipSync(files, { level: 1 }));
const rel = { 'update.json': JSON.stringify({ version: '99.0.0', shell: 1, file: 'app.zip', size: zip.length, sha256: createHash('sha256').update(zip).digest('hex'), notes: 'Dragons' }), 'app.zip': zip };
const PORT = Number(process.env.GOL_PORT) || 9341; // (another, to run two of these at once)
const begin = (name, port) => start(at(name), { program, port, env: { GOL_TEST_GITHUB: gh }, args: ['--host-resolver-rules=MAP lan.test 127.0.0.1 , MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost'] });
const press = (text) => `const b=[...document.querySelectorAll('button')].find((x)=>x.textContent.trim().startsWith(${JSON.stringify(text)})&&!x.disabled&&x.offsetParent); if(!b) return false; b.click(); return true`;
const ask = "const ask=async(op,type,a={})=>{const r=await fetch('/api/library',{method:'POST',headers:{'x-guardian':'1'},body:JSON.stringify({op,type,...a})});return [r.status,await r.json()]};";
if (process.env.GOL_SEED) { // a larger library to try it on
  const lib = new Library(at('one/library'), JSON.parse(fs.readFileSync(path.join(CONTENT, 'entities.json')))); for (const [t, rows] of Object.entries(JSON.parse(fs.readFileSync(process.env.GOL_SEED)))) if (Array.isArray(rows)) for (const r of rows) { const id = createHash('md5').update(r.id).digest('hex').slice(0, 24), n = '2026-01-01T00:00:00.000Z'; lib.table(t); lib.db.prepare(`INSERT INTO "r_${t}" (id,created,updated,d) VALUES (?,?,?,?)`).run(id, n, n, JSON.stringify({ ...r, id, created_date: n, updated_date: n, created_by: 'you@this.computer' })); } lib.close();
}

let one = null, two = null;
try {
  one = await begin('one', PORT); let l = await one.win('launcher/index.html'); ok(program ? 'the launcher starts without internet' : 'the launcher finds the update', await l.until(`return document.getElementById('news').textContent.includes('${program ? 'offline' : '98.0.0'}')`), await l.run("return document.getElementById('news').textContent")); await l.run("document.getElementById('open').click()");
  let w = await one.win('guardian.localhost/'); ok('the app opens', await w.until("return document.body.innerText.includes('universe')")); let left = 0; for (let i = 0; i < 40 && left !== 1; i++) { await wait(200); left = (await one.targets()).length; } ok('the launcher makes way', left === 1, `${left} windows`);
  const made = await w.run(`${ask} const up=async(name,blob)=>(await(await fetch('/api/upload?name='+encodeURIComponent(name),{method:'POST',headers:{'x-guardian':'1'},body:blob})).json()).url;
    const c=document.createElement('canvas');c.width=c.height=64;c.getContext('2d').fillRect(9,9,20,20); const png=await up('Kart é.png',await new Promise(r=>c.toBlob(r))), big=await up('big.wav',new Blob([new Uint8Array(12e6).map((_,i)=>i%251)])), svg=await up('x.svg',new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>']));
    const [,u]=await ask('create','Universe',{data:{name:'The Quiet Deep',cover_image:png}}), [,p]=await ask('create','World',{data:{name:'Thessaly',universe_id:u.id}}), [,card]=await ask('create','LoreEntry',{data:{title:'Orla',category:'character',world_id:p.id,universe_id:u.id,content:'Lives on '+p.id}});
    const r=await fetch(big,{headers:{range:'bytes=1000000-1000009'}}), img=new Image(); img.src=png; await img.decode(); return {png,big,u:u.id,p:p.id,card:card.id,part:[r.status,...new Uint8Array(await r.arrayBuffer())],whole:(await(await fetch(big)).arrayBuffer()).byteLength,w:img.width,csp:(await fetch(svg)).headers.get('content-security-policy'),gone:(await fetch('/files/'+'0'.repeat(24)+'/a.png')).status,up:(await fetch('/files/..%2f..%2flibrary.db')).status,bare:(await fetch('/api/library',{method:'POST',body:'{}'})).status,missing:(await ask('get','World',{id:'nobody'}))[0]}`);
  ok('files, whole and in part', made.w === 64 && made.whole === 12e6 && made.part.join() === [206, ...Array.from({ length: 10 }, (_, i) => (1e6 + i) % 251)].join(), JSON.stringify(made.part)); ok('an uploaded page can’t run', /sandbox/.test(made.csp)); ok('nothing outside the library', made.gone === 404 && made.up !== 200 && made.bare === 403 && made.missing === 404, JSON.stringify(made));
  ok('an AI program on this computer', (await w.run(`return (await(await fetch('${gh}/v1/models')).json()).data[0].id`)) === 'hermes'); const lan = gh.replace('127.0.0.1', 'lan.test'); ok('  others only when they allow it', await w.run(`return fetch('${lan}/closed').then(()=>false,()=>fetch('${lan}/open').then((r)=>r.ok,()=>false))`));

  await w.go('/backup'); await w.until("return document.body.innerText.includes('Download everything')"); await w.run("window.__blob=null; const was=URL.createObjectURL; URL.createObjectURL=(b)=>{window.__blob=b;return was.call(URL,b)}; HTMLAnchorElement.prototype.click=function(){}; return 1"); await w.until(press('Download everything'));
  const size = await w.until('return window.__blob?.size', 40000), said = await w.run("return document.body.innerText"); const pieces = []; for (let i = 0; i < size; i += 3e6) pieces.push(Buffer.from(await w.run(`const b=new Uint8Array(await window.__blob.slice(${i},${i + 3e6}).arrayBuffer()); let s=''; for(let i=0;i<b.length;i+=32768) s+=String.fromCharCode(...b.subarray(i,i+32768)); return btoa(s)`), 'base64'));
  const file = at('moved.lorebackup'); fs.writeFileSync(file, Buffer.concat(pieces)); const inside = Object.keys(unzipSync(fs.readFileSync(file))); ok(`a backup (${(size / 1e6).toFixed(1)} MB, ${inside.length} files inside)`, inside.some((n) => n.endsWith('.png')) && !/Not in the backup/.test(said), said.slice(0, 900)); ok('no errors on the way', !w.errors.length, w.errors.slice(0, 3).join('\n'));

  two = await begin('two', PORT + 1); l = await two.win('launcher/index.html'); ok('an empty library says how to bring worlds in', await l.until("return !document.getElementById('tip').hidden")); await l.run("document.getElementById('open').click()"); let v = await two.win('guardian.localhost/'); await v.until("return document.body.innerText.includes('universe')");
  await v.go('/backup'); await v.until("return document.querySelector('input[type=file]')"); await v.send('DOM.enable'); const doc = await v.send('DOM.getDocument'), node = await v.send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: 'input[type=file]' }); await v.send('DOM.setFileInputFiles', { nodeId: node.result.nodeId, files: [file] });
  const pressed = await v.until("const b=[...document.querySelectorAll('button')].filter((x)=>!x.disabled&&/^(Bring|Add|Put|Restore|Upload)/.test(x.textContent.trim())&&x.className.includes('h-1')); const go=b.at(-1); if(!go||/backup$/.test(go.textContent.trim())) return false; go.click(); return go.textContent", 30000); ok(`brought into another library (“${pressed}”)`, !!pressed, await v.run('return document.body.innerText'));
  const there = await v.until(`${ask} const [,u]=await ask('find','Universe',{q:{name:'The Quiet Deep'}}); const [,p]=await ask('find','World',{q:{name:'Thessaly'}}), [,c]=await ask('find','LoreEntry',{q:{title:'Orla'}}); if(!u.length||!p.length||!c.length) return null; const f=u[0].cover_image; return {home:f.startsWith(location.origin),img:(await fetch(f)).ok,same:f==='${made.png}',links:p[0].universe_id===u[0].id&&c[0].content==='Lives on '+p[0].id,fresh:u[0].id!=='${made.u}'}`, 40000);
  ok('its picture and links came along', there?.home && there.img && !there.same && there.links && there.fresh, JSON.stringify(there)); await v.until("return !/Bringing|Putting/.test(document.body.innerText)", 40000); ok('no errors there', !v.errors.length, v.errors.slice(0, 3).join('\n')); await two.stop(); two = null;

  await one.stop(); one = await begin('one', PORT); l = await one.win('launcher/index.html'); ok('still there after closing', await l.until("return /universe/.test(document.getElementById('library').textContent)")); if (!program) { // (the finished program asks the real GitHub only)
  await l.until("return !document.getElementById('update').hidden"); ok('what is new', (await l.run("return document.getElementById('notes').textContent")) === 'Dragons'); if (process.env.GOL_SHOTS) await l.shot(`${process.env.GOL_SHOTS}/update.png`);
  await l.run("document.getElementById('update').click()"); ok('the update goes in', await l.until("return document.getElementById('version').textContent==='98.0.0'"), await l.run("return document.getElementById('news').textContent")); ok('  after a safety copy', await l.run("return (await guardian.state()).copies.some((c)=>c.name.includes('before update'))"));
  await l.run("document.getElementById('open').click()"); w = await one.win('guardian.localhost/'); ok('and is what opens', (await w.until("return document.querySelector('meta[name=made]')?.content")) === '99'); }
  else { await l.run("document.getElementById('open').click()"); w = await one.win('guardian.localhost/'); }
  ok('with the worlds in it', await w.until("return document.body.innerText.includes('The Quiet Deep')")); if (process.env.GOL_SHOTS) await w.shot(`${process.env.GOL_SHOTS}/updated.png`);
} catch (err) { ok(`stopped: ${err.stack}`, false); console.log(one?.log(), two?.log()); }
await Promise.all([one?.stop(), two?.stop()]); srv.close(); for (const n of ['one', 'two']) if (fs.existsSync(at(`${n}/problems.log`))) console.log(fs.readFileSync(at(`${n}/problems.log`), 'utf8').slice(0, 1500));
fs.rmSync(dir, { recursive: true, force: true }); console.log(bad ? `${bad} BAD` : 'all ok'); process.exit(bad ? 1 : 0);
