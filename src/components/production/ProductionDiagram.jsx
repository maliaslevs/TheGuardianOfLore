import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Workflow } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { buildProductionGraph } from '@/lib/productionGraph';
import DiagramNode from '@/components/production/DiagramNode';
import ProductionLinks from '@/components/production/ProductionLinks';
import ProductionFilters from '@/components/production/ProductionFilters';
import { kindInfo } from '@/lib/recipeKinds';

const ROW = 52, BOX = 44, NODE_W = 220;
const COLORS = { ingredient: '#4ade80', material: '#f59e0b', loose: '#9ca3af', food: '#fb923c', magic: '#a78bfa' };
const inputColor = (n) => n.loose ? COLORS.loose : n.material ? COLORS.material : COLORS.ingredient;

// Diagram of which resources go into which recipes in this world.
export default function ProductionDiagram({ worldId, goods }) {
  const [recipes, setRecipes] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [group, setGroup] = useState('food');
  const [kind, setKind] = useState('all');
  const [width, setWidth] = useState(800);
  const boxRef = useRef(null);

  useEffect(() => {
    base44.entities.Recipe.filter({ world_id: worldId }).then(setRecipes).catch(() => setRecipes([]));
  }, [worldId]);

  useEffect(() => {
    if (!boxRef.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(boxRef.current);
    return () => ro.disconnect();
  }, [recipes, group, kind]);

  const shown = useMemo(() => (recipes || []).filter(r =>
    kindInfo(r.kind).group === group && (kind === 'all' || r.kind === kind)), [recipes, group, kind]);
  const { inputs, outputs, links } = useMemo(() => buildProductionGraph(shown, goods), [shown, goods]);
  const rows = Math.max(inputs.length, outputs.length);
  const height = rows * ROW;
  // Shorter column is centred against the taller one.
  const place = (list) => new Map(list.map((n, i) => [n.id, ((rows - list.length) / 2 + i) * ROW + BOX / 2]));
  const inY = place(inputs), outY = place(outputs);
  const inputById = new Map(inputs.map(n => [n.id, n]));
  const linked = (id) => !hovered || id === hovered || links.some(l => (l.from === hovered && l.to === id) || (l.to === hovered && l.from === id));

  if (!recipes) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" style={{ color: 'hsl(var(--muted-foreground))' }} /></div>;
  const filters = <ProductionFilters group={group} kind={kind} onGroup={setGroup} onKind={setKind} />;
  if (outputs.length === 0) return (
    <div>
      {filters}
      <div className="flex flex-col items-center rounded-xl border py-16 text-center" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
        <Workflow className="mb-2 h-8 w-8 opacity-50" />
        <p className="text-sm">No production chains here yet. Add {group === 'magic' ? 'spells, potions or rituals' : 'recipes'} with ingredients to see them.</p>
      </div>
    </div>
  );

  return (
    <div>
    {filters}
    <div className="rounded-xl border p-5" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
        <div className="flex gap-4 font-semibold uppercase tracking-wide"><span>Raw resources ({inputs.length})</span><span>→</span><span>Finished goods & recipes ({outputs.length})</span></div>
        <div className="flex flex-wrap gap-3">
          {[['Ingredient', COLORS.ingredient], ['Material', COLORS.material], ['Not in bank', COLORS.loose], ['Food', COLORS.food], ['Magic', COLORS.magic]].map(([l, c]) => (
            <span key={l} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: c }} />{l}</span>
          ))}
        </div>
      </div>
      <div ref={boxRef} className="relative" style={{ height }}>
        <ProductionLinks links={links} inY={inY} outY={outY} x0={NODE_W} x1={width - NODE_W} height={height}
          hovered={hovered} colorFor={(l) => inputColor(inputById.get(l.from))} />
        {inputs.map(n => (
          <DiagramNode key={n.id} node={n} side="left" top={inY.get(n.id) - BOX / 2} height={BOX} accent={inputColor(n)}
            active={hovered === n.id} dim={!linked(n.id)} onHover={setHovered} to={n.goodId ? `/world/${worldId}/resource/${n.goodId}` : null} />
        ))}
        {outputs.map(n => (
          <DiagramNode key={n.id} node={n} side="right" top={outY.get(n.id) - BOX / 2} height={BOX} accent={COLORS[n.group]}
            active={hovered === n.id} dim={!linked(n.id)} onHover={setHovered} />
        ))}
      </div>
    </div>
    </div>
  );
}