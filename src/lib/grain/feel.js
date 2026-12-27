// Notes on a picture of a material what it is of (see wear.js): a kind of stuff, or '' for none.
//   run: which way wood runs in it: 'v' up, 'u' across · 'free': it is only grain, so each piece may have one of its own instead
export const feel = (t, stuff, run) => { t.userData.stuff = stuff; if (run) t.userData.grain = run; return t; };
