// ============================================================================
// Universal Stardate System
// The authoritative, persistent time standard for an entire universe.
//
// The Stardate is computed from an anchor point stored on the Universe entity:
//   - stardate_anchor_value:  the Stardate value at the anchor moment
//   - stardate_anchor_time:  real-world Unix timestamp (seconds) when anchored
//   - stardate_speed:        how many Stardate units pass per real second
//
// currentStardate = anchorValue + (now - anchorTime) * speed
//
// This ensures the Stardate NEVER resets between sessions and continuously
// increments unless manually re-anchored.
// ============================================================================

const DEFAULT_SPEED = 1;
const GOLDEN_ANGLE = 2.39996;

/**
 * Compute the current Universal Stardate for a universe.
 * @param {object|null} universe
 * @returns {number}
 */
export function getCurrentStardate(universe) {
  if (!universe) return 0;
  const anchorValue = universe.stardate_anchor_value ?? 0;
  const anchorTime = universe.stardate_anchor_time ?? (Date.now() * 0.001);
  const speed = universe.stardate_speed ?? DEFAULT_SPEED;
  const now = Date.now() * 0.001;
  return anchorValue + (now - anchorTime) * speed;
}

/**
 * Format a Universal Stardate for display.
 * @param {number} stardate
 * @param {object|null} universe
 * @returns {string}
 */
export function formatUniversalStardate(stardate, universe) {
  const epoch = universe?.stardate_epoch_name;
  const value = Number(stardate ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return epoch ? `${epoch} ${value}` : `SD ${value}`;
}

/**
 * Build the update fields to re-anchor the Stardate to a new value.
 * Call base44.entities.Universe.update(id, makeStardateAnchorUpdate(newVal)).
 * @param {number} newStardate
 * @returns {object}
 */
export function makeStardateAnchorUpdate(newStardate) {
  return {
    stardate_anchor_value: newStardate,
    stardate_anchor_time: Date.now() * 0.001,
  };
}

/**
 * Universes created before anchoring existed have no anchor time, which made
 * the Stardate restart from 0 on every visit. Persist an anchor once.
 */
export async function ensureStardateAnchor(universe, base44) {
  if (!universe || universe.stardate_anchor_time != null) return universe;
  const patch = makeStardateAnchorUpdate(universe.stardate_anchor_value ?? 0);
  await base44.entities.Universe.update(universe.id, patch);
  return { ...universe, ...patch };
}

/**
 * Default Stardate fields for a newly created universe.
 * @param {string} epochName
 * @returns {object}
 */
export function initStardateFields(epochName = 'SD') {
  const now = Date.now() * 0.001;
  return {
    stardate_anchor_value: 0,
    stardate_anchor_time: now,
    stardate_speed: DEFAULT_SPEED,
    stardate_epoch_name: epochName,
  };
}

export { GOLDEN_ANGLE };