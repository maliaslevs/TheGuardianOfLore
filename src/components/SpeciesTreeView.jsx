import React, { useState, useMemo } from 'react';
import { ChevronRight, ChevronDown, Leaf, Dna } from 'lucide-react';

const RANKS = ['Kingdom', 'Phylum', 'Class', 'Order', 'Family', 'Genus'];

const RANK_COLORS = {
  Kingdom: '#7C3AED',
  Phylum: '#06B6D4',
  Class: '#10B981',
  Order: '#F59E0B',
  Family: '#EF4444',
  Genus: '#EC4899',
};

function buildTree(entries) {
  const root = { name: 'root', children: [], entries: [] };
  entries.forEach(entry => {
    let fields = {};
    try { fields = JSON.parse(entry.structured_fields || '{}'); } catch { fields = {}; }
    let node = root;
    RANKS.forEach(rank => {
      const name = (fields[rank] || '').trim() || 'Unspecified';
      let child = node.children.find(c => c.name === name && c.rank === rank);
      if (!child) {
        child = { name, rank, children: [], entries: [] };
        node.children.push(child);
      }
      node = child;
    });
    node.entries.push(entry);
  });
  return root;
}

function countEntries(node) {
  let count = node.entries.length;
  node.children.forEach(c => { count += countEntries(c); });
  return count;
}

function TreeNode({ node, depth, onEntryClick }) {
  const [open, setOpen] = useState(depth < 2);
  const count = countEntries(node);
  const color = RANK_COLORS[node.rank] || 'hsl(var(--primary))';
  const hasChildren = node.children.length > 0 || node.entries.length > 0;

  return (
    <div>
      <button
        onClick={() => hasChildren && setOpen(!open)}
        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-[hsl(var(--muted))]"
        style={{ paddingLeft: `${depth * 20 + 12}px` }}
      >
        {hasChildren ? (
          open ? <ChevronDown className="h-4 w-4 shrink-0 opacity-50" /> : <ChevronRight className="h-4 w-4 shrink-0 opacity-50" />
        ) : (
          <span className="w-4 shrink-0" />
        )}
        <span className="rounded px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide" style={{ background: `${color}22`, color }}>
          {node.rank}
        </span>
        <span className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>{node.name}</span>
        <span className="ml-auto text-xs opacity-40" style={{ color: 'hsl(var(--muted-foreground))' }}>{count}</span>
      </button>
      {open && hasChildren && (
        <div className="border-l ml-4" style={{ borderColor: 'hsl(var(--border))' }}>
          {node.children.map((child, i) => (
            <TreeNode key={`${child.rank}-${child.name}-${i}`} node={child} depth={depth + 1} onEntryClick={onEntryClick} />
          ))}
          {node.entries.map(entry => (
            <button
              key={entry.id}
              onClick={() => onEntryClick(entry)}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-sm hover:bg-[hsl(var(--muted))]"
              style={{ paddingLeft: `${(depth + 1) * 20 + 12}px` }}
            >
              <Leaf className="h-3 w-3 shrink-0 opacity-40" />
              <span style={{ color: 'hsl(var(--foreground))' }}>{entry.title}</span>
              {entry.species_subtype && (
                <span className="text-xs opacity-40 capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>· {entry.species_subtype}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SpeciesTreeView({ entries, onEntryClick }) {
  const species = useMemo(() => entries.filter(e => e.category === 'species'), [entries]);
  const tree = useMemo(() => buildTree(species), [species]);

  if (species.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24" style={{ borderColor: 'hsl(var(--border))' }}>
        <Dna className="mb-4 h-12 w-12 opacity-20" />
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          No species entries yet. Create species lore entries with taxonomic classifications to visualize their evolutionary tree.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="mb-4 flex items-center gap-2">
        <Dna className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} />
        <h3 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>Evolutionary Tree</h3>
        <span className="text-sm opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>· {species.length} species</span>
      </div>
      <div className="space-y-0.5">
        {tree.children.map((child, i) => (
          <TreeNode key={`${child.rank}-${child.name}-${i}`} node={child} depth={0} onEntryClick={onEntryClick} />
        ))}
      </div>
    </div>
  );
}