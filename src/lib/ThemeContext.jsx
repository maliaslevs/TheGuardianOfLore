import React, { createContext, useContext, useEffect, useState } from 'react';

export const THEMES = {
  cosmic: {
    label: 'Cosmic / Sci-Fantasy',
    vars: {
      '--background': '222 47% 6%',
      '--foreground': '210 40% 98%',
      '--card': '222 44% 9%',
      '--card-foreground': '210 40% 98%',
      '--popover': '222 47% 8%',
      '--popover-foreground': '210 40% 98%',
      '--primary': '263 70% 66%',
      '--primary-foreground': '0 0% 100%',
      '--secondary': '222 40% 14%',
      '--secondary-foreground': '210 40% 98%',
      '--muted': '222 40% 14%',
      '--muted-foreground': '215 25% 65%',
      '--accent': '190 95% 43%',
      '--accent-foreground': '0 0% 100%',
      '--destructive': '0 72% 51%',
      '--destructive-foreground': '0 0% 98%',
      '--border': '222 35% 18%',
      '--input': '222 35% 18%',
      '--ring': '263 70% 66%',
      '--sidebar-background': '222 50% 5%',
      '--sidebar-foreground': '210 40% 90%',
      '--sidebar-border': '222 35% 15%',
    },
    bodyClass: 'theme-cosmic',
    accent: '#7C3AED',
    accentSecondary: '#06B6D4',
    bgGradient: 'radial-gradient(ellipse at 50% 0%, hsl(263 70% 15%) 0%, hsl(222 47% 6%) 60%)',
  },
  grimoire: {
    label: 'Dark Fantasy / Grimoire',
    vars: {
      '--background': '30 15% 5%',
      '--foreground': '40 30% 88%',
      '--card': '30 12% 8%',
      '--card-foreground': '40 30% 88%',
      '--popover': '30 15% 7%',
      '--popover-foreground': '40 30% 88%',
      '--primary': '43 58% 55%',
      '--primary-foreground': '30 15% 5%',
      '--secondary': '30 10% 12%',
      '--secondary-foreground': '40 30% 88%',
      '--muted': '30 10% 12%',
      '--muted-foreground': '35 15% 55%',
      '--accent': '0 70% 42%',
      '--accent-foreground': '40 30% 95%',
      '--destructive': '0 63% 40%',
      '--destructive-foreground': '40 30% 95%',
      '--border': '30 12% 16%',
      '--input': '30 12% 16%',
      '--ring': '43 58% 55%',
      '--sidebar-background': '30 18% 4%',
      '--sidebar-foreground': '40 25% 80%',
      '--sidebar-border': '30 12% 12%',
    },
    bodyClass: 'theme-grimoire',
    accent: '#C9A84C',
    accentSecondary: '#8B0000',
    bgGradient: 'radial-gradient(ellipse at 50% 0%, hsl(30 20% 12%) 0%, hsl(30 15% 5%) 60%)',
  },
  atlas: {
    label: 'Ancient Atlas',
    vars: {
      '--background': '40 40% 90%',
      '--foreground': '25 35% 18%',
      '--card': '40 35% 88%',
      '--card-foreground': '25 35% 18%',
      '--popover': '40 40% 92%',
      '--popover-foreground': '25 35% 18%',
      '--primary': '25 50% 40%',
      '--primary-foreground': '40 40% 95%',
      '--secondary': '40 30% 82%',
      '--secondary-foreground': '25 35% 18%',
      '--muted': '40 30% 82%',
      '--muted-foreground': '25 20% 45%',
      '--accent': '15 55% 45%',
      '--accent-foreground': '40 40% 95%',
      '--destructive': '0 60% 45%',
      '--destructive-foreground': '40 40% 95%',
      '--border': '35 25% 75%',
      '--input': '35 25% 75%',
      '--ring': '25 50% 40%',
      '--sidebar-background': '40 38% 87%',
      '--sidebar-foreground': '25 35% 25%',
      '--sidebar-border': '35 25% 78%',
    },
    bodyClass: 'theme-atlas',
    accent: '#3D2B1F',
    accentSecondary: '#8B6914',
    bgGradient: 'radial-gradient(ellipse at 50% 0%, hsl(40 38% 88%) 0%, hsl(40 40% 90%) 60%)',
  },
  clean: {
    label: 'Clean Light',
    vars: {
      '--background': '0 0% 98%',
      '--foreground': '222 47% 11%',
      '--card': '0 0% 100%',
      '--card-foreground': '222 47% 11%',
      '--popover': '0 0% 100%',
      '--popover-foreground': '222 47% 11%',
      '--primary': '222 47% 11%',
      '--primary-foreground': '0 0% 98%',
      '--secondary': '210 40% 96%',
      '--secondary-foreground': '222 47% 11%',
      '--muted': '210 40% 96%',
      '--muted-foreground': '215 16% 47%',
      '--accent': '210 40% 96%',
      '--accent-foreground': '222 47% 11%',
      '--destructive': '0 84% 60%',
      '--destructive-foreground': '0 0% 98%',
      '--border': '214 32% 91%',
      '--input': '214 32% 91%',
      '--ring': '222 47% 11%',
      '--sidebar-background': '210 40% 99%',
      '--sidebar-foreground': '222 25% 30%',
      '--sidebar-border': '214 32% 90%',
    },
    bodyClass: 'theme-clean',
    accent: '#1E293B',
    accentSecondary: '#06B6D4',
    bgGradient: 'linear-gradient(180deg, hsl(0 0% 98%) 0%, hsl(210 40% 96%) 100%)',
  },
  ocean: {
    label: 'Ocean Depths',
    vars: {
      '--background': '210 60% 8%',
      '--foreground': '200 50% 95%',
      '--card': '210 55% 11%',
      '--card-foreground': '200 50% 95%',
      '--popover': '210 58% 10%',
      '--popover-foreground': '200 50% 95%',
      '--primary': '199 89% 48%',
      '--primary-foreground': '210 60% 8%',
      '--secondary': '210 50% 16%',
      '--secondary-foreground': '200 50% 95%',
      '--muted': '210 50% 16%',
      '--muted-foreground': '200 30% 60%',
      '--accent': '173 80% 40%',
      '--accent-foreground': '210 60% 8%',
      '--destructive': '0 72% 51%',
      '--destructive-foreground': '0 0% 98%',
      '--border': '210 45% 20%',
      '--input': '210 45% 20%',
      '--ring': '199 89% 48%',
      '--sidebar-background': '210 65% 6%',
      '--sidebar-foreground': '200 40% 85%',
      '--sidebar-border': '210 45% 14%',
    },
    bodyClass: 'theme-ocean',
    accent: '#0EA5E9',
    accentSecondary: '#14B8A6',
    bgGradient: 'radial-gradient(ellipse at 50% 0%, hsl(199 80% 18%) 0%, hsl(210 60% 8%) 60%)',
  },
  forest: {
    label: 'Verdant Forest',
    vars: {
      '--background': '140 30% 8%',
      '--foreground': '120 20% 90%',
      '--card': '140 25% 11%',
      '--card-foreground': '120 20% 90%',
      '--popover': '140 28% 10%',
      '--popover-foreground': '120 20% 90%',
      '--primary': '142 71% 45%',
      '--primary-foreground': '140 30% 8%',
      '--secondary': '140 20% 16%',
      '--secondary-foreground': '120 20% 90%',
      '--muted': '140 20% 16%',
      '--muted-foreground': '120 15% 58%',
      '--accent': '45 90% 50%',
      '--accent-foreground': '140 30% 8%',
      '--destructive': '0 72% 51%',
      '--destructive-foreground': '0 0% 98%',
      '--border': '140 20% 20%',
      '--input': '140 20% 20%',
      '--ring': '142 71% 45%',
      '--sidebar-background': '140 35% 6%',
      '--sidebar-foreground': '120 18% 82%',
      '--sidebar-border': '140 20% 14%',
    },
    bodyClass: 'theme-forest',
    accent: '#22C55E',
    accentSecondary: '#EAB308',
    bgGradient: 'radial-gradient(ellipse at 50% 0%, hsl(142 50% 16%) 0%, hsl(140 30% 8%) 60%)',
  },
  sunset: {
    label: 'Twilight Sunset',
    vars: {
      '--background': '10 40% 7%',
      '--foreground': '30 40% 94%',
      '--card': '10 35% 10%',
      '--card-foreground': '30 40% 94%',
      '--popover': '10 38% 9%',
      '--popover-foreground': '30 40% 94%',
      '--primary': '20 90% 56%',
      '--primary-foreground': '10 40% 7%',
      '--secondary': '10 30% 16%',
      '--secondary-foreground': '30 40% 94%',
      '--muted': '10 30% 16%',
      '--muted-foreground': '20 25% 60%',
      '--accent': '330 80% 55%',
      '--accent-foreground': '10 40% 7%',
      '--destructive': '0 72% 51%',
      '--destructive-foreground': '0 0% 98%',
      '--border': '10 28% 20%',
      '--input': '10 28% 20%',
      '--ring': '20 90% 56%',
      '--sidebar-background': '10 45% 5%',
      '--sidebar-foreground': '30 30% 85%',
      '--sidebar-border': '10 28% 14%',
    },
    bodyClass: 'theme-sunset',
    accent: '#F97316',
    accentSecondary: '#EC4899',
    bgGradient: 'radial-gradient(ellipse at 50% 0%, hsl(330 60% 18%) 0%, hsl(10 40% 7%) 60%)',
  },
  cyberpunk: {
    label: 'Cyberpunk Neon',
    vars: {
      '--background': '270 50% 5%',
      '--foreground': '300 30% 95%',
      '--card': '270 45% 8%',
      '--card-foreground': '300 30% 95%',
      '--popover': '270 48% 7%',
      '--popover-foreground': '300 30% 95%',
      '--primary': '322 100% 56%',
      '--primary-foreground': '270 50% 5%',
      '--secondary': '270 40% 14%',
      '--secondary-foreground': '300 30% 95%',
      '--muted': '270 40% 14%',
      '--muted-foreground': '280 25% 62%',
      '--accent': '185 100% 50%',
      '--accent-foreground': '270 50% 5%',
      '--destructive': '0 72% 51%',
      '--destructive-foreground': '0 0% 98%',
      '--border': '270 35% 18%',
      '--input': '270 35% 18%',
      '--ring': '322 100% 56%',
      '--sidebar-background': '270 55% 4%',
      '--sidebar-foreground': '300 25% 85%',
      '--sidebar-border': '270 35% 12%',
    },
    bodyClass: 'theme-cyberpunk',
    accent: '#D946EF',
    accentSecondary: '#06FFE7',
    bgGradient: 'radial-gradient(ellipse at 50% 0%, hsl(322 80% 16%) 0%, hsl(270 50% 5%) 60%)',
  },
  monochrome: {
    label: 'Monochrome',
    vars: {
      '--background': '0 0% 7%',
      '--foreground': '0 0% 95%',
      '--card': '0 0% 10%',
      '--card-foreground': '0 0% 95%',
      '--popover': '0 0% 9%',
      '--popover-foreground': '0 0% 95%',
      '--primary': '0 0% 90%',
      '--primary-foreground': '0 0% 7%',
      '--secondary': '0 0% 15%',
      '--secondary-foreground': '0 0% 95%',
      '--muted': '0 0% 15%',
      '--muted-foreground': '0 0% 55%',
      '--accent': '0 0% 70%',
      '--accent-foreground': '0 0% 7%',
      '--destructive': '0 72% 51%',
      '--destructive-foreground': '0 0% 98%',
      '--border': '0 0% 20%',
      '--input': '0 0% 20%',
      '--ring': '0 0% 90%',
      '--sidebar-background': '0 0% 5%',
      '--sidebar-foreground': '0 0% 80%',
      '--sidebar-border': '0 0% 14%',
    },
    bodyClass: 'theme-monochrome',
    accent: '#E5E5E5',
    accentSecondary: '#A3A3A3',
    bgGradient: 'radial-gradient(ellipse at 50% 0%, hsl(0 0% 14%) 0%, hsl(0 0% 7%) 60%)',
  },
  arctic: {
    label: 'Arctic Frost',
    vars: {
      '--background': '200 30% 92%',
      '--foreground': '210 40% 15%',
      '--card': '200 35% 96%',
      '--card-foreground': '210 40% 15%',
      '--popover': '200 35% 97%',
      '--popover-foreground': '210 40% 15%',
      '--primary': '210 80% 45%',
      '--primary-foreground': '200 30% 98%',
      '--secondary': '200 25% 86%',
      '--secondary-foreground': '210 40% 15%',
      '--muted': '200 25% 86%',
      '--muted-foreground': '210 20% 42%',
      '--accent': '190 85% 38%',
      '--accent-foreground': '200 30% 98%',
      '--destructive': '0 60% 45%',
      '--destructive-foreground': '200 30% 98%',
      '--border': '200 25% 82%',
      '--input': '200 25% 82%',
      '--ring': '210 80% 45%',
      '--sidebar-background': '200 35% 90%',
      '--sidebar-foreground': '210 35% 25%',
      '--sidebar-border': '200 25% 84%',
    },
    bodyClass: 'theme-arctic',
    accent: '#0284C7',
    accentSecondary: '#06B6D4',
    bgGradient: 'radial-gradient(ellipse at 50% 0%, hsl(190 50% 94%) 0%, hsl(200 30% 92%) 60%)',
  },
};

export const DEFAULT_CUSTOM_COLORS = {
  bg: '#0A0E1A',
  surface: '#141B2D',
  primary: '#7C3AED',
  accent: '#06B6D4',
  text: '#F0F4F8',
};

export function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;
  if (max === min) { h = s = 0; }
  else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)); break;
      case g: h = ((b - r) / d + 2); break;
      case b: h = ((r - g) / d + 4); break;
    }
    h /= 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export function buildThemeFromColors({ bg, surface, primary, accent, text }) {
  const bgHsl = hexToHsl(bg);
  const surfaceHsl = hexToHsl(surface);
  const primaryHsl = hexToHsl(primary);
  const accentHsl = hexToHsl(accent);
  const textHsl = hexToHsl(text);

  return {
    '--background': bgHsl,
    '--foreground': textHsl,
    '--card': surfaceHsl,
    '--card-foreground': textHsl,
    '--popover': surfaceHsl,
    '--popover-foreground': textHsl,
    '--primary': primaryHsl,
    '--primary-foreground': '0 0% 100%',
    '--secondary': surfaceHsl,
    '--secondary-foreground': textHsl,
    '--muted': surfaceHsl,
    '--muted-foreground': textHsl,
    '--accent': accentHsl,
    '--accent-foreground': '0 0% 100%',
    '--destructive': '0 72% 51%',
    '--destructive-foreground': '0 0% 98%',
    '--border': surfaceHsl,
    '--input': surfaceHsl,
    '--ring': primaryHsl,
    '--sidebar-background': bgHsl,
    '--sidebar-foreground': textHsl,
    '--sidebar-border': surfaceHsl,
    bgGradient: `radial-gradient(ellipse at 50% 0%, hsl(${primaryHsl}) 0%, hsl(${bgHsl}) 60%)`,
  };
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [themeName, setThemeName] = useState('cosmic');
  const [customAccent, setCustomAccent] = useState(null);
  const [customThemeVars, setCustomThemeVars] = useState(null);

  const theme = themeName === 'custom' && customThemeVars
    ? { vars: customThemeVars, bodyClass: 'theme-custom', accent: '#7C3AED', accentSecondary: '#06B6D4', bgGradient: customThemeVars.bgGradient || 'hsl(var(--background))', label: 'Custom' }
    : THEMES[themeName] || THEMES.cosmic;

  useEffect(() => {
    const root = document.documentElement;
    Object.entries(theme.vars).forEach(([key, val]) => {
      if (key !== 'bgGradient') root.style.setProperty(key, val);
    });
    document.body.style.background = theme.bgGradient;
    document.body.style.minHeight = '100vh';
    Object.values(THEMES).forEach(t => document.body.classList.remove(t.bodyClass));
    document.body.classList.remove('theme-custom');
    document.body.classList.add(theme.bodyClass);

    if (customAccent) {
      root.style.setProperty('--primary', hexToHsl(customAccent));
    }
    // Native pickers (dropdown menus, date and colour pickers, scrollbars)
    // open light or dark to match the theme's background.
    const light = Number((theme.vars['--background'] || '').trim().split(/\s+/)[2]?.replace('%', ''));
    root.style.colorScheme = Number.isFinite(light) ? (light >= 50 ? 'light' : 'dark') : '';
  }, [themeName, customAccent, customThemeVars]);

  return (
    <ThemeContext.Provider value={{ themeName, setThemeName, theme, customAccent, setCustomAccent, customThemeVars, setCustomThemeVars }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) return { themeName: 'cosmic', setThemeName: () => {}, theme: THEMES.cosmic, customAccent: null, setCustomAccent: () => {}, customThemeVars: null, setCustomThemeVars: () => {} };
  return ctx;
}