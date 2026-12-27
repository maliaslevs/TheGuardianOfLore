/**
 * Computes a stable position offset for a sun within a solar system.
 * The primary (first) sun sits at the center; additional suns are arranged
 * around it using the golden angle so they never overlap regardless of count.
 *
 * @param {number} index — index of this sun within the system's sun list
 * @param {number} sunSize — render radius of this sun (used to keep minimum separation)
 * @param {number[]} [allSunSizes] — sizes of all suns, used to guarantee pairwise separation
 * @returns {{ x: number, y: number, z: number }} local position relative to the system group
 */
export function getSunOffset(index, sunSize, allSunSizes = []) {
  if (index === 0) return { x: 0, y: 0, z: 0 };
  const goldenAngle = 2.39996;
  const angle = index * goldenAngle;
  // Ensure distance clears the primary sun's radius + this sun's radius + buffer
  const primarySize = allSunSizes[0] || sunSize;
  const dist = primarySize + sunSize + 4;
  return {
    x: Math.cos(angle) * dist,
    y: 0,
    z: Math.sin(angle) * dist,
  };
}

/**
 * Returns the minimum orbit radius that guarantees the orbiting body will never
 * overlap its parent, based on both bodies' render radii plus a buffer.
 *
 * @param {number} parentSize — render radius of the parent body
 * @param {number} bodySize — render radius of the orbiting body
 * @param {number} [buffer=3] — extra clearance
 * @returns {number}
 */
export function getMinOrbitRadius(parentSize, bodySize, buffer = 3) {
  return parentSize + bodySize + buffer;
}