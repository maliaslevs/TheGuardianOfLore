import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Plus, Globe2, Rocket, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import LoreCategorySelect from '@/components/lore/LoreCategorySelect';
import { uploadToLibrary } from '@/lib/imageLibrary';

const CATEGORIES = [
  { value: 'character', label: 'Character & People' },
  { value: 'location', label: 'Location & Places' },
  { value: 'faction', label: 'Faction / Order / Nation' },
  { value: 'artifact', label: 'Artifact & Object' },
  { value: 'event', label: 'Event & Lore Document' },
  { value: 'history', label: 'History & Chronicle' },
  { value: 'religion', label: 'Religion & Faith' },
  { value: 'deity', label: 'Deity & Divine Being' },
  { value: 'species', label: 'Species & Flora/Fauna' },
];

export default function CreateLoreModal({ universes, worlds, onClose, onCreated }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('character');
  const [customCategory, setCustomCategory] = useState('');
  const [body, setBody] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [selectedUniverse, setSelectedUniverse] = useState(null);
  const [selectedWorld, setSelectedWorld] = useState(null);
  const [fields, setFields] = useState({});
  const [fieldName, setFieldName] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const filteredWorlds = useMemo(() => {
    if (!selectedUniverse) return [];
    return worlds.filter(w => w.universe_id === selectedUniverse.id && (w.planet_type || 'habitable_planet') === 'habitable_planet');
  }, [selectedUniverse, worlds]);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      // saved to the Images library too, for reuse on other cards
      const asset = await uploadToLibrary(file, { universe_id: selectedUniverse?.id || '' });
      setCoverImage(asset.url);
    } catch (err) { console.error(err); }
    setUploading(false);
  };

  const handleAddField = () => {
    if (!fieldName.trim()) return;
    setFields(prev => ({ ...prev, [fieldName.trim()]: '' }));
    setFieldName('');
  };

  const handleSave = async () => {
    if (!title.trim() || !selectedUniverse || !selectedWorld) return;
    setSaving(true);
    try {
      await base44.entities.LoreEntry.create({
        world_id: selectedWorld.id,
        universe_id: selectedUniverse.id,
        title,
        category,
        custom_category: category === 'custom' ? customCategory : '',
        cover_image: coverImage,
        structured_fields: JSON.stringify(fields),
        body,
        relationships: '[]',
        order: 0,
      });
      onCreated();
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col overflow-y-auto border-l shadow-2xl"
        style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b px-6 py-4"
          style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }}>
          <h2 className="flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>
            <Plus className="h-5 w-5" /> New Lore Card
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex-1 space-y-5 p-6">
          <div>
            <Label>Destination Universe</Label>
            <div className="mt-1 max-h-32 space-y-1 overflow-y-auto">
              {universes.map(u => (
                <button
                  key={u.id}
                  onClick={() => { setSelectedUniverse(u); setSelectedWorld(null); }}
                  className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors"
                  style={selectedUniverse?.id === u.id
                    ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                    : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
                >
                  {u.cover_image ? <img src={u.cover_image} alt="" className="h-5 w-5 rounded object-cover" /> : <Globe2 className="h-4 w-4" />}
                  <span className="font-medium">{u.name}</span>
                </button>
              ))}
            </div>
          </div>

          {selectedUniverse && (
            <div>
              <Label>Destination World</Label>
              {filteredWorlds.length === 0 ? (
                <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No habitable worlds in this universe.</p>
              ) : (
                <div className="mt-1 max-h-32 space-y-1 overflow-y-auto">
                  {filteredWorlds.map(w => (
                    <button
                      key={w.id}
                      onClick={() => setSelectedWorld(w)}
                      className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors"
                      style={selectedWorld?.id === w.id
                        ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                        : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      <span className="font-medium">{w.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <Label>Title</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Enter entry title..." className="mt-1" disabled={!selectedWorld} />
          </div>

          <div>
            <Label>Category</Label>
            <LoreCategorySelect builtIns={CATEGORIES} category={category} customCategory={customCategory} disabled={!selectedWorld}
              onChange={(c, n) => { setCategory(c); setCustomCategory(n); }} />
          </div>

          <div>
            <Label>Cover Image</Label>
            <div className="mt-1 flex items-center gap-3">
              {coverImage && <img src={coverImage} alt="cover" className="h-16 w-16 rounded-lg object-cover" />}
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-4 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
                <ImageIcon className="h-4 w-4" />
                {uploading ? 'Uploading...' : 'Upload Image'}
                <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
              </label>
            </div>
          </div>

          <div>
            <Label>Quick Fields</Label>
            <div className="mt-1 space-y-2">
              {Object.entries(fields).map(([key, val]) => (
                <div key={key} className="flex items-center gap-2">
                  <Input value={key} readOnly className="w-1/3" />
                  <Input value={val} onChange={e => setFields(prev => ({ ...prev, [key]: e.target.value }))} className="flex-1" placeholder="Value..." />
                  <Button variant="ghost" size="icon" onClick={() => setFields(prev => { const c = { ...prev }; delete c[key]; return c; })}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <div className="flex gap-2">
                <Input value={fieldName} onChange={e => setFieldName(e.target.value)} placeholder="New field name..." onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddField())} />
                <Button variant="outline" size="sm" onClick={handleAddField}><Plus className="h-3 w-3" /></Button>
              </div>
            </div>
          </div>

          <div>
            <Label>Description / Body</Label>
            <Textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Write the lore entry content..." className="mt-1" rows={5} />
          </div>
        </div>

        <div className="sticky bottom-0 flex justify-end gap-2 border-t px-6 py-4"
          style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !title.trim() || !selectedWorld} className="gap-2">
            <Plus className="h-4 w-4" />
            {saving ? 'Creating...' : 'Create Card'}
          </Button>
        </div>
      </div>
    </div>
  );
}