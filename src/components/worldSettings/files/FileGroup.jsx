import React from 'react';
import { Upload, Loader2 } from 'lucide-react';

// A card holding one kind of file: its downloads, plus an optional upload control.
export default function FileGroup({ icon: Icon, title, desc, children, upload }) {
  return (
    <section className="rounded-xl border p-5" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-bold" style={{ color: 'hsl(var(--card-foreground))' }}><Icon className="h-5 w-5" /> {title}</h2>
          <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{desc}</p>
        </div>
        {upload && <UploadButton {...upload} />}
      </div>
      {children}
    </section>
  );
}

export function UploadButton({ label, accept, onFile, busy }) {
  return (
    <label className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm font-medium shadow ${busy ? 'pointer-events-none opacity-60' : 'hover:opacity-90'}`}
      style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
      {busy ? 'Uploading…' : label}
      <input type="file" accept={accept} className="hidden" disabled={busy}
        onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onFile(f); }} />
    </label>
  );
}

export function EmptyNote({ children }) {
  return <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{children}</p>;
}