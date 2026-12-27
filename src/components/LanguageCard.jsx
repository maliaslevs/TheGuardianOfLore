import React from 'react';
import { Languages } from 'lucide-react';

// `universeName` null leaves the universe out (where every language is from the same one).
export default function LanguageCard({ language, universeName, worldName, onClick }) {
  return (
    <div
      onClick={onClick}
      className="group cursor-pointer overflow-hidden rounded-2xl border transition-all hover:scale-[1.02] hover:shadow-xl"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
    >
      <div className="flex items-start gap-3 p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl" style={{ background: 'hsl(var(--muted))' }}>
          <Languages className="h-6 w-6" style={{ color: 'hsl(var(--primary))' }} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{language.name}</h3>
          <p className="mt-1 line-clamp-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {language.description || 'No description yet.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {universeName !== null && (
              <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                {universeName || 'Unknown Universe'}
              </span>
            )}
            {worldName && (
              <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'hsl(var(--accent))', color: 'hsl(var(--accent-foreground))' }}>
                {worldName}
              </span>
            )}
            {language.is_multiversal_copy && (
              <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                Synced Copy
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}