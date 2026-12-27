import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Coins, Briefcase, Plus, Search, MapPin, Pencil, Copy, Trash2, Workflow } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import UniverseFrame, { FrameLoading, FrameEmpty } from '@/components/universe/UniverseFrame';
import ChoosePlanet, { PlanetPicks } from '@/components/universe/ChoosePlanet';
import PlanetChips from '@/components/universe/PlanetChips';
import ResourceTabs from '@/components/ResourceTabs';
import ResourceCategoryChips from '@/components/ResourceCategoryChips';
import ResourceCard from '@/components/ResourceCard';
import { CardAction } from '@/components/LoreCard';
import RecipePanel from '@/components/recipes/RecipePanel';
import ProductionDiagram from '@/components/production/ProductionDiagram';
import MultiversalCareers from '@/components/careers/MultiversalCareers';
import TradeGoodEditor from '@/components/TradeGoodEditor';
import SelectBox from '@/components/SelectBox';
import SelectionBar from '@/components/SelectionBar';
import useGoodDialogs from '@/hooks/useGoodDialogs';
import useLongList from '@/hooks/useLongList';
import useMultiSelect, { isSelectClick } from '@/hooks/useMultiSelect';
import { fetchAll } from '@/lib/fetchAll';
import { toast } from '@/components/ui/use-toast';
import { confirmDialog } from '@/lib/dialogs';
import { mergeGoods } from '@/lib/mergeGoods';
import { matchesResourceCategory, resourceIsIngredient, resourceIsMaterial, parseTags } from '@/lib/resourceCategories';

const field = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// A universe's Resource Bank: the resources and careers of every planet, or of
// the one chosen. A resource several planets have is one card, naming them all;
// on one planet, its own records are listed. Opening it only reads (a planet's
// own page also gives it the starting goods).
export default function UniverseResources({ lib }) {
  const { universe, universes, allWorlds, habitable, planet, here, planetName, params, set } = lib;
  const navigate = useNavigate();
  const [goods, setGoods] = useState(null);
  const [settlements, setSettlements] = useState([]);
  const [tab, setTab] = useState('all');
  const [category, setCategory] = useState('all');
  const [settlement, setSettlement] = useState('all');
  const [search, setSearch] = useState('');
  const [za, setZa] = useState(false);
  const [adding, setAdding] = useState(null); // the planet a new resource is for
  const [picking, setPicking] = useState(null); // what to do once a planet is picked
  const sel = useMultiSelect();
  const careers = params.get('section') === 'careers';

  const load = () => fetchAll(base44.entities.TradeGood, { universe_id: universe.id }, '-updated_date')
    .then(setGoods).catch((err) => { console.error(err); toast({ title: 'The resources could not be loaded', description: 'They are safe. Check your connection and reload the page.', variant: 'destructive' }); setGoods((was) => was || []); });
  useEffect(() => {
    load();
    fetchAll(base44.entities.LoreEntry, { universe_id: universe.id, category: 'location' }, 'title').then(setSettlements).catch((err) => console.error(err));
  }, [universe.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setSettlement('all'); }, [planet]);
  const { show, dialogs } = useGoodDialogs({ universes, worlds: allWorlds, reload: load });

  const mine = useMemo(() => (goods || []).filter((g) => here(g.world_id)), [goods, planet]); // eslint-disable-line react-hooks/exhaustive-deps
  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = mine.filter((g) => (tab !== 'ingredients' || resourceIsIngredient(g)) && (tab !== 'materials' || resourceIsMaterial(g))
      && matchesResourceCategory(g, category)
      && (settlement === 'all' || (settlement === 'none' ? !g.settlement_id : g.settlement_id === settlement))
      && (!q || [g.name, g.subcategory, g.description, ...parseTags(g.tags)].some((t) => t?.toLowerCase().includes(q))));
    const out = planet ? list.map((g) => ({ key: g.id, good: g, ids: [g.id], worldIds: g.world_id ? [g.world_id] : [] })) : mergeGoods(list);
    return out.sort((a, b) => (za ? -1 : 1) * (a.good.name || '').localeCompare(b.good.name || ''));
  }, [mine, planet, tab, category, settlement, search, za]);
  const list = useLongList(goods && items, `${universe.id}:economy:${planet}:${tab}:${category}:${settlement}:${za}:${search}`);
  const counts = useMemo(() => lib.count(goods), [goods]); // eslint-disable-line react-hooks/exhaustive-deps
  const order = useMemo(() => items.map((i) => i.key), [items]);
  const towns = useMemo(() => new Map(settlements.map((s) => [s.id, s])), [settlements]);

  const chosen = items.filter((i) => sel.has(i.key));
  // every copy of these resources in the universe, also the ones the search leaves out
  const nameOf = (g) => (g.name || '').trim().toLowerCase();
  const copiesOf = (picked) => { const names = new Set(picked.map((i) => nameOf(i.good))); return goods.filter((g) => names.has(nameOf(g))); };
  // From "All planets", every copy in the universe goes; on one planet, only that planet's.
  const removeChosen = async () => {
    const records = planet ? chosen.map((i) => i.good) : copiesOf(chosen);
    const from = planet && planet !== 'none' ? planetName(planet) : universe.name;
    if (!(await confirmDialog({
      title: `Remove ${plural(chosen.length, 'resource')} from ${from}?`, confirmLabel: 'Remove', danger: true,
      message: planet ? 'Copies on other planets stay. This cannot be undone.' : `This removes them from every planet, settlement and kingdom in the universe (${plural(records.length, 'record')}). This cannot be undone.`,
    }))) return;
    await base44.entities.TradeGood.deleteMany({ id: { $in: records.map((g) => g.id) } }).catch((err) => { console.error(err); toast({ title: 'Not removed', description: 'The resources could not be removed. Please try again.', variant: 'destructive' }); });
    sel.clear();
    load();
  };
  // Something new goes on the planet being looked at; from "All planets", ask which.
  const onOne = (title) => (then) => { const w = habitable.find((x) => x.id === planet); if (w) then(w); else setPicking({ title, then }); };
  const edit = (item) => show({ edit: planet ? item : { ...item, ids: copiesOf([item]).map((g) => g.id) } });
  const openItem = (item, ev) => {
    if (chosen.length > 0 || isSelectClick(ev)) { ev.preventDefault(); sel.toggle(item.key, ev, order); }
    else if (!item.good.world_id) { ev.preventDefault(); edit(item); }
  };
  const openOn = (item) => (wid) => navigate(`/world/${wid}/resource/${goods.find((g) => g.world_id === wid && item.ids.includes(g.id)).id}`);

  const toggle = (
    <div className="mb-4 flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))', width: 'fit-content' }} role="group" aria-label="Economy section">
      {[['', 'Products', Coins], ['careers', 'Careers', Briefcase]].map(([k, label, Icon]) => {
        const on = careers === !!k;
        return (
          <button key={label} onClick={() => set({ section: k })} aria-pressed={on} className="flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition-colors"
            style={on ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        );
      })}
    </div>
  );
  if (careers) {
    return (
      <UniverseFrame lib={lib} tight>
        {toggle}
        <MultiversalCareers universes={universes} worlds={allWorlds} universeId={universe.id} lib={lib} />
      </UniverseFrame>
    );
  }

  const oneWorld = planet && planet !== 'none' ? planet : '';
  return (
    <UniverseFrame lib={lib} tight count={goods && plural(items.length, 'resource')} counts={goods && counts} scroll={list.scroll}
      tools={<Button onClick={() => onOne('Add a resource')(setAdding)} className="gap-2"><Plus className="h-4 w-4" /> Add Resource</Button>}>
      {toggle}
      <ResourceTabs active={tab} onChange={(t) => { setTab(t); setCategory('all'); }} />

      {!goods ? <FrameLoading /> : tab === 'chains' ? (
        oneWorld ? <ProductionDiagram worldId={oneWorld} goods={mine} /> : (
          <FrameEmpty icon={Workflow}>
            <p className="mb-4">Production chains are drawn one planet at a time. Choose the planet to see:</p>
            <PlanetPicks worlds={habitable} onPick={(w) => lib.setPlanet(w.id)} />
          </FrameEmpty>
        )
      ) : tab === 'food' || tab === 'magic' ? (
        <RecipePanel group={tab} universeId={universe.id} goods={goods} settlements={settlements} planetName={planet ? null : planetName}
          where={oneWorld ? { world_id: oneWorld } : { universe_id: universe.id, ...(planet === 'none' ? { world_id: '' } : {}) }}
          onNeedPlanet={onOne(tab === 'magic' ? 'New spell or potion' : 'New recipe')} />
      ) : (<>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'hsl(var(--muted-foreground))' }} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search resources..." className="w-64 rounded-lg border py-2 pl-9 pr-3 text-sm" style={field} />
          </div>
          <button onClick={() => setZa(!za)} className="rounded-lg border px-3 py-2 text-xs font-medium" style={field}>Sort: {za ? 'Z → A' : 'A → Z'}</button>
          <ResourceCategoryChips goods={mine} activeTab={tab} active={category} onChange={setCategory} />
        </div>
        {oneWorld && (
          <div className="mb-4 flex items-center gap-2">
            <MapPin className="h-4 w-4 opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }} />
            <select value={settlement} onChange={(e) => setSettlement(e.target.value)} aria-label="Settlement" className="rounded-lg border px-3 py-2 text-sm" style={field}>
              <option value="all">All Settlements</option>
              <option value="none">— Unassigned —</option>
              {settlements.filter((s) => s.world_id === oneWorld).map((s) => <option key={s.id} value={s.id}>{s.custom_category ? `[${s.custom_category}] ` : ''}{s.title}</option>)}
            </select>
          </div>
        )}

        <SelectionBar count={chosen.length} total={items.length} noun="resource" onSelectAll={() => sel.selectAll(order)} onClear={sel.clear}>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => show({ copyMany: chosen.map((i) => i.good), onDone: sel.clear })}><Copy className="h-3.5 w-3.5" /> Copy to a universe</Button>
          <Button size="sm" variant="destructive" className="gap-1.5" onClick={removeChosen}><Trash2 className="h-3.5 w-3.5" /> Remove</Button>
        </SelectionBar>

        {!items.length ? <FrameEmpty icon={Coins}>{mine.length ? 'No resources match.' : 'No resources here yet. Add one with Add Resource.'}</FrameEmpty> : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.shown.map((item) => {
              const { good } = item, places = item.worldIds.map((w) => ({ id: w, name: planetName(w) })).filter((p) => p.name);
              return (
                <ResourceCard key={item.key} good={good} to={good.world_id ? `/world/${good.world_id}/resource/${good.id}` : '#'} onClick={(ev) => openItem(item, ev)} selected={sel.has(item.key)}
                  box={<SelectBox checked={sel.has(item.key)} show={chosen.length > 0} onToggle={(ev) => sel.toggle(item.key, ev, order)} className="left-2 top-2" />}
                  settlement={item.ids.length === 1 ? towns.get(good.settlement_id) : null}
                  places={planet ? null : <PlanetChips places={places} onOpen={openOn(item)} className="mt-2" />}
                  corner={<>
                    <CardAction icon={Pencil} title={item.ids.length > 1 ? 'Edit resource (every planet’s copy)' : 'Edit resource'} onClick={() => edit(item)} />
                    <CardAction icon={Copy} title="Copy to another universe" onClick={() => show({ copy: good })} />
                    <CardAction icon={Trash2} title="Remove resource" danger onClick={() => show({ remove: copiesOf([item]), from: universe.name })} />
                  </>} />
              );
            })}
          </div>
        )}
        {list.more}
      </>)}

      {picking && <ChoosePlanet title={picking.title} worlds={habitable} onClose={() => setPicking(null)} onPick={(w) => { setPicking(null); picking.then(w); }} />}
      {adding && <TradeGoodEditor universeId={universe.id} worldId={adding.id} onClose={() => setAdding(null)} onSaved={load} />}
      {dialogs}
    </UniverseFrame>
  );
}
