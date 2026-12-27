import { base44 } from '@/api/base44Client';
import { serializeSections } from '@/lib/longTextFields';
import { DEFAULT_EVOLUTION_LEVELS } from '@/lib/evolutionDefaults';
import { dateToEraStardate } from '@/lib/eraStardate';

const TUTORIAL_PREFIX = '📜 Tutorial:';

export function isTutorialUniverse(name) {
  return name && name.startsWith(TUTORIAL_PREFIX);
}

/**
 * Seeds a complete tutorial universe into the user's sandbox.
 * Every entity's description doubles as a mini-lesson.
 */
export async function seedTutorialUniverse() {
  // Check if tutorial already exists
  const existing = await base44.entities.Universe.list();
  if (existing.some(u => isTutorialUniverse(u.name))) {
    return existing.find(u => isTutorialUniverse(u.name));
  }

  // 1. Universe
  const universe = await base44.entities.Universe.create({
    name: `${TUTORIAL_PREFIX} Welcome to The Guardian of Lore`,
    description: '👋 This is your guided tour! The Tutorial Guide in the corner follows you from page to page and explains each one. Start on this home page, then open the planet Verdania: its lore cards, board, resources and timeline are all examples. When you\'re ready, delete this universe and start building your own!',
    theme: 'cosmic',
    cover_image: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=1200&q=80',
  });

  const uId = universe.id;

  // 2. Galaxy
  const galaxy = await base44.entities.Galaxy.create({
    universe_id: uId,
    name: 'Tutorial Galaxy — Andromeda\'s Echo',
    description: '🪐 Galaxies are the largest structures in your universe. They hold solar systems and can orbit each other. Add galaxies, change their gas colours and set their orbits in Manage Universe on the universe home page.',
    color: '#7C3AED',
    gas_color_secondary: '#1E1B4B',
    gas_size: 40,
    gas_density: 0.6,
    gas_turbulence: 0.5,
    orbit_radius: 300,
    orbit_speed: 0.01,
  });

  // 3. Solar System
  const system = await base44.entities.SolarSystem.create({
    universe_id: uId,
    galaxy_id: galaxy.id,
    name: 'Tutorial System — Helios',
    description: '⭐ Solar systems contain suns, planets, moons and more. Find them in Bodies in the Universe on the home page. Add new bodies in Manage Universe: try an asteroid or a gas giant!',
    orbit_radius: 100,
    orbit_speed: 0.05,
  });

  // 4. Worlds
  const sun = await base44.entities.World.create({
    universe_id: uId,
    system_id: system.id,
    name: 'Helios (Sun)',
    description: '☀️ This is a sun, the heart of its solar system. Suns can have lore of their own. Set its colour, size and orbit in Manage Universe. Open the planet Verdania next!',
    planet_type: 'sun',
    planet_color: '#FBBF24',
    planet_size: 2.5,
    orbit_radius: 0,
    orbit_speed: 0,
  });

  const planet = await base44.entities.World.create({
    universe_id: uId,
    system_id: system.id,
    parent_id: sun.id,
    name: 'Verdania',
    description: '🌍 A habitable planet: your main world-building canvas. Its page opens the Planetary Control Room, Map Studio, Lore Library, Timeline, Taxonomy, Resource Bank, Careers, Boards and Documents, and Ask the Librarian answers questions about its lore.',
    planet_type: 'habitable_planet',
    planet_color: '#22C55E',
    planet_size: 1.2,
    orbit_radius: 8,
    orbit_speed: 0.3,
    sidereal_day_hours: 24,
    orbital_period_days: 365,
    axial_tilt_degrees: 23.5,
    planet_radius_km: 6371,
  });

  const moon = await base44.entities.World.create({
    universe_id: uId,
    system_id: system.id,
    parent_id: planet.id,
    name: 'Lumen (Moon)',
    description: '🌙 A moon orbiting Verdania. Moons can have maps and lore of their own. Try adding more moons or asteroids in Manage Universe!',
    planet_type: 'moon',
    planet_color: '#94A3B8',
    planet_size: 0.5,
    orbit_radius: 3,
    orbit_speed: 0.8,
  });

  // 5. Era
  const era = await base44.entities.Era.create({
    universe_id: uId,
    world_id: planet.id,
    name: 'First Era — The Awakening',
    order_index: 0,
    color: '#22C55E',
  });

  // 5b. Calendar, with seasons (the planet's clock and its land follow them)
  const months = [
    { name: 'Dawnbreak', days: 30, season: 'Spring' },
    { name: 'Springrise', days: 31, season: 'Spring' },
    { name: 'Bloomtide', days: 30, season: 'Spring' },
    { name: 'Suncrest', days: 31, season: 'Summer' },
    { name: 'Goldenhaze', days: 31, season: 'Summer' },
    { name: 'Harvestfall', days: 30, season: 'Autumn' },
    { name: 'Amberdown', days: 31, season: 'Autumn' },
    { name: 'Frostveil', days: 30, season: 'Autumn' },
    { name: 'Deepwinter', days: 31, season: 'Winter' },
    { name: 'Icewane', days: 30, season: 'Winter' },
    { name: 'Thawend', days: 31, season: 'Winter' },
    { name: 'Newdawn', days: 29, season: 'Spring' },
  ];
  const calendar = await base44.entities.Calendar.create({
    universe_id: uId,
    world_id: planet.id,
    scope: 'world',
    name: 'Verdanian Calendar',
    epoch_name: 'After Founding',
    epoch_year: 0,
    months: JSON.stringify(months),
    seasons: JSON.stringify([{ name: 'Spring', color: '#86C06C' }, { name: 'Summer', color: '#E8B93E' }, { name: 'Autumn', color: '#C8702F' }, { name: 'Winter', color: '#9CC4DD' }]),
    days_per_year: 365,
    solar_day_hours: 24,
    sidereal_day_hours: 24,
    orbital_period_days: 365,
    axial_tilt_degrees: 23.5,
    planet_radius_km: 6371,
  });

  // 5c. Civilization levels: Verdania stands at Level 4, so all of its tools are open
  // (its level comes from the event marked with it, as on any planet's timeline).
  const levels = await base44.entities.EvolutionLevel.bulkCreate(DEFAULT_EVOLUTION_LEVELS.map((l) => ({ ...l, universe_id: uId })));
  const level = (levels || []).find((l) => l.level === '4');
  if (level) await base44.entities.World.update(planet.id, { evolution_level_id: level.id });
  const stardate = (...date) => dateToEraStardate(...date, era, calendar);

  // 6. Lore cards on Verdania: real examples, each with a section on how it works.
  const base = { world_id: planet.id, universe_id: uId };
  const long = (...sections) => serializeSections(sections.map(([title, text]) => ({ title, text })));
  const card = (title, category, fields, extra = {}, order = 0) => base44.entities.LoreEntry.create({
    ...base, title, category, order, structured_fields: JSON.stringify(fields), ...extra,
  });
  const aria = await card('Aria Thornwood', 'character', {
    Species: 'Verdanian Elves', Sex: 'Female', Pronouns: 'she/her', Affiliations: 'The Thornwood Guild', Status: 'Alive',
    Description: long(
      ['Who she is', 'Aria is the master spice trader of The Thornwood Guild, born in Elmsreach. Every harvest she carries Bloomtide Spice to the markets of the kingdom.'],
      ['📘 Tutorial: how this card works', 'Fields like Species and Affiliations are dropdowns that pick your other cards, and link to them. Names of other cards written anywhere (like Elmsreach above) link too: hover one to preview it. Press Edit to change fields, add pictures, or add a field of your own. In Appearance, Create appearance opens the 3D character creator.'],
    ),
  }, {}, 0);
  const kingdom = await card('Elmsreach', 'location', {
    Type: 'Kingdom', Condition: 'Prosperous', Climate: 'Temperate', Occupants: 'Verdanian Elves', 'Primary Currency': 'Verdanian Crown',
    Description: long(
      ['The kingdom', 'A green kingdom of orchards and spice terraces, home of The Thornwood Guild.'],
      ['📘 Tutorial: places and maps', 'Pin a location card on a map in the Map Studio (Edit in 2D, then Elements › Place › Lore pin) or draw it as a kingdom border, and its Continent, Region and Biome fill themselves in. Its Primary Currency is the currency its prices start in: see Local prices on this page, and the resources that come from here under Trade goods.'],
    ),
  }, {}, 1);
  await card('The Thornwood Guild', 'faction', {
    Type: 'Guild', Leader: 'Aria Thornwood', Territory: 'Elmsreach', 'Primary Currency': 'Verdanian Crown',
    Description: long(['📘 Tutorial: factions', 'Factions are guilds, nations, orders and other groups. Leader and Territory pick your character and location cards. Add relationships between cards in Edit; on a board, Auto-link family draws them as arrows.']),
  }, {}, 2);
  await card('Verdanian Elves', 'species', {
    Type: 'Humanoid', 'Planet of Origin': 'Verdania', Homeland: 'Elmsreach', Lifespan: 'About 400 years',
    Description: long(['📘 Tutorial: species', 'Species cards get fields for what they are: sentient peoples, fauna or flora. Planet of Origin picks one of the universe’s planets; Languages picks from the languages you build in the Multiversal Library. Classify species in the Taxonomy.']),
  }, { is_sentient: true, species_subtype: 'animal' }, 3);
  await card('Glowcap Moss', 'species', {
    Type: 'Moss', 'Planet of Origin': 'Verdania', 'Native Range': 'Elmsreach', Sunlight: 'Full Shade',
    Description: long(['📘 Tutorial: flora', 'A plant species. Plants and animals can be the source of resources in the Resource Bank (make products from a species’ parts on its card).']),
  }, { species_subtype: 'plant' }, 4);
  // 7. Timeline Events
  await base44.entities.TimelineEvent.bulkCreate([
    {
      universe_id: uId,
      world_id: planet.id,
      era_id: era.id,
      title: '📅 Tutorial: Founding of Verdania',
      description: 'A timeline event, dated in Verdania’s own calendar (the Verdanian Calendar, in Planet Settings) and placed in an era. Events can be linked to lore cards, and the universe timeline shows every planet’s events together.',
      year: 1,
      month: 1,
      day: 1,
      universal_stardate: stardate(1, 1, 1),
    },
    {
      universe_id: uId,
      world_id: planet.id,
      era_id: era.id,
      title: '📅 Tutorial: The Great Awakening',
      description: 'Try adding an event of your own, or a new era: in Manage Eras an era can go at the end, the beginning or between two others, and later eras move to stay after their events. This event is also marked with a civilization level (Level 4), which is what opened Verdania’s Resource Bank and Careers.',
      year: 150,
      month: 6,
      day: 15,
      universal_stardate: stardate(150, 6, 15),
      ...(level ? { level_id: level.id } : {}),
    },
  ]);

  // 9. Resources (Resource Bank), with a currency and a price in Elmsreach
  const good = (g) => base44.entities.TradeGood.create({ universe_id: uId, world_id: planet.id, ...g });
  const crown = await good({
    name: 'Verdanian Crown', category: 'currency', icon: '👑', base_value: 10, unit: 'coin', rarity: 'common',
    description: 'A currency. Its base value (10) is what one coin is worth, which sets its exchange rate with other currencies. Elmsreach names it as its Primary Currency, so it is listed below as the currency of that kingdom.',
  });
  const spice = await good({
    name: 'Bloomtide Spice', category: 'spice', icon: '🌶️', base_value: 25, unit: 'pouch', rarity: 'common', settlement_id: kingdom.id,
    description: 'A resource that comes from Elmsreach. Its page shows the recipes that use it and its prices by kingdom: try adding a price for another kingdom in a different currency and compare them.',
  });
  await good({
    name: 'Starforged Steel', category: 'metal', icon: '🗡️', base_value: 250, unit: 'ingot', rarity: 'rare',
    description: 'A material. In the Multiversal Library’s Economy tab you can select several resources at once to copy them into another universe or delete them.',
  });
  await base44.entities.TradePrice.create({
    universe_id: uId, world_id: planet.id, good_id: spice.id, region_id: kingdom.id, currency_id: crown.id,
    amount: 3, unit: '', note: 'Harvest market price in the capital.',
  });

  // 10. A food recipe using the spice
  await card('Bloomtide Stew', 'recipe', {
    Course: 'Main course', Cuisine: 'Elmsreach', Origin: 'Elmsreach', Serves: '4', 'Prep Time': '20 minutes', 'Cook Time': '2 hours', Occasion: 'Harvest',
    Method: long(['Method', 'Brown the roots, add the spice and simmer slowly until the broth turns gold.'], ['📘 Tutorial: recipes', 'Ingredients are picked from the planet’s resources, so this stew shows up on Bloomtide Spice’s page. Spells and rituals have recipe cards of their own, with components.']),
  }, { ingredients: JSON.stringify([{ quantity: '1 pouch', name: spice.name, type: 'spice', good_id: spice.id, note: 'crushed' }]) }, 5);

  // 11. A board with cards and an arrow
  const board = await base44.entities.Board.create({ world_id: planet.id, universe_id: uId, name: 'Tutorial board', order: 0 });
  const bid = `board:${board.id}`;
  const bcard = (c) => base44.entities.TimelineBoardCard.create({ board_id: bid, universe_id: uId, world_id: planet.id, ...c });
  await bcard({ kind: 'heading', title: 'Welcome to boards', x: 40, y: 40 });
  await bcard({ kind: 'note', title: 'How boards work', body: 'Drag cards around, double-click an empty spot to add notes, pictures, 3D figures to pose, maps, events, PDFs, tables or columns, and hover a card and drag its orange dot onto another card to draw an arrow (click an arrow to label it). Draw opens the pen tools; Theme changes the colours.', x: 40, y: 120 });
  const ac = await bcard({ kind: 'lore', lore_entry_id: aria.id, x: 400, y: 120 });
  const kc = await bcard({ kind: 'lore', lore_entry_id: kingdom.id, x: 760, y: 120 });
  await base44.entities.TimelineBoardLink.create({ board_id: bid, universe_id: uId, from_card_id: ac.id, to_card_id: kc.id, label: 'Trades in' });

  // 12. A map: a landmass (it grows from its seed), an inn to walk into, and the
  // kingdom's pin. Without it the tutorial still works; the Map Studio makes a land of its own.
  try { await seedMap(uId, planet, kingdom); } catch (err) { console.error('The tutorial map was not made', err); }

  return universe;
}

const INN = { x: 355, y: 345 }, CAPITAL = { x: 420, y: 330 }; // flat, dry land on this seed (800 × 600)

async function seedMap(uId, planet, kingdom) {
  const [{ shellPlan }, { serializePlan }] = await Promise.all([import('@/lib/landscape/houseShells'), import('@/lib/floorplan')]);
  const land = await base44.entities.WorldMap.create({ world_id: planet.id, name: 'Verdania, the Green Shore', scale_type: 'world', map_kind: 'landmass', width: 800, height: 600, seed: 'verdania-2' });
  const { plan, building_type } = shellPlan('tavern', false, true);
  const inn = await base44.entities.WorldMap.create({ world_id: planet.id, name: 'The Gilded Stag', scale_type: 'interior', map_kind: 'floorplan', building_type, parent_map_id: land.id, width: 800, height: 600, on_globe: false, canvas_data: serializePlan(plan) });
  await base44.entities.MapPin.bulkCreate([
    { map_id: land.id, world_id: planet.id, label: 'The Gilded Stag', linked_map_id: inn.id, ...INN },
    { map_id: land.id, world_id: planet.id, label: 'Elmsreach', lore_entry_id: kingdom.id, ...CAPITAL },
  ]);
}
