import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Bookmark, Trash2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { confirmDelete } from '@/lib/dialogs';

export default function SavedThemesPanel({ colors, onApply, onColorsChange }) {
  const [themes, setThemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSave, setShowSave] = useState(false);
  const [themeName, setThemeName] = useState('');
  const [activeId, setActiveId] = useState(null);

  const loadThemes = async () => {
    try {
      const list = await base44.entities.CustomTheme.list('-updated_date', 50);
      setThemes(list);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { loadThemes(); }, []);

  const handleSave = async () => {
    if (!themeName.trim()) return;
    try {
      const created = await base44.entities.CustomTheme.create({
        name: themeName.trim(),
        colors: JSON.stringify(colors),
      });
      setThemes(prev => [created, ...prev]);
      setShowSave(false);
      setThemeName('');
      setActiveId(created.id);
    } catch (e) { console.error(e); }
  };

  const handleDelete = async (e, themeId) => {
    e.stopPropagation();
    if (!(await confirmDelete(`the theme “${themes.find(t => t.id === themeId)?.name || ''}”`, 'Places already using its colours keep them. This cannot be undone.'))) return;
    try {
      await base44.entities.CustomTheme.delete(themeId);
      setThemes(prev => prev.filter(t => t.id !== themeId));
      if (activeId === themeId) setActiveId(null);
    } catch (e) { console.error(e); }
  };

  const handleApply = (theme) => {
    try {
      const parsed = JSON.parse(theme.colors);
      onApply(parsed);
      onColorsChange(parsed);
      setActiveId(theme.id);
    } catch (e) { console.error(e); }
  };

  return (
    <div className="mt-4 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="mb-3 flex items-center justify-between">
        <h4 className="text-sm font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>Saved Themes</h4>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowSave(s => !s)}>
          <Bookmark className="h-3.5 w-3.5" /> Save Current
        </Button>
      </div>

      {showSave && (
        <div className="mb-3 flex items-center gap-2">
          <Input
            value={themeName}
            onChange={e => setThemeName(e.target.value)}
            placeholder="Theme name..."
            className="h-8 text-sm"
            onKeyDown={e => e.key === 'Enter' && handleSave()}
          />
          <Button size="sm" onClick={handleSave} disabled={!themeName.trim()}>Save</Button>
        </div>
      )}

      {loading ? (
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Loading...</p>
      ) : themes.length === 0 ? (
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No saved themes yet. Save your current colors to reuse later.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {themes.map(t => {
            let parsed = {};
            try { parsed = JSON.parse(t.colors); } catch (e) {}
            return (
              <button
                key={t.id}
                onClick={() => handleApply(t)}
                className="group relative rounded-lg border-2 p-2 text-left transition-all"
                style={{ borderColor: activeId === t.id ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--background))' }}
              >
                <div className="flex gap-1">
                  {parsed.bg && <div className="h-4 w-4 rounded" style={{ background: parsed.bg }} />}
                  {parsed.primary && <div className="h-4 w-4 rounded" style={{ background: parsed.primary }} />}
                  {parsed.accent && <div className="h-4 w-4 rounded" style={{ background: parsed.accent }} />}
                  {parsed.text && <div className="h-4 w-4 rounded border" style={{ background: parsed.text, borderColor: 'hsl(var(--border))' }} />}
                </div>
                <span className="mt-1 block truncate text-xs font-medium" style={{ color: 'hsl(var(--foreground))' }}>{t.name}</span>
                {activeId === t.id && (
                  <div className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full" style={{ background: 'hsl(var(--primary))' }}>
                    <Check className="h-2.5 w-2.5" style={{ color: 'hsl(var(--primary-foreground))' }} />
                  </div>
                )}
                <button
                  onClick={(e) => handleDelete(e, t.id)}
                  className="absolute bottom-1 right-1 hidden rounded p-0.5 group-hover:block"
                  style={{ background: 'hsl(var(--destructive))' }}
                >
                  <Trash2 className="h-3 w-3" style={{ color: 'hsl(var(--destructive-foreground))' }} />
                </button>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}