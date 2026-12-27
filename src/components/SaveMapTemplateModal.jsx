import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Bookmark, Loader2 } from 'lucide-react';

export default function SaveMapTemplateModal({ mapData, universeId, worldId, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [scope, setScope] = useState('universe');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    if (!name.trim()) return;
    if (!mapData?.canvas_data) {
      setError('No map data yet — sculpt or generate terrain first, then try saving the template.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      // a small picture of the map, kept as a file
      const preview = mapData.preview_url || await (async () => {
        const canvas = document.querySelector('canvas'); if (!canvas?.width) return '';
        const c = document.createElement('canvas'); c.width = 400; c.height = Math.round((400 * canvas.height) / canvas.width); c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
        const blob = await new Promise((r) => { c.toBlob(r, 'image/jpeg', 0.8); });
        return (await base44.integrations.Core.UploadFile({ file: new File([blob], 'map-template.jpg', { type: 'image/jpeg' }) })).file_url;
      })().catch((e) => { console.warn('No picture for this template', e); return ''; });
      // the shape of the land is a file of its own: the template remembers which
      let canvas_data = mapData.canvas_data;
      if (mapData.heightmap_url) canvas_data = JSON.stringify({ ...JSON.parse(canvas_data), land: { heightmap_url: mapData.heightmap_url, cols: mapData.cols, rows: mapData.rows, sea_level: mapData.sea_level } });

      await base44.entities.MapTemplate.create({
        name: name.trim(),
        description: description.trim(),
        universe_id: universeId,
        world_id: scope === 'world' ? worldId : '',
        canvas_data,
        preview_image: preview,
        scale_type: mapData.scale_type || 'continent',
        width: mapData.width || 800,
        height: mapData.height || 600,
      });
      onSaved?.();
      onClose();
    } catch (err) {
      console.error(err);
      setError('Failed to save template. Please try again.');
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
            <Bookmark className="h-5 w-5" /> Save as Template
          </h2>
          <button onClick={onClose} className="rounded-md p-1 hover:bg-[hsl(var(--muted))]">
            <X className="h-5 w-5" style={{ color: 'hsl(var(--muted-foreground))' }} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Template Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Pangaea-style Supercontinent"
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}
              autoFocus
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Description (optional)</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Notes about this terrain configuration..."
              rows={3}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Save scope</label>
            <div className="flex gap-2">
              <button
                onClick={() => setScope('universe')}
                className="flex-1 rounded-lg border px-3 py-2 text-sm"
                style={scope === 'universe'
                  ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' }
                  : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}
              >
                Universe-wide
              </button>
              <button
                onClick={() => setScope('world')}
                className="flex-1 rounded-lg border px-3 py-2 text-sm"
                style={scope === 'world'
                  ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' }
                  : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}
              >
                This world only
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-lg px-3 py-2 text-xs" style={{ background: 'hsl(var(--destructive))', color: 'hsl(var(--destructive-foreground))' }}>
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!name.trim() || saving}
              className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
              style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bookmark className="h-4 w-4" />}
              Save Template
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}