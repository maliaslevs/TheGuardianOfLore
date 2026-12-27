import React from 'react';
import { ChevronRight, ChevronDown } from 'lucide-react';
import SystemTreeRow from '@/components/SystemTreeRow';

export default function GalaxyTreeItem({
  galaxy,
  childrenByParent,
  systemsByGalaxy,
  worldCountBySystem,
  collapsedGalaxies,
  toggleGalaxy,
  focusSystemId,
  onFocusSystem,
  onEditGalaxy,
  worldsBySystem,
  onSelectWorld,
  onOpenWorld,
}) {
  const isCollapsed = collapsedGalaxies[galaxy.id];
  const gSystems = systemsByGalaxy[galaxy.id] || [];
  const childGalaxies = childrenByParent[galaxy.id] || [];
  const hasChildren = gSystems.length > 0 || childGalaxies.length > 0;
  const childCount = gSystems.length + childGalaxies.length;

  return (
    <div>
      <div className="flex items-center gap-1">
        {hasChildren ? (
          <button
            onClick={() => toggleGalaxy(galaxy.id)}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-[hsl(var(--muted))]"
            title={isCollapsed ? 'Expand' : 'Collapse'}
          >
            {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <div className="h-5 w-5 shrink-0" />
        )}
        <button className="flex flex-1 items-center gap-2 px-1 py-1 hover:opacity-70" onClick={() => onEditGalaxy(galaxy)}>
          <div className="h-2 w-2 shrink-0 rounded-full" style={{ background: galaxy.color }} />
          <span className="text-sm font-medium" style={{ color: 'hsl(var(--sidebar-foreground))' }}>{galaxy.name}</span>
          <span className="ml-auto text-xs opacity-40">{childCount}</span>
        </button>
      </div>
      {!isCollapsed && hasChildren && (
        <div className="ml-5 space-y-0.5 border-l pl-2" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          {gSystems.map((sys) => (
            <SystemTreeRow key={sys.id} system={sys} worlds={worldsBySystem[sys.id] || []} active={focusSystemId === sys.id}
              onFocus={() => onFocusSystem(sys.id)} onSelectWorld={onSelectWorld} onOpenWorld={onOpenWorld} />
          ))}
          {childGalaxies.map((child) => (
            <GalaxyTreeItem
              key={child.id}
              galaxy={child}
              childrenByParent={childrenByParent}
              systemsByGalaxy={systemsByGalaxy}
              worldCountBySystem={worldCountBySystem}
              collapsedGalaxies={collapsedGalaxies}
              toggleGalaxy={toggleGalaxy}
              focusSystemId={focusSystemId}
              onFocusSystem={onFocusSystem}
              onEditGalaxy={onEditGalaxy}
              worldsBySystem={worldsBySystem}
              onSelectWorld={onSelectWorld}
              onOpenWorld={onOpenWorld}
            />
          ))}
        </div>
      )}
    </div>
  );
}