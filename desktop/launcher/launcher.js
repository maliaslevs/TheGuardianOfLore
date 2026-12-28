const $ = (id) => document.getElementById(id), g = window.guardian;
const size = (n) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : n < 1e9 ? `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB` : `${(n / 1e9).toFixed(1)} GB`);
const many = (n, one, more = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : more}`;
const name = (v) => String(v).replace(/^[1-9]\d*/, (n) => n - 1); // what people know a version as: 1.0.9 inside is 0.0.9 (main/updates.js)
let now = null, found = null, sure = '';

function show(s) {
  now = s; $('version').textContent = s.version ? name(s.version) : '—';
  $('trouble').hidden = !s.trouble && !!s.version; $('trouble').textContent = s.trouble ? `Your library could not be opened. Nothing has been deleted. You can go back to a safety copy. (${s.trouble})` : 'The app is not complete. Install it again; your worlds stay where they are.';
  $('open').disabled = !!s.trouble || !s.version; $('open').textContent = s.open ? 'Open another window' : 'Open my worlds';
  const l = s.library; $('library').textContent = l ? (l.universes ? `${many(l.universes, 'universe')}, ${many(l.planets, 'planet')}, ${many(l.cards, 'lore card')} · ${size(l.size)}` : 'Empty for now.') : 'Not open.'; $('tip').hidden = !l || l.universes > 0;
  $('pick').hidden = s.versions.length < 2; $('versions').replaceChildren(...s.versions.map((v, i) => new Option(i ? name(v) : `${name(v)} (newest)`, v, false, v === s.version)));
  $('list').replaceChildren(...(s.copies.length ? s.copies.map(copyLine) : [Object.assign(document.createElement('li'), { textContent: 'None yet.' })]));
}
function copyLine(c) {
  const li = document.createElement('li'), text = document.createElement('div'), small = document.createElement('small'), b = document.createElement('button'), why = c.name.match(/\d\d\.\d\d\.\d\d (.+)\.db$/)?.[1];
  text.textContent = new Date(c.when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); small.textContent = [size(c.size), why].filter(Boolean).join(' · '); text.append(small);
  b.className = 'quiet'; b.textContent = sure === c.name ? 'Yes, go back' : 'Go back to this'; b.disabled = now.open; if (now.open) b.title = 'Close your worlds first';
  b.onclick = () => { if (sure !== c.name) { sure = c.name; show(now); return; } sure = ''; act(b, () => g.back(c.name), (s) => { show(s); $('said').textContent = ''; $('safety').close(); $('tag').textContent = 'Your worlds are back as they were in that copy.'; }); };
  li.append(text, b); return li;
}
async function act(button, fn, then) { button.disabled = true; try { const got = await fn(); then?.(got); } catch (err) { const at = $('safety').open ? $('said') : $('news'); at.textContent = err.message; } finally { button.disabled = false; } }

async function look() {
  $('again').disabled = true; $('news').textContent = 'Looking for updates…'; $('update').hidden = $('notes').hidden = true;
  const r = found = await g.check().catch((err) => ({ state: 'failed', why: err.message })); $('again').disabled = false;
  $('news').textContent = { nowhere: 'There is nothing to download yet.', offline: 'You are offline. That’s fine: everything here works without internet.', latest: 'You have the newest version.', failed: r.why, ready: `Version ${name(r.version)} is ready (${size(r.size || 0)}).`, installer: `Version ${name(r.version)} needs a new installer. Your worlds stay where they are.` }[r.state];
  if (r.notes) { $('notes').textContent = r.notes; $('notes').hidden = false; }
  if (r.state === 'ready' || r.state === 'installer') { $('update').hidden = false; $('update').textContent = r.state === 'ready' ? 'Install update' : 'Go to the download'; }
}
$('open').onclick = () => { const b = $('open'); b.textContent = 'Opening…'; act(b, () => g.open()); };
$('again').onclick = look; $('folder').onclick = () => g.folder();
$('update').onclick = async () => {
  if (found?.restart) { g.restart(); return; } if (found?.state === 'installer') { g.page(); return; }
  $('update').disabled = $('again').disabled = $('open').disabled = true; $('bar').hidden = false; $('bar').value = 0; $('news').textContent = 'Making a safety copy, then downloading…';
  try { const v = await g.install(), s = await g.state(); show(s); $('notes').hidden = true; if (s.stale) { found = { restart: true }; $('update').textContent = 'Restart now'; $('news').textContent = `Version ${name(v)} is in place. It opens the next time you start.`; } else { $('update').hidden = true; $('news').textContent = `Version ${name(v)} is in place.`; } }
  catch (err) { $('news').textContent = `${err.message} You can keep using the version you have.`; show(await g.state()); }
  $('bar').hidden = true; $('update').disabled = $('again').disabled = false;
};
g.onStep(({ got, size: all }) => { $('bar').value = got / all; $('news').textContent = got < all ? `Downloading: ${size(got)} of ${size(all)}` : 'Putting it in place…'; });
$('versions').onchange = (e) => act(e.target, () => g.use(e.target.value), show);
$('copies').onclick = () => { sure = ''; $('said').textContent = ''; show(now); $('safety').showModal(); };
$('copy').onclick = () => act($('copy'), () => g.copy(), show); $('done').onclick = () => $('safety').close();

// a quiet sky
const c = $('sky'), x = c.getContext('2d'), k = devicePixelRatio || 1, still = matchMedia('(prefers-reduced-motion: reduce)').matches; c.width = innerWidth * k; c.height = innerHeight * k; x.scale(k, k);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), stars = Array.from({ length: 130 }, () => [rnd() * innerWidth, rnd() * innerHeight, 0.4 + rnd() * 1.1, rnd() * 6.3]);
const draw = (t) => { x.clearRect(0, 0, innerWidth, innerHeight); for (const [a, b, r, p] of stars) { x.globalAlpha = 0.35 + 0.3 * Math.sin(t / 1400 + p); x.fillStyle = '#fff4d8'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } };
draw(0); if (!still) setInterval(() => { if (!document.hidden) draw(performance.now()); }, 90);

// (the button to open is off in the page until there is something behind it: a click before this ran did nothing)
g.state().then(show).then(look).catch((err) => { $('news').textContent = err.message; if (!now) $('open').disabled = false; });
addEventListener('focus', () => { if (!$('update').disabled) g.state().then(show).catch(() => {}); });
