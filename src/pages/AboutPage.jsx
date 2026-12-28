import React, { useEffect } from 'react';
import { ChevronRight, Info } from 'lucide-react';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import { useTheme } from '@/lib/ThemeContext';

// Sites and tools whose features inspired this app.
const CREDITS = ['Azgaar\'s Fantasy Map Generator', 'VVD World Building', 'Milanote', 'Titan Craft', 'Pose My Art', 'Polyglot'];

// About the app: opened from the account menu. The acknowledgements stay folded until asked for.
export default function AboutPage() {
  usePageLabel('About');
  const { setThemeName } = useTheme(), muted = { color: 'hsl(var(--muted-foreground))' }, card = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' };
  useEffect(() => { setThemeName('cosmic'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <div className="mx-auto max-w-3xl px-6 py-12">
        <div className="mb-6"><BackLink fallback="/" fallbackLabel="The Guardian of Lore" className="text-sm hover:opacity-70" /></div>
        <h1 className="mb-8 flex items-center gap-3 text-4xl font-bold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}><Info className="h-9 w-9" style={{ color: 'hsl(var(--primary))' }} /> About the app</h1>
        <div className="space-y-6">
          <section className="rounded-xl border p-6" style={card}>
            <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>The Guardian of Lore</h2>
            <p className="mt-2 text-sm leading-relaxed" style={muted}>One place for universe building, made to help authors, dungeon masters and worldbuilding enthusiasts.</p>
          </section>
          <section className="rounded-xl border p-6" style={card}>
            <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Your lore stays yours</h2>
            <p className="mt-2 text-sm leading-relaxed" style={muted}>The Lore Librarian only checks your lore and answers questions about it, like an oracle. It never writes new lore for you. Your lore is never seen or used by anyone else unless you choose to share it with the community.</p>
          </section>
          <details className="group rounded-xl border p-6" style={card}>
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden" style={{ color: 'hsl(var(--card-foreground))' }}>
              <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" /> Acknowledgements
            </summary>
            <p className="mt-3 text-sm leading-relaxed" style={muted}>This app started as a personal project to bring together the author resources and features of sites I have come across. If you morally object to the use of AI to recreate these tools, here are the sites I tried to replicate, so you can use them directly:</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {CREDITS.map((c) => <li key={c} className="rounded-full border px-2.5 py-0.5 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>{c}</li>)}
            </ul>
            <p className="mt-4 text-sm leading-relaxed" style={muted}>The first 130 sea creatures are after <a href="https://sketchfab.com/3d-models/fish-130-76f5d209c9774fdbb3a155fc82146347" target="_blank" rel="noreferrer" className="underline">Fish (130)</a> by <a href="https://sketchfab.com/Matics_0456" target="_blank" rel="noreferrer" className="underline">MATICS 0456</a>, used under the <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a> licence. They were changed for this app: packed smaller, made smoother, recoloured where you choose, and given new movement.</p>
          </details>
        </div>
      </div>
    </div>
  );
}
