import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { MapPin, TrendingUp, Package, Coins } from 'lucide-react';

const CATEGORY_COLORS = {
  grain: '#fbbf24',
  jewel: '#60a5fa',
  metal: '#9ca3af',
  spice: '#f97316',
  textile: '#a78bfa',
  livestock: '#4ade80',
  timber: '#8b4513',
  beverage: '#f43f5e',
  material: '#06b6d4',
  currency: '#eab308',
  custom: '#ec4899',
};

const CATEGORY_LABELS = {
  grain: 'Grain',
  jewel: 'Jewels',
  metal: 'Metals',
  spice: 'Spices',
  textile: 'Textiles',
  livestock: 'Livestock',
  timber: 'Timber',
  beverage: 'Beverages',
  material: 'Materials',
  currency: 'Currency',
  custom: 'Custom',
};

export default function SettlementTradeDashboard({ goods, settlements, theme }) {
  const [mode, setMode] = useState('value'); // 'value' | 'count' | 'categories'

  const settlementName = (sid) => {
    const s = settlements.find(x => x.id === sid);
    return s ? s.title : 'Unassigned';
  };

  // Group goods by settlement
  const bySettlement = useMemo(() => {
    const map = {};
    goods.forEach(g => {
      const sid = g.settlement_id || '__unassigned__';
      if (!map[sid]) {
        map[sid] = { id: sid, name: settlementName(sid), goods: [], totalValue: 0, count: 0 };
      }
      map[sid].goods.push(g);
      map[sid].totalValue += g.base_value || 0;
      map[sid].count += 1;
    });
    return Object.values(map).sort((a, b) => b.totalValue - a.totalValue);
  }, [goods, settlements]);

  // Stacked category data per settlement
  const stackedData = useMemo(() => {
    return bySettlement.map(s => {
      const row = { name: s.name };
      const cats = {};
      s.goods.forEach(g => {
        const c = g.category || 'custom';
        if (!cats[c]) cats[c] = 0;
        cats[c] += mode === 'value' ? (g.base_value || 0) : 1;
      });
      Object.keys(cats).forEach(c => { row[c] = cats[c]; });
      return row;
    });
  }, [bySettlement, mode]);

  const allCategories = useMemo(() => {
    const set = new Set();
    bySettlement.forEach(s => s.goods.forEach(g => set.add(g.category || 'custom')));
    return Array.from(set);
  }, [bySettlement]);

  if (bySettlement.length === 0 || (bySettlement.length === 1 && bySettlement[0].id === '__unassigned__')) {
    return null;
  }

  const accentColor = theme?.accent || '#7C3AED';

  const barData = bySettlement.map(s => ({
    name: s.name,
    value: mode === 'value' ? s.totalValue : s.count,
  }));

  const totalValue = bySettlement.reduce((sum, s) => sum + s.totalValue, 0);
  const totalCount = bySettlement.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="mb-6 rounded-xl border p-5" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5" style={{ color: accentColor }} />
          <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Trade Output Dashboard</h2>
        </div>
        <div className="inline-flex rounded-lg border p-1" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          <button onClick={() => setMode('value')}
            className="rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
            style={mode === 'value'
              ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
              : { color: 'hsl(var(--muted-foreground))' }}>
            By Value
          </button>
          <button onClick={() => setMode('count')}
            className="rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
            style={mode === 'count'
              ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
              : { color: 'hsl(var(--muted-foreground))' }}>
            By Count
          </button>
          <button onClick={() => setMode('categories')}
            className="rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
            style={mode === 'categories'
              ? { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }
              : { color: 'hsl(var(--muted-foreground))' }}>
            By Category
          </button>
        </div>
      </div>

      {/* Summary stats */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <div className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          <div className="flex items-center gap-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <MapPin className="h-3 w-3" /> Settlements
          </div>
          <p className="mt-1 text-xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>{bySettlement.length}</p>
        </div>
        <div className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          <div className="flex items-center gap-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <Package className="h-3 w-3" /> Total Goods
          </div>
          <p className="mt-1 text-xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>{totalCount}</p>
        </div>
        <div className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          <div className="flex items-center gap-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <Coins className="h-3 w-3" /> Total Value
          </div>
          <p className="mt-1 text-xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>{totalValue.toLocaleString()}</p>
        </div>
        <div className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          <div className="flex items-center gap-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <TrendingUp className="h-3 w-3" /> Avg Value
          </div>
          <p className="mt-1 text-xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>
            {totalCount > 0 ? (totalValue / totalCount).toFixed(1) : 0}
          </p>
        </div>
      </div>

      {/* Chart */}
      <div style={{ width: '100%', height: 340 }}>
        <ResponsiveContainer>
          {mode === 'categories' ? (
            <BarChart data={stackedData} margin={{ top: 10, right: 10, left: 0, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="name" angle={-35} textAnchor="end" height={60} interval={0}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
              <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8, color: 'hsl(var(--popover-foreground))' }}
                cursor={{ fill: 'hsl(var(--muted))', opacity: 0.3 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {allCategories.map(cat => (
                <Bar key={cat} dataKey={cat} stackId="a" fill={CATEGORY_COLORS[cat] || '#999'} name={CATEGORY_LABELS[cat] || cat} />
              ))}
            </BarChart>
          ) : (
            <BarChart data={barData} margin={{ top: 10, right: 10, left: 0, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="name" angle={-35} textAnchor="end" height={60} interval={0}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
              <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8, color: 'hsl(var(--popover-foreground))' }}
                cursor={{ fill: 'hsl(var(--muted))', opacity: 0.3 }} />
              <Bar dataKey="value" name={mode === 'value' ? 'Total Value' : 'Goods Count'} fill={accentColor} radius={[4, 4, 0, 0]} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}