import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

// A window over the page: a title, what is in it (scrolls), and buttons below.
export default function Window({ title, hint, icon: Icon, wide = false, busy = false, onClose, children, foot }) {
  const box = useRef(null), shut = useRef(null); shut.current = busy ? null : onClose;
  useEffect(() => {
    const was = document.activeElement, key = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role=alertdialog]')) shut.current?.(); };
    box.current?.focus(); window.addEventListener('keydown', key); return () => { window.removeEventListener('keydown', key); was?.focus?.(); };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="absolute inset-0 bg-black/60" onClick={() => shut.current?.()} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border shadow-2xl outline-none ${wide ? 'max-w-5xl' : 'max-w-2xl'}`} style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{Icon && <Icon className="h-5 w-5 shrink-0" style={{ color: 'hsl(var(--primary))' }} />}<span className="min-w-0 break-words">{title}</span></h2>
            {hint && <p className="mt-0.5 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{hint}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} disabled={busy} aria-label="Close"><X className="h-5 w-5" /></Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {foot && <div className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3" style={{ borderColor: 'hsl(var(--border))' }}>{foot}</div>}
      </div>
    </div>
  );
}
