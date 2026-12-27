import React from 'react';
import { FileSpreadsheet, FileText, PenLine } from 'lucide-react';
import { docSnippet, parsePage } from '@/lib/pdfDocs';

const previewRows = (doc) => { try { return JSON.parse(doc.page_settings || '{}').preview || []; } catch { return []; } };

// The little page shown for a document: a picture of a PDF's first page, the
// start of a written document's text, or a spreadsheet's first cells.
export default function DocThumb({ doc, className = '' }) {
  if (doc?.kind === 'written') {
    const ps = parsePage(doc.page_settings);
    const text = docSnippet(doc, 260);
    return (
      <div className={`relative flex aspect-[3/4] flex-col overflow-hidden bg-white p-3 text-left text-gray-800 ${className}`} style={{ fontFamily: ps.font }}>
        <p className="mb-1 line-clamp-2 text-[11px] font-bold leading-tight" style={ps.heading_font ? { fontFamily: ps.heading_font } : undefined}>{doc.title || 'Untitled'}</p>
        {text
          ? <p className="text-[8px] leading-snug text-gray-600">{text}</p>
          : <p className="text-[9px] italic text-gray-400">Nothing written yet</p>}
        <span className="absolute bottom-1.5 right-1.5 flex items-center gap-0.5 rounded bg-gray-900/70 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-white">
          <PenLine className="h-2.5 w-2.5" /> Written
        </span>
      </div>
    );
  }
  if (doc?.kind === 'sheet') {
    const rows = previewRows(doc);
    const cols = Math.max(1, ...rows.map((r) => r.length));
    return (
      <div className={`relative flex aspect-[3/4] flex-col overflow-hidden bg-white text-left text-gray-800 ${className}`}>
        <p className="line-clamp-2 bg-emerald-700 px-2 py-1 text-[10px] font-bold leading-tight text-white">{doc.title || 'Untitled'}</p>
        <div className="grid flex-1 content-start" style={{ gridTemplateColumns: `repeat(${Math.max(3, cols)}, minmax(0, 1fr))` }}>
          {Array.from({ length: 14 }, (_, r) => Array.from({ length: Math.max(3, cols) }, (_x, c) => (
            <span key={`${r}:${c}`} className={`h-[13px] truncate border-b border-r border-gray-200 px-0.5 text-[7px] leading-[12px] ${r ? '' : 'bg-gray-100 font-semibold'}`}>{rows[r]?.[c] || ''}</span>
          )))}
        </div>
        <span className="absolute bottom-1.5 right-1.5 flex items-center gap-0.5 rounded bg-gray-900/70 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-white">
          <FileSpreadsheet className="h-2.5 w-2.5" /> Sheet
        </span>
      </div>
    );
  }
  return (
    <div className={`flex aspect-[3/4] items-center justify-center overflow-hidden bg-white ${className}`}>
      {doc?.thumbnail_url ? <img src={doc.thumbnail_url} alt="" draggable={false} className="h-full w-full object-contain" /> : <FileText className="h-8 w-8 text-gray-400" />}
    </div>
  );
}
