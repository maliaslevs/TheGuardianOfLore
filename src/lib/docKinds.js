import { FileSpreadsheet, FileText, FileType, PenLine } from 'lucide-react';
import { formatSize } from '@/lib/pdfDocs';

// How each kind of document is shown in lists.
export const docIcon = (d) => (d?.kind === 'sheet' ? FileSpreadsheet : d?.kind === 'written' ? (d.file_name ? FileType : PenLine) : FileText);
const count = (n, word) => `${n || '?'} ${word}${n === 1 ? '' : 's'}`;
export const docLine = (d, { size = true } = {}) => (d.kind === 'sheet' ? `Spreadsheet · ${count(d.page_count, 'sheet')}`
  : d.kind === 'written' ? (d.file_name ? `From ${d.file_name}` : 'Written in the app')
    : `PDF · ${count(d.page_count, 'page')}${size && d.size ? ` · ${formatSize(d.size)}` : ''}`);
