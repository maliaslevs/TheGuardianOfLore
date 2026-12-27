import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatUniversalStardate } from '@/lib/universalStardate';

const NODE_DX = 260;
const NODE_DY = 104;
const PAD_X = 110;
const PAD_Y = 80;
const MAX_NAME = 24;

export default function MultiverseMap({ universes, onBranch, theme }) {
  const navigate = useNavigate();

  const { nodes, edges, width, height } = useMemo(() => {
    const byId = new Map(universes.map(u => [u.id, u]));
    const childrenOf = (id) => universes.filter(u => u.parent_universe_id === id);
    const isRoot = (u) => !u.parent_universe_id || !byId.has(u.parent_universe_id);
    const roots = universes.filter(isRoot);

    let cursor = 0;
    const place = (u, depth) => {
      const kids = childrenOf(u.id);
      if (kids.length === 0) {
        u._x = depth; u._y = cursor; cursor += 1;
      } else {
        kids.forEach(k => place(k, depth + 1));
        u._x = depth;
        u._y = (kids[0]._y + kids[kids.length - 1]._y) / 2;
      }
    };
    roots.forEach(r => place(r, 0));

    const nodes = universes.map(u => ({
      id: u.id,
      name: (u.name || 'Untitled').length > MAX_NAME ? (u.name.slice(0, MAX_NAME - 1) + '…') : (u.name || 'Untitled'),
      isRoot: isRoot(u),
      parentName: byId.get(u.parent_universe_id)?.name,
      px: u._x * NODE_DX + PAD_X,
      py: u._y * NODE_DY + PAD_Y,
    }));

    const edges = [];
    universes.forEach(u => {
      if (u.parent_universe_id && byId.has(u.parent_universe_id)) {
        const p = byId.get(u.parent_universe_id);
        edges.push({
          key: u.id,
          x1: p._x * NODE_DX + PAD_X, y1: p._y * NODE_DY + PAD_Y,
          x2: u._x * NODE_DX + PAD_X, y2: u._y * NODE_DY + PAD_Y,
          label: formatUniversalStardate(u.branch_stardate ?? 0, u),
        });
      }
    });

    const maxX = nodes.reduce((m, n) => Math.max(m, n.px), 0);
    const maxY = nodes.reduce((m, n) => Math.max(m, n.py), 0);
    return { nodes, edges, width: maxX + PAD_X, height: maxY + PAD_Y };
  }, [universes]);

  if (nodes.length === 0) return null;

  const accent = theme?.accent || 'hsl(var(--primary))';

  return (
    <div className="overflow-x-auto rounded-2xl border p-2" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <svg width={width} height={height} style={{ minWidth: '100%', display: 'block' }}>
        {/* edges */}
        {edges.map(e => {
          const d = `M ${e.x1},${e.y1} C ${e.x1 + 90},${e.y1} ${e.x2 - 90},${e.y2} ${e.x2},${e.y2}`;
          const mx = (e.x1 + e.x2) / 2;
          const my = (e.y1 + e.y2) / 2;
          return (
            <g key={e.key}>
              <path d={d} fill="none" stroke="hsl(var(--border))" strokeWidth={2} />
              <circle cx={mx} cy={my} r={3} fill="hsl(var(--primary))" />
              <text x={mx} y={my - 8} textAnchor="middle" fontSize="10" fill="hsl(var(--muted-foreground))">
                {`branch · ${e.label}`}
              </text>
            </g>
          );
        })}

        {/* nodes */}
        {nodes.map(n => (
          <g key={n.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/universe/${n.id}`)}>
            <circle cx={n.px} cy={n.py} r={n.isRoot ? 20 : 14} fill="none" stroke={n.isRoot ? accent : 'hsl(var(--primary) / 0.35)'} strokeWidth={n.isRoot ? 2 : 1.5} />
            <circle cx={n.px} cy={n.py} r={n.isRoot ? 11 : 8} fill={n.isRoot ? accent : 'hsl(var(--primary))'} stroke="hsl(var(--card))" strokeWidth={3} />
            <text x={n.px + 28} y={n.py - 4} fontSize="13" fontWeight="700" fill="hsl(var(--foreground))">{n.name}</text>
            <text x={n.px + 28} y={n.py + 10} fontSize="10" fill="hsl(var(--muted-foreground))">
              {n.isRoot ? 'root timeline' : `from ${n.parentName || '—'}`}
            </text>
            <g transform={`translate(${n.px + 28}, ${n.py + 18})`} style={{ cursor: 'pointer' }}
              onClick={(ev) => { ev.stopPropagation(); const u = universes.find(x => x.id === n.id); if (u && onBranch) onBranch(u); }}>
              <rect x={0} y={0} width={74} height={20} rx={10} fill="hsl(var(--muted))" stroke="hsl(var(--border))" />
              <text x={37} y={14} textAnchor="middle" fontSize="10" fontWeight="600" fill="hsl(var(--foreground))">⎇ Branch</text>
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}