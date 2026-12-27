import { buildThemeFromColors, DEFAULT_CUSTOM_COLORS, THEMES } from '@/lib/ThemeContext';

const parse = (s) => { try { return s ? { ...DEFAULT_CUSTOM_COLORS, ...JSON.parse(s) } : null; } catch { return null; } };

// Which theme a planet shows: its own (a preset or its custom colours), or its universe's.
export function resolveWorldTheme(world, universe) {
  const own = world?.theme && world.theme !== 'inherit';
  const name = own ? world.theme : (universe?.theme || 'cosmic');
  const colors = name === 'custom' ? parse(own ? world.theme_colors : universe?.background_style) : null;
  return {
    name: name === 'custom' && !colors ? 'cosmic' : name,
    colors,
    accent: world?.accent_color || (!own ? universe?.accent_color : '') || null,
  };
}

// Applies a planet's theme (pass the object from useTheme()). Always sets the
// accent, so one planet's accent never carries over to the next page.
export function applyWorldTheme(themeApi, world, universe) {
  const { setThemeName, setCustomAccent, setCustomThemeVars } = themeApi;
  const t = resolveWorldTheme(world, universe);
  if (t.colors) setCustomThemeVars?.(buildThemeFromColors(t.colors));
  setThemeName(t.name);
  setCustomAccent?.(t.accent);
  return t;
}

// The same for pages that show a whole universe.
export function applyUniverseTheme(themeApi, universe) {
  return applyWorldTheme(themeApi, null, universe);
}

// How a universe's theme looks in a list: its name, background and main color.
export function universeLook(universe) {
  const t = resolveWorldTheme(null, universe);
  if (t.colors) return { label: 'Custom', background: buildThemeFromColors(t.colors).bgGradient, accent: t.accent || t.colors.primary };
  const preset = THEMES[t.name] || THEMES.cosmic;
  return { label: preset.label, background: preset.bgGradient, accent: t.accent || preset.accent };
}
