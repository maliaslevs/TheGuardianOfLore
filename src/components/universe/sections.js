import { BookOpen, Coins, Languages, LayoutDashboard, FileText, Images } from 'lucide-react';

// The parts of a universe's library (?view=). `own` is the same page of one
// planet.
export const SECTIONS = [
  { id: 'lore', title: 'Lore Library', icon: BookOpen, own: (w) => `/world/${w}/lore` },
  { id: 'economy', title: 'Resource Bank', icon: Coins, own: (w) => `/world/${w}/economy` },
  { id: 'languages', title: 'Languages', icon: Languages },
  { id: 'boards', title: 'Boards', icon: LayoutDashboard, own: (w) => `/world/${w}/boards` },
  { id: 'documents', title: 'Documents', icon: FileText, own: (w) => `/world/${w}/documents` },
  { id: 'images', title: 'Images', icon: Images },
];
