import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import useModelShelf from '@/hooks/useModelShelf';
import { shelveGroups, treeId } from '@/lib/models/shelf';
import { TREES, TREE_GROUPS, metresOf, partsOf, treePictures } from '@/lib/landscape/trees';

// The parts for choosing trees and bushes, shared by the tree brushes and the biome editor.
const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
export const thickly = (v) => (v < 0.2 ? 'a few here and there' : v < 0.5 ? 'open' : v < 0.85 ? 'wood' : 'dense forest');
export const tall = (kind, scale, units) => { const m = metresOf(kind) * scale; return units === 'km' ? `${m < 10 ? m.toFixed(1) : Math.round(m)} m` : `${Math.round(m * 3.281)} ft`; };
export const Slider = ({ label, show, ...rest }) => <label className="block"><span className="flex justify-between">{label} <span className="tabular-nums" style={muted}>{show}</span></span><input type="range" {...rest} className="mt-1 w-full" /></label>;

// The trunk's and the leaves' colours of one kind.
export function Colours({ name, look, onLook, onReset, onPicked, picture, children }) {
  const parts = partsOf(look[0]), last = useRef(null), done = () => { if (last.current) onPicked?.(last.current); last.current = null; };
  return (
    <div role="group" aria-label={`${name}: colours`} className="flex items-center gap-2 rounded-lg border p-1.5" style={line}>
      {picture ? <img src={picture} alt="" className="h-9 w-9 shrink-0" /> : <span className="h-9 w-9 shrink-0" />}
      <div className="min-w-0 flex-1">{children || <span className="block truncate font-medium">{name}</span>}</div>
      {parts.map((p, i) => p && (
        <label key={p} className="flex shrink-0 cursor-pointer flex-col items-center gap-0.5 text-[10px]" style={muted}>
          <input type="color" list="tree-colours" value={look[i + 1]} aria-label={`${name}: ${p.toLowerCase()} colour`} onBlur={done} onChange={(e) => { last.current = e.target.value; onLook(look.map((v, k) => (k === i + 1 ? e.target.value : v))); }} className="h-6 w-9 cursor-pointer rounded border bg-transparent p-0" style={line} />{p}
        </label>
      ))}
      <button type="button" onClick={onReset} disabled={!onReset} title="Usual colours" aria-label={`${name}: usual colours`} className="shrink-0 rounded p-1 hover:bg-[hsl(var(--muted))] disabled:opacity-25"><RotateCcw className="h-3.5 w-3.5" /></button>
    </div>
  );
}

// Pictures of trees, drawn a few at a time so that the map keeps moving: look → its picture, once there is one
export function useTreePictures(looks) {
  const [shots, setShots] = useState({}), artist = useRef(null), key = (l) => l.join('|');
  useEffect(() => {
    let id = 0; const todo = looks.filter((l) => !shots[key(l)]); if (!todo.length) return undefined;
    const next = () => { try { artist.current ||= treePictures(); } catch (err) { console.warn(err); return; } const got = {}; todo.splice(0, 4).forEach((l) => { got[key(l)] = artist.current.draw(l); }); setShots((s) => ({ ...s, ...got })); };
    id = setTimeout(next, 30); return () => clearTimeout(id);
  }, [looks, shots]);
  useEffect(() => () => { artist.current?.dispose(); artist.current = null; }, []);
  return (l) => shots[key(l)];
}

// The colours offered in every colour box here
export const TreeColours = ({ recent = [] }) => <datalist id="tree-colours">{[...new Set([...recent, '#4f7a37', '#93ad4c', '#c4522a', '#d8a13a', '#f0b4cb', '#6b4f9e', '#5b4632', '#e4dfd2'])].slice(0, 12).map((c) => <option key={c} value={c} />)}</datalist>;

// Every kind there is, to search and choose from.
export function TreeGrid({ picked, onPick, lookOf, shot, scale, units }) {
  const { shelf } = useModelShelf(), all = useMemo(() => shelveGroups(TREE_GROUPS.map((g, i) => [g, Object.keys(TREES).filter((k) => TREES[k].group === i)]), shelf, treeId), [shelf]);
  const [q, setQ] = useState(''), term = q.trim().toLowerCase(), groups = all.map(([g, l]) => [g, l.filter((k) => !term || `${TREES[k].name} ${TREES[k].also || ''} ${g}`.toLowerCase().includes(term))]).filter(([, l]) => l.length);
  return (
        <>
          <label className="flex h-8 items-center gap-2 rounded-md border px-2" style={line}><Search className="h-3.5 w-3.5 shrink-0" style={muted} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search trees and bushes…" aria-label="Search trees and bushes" className="w-full bg-transparent outline-none" /></label>
          <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
            {!groups.length && <p className="py-2" style={muted}>No tree matches “{q}”.</p>}
            {groups.map(([g, list]) => (
              <div key={g} role="group" aria-label={g}>
                <p className="py-0.5 text-[10px] font-semibold uppercase tracking-wider" style={muted}>{g}</p>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-1">
                  {list.map((k) => { const is = picked.includes(k), l = lookOf(k); return (
                    <button key={k} type="button" onClick={() => onPick(k)} aria-pressed={is} title={`${TREES[k].name}, about ${tall(k, scale, units)} tall`} className="flex flex-col items-center rounded-lg border-2 px-0.5 pb-1 text-center text-[10px] leading-tight hover:bg-[hsl(var(--muted))]" style={{ borderColor: is ? 'hsl(var(--primary))' : 'transparent', background: is ? 'hsl(var(--primary) / 0.14)' : undefined }}>
                      {shot(l) ? <img src={shot(l)} alt="" className="h-12 w-12 object-contain" /> : <span className="h-12 w-12" />}{TREES[k].name}
                    </button>
                  ); })}
                </div>
              </div>
            ))}
          </div>
        </>
  );
}
