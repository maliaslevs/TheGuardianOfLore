import React, { useState, useMemo } from 'react';
import { Crown, TreePine, Network, Sparkles, Plus, Check, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { generateDerivedWords } from '@/lib/wordGenerator';
import { base44 } from '@/api/base44Client';

// ── Tree layout for graph view ──────────────────────────────────────
function layoutTree(root, allLexemes) {
  const positions = new Map();
  const levelHeight = 90;
  const minNodeSpacing = 130;
  let leafIndex = 0;

  function assign(node, depth) {
    const children = allLexemes.filter(l => l.parent_lexeme_id === node.id);
    let x;
    if (children.length === 0) {
      x = leafIndex * minNodeSpacing;
      leafIndex++;
    } else {
      const childXs = children.map(c => assign(c, depth + 1));
      x = childXs.reduce((a, b) => a + b, 0) / childXs.length;
    }
    positions.set(node.id, { x, y: depth * levelHeight, lexeme: node, depth });
    return x;
  }
  assign(root, 0);

  const nodes = [...positions.values()];
  const edges = [];
  for (const n of nodes) {
    const children = allLexemes.filter(l => l.parent_lexeme_id === n.lexeme.id);
    for (const c of children) {
      const cp = positions.get(c.id);
      if (cp) edges.push({ x0: n.x, y0: n.y, x1: cp.x, y1: cp.y });
    }
  }

  const minX = Math.min(...nodes.map(n => n.x), 0);
  nodes.forEach(n => { n.x = n.x - minX + 60; });
  edges.forEach(e => { e.x0 = e.x0 - minX + 60; e.x1 = e.x1 - minX + 60; });

  const maxX = Math.max(...nodes.map(n => n.x), 0);
  const maxY = Math.max(...nodes.map(n => n.y), 0);
  return { nodes, edges, width: maxX + 120, height: maxY + 80 };
}

// ── Tree view item (recursive) ──────────────────────────────────────
function TreeItem({ lexeme, allLexemes, selectedId, onSelect, depth }) {
  const children = allLexemes.filter(l => l.parent_lexeme_id === lexeme.id);
  return (
    <div className={depth > 0 ? 'border-l pl-3 ml-3' : ''} style={{ borderColor: 'hsl(var(--border))' }}>
      <div
        className="flex items-center gap-2 py-1.5 px-2 cursor-pointer rounded-md transition-colors hover:bg-[hsl(var(--muted))]"
        style={{ background: selectedId === lexeme.id ? 'hsl(var(--primary) / 0.15)' : undefined }}
        onClick={() => onSelect(lexeme)}
      >
        {lexeme.is_root && <Crown className="h-3.5 w-3.5 shrink-0" style={{ color: 'hsl(var(--primary))' }} />}
        <span
          className="font-medium text-sm"
          style={{ color: selectedId === lexeme.id ? 'hsl(var(--primary))' : 'hsl(var(--foreground))' }}
        >
          {lexeme.word}
        </span>
        {lexeme.translation && (
          <span className="text-xs truncate" style={{ color: 'hsl(var(--muted-foreground))' }}>
            — {lexeme.translation}
          </span>
        )}
        <span className="ml-auto text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {children.length > 0 && `${children.length} child${children.length > 1 ? 'ren' : ''}`}
        </span>
      </div>
      {children.map(child => (
        <TreeItem key={child.id} lexeme={child} allLexemes={allLexemes} selectedId={selectedId} onSelect={onSelect} depth={depth + 1} />
      ))}
    </div>
  );
}

// ── Graph view ──────────────────────────────────────────────────────
function GraphView({ rootLexeme, allLexemes, selectedId, onSelect }) {
  const { nodes, edges, width, height } = useMemo(() => layoutTree(rootLexeme, allLexemes), [rootLexeme, allLexemes]);

  if (nodes.length === 0) return null;

  return (
    <div className="overflow-auto max-h-[400px]">
      <svg width={Math.max(width, 300)} height={height} style={{ minWidth: '100%' }}>
        {edges.map((e, i) => (
          <path key={i}
            d={`M ${e.x0} ${e.y0 + 25} C ${e.x0} ${(e.y0 + e.y1) / 2}, ${e.x1} ${(e.y0 + e.y1) / 2}, ${e.x1} ${e.y1 - 25}`}
            fill="none" stroke="hsl(var(--border))" strokeWidth="2"
          />
        ))}
        {nodes.map(n => (
          <g key={n.id} onClick={() => onSelect(n.lexeme)} className="cursor-pointer">
            <circle
              cx={n.x} cy={n.y}
              r={n.lexeme.is_root ? 28 : 22}
              fill={selectedId === n.id ? 'hsl(var(--primary))' : n.lexeme.is_root ? 'hsl(var(--primary) / 0.25)' : 'hsl(var(--muted))'}
              stroke={n.lexeme.is_root ? 'hsl(var(--primary))' : 'hsl(var(--border))'}
              strokeWidth="2"
            />
            {n.lexeme.is_root && <text x={n.x} y={n.y - n.lexeme.is_root ? 38 : 32} textAnchor="middle" fontSize="12" fill="hsl(var(--primary))">♛</text>}
            <text
              x={n.x} y={n.y + 4}
              textAnchor="middle"
              fontSize="10"
              fontWeight={n.lexeme.is_root ? 700 : 400}
              fill={selectedId === n.id ? 'hsl(var(--primary-foreground))' : 'hsl(var(--foreground))'}
            >
              {n.lexeme.word.length > 8 ? n.lexeme.word.slice(0, 7) + '…' : n.lexeme.word}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

// ── Generate derivatives modal ──────────────────────────────────────
function GenerateDerivativesModal({ rootLexeme, affixes, languageId, onClose, onCreated }) {
  const [suggestions, setSuggestions] = useState(() => generateDerivedWords(rootLexeme.word, affixes, 8));
  const [imported, setImported] = useState(new Set());
  const [saving, setSaving] = useState(false);

  const handleImport = async (suggestion) => {
    setSaving(true);
    try {
      const created = await base44.entities.Lexeme.create({
        language_id: languageId,
        word: suggestion.word,
        translation: '',
        part_of_speech: '',
        pronunciation: '',
        definition: '',
        etymology: `Generated derivative of "${rootLexeme.word}"` + (rootLexeme.translation ? ` (${rootLexeme.translation})` : ''),
        origin: 'Word Family Generator',
        notes: '',
        is_root: false,
        parent_lexeme_id: rootLexeme.id,
        root_lexeme_id: rootLexeme.root_lexeme_id || rootLexeme.id,
        derivation_path: JSON.stringify(suggestion.affixes || []),
        derivation_depth: (rootLexeme.derivation_depth || 0) + 1,
        linked_lore_entry_ids: '[]',
      });
      if (onCreated) onCreated(created);
      setImported(prev => new Set([...prev, suggestion.word]));
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  const handleImportAll = async () => {
    for (const s of suggestions) {
      if (!imported.has(s.word)) await handleImport(s);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-xl border shadow-2xl p-5" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'hsl(var(--card-foreground))' }}>
            <Sparkles className="h-4 w-4" /> Generated Derivatives
          </h3>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>
        <p className="text-xs mb-4" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Based on root: <span className="font-mono font-medium" style={{ color: 'hsl(var(--foreground))' }}>{rootLexeme.word}</span>
        </p>
        <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
          {suggestions.map(s => (
            <div key={s.word} className="flex items-center gap-2 rounded-lg border px-3 py-2" style={{ borderColor: 'hsl(var(--border))' }}>
              <span className="font-mono flex-1 text-sm" style={{ color: 'hsl(var(--foreground))' }}>{s.word}</span>
              {imported.has(s.word) ? (
                <Check className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} />
              ) : (
                <Button variant="ghost" size="sm" disabled={saving} onClick={() => handleImport(s)} className="h-7 gap-1">
                  <Plus className="h-3 w-3" /> Import
                </Button>
              )}
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-between">
          <Button variant="outline" size="sm" onClick={() => setSuggestions(generateDerivedWords(rootLexeme.word, affixes, 8))}>
            Regenerate
          </Button>
          <Button size="sm" onClick={handleImportAll} disabled={saving || suggestions.every(s => imported.has(s.word))}>
            Import All
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────────
export default function WordFamilyTree({ rootLexeme, allLexemes, selectedId, onSelect, onNavigateToRoot, affixes, languageId, onLexemeCreated }) {
  const [view, setView] = useState('tree');
  const [showGenerate, setShowGenerate] = useState(false);

  if (!rootLexeme) return null;

  const familyMembers = [rootLexeme, ...allLexemes.filter(l => l.root_lexeme_id === rootLexeme.id || l.parent_lexeme_id === rootLexeme.id)];
  const hasChildren = allLexemes.some(l => l.parent_lexeme_id === rootLexeme.id);

  return (
    <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'hsl(var(--foreground))' }}>
            <Crown className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} /> Word Family
          </h4>
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {familyMembers.length} word{familyMembers.length !== 1 ? 's' : ''}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {onNavigateToRoot && selectedId !== rootLexeme.id && (
            <Button variant="ghost" size="sm" onClick={onNavigateToRoot} className="gap-1 h-7 text-xs">
              <ArrowUp className="h-3 w-3" /> Go to Root
            </Button>
          )}
          {rootLexeme.is_root && (
            <Button variant="outline" size="sm" onClick={() => setShowGenerate(true)} className="gap-1 h-7 text-xs">
              <Sparkles className="h-3 w-3" /> Generate
            </Button>
          )}
        </div>
      </div>

      <div className="mb-3 inline-flex rounded-md border p-0.5" style={{ borderColor: 'hsl(var(--border))' }}>
        <button
          onClick={() => setView('tree')}
          className="flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors"
          style={view === 'tree' ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' } : { color: 'hsl(var(--muted-foreground))' }}
        >
          <TreePine className="h-3 w-3" /> Tree
        </button>
        <button
          onClick={() => setView('graph')}
          className="flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors"
          style={view === 'graph' ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' } : { color: 'hsl(var(--muted-foreground))' }}
        >
          <Network className="h-3 w-3" /> Graph
        </button>
      </div>

      {view === 'tree' ? (
        <div className="overflow-x-auto">
          <TreeItem lexeme={rootLexeme} allLexemes={allLexemes} selectedId={selectedId} onSelect={onSelect} depth={0} />
        </div>
      ) : (
        <GraphView rootLexeme={rootLexeme} allLexemes={allLexemes} selectedId={selectedId} onSelect={onSelect} />
      )}

      {showGenerate && (
        <GenerateDerivativesModal
          rootLexeme={rootLexeme}
          affixes={affixes || []}
          languageId={languageId}
          onClose={() => setShowGenerate(false)}
          onCreated={onLexemeCreated}
        />
      )}
    </div>
  );
}