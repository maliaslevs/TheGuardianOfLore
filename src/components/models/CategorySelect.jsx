import React from 'react';
import { promptDialog } from '@/lib/dialogs';

const NEW = '\u0000new';
// Which category a model is in. groups: [[team, names]…] · usual: what the first choice says · onChange(name or '') · onNew(name): one was made up
export default function CategorySelect({ value = '', groups, usual, onChange, onNew, label = 'Category', placeholder = null, className = '' }) {
  const pick = async (v) => {
    if (v !== NEW) { onChange(v); return; }
    const name = String(await promptDialog({ title: 'New category', placeholder: 'e.g. Throne room, Elven guard', confirmLabel: 'Create' }) || '').trim().slice(0, 40); if (!name) return;
    onNew(name); onChange(name);
  };
  const known = !value || groups.some(([, l]) => l.includes(value));
  return (
    <select aria-label={label} value={placeholder ? '\u0000' : value} onChange={(e) => pick(e.target.value)} className={`h-9 rounded-md border px-2 text-sm ${className}`} style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}>
      {placeholder && <option value={'\u0000'} disabled>{placeholder}</option>}
      <option value="">{usual}</option>
      {!known && <option value={value}>{value}</option>}
      <option value={NEW}>New category…</option>
      {groups.map(([team, l]) => l.length > 0 && <optgroup key={team} label={team}>{l.map((n) => <option key={n} value={n}>{n}</option>)}</optgroup>)}
    </select>
  );
}
