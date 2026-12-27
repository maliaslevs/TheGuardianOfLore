import { Mountain, Waves, TrendingUp, Grid3x3 } from 'lucide-react';

// What a flat landmass can be coloured by.
export const LAYERS = [
  { key: 'terrain', label: 'Terrain', short: 'Terrain', icon: Mountain },
  { key: 'climate', label: 'Climate Zones', short: 'Climate', icon: Waves },
  { key: 'trade', label: 'Your Trade Routes', short: 'Trade', icon: TrendingUp, hint: 'Dims the land so the routes you drew stand out' },
  { key: 'kingdoms', label: 'Your Kingdoms', short: 'Kingdoms', icon: Grid3x3, hint: 'Colours the land inside each border you drew' },
];
