import React, { useState, useMemo } from 'react';
import { GitBranch, ChevronDown, ChevronRight, Trash2, Link2, Unlink, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const AFFIX_TYPE_LABELS = {
  prefix: 'Prefix',
  suffix: 'Suffix',
  infix: 'Infix',
  circumfix: 'Circumfix',
  interfix: 'Interfix',
};

export default function DerivationLinker({ lexemes, affixes, editingId, currentParentId, currentDerivationPath, onChange, onGoToRoot }) {
  const [expanded, setExpanded] = useState(false);
  const [selectedAffixes, setSelectedAffixes] = useState(() => {
    if (Array.isArray(currentDerivationPath)) return currentDerivationPath;
    try { return JSON.parse(currentDerivationPath || '[]'); } catch { return []; }
  });

  const candidateParents = useMemo(() => lexemes.filter(l => l.id !== editingId), [lexemes, editingId]);
  const parentLexeme = lexemes.find(l => l.id === currentParentId);

  const groupedAffixes = useMemo(() => {
    const groups = { prefix: [], suffix: [], infix: [], circumfix: [], interfix: [] };
    (affixes || []).forEach(a => { if (groups[a.type]) groups[a.type].push(a); });
    return groups;
  }, [affixes]);

  const applyParent = (parentId) => {
    if (!parentId) {
      onChange({ parent_lexeme_id: '', root_lexeme_id: '', derivation_path: [], derivation_depth: 0, is_root: false });
      setSelectedAffixes([]);
      return;
    }
    const parent = lexemes.find(l => l.id === parentId);
    if (!parent) return;
    const rootId = parent.is_root ? parent.id : (parent.root_lexeme_id || parent.id);
    const depth = (parent.derivation_depth || 0) + 1;
    onChange({
      parent_lexeme_id: parentId,
      root_lexeme_id: rootId,
      derivation_path: selectedAffixes,
      derivation_depth: depth,
      is_root: false,
    });
  };

  const addAffix = (e) => {
    const affixId = e.target.value;
    if (!affixId) return;
    const affix = (affixes || []).find(a => a.id === affixId);
    if (!affix) return;
    const next = [...selectedAffixes, affix];
    setSelectedAffixes(next);
    e.target.value = '';
    if (currentParentId) {
      const parent = lexemes.find(l => l.id === currentParentId);
      if (parent) {
        const rootId = parent.is_root ? parent.id : (parent.root_lexeme_id || parent.id);
        onChange({
          parent_lexeme_id: currentParentId,
          root_lexeme_id: rootId,
          derivation_path: next,
          derivation_depth: (parent.derivation_depth || 0) + 1,
          is_root: false,
        });
      }
    }
  };

  const removeAffix = (idx) => {
    const next = selectedAffixes.filter((_, i) => i !== idx);
    setSelectedAffixes(next);
    if (currentParentId) {
      const parent = lexemes.find(l => l.id === currentParentId);
      if (parent) {
        const rootId = parent.is_root ? parent.id : (parent.root_lexeme_id || parent.id);
        onChange({
          parent_lexeme_id: currentParentId,
          root_lexeme_id: rootId,
          derivation_path: next,
          derivation_depth: (parent.derivation_depth || 0) + 1,
          is_root: false,
        });
      }
    }
  };

  const unlink = () => {
    onChange({ parent_lexeme_id: '', root_lexeme_id: '', derivation_path: [], derivation_depth: 0, is_root: false });
    setSelectedAffixes([]);
  };

  // If already has a parent, show compact summary with edit/unlink
  if (currentParentId && !expanded) {
    return (
      <div className="mb-4 flex items-center justify-between rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4" style={{ color: 'hsl(var(--muted-foreground))' }} />
          <span className="text-sm" style={{ color: 'hsl(var(--foreground))' }}>
            Derived from <span className="font-mono font-medium">{parentLexeme?.word || '?'}</span>
          </span>
          {selectedAffixes.length > 0 && (
            <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>· {selectedAffixes.length} affix{selectedAffixes.length !== 1 ? 'es' : ''}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {onGoToRoot && (
            <Button variant="ghost" size="sm" onClick={onGoToRoot} className="h-7 gap-1 text-xs">
              <ArrowUp className="h-3 w-3" /> Go to Root
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setExpanded(true)} className="h-7 gap-1 text-xs">
            <Link2 className="h-3 w-3" /> Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={unlink} className="h-7 gap-1 text-xs" style={{ color: 'hsl(var(--destructive))' }}>
            <Unlink className="h-3 w-3" /> Unlink
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4 rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.3)' }}>
      <button onClick={() => setExpanded(!expanded)} className="mb-3 flex items-center gap-1 text-xs font-bold uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>
        {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        Designate as Derived Word
      </button>

      {expanded && (
        <div className="space-y-3">
          <div>
            <Label className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Parent / Root Word</Label>
            <select
              value={currentParentId || ''}
              onChange={e => applyParent(e.target.value)}
              className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
              style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
            >
              <option value="">— Select a parent word —</option>
              {candidateParents.map(l => (
                <option key={l.id} value={l.id}>
                  {l.word}{l.translation ? ` (${l.translation})` : ''}{l.is_root ? ' ★' : ''}
                </option>
              ))}
            </select>
          </div>

          {currentParentId && (
            <div>
              <Label className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Affixes Applied</Label>
              {(!affixes || affixes.length === 0) && (
                <p className="mt-1 text-xs rounded-md border border-dashed p-2" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
                  No affixes defined for this language.
                </p>
              )}
              {affixes && affixes.length > 0 && (
                <>
                  <select
                    onChange={addAffix}
                    defaultValue=""
                    className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                    style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
                  >
                    <option value="">+ Add affix…</option>
                    {Object.entries(groupedAffixes).map(([type, list]) =>
                      list.length > 0 && (
                        <optgroup key={type} label={AFFIX_TYPE_LABELS[type]}>
                          {list.map(a => (
                            <option key={a.id} value={a.id}>{a.form} — {a.meaning || a.name}</option>
                          ))}
                        </optgroup>
                      )
                    )}
                  </select>
                  {selectedAffixes.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {selectedAffixes.map((a, idx) => (
                        <div key={idx} className="flex items-center gap-2 rounded-lg border px-3 py-1.5" style={{ borderColor: 'hsl(var(--border))' }}>
                          <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                            {AFFIX_TYPE_LABELS[a.type] || a.type}
                          </span>
                          <span className="font-mono text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{a.form}</span>
                          {a.meaning && <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{a.meaning}</span>}
                          <button onClick={() => removeAffix(idx)} className="ml-auto p-1 hover:opacity-70">
                            <Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {currentParentId && (
            <Button variant="outline" size="sm" onClick={() => setExpanded(false)} className="w-full">Done</Button>
          )}
        </div>
      )}
    </div>
  );
}