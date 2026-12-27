import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Upload, Trash2, Star, FileText, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { confirmDelete } from '@/lib/dialogs';

const VALID_FORMATS = ['ttf', 'otf', 'woff', 'woff2'];
const MIME_MAP = {
  'ttf': 'font/ttf', 'otf': 'font/otf', 'woff': 'font/woff', 'woff2': 'font/woff2',
};

export default function FontManager({ writingSystemId, languageId, fonts, setFonts }) {
  const [uploading, setUploading] = useState(false);
  const [fontName, setFontName] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!VALID_FORMATS.includes(ext)) {
      setError(`Unsupported format. Use: ${VALID_FORMATS.join(', ')}`);
      return;
    }
    setError('');
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const created = await base44.entities.ConlangFont.create({
        writing_system_id: writingSystemId, language_id: languageId,
        name: fontName || file.name.replace(/\.[^/.]+$/, ''),
        file_url, format: ext,
        is_default: fonts.length === 0,
      });
      setFonts(prev => [...prev, created]);
      setFontName('');
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setError('Upload failed. Please try again.');
      console.error(err);
    }
    setUploading(false);
  };

  const setDefault = async (id) => {
    await base44.entities.ConlangFont.updateMany(
      { writing_system_id: writingSystemId },
      { $set: { is_default: false } }
    );
    await base44.entities.ConlangFont.update(id, { is_default: true });
    setFonts(prev => prev.map(f => ({ ...f, is_default: f.id === id })));
  };

  const replaceFont = async (id) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ttf,.otf,.woff,.woff2';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!VALID_FORMATS.includes(ext)) { setError(`Unsupported format. Use: ${VALID_FORMATS.join(', ')}`); return; }
      setUploading(true);
      try {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        const updated = await base44.entities.ConlangFont.update(id, { file_url, format: ext });
        setFonts(prev => prev.map(f => f.id === id ? updated : f));
      } catch (err) { console.error(err); }
      setUploading(false);
    };
    input.click();
  };

  const removeFont = async (id) => {
    if (!(await confirmDelete(`the font “${fonts.find(f => f.id === id)?.name || ''}”`, 'Words written with it go back to the next font. This cannot be undone.'))) return;
    await base44.entities.ConlangFont.delete(id);
    const remaining = fonts.filter(f => f.id !== id);
    if (remaining.length > 0 && !remaining.some(f => f.is_default)) {
      await base44.entities.ConlangFont.update(remaining[0].id, { is_default: true });
      remaining[0].is_default = true;
    }
    setFonts(remaining);
  };

  return (
    <div>
      <div className="mb-6 rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
        <h3 className="mb-2 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>Upload Font</h3>
        <p className="mb-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Supported formats: .ttf, .otf, .woff, .woff2. Fonts are associated only with this writing system.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <Label>Font Name (optional)</Label>
            <Input value={fontName} onChange={e => setFontName(e.target.value)} placeholder="e.g. Vothric Serif" className="mt-1 w-56" />
          </div>
          <div>
            <input ref={fileRef} type="file" accept=".ttf,.otf,.woff,.woff2" onChange={handleUpload} className="hidden" id="font-upload" />
            <Button onClick={() => fileRef.current?.click()} disabled={uploading} className="gap-2">
              <Upload className="h-4 w-4" /> {uploading ? 'Uploading...' : 'Choose Font File'}
            </Button>
          </div>
        </div>
        {error && <p className="mt-2 text-sm" style={{ color: 'hsl(var(--destructive))' }}>{error}</p>}
      </div>

      {fonts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12" style={{ borderColor: 'hsl(var(--border))' }}>
          <FileText className="mb-2 h-12 w-12 opacity-20" />
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No fonts imported yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {fonts.map(f => (
            <div key={f.id} className="flex items-center gap-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
              <FileText className="h-5 w-5 shrink-0" style={{ color: 'hsl(var(--muted-foreground))' }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{f.name}</p>
                <p className="text-xs uppercase" style={{ color: 'hsl(var(--muted-foreground))' }}>{f.format}</p>
              </div>
              {f.is_default && (
                <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                  <Check className="h-3 w-3" /> Default
                </span>
              )}
              {!f.is_default && (
                <button onClick={() => setDefault(f.id)} title="Set as default" className="p-1.5 hover:opacity-70">
                  <Star className="h-4 w-4" style={{ color: 'hsl(var(--muted-foreground))' }} />
                </button>
              )}
              <Button variant="ghost" size="sm" onClick={() => replaceFont(f.id)} className="gap-1 text-xs">Replace</Button>
              <button onClick={() => removeFont(f.id)} className="p-1.5 hover:opacity-70">
                <Trash2 className="h-4 w-4" style={{ color: 'hsl(var(--destructive))' }} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}