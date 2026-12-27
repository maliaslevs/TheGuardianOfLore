import React from 'react';
import { Link } from 'react-router-dom';
import { Globe2 } from 'lucide-react';
import SidebarRailToggle from '@/components/SidebarRailToggle';

// The left column of a planet's or a universe's own pages: the app's name, what
// the page puts in it, an optional block of up to six links below (`footer`), and the
// button that narrows it. The page's <main> comes straight after it.
export default function AppRail({ children, footer = null, className = 'w-60' }) {
  return (
    <aside className={`app-rail fixed left-0 top-0 z-30 flex h-screen flex-col border-r transition-all duration-200 ${className}`}
      style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
      <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
          <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
        </div>
        <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
      </Link>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
      {footer && <div className="grid grid-flow-col grid-cols-[1.2fr_1fr] grid-rows-3 gap-1 border-t p-2" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>{footer}</div>}
      <SidebarRailToggle />
    </aside>
  );
}

// A heading inside the column.
export const RailHeading = ({ children, className = '' }) => (
  <h3 className={`mb-2 text-xs uppercase tracking-wider opacity-50 ${className}`} style={{ color: 'hsl(var(--foreground))' }}>{children}</h3>
);

// One choice of a list in the column, with how many it holds.
export function RailChoice({ icon: Icon, label, count, active, onClick }) {
  return (
    <button onClick={onClick} aria-pressed={active} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm"
      style={active ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--sidebar-foreground))' }}>
      <span className="flex items-center gap-2"><Icon className="h-4 w-4" /> {label}</span>
      <span className="text-xs opacity-60">{count}</span>
    </button>
  );
}

// One link of the list at the foot of the column.
export function RailLink({ icon: Icon, label, to, active, replace }) {
  return (
    <Link to={to} replace={replace} aria-current={active ? 'page' : undefined}
      className={`flex min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1.5 text-[11px] font-medium ${active ? '' : 'hover:bg-[hsl(var(--muted))]'}`}
      style={active ? { background: 'hsl(var(--primary) / 0.18)', color: 'hsl(var(--primary))' } : { color: 'hsl(var(--sidebar-foreground))' }}>
      <Icon className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{label}</span>
    </Link>
  );
}
