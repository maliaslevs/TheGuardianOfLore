// Stock events for each rung of the evolution ladder.
// levelOrder matches EvolutionLevel.order_index, so templates follow
// whatever ladder the universe has rather than fixed level names.
export const TIMELINE_TEMPLATES = [
  { levelOrder: 0, title: 'The Planet Is Formed', description: 'The world condenses out of the protoplanetary disc — molten, airless and lifeless.' },
  { levelOrder: 0, title: 'The Crust Cools', description: 'The surface solidifies and the first rock and ocean basins take shape.' },

  { levelOrder: 1, title: 'Life Begins to Evolve', description: 'Simple organisms appear in the seas and begin to reproduce and diversify.' },
  { levelOrder: 1, title: 'The First Oceans Form', description: 'Water gathers in the lowlands, giving life a place to take hold.' },

  { levelOrder: 2, title: 'Vertebrates Evolve', description: 'Creatures with backbones appear, and the first complex animals spread.' },
  { levelOrder: 2, title: 'Life Reaches the Land', description: 'Plants and animals leave the water and begin to settle the continents.' },

  { levelOrder: 3, title: 'The First Tribes Form', description: 'Small bands of thinking beings gather into families and wandering tribes.' },
  { levelOrder: 3, title: 'Fire Is Tamed', description: 'The first controlled fire changes how the species eats, travels and gathers.' },

  { levelOrder: 4, title: 'The First Great Alliance', description: 'Tribes join into larger factions, bound by pact rather than blood.' },
  { levelOrder: 4, title: 'The First Territorial War', description: 'Factions come into open conflict over land, water and hunting grounds.' },

  { levelOrder: 5, title: 'The Founding of the First Council', description: 'Rival settlements agree to a common council and a shared body of law.' },
  { levelOrder: 5, title: 'The First Great Cities', description: 'Trade and agriculture support the first permanent cities.' },
  { levelOrder: 5, title: 'The First Great Scientific Assembly', description: 'Scholars gather to exchange knowledge, and learning becomes organised.' },

  { levelOrder: 6, title: 'The Planet Unites', description: 'Every remaining faction falls under a single government.' },

  { levelOrder: 7, title: 'The First Orbital Launch', description: 'The species puts a craft into orbit around its own world.' },
  { levelOrder: 7, title: 'The First Space Patrol', description: 'A standing fleet or guard is raised to patrol the space around the planet.' },

  { levelOrder: 8, title: 'The First Voyage to Another Planet', description: 'A crew travels to the system\u2019s next world and returns.' },
  { levelOrder: 8, title: 'The First Landing on Another World', description: 'The first landing on a neighbouring planet is made and recorded.' },

  { levelOrder: 9, title: 'Precise Interplanetary Travel', description: 'Journeys between worlds become routine and exactly scheduled.' },

  { levelOrder: 10, title: 'The First Colony Is Founded', description: 'A permanent settlement is built on another world.' },
  { levelOrder: 10, title: 'The First Colonial Rebellion', description: 'A colony breaks with its home world.' },

  { levelOrder: 11, title: 'The First Terraforming Project', description: 'The species begins reshaping another world\u2019s air, water and soil.' },

  { levelOrder: 12, title: 'The First Faster-Than-Light Jump', description: 'A craft crosses to another star and returns.' },
  { levelOrder: 12, title: 'First Contact with Another Civilization', description: 'Envoys from another star arrive in the system and open contact with the world\u2019s leaders.' },
  { levelOrder: 12, title: 'Joining an Interstellar Union', description: 'The world is formally admitted into a union of many worlds, gaining its protection, trade and laws.' },

  { levelOrder: 13, title: 'The First Journey Through Time', description: 'A traveller moves along time rather than through space.' },

  { levelOrder: 14, title: 'Matter Is Transmuted', description: 'Any substance is transformed into another by technology.' },

  { levelOrder: 15, title: 'The First Personal Transmutation', description: 'A being reshapes matter by will alone.' },
];

// Templates paired with the universe's own level records (empty until the ladder exists)
export const templatesForLevels = (levels) => {
  const byOrder = new Map();
  (levels || []).forEach((l) => byOrder.set(Number(l.order_index) || 0, l));
  return TIMELINE_TEMPLATES
    .map((t) => ({ ...t, level: byOrder.get(t.levelOrder) }))
    .filter((t) => t.level);
};