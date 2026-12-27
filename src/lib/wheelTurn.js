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
export const turnBy = (deg, by) => ((((deg || 0) + by) % 360) + 360) % 360;
