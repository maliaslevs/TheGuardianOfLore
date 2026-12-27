import LoadingTale from '@/components/LoadingTale';
import React, { useState, useEffect } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import WorldSettingsSidebar from '@/components/worldSettings/WorldSettingsSidebar';
import { SETTINGS_SECTIONS } from '@/components/worldSettings/sections';
import ThemeSection from '@/components/worldSettings/ThemeSection';
import AccentSection from '@/components/worldSettings/AccentSection';
import CalendarSection from '@/components/worldSettings/CalendarSection';
import FeaturesSection from '@/components/worldSettings/FeaturesSection';
import FilesSection from '@/components/worldSettings/FilesSection';
import MapKeybindsSection from '@/components/worldSettings/MapKeybindsSection';
import LoreTemplatesSection from '@/components/worldSettings/LoreTemplatesSection';
import { CivilizationSection, TemplatesSection } from '@/components/worldSettings/SimpleSections';
import { usePageLabel } from '@/lib/navHistory';

const PAGES = {
  theme: ThemeSection, accent: AccentSection, calendar: CalendarSection, civilization: CivilizationSection,
  features: FeaturesSection, templates: TemplatesSection, 'lore-templates': LoreTemplatesSection, files: FilesSection, keybinds: MapKeybindsSection,
};

export default function WorldSettings() {
  const { id, section } = useParams();
  const [world, setWorld] = useState(null);
  const { setThemeName, setCustomAccent } = useTheme();
  const themeApi = useTheme();

  usePageLabel(world ? `${world.name} Settings` : 'Settings');
  useEffect(() => {
    base44.entities.World.get(id).then((w) => {
      setWorld(w);
      base44.entities.Universe.get(w.universe_id).then((u) => applyWorldTheme(themeApi, w, u)).catch(() => applyWorldTheme(themeApi, w, null));
    });
  }, [id]);

  if (!section || !PAGES[section]) return <Navigate to={`/world/${id}/settings/${SETTINGS_SECTIONS[0].id}`} replace />;

  if (!world) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingTale />
      </div>
    );
  }

  const Page = PAGES[section];
  return (
    <div className="min-h-screen md:flex" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <WorldSettingsSidebar world={world} active={section} />
      <main className="flex-1 md:ml-60">
        <div className="mx-auto max-w-3xl p-5 md:p-8">
          <Page key={`${world.id}-${section}`} world={world} onWorldChange={setWorld} />
        </div>
      </main>
    </div>
  );
}