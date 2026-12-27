import { MapPin, Castle, House, Church, Landmark, Tent, Trees, Mountain, Swords, Crown, Skull, Anchor, Ship, Gem, Flame, Flag, Star, Shield, Scroll, Wheat, Pickaxe, TowerControl } from 'lucide-react';
import { CrystalIcon } from '@/components/map/CrystalGlyph';

// Symbols a pin can show inside its marker. 'dot' is a plain filled circle.
export const PIN_SYMBOLS = {
  dot: null, pin: MapPin, castle: Castle, house: House, temple: Church, landmark: Landmark,
  tower: TowerControl, camp: Tent, forest: Trees, mountain: Mountain, battle: Swords, capital: Crown,
  danger: Skull, port: Anchor, ship: Ship, mine: Pickaxe, farm: Wheat, gem: Gem, fire: Flame,
  crystal: CrystalIcon, flag: Flag, star: Star, fort: Shield, lore: Scroll,
};

export const PIN_FONTS = [
  { label: 'Sans', css: 'ui-sans-serif, system-ui, sans-serif' },
  { label: 'Serif', css: 'Georgia, "Times New Roman", serif' },
  { label: 'Cinzel', css: '"Cinzel", Georgia, serif' },
  { label: 'Medieval', css: '"MedievalSharp", Georgia, serif' },
  { label: 'Old Print', css: '"IM Fell English", Georgia, serif' },
  { label: 'Uncial', css: '"Uncial Antiqua", Georgia, serif' },
  { label: 'Mono', css: 'ui-monospace, Menlo, monospace' },
];

// Default pin look for each map style, so pins match the map they sit on.
// Anything set on the pin itself (its colours or font) always wins.
export const PIN_THEME_LOOKS = {
  satellite: { color: '#facc15', labelBg: 'rgba(15,23,42,0.85)', labelText: '#f8fafc' },
  political: { color: '#b91c1c', labelBg: '#ffffff', labelText: '#1f2937', font: 'Georgia, "Times New Roman", serif' },
  ancient: { color: '#5a3c1c', labelBg: 'rgba(236,222,186,0.94)', labelText: '#3b2410', font: '"IM Fell English", Georgia, serif' },
};

// Resolved look of a pin: its own settings, else the map style's, else the app theme's.
export const pinLook = (pin, themeId = 'atlas') => {
  const t = PIN_THEME_LOOKS[themeId] || {};
  return {
    color: pin.color || t.color || (pin.lore_entry_id ? 'hsl(var(--accent))' : 'hsl(var(--muted-foreground))'),
    labelBg: pin.label_color || t.labelBg || (pin.lore_entry_id ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))'),
    labelText: pin.label_text_color || t.labelText || '#ffffff',
    font: pin.font || t.font || PIN_FONTS[0].css,
  Symbol: PIN_SYMBOLS[pin.symbol] || null,
  size: pin.size || 1,
  ring: pin.show_ring !== false,
  };
};