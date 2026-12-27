import React, { useEffect, useState } from 'react';
import { Globe2, Check, Palette } from 'lucide-react';
import { useTheme, THEMES, DEFAULT_CUSTOM_COLORS, buildThemeFromColors } from '@/lib/ThemeContext';
import { base44 } from '@/api/base44Client';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import CustomThemeBuilder from '@/components/CustomThemeBuilder';
import SavedThemesPanel from '@/components/SavedThemesPanel';
import useWorldSave from '@/hooks/useWorldSave';
import SectionHeader from './SectionHeader';
import SaveBar from './SaveBar';

const parseColors = (s) => { try { return s ? { ...DEFAULT_CUSTOM_COLORS, ...JSON.parse(s) } : null; } catch { return null; } };

// A planet's theme: inherit the universe's, pick a preset, or build its own
// colours (with saved themes), just like the universe settings.
export default function ThemeSection({ world, onWorldChange }) {
  const [theme, setTheme] = useState(world.theme || 'inherit');
  const [customColors, setCustomColors] = useState(() => parseColors(world.theme_colors) || DEFAULT_CUSTOM_COLORS);
  const [universe, setUniverse] = useState(null);
  const themeApi = useTheme();
  const { setThemeName, setCustomThemeVars } = themeApi;
  const { save, saving, saved } = useWorldSave(world, onWorldChange);

  useEffect(() => {
    if (!world.universe_id) return;
    base44.entities.Universe.get(world.universe_id).then(setUniverse).catch(() => {});
  }, [world.universe_id]);

  const preview = (key) => {
    setTheme(key);
    if (key === 'inherit') { applyWorldTheme(themeApi, { ...world, theme: 'inherit' }, universe); return; }
    if (key === 'custom') setCustomThemeVars(buildThemeFromColors(customColors));
    setThemeName(key);
  };
  const changeColors = (next) => {
    setCustomColors(next);
    setTheme('custom');
    setCustomThemeVars(buildThemeFromColors(next));
    setThemeName('custom');
  };
  const onSave = async () => {
    const updates = { theme, ...(theme === 'custom' ? { theme_colors: JSON.stringify(customColors) } : {}) };
    if (!(await save(updates))) return;
    applyWorldTheme(themeApi, { ...world, ...updates }, universe);
  };
  const card = (active, borderColor) => ({ borderColor: active ? borderColor : 'hsl(var(--border))', background: 'hsl(var(--card))' });

  return (
    <>
      <SectionHeader icon={Palette} title="Theme" desc="Override the universe theme for this world, or inherit the universe's theme." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button onClick={() => preview('inherit')} className="rounded-xl border-2 p-4 text-left transition-all" style={card(theme === 'inherit', 'hsl(var(--primary))')}>
          <Globe2 className="h-6 w-6 opacity-40" />
          <h3 className="mt-2 font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Inherit Universe</h3>
          <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Use the parent universe's theme</p>
          {theme === 'inherit' && <div className="mt-2 flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--primary))' }}><Check className="h-3 w-3" /> Active</div>}
        </button>
        {Object.entries(THEMES).map(([key, t]) => (
          <button key={key} onClick={() => preview(key)} className="rounded-xl border-2 p-4 text-left transition-all" style={card(theme === key, t.accent)}>
            <div className="flex gap-2">
              <div className="h-6 w-6 rounded-full" style={{ background: t.accent }} />
              <div className="h-6 w-6 rounded-full" style={{ background: t.accentSecondary }} />
            </div>
            <h3 className="mt-2 font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{t.label}</h3>
            <div className="mt-2 h-12 rounded-lg" style={{ background: t.bgGradient }} />
            {theme === key && <div className="mt-2 flex items-center gap-1 text-xs" style={{ color: t.accent }}><Check className="h-3 w-3" /> Active</div>}
          </button>
        ))}
        <button onClick={() => preview('custom')} className="rounded-xl border-2 p-4 text-left transition-all" style={card(theme === 'custom', 'hsl(var(--primary))')}>
          <div className="flex gap-2">
            {['primary', 'accent', 'bg'].map((k) => <div key={k} className="h-6 w-6 rounded-full border" style={{ background: customColors[k], borderColor: 'hsl(var(--border))' }} />)}
          </div>
          <h3 className="mt-2 font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Custom Theme</h3>
          <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Choose this planet's own colours</p>
          {theme === 'custom' && <div className="mt-2 flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--primary))' }}><Check className="h-3 w-3" /> Active</div>}
        </button>
      </div>
      {theme === 'custom' && (
        <div className="mt-4">
          <CustomThemeBuilder colors={customColors} onChange={changeColors} />
          <SavedThemesPanel colors={customColors} onApply={changeColors} onColorsChange={setCustomColors} />
        </div>
      )}
      <SaveBar onSave={onSave} saving={saving} saved={saved} />
    </>
  );
}
