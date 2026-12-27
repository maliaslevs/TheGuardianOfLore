// Turning what is being moved with the scroll wheel: a notch of the wheel, or a short swipe on a touchpad, is one step.
//   turn = wheelTurn(); turn(event) → degrees to turn, clockwise seen from above (0: not yet). Shift: finer steps.
export const isZoom = (e) => !!(e.ctrlKey || e.metaKey); // (a pinch on a touchpad arrives like this too)
export default function wheelTurn() {
  let sum = 0, at = 0, stepped = 0;
  return (e) => {
    const now = e.timeStamp || Date.now(), d = (e.deltaY || e.deltaX || 0) * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 300 : 1);
    if (now - at > 250 || Math.sign(d) !== Math.sign(sum)) sum = 0;
    at = now; sum += d; if (Math.abs(sum) < 28 || now - stepped < 45) return 0;
    const way = Math.sign(sum); sum = 0; stepped = now; return way * (e.shiftKey ? 5 : 15);
  };
}
// A piece that is only chosen turns while the pointer is on it. Whether it is gets asked when a scroll begins, and holds for
// all of that scroll: so zooming or walking towards something never turns into turning it halfway.
//   on = wheelOn(); on(event, () => is the pointer on the piece?)
export function wheelOn() { let at = -1e9, x = 0, y = 0, mine = false; return (e, ask) => { const now = e.timeStamp || Date.now(); if (now - at > 400 || (Math.hypot(e.clientX - x, e.clientY - y) > 12 && !mine)) { mine = !!ask(); x = e.clientX; y = e.clientY; } at = now; return mine; }; }
export const turnBy = (deg, by) => ((((deg || 0) + by) % 360) + 360) % 360;
