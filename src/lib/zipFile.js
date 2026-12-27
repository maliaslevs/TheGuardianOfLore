// Zip files of any size, without holding them in memory: what goes in stays a
// Blob (which browsers keep on disk when it is large), and only the parts asked
// for are read back out. Files over 4 GB in all, or with more than 65,535 things
// in them, use the format's larger numbers (zip64), which every unzipper knows.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
async function crcOf(blob) {
  let c = 0xffffffff;
  for (let at = 0; at < blob.size; at += 8e6) { const u = new Uint8Array(await blob.slice(at, at + 8e6).arrayBuffer()); for (let i = 0; i < u.length; i++) c = TABLE[(c ^ u[i]) & 255] ^ (c >>> 8); }
  return (c ^ 0xffffffff) >>> 0;
}
const pipe = (blob, Stream) => new Response(blob.stream().pipeThrough(new Stream('deflate-raw'))).blob();
const MOST = 0xffffffff, MANY = 0xffff;
const record = (size) => { const v = new DataView(new ArrayBuffer(size)); let at = 0; const w = { n2: (x) => { v.setUint16(at, x, true); at += 2; return w; }, n4: (x) => { v.setUint32(at, x, true); at += 4; return w; }, n8: (x) => { v.setBigUint64(at, BigInt(x), true); at += 8; return w; }, bytes: v.buffer }; return w; };

// const z = zipWriter(); await z.add('notes.txt', 'text or Blob', { squeeze: true }); const blob = z.finish();
export function zipWriter({ most = MOST, many = MANY } = {}) { // (smaller only in tests)
  const parts = [], entries = []; let at = 0;
  const put = (...p) => { for (const x of p) { parts.push(x); at += x.size ?? x.byteLength; } };
  return {
    async add(name, data, { squeeze = false } = {}) {
      const plain = data instanceof Blob ? data : new Blob([data]), crc = await crcOf(plain); let body = plain, how = 0;
      if (plain.size >= MOST) throw new Error(`“${name}” is over 4 GB, too large for a backup.`);
      if (squeeze && plain.size && typeof CompressionStream !== 'undefined') { const small = await pipe(plain, CompressionStream); if (small.size < plain.size) { body = small; how = 8; } }
      const label = new TextEncoder().encode(name);
      entries.push({ label, crc, how, small: body.size, size: plain.size, from: at });
      put(record(30).n4(0x04034b50).n2(20).n2(0x800).n2(how).n2(0).n2(0x21).n4(crc).n4(body.size).n4(plain.size).n2(label.length).n2(0).bytes, label, body);
    },
    get size() { return at; },
    finish() {
      const start = at;
      for (const e of entries) {
        const far = e.from >= most;
        put(record(46).n4(0x02014b50).n2(45).n2(far ? 45 : 20).n2(0x800).n2(e.how).n2(0).n2(0x21).n4(e.crc).n4(e.small).n4(e.size).n2(e.label.length).n2(far ? 12 : 0).n2(0).n2(0).n2(0).n4(0).n4(far ? MOST : e.from).bytes, e.label);
        if (far) put(record(12).n2(1).n2(8).n8(e.from).bytes);
      }
      const size = at - start, n = entries.length, end = at;
      if (start >= most || n >= many) {
        put(record(56).n4(0x06064b50).n8(44).n2(45).n2(45).n4(0).n4(0).n8(n).n8(n).n8(size).n8(start).bytes, record(20).n4(0x07064b50).n4(0).n8(end).n4(1).bytes);
        put(record(22).n4(0x06054b50).n2(0).n2(0).n2(MANY).n2(MANY).n4(MOST).n4(MOST).n2(0).bytes);
      } else put(record(22).n4(0x06054b50).n2(0).n2(0).n2(n).n2(n).n4(size).n4(start).n2(0).bytes);
      return new Blob(parts, { type: 'application/octet-stream' });
    },
  };
}

// const z = await openZip(file); z.names; await z.blob(name, 'image/png'); await z.text(name)
export async function openZip(file) {
  const view = async (from, to) => new DataView(await file.slice(from, to).arrayBuffer()), bad = () => new Error('This file is damaged, or not all of it was downloaded.');
  const far = (v, i) => Number(v.getBigUint64(i, true)), from = Math.max(0, file.size - 65557), tail = await view(from, file.size);
  let i = tail.byteLength - 22; while (i >= 0 && tail.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw bad();
  let n = tail.getUint16(i + 10, true), size = tail.getUint32(i + 12, true), start = tail.getUint32(i + 16, true);
  if (n === MANY || start === MOST) {
    const l = await view(from + i - 20, from + i); if (l.byteLength < 20 || l.getUint32(0, true) !== 0x07064b50) throw bad();
    const e = await view(far(l, 8), far(l, 8) + 56); if (e.byteLength < 56 || e.getUint32(0, true) !== 0x06064b50) throw bad();
    n = far(e, 32); size = far(e, 40); start = far(e, 48);
  }
  const dir = await view(start, start + size), all = new Map(); if (dir.byteLength < size) throw bad();
  for (let at = 0, k = 0; k < n; k++) {
    if (at + 46 > size || dir.getUint32(at, true) !== 0x02014b50) throw bad();
    const how = dir.getUint16(at + 10, true), nameLen = dir.getUint16(at + 28, true), extra = dir.getUint16(at + 30, true), more = dir.getUint16(at + 32, true);
    const e = { how, crc: dir.getUint32(at + 16, true), small: dir.getUint32(at + 20, true), size: dir.getUint32(at + 24, true), from: dir.getUint32(at + 42, true) };
    for (let x = at + 46 + nameLen, stop = x + extra; x + 4 <= stop; x += 4 + dir.getUint16(x + 2, true)) if (dir.getUint16(x, true) === 1) { let q = x + 4; for (const key of ['size', 'small', 'from']) if (e[key] === MOST) { e[key] = far(dir, q); q += 8; } }
    all.set(new TextDecoder().decode(new Uint8Array(dir.buffer, at + 46, nameLen)), e); at += 46 + nameLen + extra + more;
  }
  const blob = async (name, type = '') => {
    const e = all.get(name); if (!e) throw new Error(`“${name}” is missing from the file.`);
    const h = await view(e.from, e.from + 30); if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50) throw bad();
    const at = e.from + 30 + h.getUint16(26, true) + h.getUint16(28, true); let b = file.slice(at, at + e.small, type);
    if (e.how === 8) { if (typeof DecompressionStream === 'undefined') throw new Error('This browser is too old to open backups. Please update it, or use another one.'); b = (await pipe(b, DecompressionStream).catch(() => { throw bad(); })).slice(0, undefined, type); } else if (e.how) throw bad();
    if (b.size !== e.size || (await crcOf(b)) !== e.crc) throw bad();
    return b;
  };
  return { names: [...all.keys()], has: (name) => all.has(name), blob, text: async (name) => (await blob(name)).text() };
}
