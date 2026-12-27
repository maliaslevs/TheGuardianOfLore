// What an icon-only button does, keyed by its lucide icon name.
const LABELS = {
  x: 'Close', 'circle-x': 'Close', pencil: 'Edit', 'pen': 'Edit', 'pen-line': 'Edit', 'square-pen': 'Edit',
  'trash': 'Delete', 'trash-2': 'Delete', copy: 'Duplicate', plus: 'Add', 'circle-plus': 'Add', minus: 'Remove',
  'chevron-left': 'Previous / Back', 'chevron-right': 'Next / Expand', 'chevron-down': 'Expand', 'chevron-up': 'Collapse',
  'arrow-left': 'Go back', 'arrow-right': 'Go forward', 'arrow-up': 'Move up', 'arrow-down': 'Move down',
  'arrow-up-right': 'Open', 'external-link': 'Open in new view', 'more-vertical': 'More options', 'ellipsis-vertical': 'More options',
  'more-horizontal': 'More options', ellipsis: 'More options', settings: 'Settings', 'settings-2': 'Settings', cog: 'Settings',
  download: 'Download', upload: 'Upload', save: 'Save', search: 'Search', filter: 'Filter', eye: 'Show', 'eye-off': 'Hide',
  lock: 'Lock', unlock: 'Unlock', 'lock-open': 'Unlock', 'zoom-in': 'Zoom in', 'zoom-out': 'Zoom out', maximize: 'Full screen',
  'maximize-2': 'Expand', minimize: 'Exit full screen', 'minimize-2': 'Shrink', 'rotate-ccw': 'Undo / Reset', 'rotate-cw': 'Redo / Rotate',
  undo: 'Undo', 'undo-2': 'Undo', redo: 'Redo', 'redo-2': 'Redo', 'refresh-cw': 'Refresh', 'refresh-ccw': 'Refresh',
  play: 'Play', pause: 'Pause', 'volume-2': 'Play pronunciation', volume: 'Play sound', mic: 'Record voice', star: 'Cosmic date',
  link: 'Link', 'link-2': 'Link', unlink: 'Unlink', check: 'Confirm', info: 'More info', 'help-circle': 'Help', 'circle-help': 'Help',
  menu: 'Open menu', 'grip-vertical': 'Drag to reorder', grip: 'Drag to reorder', move: 'Move', 'calendar-plus': 'New event from this date',
  calendar: 'Calendar', image: 'Add image', palette: 'Change color', 'log-out': 'Sign out', user: 'Account', share: 'Share',
  'share-2': 'Share', layers: 'Layers', map: 'Map', globe: 'Globe view', sparkles: 'Generate with AI', wand: 'Generate',
  'wand-2': 'Generate', 'list': 'List view', 'layout-grid': 'Grid view', 'grid-3x3': 'Toggle grid', send: 'Send', 'file-down': 'Export',
  'file-up': 'Import', archive: 'Archive', shuffle: 'Randomize', dices: 'Randomize', 'dice-5': 'Randomize', brush: 'Paint',
  eraser: 'Erase', 'paint-bucket': 'Fill', mountain: 'Raise terrain', 'book-open': 'Open in library', 'sun': 'Light mode', 'moon': 'Dark mode',
};

export function labelForIcon(svg) {
  const cls = [...(svg?.classList || [])].find(c => c.startsWith('lucide-'));
  if (!cls) return '';
  const name = cls.slice(7);
  if (LABELS[name]) return LABELS[name];
  const words = name.replace(/-\d+$/, '').replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}