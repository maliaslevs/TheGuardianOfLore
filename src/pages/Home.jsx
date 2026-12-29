import LoadingTale from '@/components/LoadingTale';
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Plus, Globe2, Sparkles, MoreVertical, Trash2, Layers, Copy, Archive, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useTheme, THEMES } from '@/lib/ThemeContext';
import { applyUniverseTheme, universeLook } from '@/lib/applyWorldTheme';
import CoverImageField from '@/components/CoverImageField';
import { duplicateUniverse } from '@/lib/duplicateUniverse';
import { seedTutorialUniverse } from '@/lib/tutorialUniverse';
import { fillOurUniverse, OUR_UNIVERSE, startToday } from '@/lib/ourUniverse';
import { giveUniverseA, isHalfMade, UNIVERSE_A, useStarterWords } from '@/lib/starterUniverse';
import { inComputer } from '@/lib/room/computer';
import WelcomePopup from '@/components/WelcomePopup';
import RecordsBanner from '@/components/multiverse/RecordsBanner';
import UserMenu from '@/components/UserMenu';
import DeleteUniverseDialog from '@/components/DeleteUniverseDialog';
import { initStardateFields } from '@/lib/universalStardate';
import { rememberDoor } from '@/lib/multiverse/records';
import { usePageLabel } from '@/lib/navHistory';
import { alertDialog, promptDialog } from '@/lib/dialogs';

export default function Home() {
  const [universes, setUniverses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useSearchParams(); // ?new=1: begin with creating a universe (from the hall of the multiverse)
  const navigate = useNavigate(), [fromHall] = useState(params.get('new') === '1'); // a universe made then is entered at once, to set up its control room
  const [showCreate, setShowCreate] = useState(params.get('new') === '1'); // or 'ours': beginning from the real universe
  const [showWelcome, setShowWelcome] = useState(false);
  const starting = useStarterWords(); // Universe A being made, in words
  const { setThemeName } = useTheme();
  const themeApi = useTheme();

  usePageLabel('The Guardian of Lore');
  useEffect(() => {
    if (params.has('new')) setParams({}, { replace: true });
    loadUniverses();
    if (!inComputer) giveUniverseA().then(loadUniverses);
    if (!localStorage.getItem('cosmolore_welcome_seen')) {
      setShowWelcome(true);
    }
  }, []);

  const handleStartTutorial = async () => {
    const universe = await seedTutorialUniverse(); await giveUniverseA(); // (leaving the page would stop it halfway)
    localStorage.setItem('cosmolore_welcome_seen', '1');
    setShowWelcome(false);
    window.location.href = `/universe/${universe.id}/home`;
  };

  const handleCloseWelcome = () => {
    localStorage.setItem('cosmolore_welcome_seen', '1');
    setShowWelcome(false);
  };

  const loadUniverses = async () => {
    try {
      const data = await base44.entities.Universe.list('-created_date');
      setUniverses(data.filter((u) => !isHalfMade(u)));
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  // ours: fill it with the real universe · onProgress(words)
  const handleCreate = async (data, ours, onProgress) => {
    let made = null;
    try {
      made = await base44.entities.Universe.create(data);
      if (ours) { await fillOurUniverse(made.id, onProgress); await giveUniverseA(); if (!fromHall) { window.location.href = `/universe/${made.id}/home`; return; } }
      if (fromHall) { rememberDoor(made.id); navigate(`/universe/${made.id}`, { state: { hall: true } }); return; }
      setShowCreate(false);
      loadUniverses();
    } catch (err) {
      console.error(err);
      if (made) { setShowCreate(false); loadUniverses(); alertDialog({ title: 'Not everything was added', message: `“${data.name}” was made, but something went wrong while filling it (${err?.message || 'no connection'}). Delete it and try again.` }); return; }
      alertDialog({ title: 'Couldn’t create the universe', message: err?.message || 'Please try again.' });
    }
  };

  // onStart: called once a name is chosen (the card shows its spinner from then on)
  const handleDuplicate = async (universe, onStart) => {
    const name = await promptDialog({ title: 'Duplicate universe', message: 'Name for the copy:', defaultValue: `${universe.name} (Copy)`, confirmLabel: 'Duplicate' });
    if (!name?.trim()) return;
    onStart?.();
    try {
      await duplicateUniverse(universe, name.trim());
      loadUniverses();
    } catch (err) {
      console.error(err);
      loadUniverses();
      alertDialog({ title: 'Couldn’t duplicate the universe', message: err?.message || 'Please try again.' });
    }
  };

  const [pendingDelete, setPendingDelete] = useState(null);

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <div className="mx-auto max-w-7xl px-6 py-12">
        <header className="mb-12 flex flex-wrap items-center justify-between gap-x-4 gap-y-5">
          <div>
            <h1 className="text-5xl font-bold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}>
              The Guardian of Lore
            </h1>
            <p className="mt-2 text-lg" style={{ color: 'hsl(var(--muted-foreground))' }}>
              The all-encompassing universe & world building studio
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/multiversal" className="flex items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors hover:bg-[hsl(var(--muted))]"
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
              <Layers className="h-4 w-4" /> Multiversal Library
            </Link>
            <Link to="/backup" title="Download or upload all your universes" className="flex items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors hover:bg-[hsl(var(--muted))]"
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
              <Archive className="h-4 w-4" /> Backup
            </Link>
            <UserMenu />
            <Button onClick={() => setShowCreate(true)} size="lg" className="gap-2">
              <Plus className="h-5 w-5" /> New Universe
            </Button>
          </div>
        </header>

        <RecordsBanner />

        {loading ? (
          <div className="flex items-center justify-center py-32">
            <LoadingTale />
          </div>
        ) : universes.length === 0 && !starting ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-32" style={{ borderColor: 'hsl(var(--border))' }}>
            <Globe2 className="mb-4 h-16 w-16 opacity-20" />
            <h2 className="text-xl font-semibold" style={{ color: 'hsl(var(--muted-foreground))' }}>No universes yet</h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Create your first universe to begin building.</p>
            <Button onClick={() => setShowCreate(true)} className="mt-6 gap-2">
              <Sparkles className="h-4 w-4" /> Start Building
            </Button>
            <Button variant="outline" onClick={() => setShowCreate('ours')} className="mt-3 gap-2">
              <Globe2 className="h-4 w-4" /> Start from our universe
            </Button>
            <Link to="/backup" className="mt-3 text-sm underline opacity-70 hover:opacity-100" style={{ color: 'hsl(var(--foreground))' }}>or upload a backup or a shared universe</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {starting && <StarterCard words={starting} />}
            {universes.map(u => (
              <UniverseCard key={u.id} universe={u} onDelete={setPendingDelete} onDuplicate={handleDuplicate} />
            ))}
          </div>
        )}
      </div>

      {showCreate && <CreateUniverseModal ours={showCreate === 'ours'} onClose={() => setShowCreate(false)} onCreate={handleCreate} />}
      {pendingDelete && (
        <DeleteUniverseDialog universe={pendingDelete} onClose={() => setPendingDelete(null)}
          onDeleted={() => { setPendingDelete(null); loadUniverses(); }} />
      )}
      {showWelcome && <WelcomePopup onClose={handleCloseWelcome} onStartTutorial={handleStartTutorial} />}
    </div>
  );
}

// Where Universe A will be, while it is being made
function StarterCard({ words }) {
  return (
    <div role="status" className="relative overflow-hidden rounded-2xl border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="relative h-48">
        <img src={UNIVERSE_A.cover_image} alt="" className="h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <h3 className="absolute bottom-0 left-0 p-4 text-2xl font-bold text-white">{UNIVERSE_A.name}</h3>
      </div>
      <div className="flex items-center gap-2 p-4 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> {words}
      </div>
    </div>
  );
}

function UniverseCard({ universe, onDelete, onDuplicate }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [duplicating, setDuplicating] = useState(false), navigate = useNavigate();
  const themeApi = useTheme();
  const look = universeLook(universe); // its theme's name and colors, its own ones too

  const handleOpen = () => {
    applyUniverseTheme(themeApi, universe);
  };

  return (
    <Link to={`/universe/${universe.id}/home`} onClick={handleOpen} className="group relative block overflow-hidden rounded-2xl border transition-all hover:scale-[1.02] hover:shadow-2xl"
      style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="relative h-48 overflow-hidden">
        {universe.cover_image ? (
          <img src={universe.cover_image} alt={universe.name} className="h-full w-full object-cover transition-transform group-hover:scale-110" />
        ) : (
          <div className="flex h-full items-center justify-center" style={{ background: look.background }}>
            <Globe2 className="h-16 w-16 opacity-30" style={{ color: look.accent }} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 p-4">
          <h3 className="text-2xl font-bold text-white">{universe.name}</h3>
          {universe.description && <p className="mt-1 text-sm text-white/70 line-clamp-2">{universe.description}</p>}
        </div>
        <div className="absolute right-2 top-2">
          <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMenuOpen(!menuOpen); }}
            className="rounded-md bg-black/30 p-1.5 text-white backdrop-blur hover:bg-black/50">
            <MoreVertical className="h-4 w-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-1 w-36 rounded-lg border shadow-xl" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }} onClick={e => e.stopPropagation()}>
              <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDuplicate(universe, () => setDuplicating(true)).finally(() => setDuplicating(false)); setMenuOpen(false); }}
                className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--foreground))' }}>
                <Copy className="h-3 w-3" /> Duplicate
              </button>
              <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate(`/backup?share=${universe.id}`); }}
                className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--foreground))' }}>
                <Share2 className="h-3 w-3" /> Share
              </button>
              <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDelete(universe); setMenuOpen(false); }}
                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-500 hover:bg-[hsl(var(--muted))]">
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between p-4">
        <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
          <span className="h-2 w-2 rounded-full" style={{ background: look.accent }} /> {look.label}
        </span>
        <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {new Date(universe.created_date).toLocaleDateString()}
        </span>
      </div>
      {duplicating && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-black/50 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-white border-t-transparent" />
            <span className="text-sm text-white">Duplicating...</span>
          </div>
        </div>
      )}
    </Link>
  );
}

function CreateUniverseModal({ ours: startOurs = false, onClose, onCreate }) {
  const [ours, setOurs] = useState(startOurs), [doing, setDoing] = useState('');
  const [name, setName] = useState(startOurs ? OUR_UNIVERSE.name : '');
  const [description, setDescription] = useState(startOurs ? OUR_UNIVERSE.description : '');
  const [coverImage, setCoverImage] = useState(startOurs ? OUR_UNIVERSE.cover_image : '');
  // what is still as the other start had it changes along; what you wrote stays
  const startFrom = (real) => {
    if (real === ours) return; const [was, next] = real ? [{}, OUR_UNIVERSE] : [OUR_UNIVERSE, {}], swap = (key) => (v) => (v === (was[key] || '') ? next[key] || '' : v);
    setOurs(real); setName(swap('name')); setDescription(swap('description')); setCoverImage(swap('cover_image'));
  };
  const [theme, setTheme] = useState('cosmic');
  const [creating, setCreating] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim() || creating) return;
    setCreating(true);
    await onCreate({ name, description, cover_image: coverImage, theme, ...initStardateFields(), ...(ours && startToday()) }, ours, setDoing);
    setCreating(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={creating ? undefined : onClose} />
      <div className="relative z-10 max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <h2 className="mb-4 text-2xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Create New Universe</h2>
        <div className="space-y-4">
          <div role="radiogroup" aria-label="Start from">
            <Label>Start from</Label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {[[false, 'Empty', 'Nothing in it yet'], [true, 'Our universe', 'The Milky Way, the Solar System and Earth with its history']].map(([real, label, hint]) => (
                <button key={label} type="button" role="radio" aria-checked={ours === real} disabled={creating} onClick={() => startFrom(real)} className="rounded-lg border-2 p-2 text-left text-xs"
                  style={{ borderColor: ours === real ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
                  <span className="block font-medium" style={{ color: 'hsl(var(--foreground))' }}>{label}</span>
                  <span className="mt-0.5 block" style={{ color: 'hsl(var(--muted-foreground))' }}>{hint}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label>Name</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Aetheria" className="mt-1" autoFocus />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="A brief description of your universe..." className="mt-1" rows={3} />
          </div>
          <div>
            <Label>Cover Image</Label>
            <CoverImageField value={coverImage} onChange={setCoverImage} />
          </div>
          <div>
            <Label>Theme</Label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {Object.entries(THEMES).map(([key, t]) => (
                <button key={key} onClick={() => setTheme(key)}
                  className="rounded-lg border-2 p-2 text-left text-xs"
                  style={{ borderColor: theme === key ? t.accent : 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
                  <div className="flex gap-1">
                    <div className="h-4 w-4 rounded-full" style={{ background: t.accent }} />
                    <div className="h-4 w-4 rounded-full" style={{ background: t.accentSecondary }} />
                  </div>
                  <span className="mt-1 block font-medium" style={{ color: 'hsl(var(--foreground))' }}>{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={creating}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={!name.trim() || creating}>
              {creating ? doing || 'Creating...' : 'Create Universe'}
            </Button>
        </div>
      </div>
    </div>
  );
}