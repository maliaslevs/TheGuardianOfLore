import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, BookMarked, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from '@/components/ui/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import RelationshipEditor from '@/components/RelationshipEditor';
import LoreCategorySelect from '@/components/lore/LoreCategorySelect';
import LoreFieldSelect from '@/components/lore/LoreFieldSelect';
import { splitValues, matchesFieldSource } from '@/lib/loreFieldOptions';
import { parseSections, serializeSections, sectionsToText, canBeLongText, htmlToSections } from '@/lib/longTextFields';
import LongTextSections from '@/components/lore/LongTextSections';
import useUniverseLanguages, { languageNames } from '@/hooks/useUniverseLanguages';
import useUniverseTradeGoods, { tradeGoodNames, tradeGoodsInOrder, currenciesInOrder } from '@/hooks/useUniverseTradeGoods';
import StructuredFieldsView from '@/components/lore/StructuredFieldsView';
import useUniverseCareers, { careersInOrder, careerHeading } from '@/hooks/useUniverseCareers';
import AutoGrowTextarea from '@/components/lore/AutoGrowTextarea';
import PlanetaryDateInput from '@/components/lore/PlanetaryDateInput';
import useLoreDateContext from '@/hooks/useLoreDateContext';
import { isDateField, parseLoreDate } from '@/lib/loreDates';
import { syncLoreTimelineEvent, syncLocationPins } from '@/lib/loreTimeline';
import LoreLinkPickers from '@/components/lore/LoreLinkPickers';
import { createMissingLinkedEntries } from '@/lib/loreAutoCreate';
import { spreadReligions } from '@/lib/universeReligions';
import { withTemplate, speciesKind, parseRemoved, withoutRemoved } from '@/lib/loreTemplates';
import { parsePlanetTemplates, withPlanetTemplate, planetFieldKind, parseFieldTypes, resolveFieldConfig, cardFields } from '@/lib/planetTemplates';
import { LORE_CARD_CATEGORIES, CATEGORY_PLURALS, sourceNames } from '@/lib/loreCategoryList';
import AddFieldDialog from '@/components/lore/AddFieldDialog';
import { propagateCardUpdate } from '@/lib/linkedLore';
import GalleryEditor from '@/components/gallery/GalleryEditor';
import { gallery } from '@/lib/imageLibrary';
import { parseCrop } from '@/lib/cardPicture';
import { eraTimeline } from '@/lib/eraOrder';
import { territoriesInEra, rootLandmass } from '@/lib/locationCards';
import { syncPlacesToCard } from '@/lib/placeSync';
import { IngredientEditor, parseIngredients } from '@/components/lore/RecipeIngredients';
import NameInput from '@/components/NameInput';

export const EDITOR_CATEGORIES = LORE_CARD_CATEGORIES;

const TITLE_GUIDE = {
  character: { label: 'Name', hint: 'e.g. Aria Stormwind' },
  location: { label: 'Place Name', hint: 'e.g. The Shattered Coast' },
  faction: { label: 'Faction Name', hint: 'e.g. The Iron Covenant' },
  artifact: { label: 'Artifact Name', hint: 'e.g. Blade of the First Dawn' },
  event: { label: 'Event Name', hint: 'e.g. The Fall of Valdris' },
  religion: { label: 'Religion Name', hint: 'e.g. The Church of the Twin Moons' },
  deity: { label: 'Deity Name', hint: 'e.g. Solmara, the Dawnmother' },
  species: { label: 'Common Name', hint: 'e.g. Highland Wyvern' },
  magic_system: { label: 'Magic System Name', hint: 'e.g. Runebinding' },
  recipe: { label: 'Dish Name', hint: 'e.g. Honeyed Oat Cakes' },
  spell: { label: 'Spell / Ritual Name', hint: 'e.g. Rite of the Silver Moon' },
  illness: { label: 'Illness Name', hint: 'e.g. The Grey Cough' },
  curse: { label: 'Curse Name', hint: 'e.g. The Sleepless Crown' },
  custom: { label: 'Title', hint: 'e.g. Name of this entry' },
};



export default function LoreEntryEditor({ entry, worldId, universeId, onSave, onClose, inline = false }) {
  const [title, setTitle] = useState(entry?.title || '');
  // History and events share one category ('event'); older 'history' entries convert on save.
  const [category, setCategory] = useState(entry?.category === 'history' ? 'event' : (entry?.category || 'character'));
  const [recipeIds, setRecipeIds] = useState(() => { try { return JSON.parse(entry?.linked_recipe_ids || '[]'); } catch { return []; } });
  const [pinIds, setPinIds] = useState(null);
  const [speciesSubtype, setSpeciesSubtype] = useState(entry?.species_subtype || 'animal');
  const [isSentient, setIsSentient] = useState(!!entry?.is_sentient);
  const [customCategory, setCustomCategory] = useState(entry?.custom_category || '');
  const [coverImage, setCoverImage] = useState(entry?.cover_image || '');
  // All of the card's pictures (the cover is one of them).
  const [pictures, setPictures] = useState(() => gallery(entry));
  const [coverCrop, setCoverCrop] = useState(() => parseCrop(entry?.cover_crop, entry?.cover_image));
  const [body, setBody] = useState(entry?.body || '');
  const bodyText = (() => { const d = document.createElement('div'); d.innerHTML = body || ''; return (d.textContent || '').trim() || (d.querySelector('img') ? '(pictures only)' : ''); })();
  const [citation, setCitation] = useState(entry?.citation || '');
  const [autoLink, setAutoLink] = useState(entry?.auto_link !== false);
  // Existing cards open their fields in View mode; new cards start in Edit.
  const [fieldMode, setFieldMode] = useState(entry?.id && !inline ? 'view' : 'edit');
  const [fields, setFields] = useState(() => {
    let existing = null;
    if (entry?.structured_fields) { try { existing = JSON.parse(entry.structured_fields); } catch {} }
    return withoutRemoved(withTemplate(entry?.category || 'character', existing || {}, { subtype: entry?.species_subtype || 'animal', sentient: !!entry?.is_sentient }), parseRemoved(entry?.removed_fields), existing);
  });
  // built-in fields taken off this card, so its template doesn't put them back
  const [removed, setRemoved] = useState(() => parseRemoved(entry?.removed_fields));
  // what the card had saved, before any template was laid over it
  const storedFields = React.useRef((() => { try { return JSON.parse(entry?.structured_fields || '{}') || {}; } catch { return {}; } })());
  const [ingredients, setIngredients] = useState(() => parseIngredients(entry?.ingredients));
  // fields added to this card as a dropdown of lore cards from a category
  const [fieldTypes, setFieldTypes] = useState(() => parseFieldTypes(entry?.field_types));
  const [relationships, setRelationships] = useState(() => {
    try { return JSON.parse(entry?.relationships) || []; } catch { return []; }
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [worldEntries, setWorldEntries] = useState([]);
  const [universeEntries, setUniverseEntries] = useState([]);
  const { planets, resolve } = useLoreDateContext(universeId, worldId);
  const languages = useUniverseLanguages(universeId);
  const tradeGoods = useUniverseTradeGoods(universeId);
  const careerData = useUniverseCareers(universeId);
  const { calendar, eras } = resolve(worldId);

  useEffect(() => {
    if (!worldId) return;
    fetchAll(base44.entities.LoreEntry, { world_id: worldId }, 'title').then(setWorldEntries);
  }, [worldId]);

  // Map Studio data for location cards: landmasses and kingdom borders.
  const [worldMaps, setWorldMaps] = useState([]);
  const [territories, setTerritories] = useState([]);
  useEffect(() => {
    if (!worldId || category !== 'location') return;
    Promise.all([
      base44.entities.WorldMap.filter({ world_id: worldId }),
      base44.entities.Territory.filter({ world_id: worldId }),
    ]).then(([m, t]) => { setWorldMaps(m); setTerritories(t); }).catch(() => {});
  }, [worldId, category]);

  // Suggestions span every planet, so a parent, leader or place can belong to another world.
  useEffect(() => {
    if (!universeId) return;
    fetchAll(base44.entities.LoreEntry, { universe_id: universeId }, 'title').then(setUniverseEntries);
  }, [universeId, worldId]);

  // Values typed into this field on any other card of the same category, so custom options carry over.
  const usedValues = (pool, key, multi) => pool
    .filter(e => e.category === category && e.id !== entry?.id)
    .flatMap(e => { try { const v = JSON.parse(e.structured_fields || '{}')[key]; return multi ? splitValues(v) : (v ? [String(v)] : []); } catch { return []; } });

  // The era a location card is set in: the era of its Founding Date, if it has one.
  const cardEra = () => {
    const era = parseLoreDate(fields['Founding Date'])?.era;
    if (!era) return '';
    return (eras || []).find(e => e.name === era || e.abbreviation === era)?.id || '';
  };
  const landmassOptions = () => {
    const timeline = eraTimeline((eras || []).filter(e => e.id));
    const eraId = cardEra();
    return worldMaps
      .filter(m => m.scale_type === 'world' || m.scale_type === 'continent')
      .filter(m => !eraId || timeline.landmassIn(m, eraId).present)
      .map(m => m.name).filter(Boolean);
  };
  const regionOptions = () => {
    const timeline = eraTimeline((eras || []).filter(e => e.id));
    // No era on the card: every kingdom from any era.
    const inEra = cardEra() ? territoriesInEra(territories, timeline.lookup(cardEra())) : territories;
    const continent = worldMaps.find(m => m.name === fields.Continent && (m.scale_type === 'world' || m.scale_type === 'continent'));
    const onContinent = continent ? inEra.filter(t => rootLandmass(worldMaps, t.map_id)?.id === continent.id) : inEra;
    const kingdomTypes = ['empire', 'kingdom', 'duchy', 'province', 'region'];
    const pool = universeEntries.length ? universeEntries : worldEntries;
    const cards = pool.filter(e => e.category === 'location' && e.id !== entry?.id && e.world_id === worldId).filter(e => {
      let f = {};
      try { f = JSON.parse(e.structured_fields || '{}'); } catch { /* ignore */ }
      return splitValues(f.Type).some(x => kingdomTypes.includes(x.toLowerCase())) && (!continent || f.Continent === continent.name);
    });
    // A kingdom's own card doesn't list itself as its region.
    return [...new Set([...onContinent.map(t => t.name), ...cards.map(e => e.title)].filter(n => n && n !== title))];
  };

  const fieldOptions = (cfg, key) => {
    if (cfg.landmasses) return landmassOptions();
    if (cfg.regions) return regionOptions();
    const pool = universeEntries.length ? universeEntries : worldEntries;
    if (cfg.presets) return [...new Set([...cfg.presets, ...usedValues(pool, key, cfg.multi)])];
    if (cfg.speciesRaces) {
      // Races offered are those set on whichever species this character belongs to.
      const chosen = splitValues(fields.Species);
      const races = pool.filter(e => e.category === 'species' && chosen.includes(e.title))
        .flatMap(e => { try { return splitValues(JSON.parse(e.structured_fields || '{}').Races); } catch { return []; } });
      return [...new Set(races)];
    }
    // a field drawing from the planets lists the universe's planets (this one first)
    const planetNames = (cfg.from || []).includes('planet')
      ? [...planets].sort((a, b) => (a.id === worldId ? -1 : b.id === worldId ? 1 : (a.name || '').localeCompare(b.name || ''))).map(p => p.name).filter(Boolean)
      : [];
    // a field drawing from the languages lists the universe's languages (this planet's first)
    const langNames = (cfg.from || []).includes('language') ? languageNames(languages, worldId) : [];
    // and one drawing from the economy lists its trade products (this planet's first)
    const goodNames = (cfg.from || []).includes('trade') ? tradeGoodNames(tradeGoods, worldId) : [];
    // and one drawing from the currencies lists those (this planet's first)
    const currencyNames = (cfg.from || []).includes('currency') ? currenciesInOrder(tradeGoods, worldId).map(g => g.name) : [];
    // and one drawing from the careers lists those (this planet's first, by job group)
    const careerNames = (cfg.from || []).includes('career') ? careersInOrder(careerData, worldId).map(c => c.name) : [];
    const titles = pool
      .filter(e => matchesFieldSource(cfg, e) && e.id !== entry?.id && e.title)
      .sort((a, b) => (a.world_id === worldId ? 0 : 1) - (b.world_id === worldId ? 0 : 1))
      .map(e => e.title);
    return [...new Set([...planetNames, ...langNames, ...goodNames, ...currencyNames, ...careerNames, ...titles, ...usedValues(pool, key, cfg.multi)])];
  };

  // The kind each option of a lore-card field is, for the dropdown's headings
  // and tabs: the card's category (species split into sentient, fauna and
  // flora; your own categories by name), or Planets.
  const kindLabel = (e) => {
    if (e.category === 'species') return e.species_subtype === 'plant' ? 'Flora' : e.is_sentient ? 'Sentient species' : 'Fauna';
    if (e.category === 'custom') return (e.custom_category || '').trim() || 'Other';
    const p = CATEGORY_PLURALS[e.category === 'history' ? 'event' : e.category] || e.category;
    return p.charAt(0).toUpperCase() + p.slice(1);
  };
  const fieldGroups = (cfg) => {
    if (!cfg?.from?.length) return null;
    const out = {};
    if (cfg.from.includes('planet')) planets.forEach(p => { if (p.name) out[p.name] = 'Planets'; });
    if (cfg.from.includes('language')) languages.forEach(l => { out[l.name] = 'Languages'; });
    if (cfg.from.includes('trade')) tradeGoodsInOrder(tradeGoods, worldId).forEach(g => { out[g.name] = g.world_id === worldId ? 'This planet’s goods' : 'Other goods'; });
    if (cfg.from.includes('currency')) currenciesInOrder(tradeGoods, worldId).forEach(g => { out[g.name] = g.world_id === worldId ? 'This planet’s currencies' : 'Other currencies'; });
    if (cfg.from.includes('career')) careersInOrder(careerData, worldId).forEach(c => { out[c.name] = careerHeading(careerData, c, worldId); });
    const pool = universeEntries.length ? universeEntries : worldEntries;
    pool.filter(e => e.title && matchesFieldSource(cfg, e)).forEach(e => { if (!out[e.title]) out[e.title] = kindLabel(e); });
    return out;
  };
  const speciesOpts = { subtype: speciesSubtype, sentient: isSentient };
  // The planet's own lore card templates (Settings › Lore Card Templates).
  const [planetTemplates, setPlanetTemplates] = useState(null);
  useEffect(() => {
    if (!worldId) return;
    base44.entities.World.get(worldId).then((w) => setPlanetTemplates(parsePlanetTemplates(w?.lore_templates))).catch(() => setPlanetTemplates({}));
  }, [worldId]);
  const templated = (cat, prev, custom = customCategory) => withPlanetTemplate(planetTemplates, cat, custom, prev, speciesOpts);
  // the kind of card the fields were last set up for
  const lastKind = React.useRef({ category, customCategory });
  useEffect(() => {
    // a new card keeps only what has been typed into it so far (not the
    // starting values every card of a kind begins with, like Status: Alive,
    // whether of this kind or the one it was before)
    const was = lastKind.current;
    lastKind.current = { category, customCategory };
    // another kind of card starts with all of that kind's fields
    const off = was.category === category ? removed : [];
    if (off !== removed && removed.length) setRemoved([]);
    setFields(prev => {
      // an existing card follows its planet's template as it is now (the
      // usual starting values it never had don't count as written on it)
      if (entry) {
        const usualStart = withTemplate(category, {}, speciesOpts);
        const mine = Object.fromEntries(Object.entries(prev).filter(([k, v]) => k in storedFields.current || v !== usualStart[k]));
        return withoutRemoved(cardFields(planetTemplates, category, customCategory, mine, speciesOpts), off, mine);
      }
      const startsOf = (cat, custom) => ({ ...withTemplate(cat, {}, speciesOpts), ...templated(cat, {}, custom) });
      const starts = startsOf(category, customCategory);
      const before = startsOf(was.category, was.customCategory);
      const typed = Object.entries(prev).filter(([k, v]) => String(v ?? '').trim() && !/^\{"sections":\[\{"title":"","text":""\}\]\}$/.test(v) && v !== starts[k] && v !== before[k]);
      return withoutRemoved(templated(category, Object.fromEntries(typed)), off, Object.fromEntries(typed));
    });
  }, [category, planetTemplates, category === 'custom' ? customCategory : '']); // eslint-disable-line
  // A dropdown for a field: the planet template's choices, else the built-in one.
  // A date field: named like one, set as one in the planet's template, or holding a date.
  const dateField = (key) => isDateField(key, fields[key]) || planetFieldKind(planetTemplates, category, customCategory, key, speciesKind(speciesSubtype, isSentient)) === 'date';
  const fieldCfg = (key) => resolveFieldConfig({ templates: planetTemplates, category, customCategory, field: key, speciesKind: speciesKind(speciesSubtype, isSentient), fieldTypes });
  // Changing a species between animal, plant and sentient swaps in that kind's fields
  // (keeping everything already written).
  useEffect(() => {
    if (category === 'species') setFields(prev => withoutRemoved(cardFields(planetTemplates, 'species', '', prev, speciesOpts), removed, prev));
  }, [speciesSubtype, isSentient]); // eslint-disable-line

  // A character always has a species: their body and its sizes come from its card. A new card needs one to be saved;
  // cards from before that only get a reminder.
  useEffect(() => { if (category === 'character' && !('Species' in fields)) setFields(prev => ({ Species: '', ...prev })); }, [category, fields]);
  const needed = (key) => category === 'character' && key === 'Species', noSpecies = category === 'character' && !splitValues(fields.Species).length, blocked = noSpecies && !entry?.id;

  const [addingField, setAddingField] = useState(false);
  const handleAddField = () => setAddingField(true);
  const submitNewField = (name, type) => {
    setRemoved(prev => prev.filter(k => k !== name));
    setFields(prev => ({ ...prev, [name]: prev[name] ?? '' }));
    setFieldTypes(prev => { const c = { ...prev }; if (type) c[name] = type; else delete c[name]; return c; });
    setAddingField(false);
  };

  const handleRemoveField = (key) => {
    setRemoved(prev => (prev.includes(key) ? prev : [...prev, key]));
    setFields(prev => { const c = { ...prev }; delete c[key]; return c; });
    setFieldTypes(prev => { const c = { ...prev }; delete c[key]; return c; });
  };
  // A field takes its new name when the person leaves the box. Two fields can't share a name.
  const handleRenameField = (key, typed) => {
    const name = typed.trim();
    if (!name || name === key) return false;
    if (name in fields) { toast({ title: `There is already a field called “${name}”`, description: `“${key}” kept its name, so nothing was mixed up.` }); return false; }
    const swap = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k === key ? name : k, v]));
    setRemoved(prev => [...prev.filter(k => k !== name && k !== key), key]);
    setFields(swap);
    setFieldTypes(swap);
    return true;
  };

  const handleFieldChange = (key, val) => {
    setFields(prev => ({ ...prev, [key]: val }));
  };


  const handleSave = async () => {
    if (!title.trim() || blocked) return;
    setSaving(true);
    const data = {
      world_id: worldId,
      universe_id: universeId,
      title,
      category,
      species_subtype: category === 'species' ? speciesSubtype : '',
      ingredients: ['recipe', 'spell'].includes(category) ? JSON.stringify(ingredients.filter(r => r.name?.trim())) : (entry?.ingredients || ''),
      is_sentient: category === 'species' ? isSentient : false,
      custom_category: category === 'custom' ? customCategory : '',
      cover_image: coverImage,
      // the framing only counts for the picture it was made for
      cover_crop: coverCrop && coverCrop.url === coverImage ? JSON.stringify(coverCrop) : '',
      gallery: JSON.stringify(pictures),
      structured_fields: JSON.stringify(fields),
      field_types: JSON.stringify(Object.fromEntries(Object.entries(fieldTypes).filter(([k]) => k in fields))),
      removed_fields: JSON.stringify(removed.filter(k => !(k in fields))),
      body,
      relationships: JSON.stringify(relationships.map(r => ({ entry_id: r.entry_id, type: r.type, note: r.note || '' }))),
      linked_recipe_ids: JSON.stringify(['magic_system', 'religion'].includes(category) ? recipeIds : []),
      citation,
      auto_link: autoLink,
      order: entry?.order || 0,
    };
    let savedEntry;
    try {
      savedEntry = entry?.id
        ? await base44.entities.LoreEntry.update(entry.id, data)
        : await base44.entities.LoreEntry.create(data);
    } catch (err) {
      console.error(err);
      toast({ title: 'Could not save this card', description: 'Please try again.', variant: 'destructive' });
      setSaving(false);
      return;
    }
    // The card itself is saved — follow-up syncing must never keep the panel open.
    try {
      await createMissingLinkedEntries({ category, fields, existingEntries: worldEntries, universeEntries, ownTitle: title, worldId, universeId, configFor: fieldCfg, planetNames: planets.map(p => p.name) });
      const sync = { entryId: savedEntry.id, title, calendar, universeId, worldId };
      if (category === 'character') await syncLoreTimelineEvent({ ...sync, kind: 'birth', dateStr: fields['Birth Date'] });
      if (category === 'event') await syncLoreTimelineEvent({ ...sync, kind: 'event', dateStr: fields['Date'] });
      if (category === 'location' && pinIds) await syncLocationPins(worldId, savedEntry.id, title, pinIds);
      // Its pins and borders (on every map, in every era) take its name.
      await syncPlacesToCard({ ...savedEntry, title, category }, entry?.title || title);
      // Keep every planet this card is linked to in step with these details.
      await propagateCardUpdate(savedEntry);
      // Religions (this card, or ones just made from its fields) go on every planet.
      await spreadReligions(universeId);
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
    toast({ title: 'Card saved' });
    if (onSave) onSave();
    if (onClose) onClose();
  };

  // Moves the old Body text into a long-text field (and its pictures into the gallery).
  const bodyFieldName = (() => { let n = 'Description', k = 2; while (fields[n] !== undefined && String(fields[n]).trim()) n = `Description ${k++}`; return n; })();
  const moveBodyToField = () => {
    const { sections, images } = htmlToSections(body);
    setFields((prev) => ({ ...prev, [bodyFieldName]: serializeSections(sections) }));
    if (images.length) setPictures((prev) => [...prev, ...images.filter((u) => !prev.some((p) => p.url === u)).map((url) => ({ url, caption: '' }))]);
    setBody('');
    toast({ title: `Moved into “${bodyFieldName}”`, description: 'Save the card to keep the change.' });
  };

  return (
    <div className={inline ? 'min-h-full' : 'fixed inset-0 z-50 flex justify-end'}>
      {!inline && <div className="absolute inset-0 bg-black/50" onClick={onClose} />}
      <div className={inline ? 'mx-auto flex min-h-full w-full max-w-3xl flex-col' : 'relative z-10 flex h-full w-full max-w-lg flex-col overflow-y-auto border-l shadow-2xl'}
        style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b px-6 py-4"
          style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>
            {entry?.id ? 'Edit Entry' : 'New Lore Entry'}
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex-1 space-y-5 p-6">
          <div>
            <Label>{(TITLE_GUIDE[category] || TITLE_GUIDE.custom).label}</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder={(TITLE_GUIDE[category] || TITLE_GUIDE.custom).hint} className="mt-1" />
          </div>

          <div>
            <Label>Category</Label>
            <LoreCategorySelect builtIns={EDITOR_CATEGORIES} category={category} customCategory={customCategory}
              onChange={(c, n) => { setCategory(c); setCustomCategory(n); }} />
          </div>

          {category === 'species' && (
            <div>
              <Label>Species Subtype</Label>
              <Select value={speciesSubtype} onValueChange={setSpeciesSubtype}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="animal">Animal / Fauna</SelectItem>
                  <SelectItem value="plant">Plant / Flora</SelectItem>
                </SelectContent>
              </Select>
              <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm" style={{ color: 'hsl(var(--foreground))' }}>
                <Checkbox checked={isSentient} onCheckedChange={(v) => setIsSentient(!!v)} />
                Sentient species
              </label>
            </div>
          )}

          <div>
            <Label>Pictures</Label>
            <p className="mb-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Add as many as you like. Every upload is also saved to your Images library for reuse on any card.
            </p>
            <GalleryEditor pictures={pictures} cover={coverImage}
              onChange={(list, c) => { setPictures(list); setCoverImage(c); }}
              crop={coverCrop} onCrop={setCoverCrop}
              meta={{ universe_id: universeId || '', world_id: worldId || '', ...(entry?.id ? { lore_entry_id: entry.id } : {}) }} />
          </div>

            {(category === 'recipe' || category === 'spell') && (
              <div>
                <Label>{category === 'spell' ? 'Components' : 'Ingredients'}</Label>
                <p className="mb-2 text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  {category === 'spell'
                    ? 'Pick reagents, herbs, jewels and other materials from this planet’s Resource Bank, grouped by type, or type a new one.'
                    : 'Pick from this planet’s food ingredients (Resource Bank), grouped by type, or type a new one.'}
                </p>
                <IngredientEditor worldId={worldId} rows={ingredients} onChange={setIngredients} kind={category === 'spell' ? 'spell' : 'food'} />
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <Label>Structured Fields</Label>
                  <p className="text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>For longer writing, add a field and tick Long. Attach documents on the card itself.</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex rounded-md border p-0.5 text-xs" style={{ borderColor: 'hsl(var(--border))' }}>
                    {[['view', 'View'], ['edit', 'Edit']].map(([m, l]) => (
                      <button key={m} type="button" onClick={() => setFieldMode(m)} className="rounded px-2 py-1"
                        style={fieldMode === m ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>{l}</button>
                    ))}
                  </div>
                  {fieldMode === 'edit' && <Button variant="outline" size="sm" onClick={handleAddField}><Plus className="mr-1 h-3 w-3" />Add Field</Button>}
                </div>
              </div>
              {fieldMode === 'view' ? <StructuredFieldsView fields={fields} calendar={calendar} resolve={resolve} category={category} fieldConfig={fieldCfg} planets={planets} languages={languages} tradeGoods={tradeGoods} careers={careerData}
                mentions={{ entries: universeEntries.length ? universeEntries : worldEntries, selfId: entry?.id, worldId }} /> : (
              <div className="space-y-2">
                {Object.entries(fields).map(([key, val]) => {
                  const sections = parseSections(val);
                  const plain = !dateField(key) && canBeLongText(category, key, !!fieldCfg(key));
                  return (
                  <div key={key} className="space-y-2">
                  <div className="flex items-start gap-2">
                    <div className="w-1/3 shrink-0">
                      {needed(key) ? <p className="pt-2 text-sm" style={{ color: 'hsl(var(--foreground))' }}>Species <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>(required)</span></p> : <NameInput name={key} label="Field name" onRename={(name) => handleRenameField(key, name)} />}
                      {fieldTypes[key] && <p className="mt-0.5 flex items-center gap-1 truncate text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }} title="This field's dropdown searches these lore cards"><Link2 className="h-3 w-3 shrink-0" /> From your {sourceNames(fieldTypes[key].from)}</p>}
                    </div>
                    {plain && (
                      <label title="Long text: split into titled text boxes" className="flex shrink-0 cursor-pointer items-center gap-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                        <Checkbox checked={!!sections} onCheckedChange={(on) => handleFieldChange(key, on
                          ? serializeSections([{ title: '', text: val || '' }])
                          : sectionsToText(sections || []))} />
                        Long
                      </label>
                    )}
                    {sections ? (
                      <div className="flex-1 text-xs italic" style={{ color: 'hsl(var(--muted-foreground))' }}>{sections.length} text box{sections.length === 1 ? '' : 'es'}</div>
                    ) : dateField(key) ? (
                      <PlanetaryDateInput value={val} onChange={v => handleFieldChange(key, v)} calendar={calendar} worldId={worldId} eras={eras} planets={planets} resolve={resolve} />
                    ) : fieldCfg(key) ? (
                      <LoreFieldSelect value={val} onChange={v => handleFieldChange(key, v)}
                        multi={fieldCfg(key).multi} options={fieldOptions(fieldCfg(key), key)} groups={fieldGroups(fieldCfg(key))} />
                    ) : (
                      <AutoGrowTextarea value={val} onChange={e => handleFieldChange(key, e.target.value)} className="flex-1" />
                    )}
                    {needed(key) ? <span className="w-9 shrink-0" /> : <Button variant="ghost" size="icon" onClick={() => handleRemoveField(key)}><Trash2 className="h-4 w-4" /></Button>}
                  </div>
                  {needed(key) && noSpecies && <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Choose their species, or type a new one. It gives them their body in 3D and how small or large they can be.</p>}
                  {sections && <LongTextSections sections={sections} onChange={s => handleFieldChange(key, serializeSections(s))} />}
                  </div>
                  );
                })}
              </div>
              )}
            </div>

          <LoreLinkPickers category={category} worldId={worldId} entryId={entry?.id}
            recipeIds={recipeIds} onRecipeIds={setRecipeIds} pinIds={pinIds} onPinIds={setPinIds} />

          <div>
            <RelationshipEditor
              worldId={worldId}
              universeId={universeId}
              currentEntryId={entry?.id}
              currentEntry={entry?.id ? { ...entry, title } : null}
              category={category}
              value={relationships}
              onChange={setRelationships}
            />
          </div>

          {/* The old Body box is retired: longer writing goes in long-text fields
              (Add Field, then tick Long) or in PDFs attached to the card. A card that
              still has body text can move it into a long-text field in one click. */}
          {bodyText && (
            <div className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
              <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>This card has text in the old Body box</p>
              <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                The Body box has been replaced by long-text fields and attached PDFs. Move this text into a long-text field to keep editing it (its headings become section titles, and any pictures go to the card's gallery). Until then it still shows on the card.
              </p>
              <p className="mt-2 line-clamp-3 text-xs italic" style={{ color: 'hsl(var(--muted-foreground))' }}>{bodyText}</p>
              <Button type="button" size="sm" className="mt-2" onClick={moveBodyToField}>Move it into a “{bodyFieldName}” field</Button>
            </div>
          )}

          <div>
            <Label className="flex items-center gap-1.5"><BookMarked className="h-3.5 w-3.5" /> Citation / Source</Label>
            <Textarea
              value={citation}
              onChange={e => setCitation(e.target.value)}
              placeholder="e.g. The Silmarillion, Ch. 4 — J.R.R. Tolkien"
              className="mt-1"
              rows={2}
            />
            <p className="mt-1 text-xs opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Reference the original book, document, or source this lore is derived from.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
            <div>
              <Label className="flex items-center gap-1.5"><Link2 className="h-3.5 w-3.5" /> Auto-link references</Label>
              <p className="mt-0.5 text-xs opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Detect mentions of other entries and link to their cards automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAutoLink(v => !v)}
              className="relative h-6 w-11 shrink-0 rounded-full transition-colors"
              style={{ background: autoLink ? 'hsl(var(--primary))' : 'hsl(var(--muted))' }}
            >
              <span
                className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform"
                style={{ left: autoLink ? '22px' : '2px' }}
              />
            </button>
          </div>
        </div>

        <div className="sticky bottom-0 flex justify-end gap-2 border-t px-6 py-4"
          style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          {noSpecies && <p className="mr-auto self-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{blocked ? 'Choose a species to save this character.' : 'This character has no species yet.'}</p>}
          <Button onClick={handleSave} disabled={saving || !title.trim() || blocked}>{saving ? 'Saving...' : 'Save Entry'}</Button>
        </div>
      </div>
      {addingField && (
        <AddFieldDialog onSubmit={submitNewField} onCancel={() => setAddingField(false)} entries={universeEntries.length ? universeEntries : worldEntries} />
      )}
    </div>
  );
}