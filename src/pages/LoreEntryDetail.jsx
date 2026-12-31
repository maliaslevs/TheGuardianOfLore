import LoadingTale from '@/components/LoadingTale';
import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import { Globe2, Pencil, Trash2, BookMarked, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import LoreEntryEditor from '@/components/LoreEntryEditor';
import AutoLinkedBody from '@/components/AutoLinkedBody';
import { useTheme } from '@/lib/ThemeContext';
import { applyUniverseTheme, applyWorldTheme } from '@/lib/applyWorldTheme';
import { getTypeInfo } from '@/lib/relationshipTypes';
import useWorldCalendar from '@/hooks/useWorldCalendar';
import useLoreDateContext from '@/hooks/useLoreDateContext';
import useLoreExtraLinks from '@/hooks/useLoreExtraLinks';
import LoreExtraLinkRows from '@/components/lore/LoreExtraLinkRows';
import IncomingLinkRows from '@/components/lore/IncomingLinkRows';
import StructuredFieldsView from '@/components/lore/StructuredFieldsView';
import useUniverseCareers from '@/hooks/useUniverseCareers';
import useUniverseLanguages from '@/hooks/useUniverseLanguages';
import useUniverseTradeGoods from '@/hooks/useUniverseTradeGoods';
import { IngredientList, parseIngredients } from '@/components/lore/RecipeIngredients';
import SpeciesProducts from '@/components/lore/SpeciesProducts';
import SpeciesBody from '@/components/species/SpeciesBody';
import { findIncomingLinks } from '@/lib/incomingLoreLinks';
import CharacterAppearanceSection from '@/components/character/CharacterAppearanceSection';
import ImmediateFamilyTree from '@/components/character/ImmediateFamilyTree';
import { speciesKind, parseRemoved, withoutRemoved } from '@/lib/loreTemplates';
import { parsePlanetTemplates, parseFieldTypes, resolveFieldConfig, cardFields } from '@/lib/planetTemplates';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import GalleryView from '@/components/gallery/GalleryView';
import LinkedDocuments from '@/components/documents/LinkedDocuments';
import { gallery } from '@/lib/imageLibrary';
import { cardPicture } from '@/lib/cardPicture';
import CardThumb from '@/components/lore/CardThumb';
import { findMentionsOf } from '@/lib/mentions';
import { confirmDialog } from '@/lib/dialogs';
import { deleteLoreCards, mapPresence } from '@/lib/loreDelete';
import CharacterChat from '@/components/ai/CharacterChat';
import ShareCardsDialog from '@/components/community/ShareCardsDialog';
import { useAIExtra } from '@/lib/aiSettings';
import useLocationGeo from '@/hooks/useLocationGeo';
import LocationMaps from '@/components/location/LocationMaps';
import LocationTradeGoods from '@/components/location/LocationTradeGoods';
import PriceTable from '@/components/economy/PriceTable';

export default function LoreEntryDetail() {
  const { id, entryId } = useParams();
  const [world, setWorld] = useState(null);
  const calendar = useWorldCalendar(world?.id, world?.universe_id);
  const { resolve, planets } = useLoreDateContext(world?.universe_id, world?.id);
  const languages = useUniverseLanguages(world?.universe_id);
  const tradeGoods = useUniverseTradeGoods(world?.universe_id);
  const careerData = useUniverseCareers(world?.universe_id);
  const [universe, setUniverse] = useState(null);
  const [entry, setEntry] = useState(null);
  const extraLinks = useLoreExtraLinks(entry, calendar);
  const isLocation = entry?.category === 'location';
  const canChat = useAIExtra('character_chat');
  const locationGeo = useLocationGeo(isLocation ? entry : null);
  const [related, setRelated] = useState([]);
  const [worlds, setWorlds] = useState([]);
  const [allEntries, setAllEntries] = useState([]);
  const [universeEvents, setUniverseEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(() => new URLSearchParams(window.location.search).has('edit')); // (a book in a room opens its editor straight away)
  const [sharing, setSharing] = useState(false);
  const navigate = useNavigate();
  usePageLabel(entry?.title);
  const { setThemeName, setCustomAccent } = useTheme();
  const themeApi = useTheme();

  useEffect(() => {
    loadData();
  }, [entryId]);

  const loadData = async () => {
    try {
      const e = await base44.entities.LoreEntry.get(entryId);
      setEntry(e);
      const w = await base44.entities.World.get(e.world_id).catch(() => null); // its planet may have been deleted
      setWorld(w);
      const u = await base44.entities.Universe.get(e.universe_id);
      setUniverse(u);
      if (w) applyWorldTheme(themeApi, w, u); else applyUniverseTheme(themeApi, u);

      const all = await base44.entities.LoreEntry.filter({ universe_id: e.universe_id }, 'title', 5000);
      setAllEntries(all);
      setWorlds(await base44.entities.World.filter({ universe_id: e.universe_id }));
      base44.entities.TimelineEvent.filter({ universe_id: e.universe_id }).then(setUniverseEvents).catch(() => setUniverseEvents([]));

      if (e.relationships) {
        try {
          const parsed = JSON.parse(e.relationships);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const enriched = parsed.map(rel => ({
              ...rel,
              entry: all.find(a => a.id === rel.entry_id),
            })).filter(rel => rel.entry);
            setRelated(enriched);
          }
        } catch {}
      }
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const handleToggleAutoLink = async (enabled) => {
    try {
      const updated = await base44.entities.LoreEntry.update(entry.id, { auto_link: enabled });
      setEntry(updated);
    } catch (err) { console.error(err); }
  };

  const handleExcludeEntry = async (entryId) => {
    let current = [];
    try { current = JSON.parse(entry?.link_exclusions) || []; } catch {}
    const next = [...new Set([...current, entryId])];
    try {
      const updated = await base44.entities.LoreEntry.update(entry.id, { link_exclusions: JSON.stringify(next) });
      setEntry(updated);
    } catch (err) { console.error(err); }
  };

  const handleDelete = async () => {
    const { pins, borders } = await mapPresence([entryId]);
    const onMap = [pins && `${pins} map pin${pins === 1 ? '' : 's'}`, borders && `${borders} kingdom border${borders === 1 ? '' : 's'}`].filter(Boolean).join(' and ');
    if (!(await confirmDialog({
      title: `Delete “${entry?.title || 'this card'}”?`,
      message: `This lore card is deleted${onMap ? `, and its ${onMap} are removed from every map and era` : ''}. It's also taken off any boards. This can't be undone.`,
      danger: true,
    }))) return;
    await deleteLoreCards([entry || { id: entryId }]);
    window.history.back();
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingTale />
      </div>
    );
  }

  const incoming = findIncomingLinks(entry, allEntries, entry?.world_id, related.map(r => r.entry_id));
  // Cards and timeline events that mention this card by name (or alias).
  const mentionedIn = entry ? findMentionsOf(entry, allEntries, universeEvents, entry.world_id) : { cards: [], events: [] };
  // A recipe's ingredient added from its page, saved at once.
  const addIngredient = async (row) => {
    const ingredients = JSON.stringify([...parseIngredients(entry.ingredients), row]);
    setEntry((e) => ({ ...e, ingredients }));
    try { await base44.entities.LoreEntry.update(entry.id, { ingredients }); } catch (err) { console.error(err); }
  };
  const planetTemplates = parsePlanetTemplates(world?.lore_templates);
  const cardFieldTypes = parseFieldTypes(entry?.field_types);
  const fieldConfig = (k) => resolveFieldConfig({ templates: planetTemplates, category: entry?.category, customCategory: entry?.custom_category, field: k,
    speciesKind: speciesKind(entry?.species_subtype || 'animal', !!entry?.is_sentient), fieldTypes: cardFieldTypes });
  // laid out by the planet's lore card template as it is now
  const storedFields = (() => { try { return JSON.parse(entry?.structured_fields || '{}') || {}; } catch { return {}; } })();
  const fields = withoutRemoved(cardFields(planetTemplates, entry?.category, entry?.custom_category, storedFields, { subtype: entry?.species_subtype || 'animal', sentient: !!entry?.is_sentient }), parseRemoved(entry?.removed_fields), storedFields);

  return (
    <div className="flex h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 px-5 py-5 border-b" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
        </Link>
        <div className="p-4">
          <BackLink fallback={world || !entry ? `/world/${id}/lore` : `/universe/${entry.universe_id}/library`} fallbackLabel="Lore Library" />
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="flex-1 ml-60 overflow-y-auto">
        {showEditor ? (
          <LoreEntryEditor inline entry={entry} worldId={id} universeId={world?.universe_id}
            onClose={() => setShowEditor(false)}
            onSave={() => { setShowEditor(false); loadData(); }} />
        ) : (
        <div className="mx-auto max-w-3xl p-8">
          {gallery(entry).length > 0 ? (
            <div className="mb-6">
              <GalleryView pictures={gallery(entry)} cover={entry.cover_image} title={entry.title} />
            </div>
          ) : entry?.category !== 'species' && cardPicture(entry) && (
            // a character without a picture: the default figure for their pronouns
            <div className="mb-6 overflow-hidden rounded-xl" style={{ background: 'hsl(var(--muted))' }} title="A stand-in picture: add your own when editing the card">
              <img src={cardPicture(entry)} alt="" className="mx-auto h-64 object-contain" />
            </div>
          )}

          <div className="mb-6 flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full px-3 py-1 text-xs font-medium capitalize" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                  {entry?.custom_category || entry?.category}
                </span>
                {entry?.species_subtype && (
                  <span className="rounded-full px-3 py-1 text-xs font-medium capitalize" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                    {entry.species_subtype === 'plant' ? 'Plant / Flora' : 'Animal / Fauna'}
                  </span>
                )}
              </div>
              <h1 className="mt-3 text-4xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>{entry?.title}</h1>
              {entry?.category === 'character' && fields.Aliases && (
                <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Also known as {fields.Aliases}</p>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {canChat && (entry?.category === 'character' || entry?.category === 'deity') && <CharacterChat key={entry.id} entry={entry} allEntries={allEntries} worldName={world?.name} />}
              <Button variant="outline" size="sm" onClick={() => setShowEditor(true)} className="gap-1">
                <Pencil className="h-3 w-3" /> Edit
              </Button>
              <Button variant="outline" size="sm" onClick={() => setSharing(true)} className="gap-1" title="Give this card to other people">
                <Users className="h-3 w-3" /> Share
              </Button>
              <Button variant="outline" size="sm" onClick={handleDelete} className="text-red-500 gap-1">
                <Trash2 className="h-3 w-3" /> Delete
              </Button>
            </div>
          </div>

          {entry?.category === 'character' && <CharacterAppearanceSection key={`look:${entry.id}`} entry={entry} onSaved={setEntry} />}
          {entry?.category === 'species' && <SpeciesBody key={`body:${entry.id}`} entry={entry} planet={world?.name} onSaved={setEntry} />}
          {entry?.category === 'character' && <ImmediateFamilyTree entry={entry} allEntries={allEntries} />}

          {isLocation && <LocationMaps entry={entry} allEntries={allEntries} geoState={locationGeo} />}
          {isLocation && <LocationTradeGoods entry={entry} allEntries={allEntries} geo={locationGeo.geo} />}
          {(isLocation || entry?.category === 'faction') && entry?.world_id && (
            <PriceTable key={`prices:${entry.id}`} worldId={entry.world_id} universeId={world?.universe_id || entry.universe_id} region={entry} partOfIds={locationGeo.geo?.partOf || []} />
          )}

          {entry?.category === 'species' && <div className="mb-6"><SpeciesProducts entryId={entry.id} worldId={entry.world_id} entry={entry} /></div>}
          {(entry?.category === 'recipe' || entry?.category === 'spell') && (
            <div className="mb-6"><IngredientList rows={parseIngredients(entry.ingredients)} worldId={entry.world_id} kind={entry.category === 'spell' ? 'spell' : 'food'} onAdd={addIngredient} /></div>
          )}
          {Object.keys(fields).length > 0 && (
            <div className="mb-8">
              <StructuredFieldsView fields={fields} calendar={calendar} resolve={resolve} category={entry?.category} fieldConfig={fieldConfig} planets={planets} languages={languages} tradeGoods={tradeGoods} careers={careerData}
                mentions={{ entries: allEntries, selfId: entry?.id, worldId: entry?.world_id }} />
            </div>
          )}
          {entry?.body && (
            <AutoLinkedBody
              entry={entry}
              allEntries={allEntries}
              onToggleAutoLink={handleToggleAutoLink}
              onExcludeEntry={handleExcludeEntry}
              onNavigateEntry={(entryId, worldId) => navigate(`/world/${worldId}/lore/${entryId}`)}
            />
          )}

          {entry?.citation && (
            <div className="mt-8 flex items-start gap-2 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
              <BookMarked className="mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: 'hsl(var(--muted-foreground))' }} />
              <div>
                <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Citation</span>
                <p className="mt-0.5 text-sm italic" style={{ color: 'hsl(var(--foreground))' }}>{entry.citation}</p>
              </div>
            </div>
          )}

          {(related.length > 0 || extraLinks.length > 0 || incoming.length > 0) && (
            <div className="mt-8">
              <h2 className="mb-3 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>Linked Entries</h2>
              <div className="space-y-2">
                {related.map((rel, idx) => {
                  const info = getTypeInfo(rel.type, entry?.category);
                  const r = rel.entry;
                  if (!r) return null;
                  const isCrossWorld = r.world_id !== entry.world_id;
                  return (
                    <Link key={idx} to={`/world/${r.world_id}/lore/${r.id}`} className="flex items-center gap-3 rounded-lg border p-3 hover:bg-[hsl(var(--muted))] transition-colors" style={{ borderColor: 'hsl(var(--border))' }}>
                      <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ background: info.color }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>{info.label}</span>
                          <h4 className="font-medium truncate" style={{ color: 'hsl(var(--foreground))' }}>{r.title}</h4>
                          {isCrossWorld && (
                            <span className="text-[10px] rounded-full px-1.5 py-0.5" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                              {worlds.find(w => w.id === r.world_id)?.name || 'Other planet'}
                            </span>
                          )}
                        </div>
                        {rel.note && <p className="text-xs italic mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>{rel.note}</p>}
                      </div>
                      <CardThumb entry={r} className="h-10 w-10 rounded-lg" />
                      <span className="text-xs capitalize rounded-full px-2 py-0.5 flex-shrink-0" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{r.category}</span>
                    </Link>
                  );
                })}
                <LoreExtraLinkRows rows={extraLinks} />
                <IncomingLinkRows rows={incoming} worldId={entry?.world_id} worlds={worlds} />
              </div>
            </div>
          )}

          {entry && (
            <LinkedDocuments key={entry.id} className="mt-8" targetType="lore" targetId={entry.id} worldId={entry.world_id} universeId={entry.universe_id} />
          )}

          {(mentionedIn.cards.length > 0 || mentionedIn.events.length > 0) && (
            <div className="mt-8">
              <h2 className="mb-1 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>Mentioned in</h2>
              <p className="mb-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Cards and timeline events that mention {entry.title} by name.
              </p>
              <div className="space-y-2">
                {mentionedIn.cards.map(({ entry: c, snippet }) => (
                  <Link key={c.id} to={`/world/${c.world_id}/lore/${c.id}`} className="block rounded-lg border p-3 transition-colors hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
                    <div className="flex items-center gap-2">
                      <h4 className="truncate font-medium" style={{ color: 'hsl(var(--foreground))' }}>{c.title}</h4>
                      <span className="rounded-full px-2 py-0.5 text-[10px] capitalize" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{c.custom_category || c.category}</span>
                      {c.world_id !== entry.world_id && (
                        <span className="rounded-full px-1.5 py-0.5 text-[10px]" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>{worlds.find(w => w.id === c.world_id)?.name || 'Other planet'}</span>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs italic" style={{ color: 'hsl(var(--muted-foreground))' }}>{snippet}</p>
                  </Link>
                ))}
                {mentionedIn.events.map(({ event: ev, snippet }) => (
                  <Link key={ev.id} to={ev.world_id ? `/world/${ev.world_id}/timeline` : `/universe/${ev.universe_id}/timeline`}
                    className="block rounded-lg border p-3 transition-colors hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
                    <div className="flex items-center gap-2">
                      <h4 className="truncate font-medium" style={{ color: 'hsl(var(--foreground))' }}>{ev.title || 'Event'}</h4>
                      <span className="rounded-full px-2 py-0.5 text-[10px]" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>Timeline event</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs italic" style={{ color: 'hsl(var(--muted-foreground))' }}>{snippet}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
        )}
      </main>
      {sharing && <ShareCardsDialog entries={[entry]} onClose={() => setSharing(false)} />}
    </div>
  );
}