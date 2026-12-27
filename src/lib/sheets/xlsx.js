import JSZip from 'jszip';
import { colIndex, cellName, colName, shiftFormula } from '@/lib/sheets/refs';
import { isDateFormat } from '@/lib/sheets/format';
import { recalc, valueAt, isErr, NEW_IN_EXCEL } from '@/lib/sheets/formula';
import { MAX_CELLS, MAX_COLS, MAX_ROWS, isEmpty, newSheet, style, used } from '@/lib/sheets/workbook';

// Excel (.xlsx) files, read and written directly: they are zipped XML.

const NUM_FORMATS = { 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 11: '0.00E+00', 12: '# ?/?', 13: '# ??/??', 14: 'm/d/yyyy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 22: 'm/d/yyyy h:mm', 37: '#,##0;(#,##0)', 38: '#,##0;(#,##0)', 39: '#,##0.00;(#,##0.00)', 40: '#,##0.00;(#,##0.00)', 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss.0', 48: '##0.0E+0', 49: '@' };
const INDEXED = '000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333'.split(' ');

const all = (node, name) => [...(node?.getElementsByTagNameNS('*', name) || [])];
const kids = (node, name) => [...(node?.children || [])].filter((n) => n.localName === name);
const kid = (node, name) => kids(node, name)[0];
const on = (node) => !!node && !['0', 'false', 'none'].includes(node.getAttribute('val') ?? '1');
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
// "_x000D_" and the like stand for characters XML can't hold
const plain = (s) => s.replace(/_x([0-9A-Fa-f]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\r\n?/g, '\n');
const words = (node) => plain(all(node, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join(''));

function tinted(hex, tint) {
  if (!tint) return hex;
  return [0, 2, 4].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(Math.max(0, Math.min(255, tint > 0 ? v + (255 - v) * tint : v * (1 + tint)))).toString(16).padStart(2, '0'); }).join('');
}

export async function readXlsx(data) {
  let zip;
  try { zip = await JSZip.loadAsync(data); } catch { throw new Error('This file couldn’t be opened. If it has a password, remove it in Excel (File › Info › Protect Workbook), then try again.'); }
  const xml = async (path) => {
    const f = path && zip.file(path);
    if (!f) return null;
    const doc = new DOMParser().parseFromString(await f.async('string'), 'application/xml');
    return doc.getElementsByTagName('parsererror').length ? null : doc;
  };
  const relsOf = async (path) => {
    const dir = path.replace(/[^/]*$/, ''), doc = await xml(`${dir}_rels/${path.slice(dir.length)}.rels`);
    return Object.fromEntries(all(doc, 'Relationship').map((r) => {
      const t = r.getAttribute('Target') || '';
      const parts = [];
      if (r.getAttribute('TargetMode') !== 'External') (t[0] === '/' ? t.slice(1) : dir + t).split('/').forEach((p) => { if (p === '..') parts.pop(); else if (p !== '.') parts.push(p); });
      return [r.getAttribute('Id'), { type: (r.getAttribute('Type') || '').split('/').pop(), path: parts.join('/') || t }];
    }));
  };
  const root = Object.values(await relsOf('')).find((r) => r.type === 'officeDocument')?.path || 'xl/workbook.xml';
  const book = await xml(root);
  if (!book) throw new Error('This doesn’t look like an Excel (.xlsx) file. In Excel, choose File › Save As › Excel Workbook (.xlsx), then upload that.');
  const rels = await relsOf(root);
  const part = (type) => xml(Object.values(rels).find((r) => r.type === type)?.path);
  const [strings, look, theme] = await Promise.all([part('sharedStrings'), part('styles'), part('theme')]);
  const shared = all(strings, 'si').map(words);

  // colours: straight, from the file's theme, or from Excel's old palette
  const scheme = all(theme, 'clrScheme')[0];
  const themed = scheme ? [...scheme.children].map((n) => n.children[0]?.getAttribute('lastClr') || n.children[0]?.getAttribute('val') || '000000') : [];
  [[0, 1], [2, 3]].forEach(([a, b]) => { if (themed[b]) [themed[a], themed[b]] = [themed[b], themed[a]]; });
  const colour = (n) => {
    if (!n) return '';
    let hex = n.getAttribute('rgb')?.slice(-6);
    if (!hex && n.getAttribute('theme') !== null) hex = themed[Number(n.getAttribute('theme'))];
    if (!hex && n.getAttribute('indexed') !== null) { const i = Number(n.getAttribute('indexed')); hex = INDEXED[i < 8 ? i : i - 8] || ''; }
    return /^[0-9a-f]{6}$/i.test(hex || '') ? `#${tinted(hex, Number(n.getAttribute('tint') || 0)).toLowerCase()}` : '';
  };
  const custom = Object.fromEntries(all(look, 'numFmt').map((n) => [n.getAttribute('numFmtId'), n.getAttribute('formatCode')]));
  const top = look?.documentElement;
  const fonts = kids(kid(top, 'fonts'), 'font'), fills = kids(kid(top, 'fills'), 'fill'), borders = kids(kid(top, 'borders'), 'border');
  const baseSize = Number(kid(fonts[0], 'sz')?.getAttribute('val')) || 11;
  const looks = kids(kid(top, 'cellXfs'), 'xf').map((xf) => {
    const get = (k) => Number(xf.getAttribute(k) || 0);
    const font = fonts[get('fontId')], fill = kid(fills[get('fillId')], 'patternFill'), border = borders[get('borderId')], al = kid(xf, 'alignment');
    const color = colour(kid(font, 'color')), size = Number(kid(font, 'sz')?.getAttribute('val')) || baseSize;
    const bg = fill && !['none', null].includes(fill.getAttribute('patternType')) ? colour(kid(fill, 'fgColor')) : '';
    const nf = custom[xf.getAttribute('numFmtId')] ?? NUM_FORMATS[get('numFmtId')] ?? '';
    const h = al?.getAttribute('horizontal'), v = al?.getAttribute('vertical');
    return style({
      b: on(kid(font, 'b')), i: on(kid(font, 'i')), u: on(kid(font, 'u')), x: on(kid(font, 'strike')),
      color: color === '#000000' ? '' : color, bg: bg === '#ffffff' ? '' : bg, size: size !== baseSize ? size : 0,
      al: h === 'centerContinuous' ? 'center' : ['left', 'center', 'right'].includes(h) ? h : '', va: v === 'top' ? 'top' : v === 'center' ? 'middle' : '',
      wrap: ['1', 'true'].includes(al?.getAttribute('wrapText')), nf: /^general$/i.test(nf) ? '' : nf,
      bd: [['top', 't'], ['bottom', 'b'], ['left', 'l'], ['right', 'r']].filter(([k]) => { const s = kid(border, k)?.getAttribute('style'); return s && s !== 'none'; }).map(([, k]) => k).join(''),
    });
  });
  const from1904 = ['1', 'true'].includes(all(book, 'workbookPr')[0]?.getAttribute('date1904'));

  const notes = new Set();
  let cells = 0;
  const sheets = [];
  for (const entry of all(book, 'sheet')) {
    const rel = rels[entry.getAttributeNS(REL, 'id') || entry.getAttribute('r:id')];
    if (rel?.type !== 'worksheet') { if (rel) notes.add('charts'); continue; }
    const doc = await xml(rel.path);
    if (!doc) continue;
    const s = newSheet(entry.getAttribute('name') || `Sheet ${sheets.length + 1}`);
    const links = await relsOf(rel.path);
    if (Object.values(links).some((r) => r.type === 'drawing')) ['charts', 'pictures'].forEach((x) => notes.add(x));
    if (Object.values(links).some((r) => /comment/i.test(r.type))) notes.add('cell comments');
    for (const col of all(doc, 'col')) {
      const px = ['1', 'true'].includes(col.getAttribute('hidden')) ? 0 : Math.round(Number(col.getAttribute('width') || 0) * 7 + 5);
      const end = Math.min(Number(col.getAttribute('max')), MAX_COLS);
      for (let c = Number(col.getAttribute('min')) - 1; c < end; c++) if (px !== 5) s.w[c] = px;
    }
    const base = {}; // formulas shared by a block of cells
    let r = -1;
    for (const row of all(doc, 'row')) {
      r = row.getAttribute('r') ? Number(row.getAttribute('r')) - 1 : r + 1;
      if (r >= MAX_ROWS || cells >= MAX_CELLS) { if (kids(row, 'c').some((n) => n.childElementCount)) notes.add('cut'); continue; }
      if (['1', 'true'].includes(row.getAttribute('hidden'))) s.h[r] = 0;
      else if (row.getAttribute('ht')) { const px = Math.round(Number(row.getAttribute('ht')) / 0.75); if (row.getAttribute('customHeight') || px > 24) s.h[r] = Math.max(px, 18); }
      const out = [];
      let c = -1;
      for (const n of row.children) {
        if (n.localName !== 'c') continue;
        const at = /^[A-Za-z]+/.exec(n.getAttribute('r') || '');
        c = at ? colIndex(at[0]) : c + 1;
        if (c >= MAX_COLS) { notes.add('cut'); break; }
        const t = n.getAttribute('t'), raw = kid(n, 'v')?.textContent, fx = kid(n, 'f');
        const cell = { v: null };
        if (t === 's') cell.v = shared[Number(raw)] ?? '';
        else if (t === 'inlineStr') cell.v = words(kid(n, 'is'));
        else if (t === 'str') cell.v = plain(raw || '');
        else if (t === 'b') cell.v = raw === '1';
        else if (t === 'e') cell.v = { err: raw };
        else if (raw !== undefined && raw !== '') cell.v = t === 'd' ? raw : Number(raw);
        const st = looks[Number(n.getAttribute('s') || 0)];
        if (st) cell.s = st;
        if (from1904 && typeof cell.v === 'number' && isDateFormat(st?.nf)) cell.v += 1462;
        if (fx) {
          let f = fx.textContent;
          const id = fx.getAttribute('si');
          if (id !== null && fx.getAttribute('t') === 'shared') { if (f) base[id] = { f, r, c }; else if (base[id]) f = shiftFormula(base[id].f, r - base[id].r, c - base[id].c); }
          if (f) cell.f = f.replace(/_xlfn\.(_xlws\.)?/gi, '').replace(/_xlpm\./gi, '');
        } else if (isErr(cell.v)) cell.v = cell.v.err;
        if (isEmpty(cell) && !cell.s) continue;
        out[c] = cell;
        cells++;
      }
      s.rows[r] = Array.from(out, (x) => x || null);
    }
    s.rows = Array.from(s.rows, (x) => x || []);
    for (const m of all(doc, 'mergeCell')) {
      const [a, b] = (m.getAttribute('ref') || '').split(':').map((x) => /^([A-Z]+)(\d+)$/.exec(x || ''));
      if (!a || !b) continue;
      const [mr, mc, er, ec] = [Number(a[2]) - 1, colIndex(a[1]), Number(b[2]) - 1, colIndex(b[1])];
      if (er < MAX_ROWS && ec < MAX_COLS) s.merges.push({ r: mr, c: mc, rs: er - mr + 1, cs: ec - mc + 1 });
    }
    for (const h of all(doc, 'hyperlink')) {
      const at = /^([A-Z]+)(\d+)/.exec(h.getAttribute('ref') || ''), url = links[h.getAttributeNS(REL, 'id') || h.getAttribute('r:id')]?.path;
      const cell = at && s.rows[Number(at[2]) - 1]?.[colIndex(at[1])];
      if (cell && /^(https?|mailto):/i.test(url || '')) cell.l = url;
    }
    const pane = all(doc, 'pane')[0];
    if (/^frozen/.test(pane?.getAttribute('state') || '')) s.freeze = { r: Math.min(20, Number(pane.getAttribute('ySplit') || 0)), c: Math.min(10, Number(pane.getAttribute('xSplit') || 0)) };
    // coloured but empty cells far beyond the last words only make the sheet heavy
    const u = used(s), edge = s.merges.reduce((e, m) => ({ r: Math.max(e.r, m.r + m.rs), c: Math.max(e.c, m.c + m.cs) }), { r: u.rows + 50, c: u.cols + 20 });
    s.rows = s.rows.slice(0, edge.r).map((row) => row.slice(0, edge.c));
    for (const k of ['w', 'h']) for (const i of Object.keys(s[k])) if (Number(i) > (k === 'w' ? edge.c + 30 : edge.r + 200)) delete s[k][i];
    sheets.push(s);
  }
  if (!sheets.length) throw new Error('There are no sheets of cells in this file.');
  return { wb: { sheets }, notes: [...notes] };
}

// ── writing ──
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/_x([0-9A-Fa-f]{4})_/g, '_x005F_x$1_')
  .replace(/[^\t\n\r\u0020-\uFFFD\u{10000}-\u{10FFFF}]/gu, ''); // eslint-disable-line no-control-regex
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const rgb = (hex) => `FF${hex.slice(1).toUpperCase()}`;
const forExcel = (f) => f.replace(/"(?:[^"]|"")*"|([A-Za-z][A-Za-z0-9.]*)(?=\()/g, (m, name) => (name && NEW_IN_EXCEL.includes(name.toUpperCase()) ? `_xlfn.${name.toUpperCase()}` : m));

export async function writeXlsx(wb, { font = '', size = 11 } = {}) {
  const values = recalc(wb.sheets);
  const face = (font.split(',')[0] || '').replace(/["']/g, '').trim() || 'Calibri';
  const list = (first = []) => { const items = [...first]; return { items, id: (x) => { const i = items.indexOf(x); return i >= 0 ? i : items.push(x) - 1; } }; };
  const fontXml = (s) => `<font>${s.b ? '<b/>' : ''}${s.i ? '<i/>' : ''}${s.x ? '<strike/>' : ''}${s.u ? '<u/>' : ''}<sz val="${s.size || size}"/>${s.color ? `<color rgb="${rgb(s.color)}"/>` : '<color rgb="FF000000"/>'}<name val="${esc(face)}"/></font>`;
  const edge = (tag, yes) => (yes ? `<${tag} style="thin"><color rgb="FF808080"/></${tag}>` : `<${tag}/>`);
  const fonts = list([fontXml({})]), fills = list(['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>']);
  const borders = list(['<border><left/><right/><top/><bottom/><diagonal/></border>']), formats = list(), xfs = list(['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>']);
  const known = new Map([[undefined, 0]]);
  const look = (s) => {
    if (known.has(s)) return known.get(s);
    const builtin = Object.entries(NUM_FORMATS).find(([, f]) => f === s.nf)?.[0];
    const nf = !s.nf ? 0 : builtin ? Number(builtin) : 164 + formats.id(s.nf);
    const bd = s.bd || '';
    const al = [s.al && `horizontal="${s.al}"`, s.va && `vertical="${s.va === 'middle' ? 'center' : 'top'}"`, s.wrap && 'wrapText="1"'].filter(Boolean).join(' ');
    const attrs = `numFmtId="${nf}" fontId="${fonts.id(fontXml(s))}" fillId="${s.bg ? fills.id(`<fill><patternFill patternType="solid"><fgColor rgb="${rgb(s.bg)}"/><bgColor indexed="64"/></patternFill></fill>`) : 0}" borderId="${bd ? borders.id(`<border>${edge('left', bd.includes('l'))}${edge('right', bd.includes('r'))}${edge('top', bd.includes('t'))}${edge('bottom', bd.includes('b'))}<diagonal/></border>`) : 0}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"`;
    known.set(s, xfs.id(al ? `<xf ${attrs} applyAlignment="1"><alignment ${al}/></xf>` : `<xf ${attrs}/>`));
    return known.get(s);
  };
  const strings = new Map();
  const zip = new JSZip();
  const put = (path, text) => zip.file(path, HEAD + text, { createFolders: false });

  wb.sheets.forEach((s, si) => {
    const links = [];
    let wide = 1;
    const rows = s.rows.map((row, r) => {
      const h = s.h[r];
      const cells = (row || []).map((cell, c) => {
        if (!cell || (isEmpty(cell) && !cell.s)) return '';
        wide = Math.max(wide, c + 1);
        const at = `r="${cellName(r, c)}"${cell.s ? ` s="${look(cell.s)}"` : ''}`, f = cell.f ? `<f>${esc(forExcel(cell.f))}</f>` : '';
        const v = valueAt(values, si, cell, r, c);
        if (cell.l) links.push([cellName(r, c), cell.l]);
        if (v === null || v === undefined || v === '') return f ? `<c ${at} t="str">${f}<v></v></c>` : `<c ${at}/>`;
        if (typeof v === 'number') return Number.isFinite(v) ? `<c ${at}>${f}<v>${v}</v></c>` : `<c ${at} t="e">${f}<v>#NUM!</v></c>`;
        if (typeof v === 'boolean') return `<c ${at} t="b">${f}<v>${v ? 1 : 0}</v></c>`;
        if (isErr(v)) return `<c ${at} t="e">${f}<v>${esc(['#CIRC!', '#ERROR!'].includes(v.err) ? '#VALUE!' : v.err)}</v></c>`;
        if (f) return `<c ${at} t="str">${f}<v>${esc(v)}</v></c>`;
        if (!strings.has(v)) strings.set(v, strings.size);
        return `<c ${at} t="s"><v>${strings.get(v)}</v></c>`;
      }).join('');
      if (!cells && h === undefined) return '';
      return `<row r="${r + 1}"${h === 0 ? ' hidden="1"' : h ? ` ht="${h * 0.75}" customHeight="1"` : ''}>${cells}</row>`;
    }).join('');
    const extra = Object.entries(s.h).filter(([r]) => Number(r) >= s.rows.length).sort((a, b) => a[0] - b[0]).map(([r, h]) => `<row r="${Number(r) + 1}"${h ? ` ht="${h * 0.75}" customHeight="1"` : ' hidden="1"'}/>`).join('');
    const cols = Object.entries(s.w).sort((a, b) => a[0] - b[0]).map(([c, w]) => `<col min="${Number(c) + 1}" max="${Number(c) + 1}" width="${w ? +((w - 5) / 7).toFixed(2) : 0}"${w ? '' : ' hidden="1"'} customWidth="1"/>`).join('');
    const { r: fr = 0, c: fc = 0 } = s.freeze || {};
    const pane = fr || fc ? `<pane${fc ? ` xSplit="${fc}"` : ''}${fr ? ` ySplit="${fr}"` : ''} topLeftCell="${cellName(fr, fc)}" activePane="${fr && fc ? 'bottomRight' : fr ? 'bottomLeft' : 'topRight'}" state="frozen"/>` : '';
    put(`xl/worksheets/sheet${si + 1}.xml`, `<worksheet xmlns="${NS}" xmlns:r="${REL}"><dimension ref="A1:${colName(wide - 1)}${Math.max(1, s.rows.length)}"/><sheetViews><sheetView workbookViewId="0"${si ? '' : ' tabSelected="1"'}>${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" customHeight="1" defaultColWidth="13.57"/>${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${rows}${extra}</sheetData>${s.merges.length ? `<mergeCells count="${s.merges.length}">${s.merges.map((m) => `<mergeCell ref="${cellName(m.r, m.c)}:${cellName(m.r + m.rs - 1, m.c + m.cs - 1)}"/>`).join('')}</mergeCells>` : ''}${links.length ? `<hyperlinks>${links.map(([ref], i) => `<hyperlink ref="${ref}" r:id="rId${i + 1}"/>`).join('')}</hyperlinks>` : ''}</worksheet>`);
    if (links.length) put(`xl/worksheets/_rels/sheet${si + 1}.xml.rels`, `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${links.map(([, url], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/hyperlink" Target="${esc(url)}" TargetMode="External"/>`).join('')}</Relationships>`);
  });
  const n = wb.sheets.length;
  put('xl/sharedStrings.xml', `<sst xmlns="${NS}" uniqueCount="${strings.size}">${[...strings.keys()].map((t) => `<si><t xml:space="preserve">${esc(t)}</t></si>`).join('')}</sst>`);
  put('xl/styles.xml', `<styleSheet xmlns="${NS}">${formats.items.length ? `<numFmts count="${formats.items.length}">${formats.items.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(f)}"/>`).join('')}</numFmts>` : ''}<fonts count="${fonts.items.length}">${fonts.items.join('')}</fonts><fills count="${fills.items.length}">${fills.items.join('')}</fills><borders count="${borders.items.length}">${borders.items.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.items.length}">${xfs.items.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  put('xl/workbook.xml', `<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets>${wb.sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr fullCalcOnLoad="1"/></workbook>`);
  put('xl/_rels/workbook.xml.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wb.sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId${n + 2}" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`);
  put('_rels/.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  put('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/>${wb.sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${type}sharedStrings+xml"/></Types>`);
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: `${type}sheet` });
}
