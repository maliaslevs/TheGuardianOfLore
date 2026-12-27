import React, { useRef, useEffect, useState, useCallback } from 'react';
import CardThumb from '@/components/lore/CardThumb';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Link2, Unlink, Eye, Trash2, Plus, X, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import SubMapLinker from '@/components/SubMapLinker';
import PinStyleEditor from '@/components/map/PinStyleEditor';
import EraRangeFields from '@/components/map/EraRangeFields';
import LandformGlyph from '@/components/map/LandformGlyph';
import { LANDFORMS, landformById, withLandformState } from '@/lib/landforms';
import { isPlaceCard, isDefaultLabel } from '@/lib/placeSync';

export default function LorePinEditor({ pin, worldId, maps = [], eras = [], eraId = '', eraName = '', cardRange = null, landformState = null, onUpdatePin, onDeletePin, onViewEntry, onCreateNew, onCreateSubMap, onCreateFloorplan, onOpenMap, onClose }) {
  const [label, setLabel] = useState(pin?.label || '');
  const [linkedEntry, setLinkedEntry] = useState(null);
  const [entries, setEntries] = useState([]);
  const [search, setSearch] = useState('');
  const [showLinker, setShowLinker] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLabel(pin?.label || '');
    loadEntries();
  }, [pin?.id, pin?.label, pin?.lore_entry_id]); // also after a card rename


  const loadEntries = async () => {
    try {
      const all = await base44.entities.LoreEntry.filter({ world_id: worldId }, '-created_date');
      setEntries(all);
      if (pin?.lore_entry_id) {
        const linked = all.find(e => e.id === pin.lore_entry_id);
        setLinkedEntry(linked || null);
      } else {
        setLinkedEntry(null);
      }
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const handleSaveLabel = () => {
    if (label === (pin.label || '')) return;
    onUpdatePin(pin.id, { label });
  };

  const handleLink = async (entry) => {
    // A pin linked to a place takes its name; to another card, it keeps its own.
    await onUpdatePin(pin.id, { lore_entry_id: entry.id, label: isPlaceCard(entry) || isDefaultLabel(pin) ? entry.title : pin.label });
    setLinkedEntry(entry);
    setShowLinker(false);
  };

  const handleUnlink = async () => {
    await onUpdatePin(pin.id, { lore_entry_id: '' });
    setLinkedEntry(null);
  };

  const filtered = entries.filter(e => !search || e.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-80 border-l shadow-2xl flex flex-col"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
      <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
        <h3 className="font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{pin.landform ? `${landformById(pin.landform)?.name || 'Landform'} Settings` : 'Pin Settings'}</h3>
        <Button variant="ghost" size="icon" onClick={onClose}><X className="h-4 w-4" /></Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div>
          <label className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Label</label>
          <Input value={label} onChange={e => setLabel(e.target.value)} onBlur={handleSaveLabel}
            placeholder="Pin label..." className="mt-1" />
        </div>

        {pin.portal_to && <PortalSection pocketId={pin.portal_to} />}

        {pin.landform && (() => {
          const lf = landformById(pin.landform);
          const lab = { color: 'hsl(var(--muted-foreground))' };
          const sel = 'mt-1 w-full rounded-md border bg-transparent px-2 py-1.5 text-sm';
          const selStyle = { borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))', background: 'hsl(var(--background))' };
          return (
            <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
              <div className="flex items-center gap-3">
                <LandformGlyph type={pin.landform} state={landformState} size={40} />
                <div className="min-w-0 flex-1">
                  <label className="text-xs font-medium uppercase tracking-wider" style={lab}>Landform</label>
                  <select value={pin.landform} onChange={(e) => onUpdatePin(pin.id, { landform: e.target.value, landform_states: '' })} className={sel} style={selStyle}>
                    {LANDFORMS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
              </div>
              {lf?.states && (
                <div>
                  <label className="text-xs font-medium uppercase tracking-wider" style={lab}>State in {eraId ? eraName : 'the Base map'}</label>
                  <select value={landformState || lf.defaultState} onChange={(e) => onUpdatePin(pin.id, { landform_states: withLandformState(pin, eraId, e.target.value) })} className={sel} style={selStyle}>
                    {lf.states.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
                  </select>
                  <p className="mt-1 text-[11px]" style={lab}>Carries on into later eras until you change it there.</p>
                </div>
              )}
              <button className="text-xs underline" style={lab} onClick={() => onUpdatePin(pin.id, { landform: '', landform_states: '' })}>Turn into an ordinary pin</button>
            </div>
          );
        })()}

        <PinStyleEditor pin={pin} onUpdatePin={onUpdatePin} />

        {eras.length > 0 && (cardRange ? (
          // The linked card's Founding Date and Fall Date decide when the pin shows.
          <div className="rounded-lg border p-3 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
            <p className="font-medium uppercase tracking-wider">On the map</p>
            <p className="mt-1" style={{ color: 'hsl(var(--foreground))' }}>
              {cardRange.from ? `From ${eras.find((e) => e.id === cardRange.from)?.name || 'its founding era'}` : 'From the Base map'}
              {cardRange.until ? ` until ${eras.find((e) => e.id === cardRange.until)?.name || 'its fall'}` : ' on'}
            </p>
            <p className="mt-1">Set by the lore card&apos;s Founding Date and Fall Date. Change them on the card.</p>
          </div>
        ) : (
          <EraRangeFields eras={eras} fromId={pin.founded_era_id} untilId={pin.until_era_id}
            fromLabel="Founded in" untilLabel="Gone from"
            hint="The pin only shows on the map in these eras, and not on the Base map if it's founded in one. Giving its lore card a Founding Date and Fall Date sets this instead."
            onChange={({ from, until }) => onUpdatePin(pin.id, { founded_era_id: from, until_era_id: until })} />
        ))}

        <SubMapLinker
          pin={pin}
          maps={maps}
          onCreateSubMap={onCreateSubMap}
          onCreateFloorplan={onCreateFloorplan}
          onOpenMap={onOpenMap}
          onUpdatePin={onUpdatePin}
        />

        <div>
          <label className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Linked Lore Entry</label>
          {linkedEntry ? (
            <div className="mt-2 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
              <CardThumb entry={linkedEntry} className="mb-2 h-24 w-full rounded" />
              <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                {linkedEntry.custom_category || linkedEntry.category}
              </span>
              <h4 className="mt-1 font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{linkedEntry.title}</h4>
              <div className="mt-2 flex gap-1">
                <Button size="sm" variant="outline" onClick={() => onViewEntry(linkedEntry)} className="gap-1 flex-1">
                  <Eye className="h-3 w-3" /> View
                </Button>
                <Button size="sm" variant="outline" onClick={handleUnlink} className="gap-1 text-red-500">
                  <Unlink className="h-3 w-3" /> Unlink
                </Button>
              </div>
            </div>
          ) : loading ? (
            <div className="mt-2 h-16 rounded-lg animate-pulse" style={{ background: 'hsl(var(--muted))' }} />
          ) : (
            <div className="mt-2 space-y-2">
              {!showLinker ? (
                <>
                  <Button variant="outline" size="sm" onClick={() => setShowLinker(true)} className="w-full gap-1">
                    <Link2 className="h-3 w-3" /> Link Existing Entry
                  </Button>
                  <Button variant="outline" size="sm" onClick={onCreateNew} className="w-full gap-1">
                    <Plus className="h-3 w-3" /> Create New Entry
                  </Button>
                </>
              ) : (
                <div className="rounded-lg border" style={{ borderColor: 'hsl(var(--border))' }}>
                  <div className="relative border-b" style={{ borderColor: 'hsl(var(--border))' }}>
                    <Search className="absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 opacity-40" />
                    <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search entries..." className="border-0 pl-7 text-sm" />
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {filtered.length === 0 ? (
                      <p className="p-3 text-xs text-center" style={{ color: 'hsl(var(--muted-foreground))' }}>No entries found</p>
                    ) : filtered.map(e => (
                      <button key={e.id} onClick={() => handleLink(e)}
                        className="flex w-full items-center gap-2 border-b px-3 py-2 text-left hover:bg-[hsl(var(--muted))]"
                        style={{ borderColor: 'hsl(var(--border))' }}>
                        <CardThumb entry={e} className="h-8 w-8 rounded" />
                        <div>
                          <p className="text-sm font-medium" style={{ color: 'hsl(var(--card-foreground))' }}>{e.title}</p>
                          <span className="text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{e.category}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pt-4 border-t" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" size="sm" onClick={() => onDeletePin(pin)} className="w-full gap-1 text-red-500">
            <Trash2 className="h-3 w-3" /> Delete Pin
          </Button>
        </div>
      </div>
    </div>
  );
}
// A portal pin: the pocket universe it leads to, and the way through.
function PortalSection({ pocketId }) {
  const navigate = useNavigate();
  const [pocket, setPocket] = useState(null);
  useEffect(() => { base44.entities.World.get(pocketId).then(setPocket).catch(() => setPocket(null)); }, [pocketId]);
  return (
    <div className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
      <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Portal</p>
      <p className="mt-0.5 text-sm" style={{ color: 'hsl(var(--foreground))' }}>
        Leads to <b>{pocket?.name || 'a pocket universe'}</b>. It shows in this planet&rsquo;s Lore Library while a portal to it is on one of its maps.
      </p>
      <button onClick={() => navigate(`/world/${pocketId}/map`)} className="mt-2 w-full rounded-md px-3 py-1.5 text-xs font-medium"
        style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
        Go through: open {pocket?.name || 'it'}
      </button>
    </div>
  );
}
