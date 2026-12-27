import { Palette, Droplet, Calendar, TrendingUp, ToggleRight, LayoutTemplate, ArrowDownUp, Keyboard, FileText } from 'lucide-react';

export const SETTINGS_SECTIONS = [
  { id: 'theme', label: 'Theme', icon: Palette },
  { id: 'accent', label: 'Custom Accent', icon: Droplet },
  { id: 'calendar', label: 'Planetary Calendar', icon: Calendar },
  { id: 'civilization', label: 'Civilization Level', icon: TrendingUp },
  { id: 'features', label: 'Features', icon: ToggleRight },
  { id: 'lore-templates', label: 'Lore Card Templates', icon: FileText },
  { id: 'templates', label: 'Planet Templates', icon: LayoutTemplate },
  { id: 'keybinds', label: 'Map Keybinds', icon: Keyboard },
  { id: 'files', label: 'Downloads & Uploads', icon: ArrowDownUp },
];