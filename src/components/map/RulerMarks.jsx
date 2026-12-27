import React from 'react';
import { labelSpot, ringOf, rulerText } from '@/lib/rulers';

// The rulers on a flat map, and what is being measured now (draft: marks without a place of their own yet; bare: no label or dots). Goes in an <svg> in map units; the labels keep their size.
export default function RulerMarks({ rulers = [], draft = null, zoom = 1, kmPerUnit, units, onRemove }) {
  const stop = (e) => e.stopPropagation();
  return [...rulers, ...(draft || [])].map((r) => {
    const text = r.bare ? '' : rulerText(r, kmPerUnit, units), saved = !r.draft, line = ringOf(r).map((p) => p.join(',')).join(' '), [lx, ly] = labelSpot(r), wide = text ? Math.max(48, text.length * (text.length > 14 ? 7 : 8) + 16) : 0;
    return (
      <g key={r.id} data-ruler={r.id}>
        {r.pts.length > 1 && <polyline points={line} fill={r.closed ? 'rgba(253,224,71,0.14)' : 'none'} stroke="#1f2937" strokeOpacity={0.55} strokeWidth={4.5} vectorEffect="non-scaling-stroke" />}
        {r.pts.length > 1 && <polyline points={line} fill="none" stroke="#fde047" strokeWidth={2.5} strokeDasharray={r.bare ? undefined : '6 4'} vectorEffect="non-scaling-stroke" />}
        {!r.bare && r.pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={4 / zoom} fill="#fde047" stroke="#1f2937" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />)}
        {r.pts.length > 1 && (
          <g transform={`translate(${lx}, ${ly}) scale(${1 / zoom})`}>
            {text && <><rect x={10} y={-26} rx={4} width={wide} height={22} fill="rgba(17,24,39,0.85)" /><text x={10 + wide / 2} y={-10} textAnchor="middle" fill="#fde047" fontSize={13} fontWeight={600}>{text}</text></>}
            {saved && onRemove && (
              <g role="button" tabIndex={0} aria-label={`Delete this ruler${text ? ` (${text})` : ''}`} transform={`translate(${22 + wide}, -15)`} style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                onMouseDown={stop} onPointerDown={stop} onDoubleClick={stop} onClick={(e) => { stop(e); onRemove(r.id); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stop(e); onRemove(r.id); } }}>
                <title>Delete this ruler</title><circle r={10} fill="rgba(17,24,39,0.85)" stroke="#fde047" /><path d="M-3.5,-3.5 L3.5,3.5 M3.5,-3.5 L-3.5,3.5" stroke="#fde047" strokeWidth={1.8} strokeLinecap="round" />
              </g>
            )}
          </g>
        )}
      </g>
    );
  });
}
