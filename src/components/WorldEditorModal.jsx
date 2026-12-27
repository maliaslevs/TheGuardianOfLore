import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Image as ImageIcon, Sun, Moon, Globe2, Circle, Mountain, BookOpen, Sparkles, Zap, Cloud, Radio, Orbit, Cpu, Trash2, Disc, Map as MapIcon, Clock, LayoutTemplate, Coins, ArrowLeftRight, ClipboardList, Dice5 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SliderInput from '@/components/SliderInput';
import BodyTypeDropdown from '@/components/BodyTypeDropdown';
import PlanetStyleEditor from '@/components/universe/PlanetStyleEditor';
import { STYLE_TYPES } from '@/lib/planetStyle';
import { CAN_ORBIT } from '@/lib/orbitRules';
import { canHaveColour, canHaveRing, canHoldCivilization } from '@/lib/bodyRules';
import { moveSatellites, satellitesOf } from '@/lib/moveBody';
import { lockedNote } from '@/lib/evolutionDefaults';
import { generateBodyName } from '@/lib/bodyNameGenerator';
import { buildRegistryNames } from '@/lib/registryNames';
import { findSystemCenter } from '@/lib/systemCenter';
import { syncSystemNames } from '@/lib/systemNames';
import { confirmDeletePlanet, deletePlanet } from '@/lib/deletePlanet';
import { toast } from '@/components/ui/use-toast';
import { base44 } from '@/api/base44Client';
import { syncPlanetaryCalendarFromWorld } from '@/lib/calendarSync';
import {
  SUN_PRESETS,
  MOON_PRESETS,
  ASTEROID_PRESETS,
  COMET_PRESETS,
  BLACK_HOLE_PRESETS,
  QUASAR_PRESETS,
  NEBULA_PRESETS,
  PULSAR_PRESETS,
  WORMHOLE_PRESETS,
  SPACE_STATION_PRESETS,
} from '@/lib/planetTextures';

const TYPE_ICONS = {
  habitable_planet: Globe2,
  sun: Sun,
  moon: Moon,
  gas_giant: Circle,
  dead_planet: Mountain,
  asteroid: Mountain,
  comet: Sparkles,
  black_hole: Orbit,
  quasar: Zap,
  nebula: Cloud,
  pulsar: Radio,
  wormhole: Orbit,
  space_station: Cpu,
};

const PLANET_COLORS = [
  '#7C3AED', '#06B6D4', '#10B981', '#F59E0B',
  '#EF4444', '#8B5CF6', '#EC4899', '#3B82F6',
  '#1a3a5a', '#2d5a2d',
];

const UNIVERSE = '__universe__'; // in the orbit list: out of any system, round the middle of everything

export default function WorldEditorModal({ entry, universeId, systemId, availableSystems = [], availableParents = [], section = 'settings', onClose, onSave }) {
  const [tab, setTab] = useState(section);
  const navigate = useNavigate();
  const [name, setName] = useState(entry?.name || generateBodyName(entry?.planet_type || 'habitable_planet'));
  const [hasLocalName, setHasLocalName] = useState(entry?.has_local_name !== false);
  const [description, setDescription] = useState(entry?.description || '');
  const [planetType, setPlanetType] = useState(entry?.planet_type || 'habitable_planet');
  const [texturePreset, setTexturePreset] = useState(entry?.texture_preset || '');
  const [planetColor, setPlanetColor] = useState(entry?.planet_color || '#7C3AED');
  const [ownColor, setOwnColor] = useState(!entry?.planet_color); // a textured body keeps the colours of its texture
  const [planetStyle, setPlanetStyle] = useState(() => {
    const st = entry?.planet_style;
    if (typeof st === 'string') { try { return JSON.parse(st); } catch { return null; } }
    return st || null;
  });
  const [planetSize, setPlanetSize] = useState(entry?.planet_size || 1);
  const [hasRing, setHasRing] = useState(entry?.has_ring || false);
  const [ringColor, setRingColor] = useState(entry?.ring_color || '#C4B5A0');
  const [ringRadius, setRingRadius] = useState(entry?.ring_radius || 2);
  const [orbitRadius, setOrbitRadius] = useState(entry?.orbit_radius || 8);
  const [orbitSpeed, setOrbitSpeed] = useState(entry?.orbit_speed ?? 0.3);
  const [orbitOffset, setOrbitOffset] = useState(entry?.orbit_offset ?? 0);
  const [labelColor, setLabelColor] = useState(entry?.label_color || '#ffffff');
  const [parentId, setParentId] = useState(entry?.parent_id || '');
  const [selectedSystemId, setSelectedSystemId] = useState(entry?.system_id || systemId || '');
  const [coverImage, setCoverImage] = useState(entry?.cover_image || '');
  const [enableMap, setEnableMap] = useState(entry?.enable_map !== false);
  const [enableLore, setEnableLore] = useState(entry?.enable_lore !== false);
  const [enableTimeline, setEnableTimeline] = useState(entry?.enable_timeline !== false);
  const [enableTaxonomy, setEnableTaxonomy] = useState(entry?.enable_taxonomy !== false);
  const [enableEconomy, setEnableEconomy] = useState(entry?.enable_economy !== false);
  const [enableTrade, setEnableTrade] = useState(entry?.enable_trade !== false);
  const [evolutionLevelId, setEvolutionLevelId] = useState(entry?.evolution_level_id || '');
  const [evolutionLevels, setEvolutionLevels] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  useEffect(() => {
    if (!entry && universeId) {
      base44.entities.WorldTemplate.filter({ universe_id: universeId }).then(setTemplates).catch(() => {});
    }
    if (universeId) {
      base44.entities.EvolutionLevel.filter({ universe_id: universeId }).then((lvls) => {
        setEvolutionLevels(lvls.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)));
      }).catch(() => {});
    }
  }, [entry, universeId]);

  const applyTemplate = (templateId) => {
    setSelectedTemplateId(templateId);
    if (!templateId) return;
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setEnableMap(tpl.enable_map !== false);
    setEnableLore(tpl.enable_lore !== false);
    setEnableTimeline(tpl.enable_timeline !== false);
    setEnableTaxonomy(tpl.enable_taxonomy !== false);
    setEnableEconomy(tpl.enable_economy !== false);
    setEnableTrade(tpl.enable_trade !== false);
    if (tpl.planet_type) setPlanetType(tpl.planet_type);
    if (!canHoldCivilization(tpl.planet_type)) return;
  };

  useEffect(() => {
    if (!entry) {
      if (planetType === 'sun' && !texturePreset) setTexturePreset('yellow_star');
      if (planetType === 'moon' && !texturePreset) setTexturePreset('rocky_gray');
      if (planetType === 'asteroid' && !texturePreset) setTexturePreset('rocky_brown');
      if (planetType === 'comet' && !texturePreset) setTexturePreset('icy_blue');
      if (planetType === 'black_hole' && !texturePreset) setTexturePreset('stellar_mass');
      if (planetType === 'quasar' && !texturePreset) setTexturePreset('classic_quasar');
      if (planetType === 'nebula' && !texturePreset) setTexturePreset('emission_red');
      if (planetType === 'pulsar' && !texturePreset) setTexturePreset('radio_pulsar');
      if (planetType === 'wormhole' && !texturePreset) setTexturePreset('blue_portal');
      if (planetType === 'space_station' && !texturePreset) setTexturePreset('ring_station');
    }
  }, []);

  useEffect(() => {
    if (parentId) {
      const parent = availableParents.find((p) => p.id === parentId);
      if (parent && !allowedParentTypes.includes(parent.planet_type)) {
        setParentId('');
      }
    }
    if (!canHoldCivilization(planetType)) {
      setEvolutionLevelId('');
      setEnableMap(false);
      setEnableTimeline(false);
      setEnableEconomy(false);
      setEnableTrade(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planetType]);

  useEffect(() => {
    if (planetType === 'sun' && !SUN_PRESETS[texturePreset]) setTexturePreset('yellow_star');
    if (planetType === 'moon' && !MOON_PRESETS[texturePreset]) setTexturePreset('rocky_gray');
    if (planetType === 'asteroid' && !ASTEROID_PRESETS[texturePreset]) setTexturePreset('rocky_brown');
    if (planetType === 'comet' && !COMET_PRESETS[texturePreset]) setTexturePreset('icy_blue');
    if (planetType === 'black_hole' && !BLACK_HOLE_PRESETS[texturePreset]) setTexturePreset('stellar_mass');
    if (planetType === 'quasar' && !QUASAR_PRESETS[texturePreset]) setTexturePreset('classic_quasar');
    if (planetType === 'nebula' && !NEBULA_PRESETS[texturePreset]) setTexturePreset('emission_red');
    if (planetType === 'pulsar' && !PULSAR_PRESETS[texturePreset]) setTexturePreset('radio_pulsar');
    if (planetType === 'wormhole' && !WORMHOLE_PRESETS[texturePreset]) setTexturePreset('blue_portal');
    if (planetType === 'space_station' && !SPACE_STATION_PRESETS[texturePreset]) setTexturePreset('ring_station');
  }, [planetType]);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setCoverImage(file_url);
    } catch (err) {
      console.error(err);
    }
    setUploading(false);
  };

  const handleSubmit = async () => {
    if (!finalName.trim()) return;
    setSaving(true);
    const data = {
      name: finalName,
      has_local_name: hasLocalName || !registryDesignation,
      description,
      planet_type: planetType,
      texture_preset: ['sun', 'moon', 'asteroid', 'comet', 'black_hole', 'quasar', 'nebula', 'pulsar', 'wormhole', 'space_station'].includes(planetType) ? texturePreset : '',
      planet_color: showTexturePicker && ownColor ? '' : planetColor,
      planet_style: planetStyle || null,
      planet_size: planetSize,
      has_ring: hasRing,
      ring_color: ringColor,
      ring_radius: ringRadius,
      orbit_radius: orbitRadius,
      orbit_speed: orbitSpeed,
      orbit_offset: orbitOffset,
      label_color: labelColor,
      parent_id: parentId,
      system_id: selectedSystemId,
      cover_image: coverImage,
      enable_map: hasCivilization ? enableMap : false,
      enable_lore: enableLore,
      enable_timeline: hasCivilization ? enableTimeline : false,
      enable_taxonomy: enableTaxonomy,
      enable_economy: hasCivilization ? enableEconomy : false,
      enable_trade: hasCivilization ? enableTrade : false,
      evolution_level_id: hasCivilization ? evolutionLevelId : '',
    };
    try {
      if (entry?.id) {
        await base44.entities.World.update(entry.id, data);
        if ((entry.system_id || '') !== selectedSystemId) await moveSatellites(entry, availableParents, selectedSystemId); // its moons go with it
      } else {
        const tpl = templates.find((t) => t.id === selectedTemplateId);
        const look = tpl ? { theme: tpl.theme || 'inherit', accent_color: tpl.accent_color || '', theme_colors: tpl.theme_colors || '' } : {};
        const created = await base44.entities.World.create({ ...data, ...look, universe_id: universeId });
        if (tpl) {
          if (tpl.eras) {
            try {
              const eraList = JSON.parse(tpl.eras);
              if (Array.isArray(eraList) && eraList.length > 0) {
                await base44.entities.Era.bulkCreate(
                  eraList.map((e) => ({
                    universe_id: universeId,
                    world_id: created.id,
                    name: e.name,
                    order_index: e.order_index || 0,
                    color: e.color || '#7C3AED',
                    ...(e.abbreviation ? { abbreviation: e.abbreviation } : {}),
                    ...(e.start_stardate != null ? { start_stardate: e.start_stardate } : {}),
                  }))
                );
              }
            } catch (err) {
              console.error('Failed to duplicate eras from template:', err);
            }
          }
        }
      }
      await syncSystemNames(entry?.universe_id || universeId);
      if (onSave) onSave();
      if (onClose) onClose();
    } catch (err) {
      console.error(err);
    }
    // Keep planetary calendar in sync with any orbital/planetary changes
    if (entry?.id) {
      syncPlanetaryCalendarFromWorld(entry.id).catch(() => {});
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    try {
      if (!(await confirmDeletePlanet(entry))) return;
      setSaving(true);
      await deletePlanet(entry.id);
      await syncSystemNames(entry.universe_id || universeId);
      if (onSave) onSave();
      if (onClose) onClose();
    } catch (err) {
      console.error(err);
      toast({ title: `“${entry.name}” was not fully deleted`, description: 'Please try again in a moment.', variant: 'destructive' });
    }
    setSaving(false);
  };

  const allowedParentTypes = CAN_ORBIT[planetType] || [];
  // only bodies in the same system (or, out in the universe, ones in none), and never one that circles this one
  const circles = (p, seen = new Set()) => !!p && !seen.has(p.id) && (p.parent_id === entry?.id || circles(availableParents.find((x) => x.id === p.parent_id), seen.add(p.id)));
  const filteredParents = availableParents.filter((p) => p.id === parentId || (allowedParentTypes.includes(p.planet_type) && (p.system_id || '') === selectedSystemId && !(entry?.id && circles(p))));
  const hasCivilization = canHoldCivilization(planetType);
  const draftId = entry?.id || '__draft';
  const registryDesignation = buildRegistryNames([
    ...availableParents.filter((w) => w.id !== draftId),
    { ...(entry || {}), id: draftId, parent_id: parentId, orbit_radius: orbitRadius, planet_type: planetType },
  ])[draftId];
  const systemName = availableSystems.find((s) => s.id === selectedSystemId)?.name || 'its solar system';
  // the star in the middle of a system stays still, so it has no orbit of its own to set
  const isMiddle = !!selectedSystemId && !parentId && findSystemCenter([...availableParents.filter((w) => w.system_id === selectedSystemId), { id: draftId, planet_type: planetType, planet_size: planetSize }])?.id === draftId;
  const finalName = hasLocalName || !registryDesignation ? name : registryDesignation;

  const textureTypes = ['sun', 'moon', 'asteroid', 'comet', 'black_hole', 'quasar', 'nebula', 'pulsar', 'wormhole', 'space_station'];
  const showTexturePicker = textureTypes.includes(planetType);
  const showColorPicker = canHaveColour(planetType);
  const styled = STYLE_TYPES.includes(planetType) && planetStyle?.enabled; // painted in the surface designer instead
  const satellites = entry?.id ? satellitesOf(entry, availableParents).length : 0;
  const level = evolutionLevels.find((l) => l.id === evolutionLevelId) || null;
  const presets = planetType === 'sun' ? SUN_PRESETS
    : planetType === 'moon' ? MOON_PRESETS
    : planetType === 'asteroid' ? ASTEROID_PRESETS
    : planetType === 'comet' ? COMET_PRESETS
    : planetType === 'black_hole' ? BLACK_HOLE_PRESETS
    : planetType === 'quasar' ? QUASAR_PRESETS
    : planetType === 'nebula' ? NEBULA_PRESETS
    : planetType === 'pulsar' ? PULSAR_PRESETS
    : planetType === 'wormhole' ? WORMHOLE_PRESETS
    : planetType === 'space_station' ? SPACE_STATION_PRESETS
    : {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
            {entry?.id ? 'Edit Celestial Body' : 'Create Celestial Body'}
          </h2>
          <div className="flex items-center gap-2">
            {entry?.id && (
              <Button variant="outline" size="sm" className="gap-1" onClick={() => navigate(`/world/${entry.id}/lore`)}>
                <BookOpen className="h-3.5 w-3.5" /> Open Planetary Information
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
          </div>
        </div>

        <div role="tablist" className="flex gap-1 border-b px-4" style={{ borderColor: 'hsl(var(--border))' }}>
          {[['settings', 'Settings'], ['appearance', 'Appearance'], ['orbit', 'Orbit'], ...(hasCivilization ? [['level', 'Level']] : [])].map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className="-mb-px border-b-2 px-3 py-2.5 text-sm font-medium"
              style={{ borderColor: tab === k ? 'hsl(var(--primary))' : 'transparent', color: tab === k ? 'hsl(var(--foreground))' : 'hsl(var(--muted-foreground))' }}>{label}</button>
          ))}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {tab === 'settings' && (<>
          {!entry && templates.length > 0 && (
            <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
              <div className="mb-2 flex items-center gap-2">
                <LayoutTemplate className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} />
                <Label className="cursor-default">Apply Template (optional)</Label>
              </div>
              <p className="mb-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Starts this world with the template's features, theme and eras.
              </p>
              <div className="flex gap-2">
              <select
                value={selectedTemplateId}
                onChange={(e) => applyTemplate(e.target.value)}
                className="w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
              >
                <option value="">— No template —</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              {selectedTemplateId && (
                <button type="button" title="Delete this template"
                  onClick={async () => {
                    await base44.entities.WorldTemplate.delete(selectedTemplateId);
                    setTemplates(prev => prev.filter(t => t.id !== selectedTemplateId));
                    setSelectedTemplateId('');
                  }}
                  className="shrink-0 rounded-md border px-2.5" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--destructive))' }}>
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              </div>
            </div>
          )}

          <div>
            <Label>Body Type</Label>
            <div className="mt-2">
              <BodyTypeDropdown value={planetType} onChange={setPlanetType} />
            </div>
          </div>

          <div>
            <Label>Name</Label>
            <div className="mt-1 flex gap-2">
              <Input value={finalName} onChange={(e) => setName(e.target.value)} disabled={!hasLocalName && !!registryDesignation} placeholder="e.g. Eldoria, Helios, Luna..." autoFocus />
              <Button variant="outline" size="icon" className="shrink-0" onClick={() => setName(generateBodyName(planetType))} disabled={!hasLocalName && !!registryDesignation} title="Generate name">
                <Dice5 className="h-4 w-4" />
              </Button>
            </div>
            {registryDesignation && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                <span>Registry name: <strong style={{ color: 'hsl(var(--foreground))' }}>{registryDesignation}</strong></span>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={hasLocalName} onChange={(e) => setHasLocalName(e.target.checked)} />
                  Named by local inhabitants
                </label>
              </div>
            )}
          </div>

          <div>
            <Label>Description</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="A brief description..." className="mt-1" />
          </div>

          <div className="rounded-lg border p-4 space-y-1" style={{ borderColor: 'hsl(var(--border))' }}>
            <div className="mb-2 text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>World Hub Features</div>
            <p className="mb-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {hasCivilization ? 'Toggle which sections appear on this world\'s hub page.' : 'This body type supports a lore archive.'}
            </p>
            {[
              hasCivilization && { icon: MapIcon, label: 'Map Studio', desc: 'Generate, paint, and annotate world maps', value: enableMap, setter: setEnableMap },
              { icon: BookOpen, label: 'Lore Library', desc: 'Characters, locations, factions, artifacts', value: enableLore, setter: setEnableLore },
              hasCivilization && { icon: Clock, label: 'Timeline', desc: 'Chronological events for this planet', value: enableTimeline, setter: setEnableTimeline },
              hasCivilization && { icon: Coins, label: 'Economic Bank', desc: 'Trade goods, currencies, and commodities', note: enableEconomy && lockedNote('economy', level), value: enableEconomy, setter: setEnableEconomy },
              hasCivilization && { icon: ArrowLeftRight, label: 'Trade', desc: 'Trade routes to and from this planet, on its maps and in the universe view', value: enableTrade, setter: setEnableTrade },
            ].filter(Boolean).map(({ icon: Icon, label, desc, note, value, setter }) => (
              <button key={label} type="button" onClick={() => setter(!value)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-[hsl(var(--muted))]">
                <Icon className="h-4 w-4 shrink-0" style={{ color: value ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))' }} />
                <div className="flex-1">
                  <div className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{label}</div>
                  <div className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{desc}</div>
                  {note && <div className="text-xs font-medium" style={{ color: 'hsl(var(--primary))' }}>{note} Set it in the Level tab.</div>}
                </div>
                <div className="h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors" style={{ background: value ? 'hsl(var(--primary))' : 'hsl(var(--muted))' }}>
                  <div className="h-4 w-4 rounded-full bg-white transition-transform" style={{ transform: value ? 'translateX(1rem)' : 'translateX(0)' }} />
                </div>
              </button>
            ))}
          </div>

          <div>
            <Label>Cover Image (optional)</Label>
            <div className="mt-1 flex items-center gap-2">
              {coverImage && <img src={coverImage} alt="" className="h-12 w-12 rounded-lg object-cover" />}
              <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-dashed px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
                <ImageIcon className="h-3 w-3" />
                {uploading ? 'Uploading...' : 'Upload'}
                <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
              </label>
            </div>
          </div>
          </>)}
          {tab === 'appearance' && (<>
          {showTexturePicker && !styled && (
            <div>
              <Label>{planetType === 'sun' ? 'Star' : planetType === 'moon' ? 'Moon' : planetType === 'asteroid' ? 'Asteroid' : planetType === 'comet' ? 'Comet' : planetType === 'black_hole' ? 'Black Hole' : planetType === 'quasar' ? 'Quasar' : planetType === 'nebula' ? 'Nebula' : planetType === 'pulsar' ? 'Pulsar' : planetType === 'wormhole' ? 'Wormhole' : 'Space Station'} Texture</Label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {Object.entries(presets).map(([key, preset]) => {
                  const active = texturePreset === key;
                  return (
                    <button
                      key={key}
                      onClick={() => { setTexturePreset(key); setOwnColor(true); }}
                      title={preset.description || preset.name}
                      className="flex items-center gap-2 rounded-lg border p-2 transition-colors"
                      style={{
                        borderColor: active ? 'hsl(var(--primary))' : 'hsl(var(--border))',
                        background: active ? 'hsl(var(--muted))' : 'transparent',
                      }}
                    >
                      <div className="h-8 w-8 rounded-full border" style={{ background: preset.swatch, borderColor: 'hsl(var(--border))' }} />
                      <span className="text-xs font-medium" style={{ color: 'hsl(var(--foreground))' }}>{preset.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {STYLE_TYPES.includes(planetType) && (
            <PlanetStyleEditor value={planetStyle} onChange={setPlanetStyle} planetType={planetType} baseColor={planetColor} />
          )}

          {showColorPicker && !styled && (
            <div>
              {showTexturePicker && (
                <label className="mb-3 flex cursor-pointer items-center gap-2 text-sm" style={{ color: 'hsl(var(--foreground))' }}>
                  <input type="checkbox" checked={ownColor} onChange={(e) => setOwnColor(e.target.checked)} />
                  Use the texture's own colour
                </label>
              )}
              {!(showTexturePicker && ownColor) && (<>
              <Label>{planetType === 'habitable_planet' ? 'Ocean / Base' : planetType === 'gas_giant' ? 'Atmosphere' : 'Surface'} Color</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {PLANET_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setPlanetColor(c)}
                    className="h-8 w-8 rounded-full border-2"
                    style={{ background: c, borderColor: planetColor === c ? 'hsl(var(--foreground))' : 'transparent' }}
                  />
                ))}
                <input
                  type="color"
                  value={planetColor}
                  onChange={(e) => setPlanetColor(e.target.value)}
                  className="h-8 w-8 cursor-pointer rounded-full border-2 border-transparent bg-transparent"
                />
              </div>
              </>)}
            </div>
          )}

          <SliderInput label="Size" value={planetSize} min={0.3} max={3} step={0.1} decimals={1} onChange={setPlanetSize} />

          {canHaveRing(planetType) && <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
            <button
              type="button"
              onClick={() => setHasRing(!hasRing)}
              className="flex w-full items-center gap-3 text-left"
            >
              <Disc className="h-5 w-5 shrink-0" style={{ color: hasRing ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))' }} />
              <div className="flex-1">
                <div className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>Planetary Ring</div>
                <div className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Add a ring around this body</div>
              </div>
              <div className="h-5 w-9 rounded-full p-0.5 transition-colors" style={{ background: hasRing ? 'hsl(var(--primary))' : 'hsl(var(--muted))' }}>
                <div className="h-4 w-4 rounded-full bg-white transition-transform" style={{ transform: hasRing ? 'translateX(1rem)' : 'translateX(0)' }} />
              </div>
            </button>
            {hasRing && (
              <div className="mt-4 space-y-4">
                <div>
                  <Label>Ring Color</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {['#C4B5A0', '#8B7355', '#D4C4A8', '#AABBCC', '#FF8844', '#4488FF', '#AA44FF'].map((c) => (
                      <button
                        key={c}
                        onClick={() => setRingColor(c)}
                        className="h-8 w-8 rounded-full border-2"
                        style={{ background: c, borderColor: ringColor === c ? 'hsl(var(--foreground))' : 'transparent' }}
                      />
                    ))}
                    <input
                      type="color"
                      value={ringColor}
                      onChange={(e) => setRingColor(e.target.value)}
                      className="h-8 w-8 cursor-pointer rounded-full border-2 border-transparent bg-transparent"
                    />
                  </div>
                </div>
                <SliderInput label="Ring Radius" value={ringRadius} min={0.5} max={8} step={0.1} decimals={1} onChange={setRingRadius} />
              </div>
            )}
          </div>}

          <div>
            <Label>Label Text Color</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {['#ffffff', '#7C3AED', '#06B6D4', '#F59E0B', '#EF4444', '#10B981', '#EC4899', '#3B82F6'].map((c) => (
                <button
                  key={c}
                  onClick={() => setLabelColor(c)}
                  className="h-8 w-8 rounded-full border-2"
                  style={{ background: c, borderColor: labelColor === c ? 'hsl(var(--foreground))' : 'transparent' }}
                />
              ))}
              <input
                type="color"
                value={labelColor}
                onChange={(e) => setLabelColor(e.target.value)}
                className="h-8 w-8 cursor-pointer rounded-full border-2 border-transparent bg-transparent"
              />
            </div>
          </div>
          </>)}
          {tab === 'orbit' && (<>
          {availableSystems.length > 0 && (
            <div>
              <Label htmlFor="body-system">Solar System</Label>
              <select
                id="body-system"
                value={selectedSystemId}
                onChange={(e) => { setSelectedSystemId(e.target.value); setParentId(''); }}
                className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
              >
                <option value="">None (out in the universe)</option>
                {availableSystems.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <Label htmlFor="body-orbits">Orbits Around</Label>
            <select
              id="body-orbits"
              value={parentId || (selectedSystemId ? '' : UNIVERSE)}
              onChange={(e) => { const v = e.target.value; if (v === UNIVERSE) { setSelectedSystemId(''); setParentId(''); } else setParentId(v); }}
              className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
            >
              {selectedSystemId && <option value="">Center of {systemName}</option>}
              <option value={UNIVERSE}>Center of the universe</option>
              {filteredParents.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.planet_type?.replace(/_/g, ' ')})</option>
              ))}
            </select>
            <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {isMiddle ? `This is the center of ${systemName}: it stays still and the rest of the system goes around it.`
                : parentId ? `It goes around ${availableParents.find((p) => p.id === parentId)?.name || 'that body'} and moves with it.`
                  : selectedSystemId ? `It goes around the middle of ${systemName}. Choosing the center of the universe takes it out of ${systemName}.`
                    : `It is in no solar system and goes around the middle of the whole universe.${availableSystems.length ? ' To put it in a system, choose one above.' : ''}`}
              {satellites > 0 && (entry.system_id || '') !== selectedSystemId ? ` The ${satellites === 1 ? 'body' : `${satellites} bodies`} going around it will move with it.` : ''}
            </p>
          </div>

          {!isMiddle && <div className="grid grid-cols-2 gap-4">
            <SliderInput label="Orbit Radius" value={orbitRadius} min={0} max={500} step={1} onChange={setOrbitRadius} />
            <SliderInput label="Orbit Speed" value={orbitSpeed} min={-3} max={3} step={0.01} decimals={2} onChange={setOrbitSpeed} />
            <SliderInput label="Orbit Offset" value={orbitOffset} min={0} max={6.28} step={0.01} decimals={2} onChange={setOrbitOffset} />
            <div className="col-span-2 space-y-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              <p>Speed 0 keeps it still; below 0 it goes backwards. Offset is where on its path it starts; 0 places it for you, so bodies don't line up.</p>
              <p>This is how it moves in the universe view. The length of its year is separate: that is Orbital Period in the Planetary Calendar{entry?.orbital_period_days ? ` (now ${Number(entry.orbital_period_days).toLocaleString()} days)` : ''}.</p>
            </div>
          </div>}
          </>)}
          {tab === 'level' && hasCivilization && (<>
          {evolutionLevels.length > 0 ? (
            <div>
              <Label className="flex items-center gap-1.5"><ClipboardList className="h-3.5 w-3.5" /> Civilization Level</Label>
              <select
                value={evolutionLevelId}
                onChange={(e) => setEvolutionLevelId(e.target.value)}
                className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
              >
                <option value="">— Unassigned —</option>
                {evolutionLevels.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>Level {lvl.level}: {lvl.name}</option>
                ))}
              </select>
              <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Assign this planet's civilization development stage from the Intergalactic Planetary Registry.
              </p>
            </div>
          ) : <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>This universe has no evolution levels yet. Add them in the Planetary Registry, under Evolution levels.</p>}
          </>)}
        </div>

          <div className="flex justify-between gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
            {entry?.id ? (
              <Button variant="ghost" size="sm" className="gap-1 text-destructive" onClick={handleDelete} disabled={saving}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            ) : <div />}
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={handleSubmit} disabled={saving || !finalName.trim()}>
                {saving ? 'Saving...' : entry?.id ? 'Update' : 'Create'}
              </Button>
            </div>
          </div>
      </div>
    </div>
  );
}