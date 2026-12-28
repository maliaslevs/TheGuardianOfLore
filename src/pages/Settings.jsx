import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import { Globe2, Check, Palette, Sparkles } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useTheme, THEMES, DEFAULT_CUSTOM_COLORS, buildThemeFromColors } from '@/lib/ThemeContext';
import CustomThemeBuilder from '@/components/CustomThemeBuilder';
import SavedThemesPanel from '@/components/SavedThemesPanel';
import CoverImageField from '@/components/CoverImageField';
import WelcomePopup from '@/components/WelcomePopup';
import { seedTutorialUniverse } from '@/lib/tutorialUniverse';
import { Rocket } from 'lucide-react';
import { useAIEnabled } from '@/lib/aiSettings';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import UniverseFilesModal from '@/components/universeFiles/UniverseFilesModal';
import { ArrowDownUp } from 'lucide-react';
import DetailSetting from '@/components/DetailSetting';
import { LessMovement, RoomSound } from '@/components/SoundSettings';

export default function Settings() {
  const aiEnabled = useAIEnabled();
  const { id } = useParams();
  const [universe, setUniverse] = useState(null);
  const [worlds, setWorlds] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [theme, setTheme] = useState('cosmic');
  const [accentColor, setAccentColor] = useState('');
  const [customColors, setCustomColors] = useState(DEFAULT_CUSTOM_COLORS);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loreOracleEnabled, setLoreOracleEnabled] = useState(true);
  const [showWelcome, setShowWelcome] = useState(false);

  const handleStartTutorial = async () => {
    const tutorialUniverse = await seedTutorialUniverse();
    localStorage.setItem('cosmolore_welcome_seen', '1');
    setShowWelcome(false);
    window.location.href = `/universe/${tutorialUniverse.id}/home`;
  };

  const handleCloseWelcome = () => {
    localStorage.setItem('cosmolore_welcome_seen', '1');
    setShowWelcome(false);
  };
  const { setThemeName, setCustomAccent, setCustomThemeVars } = useTheme();

  usePageLabel('Universe Settings');
  useEffect(() => {
    loadData();
  }, [id]);
  useEffect(() => {
    if (universe && window.location.hash === '#files') setTimeout(() => document.getElementById('files')?.scrollIntoView(), 300);
  }, [!!universe]); // eslint-disable-line

  const loadData = async () => {
    try {
      const u = await base44.entities.Universe.get(id);
      setUniverse(u);
      base44.entities.World.filter({ universe_id: id }, 'name', 500).then(setWorlds).catch(() => {});
      setName(u.name);
      setDescription(u.description || '');
      setCoverImage(u.cover_image || '');
      setTheme(u.theme || 'cosmic');
      setAccentColor(u.accent_color || '');
      setLoreOracleEnabled(u.enable_lore_oracle !== false);
      if (u.theme === 'custom' && u.background_style) {
        try {
          const parsed = JSON.parse(u.background_style);
          setCustomColors(parsed);
          setCustomThemeVars(buildThemeFromColors(parsed));
        } catch (e) {}
      }
      setThemeName(u.theme || 'cosmic');
    } catch (err) { console.error(err); }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updates = { name, description, cover_image: coverImage, theme, accent_color: accentColor, enable_lore_oracle: loreOracleEnabled };
      if (theme === 'custom') {
        updates.background_style = JSON.stringify(customColors);
      }
      await base44.entities.Universe.update(id, updates);
      setThemeName(theme);
      if (theme === 'custom') {
        setCustomThemeVars(buildThemeFromColors(customColors));
      } else if (accentColor) {
        setCustomAccent(accentColor);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) { console.error(err); toast({ title: 'Settings not saved', description: 'Nothing on this page is lost. Please try again in a moment.', variant: 'destructive' }); }
    setSaving(false);
  };

  const handleThemePreview = (themeKey) => {
    setTheme(themeKey);
    if (themeKey === 'custom') {
      setCustomThemeVars(buildThemeFromColors(customColors));
    }
    setThemeName(themeKey);
  };

  const handleCustomColorChange = (newColors) => {
    setCustomColors(newColors);
    setTheme('custom');
    setCustomThemeVars(buildThemeFromColors(newColors));
    setThemeName('custom');
  };

  return (
    <div className="flex h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }} >

        <Link to="/" className="flex items-center gap-2 px-5 py-5 border-b" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
        </Link>
        <div className="p-4">
          <BackLink fallback={`/universe/${id}`} fallbackLabel={universe?.name} />
          <h2 className="mt-1 font-bold" style={{ color: 'hsl(var(--foreground))' }}>Settings</h2>
          <a href="#files" onClick={(e) => { e.preventDefault(); document.getElementById('files')?.scrollIntoView({ behavior: 'smooth' }); }}
            className="mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <ArrowDownUp className="h-4 w-4" /> Downloads &amp; Uploads
          </a>
        </div>
        <div className="mt-auto p-4 border-t" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <button onClick={() => setShowWelcome(true)}
            className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-[hsl(var(--sidebar-accent))]"
            style={{ borderColor: 'hsl(var(--sidebar-border))', color: 'hsl(var(--sidebar-foreground))' }}>
            <Rocket className="h-4 w-4" /> Tutorial
          </button>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="flex-1 ml-60 overflow-y-auto">
        <div className="mx-auto max-w-2xl p-8">
          <h1 className="mb-8 text-3xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>Universe Settings</h1>

          <section className="mb-8">
            <h2 className="mb-4 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>General</h2>
            <div className="space-y-4 rounded-xl border p-5" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
              <div>
                <Label>Name</Label>
                <Input value={name} onChange={e => setName(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={description} onChange={e => setDescription(e.target.value)} className="mt-1" rows={3} />
              </div>
              <div>
                <Label>Cover Image</Label>
                <CoverImageField value={coverImage} onChange={setCoverImage} />
              </div>
            </div>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>Theme</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {Object.entries(THEMES).map(([key, t]) => (
                <button key={key} onClick={() => handleThemePreview(key)}
                  className="rounded-xl border-2 p-4 text-left transition-all"
                  style={{ borderColor: theme === key ? t.accent : 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                  <div className="flex gap-2">
                    <div className="h-6 w-6 rounded-full" style={{ background: t.accent }} />
                    <div className="h-6 w-6 rounded-full" style={{ background: t.accentSecondary }} />
                  </div>
                  <h3 className="mt-2 font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{t.label}</h3>
                  <div className="mt-2 h-12 rounded-lg" style={{ background: t.bgGradient }} />
                  {theme === key && (
                    <div className="mt-2 flex items-center gap-1 text-xs" style={{ color: t.accent }}>
                      <Check className="h-3 w-3" /> Active
                    </div>
                  )}
                </button>
              ))}
              <button onClick={() => handleThemePreview('custom')}
                className="rounded-xl border-2 p-4 text-left transition-all"
                style={{ borderColor: theme === 'custom' ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                <Palette className="h-6 w-6" style={{ color: 'hsl(var(--primary))' }} />
                <h3 className="mt-2 font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Custom Theme</h3>
                <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Design your own colors</p>
                {theme === 'custom' && (
                  <div className="mt-2 flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--primary))' }}>
                    <Check className="h-3 w-3" /> Active
                  </div>
                )}
              </button>
            </div>

            {theme === 'custom' && (
              <div className="mt-4">
                <CustomThemeBuilder colors={customColors} onChange={handleCustomColorChange} />
                <SavedThemesPanel
                  colors={customColors}
                  onApply={handleCustomColorChange}
                  onColorsChange={setCustomColors}
                />
              </div>
            )}
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>Main Color</h2>
            <div className="flex items-center gap-3 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
              <input type="color" value={accentColor || '#7C3AED'} onChange={e => { setAccentColor(e.target.value); setCustomAccent(e.target.value); }} className="h-10 w-16 rounded cursor-pointer" />
              <span className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{accentColor ? accentColor.toUpperCase() : 'Using the theme’s main color'} · the color of this universe’s buttons, links and highlights</span>
              {accentColor && <Button variant="ghost" size="sm" onClick={() => { setAccentColor(''); setCustomAccent(null); }}>Reset</Button>}
            </div>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>3D detail, sound and movement</h2>
            <div className="space-y-5 rounded-xl border p-5 text-sm" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}><DetailSetting /><RoomSound /><LessMovement /></div>
          </section>

          {aiEnabled && <section className="mb-8">
            <h2 className="mb-4 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>Features</h2>
            <div className="flex items-center justify-between rounded-xl border p-5" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} />
                <div>
                  <h3 className="font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>Lore Librarian on the universe view</h3>
                  <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Show “Ask the Librarian” over the 3D universe view. It is always on the planet pages, Lore Library, Documents and boards.</p>
                </div>
              </div>
              <Switch checked={loreOracleEnabled} onCheckedChange={setLoreOracleEnabled} />
            </div>
          </section>}

          {universe && (
            <section id="files" className="mb-8 scroll-mt-6">
              <h2 className="mb-1 flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}><ArrowDownUp className="h-5 w-5" /> Downloads &amp; Uploads</h2>
              <p className="mb-4 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Download or upload the universe&apos;s layout and each planet&apos;s maps. These save straight away; Save Changes isn&apos;t needed. To give this whole universe to someone else, <Link to={`/backup?share=${universe.id}`} className="underline">share it as a file</Link>. For one file with everything in all your universes, use <Link to="/backup" className="underline">Multiverse Backup</Link>.</p>
              <div className="rounded-xl border p-5" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                <UniverseFilesModal inline universe={universe} worlds={worlds} onChanged={loadData} />
              </div>
            </section>
          )}

          <div className="sticky bottom-0 flex justify-end gap-2 border-t py-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
            {saved && <span className="flex items-center gap-1 text-sm" style={{ color: 'hsl(var(--primary))' }}><Check className="h-4 w-4" /> Saved!</span>}
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
          </div>
        </div>
      </main>

      {showWelcome && <WelcomePopup onClose={handleCloseWelcome} onStartTutorial={handleStartTutorial} />}
    </div>
  );
}