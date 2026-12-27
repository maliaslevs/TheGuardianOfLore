import { Eye, Pencil, MapPin, Hexagon, Route, Ruler, Type } from 'lucide-react';

// Landmass modes: look around, sculpt the terrain, add elements (pins,
// landforms, biome paint), edit kingdom borders, lay roads and trade routes, name things, or measure.
export const MODES = [
  { id: 'review', label: 'Review', icon: Eye },
  { id: 'edit', label: 'Sculpt', icon: Pencil },
  { id: 'pins', label: 'Elements', icon: MapPin },
  { id: 'borders', label: 'Borders', icon: Hexagon },
  { id: 'roads', label: 'Roads', icon: Route },
  { id: 'labels', label: 'Labels', icon: Type },
  { id: 'measure', label: 'Measure', icon: Ruler, hint: 'Distances, areas and whole landmasses' },
];
// a town has no borders, roads, names or measuring of this kind: its tools are beside it
export const TOWN_MODES = [MODES[0], { ...MODES[1], label: 'Draw' }, MODES[2]];
