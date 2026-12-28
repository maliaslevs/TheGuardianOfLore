import LoadingTale from '@/components/LoadingTale';
import React, { lazy, Suspense, useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Layers, Sparkles, DoorOpen, GitBranch, Hourglass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/ThemeContext';
import MultiverseMap from '@/components/MultiverseMap';
import BranchUniverseModal from '@/components/BranchUniverseModal';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import { useDetail } from '@/lib/detailSetting';
import { inComputer } from '@/lib/room/computer';
import { RECORDS_NAME } from '@/lib/multiverse/records';
import { isHalfMade } from '@/lib/starterUniverse';

const MultiverseHall = lazy(() => import('@/components/multiverse/MultiverseHall'));
const VIEW_KEY = 'gol-multiverse-view'; // 'hall' or 'classic': how it was looked at last, on this device
const chosenView = () => { if (inComputer) return 'classic'; try { return localStorage.getItem(VIEW_KEY) || 'hall'; } catch { return 'hall'; } }; // (a room's own screen shows the map)

export default function MultiverseTree() {
  const [universes, setUniverses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [branchSource, setBranchSource] = useState(null);
  const toHall = useLocation().state?.hall; // (through the door of a control room or a page’s large button, which lead to the hall itself)
  const [view, setView] = useState(() => (toHall && !inComputer ? 'hall' : chosenView())), [noGraphics, setNoGraphics] = useState(false), detail = useDetail();
  usePageLabel(view === 'hall' ? RECORDS_NAME : 'Multiverse');
  const { setThemeName, theme } = useTheme();

  useEffect(() => { setThemeName('cosmic'); load(); }, []);

  const load = async () => {
    try { setUniverses((await base44.entities.Universe.list('-created_date')).filter((u) => !isHalfMade(u))); } catch (e) { console.error(e); }
    setLoading(false);
  };

  const choose = (v) => { try { localStorage.setItem(VIEW_KEY, v); } catch { /* storage unavailable */ } setView(v); };

  const branching = branchSource && (
    <BranchUniverseModal
      sourceUniverse={branchSource}
      universe={branchSource}
      onClose={() => setBranchSource(null)}
      onBranched={() => { setBranchSource(null); load(); }}
    />
  );

  if (view === 'hall') {
    const waiting = <div className="fixed inset-0 flex items-center justify-center bg-black text-white"><LoadingTale /></div>;
    if (loading) return waiting;
    // the hall is built for the universes there are, and as finely as this device draws: anew when either changes
    const key = `${detail}|${universes.map((u) => [u.id, u.name, u.parent_universe_id, u.theme, u.accent_color, u.cover_image].join('~')).join('|')}`;
    return (
      <Suspense fallback={waiting}>
        <MultiverseHall key={key} universes={universes} onBranch={setBranchSource} onChanged={(id, patch) => setUniverses((l) => l.map((u) => (u.id === id ? { ...u, ...patch } : u)))} onClassic={() => choose('classic')} onNoGraphics={() => { setNoGraphics(true); setView('classic'); }} />
        {branching}
      </Suspense>
    );
  }

  const roots = universes.filter(u => !u.parent_universe_id || !universes.some(o => o.id === u.parent_universe_id));
  const branchCount = universes.length - roots.length;

  return (
    <div className="min-h-screen" style={{ background: theme.bgGradient || 'hsl(var(--background))' }}>
      <div className="mx-auto max-w-5xl px-6 py-12">
        <div className="mb-6"><BackLink fallback="/" fallbackLabel="The Guardian of Lore" className="text-sm hover:opacity-70" /></div>

        <header className="mb-6">
          <h1 className="flex items-center gap-3 text-4xl font-bold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}>
            <Layers className="h-9 w-9" style={{ color: theme.accent }} />
            Multiverse Overview
          </h1>
          <p className="mt-2 text-lg" style={{ color: 'hsl(var(--muted-foreground))' }}>
            A branched-timeline map of every linked universe. Click any node to open it, or branch a universe to explore a divergent path.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: theme.accent || 'hsl(var(--primary))' }} /> {roots.length} root {roots.length === 1 ? 'timeline' : 'timelines'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
              <GitBranch className="h-3 w-3" style={{ color: 'hsl(var(--primary))' }} /> {branchCount} {branchCount === 1 ? 'branch' : 'branches'}
            </span>
            <Link to="/multiverse/time" className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
              <Hourglass className="h-3 w-3" style={{ color: 'hsl(var(--primary))' }} /> Time across worlds
            </Link>
            {!inComputer && !noGraphics && <button type="button" onClick={() => choose('hall')} className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}><DoorOpen className="h-3 w-3" style={{ color: 'hsl(var(--primary))' }} /> Hall of doors, in 3D</button>}
            {noGraphics && <span className="px-1 py-1" style={{ color: 'hsl(var(--muted-foreground))' }}>The 3D hall could not be drawn on this device, so here is the map.</span>}
          </div>
        </header>

        {loading ? (
          <div className="flex items-center justify-center py-32">
            <LoadingTale />
          </div>
        ) : universes.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-32" style={{ borderColor: 'hsl(var(--border))' }}>
            <Sparkles className="mb-4 h-16 w-16 opacity-20" />
            <h2 className="text-xl font-semibold" style={{ color: 'hsl(var(--muted-foreground))' }}>No universes yet</h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Create a universe, then branch it into new timelines here.</p>
            <Link to="/" className="mt-6"><Button className="gap-2"><Layers className="h-4 w-4" /> Go Home</Button></Link>
          </div>
        ) : (
          <>
            <MultiverseMap universes={universes} onBranch={setBranchSource} theme={theme} />
            <p className="mt-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Tip: click a node to open its universe, or tap <span className="font-medium">⎇ Branch</span> on a node to create a linked timeline branch.
            </p>
          </>
        )}
      </div>

      {branching}
    </div>
  );
}