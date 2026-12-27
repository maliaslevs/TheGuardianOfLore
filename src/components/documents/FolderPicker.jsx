import React, { useState } from 'react';
import { X, Folder as FolderIcon, FolderOpen, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { childrenOf } from '@/lib/docFolders';

// Choose a folder to move documents (or a folder) into.
export function MoveToFolderDialog({ folders, title = 'Move to folder', current = '', exclude = new Set(), onPick, onClose }) {
  const [sel, setSel] = useState(current || '');
  const row = (f, depth) => {
    if (exclude.has(f.id)) return null;
    const on = sel === f.id;
    return (
      <React.Fragment key={f.id}>
        <button onClick={() => setSel(f.id)} className={`flex w-full items-center gap-2 rounded-lg py-1.5 pr-3 text-left text-sm ${on ? 'bg-primary text-primary-foreground' : 'text-card-foreground hover:bg-muted'}`}
          style={{ paddingLeft: 12 + depth * 16 }}>
          {on ? <FolderOpen className="h-4 w-4 shrink-0" /> : <FolderIcon className="h-4 w-4 shrink-0" style={{ color: f.color || undefined }} />}
          <span className="truncate">{f.name}</span>
        </button>
        {childrenOf(folders, f.id).map((c) => row(c, depth + 1))}
      </React.Fragment>
    );
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[80vh] w-full max-w-sm flex-col rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-bold text-card-foreground">{title}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto p-3">
          <button onClick={() => setSel('')} className={`flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm ${sel === '' ? 'bg-primary text-primary-foreground' : 'text-card-foreground hover:bg-muted'}`}>
            <Home className="h-4 w-4" /> Not in a folder (top level)
          </button>
          {childrenOf(folders, '').map((f) => row(f, 0))}
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onPick(sel)} disabled={sel === (current || '')}>Move here</Button>
        </div>
      </div>
    </div>
  );
}

// A dropdown of folders (indented), for a document's side panel.
export function FolderSelect({ folders, value, onChange, className = '', style, allOption = false }) {
  const opts = [];
  const walk = (parent, depth) => childrenOf(folders, parent).forEach((f) => { opts.push([f.id, `${'\u2003'.repeat(depth)}${f.name}`]); walk(f.id, depth + 1); });
  walk('', 0);
  return (
    <select value={value || ''} onChange={(e) => onChange(e.target.value)} className={className} style={style}>
      {value === '__all' || allOption ? <option value="__all">All folders</option> : null}
      <option value="">Not in a folder</option>
      {opts.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
  );
}
