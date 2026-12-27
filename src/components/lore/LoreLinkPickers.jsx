import { isHousePin } from '@/lib/housePins';
import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import LinkChipPicker from '@/components/lore/LinkChipPicker';

const RECIPE_LINKS = {
  magic_system: { kind: 'spell', label: 'Linked Spells', empty: 'No spells yet. Create them in the Economic Bank under Magic.' },
  religion: { kind: 'ritual', label: 'Linked Rituals', empty: 'No rituals yet. Create them in the Economic Bank under Magic.' },
};

// Extra link pickers for categories that connect to spells, rituals or map pins.
export default function LoreLinkPickers({ category, worldId, entryId, recipeIds, onRecipeIds, pinIds, onPinIds }) {
  const recipeCfg = RECIPE_LINKS[category];
  const [recipes, setRecipes] = useState([]);
  const [pins, setPins] = useState([]);

  useEffect(() => {
    if (recipeCfg) base44.entities.Recipe.filter({ world_id: worldId, kind: recipeCfg.kind }, 'name').then(setRecipes);
  }, [category, worldId]);

  useEffect(() => {
    if (category !== 'location') return;
    (async () => {
      const maps = await base44.entities.WorldMap.filter({ world_id: worldId });
      const list = maps.length ? await base44.entities.MapPin.filter({ map_id: { $in: maps.map(m => m.id) } }) : [];
      setPins(list.filter(p => !isHousePin(p)).map(p => ({ id: p.id, name: p.label || 'Pin', sub: maps.find(m => m.id === p.map_id)?.name })));
      if (pinIds === null) onPinIds(entryId ? list.filter(p => p.lore_entry_id === entryId).map(p => p.id) : []);
    })();
  }, [category, worldId]);

  if (recipeCfg) {
    return <LinkChipPicker label={recipeCfg.label} value={recipeIds} onChange={onRecipeIds} emptyText={recipeCfg.empty}
      items={recipes.map(r => ({ id: r.id, name: `${r.icon || ''} ${r.name}`.trim() }))} />;
  }
  if (category === 'location') {
    return <LinkChipPicker label="Map Pins" value={pinIds || []} onChange={onPinIds} items={pins}
      emptyText="No map pins on this planet yet. Place pins in the Map Studio to link them here." />;
  }
  return null;
}