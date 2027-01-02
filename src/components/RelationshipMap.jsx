import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ZoomIn, ZoomOut, Maximize2, Loader2 } from 'lucide-react';
import { getTypeInfo } from '@/lib/relationshipTypes';

const CATEGORY_COLORS = {
  character: '#3B82F6',
  location: '#10B981',
  faction: '#EF4444',
  artifact: '#F59E0B',
  event: '#8B5CF6',
  history: '#6366F1',
  religion: '#EC4899',
  deity: '#EAB308',
  species: '#84CC16',
  magic_system: '#06B6D4',
  recipe: '#EA580C',
  spell: '#9333EA',
  illness: '#65A30D',
  curse: '#BE185D',
  custom: '#7C3AED',
};

const CATEGORY_LABELS = {
  character: 'Character',
  location: 'Location',
  faction: 'Faction',
  artifact: 'Artifact',
  event: 'Event',
  history: 'History',
  religion: 'Religion',
  deity: 'Deity',
  species: 'Species',
  magic_system: 'Magic',
  recipe: 'Food recipe',
  spell: 'Spell / ritual',
  illness: 'Illness',
  curse: 'Curse',
  custom: 'Custom',
};

// Without a `worldId` (a whole universe's cards) no card counts as from elsewhere.
export default function RelationshipMap({ worldId, universeId, entries, onEntryClick }) {
  const svgRef = useRef(null);
  const containerRef = useRef(null);
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(null);
  const [panning, setPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [loading, setLoading] = useState(true);
  const [allEntries, setAllEntries] = useState([]);
  const animRef = useRef(null);
  const nodesRef = useRef([]);
  const [dimensions, setDimensions] = useState({ w: 800, h: 600 });

  // Load all entries in the universe for cross-world relationships
  useEffect(() => {
    if (!universeId) return;
    base44.entities.LoreEntry.filter({ universe_id: universeId })
      .then((res) => setAllEntries(res))
      .catch(() => setAllEntries(entries))
      .finally(() => setLoading(false));
  }, [universeId, entries]);

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver(() => {
      const r = containerRef.current.getBoundingClientRect();
      setDimensions({ w: r.width, h: r.height });
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // Build graph from entries + relationships
  const { graphNodes, graphEdges } = useMemo(() => {
    const entryMap = new Map();
    allEntries.forEach((e) => entryMap.set(e.id, e));

    // Only include entries that have relationships or are referenced by relationships
    const connectedIds = new Set();
    const edgeList = [];

    entries.forEach((entry) => {
      if (!entry.relationships) return;
      try {
        const parsed = JSON.parse(entry.relationships);
        if (!Array.isArray(parsed)) return;
        parsed.forEach((rel) => {
          const target = entryMap.get(rel.entry_id);
          if (!target) return;
          connectedIds.add(entry.id);
          connectedIds.add(rel.entry_id);
          edgeList.push({
            source: entry.id,
            target: rel.entry_id,
            type: rel.type,
            note: rel.note || '',
            category: entry.category,
          });
        });
      } catch {}
    });

    const nodeList = [...connectedIds].map((id) => entryMap.get(id)).filter(Boolean);

    // Initial positions in a circle
    const cx = dimensions.w / 2;
    const cy = dimensions.h / 2;
    const radius = Math.min(dimensions.w, dimensions.h) * 0.35;
    nodeList.forEach((n, i) => {
      const angle = (i / nodeList.length) * Math.PI * 2;
      n._x = cx + Math.cos(angle) * radius + (Math.random() - 0.5) * 30;
      n._y = cy + Math.sin(angle) * radius + (Math.random() - 0.5) * 30;
      n._vx = 0;
      n._vy = 0;
    });

    return { graphNodes: nodeList, graphEdges: edgeList };
  }, [allEntries, entries, dimensions]);

  // Force simulation
  useEffect(() => {
    nodesRef.current = graphNodes.map((n) => ({ ...n, _x: n._x, _y: n._y, _vx: 0, _vy: 0 }));

    if (graphNodes.length === 0) return;

    const tick = () => {
      const ns = nodesRef.current;
      const cx = dimensions.w / 2;
      const cy = dimensions.h / 2;

      // Repulsion between all nodes
      for (let i = 0; i < ns.length; i++) {
        for (let j = i + 1; j < ns.length; j++) {
          const dx = ns[j]._x - ns[i]._x;
          const dy = ns[j]._y - ns[i]._y;
          const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
          const force = 8000 / (dist * dist);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          ns[i]._vx -= fx;
          ns[i]._vy -= fy;
          ns[j]._vx += fx;
          ns[j]._vy += fy;
        }
      }

      // Attraction along edges
      graphEdges.forEach((edge) => {
        const s = ns.find((n) => n.id === edge.source);
        const t = ns.find((n) => n.id === edge.target);
        if (!s || !t) return;
        const dx = t._x - s._x;
        const dy = t._y - s._y;
        const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const targetDist = 140;
        const force = (dist - targetDist) * 0.04;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        s._vx += fx;
        s._vy += fy;
        t._vx -= fx;
        t._vy -= fy;
      });

      // Gravity toward center
      ns.forEach((n) => {
        n._vx += (cx - n._x) * 0.002;
        n._vy += (cy - n._y) * 0.002;
      });

      // Apply velocity with damping
      ns.forEach((n) => {
        n._vx *= 0.82;
        n._vy *= 0.82;
        n._x += n._vx;
        n._y += n._vy;
        // Keep within bounds
        n._x = Math.max(60, Math.min(dimensions.w - 60, n._x));
        n._y = Math.max(30, Math.min(dimensions.h - 30, n._y));
      });

      setNodes(ns.map((n) => ({ id: n.id, x: n._x, y: n._y, title: n.title, category: n.category, world_id: n.world_id, cover_image: n.cover_image })));

      animRef.current = requestAnimationFrame(tick);
    };

    // Run simulation for a limited time
    tick();
    const stopSim = setTimeout(() => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    }, 3000);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      clearTimeout(stopSim);
    };
  }, [graphNodes, graphEdges, dimensions]);

  const nodeMap = useMemo(() => {
    const m = new Map();
    nodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [nodes]);

  const handleNodeClick = (node) => {
    if (!worldId || node.world_id === worldId) {
      const entry = entries.find((e) => e.id === node.id) || allEntries.find((e) => e.id === node.id);
      if (entry && onEntryClick) onEntryClick(entry);
    } else {
      setSelectedNode(node);
    }
  };

  const handleMouseDown = (e, nodeId) => {
    e.stopPropagation();
    setDragging(nodeId);
  };

  const handleMouseMove = (e) => {
    if (panning) {
      setPan((p) => ({ x: p.x + e.movementX, y: p.y + e.movementY }));
    } else if (dragging && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left - pan.x) / zoom;
      const y = (e.clientY - rect.top - pan.y) / zoom;
      const ns = nodesRef.current;
      const node = ns.find((n) => n.id === dragging);
      if (node) {
        node._x = x;
        node._y = y;
        node._vx = 0;
        node._vy = 0;
      }
    }
  };

  const handleMouseUp = () => {
    setDragging(null);
    setPanning(false);
  };

  const handleSvgMouseDown = (e) => {
    if (e.target === svgRef.current || e.target.tagName === 'rect') {
      setPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY });
      setSelectedNode(null);
    }
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin opacity-30" />
      </div>
    );
  }

  if (graphNodes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24" style={{ borderColor: 'hsl(var(--border))' }}>
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          No relationships yet. Link entries together in the editor to see them visualized here.
        </p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative h-[calc(100vh-180px)] w-full overflow-hidden rounded-2xl border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      {/* Legend */}
      <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-2 rounded-lg border p-2" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }}>
        {Object.entries(CATEGORY_COLORS).filter(([k]) => nodes.some((n) => n.category === k)).map(([cat, color]) => (
          <div key={cat} className="flex items-center gap-1.5">
            <div className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
            <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{CATEGORY_LABELS[cat]}</span>
          </div>
        ))}
      </div>

      {/* Zoom controls */}
      <div className="absolute right-3 top-3 z-10 flex flex-col gap-1">
        <button onClick={() => setZoom((z) => Math.min(3, z + 0.2))} className="flex h-8 w-8 items-center justify-center rounded-lg border" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
          <ZoomIn className="h-4 w-4" />
        </button>
        <button onClick={() => setZoom((z) => Math.max(0.3, z - 0.2))} className="flex h-8 w-8 items-center justify-center rounded-lg border" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
          <ZoomOut className="h-4 w-4" />
        </button>
        <button onClick={resetView} className="flex h-8 w-8 items-center justify-center rounded-lg border" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>

      {/* Selected node info */}
      {selectedNode && (
        <div className="absolute bottom-3 left-3 z-10 max-w-xs rounded-lg border p-3 shadow-lg" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }}>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded-full" style={{ background: CATEGORY_COLORS[selectedNode.category] || '#7C3AED' }} />
            <h4 className="text-sm font-bold" style={{ color: 'hsl(var(--popover-foreground))' }}>{selectedNode.title}</h4>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{CATEGORY_LABELS[selectedNode.category]}</p>
          {selectedNode.world_id !== worldId && (
            <Link to={`/world/${selectedNode.world_id}/lore/${selectedNode.id}`} className="mt-2 block text-xs underline" style={{ color: 'hsl(var(--primary))' }}>
              View on origin world →
            </Link>
          )}
        </div>
      )}

      <svg
        ref={svgRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        onMouseDown={handleSvgMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <g transform={`translate(${pan.x},${pan.y}) scale(${zoom})`}>
          {/* Background rect for panning */}
          <rect x={-2000} y={-2000} width={dimensions.w + 4000} height={dimensions.h + 4000} fill="transparent" />

          {/* Edges */}
          {graphEdges.map((edge, i) => {
            const s = nodeMap.get(edge.source);
            const t = nodeMap.get(edge.target);
            if (!s || !t) return null;
            const isHighlighted = hoveredNode === edge.source || hoveredNode === edge.target || selectedNode?.id === edge.source || selectedNode?.id === edge.target;
            return (
              <g key={i}>
                <line
                  x1={s.x} y1={s.y} x2={t.x} y2={t.y}
                  stroke={isHighlighted ? 'hsl(var(--primary))' : 'hsl(var(--border))'}
                  strokeWidth={isHighlighted ? 2 : 1}
                  opacity={isHighlighted ? 0.8 : 0.3}
                  strokeDasharray={edge.source === edge.target ? '4 4' : undefined}
                />
                {isHighlighted && (
                  <text
                    x={(s.x + t.x) / 2}
                    y={(s.y + t.y) / 2 - 4}
                    textAnchor="middle"
                    className="text-[10px]"
                    fill="hsl(var(--muted-foreground))"
                    style={{ fontSize: '10px', pointerEvents: 'none' }}
                  >
                    {getTypeInfo(edge.type, edge.category)?.label || edge.type}
                  </text>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const color = CATEGORY_COLORS[node.category] || '#7C3AED';
            const isHovered = hoveredNode === node.id;
            const isSelected = selectedNode?.id === node.id;
            const isCrossWorld = !!worldId && node.world_id !== worldId;
            const radius = isHovered || isSelected ? 14 : 10;
            return (
              <g
                key={node.id}
                transform={`translate(${node.x},${node.y})`}
                onMouseEnter={() => setHoveredNode(node.id)}
                onMouseLeave={() => setHoveredNode(null)}
                onMouseDown={(e) => handleMouseDown(e, node.id)}
                onClick={() => handleNodeClick(node)}
                style={{ cursor: 'pointer' }}
              >
                {isCrossWorld && (
                  <circle r={radius + 5} fill="none" stroke={color} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.5" />
                )}
                <circle
                  r={radius}
                  fill={color}
                  stroke={isHovered || isSelected ? 'hsl(var(--foreground))' : 'hsl(var(--card))'}
                  strokeWidth={isHovered || isSelected ? 3 : 2}
                  opacity={isHovered || isSelected ? 1 : 0.85}
                />
                <text
                  y={radius + 14}
                  textAnchor="middle"
                  fill="hsl(var(--card-foreground))"
                  style={{ fontSize: '11px', fontWeight: 500, pointerEvents: 'none', userSelect: 'none' }}
                >
                  {node.title.length > 20 ? node.title.slice(0, 18) + '…' : node.title}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      <div className="absolute bottom-2 right-3 text-xs opacity-40" style={{ color: 'hsl(var(--muted-foreground))' }}>
        {nodes.length} entries · {graphEdges.length} connections · Drag nodes · Scroll to explore
      </div>
    </div>
  );
}