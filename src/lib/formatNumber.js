// Number formatting utilities for consistent display across the app.

/**
 * Format an integer with thousands separators (commas).
 * @param {number} n
 * @returns {string}
 */
export function formatNumber(n) {
  if (n == null || isNaN(n)) return '0';
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
}

/**
 * Format a number with thousands separators and a fixed number of decimal places.
 * @param {number} n
 * @param {number} decimals - default 2
 * @returns {string}
 */
export function formatDecimal(n, decimals = 2) {
  if (n == null || isNaN(n)) return (0).toFixed(decimals);
  return Number(n).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Format a stardate value: commas for thousands, 2 decimal places.
 * @param {number} n
 * @returns {string}
 */
export function formatStardate(n) {
  return formatDecimal(n, 2);
}