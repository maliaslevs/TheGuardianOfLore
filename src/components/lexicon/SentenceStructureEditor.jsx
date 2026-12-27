import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { wordOrder } from '@/lib/translate';
import useDragSort, { moveItem } from '@/hooks/useDragSort';
import DragHandle from '@/components/DragHandle';

const SLOTS = [
  { key: 'S', label: 'Subject', color: '#3B82F6' },
  { key: 'V', label: 'Verb', color: '#10B981' },
  { key: 'O', label: 'Object', color: '#F59E0B' },
];

const PRESETS = [
  { name: 'SVO', pattern: ['S', 'V', 'O'], desc: 'English, Chinese' },
  { name: 'SOV', pattern: ['S', 'O', 'V'], desc: 'Japanese, Korean' },
  { name: 'VSO', pattern: ['V', 'S', 'O'], desc: 'Arabic, Welsh' },
  { name: 'VOS', pattern: ['V', 'O', 'S'], desc: 'Malagasy' },
  { name: 'OVS', pattern: ['O', 'V', 'S'], desc: 'Klingon' },
  { name: 'OSV', pattern: ['O', 'S', 'V'], desc: 'Yoda' },
];

export default function SentenceStructureEditor({ structure, onUpdate }) {
  const pattern = wordOrder(structure?.pattern);

  const moveSlot = (idx, dir) => {
    const next = [...pattern];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    onUpdate({ ...structure, pattern: next });
  };

  const slotSort = useDragSort({ onDrop: (from, to) => onUpdate({ ...structure, pattern: moveItem(pattern, from, to) }) });
  const applyPreset = (presetPattern) => {
    onUpdate({ ...structure, pattern: [...presetPattern] });
  };

  const slotMeta = (key) => SLOTS.find(s => s.key === key) || { key, label: key, color: '#6B7280' };

  return (
    <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
      <h4 className="mb-1 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>Sentence Structure</h4>
      <p className="mb-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>The order of subject, verb and object in your language. The translator puts them in this order; every other word stays where it is.</p>

      <div className="mb-3">
        <span className="mb-1.5 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Presets</span>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map(p => (
            <button key={p.name} onClick={() => applyPreset(p.pattern)}
              className="rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:opacity-80"
              style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))',
                color: JSON.stringify(pattern) === JSON.stringify(p.pattern) ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))' }}
              title={p.desc}>
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3">
        <span className="mb-1.5 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Word Order</span>
        <div className="flex flex-wrap items-center gap-1.5 rounded-md border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
          {pattern.map((key, idx) => {
            const meta = slotMeta(key);
            return (
              <div key={idx} {...slotSort.item(idx)} className="flex items-center" style={slotSort.style(idx)}>
                <div className="flex items-center gap-1 rounded-md py-1 pl-1 pr-2.5 text-xs font-medium text-white" style={{ background: meta.color }}>
                  <DragHandle {...slotSort.handle(idx)} size="h-3 w-3" className="text-white/70 hover:text-white" />
                  {meta.label}
                </div>
                {idx < pattern.length - 1 && (
                  <div className="mx-0.5 flex flex-col">
                    <button onClick={() => moveSlot(idx, -1)} disabled={idx === 0} className="disabled:opacity-20"><ChevronLeft className="h-3 w-3 rotate-90" style={{ color: 'hsl(var(--muted-foreground))' }} /></button>
                    <button onClick={() => moveSlot(idx, 1)} disabled={idx === pattern.length - 1} className="disabled:opacity-20"><ChevronRight className="h-3 w-3 rotate-90" style={{ color: 'hsl(var(--muted-foreground))' }} /></button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}