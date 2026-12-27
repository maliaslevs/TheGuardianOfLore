import React from 'react';
import { MousePointer2, PenLine, Magnet, Eye, EyeOff, Type, Plus, Sparkles, Route } from 'lucide-react';
import { ROAD_STYLES } from '@/lib/roadPath';

const muted = { color: 'hsl(var(--muted-foreground))' };
const on = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const btn = 'flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium';

// A row of tools in the muted tray, the chosen one in the theme colour (as in
// the Sculpt and Elements bars).
function Tray({ items, value, onChange }) {
  return (
    <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
      {items.map(({ k, label, icon: Icon, title }) => (
        <button key={k} onClick={() => onChange(k)} title={title} className={btn} style={value === k ? on : muted}>
          <Icon className="h-4 w-4" /> {label}
        </button>
      ))}
    </div>
  );
}

// A switch or one-off action next to the tray.
function Toggle({ active, onClick, icon: Icon, label, title }) {
  return (
    <button onClick={onClick} title={title} className={btn}
      style={active ? on : { background: 'hsl(var(--muted))', ...muted }}>
      <Icon className="h-4 w-4" /> {label}
    </button>
  );
}

const Hint = ({ children }) => <span className="text-xs" style={muted}>{children}</span>;

// The top bar of the Borders, Roads and Labels modes: their tools sit here,
// the list of borders, roads or labels stays in the sidebar.
export default function ModeToolBar({ mode, borders, roads, labels }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b p-3" style={{ borderColor: 'hsl(var(--border))' }}>
      {mode === 'borders' && borders && (
        <>
          <Tray value={borders.drawing ? 'draw' : 'edit'} onChange={(k) => borders.onDraw(k === 'draw')} items={[
            { k: 'edit', label: 'Edit', icon: MousePointer2, title: 'Click a border to edit its points and name' },
            { k: 'draw', label: 'Draw border', icon: PenLine, title: 'Draw a new border outline' },
          ]} />
          <Toggle active={borders.snap} onClick={borders.onToggleSnap} icon={Magnet} label="Snap"
            title={borders.snap ? 'Snapping to coasts, rivers and other borders is on' : 'Snapping is off'} />
          <Toggle active={borders.showBorders} onClick={() => borders.onDisplay({ showBorders: !borders.showBorders })}
            icon={borders.showBorders ? Eye : EyeOff} label="Borders" title={borders.showBorders ? 'Hide borders on this map' : 'Show borders on this map'} />
          <Toggle active={borders.showLabels} onClick={() => borders.onDisplay({ showLabels: !borders.showLabels })}
            icon={Type} label="Names" title={borders.showLabels ? 'Hide kingdom names' : 'Show kingdom names'} />
          <Hint>{borders.drawing ? 'Click points around the area, then click the first point to close it.' : 'Click a border on the map to reshape or rename it.'}</Hint>
        </>
      )}

      {mode === 'roads' && roads && (
        <>
          <Tray value={roads.tool === 'draw' ? 'draw' : 'select'} onChange={(k) => roads.onTool(k)} items={[
            { k: 'select', label: 'Select', icon: MousePointer2, title: 'Click a road to select it' },
            { k: 'draw', label: 'Draw road', icon: PenLine, title: 'Draw a new road (it follows the terrain)' },
          ]} />
          <select value={roads.style} onChange={(e) => roads.onStyle(e.target.value)} title="Kind of road to draw"
            className="h-8 rounded-md border px-2 text-xs" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
            {Object.entries(ROAD_STYLES).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
          </select>
          <Toggle onClick={roads.onAddRoute} icon={Plus} label="Trade route" title="New trade route: then pick the roads it uses" />
          <Toggle active={roads.suggesting} onClick={roads.onSuggest} icon={Sparkles}
            label={roads.suggesting ? `Hide suggestions (${roads.suggestionCount})` : 'Suggest routes'}
            title="Suggest routes between settlements that have trade goods. Accept or ignore each one on the map." />
          <Toggle active={roads.showRoutes} onClick={() => roads.onShowRoutes(!roads.showRoutes)} icon={Route}
            label={`Trade routes ${roads.showRoutes ? 'on' : 'off'}`} title="Show trade routes on the maps and the globe" />
          {roads.tool === 'pick' && <Hint>Click the roads this trade route uses.</Hint>}
          {roads.tool === 'draw' && <Hint>Click to add points; double-click or press Enter to finish.</Hint>}
        </>
      )}

      {mode === 'labels' && labels && (
        <>
          <Tray value={labels.tool === 'add' ? 'add' : 'select'} onChange={(k) => labels.onTool(k)} items={[
            { k: 'select', label: 'Select', icon: MousePointer2, title: 'Click a label to edit or move it' },
            { k: 'add', label: 'Add label', icon: Plus, title: 'Click the map to place a new label' },
          ]} />
          <Hint>{labels.tool === 'add' ? 'Click the map where the label should go.' : labels.tool === 'path' ? 'Click points for the label to follow; double-click to finish.' : 'Name seas, coasts, mountain ranges, forests or anything else. Drag a label to move it.'}</Hint>
        </>
      )}
    </div>
  );
}
