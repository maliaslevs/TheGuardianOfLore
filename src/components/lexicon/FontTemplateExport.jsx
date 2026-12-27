import React, { useState } from 'react';
import { FileText, Image, FileCode, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { jsPDF } from 'jspdf';

export default function FontTemplateExport({ characters, writingSystem }) {
  const [exporting, setExporting] = useState(null);

  const dirLabel = writingSystem?.writing_direction === 'rtl' ? 'Right-to-Left'
    : writingSystem?.writing_direction === 'ttb' ? 'Top-to-Bottom'
    : writingSystem?.writing_direction === 'btt' ? 'Bottom-to-Top'
    : 'Left-to-Right';

  const templateData = () => {
    const cols = 4;
    const cellW = 160;
    const cellH = 200;
    const margin = 30;
    const headerH = 60;
    const footerH = 80;
    const rows = Math.ceil(Math.max(characters.length, 1) / cols);
    return { cols, cellW, cellH, margin, headerH, footerH, rows };
  };

  const buildSVGString = () => {
    const { cols, cellW, cellH, margin, headerH, footerH, rows } = templateData();
    const totalW = margin * 2 + cols * cellW;
    const totalH = headerH + rows * cellH + footerH + margin;

    let cells = '';
    characters.forEach((c, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = margin + col * cellW;
      const y = headerH + row * cellH;
      cells += `
        <rect x="${x}" y="${y}" width="${cellW - 10}" height="${cellH - 10}" fill="none" stroke="#666" stroke-width="1.5" rx="6"/>
        <rect x="${x}" y="${y}" width="${cellW - 10}" height="${cellH - 10}" fill="#fafafa"/>
        <line x1="${x}" y1="${y + 80}" x2="${x + cellW - 10}" y2="${y + 80}" stroke="#ccc" stroke-dasharray="4 4"/>
        <line x1="${x + (cellW - 10) / 2}" y1="${y}" x2="${x + (cellW - 10) / 2}" y2="${y + 80}" stroke="#ddd" stroke-dasharray="3 3"/>
        <text x="${x + 8}" y="${y + cellH - 28}" font-size="11" fill="#333">${c.name || ''}</text>
        <text x="${x + 8}" y="${y + cellH - 14}" font-size="10" fill="#888">${c.transliteration || ''} · ${c.unicode_value || ''}</text>
        <text x="${x + cellW - 18}" y="${y + 16}" font-size="9" fill="#aaa" text-anchor="end">${i + 1}</text>`;
    });

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
      <rect width="100%" height="100%" fill="white"/>
      <text x="${margin}" y="${margin + 20}" font-size="18" font-weight="bold" fill="#222">${writingSystem?.name || 'Writing System'} — Font Template</text>
      <text x="${margin}" y="${margin + 38}" font-size="11" fill="#666">Type: ${writingSystem?.script_type || 'alphabet'} · Direction: ${dirLabel}</text>
      ${cells}
      <text x="${margin}" y="${totalH - margin - 30}" font-size="10" fill="#666">Instructions: Draw each glyph inside the dashed box. Use the center lines as guides for alignment.</text>
      <text x="${margin}" y="${totalH - margin - 16}" font-size="10" fill="#666">After drawing, scan or photograph the template and import it into a font creation tool.</text>
    </svg>`;
  };

  const downloadSVG = () => {
    setExporting('svg');
    const svg = buildSVGString();
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(writingSystem?.name || 'writing-system').replace(/\s+/g, '-').toLowerCase()}-template.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setExporting(null);
  };

  const downloadPNG = () => {
    setExporting('png');
    const svg = buildSVGString();
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const { cols, cellW, cellH, margin, headerH, footerH, rows } = templateData();
      const totalW = margin * 2 + cols * cellW;
      const totalH = headerH + rows * cellH + footerH + margin;
      const canvas = document.createElement('canvas');
      canvas.width = totalW;
      canvas.height = totalH;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((pngBlob) => {
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${(writingSystem?.name || 'writing-system').replace(/\s+/g, '-').toLowerCase()}-template.png`;
        a.click();
        URL.revokeObjectURL(pngUrl);
        URL.revokeObjectURL(url);
        setExporting(null);
      });
    };
    img.src = url;
  };

  const downloadPDF = () => {
    setExporting('pdf');
    const { cols, cellW, cellH, margin, headerH, rows } = templateData();
    const totalW = margin * 2 + cols * cellW;
    const pageW = 595;
    const pageH = 842;
    const scale = Math.min((pageW - 40) / totalW, 1.2);
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    pdf.setFontSize(16);
    pdf.text(`${writingSystem?.name || 'Writing System'} — Font Template`, 20, 30);
    pdf.setFontSize(9);
    pdf.text(`Type: ${writingSystem?.script_type || 'alphabet'}  ·  Direction: ${dirLabel}  ·  Characters: ${characters.length}`, 20, 44);

    characters.forEach((c, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 20 + col * (cellW * scale);
      const y = 60 + row * (cellH * scale);
      const w = (cellW - 10) * scale;
      const h = (cellH - 10) * scale;
      if (y + h > pageH - 60) return;
      pdf.setDrawColor(150);
      pdf.setFillColor(250, 250, 250);
      pdf.roundedRect(x, y, w, h, 4, 4, 'FD');
      pdf.setDrawColor(200);
      pdf.setLineDashPattern([2, 2], 0);
      pdf.line(x, y + h * 0.4, x + w, y + h * 0.4);
      pdf.line(x + w / 2, y, x + w / 2, y + h * 0.4);
      pdf.setLineDashPattern([], 0);
      pdf.setFontSize(7);
      pdf.setTextColor(100);
      pdf.text(`${c.name || ''}  ·  ${c.transliteration || ''}  ·  ${c.unicode_value || ''}`, x + 3, y + h - 4);
      pdf.setTextColor(180);
      pdf.text(`${i + 1}`, x + w - 8, y + 8, { align: 'right' });
    });

    pdf.setFontSize(8);
    pdf.setTextColor(100);
    pdf.text('Instructions: Draw each glyph inside the dashed box. Use the center lines as alignment guides.', 20, pageH - 40);
    pdf.text('After drawing, scan or photograph the template and import it into a font creation tool.', 20, pageH - 28);

    pdf.save(`${(writingSystem?.name || 'writing-system').replace(/\s+/g, '-').toLowerCase()}-template.pdf`);
    setExporting(null);
  };

  return (
    <div>
      <div className="mb-6 rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
        <h3 className="mb-2 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>Font Creation Template</h3>
        <p className="mb-4 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Download a template with {characters.length} character {characters.length === 1 ? 'box' : 'boxes'} for your "{writingSystem?.name}" writing system.
          Each box includes the character name, transliteration, Unicode value, and drawing guides.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={downloadPDF} disabled={exporting !== null} className="gap-2">
            <FileText className="h-4 w-4" /> {exporting === 'pdf' ? 'Exporting...' : 'Export PDF'}
          </Button>
          <Button variant="outline" onClick={downloadPNG} disabled={exporting !== null} className="gap-2">
            <Image className="h-4 w-4" /> {exporting === 'png' ? 'Exporting...' : 'Export PNG'}
          </Button>
          <Button variant="outline" onClick={downloadSVG} disabled={exporting !== null} className="gap-2">
            <FileCode className="h-4 w-4" /> {exporting === 'svg' ? 'Exporting...' : 'Export SVG'}
          </Button>
        </div>
      </div>

      <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
        <h3 className="mb-3 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>How It Works</h3>
        <ol className="space-y-3 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>1</span>
            <span><strong style={{ color: 'hsl(var(--foreground))' }}>Download</strong> the template above — it includes a drawing box for each character with guides.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>2</span>
            <span><strong style={{ color: 'hsl(var(--foreground))' }}>Design</strong> your glyphs by drawing each character inside its box.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>3</span>
            <span><strong style={{ color: 'hsl(var(--foreground))' }}>Convert</strong> the completed template into a font using one of the recommended tools in the Resources tab.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>4</span>
            <span><strong style={{ color: 'hsl(var(--foreground))' }}>Import</strong> the finished font file (.ttf, .otf, .woff, .woff2) back into the Fonts tab.</span>
          </li>
        </ol>
      </div>
    </div>
  );
}