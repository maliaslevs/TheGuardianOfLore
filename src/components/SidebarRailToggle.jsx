import React, { useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, SquareArrowOutUpRight } from 'lucide-react';
import { openInNewTab } from '@/lib/newTab';
import { onDesktop } from '@/lib/desktop';

// Collapses the left column to a narrow rail (the state sits on <html>, so it
// holds from page to page), and opens the current page in a new browser tab or window.
export default function SidebarRailToggle({ top = false, className = '' }) {
  const [collapsed, setCollapsed] = useState(() => document.documentElement.classList.contains('rail-collapsed'));

  const toggle = () => {
    const next = !collapsed;
    document.documentElement.classList.toggle('rail-collapsed', next);
    setCollapsed(next);
  };

  return (
    <div className={`rail-toggle shrink-0 ${top ? 'sticky top-0 z-10 border-b' : 'sticky bottom-0 z-10 mt-auto border-t'} p-2 ${className}`}
      style={{ borderColor: 'hsl(var(--sidebar-border))', background: 'hsl(var(--sidebar-background))' }}>
      <div className={`flex gap-1 ${collapsed ? 'flex-col' : ''}`}>
        <button type="button" onClick={toggle}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs transition-colors hover:bg-[hsl(var(--muted))]"
          style={{ color: 'hsl(var(--sidebar-foreground))' }}>
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          {!collapsed && <span>Collapse</span>}
        </button>
        <button type="button" onClick={() => openInNewTab()} title={`Open this page in a new ${onDesktop ? 'window' : 'tab'}`}
          className="flex items-center justify-center rounded-md px-2 py-1.5 transition-colors hover:bg-[hsl(var(--muted))]"
          style={{ color: 'hsl(var(--sidebar-foreground))' }}>
          <SquareArrowOutUpRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}