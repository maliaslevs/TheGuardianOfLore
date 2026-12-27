import React from 'react';
import { X } from 'lucide-react';
import { linkPath } from '@/lib/boardGeometry';
import BoardColorSwatches from '@/components/board/BoardColorSwatches';
import FontSelect from '@/components/map/FontSelect';

const DEFAULT = '#f97316';
const Arrowhead = ({ id, color }) => (
  <marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
    <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
  </marker>
);

// Between the pins of two cards: string, hanging a little.
const sag = (a, b) => { const p = [a.x + a.w / 2, a.y - 1], q = [b.x + b.w / 2, b.y - 1], low = Math.min(70, Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.1), at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + low * 4 * t * (1 - t)], m = at(0.5), c1 = [(p[0] + m[0]) / 2, (p[1] + m[1]) / 2 + low / 2], c2 = [(q[0] + m[0]) / 2, (q[1] + m[1]) / 2 + low / 2]; return { d: `M${p}Q${c1} ${m}Q${c2} ${q}`, mid: { x: m[0], y: m[1] }, ends: [p, q] }; };

// string: hung between pins, as on a real board · lineStyle: the board theme's arrows { color, width, dash } (a link's own colour wins).
export default function BoardLinks({ links, boxes, selectedId, onSelect, onRemove, onRecolor, onRelabel = null, onLabelFont = null, onArrow = null, draft, lineStyle = null, string = false }) {
  const DEF = lineStyle?.color || (string ? '#b3262b' : DEFAULT);
  const W = lineStyle?.width || 2.5;
  const DASH = lineStyle?.dash === 'dashed' ? `${W * 3} ${W * 2}` : lineStyle?.dash === 'dotted' ? `0.1 ${W * 2}` : undefined;
  return (
    <svg className={`pointer-events-none absolute left-0 top-0 overflow-visible ${string ? 'z-[4]' : ''}`} width="1" height="1">
      <defs>
        <Arrowhead id="board-arrow" color={DEF} />
        {links.map((l) => <Arrowhead key={l.id} id={`board-arrow-${l.id}`} color={l.color || DEF} />)}
      </defs>
      {links.map((l) => {
        const a = boxes[l.from_card_id], b = boxes[l.to_card_id];
        if (!a || !b) return null;
        const { d, mid, ends } = string ? sag(a, b) : linkPath(a, b);
        const sel = selectedId === l.id;
        return (
          <g key={l.id}>
            <path d={d} stroke="transparent" strokeWidth="14" fill="none" className="pointer-events-auto cursor-pointer"
              onPointerDown={(e) => { e.stopPropagation(); onSelect(sel ? null : l.id); }} />
            {string && <path d={d} transform="translate(2 5)" stroke="rgb(0 0 0 / .28)" strokeWidth={W} fill="none" />}
            <path d={d} stroke={l.color || DEF} strokeWidth={sel ? W + 1 : W} strokeDasharray={DASH} strokeLinecap="round" fill="none" markerEnd={l.no_arrow || string ? undefined : `url(#board-arrow-${l.id})`} markerMid={string && !l.no_arrow ? `url(#board-arrow-${l.id})` : undefined} />
            {ends?.map(([x, y], i) => <circle key={i} cx={x} cy={y + 1} r="5" stroke={l.color || DEF} strokeWidth={W} fill="none" />)}
            {l.label && !sel && (
              <text x={mid.x} y={mid.y - 8} textAnchor="middle" fontSize="12" fontWeight="600" fill="hsl(var(--foreground))" fontFamily={l.label_font || undefined}
                stroke="hsl(var(--muted))" strokeWidth="4" paintOrder="stroke" className="pointer-events-auto cursor-pointer"
                onPointerDown={(e) => { e.stopPropagation(); onSelect(l.id); }}>{l.label}</text>
            )}
            {sel && (
              <foreignObject x={mid.x - 12} y={mid.y - 12} width="300" height={onRelabel ? 170 : 90} className="pointer-events-auto overflow-visible">
                <div className="flex flex-col items-start gap-1.5">
                  {onRelabel && (
                    <input key={l.id} defaultValue={l.label || ''} placeholder="Label this arrow…" onPointerDown={(e) => e.stopPropagation()}
                      onBlur={(e) => e.target.value !== (l.label || '') && onRelabel(l.id, e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                      className="w-48 rounded-md border border-border bg-card px-2 py-1 text-xs text-card-foreground shadow outline-none"
                      style={{ fontFamily: l.label_font || undefined }} />
                  )}
                  {onLabelFont && (
                    <div className="w-48" onPointerDown={(e) => e.stopPropagation()}>
                      <FontSelect value={l.label_font || ''} onChange={(v) => onLabelFont(l.id, v)} allowDefault="Label font: board font" className="py-1 text-xs" />
                    </div>
                  )}
                  {onArrow && (
                    <label onPointerDown={(e) => e.stopPropagation()} className="flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-xs text-card-foreground shadow">
                      <input type="checkbox" checked={!l.no_arrow} onChange={(e) => onArrow(l.id, !e.target.checked)} /> Arrowhead
                    </label>
                  )}
                  <button onPointerDown={(e) => e.stopPropagation()} onClick={() => onRemove(l.id)} title="Remove arrow"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow">
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <BoardColorSwatches value={l.color || DEF} onChange={(c) => onRecolor(l.id, c)} />
                </div>
              </foreignObject>
            )}
          </g>
        );
      })}
      {draft && <path d={`M ${draft.x1} ${draft.y1} L ${draft.x2} ${draft.y2}`} stroke={DEF} strokeWidth="2.5" strokeDasharray="6 5" fill="none" markerEnd="url(#board-arrow)" />}
    </svg>
  );
}