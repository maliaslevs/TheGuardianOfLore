/**
 * Error guard — imported first in main.jsx.
 *
 * The PRIMARY guard is the inline <script> at the top of <head> in
 * index.html, which runs before the platform's unhandled-errors-handlers.js,
 * the Vite HMR client, and the Base44 SDK. This file is a fallback that
 * re-applies the same patches idempotently (in case the inline script was
 * stripped or the module is loaded in a non-browser context).
 */

// --- 1. Harden JSON.parse against ALL SyntaxErrors ---
if (!JSON.parse._guarded) {
  const _originalParse = JSON.parse;
  const _guarded = function (text, reviver) {
    if (text === undefined || text === null || text === '') return null;
    try {
      return _originalParse.call(this, text, reviver);
    } catch (e) {
      if (e instanceof SyntaxError) return null;
      throw e;
    }
  };
  _guarded._guarded = true;
  JSON.parse = _guarded;
}

// --- 2. Harden Response.json() against empty / malformed bodies ---
if (typeof Response !== 'undefined' && Response.prototype.json && !Response.prototype.json._guarded) {
  const _originalJson = Response.prototype.json;
  const _guardedJson = function () {
    return _originalJson.call(this).catch((err) => {
      if (err instanceof SyntaxError) return null;
      throw err;
    });
  };
  _guardedJson._guarded = true;
  Response.prototype.json = _guardedJson;
}