import React, { useState, useMemo } from 'react';
import { Dna, ChevronDown, ChevronRight, Leaf, X } from 'lucide-react';

const RANKS = ['Kingdom', 'Phylum', 'Class', 'Order', 'Family', 'Genus'];

const RANK_COLORS = {
  Kingdom: '#7C3AED',
  Phylum: '#06B6D4',
  Class: '#10B981',
  Order: '#F59E0B',
  Family: '#EF4444',
  Genus: '#EC4899',
  Species: '#8B5CF6',
};

const COL_W = 200;
const ROW_H = 48;
const NODE_W = 165;
const NODE_H = 36;
const PAD_X = 20;
const PAD_Y = 20;

function nodeKey(node) {
  return `${node.rank || 'root'}:${node.name}`;
}

function buildTree(entries) {
  const root = { name: 'Life', rank: null, children: [], isEntry: false, depth: 0 };
  entries.forEach(entry => {
    let fields = {};
    try { fields = JSON.parse(entry.structured_fields || '{}'); } catch { fields = {}; }
    let node = root;
    let deepest = false;
    RANKS.forEach(rank => {
      const name = (fields[rank] || '').trim();
      if (!name) return;
      deepest = true;
      let child = node.children.find(c => c.name === name && c.rank === rank);
      if (!child) {
        child = { name, rank, children: [], isEntry: false };
        node.children.push(child);
      }
      node = child;
    });
    if (deepest) {
      node.children.push({ name: entry.title, rank: 'Species', children: [], isEntry: true, entry });
    }
  });
  return root;
}

function countDescendants(node) {
  let count = node.isEntry ? 1 : 0;
  node.children.forEach(c => { count += countDescendants(c); });
  return count;
}

function computeLayout(node, depth, state, collapsed) {
  node.depth = depth;
  node.x = depth * COL_W + PAD_X;

  const isCollapsed = collapsed.has(nodeKey(node));
  if (node.children.length === 0 || isCollapsed) {
    node.y = state.y * ROW_H + PAD_Y;
    state.y++;
    return;
  }

  node.children.forEach(c => computeLayout(c, depth + 1, state, collapsed));
  const ys = node.children.map(c => c.y);
  node.y = (Math.min(...ys) + Math.max(...ys)) / 2;
}

function flattenTree(node, result, collapsed) {
  result.nodes.push(node);
  if (!collapsed.has(nodeKey(node))) {
    node.children.forEach(c => flattenTree(c, result, collapsed));
  }
}

function curvedPath(x1, y1, x2, y2) {
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
}

export default function EvolutionGraph({ entries, onEntryClick }) {
  const [collapsed, setCollapsed] = useState(new Set());
  const [selected, setSelected] = useState(null);

  const { root, nodes, links, totalHeight, totalWidth } = useMemo(() => {
    const species = entries.filter(e => e.category === 'species');
    const tree = buildTree(species);
    const state = { y: 0 };
    computeLayout(tree, 0, state, collapsed);
    const flat = { nodes: [], links: [] };
    flattenTree(tree, flat, collapsed);
    flat.nodes.forEach(node => {
      if (!collapsed.has(nodeKey(node))) {
        node.children.forEach(child => {
          flat.links.push({ from: node, to: child });
        });
      }
    });
    const maxX = Math.max(...flat.nodes.map(n => n.x), 0) + NODE_W + PAD_X;
    const maxY = state.y * ROW_H + PAD_Y * 2;
    return { root: tree, nodes: flat.nodes, links: flat.links, totalHeight: maxY, totalWidth: maxX };
  }, [entries, collapsed]);

  const toggleCollapse = (node) => {
    const key = nodeKey(node);
    setCollapsed(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => setCollapsed(new Set());
  const collapseAll = () => {
    const all = new Set();
    root.children.forEach(c => all.add(nodeKey(c)));
    setCollapsed(all);
  };

  const speciesCount = entries.filter(e => e.category === 'species').length;

  if (speciesCount === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24" style={{ borderColor: 'hsl(var(--border))' }}>
        <Dna className="mb-4 h-12 w-12 opacity-20" />
        <p className="max-w-md text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          No species entries with taxonomic classifications yet. Create species lore entries with classifications (Kingdom through Genus) to visualize their evolutionary tree.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center gap-2">
          <Dna className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} />
          <h3 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>Evolutionary Tree</h3>
          <span className="text-sm opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>· {speciesCount} species · {nodes.length} nodes</span>
        </div>
        <div className="flex gap-1">
          <button onClick={expandAll} className="rounded-md px-3 py-1.5 text-xs font-medium hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--muted-foreground))' }}>Expand All</button>
          <button onClick={collapseAll} className="rounded-md px-3 py-1.5 text-xs font-medium hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--muted-foreground))' }}>Collapse All</button>
        </div>
      </div>

      <div className="relative overflow-auto" style={{ maxHeight: '70vh' }}>
        <div className="relative" style={{ width: totalWidth, height: totalHeight, minWidth: '100%' }}>
          <svg className="absolute inset-0" width={totalWidth} height={totalHeight} style={{ pointerEvents: 'none' }}>
            {links.map((link, i) => {
              const x1 = link.from.x + NODE_W;
              const y1 = link.from.y + NODE_H / 2;
              const x2 = link.to.x;
              const y2 = link.to.y + NODE_H / 2;
              const color = RANK_COLORS[link.to.rank] || 'hsl(var(--primary))';
              return (
                <path
                  key={i}
                  d={curvedPath(x1, y1, x2, y2)}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.5}
                  strokeOpacity={0.35}
                />
              );
            })}
          </svg>

          {nodes.map((node, i) => {
            const isRoot = node.rank === null;
            const color = RANK_COLORS[node.rank] || 'hsl(var(--primary))';
            const isCollapsed = collapsed.has(nodeKey(node));
            const hasChildren = node.children.length > 0;
            const descCount = hasChildren ? countDescendants(node) : 0;

            if (isRoot) {
              return (
                <div
                  key={`root-${i}`}
                  className="absolute flex items-center justify-center font-bold"
                  style={{
                    left: node.x, top: node.y,
                    width: NODE_W, height: NODE_H,
                  }}
                >
                  <span className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{node.name}</span>
                </div>
              );
            }

            return (
              <div
                key={`${nodeKey(node)}-${i}`}
                className="absolute flex items-center"
                style={{ left: node.x, top: node.y, width: NODE_W, height: NODE_H }}
              >
                <div
                  onClick={() => {
                    if (node.isEntry && onEntryClick) {
                      onEntryClick(node.entry);
                    } else if (hasChildren) {
                      toggleCollapse(node);
                    }
                    setSelected(node);
                  }}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition-all hover:scale-[1.03]"
                  style={{
                    width: '100%',
                    height: '100%',
                    borderColor: selected === node ? color : `${color}55`,
                    background: node.isEntry ? `${color}11` : `${color}18`,
                    boxShadow: selected === node ? `0 0 0 2px ${color}44` : 'none',
                  }}
                >
                  {hasChildren && !node.isEntry ? (
                    isCollapsed ? (
                      <ChevronRight className="h-3 w-3 shrink-0" style={{ color }} />
                    ) : (
                      <ChevronDown className="h-3 w-3 shrink-0" style={{ color }} />
                    )
                  ) : (
                    <Leaf className="h-3 w-3 shrink-0" style={{ color }} />
                  )}
                  <span
                    className="truncate text-xs font-semibold"
                    style={{ color: node.isEntry ? 'hsl(var(--card-foreground))' : color }}
                  >
                    {node.name}
                  </span>
                  {hasChildren && !node.isEntry && descCount > 0 && (
                    <span
                      className="ml-auto shrink-0 rounded-full px-1.5 text-[10px] font-bold"
                      style={{ background: `${color}33`, color }}
                    >
                      {descCount}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detail Panel */}
      {selected && !selected.isEntry && selected.rank && (
        <div className="border-t px-5 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span
                  className="rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wide"
                  style={{ background: `${RANK_COLORS[selected.rank]}22`, color: RANK_COLORS[selected.rank] }}
                >
                  {selected.rank}
                </span>
                <h4 className="font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{selected.name}</h4>
              </div>
              <p className="mt-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {selected.children.length} direct children · {countDescendants(selected)} total descendants
              </p>
            </div>
            <button onClick={() => setSelected(null)} className="rounded-md p-1 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--muted-foreground))' }}>
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 border-t px-5 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
        {RANKS.map(rank => (
          <div key={rank} className="flex items-center gap-1.5">
            <div className="h-3 w-3 rounded-full" style={{ background: RANK_COLORS[rank] }} />
            <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{rank}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5">
          <Leaf className="h-3 w-3" style={{ color: RANK_COLORS.Species }} />
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Species</span>
        </div>
        <span className="ml-auto text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Click nodes to expand/collapse · Click species to view
        </span>
      </div>
    </div>
  );
}