import React from 'react';
import { Link } from 'react-router-dom';
import { Globe2 } from 'lucide-react';
import { SETTINGS_SECTIONS } from './sections';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import BackLink from '@/components/BackLink';

// Sidebar on desktop, horizontal tab strip on mobile; each item is its own page.
export default function WorldSettingsSidebar({ world, active }) {
  return (
    <aside className="app-rail z-30 flex flex-col border-b md:fixed md:left-0 md:top-0 md:h-screen md:w-60 md:border-b-0 md:border-r md:transition-all md:duration-200"
      style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
      <Link to="/" className="hidden items-center gap-2 border-b px-5 py-5 md:flex" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
          <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
        </div>
        <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
      </Link>
      <div className="px-4 pb-2 pt-4">
        <BackLink fallback={`/world/${world.id}`} fallbackLabel={world.name} skipPrefix={`/world/${world.id}/settings`} />
        <h2 className="mt-1 font-bold" style={{ color: 'hsl(var(--foreground))' }}>Settings</h2>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:min-h-0 md:flex-1 md:flex-col md:overflow-y-auto">
        {SETTINGS_SECTIONS.map(({ id, label, icon: Icon }) => (
          <Link key={id} to={`/world/${world.id}/settings/${id}`}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors hover:bg-[hsl(var(--muted))]"
            style={active === id
              ? { background: 'hsl(var(--sidebar-accent))', color: 'hsl(var(--sidebar-accent-foreground))', fontWeight: 500 }
              : { color: 'hsl(var(--sidebar-foreground))' }}>
            <Icon className="h-4 w-4 opacity-70" /> {label}
          </Link>
        ))}
      </nav>
      <SidebarRailToggle className="hidden md:flex" />
    </aside>
  );
}