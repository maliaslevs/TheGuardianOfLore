import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Bookmark, Search, Trash2, Upload, Loader2 } from 'lucide-react';
import { confirmDelete } from '@/lib/dialogs';

export default function MapTemplateGallery({ universeId, worldId, onClose, onApply }) {
  const [templates, setTemplates] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTemplates();
  }, [universeId]);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const all = await base44.entities.MapTemplate.filter({ universe_id: universeId });
      setTemplates(all);
      setFiltered(all);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  useEffect(() => {
    let result = templates;
    if (scope === 'world' && worldId) {
      result = result.filter(t => t.world_id === worldId);
    } else if (scope === 'universe') {
      result = result.filter(t => !t.world_id);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(t =>
        t.name.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q)
      );
    }
    setFiltered(result);
  }, [search, scope, templates, worldId]);

  const handleApply = async (template) => {
    if (await onApply(template)) onClose();
  };

  const handleDelete = async (template) => {
    if (!(await confirmDelete(`the template “${template.name}”`, 'Maps it was used on are not changed. This cannot be undone.'))) return;
    try {
      await base44.entities.MapTemplate.delete(template.id);
      setTemplates(prev => prev.filter(t => t.id !== template.id));
    } catch (err) { console.error(err); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex w-full max-w-4xl flex-col rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', maxHeight: '80vh' }}>
        <div className="flex items-center justify-between border-b p-5" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="flex items-center gap-2 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
            <Bookmark className="h-5 w-5" /> Map Templates
          </h2>
          <button onClick={onClose} className="rounded-md p-1 hover:bg-[hsl(var(--muted))]">
            <X className="h-5 w-5" style={{ color: 'hsl(var(--muted-foreground))' }} />
          </button>
        </div>

        <div className="flex items-center gap-3 border-b p-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'hsl(var(--muted-foreground))' }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search templates..."
              className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm"
              style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}
            />
          </div>
          <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
            <button onClick={() => setScope('all')}
              className="rounded-md px-3 py-1.5 text-xs font-medium"
              style={scope === 'all' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
              All
            </button>
            <button onClick={() => setScope('universe')}
              className="rounded-md px-3 py-1.5 text-xs font-medium"
              style={scope === 'universe' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
              Universe
            </button>
            <button onClick={() => setScope('world')}
              className="rounded-md px-3 py-1.5 text-xs font-medium"
              style={scope === 'world' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
              This World
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'hsl(var(--muted-foreground))' }} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Bookmark className="mb-3 h-10 w-10 opacity-20" />
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {search ? 'No templates match your search' : 'No templates saved yet — save your favorite continent configurations to reuse them later'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {filtered.map(t => (
                <div key={t.id}
                  className="group flex flex-col overflow-hidden rounded-xl border"
                  style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
                  <div className="relative aspect-[4/3] overflow-hidden" style={{ background: '#0a0a12' }}>
                    {t.preview_image ? (
                      <img src={t.preview_image} alt={t.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Bookmark className="h-8 w-8 opacity-20" style={{ color: 'hsl(var(--muted-foreground))' }} />
                      </div>
                    )}
                    <button
                      onClick={() => handleDelete(t)}
                      className="absolute right-2 top-2 rounded-md bg-black/50 p-1.5 opacity-0 transition-opacity group-hover:opacity-100"
                      title="Delete template"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-white" />
                    </button>
                  </div>
                  <div className="flex flex-1 flex-col p-3">
                    <h3 className="truncate text-sm font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{t.name}</h3>
                    {t.description && (
                      <p className="mt-1 line-clamp-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{t.description}</p>
                    )}
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <span className="text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{t.scale_type}</span>
                      <button
                        onClick={() => handleApply(t)}
                        className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium"
                        style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}
                      >
                        <Upload className="h-3 w-3" /> Apply
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}