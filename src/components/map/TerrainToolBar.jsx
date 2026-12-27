import React from 'react';
import ToolMenu from '@/components/ui/tool-menu';
import { CanyonIcon, ValleyIcon, GlacierIcon, CliffIcon, CaveIcon, MesaIcon, DunesIcon, FjordIcon, LagoonIcon, ArchipelagoIcon, LakeIcon, BeachIcon } from '@/components/map/ShapeIcons';
import { MousePointer2, ArrowUp, ArrowDown, Plus, Minus, MountainSnow, SlidersHorizontal, Smile, Paintbrush, Equal, CloudRain, Layers, Activity } from 'lucide-react';

export const TOOLS = [
  { key: 'pan', title: 'Pan', icon: MousePointer2 },
  { key: 'raise', title: 'Raise Land', icon: ArrowUp },
  { key: 'lower', title: 'Lower Terrain', icon: ArrowDown },
  { key: 'add', title: 'Add Land', icon: Plus },
  { key: 'remove', title: 'Remove Land', icon: Minus },
  { key: 'mountain', title: 'Mountain Range', icon: MountainSnow },
  { key: 'ranges', title: 'Adjust Ranges (height & density)', icon: SlidersHorizontal },
  { key: 'smooth', title: 'Smooth Terrain', icon: Smile },
  { key: 'level', title: 'Level Terrain (evens out to the height where you start)', icon: Equal },
  { key: 'weather', title: 'Weather: let rain wear gullies and fans into the slopes', icon: CloudRain },
  { key: 'terrace', title: 'Terrace: cut the slopes into flat steps that follow the hill', icon: Layers },
  { key: 'rugged', title: 'Rugged: break even ground up into crags and hollows', icon: Activity },
  // Shaping brushes: drag along the land
  { key: 'canyon', title: 'Canyon: cut a deep gorge with stepped walls', icon: CanyonIcon, shape: 'land' },
  { key: 'valley', title: 'Valley: carve a V-shaped river valley', icon: ValleyIcon, shape: 'land' },
  { key: 'glacier', title: 'Glacier: carve a U-shaped valley filled with ice', icon: GlacierIcon, shape: 'land' },
  { key: 'cliff', title: 'Cliff: drag along the edge you want; the low side is cut away, down into the water beside the sea, and low land is lifted to the height you set', icon: CliffIcon, shape: 'land' },
  { key: 'cave', title: 'Cave: hold on the side of a hill or cliff to dig into the rock, and move to steer', icon: CaveIcon, shape: 'land' },
  { key: 'mesa', title: 'Mesa / plateau: raise flat-topped land with steep sides', icon: MesaIcon, shape: 'land' },
  { key: 'dunes', title: 'Dunes: ripple sand across the direction you drag', icon: DunesIcon, shape: 'land' },
  // Water and coast
  { key: 'beach', title: 'Beach: drag along a coast to bring the land down to a sandy shore', icon: BeachIcon, shape: 'water' },
  { key: 'lake', title: 'Lake: dig a basin that fills with water', icon: LakeIcon, shape: 'water' },
  { key: 'fjord', title: 'Fjord: drag from the coast inland to cut a narrow, steep inlet the sea floods', icon: FjordIcon, shape: 'water' },
  { key: 'lagoon', title: 'Lagoon: drag through the sea off a coast to raise a sand bar with shallow water behind it', icon: LagoonIcon, shape: 'water' },
  { key: 'archipelago', title: 'Archipelago: drag over the sea to scatter small islands (Strength sets how many)', icon: ArchipelagoIcon, shape: 'water' },
  { key: 'paint', title: 'Paint Terrain', icon: Paintbrush },
];

// `keys`: which tools to show (Sculpt shapes the land, Elements paints it).
export const SCULPT_TOOLS = ['pan', 'raise', 'lower', 'add', 'remove', 'mountain', 'ranges', 'smooth', 'level', 'weather', 'terrace', 'rugged', 'canyon', 'valley', 'glacier', 'cliff', 'mesa', 'dunes', 'beach', 'lake', 'fjord', 'lagoon', 'archipelago'];
export const SCULPT_3D = SCULPT_TOOLS.flatMap((k) => (k === 'cliff' ? [k, 'cave'] : [k])); // (caves can only be dug where the side of a hill can be seen)
export const PAINT_TOOLS = ['pan', 'paint'];
export const TOOL_NAMES = { pan: 'Move', raise: 'Raise', lower: 'Lower', add: 'Add land', remove: 'Remove', mountain: 'Mountains', ranges: 'Peaks', smooth: 'Smooth', level: 'Level', weather: 'Weather', terrace: 'Terrace', rugged: 'Rugged', canyon: 'Canyon', valley: 'Valley', glacier: 'Glacier', cliff: 'Cliff', cave: 'Cave', mesa: 'Mesa', dunes: 'Dunes', beach: 'Beach', lake: 'Lake', fjord: 'Fjord', lagoon: 'Lagoon', archipelago: 'Islands', paint: 'Paint' };
// the brushes by what they do: [menu, icon, brushes]
const FAMILIES = [['Land', ArrowUp, ['raise', 'lower', 'smooth', 'level', 'add', 'remove']], ['Mountains', MountainSnow, ['mountain', 'ranges', 'rugged', 'weather', 'terrace', 'mesa', 'cliff']], ['Valleys', CanyonIcon, ['valley', 'canyon', 'glacier', 'dunes']], ['Water', LakeIcon, ['lake', 'beach', 'lagoon', 'fjord', 'archipelago']]];
const hintOf = (t) => { const [a, b] = t.title.split(': '); return b ? b.replace(/^./, (c) => c.toUpperCase()) : { raise: 'Lift the land', lower: 'Press the land down', add: 'Make new land in the sea', remove: 'Let the sea in', mountain: 'Raise a range along your stroke', ranges: 'Higher, lower, denser or sparser peaks', smooth: 'Soften rough ground', level: 'Even out to the height where you start' }[t.key] || a; };

export default function TerrainToolBar({ tool, onTool, keys = null }) {
  const has = (k) => !keys || keys.includes(k), by = (k) => TOOLS.find((t) => t.key === k), alone = ['pan', 'paint'].filter(has);
  return (
    <div className="flex flex-wrap gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
      {alone.map((k) => { const { icon: Icon, title } = by(k); return (
        <button key={k} onClick={() => onTool(k)} title={title} aria-pressed={tool === k} className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium"
          style={tool === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}><Icon className="h-4 w-4" /> {TOOL_NAMES[k]}</button>); })}
      {FAMILIES.map(([name, icon, all]) => { const mine = all.filter(has), now = mine.includes(tool); return mine.length > 0 && (
        <ToolMenu key={name} label={now ? TOOL_NAMES[tool] : name} icon={now ? by(tool).icon : icon} active={now} title={`${name}: ${mine.map((k) => TOOL_NAMES[k].toLowerCase()).join(', ')}`} style={{ color: 'hsl(var(--muted-foreground))' }}
          items={mine.map((k) => ({ label: TOOL_NAMES[k], hint: hintOf(by(k)), icon: by(k).icon, chosen: tool === k, run: () => onTool(k) }))} />); })}
    </div>
  );
}
