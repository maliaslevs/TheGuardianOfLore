import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { X, Trash2 } from 'lucide-react';
import { FEATURE_UNLOCK_LEVELS } from '@/lib/evolutionDefaults';

const COLOR_OPTIONS = [
  '#64748B', '#14B8A6', '#22C55E', '#F59E0B', '#F97316', '#3B82F6',
  '#6366F1', '#8B5CF6', '#A855F7', '#D946EF', '#EC4899', '#F43F5E',
  '#06B6D4', '#0EA5E9', '#10B981', '#EAB308', '#EF4444', '#7C3AED',
];

export default function EvolutionLevelEditor({ entry, onClose, onSave, onDelete }) {
  const [level, setLevel] = useState(entry?.level || '');
  const [name, setName] = useState(entry?.name || '');
  const [description, setDescription] = useState(entry?.description || '');
  const [color, setColor] = useState(entry?.color || '#7C3AED');
  const [orderIndex, setOrderIndex] = useState(entry?.order_index ?? 0);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!level.trim() || !name.trim()) return;
    setSaving(true);
    await onSave({ level: level.trim(), name: name.trim(), description, color, order_index: Number(orderIndex) });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-xl shadow-2xl"
        style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b p-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--popover-foreground))' }}>
            {entry ? 'Edit Civilization Level' : 'New Civilization Level'}
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="space-y-4 p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-xl font-bold text-white" style={{ background: color }}>
              {level || '?'}
            </div>
            <div className="flex-1">
              <Label>Level</Label>
              <Input value={level} onChange={(e) => setLevel(e.target.value)} placeholder="0-15 or X" className="mt-1" />
              <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Taxonomy opens at Level {FEATURE_UNLOCK_LEVELS.taxonomy} and the Resource Bank at Level {FEATURE_UNLOCK_LEVELS.economy}. A level without a number, like X, locks nothing.</p>
            </div>
            <div className="w-24">
              <Label>Order</Label>
              <Input type="number" value={orderIndex} onChange={(e) => setOrderIndex(e.target.value)} className="mt-1" />
            </div>
          </div>

          <div>
            <Label>Level Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tribal Age" className="mt-1" />
          </div>

          <div>
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe what life is like at this level of civilization..." className="mt-1 min-h-[120px]" />
          </div>

          <div>
            <Label>Badge Color</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className="h-8 w-8 rounded-full border-2"
                  style={{ background: c, borderColor: color === c ? 'hsl(var(--foreground))' : 'transparent' }}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-8 w-8 cursor-pointer rounded-full border-2 border-transparent bg-transparent"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t p-4" style={{ borderColor: 'hsl(var(--border))' }}>
          {entry && onDelete ? (
            <Button variant="destructive" size="sm" className="gap-1" onClick={() => onDelete(entry)}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          ) : <div />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !level.trim() || !name.trim()}>
              {saving ? 'Saving...' : 'Save Level'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}