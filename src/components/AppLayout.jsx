import React from 'react';
import { Link, useLocation, Outlet, useParams } from 'react-router-dom';
import { Globe2, BookOpen, Clock, Settings, ChevronRight, Sparkles } from 'lucide-react';
import { useTheme } from '@/lib/ThemeContext';
import UserMenu from '@/components/UserMenu';
import SidebarRailToggle from '@/components/SidebarRailToggle';

export default function AppLayout({ children }) {
  const { theme } = useTheme();
  const location = useLocation();
  const params = useParams();

  const isUniversePage = location.pathname.includes('/universe/');
  const isWorldPage = location.pathname.includes('/world/');

  const navItems = isWorldPage
    ? [
        { icon: Globe2, label: 'Map Studio', path: `/world/${params.id}/map`, match: '/map' },
        { icon: BookOpen, label: 'Lore Library', path: `/world/${params.id}/lore`, match: '/lore' },
        { icon: Clock, label: 'Timeline', path: `/universe/${params.universeId || ''}/timeline`, match: '/timeline' },
      ]
    : [
        { icon: Sparkles, label: 'Universe View', path: `/universe/${params.id}`, match: '' },
        { icon: Clock, label: 'Timeline', path: `/universe/${params.id}/timeline`, match: '/timeline' },
        { icon: Settings, label: 'Settings', path: `/universe/${params.id}/settings`, match: '/settings' },
      ];

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg-gradient, transparent)' }}>
      <aside
        className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}
      >
        <Link to="/" className="flex items-center gap-2 px-5 py-5 border-b" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Sparkles className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
        </Link>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {navItems.map((item) => {
              const active = location.pathname.includes(item.match) && item.match;
              return (
                <Link
                  key={item.label}
                  to={item.path}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active ? 'bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]' : 'hover:bg-[hsl(var(--muted))]'
                  }`}
                  style={active ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--sidebar-foreground))' }}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
        <div className="border-t px-5 py-4 space-y-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <Link to="/" className="flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <ChevronRight className="h-3 w-3 rotate-180" />
            All Universes
          </Link>
          <UserMenu />
        </div>
        <SidebarRailToggle />
      </aside>
      <main className="flex-1 ml-60 min-h-screen">
        {children || <Outlet />}
      </main>
    </div>
  );
}