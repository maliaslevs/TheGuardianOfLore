// Every map action that can have a keyboard shortcut, with its default key.
export const MAP_ACTIONS = [
  { id: 'pan', group: 'Tools', label: 'Pan (also in Elements mode)', combo: 'v' },
  { id: 'raise', group: 'Tools', label: 'Raise Land', combo: 'r' },
  { id: 'lower', group: 'Tools', label: 'Lower Terrain', combo: 'f' },
  { id: 'add', group: 'Tools', label: 'Add Land', combo: 'a' },
  { id: 'remove', group: 'Tools', label: 'Remove Land', combo: 'x' },
  { id: 'mountain', group: 'Tools', label: 'Mountain Range', combo: 'm' },
  { id: 'ranges', group: 'Tools', label: 'Adjust Ranges', combo: 'g' },
  { id: 'smooth', group: 'Tools', label: 'Smooth Terrain', combo: 's' },
  { id: 'level', group: 'Tools', label: 'Level Terrain', combo: 'l' },
  { id: 'paint', group: 'Tools', label: 'Paint Terrain', combo: 'b' },
  { id: 'river', group: 'Tools', label: 'Draw River', combo: 'w' },
  { id: 'brushSmaller', group: 'Brush', label: 'Smaller Brush', combo: '[' },
  { id: 'brushBigger', group: 'Brush', label: 'Bigger Brush', combo: ']' },
  { id: 'toggleErase', group: 'Brush', label: 'Toggle Paint Eraser', combo: 'e' },
  { id: 'undo', group: 'Editing', label: 'Undo', combo: 'ctrl+z' },
  { id: 'redo', group: 'Editing', label: 'Redo', combo: 'ctrl+y' },
  { id: 'save', group: 'Editing', label: 'Save & Sync', combo: 'ctrl+s' },
  { id: 'toggleEdit', group: 'Editing', label: 'Switch Review / Edit', combo: 'shift+e' },
  { id: 'zoomIn', group: 'View', label: 'Zoom In', combo: '=' },
  { id: 'zoomOut', group: 'View', label: 'Zoom Out', combo: '-' },
  { id: 'zoomReset', group: 'View', label: 'Reset Zoom', combo: '0' },
  { id: 'toggleRivers', group: 'View', label: 'Show / Hide Rivers', combo: '1' },
  { id: 'toggleRelief', group: 'View', label: 'Show / Hide Relief', combo: '2' },
  { id: 'toggleContours', group: 'View', label: 'Show / Hide Contour Lines', combo: '3' },
  { id: 'pinPlace', group: 'Elements', label: 'Place Pins', combo: 'p' },
  { id: 'modeLandmasses', group: 'Studio', label: 'Landmasses Mode', combo: 'shift+1' },
  { id: 'modeGlobe', group: 'Studio', label: 'Globe Mode', combo: 'shift+2' },
  { id: 'modePins', group: 'Studio', label: 'Elements Mode', combo: 'shift+3' },
  { id: 'modeMeasure', group: 'Studio', label: 'Measure (2D and 3D)', combo: 'shift+4' },
];

export const DEFAULT_BINDS = Object.fromEntries(MAP_ACTIONS.map(a => [a.id, a.combo]));

// Turns a key press into a combo string such as "ctrl+z" or "shift+1".
export function eventToCombo(e) {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
  const code = e.code || '';
  let key = code.startsWith('Key') ? code.slice(3).toLowerCase()
    : code.startsWith('Digit') ? code.slice(5) : (e.key || '').toLowerCase();
  if (key === ' ') key = 'space';
  return [(e.ctrlKey || e.metaKey) && 'ctrl', e.altKey && 'alt', e.shiftKey && 'shift', key].filter(Boolean).join('+');
}

export const formatCombo = (c) => c
  ? c.split('+').map(p => p.length === 1 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1)).join(' + ')
  : '—';