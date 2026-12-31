import React, { useId, useMemo } from 'react';
import { SHORE, landPicture, openLines } from '@/lib/openCoast';
import { parsePoints, centroid } from '@/lib/territoryTexture';
import { readable, splineD, pathLength } from '@/lib/curvedText';
import { ensureFont } from '@/lib/fonts';

// Kingdom borders drawn over the 2D landmass map.
const STYLES = {
  atlas: { fillOpacity: 0.28, strokeWidth: 2.5, dash: '8 4', font: 'inherit', size: 14, weight: 700, fill: '#ffffff', halo: 'rgba(0,0,0,0.65)', spacing: 0.1, inkStroke: null },
  political: { fillOpacity: 0.5, strokeWidth: 3.5, dash: null, font: 'inherit', size: 17, weight: 800, fill: '#1f2937', halo: 'rgba(255,255,255,0.85)', spacing: 0.12, inkStroke: null },
  ancient: { fillOpacity: 0.06, strokeWidth: 1.6, dash: '2 5', font: '"IM Fell English SC", Georgia, serif', size: 19, weight: 400, fill: '#4a3018', halo: 'rgba(236,222,186,0.8)', spacing: 0.45, inkStroke: '#5a3c1c' },
};

export const DEFAULT_BORDER_STYLE = {
  showBorders: true, showLabels: true,
  labelSize: 1, lineWidth: 1, fill: 1,
  // readability
  fitLabels: true,        // shrink a name that would spill out of its territory
  fixedLabelSize: false,  // keep names the same size on screen when zooming
  labelFont: '',          // '' = the map style's font
  labelColor: 'theme',    // 'theme' | 'light' | 'dark' | 'border'
  labelHalo: true,        // outline around names
  labelCase: 'upper',     // 'upper' | 'title' | 'asis'
  labelOpacity: 1,
  lineStyle: 'theme',     // 'theme' | 'solid' | 'dashed' | 'dotted'
  lineOpacity: 1,
};

export function parseBorderStyle(s) {
  try { return { ...DEFAULT_BORDER_STYLE, ...(s ? JSON.parse(s) : {}) }; } catch { return DEFAULT_BORDER_STYLE; }
}

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const luminance = (hex) => {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(hex || '');
  if (!m) return 0.5;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// `seaAt(x, y)`: whether the sea is there: borders stay open to it, and their colour ends at the shore.
// `display`: show/hide borders and names, and tune their size, colour, outline,
// line style and strength against the map theme's own look.
export default function TerritoryLayer({ territories, width, height, theme = 'atlas', display = DEFAULT_BORDER_STYLE, hiddenId = null, onLabelClick = null, zoom = 1, seaAt = null }) {
  const maskId = useId().replace(/:/g, ''), any = territories.length > 0;
  const land = useMemo(() => (any && seaAt ? landPicture(seaAt, width, height) : null), [any, seaAt, width, height]);
  const drawn = useMemo(() => new Map(territories.map((t) => [t.id, openLines(parsePoints(t.points), seaAt, SHORE)])), [territories, seaAt]);
  const st = STYLES[theme] || STYLES.atlas;
  const d = { ...DEFAULT_BORDER_STYLE, ...display };
  if (!territories.length || (!d.showBorders && !d.showLabels)) return null;
  const fillOpacity = Math.min(1, st.fillOpacity * d.fill);
  const font = d.labelFont || st.font;
  if (d.labelFont) ensureFont(d.labelFont);
  const lw = st.strokeWidth * d.lineWidth;
  const dash = d.lineStyle === 'solid' ? null
    : d.lineStyle === 'dashed' ? `${8 * Math.max(0.5, d.lineWidth)} ${5 * Math.max(0.5, d.lineWidth)}`
    : d.lineStyle === 'dotted' ? `0.1 ${lw * 2.2}`
    : st.dash ? st.dash.split(' ').map((n) => Number(n) * Math.max(0.5, d.lineWidth)).join(' ') : null;

  return (
    <svg className="pointer-events-none absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {land && <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}><image href={land} width={width} height={height} preserveAspectRatio="none" /></mask>}
      {territories.map((t) => {
        const pts = parsePoints(t.points);
        if (pts.length < 3) return null;
        const hideShape = t.id === hiddenId; // being edited: the editor draws its outline
        const [cx, cy] = centroid(pts);
        const name = t.name || '';
        const text = d.labelCase === 'upper' ? name.toUpperCase() : d.labelCase === 'title' ? titleCase(name) : name;
        let size = st.size * d.labelSize / (d.fixedLabelSize ? zoom : 1);
        let spacing = st.spacing;
        let lines = [text];
        // A name placed by hand follows its own path instead.
        const namePath = readable(parsePoints(t.label_path));
        const onPath = namePath.length >= 2;
        if (onPath && text) {
          const per = d.labelCase === 'upper' ? 0.68 : 0.55;
          const room = pathLength(namePath) * 0.98;
          if (text.length * size * (per + spacing) > room) size = Math.max(6 / zoom, room / (text.length * (per + spacing)));
        } else if (d.fitLabels && text) {
          // A name too wide for its territory: tighten the lettering, then split it
          // onto two lines, then shrink it (never below a readable size).
          const xs = pts.map((p) => p[0]);
          const room = (Math.max(...xs) - Math.min(...xs)) * 0.9;
          const per = d.labelCase === 'upper' ? 0.68 : 0.55;
          const widest = (ls, sz, sp) => Math.max(...ls.map((l) => l.length)) * sz * (per + sp);
          if (widest(lines, size, spacing) > room) spacing = Math.min(spacing, 0.08);
          const words = text.split(/\s+/);
          if (widest(lines, size, spacing) > room && words.length > 1) {
            let best = null;
            for (let i = 1; i < words.length; i++) {
              const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
              const w = Math.max(two[0].length, two[1].length);
              if (!best || w < best.w) best = { two, w };
            }
            lines = best.two;
          }
          if (widest(lines, size, spacing) > room) {
            size = Math.max(8 / zoom, room / (Math.max(...lines.map((l) => l.length)) * (per + spacing)));
          }
        }
        let fill = st.fill, halo = st.halo;
        if (d.labelColor === 'light') { fill = '#ffffff'; halo = 'rgba(0,0,0,0.75)'; }
        else if (d.labelColor === 'dark') { fill = '#111827'; halo = 'rgba(255,255,255,0.85)'; }
        else if (d.labelColor === 'border') { fill = t.color || st.fill; halo = luminance(t.color) > 0.55 ? 'rgba(0,0,0,0.75)' : 'rgba(255,255,255,0.9)'; }
        return (
          <g key={t.id}>
            {d.showBorders && !hideShape && (
              <polygon points={pts.map((p) => p.join(',')).join(' ')} fill={t.color} fillOpacity={fillOpacity} mask={land ? `url(#${maskId})` : undefined} />
            )}
            {d.showBorders && !hideShape && (
              <path d={(drawn.get(t.id) || []).map((l) => { const whole = l[0] === l[l.length - 1]; return `M${(whole ? l.slice(0, -1) : l).map((p) => p.join(',')).join('L')}${whole ? 'Z' : ''}`; }).join('')} fill="none"
                stroke={st.inkStroke || t.color} strokeOpacity={d.lineOpacity} strokeWidth={lw}
                strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash || undefined} />
            )}
            {d.showLabels && text && onPath && <path id={`tname-${t.id}`} d={splineD(namePath)} fill="none" />}
            {d.showLabels && text && (
              <text x={onPath ? undefined : cx} y={onPath ? undefined : cy} textAnchor="middle" dominantBaseline="middle" fontSize={size} fontWeight={st.weight} fontFamily={font}
                fill={fill} stroke={d.labelHalo ? halo : 'none'} strokeWidth={d.labelHalo ? Math.max(1.5, size * 0.2) : 0} strokeLinejoin="round"
                paintOrder="stroke" letterSpacing={`${spacing}em`} opacity={d.labelOpacity}
                style={onLabelClick ? { pointerEvents: 'all', cursor: 'pointer' } : undefined}
                onClick={onLabelClick ? (e) => { e.stopPropagation(); onLabelClick(t); } : undefined}>
                {onLabelClick && <title>{`Open the lore card for ${name}`}</title>}
                {onPath ? (
                  <textPath href={`#tname-${t.id}`} startOffset="50%" textAnchor="middle">{text}</textPath>
                ) : lines.length === 1 ? text : lines.map((l, i) => (
                  <tspan key={i} x={cx} dy={i === 0 ? `${-0.55 * (lines.length - 1)}em` : '1.1em'}>{l}</tspan>
                ))}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
