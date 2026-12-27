import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Save, Layers, Trash2, Rocket, Orbit, Globe2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { serializeGalaxyTemplate, serializeSystemTemplate, instantiateGalaxyTemplate } from '@/lib/galaxyTemplate';
import PresetTemplateList from '@/components/universe/PresetTemplateList';
import SaveTemplateForm from '@/components/universe/SaveTemplateForm';

export default function GalaxyTemplateModal({ universeId, galaxies, solarSystems = [], onClose, onChanged }) {
  const [saveKind, setSaveKind] = useState('galaxy');
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('presets');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Save form state
  const [saveName, setSaveName] = useState('');
  const [saveDesc, setSaveDesc] = useState('');
  const [saveGalaxyId, setSaveGalaxyId] = useState('');

  // Apply state
  const [applyingId, setApplyingId] = useState(null);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      const t = await base44.entities.GalaxyTemplate.list('-created_date', 100);
      setTemplates(t);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!saveName.trim() || !saveGalaxyId) return;
    setSaving(true);
    setError('');
    try {
      const templateData = saveKind === 'system'
        ? await serializeSystemTemplate(universeId, saveGalaxyId)
        : await serializeGalaxyTemplate(universeId, saveGalaxyId);
      await base44.entities.GalaxyTemplate.create({
        name: saveName,
        description: saveDesc,
        universe_id: universeId,
        template_data: JSON.stringify(templateData),
      });
      setSaveName('');
      setSaveDesc('');
      setSaveGalaxyId('');
      setTab('browse');
      await loadTemplates();
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to save template');
    }
    setSaving(false);
  };

  const handleApply = async (template) => {
    setApplyingId(template.id);
    setError('');
    try {
      await instantiateGalaxyTemplate(template, universeId);
      if (onChanged) await onChanged();
      onClose();
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to apply template');
    }
    setApplyingId(null);
  };

  const handleApplyPreset = async (key, data, galaxyId) => {
    setApplyingId(key);
    setError('');
    try {
      await instantiateGalaxyTemplate({ template_data: data }, universeId, { galaxyId });
      if (onChanged) await onChanged();
      onClose();
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to add preset');
    }
    setApplyingId(null);
  };

  const handleDelete = async (templateId) => {
    try {
      await base44.entities.GalaxyTemplate.delete(templateId);
      await loadTemplates();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="flex items-center gap-2 text-2xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
            <Layers className="h-6 w-6" /> Universe Templates
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex gap-1 border-b px-6 pt-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <button onClick={() => setTab('presets')}
            className={`rounded-t-lg px-4 py-2 text-sm font-medium transition-colors ${tab === 'presets' ? 'border-x border-t' : 'hover:bg-[hsl(var(--muted))]'}`}
            style={tab === 'presets'
              ? { borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', marginBottom: '-1px' }
              : { color: 'hsl(var(--muted-foreground))' }}>
            Presets
          </button>
          <button onClick={() => setTab('browse')}
            className={`rounded-t-lg px-4 py-2 text-sm font-medium transition-colors ${tab === 'browse' ? 'border-x border-t' : 'hover:bg-[hsl(var(--muted))]'}`}
            style={tab === 'browse'
              ? { borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', marginBottom: '-1px' }
              : { color: 'hsl(var(--muted-foreground))' }}>
            My Templates
          </button>
          <button onClick={() => setTab('save')}
            className={`rounded-t-lg px-4 py-2 text-sm font-medium transition-colors ${tab === 'save' ? 'border-x border-t' : 'hover:bg-[hsl(var(--muted))]'}`}
            style={tab === 'save'
              ? { borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', marginBottom: '-1px' }
              : { color: 'hsl(var(--muted-foreground))' }}>
            Save as Template
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border p-3 text-sm" style={{ borderColor: 'hsl(var(--destructive))', color: 'hsl(var(--destructive))' }}>
              <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {tab === 'presets' && (
            <PresetTemplateList galaxies={galaxies} applyingId={applyingId} onApply={handleApplyPreset} />
          )}

          {tab === 'browse' && (
            loading ? (
              <div className="py-8 text-center text-sm opacity-50">Loading templates...</div>
            ) : templates.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed p-8 text-center" style={{ borderColor: 'hsl(var(--border))' }}>
                <Layers className="mx-auto h-10 w-10 opacity-30" />
                <p className="mt-3 text-sm opacity-60">No galaxy templates yet. Save a galaxy configuration to reuse it later.</p>
                <Button className="mt-3" variant="outline" size="sm" onClick={() => setTab('save')}>Save Your First Template</Button>
              </div>
            ) : (
              <div className="space-y-3">
                {templates.map((t) => {
                  let summary = { galaxy_count: 0, system_count: 0, world_count: 0 };
                  try {
                    const data = JSON.parse(t.template_data);
                    if (data.summary) summary = data.summary;
                    else {
                      summary = {
                        galaxy_count: (data.galaxies || []).length,
                        system_count: (data.systems || []).length,
                        world_count: (data.worlds || []).length,
                      };
                    }
                  } catch {}
                  return (
                    <div key={t.id} className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--popover))' }}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{t.name}</h3>
                          {t.description && (
                            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{t.description}</p>
                          )}
                          <div className="mt-2 flex flex-wrap gap-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                            <span className="flex items-center gap-1"><Globe2 className="h-3 w-3" /> {summary.galaxy_count} {summary.galaxy_count !== 1 ? 'galaxies' : 'galaxy'}</span>
                            <span className="flex items-center gap-1"><Orbit className="h-3 w-3" /> {summary.system_count} {summary.system_count !== 1 ? 'systems' : 'system'}</span>
                            <span className="flex items-center gap-1"><Rocket className="h-3 w-3" /> {summary.world_count} {summary.world_count !== 1 ? 'bodies' : 'body'}</span>
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <Button size="sm" onClick={() => handleApply(t)} disabled={applyingId === t.id}>
                            {applyingId === t.id ? 'Applying...' : 'Apply'}
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(t.id)}>
                            <Trash2 className="h-4 w-4" style={{ color: 'hsl(var(--destructive))' }} />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {tab === 'save' && (
            <SaveTemplateForm kind={saveKind} setKind={setSaveKind} sourceId={saveGalaxyId} setSourceId={setSaveGalaxyId}
              name={saveName} setName={setSaveName} desc={saveDesc} setDesc={setSaveDesc}
              galaxies={galaxies} systems={solarSystems} />
          )}
        </div>

        {tab === 'save' && (
          <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !saveName.trim() || !saveGalaxyId} className="gap-2">
              <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Template'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}