// In-app replacements for the browser's confirm(), alert() and prompt(), drawn
// in the app's theme by <DialogHost /> (mounted once in App).
//
//   if (!(await confirmDialog({ title: 'Delete the pin?', message: '…', confirmLabel: 'Delete', danger: true }))) return;
//   await alertDialog('Create a landmass first.');
//   const name = await promptDialog({ title: 'Name', defaultValue: 'Copy' }); // null if cancelled
//
// Each takes an options object or just the message text.
// A confirm can carry a tick box: tick: { label, hint, on }. It then resolves
// { ticked } instead of true. With several, ticks: [{ key, label, hint, on }],
// ticked is { key: true or false, … }.

const listeners = new Set();
const pending = [];

export function subscribeDialogs(fn) {
  listeners.add(fn);
  pending.splice(0).forEach(fn);
  return () => listeners.delete(fn);
}

function open(kind, opts) {
  const o = typeof opts === 'string' ? { message: opts } : (opts || {});
  return new Promise((resolve) => {
    const req = { kind, ...o, resolve };
    if (listeners.size) listeners.forEach((fn) => fn(req));
    else pending.push(req); // shown as soon as the dialog host mounts
  });
}

/** Resolves true (OK) or false (Cancel). */
export const confirmDialog = (opts) => open('confirm', opts);
/** The usual question before deleting: what ('the era “Dawn”'), and what goes with it. */
export const confirmDelete = (what, message, more = {}) =>
  confirmDialog({ title: `Delete ${what}?`, message: message || 'This cannot be undone.', confirmLabel: 'Delete', danger: true, ...more });
/** Resolves when dismissed. */
export const alertDialog = (opts) => open('alert', opts);
/** choices: [{ label, value }] · resolves the picked value, or null when cancelled. */
export const chooseDialog = (opts) => open('choose', opts);
/** Resolves the typed text, or null when cancelled. */
export const promptDialog = (opts) => open('prompt', opts);