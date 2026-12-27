import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Pencil, Trash2, AlertTriangle, Coins, GitBranch, LayoutTemplate, Sparkles, Orbit, Rocket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import BodyTreeRow from '@/components/BodyTreeRow';
import { buildRegistryNames } from '@/lib/registryNames';
import { confirmDeletePlanet, deletePlanet } from '@/lib/deletePlanet';
import { toast } from '@/components/ui/use-toast';
import { syncSystemNames } from '@/lib/systemNames';
import { moveBody } from '@/lib/moveBody';
import SolarSystemModal from '@/components/SolarSystemModal';
import GlobalTradeManager from '@/components/GlobalTradeManager';
import PresetTemplatesSection from '@/components/universe/PresetTemplatesSection';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Every body in a universe as one tree: super-galaxies > galaxies > solar
// systems > planets > moons, then independent systems and loose bodies
// (asteroids, rogue planets). Each level folds away, and the tools for
// managing the universe (new, edit, move, delete, templates, trade, branching)
// sit right on the rows they act on.
export default function UniverseBodies({
  universeId, universeName, solarSystems = [], worlds = [], galaxies = [],
  onChanged, onNewGalaxy, onNewSystem, onNewBody, onEditBody, onEditGalaxy, onBranch, onGalaxyTemplates,
  renderBodyExtra,
}) {
  const [closed, setClosed] = useState({}); // key -> true when folded
  const toggle = (k) => setClosed((p) => ({ ...p, [k]: !p[k] }));
  const [editingSys, setEditingSys] = useState(null);
  const [confirm, setConfirm] = useState(null); // { kind: 'system' | 'galaxy', id }
  const [saving, setSaving] = useState(false);
  const [showTrade, setShowTrade] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  const registryNames = useMemo(() => buildRegistryNames(worlds), [worlds]);
  const bodiesOf = (sysId) => worlds.filter((w) => (w.system_id || '') === sysId);
  const systemsOf = (gid) => solarSystems.filter((s) => (s.galaxy_id || '') === gid);
  const galaxyIds = new Set(galaxies.map((g) => g.id));
  const subGalaxies = (gid) => galaxies.filter((g) => g.parent_galaxy_id === gid);
  const topGalaxies = galaxies.filter((g) => !g.parent_galaxy_id || !galaxyIds.has(g.parent_galaxy_id));
  const independent = solarSystems.filter((s) => !s.galaxy_id || !galaxyIds.has(s.galaxy_id));
  const loose = worlds.filter((w) => !w.system_id);

  const bodyTree = (bodies) => {
    const childrenMap = {};
    bodies.forEach((b) => { (childrenMap[b.parent_id || '__root__'] = childrenMap[b.parent_id || '__root__'] || []).push(b); });
    const ids = new Set(bodies.map((b) => b.id));
    return { roots: bodies.filter((b) => !b.parent_id || !ids.has(b.parent_id)), childrenMap };
  };

  const run = async (fn) => {
    setSaving(true);
    try { await fn(); if (onChanged) await onChanged(); } catch (err) { console.error(err); }
    setSaving(false);
  };
  const assignBody = (worldId, systemId) => run(async () => {
    const body = worlds.find((w) => w.id === worldId);
    const along = await moveBody(body, worlds, systemId);
    const to = solarSystems.find((s) => s.id === systemId)?.name;
    toast({ title: `“${body.name}” ${to ? `moved to ${to}` : 'taken out of its solar system'}`, description: `${along.length ? `${along.length === 1 ? `${along[0].name} went` : `The ${along.length} bodies around it went`} along. ` : ''}It now goes around the middle of ${to || 'the universe'}.` });
    await syncSystemNames(universeId);
  });
  const deleteBody = async (body) => {
    try {
      if (!(await confirmDeletePlanet(body))) return;
      setSaving(true);
      await deletePlanet(body.id);
      await syncSystemNames(universeId);
    } catch (err) {
      console.error(err);
      toast({ title: `“${body.name}” was not fully deleted`, description: 'Please try again in a moment.', variant: 'destructive' });
    }
    await onChanged?.();
    setSaving(false);
  };
  const deleteSystem = (sysId) => run(async () => {
    const bodies = bodiesOf(sysId);
    if (bodies.length) await base44.entities.World.bulkUpdate(bodies.map((b) => ({ id: b.id, system_id: '' })));
    await base44.entities.SolarSystem.delete(sysId);
    setConfirm(null);
  });
  const deleteGalaxy = (gid) => run(async () => {
    const systems = systemsOf(gid);
    if (systems.length) await base44.entities.SolarSystem.bulkUpdate(systems.map((s) => ({ id: s.id, galaxy_id: '' })));
    await base44.entities.Galaxy.delete(gid);
    setConfirm(null);
  });
  const saveSystem = async (data) => {
    try { await base44.entities.SolarSystem.update(editingSys.id, data); } catch (err) {
      console.error(err); toast({ title: 'Solar system not saved', description: 'Please try again in a moment.', variant: 'destructive' });
    }
    await onChanged?.();
  };

  const muted = { color: 'hsl(var(--muted-foreground))' };
  const cardFg = { color: 'hsl(var(--card-foreground))' };
  const caret = (open, cls = 'h-4 w-4') => (open ? <ChevronDown className={`${cls} shrink-0`} /> : <ChevronRight className={`${cls} shrink-0`} />);
  const iconBtn = 'rounded p-1.5 hover:bg-[hsl(var(--muted))]';

  const confirmRow = (text, onYes) => (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3">
      <span className="flex items-center gap-2 text-sm" style={{ color: 'hsl(var(--destructive))' }}><AlertTriangle className="h-4 w-4" /> {text}</span>
      <div className="flex gap-2">
        <Button variant="ghost" size="sm" onClick={() => setConfirm(null)}>Cancel</Button>
        <Button variant="destructive" size="sm" onClick={onYes} disabled={saving}>{saving ? 'Deleting…' : 'Delete'}</Button>
      </div>
    </div>
  );

  const bodies = (list, sysId) => {
    const { roots, childrenMap } = bodyTree(list);
    return roots.map((b) => (
      <BodyTreeRow key={b.id} body={b} childrenBodies={childrenMap[b.id] || []} childrenMap={childrenMap}
        registryNames={registryNames} currentSystemId={sysId} solarSystems={solarSystems}
        onEditBody={onEditBody} assignBody={assignBody} renderExtra={renderBodyExtra}
        handleDeleteBody={deleteBody} saving={saving} />
    ));
  };

  const system = (sys) => {
    const list = bodiesOf(sys.id);
    const open = !closed[`s:${sys.id}`];
    return (
      <div key={sys.id} className="rounded-lg border" style={{ borderColor: 'hsl(var(--border))' }}>
        {confirm?.kind === 'system' && confirm.id === sys.id
          ? confirmRow(`Delete “${sys.name}”? Its ${plural(list.length, 'body', 'bodies')} become unassigned.`, () => deleteSystem(sys.id))
          : (
            <div className="flex items-center gap-2 px-3 py-2">
              <button onClick={() => toggle(`s:${sys.id}`)} className="flex min-w-0 flex-1 items-center gap-2 text-left" style={cardFg}>
                {caret(open)}
                <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: sys.label_color && sys.label_color !== '#ffffff' ? sys.label_color : 'hsl(var(--primary))' }} />
                <span className="truncate font-medium">{sys.name}</span>
                <span className="shrink-0 text-xs" style={muted}>{plural(list.length, 'body', 'bodies')}</span>
              </button>
              <button className={iconBtn} title="Edit solar system" onClick={() => setEditingSys(sys)} style={muted}><Pencil className="h-3.5 w-3.5" /></button>
              <button className={iconBtn} title="Delete solar system" onClick={() => setConfirm({ kind: 'system', id: sys.id })}><Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} /></button>
            </div>
          )}
        {open && list.length > 0 && <div className="space-y-0.5 border-t px-3 pb-2 pt-2" style={{ borderColor: 'hsl(var(--border))' }}>{bodies(list, sys.id)}</div>}
      </div>
    );
  };

  const galaxy = (g, depth = 0) => {
    const subs = subGalaxies(g.id);
    const systems = systemsOf(g.id);
    const open = !closed[`g:${g.id}`];
    return (
      <div key={g.id} className="rounded-xl border" style={{ borderColor: 'hsl(var(--border))', background: depth ? 'transparent' : 'hsl(var(--background) / 0.35)' }}>
        {confirm?.kind === 'galaxy' && confirm.id === g.id
          ? confirmRow(`Delete “${g.name}”? Its ${plural(systems.length, 'system')} become independent.`, () => deleteGalaxy(g.id))
          : (
            <div className="flex items-center gap-2 px-3 py-2.5">
              <button onClick={() => toggle(`g:${g.id}`)} className="flex min-w-0 flex-1 items-center gap-2 text-left" style={cardFg}>
                {caret(open)}
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: g.color || 'hsl(var(--primary))' }} />
                <span className="truncate font-semibold">{g.name}</span>
                <span className="shrink-0 text-xs" style={muted}>
                  {subs.length > 0 && `${plural(subs.length, 'galaxy', 'galaxies')} · `}{plural(systems.length, 'system')}
                </span>
              </button>
              {onEditGalaxy && <button className={iconBtn} title="Edit galaxy" onClick={() => onEditGalaxy(g)} style={muted}><Pencil className="h-3.5 w-3.5" /></button>}
              <button className={iconBtn} title="Delete galaxy" onClick={() => setConfirm({ kind: 'galaxy', id: g.id })}><Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} /></button>
            </div>
          )}
        {open && (subs.length > 0 || systems.length > 0) && (
          <div className="space-y-2 border-t p-3" style={{ borderColor: 'hsl(var(--border))' }}>
            {subs.map((s) => galaxy(s, depth + 1))}
            {systems.map(system)}
          </div>
        )}
      </div>
    );
  };

  const group = (key, title, count, children) => (
    <div>
      <button onClick={() => toggle(key)} className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider hover:opacity-70" style={muted}>
        {caret(!closed[key], 'h-3.5 w-3.5')} {title} ({count})
      </button>
      {!closed[key] && children}
    </div>
  );

  return (
    <div className="space-y-5 rounded-2xl border p-5" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
      <div className="flex flex-wrap gap-2">
        {onNewGalaxy && <Button variant="outline" size="sm" className="gap-1" onClick={onNewGalaxy}><Plus className="h-3 w-3" /> New Galaxy</Button>}
        {onNewSystem && <Button variant="outline" size="sm" className="gap-1" onClick={onNewSystem}><Plus className="h-3 w-3" /> New Solar System</Button>}
        {onNewBody && <Button variant="outline" size="sm" className="gap-1" onClick={onNewBody}><Plus className="h-3 w-3" /> New Body</Button>}
        <span className="mx-1 hidden w-px self-stretch sm:block" style={{ background: 'hsl(var(--border))' }} />
        <Button variant="ghost" size="sm" className="gap-1" onClick={() => setShowTemplates((v) => !v)}><LayoutTemplate className="h-3.5 w-3.5" /> Templates</Button>
        {onGalaxyTemplates && <Button variant="ghost" size="sm" className="gap-1" onClick={onGalaxyTemplates}><Orbit className="h-3.5 w-3.5" /> Galaxy templates</Button>}
        <Button variant="ghost" size="sm" className="gap-1" onClick={() => setShowTrade(true)}><Coins className="h-3.5 w-3.5" /> Trade Manager</Button>
        {onBranch && <Button variant="ghost" size="sm" className="gap-1" onClick={onBranch}><GitBranch className="h-3.5 w-3.5" /> Branch Universe</Button>}
      </div>

      {showTemplates && (
        <div className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <PresetTemplatesSection universeId={universeId} galaxies={galaxies} onChanged={onChanged} />
        </div>
      )}

      {worlds.length === 0 && solarSystems.length === 0 && galaxies.length === 0 && (
        <p className="text-sm" style={muted}>Nothing here yet. Start with a galaxy, a solar system or a body.</p>
      )}

      {topGalaxies.length > 0 && group('galaxies', 'Galaxies', galaxies.length, <div className="space-y-3">{topGalaxies.map((g) => galaxy(g))}</div>)}
      {independent.length > 0 && group('indep', galaxies.length ? 'Independent solar systems' : 'Solar systems', independent.length, <div className="space-y-2">{independent.map(system)}</div>)}
      {loose.length > 0 && group('loose', 'Asteroids & unassigned bodies', loose.length, (
        <div className="space-y-0.5 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
          {bodies(loose, undefined)}
        </div>
      ))}
      {loose.length === 0 && worlds.length > 0 && <p className="flex items-center gap-1.5 text-xs" style={muted}><Rocket className="h-3 w-3" /> Every body belongs to a solar system.</p>}

      {editingSys && (
        <SolarSystemModal universeId={universeId} entry={editingSys} galaxies={galaxies}
          universeBodies={worlds.filter((w) => !w.system_id || w.id === editingSys.parent_body_id)} onClose={() => setEditingSys(null)} onSave={saveSystem} />
      )}
      {showTrade && <GlobalTradeManager universeId={universeId} universeName={universeName} onClose={() => setShowTrade(false)} />}
    </div>
  );
}
