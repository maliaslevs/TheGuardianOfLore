// Configurable relationship type presets per category — inspired by World Anvil / VVD
// bidirectional: true means the relationship is symmetric (A is ally of B ↔ B is ally of A)
export const RELATIONSHIP_TYPES = {
  character: [
    { type: 'ally', label: 'Ally of', bidirectional: true, color: '#10b981' },
    { type: 'enemy', label: 'Enemy of', bidirectional: true, color: '#ef4444' },
    { type: 'family', label: 'Family of', bidirectional: true, color: '#f59e0b' },
    { type: 'mentor', label: 'Mentor of', bidirectional: false, color: '#8b5cf6' },
    { type: 'apprentice', label: 'Apprentice of', bidirectional: false, color: '#8b5cf6' },
    { type: 'lover', label: 'Lover of', bidirectional: true, color: '#ec4899' },
    { type: 'rival', label: 'Rival of', bidirectional: true, color: '#f97316' },
    { type: 'member_of', label: 'Member of', bidirectional: false, color: '#3b82f6' },
    { type: 'leader_of', label: 'Leader of', bidirectional: false, color: '#3b82f6' },
    { type: 'knows', label: 'Knows', bidirectional: true, color: '#6b7280' },
    { type: 'parent_of', label: 'Parent of', bidirectional: false, color: '#f59e0b' },
    { type: 'child_of', label: 'Child of', bidirectional: false, color: '#f59e0b' },
    { type: 'sibling_of', label: 'Sibling of', bidirectional: true, color: '#f59e0b' },
  ],
  location: [
    { type: 'located_in', label: 'Located in', bidirectional: false, color: '#10b981' },
    { type: 'capital_of', label: 'Capital of', bidirectional: false, color: '#8b5cf6' },
    { type: 'governed_by', label: 'Governed by', bidirectional: false, color: '#3b82f6' },
    { type: 'contains', label: 'Contains', bidirectional: false, color: '#10b981' },
    { type: 'neighbor_of', label: 'Neighbor of', bidirectional: true, color: '#6b7280' },
    { type: 'founded_by', label: 'Founded by', bidirectional: false, color: '#f59e0b' },
    { type: 'ruled_by', label: 'Ruled by', bidirectional: false, color: '#ef4444' },
    { type: 'destroyed_by', label: 'Destroyed by', bidirectional: false, color: '#ef4444' },
  ],
  faction: [
    { type: 'member_of', label: 'Member of', bidirectional: false, color: '#3b82f6' },
    { type: 'allied_with', label: 'Allied with', bidirectional: true, color: '#10b981' },
    { type: 'enemy_of', label: 'Enemy of', bidirectional: true, color: '#ef4444' },
    { type: 'led_by', label: 'Led by', bidirectional: false, color: '#8b5cf6' },
    { type: 'rival_of', label: 'Rival of', bidirectional: true, color: '#f97316' },
    { type: 'subfaction_of', label: 'Subfaction of', bidirectional: false, color: '#6b7280' },
    { type: 'parent_org_of', label: 'Parent organization of', bidirectional: false, color: '#6b7280' },
    { type: 'controls', label: 'Controls', bidirectional: false, color: '#ef4444' },
  ],
  artifact: [
    { type: 'owned_by', label: 'Owned by', bidirectional: false, color: '#3b82f6' },
    { type: 'created_by', label: 'Created by', bidirectional: false, color: '#8b5cf6' },
    { type: 'stored_at', label: 'Stored at', bidirectional: false, color: '#10b981' },
    { type: 'used_by', label: 'Used by', bidirectional: false, color: '#f59e0b' },
    { type: 'imbued_with', label: 'Imbued with', bidirectional: false, color: '#ec4899' },
    { type: 'forged_in', label: 'Forged in', bidirectional: false, color: '#f97316' },
    { type: 'cursed_by', label: 'Cursed by', bidirectional: false, color: '#ef4444' },
    { type: 'sought_by', label: 'Sought by', bidirectional: false, color: '#6b7280' },
  ],
  event: [
    { type: 'caused_by', label: 'Caused by', bidirectional: false, color: '#ef4444' },
    { type: 'resulted_in', label: 'Resulted in', bidirectional: false, color: '#10b981' },
    { type: 'occurred_at', label: 'Occurred at', bidirectional: false, color: '#6b7280' },
    { type: 'involved', label: 'Involved', bidirectional: false, color: '#3b82f6' },
    { type: 'triggered_by', label: 'Triggered by', bidirectional: false, color: '#f59e0b' },
    { type: 'ended_by', label: 'Ended by', bidirectional: false, color: '#8b5cf6' },
  ],
  history: [
    { type: 'part_of', label: 'Part of', bidirectional: false, color: '#0891b2' },
    { type: 'preceded_by', label: 'Preceded by', bidirectional: false, color: '#6b7280' },
    { type: 'followed_by', label: 'Followed by', bidirectional: false, color: '#6b7280' },
    { type: 'caused_by', label: 'Caused by', bidirectional: false, color: '#ef4444' },
    { type: 'resulted_in', label: 'Resulted in', bidirectional: false, color: '#10b981' },
    { type: 'involved', label: 'Involved', bidirectional: false, color: '#3b82f6' },
    { type: 'occurred_during', label: 'Occurred during', bidirectional: false, color: '#8b5cf6' },
    { type: 'documented_in', label: 'Documented in', bidirectional: false, color: '#f59e0b' },
  ],
  religion: [
    { type: 'worshipped_by', label: 'Worshipped by', bidirectional: false, color: '#a855f7' },
    { type: 'deity_of', label: 'Deity of', bidirectional: false, color: '#a855f7' },
    { type: 'opposed_to', label: 'Opposed to', bidirectional: true, color: '#ef4444' },
    { type: 'aligned_with', label: 'Aligned with', bidirectional: true, color: '#10b981' },
    { type: 'derived_from', label: 'Derived from', bidirectional: false, color: '#6b7280' },
    { type: 'sacred_to', label: 'Sacred to', bidirectional: false, color: '#f59e0b' },
    { type: 'practiced_in', label: 'Practiced in', bidirectional: false, color: '#3b82f6' },
    { type: 'led_by', label: 'Led by', bidirectional: false, color: '#8b5cf6' },
  ],
  deity: [
    { type: 'worshipped_by', label: 'Worshipped by', bidirectional: false, color: '#eab308' },
    { type: 'member_of', label: 'Pantheon of', bidirectional: false, color: '#a855f7' },
    { type: 'parent_of', label: 'Parent of', bidirectional: false, color: '#3b82f6' },
    { type: 'child_of', label: 'Child of', bidirectional: false, color: '#3b82f6' },
    { type: 'consort_of', label: 'Consort of', bidirectional: true, color: '#ec4899' },
    { type: 'rival_of', label: 'Rival of', bidirectional: true, color: '#ef4444' },
    { type: 'allied_with', label: 'Allied with', bidirectional: true, color: '#10b981' },
    { type: 'champion', label: 'Champion is', bidirectional: false, color: '#f59e0b' },
  ],
  illness: [
    { type: 'afflicts', label: 'Afflicts', bidirectional: false, color: '#65a30d' },
    { type: 'caused_by', label: 'Caused by', bidirectional: false, color: '#ef4444' },
    { type: 'cured_by', label: 'Cured by', bidirectional: false, color: '#10b981' },
    { type: 'treated_by', label: 'Treated by', bidirectional: false, color: '#3b82f6' },
    { type: 'carried_by', label: 'Carried by', bidirectional: false, color: '#f59e0b' },
    { type: 'found_in', label: 'Found in', bidirectional: false, color: '#6b7280' },
    { type: 'variant_of', label: 'Form of', bidirectional: false, color: '#8b5cf6' },
  ],
  curse: [
    { type: 'afflicts', label: 'Afflicts', bidirectional: false, color: '#be185d' },
    { type: 'cast_by', label: 'Cast by', bidirectional: false, color: '#8b5cf6' },
    { type: 'bound_to', label: 'Bound to', bidirectional: false, color: '#f59e0b' },
    { type: 'caused_by', label: 'Caused by', bidirectional: false, color: '#ef4444' },
    { type: 'broken_by', label: 'Broken by', bidirectional: false, color: '#10b981' },
    { type: 'causes', label: 'Causes', bidirectional: false, color: '#f97316' },
  ],
  custom: [
    { type: 'related_to', label: 'Related to', bidirectional: true, color: '#6b7280' },
  ],
};

export function getTypesForCategory(category) {
  return RELATIONSHIP_TYPES[category] || RELATIONSHIP_TYPES.custom;
}

export function getTypeInfo(typeStr, category) {
  const types = getTypesForCategory(category);
  return types.find(t => t.type === typeStr) || { type: typeStr, label: typeStr.replace(/_/g, ' '), bidirectional: false, color: '#6b7280' };
}