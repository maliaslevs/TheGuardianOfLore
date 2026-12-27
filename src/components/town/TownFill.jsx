import React, { useMemo, useState } from 'react';
import { Dices, Trash2, WandSparkles } from 'lucide-react';
import useOwnHouses from '@/hooks/useOwnHouses';
import ShellList from '@/components/map/ShellList';
import { FILLS, MOST_AT_ONCE, ONCE } from '@/lib/town/fillTown';
import { confirmDialog } from '@/lib/dialogs';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const btn = 'flex h-8 w-full items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40';
const ONE = Object.fromEntries(ONCE.map((k) => [k, '1'])), AWAY = new Set(['Caves', 'Ships and boats', 'Spaceships', 'Vehicles']); // (AWAY: not for lining a street)
const KEY = 'gol-town-fill', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

// Houses along the streets, all at once. b: see useTownBuildings · streets · only: the one street to line, or null
export default function TownFill({ b, streets, only, onOnly, metric }) {
  const [way, setWay] = useState(() => ({ key: 'town', ...FILLS[1], ...read() })), [said, setSaid] = useState(null), [busy, setBusy] = useState(false), all = useOwnHouses(), groups = useMemo(() => all.filter(([g]) => !AWAY.has(g)), [all]), here = new Set(groups.flatMap(([, l]) => l.map((s) => s.key)));
  const change = (patch) => { const n = { ...way, ...patch }; setWay(n); try { localStorage.setItem(KEY, JSON.stringify({ key: n.key, kinds: n.kinds, gap: n.gap, back: n.back, rows: n.rows || 1 })); } catch { /* storage unavailable */ } };
  const one = streets.some((s) => s.id === only) ? only : null, far = (m) => (metric ? `${m} m` : `${Math.round(m / 0.3048)} ft`), kinds = Object.fromEntries(Object.entries(way.kinds).filter(([k]) => here.has(k))), none = !Object.values(kinds).some(Boolean);
  const go = async (again = false) => { setBusy(true); const n = await b.fill({ kinds, gap: way.gap, back: way.back, rows: way.rows || 1, only: one }, again); setBusy(false); setSaid(n); };
  return (
    <div className="space-y-3">
      <p style={muted}>{streets.length ? 'Houses are set along the streets, facing them, wherever there is room.' : 'There are no streets yet, so houses are set round the middle. Draw streets first to line them.'}</p>
      {streets.length > 0 && <label className="block">Where<select value={one || ''} onChange={(e) => onOnly(e.target.value || null)} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}><option value="">Along every street</option>{streets.map((s, i) => <option key={s.id} value={s.id}>{s.name || `Street ${i + 1}`}</option>)}</select></label>}
      <div role="group" aria-label="What to build" className="grid grid-cols-2 gap-1">{FILLS.map((f) => <button key={f.key} aria-pressed={way.key === f.key} onClick={() => change({ key: f.key, kinds: f.kinds, gap: f.gap, back: f.back, rows: f.rows || 1 })} className="h-7 rounded-md border font-medium hover:bg-[hsl(var(--muted))]" style={way.key === f.key ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' } : line}>{f.label}</button>)}</div>
      <button onClick={() => go()} disabled={busy || none} className={btn} style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' }}><WandSparkles className="h-3.5 w-3.5" /> Fill with houses</button>
      {said !== null && <div role="status" className="space-y-1.5"><p>{said ? `${said} ${said === 1 ? 'house' : 'houses'} placed. ${said >= MOST_AT_ONCE ? 'That is the most at once: press Fill again to go on. ' : ''}Undo takes them away again.` : 'There is no room left for these. Try smaller gaps, or draw another street.'}</p>{b.canRefill && <button onClick={() => go(true)} disabled={busy} className={btn} style={line}><Dices className="h-3.5 w-3.5" /> Another arrangement</button>}</div>}
      <label className="block"><span className="flex justify-between">Between houses <span style={muted}>{far(way.gap)}</span></span><input type="range" min="0.5" max="25" step="0.5" value={way.gap} onChange={(e) => change({ gap: Number(e.target.value) })} className="mt-1 w-full" /></label>
      <label className="block"><span className="flex justify-between">Back from the street <span style={muted}>{far(way.back)}</span></span><input type="range" min="0.5" max="20" step="0.5" value={way.back} onChange={(e) => change({ back: Number(e.target.value) })} className="mt-1 w-full" /></label>
      <label className="block"><span className="flex justify-between">Rows of houses <span style={muted}>{way.rows || 1}</span></span><input type="range" min="1" max="4" step="1" value={way.rows || 1} onChange={(e) => change({ rows: Number(e.target.value) })} className="mt-1 w-full" /></label>
      <div className="space-y-2 border-t pt-2" style={line}><p style={muted}>Which houses. Those marked 1 are built once, near the middle.</p>
        <ShellList dim groups={groups} isOn={(k) => !!way.kinds[k]} mark={ONE} onPick={(s) => change({ key: '', kinds: { ...way.kinds, [s.key]: way.kinds[s.key] ? 0 : ONE[s.key] ? 1 : 2 } })} />
      </div>
      {b.shells > 0 && <button disabled={busy} onClick={async () => { if (!await confirmDialog({ title: `Remove all ${b.shells} ready-made houses?`, message: 'Floorplans stay. Undo brings the houses back while this map is open.', confirmLabel: 'Remove them', danger: true })) return; setSaid(null); b.clear(); }} className={btn} style={{ ...line, color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /> Remove all ready-made houses</button>}
    </div>);
}
