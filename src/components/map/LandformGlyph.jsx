import React from 'react';

// Colours for each map theme: natural on Atlas and Satellite, flat on
// Political, inked on the Ancient map.
const PALETTES = {
  atlas: { rock: '#8b7b67', rockDark: '#5e5144', line: '#3a3028', water: '#3d8fd4', waterLine: '#1f5f99', veg: '#3f7d3a', sand: '#d9c594', ice: '#eef6fb', iceShade: '#a9cde4', lava: '#ff5a1f', glow: '#ffb03a', smoke: '#9a9a9a', dark: '#1d1712', width: 1.2 },
  satellite: { rock: '#776a58', rockDark: '#4e4438', line: '#2a231d', water: '#2f78b8', waterLine: '#174a7a', veg: '#33682f', sand: '#cdb983', ice: '#f2f8fc', iceShade: '#9cc3dc', lava: '#ff4d12', glow: '#ffa630', smoke: '#8a8a8a', dark: '#120e0b', width: 1.1 },
  political: { rock: '#c8b597', rockDark: '#a8957a', line: '#5c4d3c', water: '#6aaee0', waterLine: '#3c7db0', veg: '#7fb069', sand: '#ead9a8', ice: '#ffffff', iceShade: '#bfdcef', lava: '#f05a28', glow: '#f8b44a', smoke: '#b4b4b4', dark: '#4a3d30', width: 1.3 },
  ancient: { rock: 'rgba(236,222,186,0.97)', rockDark: 'rgba(196,176,134,0.97)', line: '#3a2612', water: 'rgba(214,198,156,0.97)', waterLine: '#3a2612', veg: 'rgba(236,222,186,0.97)', sand: 'rgba(236,222,186,0.97)', ice: 'rgba(242,232,206,0.97)', iceShade: 'rgba(206,190,152,0.97)', lava: '#8b2a10', glow: '#b5541e', smoke: 'rgba(58,38,18,0.55)', dark: '#3a2612', width: 1.4 },
};
export const landformPalette = (themeId) => PALETTES[themeId] || PALETTES.atlas;

// The picture of one landform (in a 32×32 box). `state` is its era state.
export default function LandformGlyph({ type, state, themeId = 'atlas', size = 32, title }) {
  const p = landformPalette(themeId);
  const sw = { stroke: p.line, strokeWidth: p.width, strokeLinejoin: 'round', strokeLinecap: 'round' };
  const body = GLYPHS[type]?.(p, sw, state) || GLYPHS.hill(p, sw);
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ overflow: 'visible', filter: themeId === 'ancient' ? 'none' : 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.45))' }}>
      {title && <title>{title}</title>}
      {body}
    </svg>
  );
}

const GLYPHS = {
  volcano: (p, sw, state) => (
    <g>
      {state === 'erupting' && <ellipse cx="16" cy="9" rx="6" ry="4" fill={p.glow} opacity="0.55" />}
      {(state === 'active' || state === 'erupting') && (
        <g fill={p.smoke} opacity="0.85">
          <circle cx="15" cy="6.5" r="2.2" /><circle cx="18" cy="4" r="2.6" /><circle cx="21.5" cy="2" r="2" />
        </g>
      )}
      <path d="M3 28 L12.5 10 L19.5 10 L29 28 Z" fill={p.rock} {...sw} />
      <path d="M12.5 10 Q16 12.5 19.5 10" fill={p.dark} {...sw} />
      <path d="M16 13 L13 20 M19 14 L21 21" fill="none" stroke={p.rockDark} strokeWidth={p.width * 0.8} />
      {state === 'erupting' && <path d="M14 11 L12 18 L13.5 18 L11 25 M18 11 L20 17 L18.5 17 L21 24" fill="none" stroke={p.lava} strokeWidth={p.width * 1.4} strokeLinecap="round" />}
    </g>
  ),
  mesa: (p, sw) => (
    <g>
      <path d="M3 27 L8 12 L24 12 L29 27 Z" fill={p.rock} {...sw} />
      <path d="M7 17 L25 17 M6 22 L26 22" fill="none" stroke={p.rockDark} strokeWidth={p.width * 0.8} />
    </g>
  ),
  hill: (p, sw) => (
    <g>
      <path d="M2 26 Q11 10 20 26 Z" fill={p.veg} {...sw} />
      <path d="M12 26 Q21 14 30 26 Z" fill={p.veg} {...sw} />
    </g>
  ),
  cave: (p, sw) => (
    <g>
      <path d="M2 27 Q16 2 30 27 Z" fill={p.rock} {...sw} />
      <path d="M10.5 27 Q10.5 16 16 16 Q21.5 16 21.5 27 Z" fill={p.dark} {...sw} />
    </g>
  ),
  crater: (p, sw) => (
    <g>
      <ellipse cx="16" cy="19" rx="13" ry="7" fill={p.rock} {...sw} />
      <ellipse cx="16" cy="19.5" rx="8.5" ry="4" fill={p.rockDark} {...sw} />
      <path d="M8.5 19 Q16 14 23.5 19" fill="none" stroke={p.dark} strokeWidth={p.width * 0.8} opacity="0.6" />
    </g>
  ),
  sinkhole: (p, sw) => (
    <g>
      <path d="M4 19 L7 15 L11 16 L14 13 L18 14.5 L22 13 L25 16 L28 18 L26 23 L21 25 L15 24.5 L9 25 L5 23 Z" fill={p.rockDark} {...sw} />
      <ellipse cx="16" cy="19.5" rx="7.5" ry="3.8" fill={p.dark} />
    </g>
  ),
  arch: (p, sw) => (
    <g>
      <path d="M3 28 L5 12 Q16 3 27 12 L29 28 L22 28 L21.5 19 Q16 12.5 10.5 19 L10 28 Z" fill={p.rock} {...sw} />
      <path d="M6 22 L9.5 22 M23 22 L27 22" fill="none" stroke={p.rockDark} strokeWidth={p.width * 0.8} />
    </g>
  ),
  monolith: (p, sw) => (
    <g>
      <path d="M12 28 L13 6 Q16 3 19 6 L20 28 Z" fill={p.rock} {...sw} />
      <path d="M8 28 L24 28" fill="none" {...sw} />
      <path d="M15 10 L15.5 24" fill="none" stroke={p.rockDark} strokeWidth={p.width * 0.8} />
    </g>
  ),
  waterfall: (p, sw) => (
    <g>
      <path d="M2 14 L14 14 L14 28 L2 28 Z" fill={p.rock} {...sw} />
      <path d="M14 8 L30 8 L30 14 L14 14 Z" fill={p.rock} {...sw} />
      <path d="M14 10 L22 10 L22 26 L14 26 Z" fill={p.water} stroke="none" />
      <path d="M16 11 L16 25 M18.5 11 L18.5 25 M21 11 L21 25" fill="none" stroke={p.ice} strokeWidth={p.width * 0.8} opacity="0.9" />
      <ellipse cx="18" cy="27" rx="7" ry="2.5" fill={p.water} stroke={p.waterLine} strokeWidth={p.width} />
    </g>
  ),
  geyser: (p, sw, state) => (
    <g>
      {state !== 'quiet' && (
        <g>
          <path d="M14.5 22 Q13 12 16 3 Q19 12 17.5 22 Z" fill={p.ice} stroke={p.waterLine} strokeWidth={p.width * 0.8} />
          <circle cx="11" cy="9" r="2" fill={p.ice} stroke={p.waterLine} strokeWidth={p.width * 0.6} />
          <circle cx="21" cy="10" r="1.8" fill={p.ice} stroke={p.waterLine} strokeWidth={p.width * 0.6} />
        </g>
      )}
      <path d="M5 27 Q16 17 27 27 Z" fill={p.sand} {...sw} />
      <ellipse cx="16" cy="23" rx="3.5" ry="1.4" fill={p.water} stroke={p.waterLine} strokeWidth={p.width * 0.8} />
    </g>
  ),
  hotSpring: (p, sw) => (
    <g>
      <path d="M11 12 Q9 9 11 6 Q13 3 11 1 M16 13 Q14 10 16 7 Q18 4 16 2 M21 12 Q19 9 21 6 Q23 3 21 1" fill="none" stroke={p.smoke} strokeWidth={p.width} strokeLinecap="round" />
      <ellipse cx="16" cy="21" rx="13" ry="6.5" fill={p.sand} {...sw} />
      <ellipse cx="16" cy="21" rx="9" ry="4" fill={p.water} stroke={p.waterLine} strokeWidth={p.width} />
    </g>
  ),
  oasis: (p, sw) => (
    <g>
      <ellipse cx="16" cy="23" rx="13" ry="5.5" fill={p.water} stroke={p.waterLine} strokeWidth={p.width} />
      <path d="M21 22 Q20 14 22 8" fill="none" stroke={p.line} strokeWidth={p.width * 1.4} />
      <path d="M22 8 Q17 6 14 10 M22 8 Q27 5 29 9 M22 8 Q19 3 15 4 M22 8 Q25 3 28 4" fill="none" stroke={p.veg === p.rock ? p.line : p.veg} strokeWidth={p.width * 1.6} strokeLinecap="round" />
    </g>
  ),
  pond: (p) => (
    <g>
      <ellipse cx="16" cy="19" rx="12" ry="7" fill={p.water} stroke={p.waterLine} strokeWidth={p.width} />
      <path d="M10 18 Q13 16.5 16 18 M17 21 Q20 19.5 23 21" fill="none" stroke={p.ice} strokeWidth={p.width * 0.7} opacity="0.8" />
    </g>
  ),
  iceberg: (p, sw) => (
    <g>
      <path d="M5 22 L10 10 L14 13 L18 5 L24 14 L28 22 Z" fill={p.ice} {...sw} />
      <path d="M18 5 L17 16 L24 14" fill={p.iceShade} stroke="none" />
      <path d="M2 23 Q8 21 16 23 Q24 25 30 23" fill="none" stroke={p.waterLine} strokeWidth={p.width} />
      <path d="M8 26 Q14 24.5 20 26" fill="none" stroke={p.waterLine} strokeWidth={p.width * 0.7} opacity="0.7" />
    </g>
  ),
  seaStack: (p, sw) => (
    <g>
      <path d="M11 24 L12 8 Q16 5 20 8 L21 24 Z" fill={p.rock} {...sw} />
      <path d="M14 11 L14.5 21 M18 12 L17.5 20" fill="none" stroke={p.rockDark} strokeWidth={p.width * 0.8} />
      <path d="M2 24 Q9 22 16 24 Q23 26 30 24" fill="none" stroke={p.waterLine} strokeWidth={p.width} />
      <path d="M6 27.5 Q12 26 18 27.5" fill="none" stroke={p.waterLine} strokeWidth={p.width * 0.7} opacity="0.7" />
    </g>
  ),
};
