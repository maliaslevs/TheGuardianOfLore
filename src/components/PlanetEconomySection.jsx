import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Coins, Loader2, ChevronRight, Plus } from 'lucide-react';
import AssignResourcesModal from '@/components/AssignResourcesModal';
import GoodIcon from '@/components/GoodIcon';

const RARITY_COLORS = {
  common: '#9ca3af',
  uncommon: '#4ade80',
  rare: '#60a5fa',
  very_rare: '#a78bfa',
  legendary: '#fbbf24',
};

export default function PlanetEconomySection({ world }) {
  const navigate = useNavigate();
  const [goods, setGoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAssign, setShowAssign] = useState(false);

  const reloadGoods = () => {
    if (!world?.id) return;
    setLoading(true);
    base44.entities.TradeGood.filter({ world_id: world.id })
      .then(all => {
        const sorted = [...all].sort((a, b) => (b.base_value || 0) - (a.base_value || 0));
        setGoods(sorted.slice(0, 5));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reloadGoods();
  }, [world?.id]);

  if (loading) {
    return (
      <div className="mb-3 flex items-center gap-2">
        <Loader2 className="h-3 w-3 animate-spin" style={{ color: 'hsl(var(--muted-foreground))' }} />
        <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Loading resources...</span>
      </div>
    );
  }

  if (goods.length === 0) {
    return (
      <div className="mb-4">
        <div className="mb-2 flex items-center gap-1.5">
          <Coins className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />
          <span className="text-xs uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--foreground))' }}>Resources</span>
        </div>
        <button onClick={() => setShowAssign(true)}
          className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed px-2 py-2 text-xs font-medium transition-colors hover:bg-[hsl(var(--muted))]"
          style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
          <Plus className="h-3 w-3" /> Assign Trade Resources
        </button>
        {showAssign && (
          <AssignResourcesModal
            world={world}
            onClose={() => setShowAssign(false)}
            onAssigned={reloadGoods}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <Coins className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />
          <span className="text-xs uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--foreground))' }}>Primary Exports</span>
        </div>
        <button onClick={() => setShowAssign(true)}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition-colors hover:bg-[hsl(var(--muted))]"
          style={{ color: 'hsl(var(--primary))' }}>
          <Plus className="h-2.5 w-2.5" /> Assign
        </button>
      </div>
      <div className="space-y-1">
        {goods.map(good => {
          const rarityColor = RARITY_COLORS[good.rarity] || RARITY_COLORS.common;
          return (
            <div key={good.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5"
              style={{ background: 'hsl(var(--muted))' }}>
              <GoodIcon good={good} className="h-5 w-5 rounded text-base" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium" style={{ color: 'hsl(var(--foreground))' }}>{good.name}</p>
                <p className="text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  {good.base_value} per {good.unit || 'unit'}
                </p>
              </div>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: rarityColor }} title={good.rarity} />
            </div>
          );
        })}
      </div>
      <button
        onClick={() => navigate(`/world/${world.id}/economy`)}
        className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors hover:bg-[hsl(var(--muted))]"
        style={{ color: 'hsl(var(--primary))' }}
      >
        View Resource Bank <ChevronRight className="h-3 w-3" />
      </button>

      {showAssign && (
        <AssignResourcesModal
          world={world}
          onClose={() => setShowAssign(false)}
          onAssigned={reloadGoods}
        />
      )}
    </div>
  );
}