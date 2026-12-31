import { ofItsOwn } from './living';

// Where a living creature (see living.js) goes by itself: about its home, after you, or nowhere. It only ever moves as far as its
// feet have carried it, turns no tighter than its length lets it, walks round what stands in its way and steps aside for you.
//   acts, usual(act): what it can do and how fast, metres a second · long: metres, nose to tail · seed · way: 'roam' | 'stay' | 'follow'
//   home: { x, z, yaw } · far: how far it goes from there, metres · shy: how near you may come before it runs off, metres (0: it isn't)
//   nosy: from how far it notices you and is curious, metres (0: it isn't) · comes: it walks up to you then, or else only looks up
//   can(x, z, y, from) → may it be there, coming from { x, z } · stand(x, z, y) → has all of it room there, turned any way (where it stops) · floor(x, z, y) → how high the ground is there, for one who is at y · sky: how high above the ground it may fly (0: it does not) · airy: up there nothing is in its way · slopes: the ground has hills, so its body slopes with them
//   hang: how high above the ground one is that has no feet to stand on
//   → { x, y (its feet, above 0), z, yaw, act, lean: how far its body slopes uphill, moved: has it changed place, step(dt, creature, eye { x, z, y } or null), set({ way, home, far, … }), rest(): back home }
const { PI, abs, max, min, sin, cos, atan2, hypot, exp } = Math, TAU = PI * 2, clamp = (v, a, b) => max(a, min(b, v)), wrap = (a) => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; };
const GOES = new Set(['walk', 'run', 'fly', 'swim']);
export function diceOf(seed) { let s = Math.floor(abs(seed) * 7919 + 13) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function createRoamer(first) {
  const o = { acts: ['stand'], usual: () => 0, long: 1, seed: 1, way: 'roam', home: { x: 0, z: 0, yaw: 0 }, far: 5, shy: 0, nosy: 0, comes: true, can: () => true, floor: () => 0, sky: 0, hang: 0, ...first }, dice = diceOf(o.seed), has = (a) => o.acts.includes(a), feet = has('stand') || has('walk');
  const st = { x: o.home.x, z: o.home.z, y: 0, yaw: o.home.yaw || 0, act: feet ? 'stand' : o.acts[0], alt: feet ? 0 : o.hang, lean: 0, moved: false }; let climb = 0; /* lean: how far its body slopes up the hill or the stairs, its head end up · climb: how steep the stairs under it are */ st.y = (o.home.y ?? o.floor(st.x, st.z, 0)) + st.alt;
  let tries = 0, goal = null, left = 1 + dice() * 4, trail = [], last = null, stuck = 0, wary = 0, pivot = 0, calls = 0, rail = null, perch = null; /* perch: how high it is while it is on your way and no floor is under it: on a staircase */ const calm = () => ofItsOwn(o.acts.filter((a) => !GOES.has(a) || (!feet && a === o.acts[0])), dice); let idle = calm();
  // can it go from here to there in a straight line?
  const open = (ax, az, bx, bz, y) => { const l = hypot(bx - ax, bz - az), n = max(1, Math.ceil(l / max(0.22, min(o.long * 0.4, 3)))); for (let i = 1; i <= n; i++) if (!o.can(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, y, { x: ax + ((bx - ax) * (i - 1)) / n, z: az + ((bz - az) * (i - 1)) / n })) return false; return true; };
  const short = () => max(0.18, o.long * 0.35); // how near to where it goes it stops
  // somewhere to go: near: at least so far off · from: away from there
  const seek = (least, most, from = null) => { // (a few tries at a time, as looking takes a while where much stands about)
    for (let q = 0; q < 5; q++) { const i = tries++ % 16;
      const base = from ? atan2(st.x - from.x, st.z - from.z) : st.yaw, a = base + (dice() - 0.5) * (from ? 1.2 + i * 0.25 : 1.6 + i * 0.35), l = (least + (max(least, most) - least) * dice()) * (i > 9 ? 0.6 : 1), x = st.x + sin(a) * l, z = st.z + cos(a) * l;
      if (!from && hypot(x - o.home.x, z - o.home.z) > o.far && hypot(x - o.home.x, z - o.home.z) > hypot(st.x - o.home.x, st.z - o.home.z) - l * 0.5) continue; if (open(st.x, st.z, x, z, st.y - st.alt) && (hunt > 3 || !o.stand || o.stand(x - sin(a) * short(), z - cos(a) * short(), st.y - st.alt))) return { x, z };
    } return null;
  };
  const go = (act, to, extra = 0) => { goal = to; st.act = act; const v = o.usual(act) || 0.3; left = to ? (hypot(to.x - st.x, to.z - st.z) / v) * 1.8 + 3 + (o.long * 3) / v + extra : 3; }, stop = () => { goal = null; rail = null; if (st.act !== 'fly' || !feet) { st.act = feet ? 'stand' : o.acts[0]; } left = 1.5 + dice() * 5; };
  // it has nothing to do: what now?
  const choose = () => {
    if (o.way === 'stay' || o.way === 'follow') { goal = null; idleOn = true; left = 4 + dice() * 5; return; } idleOn = false; const away = hypot(st.x - o.home.x, st.z - o.home.z), r = dice(), fast = has('run') && o.far > o.long * 5, gait = !feet ? (has('swim') ? 'swim' : o.acts[0]) : fast && r > 0.9 ? 'run' : 'walk';
    if (o.sky > 0.6 && has('fly') && feet && dice() < 0.22) { const to = seek(min(o.far, o.long * 4), o.far * 1.6); if (to) { go('fly', to, 3); return; } }
    if (has(gait) && (dice() < 0.52 || away > o.far || (cramped < 3 && o.stand && !o.stand(st.x, st.z, st.y - st.alt) && ++cramped))) { const to = away > o.far * 1.05 && open(st.x, st.z, o.home.x, o.home.z, st.y - st.alt) ? { x: o.home.x + (dice() - 0.5) * o.far * 0.5, z: o.home.z + (dice() - 0.5) * o.far * 0.5 } : seek(max(o.long * 1.1, 0.7), max(o.long * 2, min(o.far, gait === 'run' ? 40 : 14))); if (to) { hunt = 0; go(gait, to); return; } if (++hunt < 5) { left = 0.06; return; } hunt = 0; }
    cramped = 0; goal = null; const quiet = [['stand', 3], ['graze', 2.6], ['rest', 0.9]].filter(([a]) => has(a) && a !== st.act), all = quiet.reduce((n, q) => n + q[1], 0); let k = dice() * all; st.act = (quiet.find((q) => (k -= q[1]) <= 0) || quiet[0] || [feet ? 'stand' : o.acts[0]])[0]; left = st.act === 'rest' ? 9 + dice() * 16 : 3 + dice() * 7;
  }; let idleOn = false, hunt = 0, cramped = 0;
  // after you: the way you went is a way it can go
  const tail = (eye, near) => {
    if (!trail.length || hypot(eye.x - trail.at(-1).x, eye.z - trail.at(-1).z) > 0.3 || abs(eye.y - trail.at(-1).y) > 0.25) { const p = trail.at(-1), up = p ? abs(eye.y - p.y) : 0; if (p && (up > max(0.3, hypot(eye.x - p.x, eye.z - p.z) * 1.6) || hypot(eye.x - p.x, eye.z - p.z) > 3)) trail = []; trail.push({ x: eye.x, z: eye.z, y: eye.y }); if (trail.length > 400) { trail.shift(); if (rail) rail -= 1; } if (rail >= trail.length) rail = null; } // (up a lift or through a door it can't come after you)
    const d = hypot(eye.x - st.x, eye.z - st.z), at = st.y - st.alt, up = abs(eye.y - at), floors = up > 0.35 || perch !== null; if (d < near && (up < 0.35 || d < 0.8) && up < 0.9) return null; if (!floors && open(st.x, st.z, eye.x, eye.z, st.y - st.alt)) { rail = null; return { x: eye.x, z: eye.z, d }; }
    if (rail !== null) return trail[rail] ? { x: trail[rail].x, z: trail[rail].z, d } : null; if (calls++ % 6 && goal && hypot(goal.x - st.x, goal.z - st.z) > 0.3) return { x: goal.x, z: goal.z, d };
    let best = -1, least = 0.7; trail.forEach((p, i) => { const l = hypot(p.x - st.x, p.z - st.z, (p.y - at) * 1.5); if (l <= least + 0.05) { least = min(l, least); best = i; } }); if (best >= 0 && trail[best + 1]) { rail = best + 1; return { x: trail[rail].x, z: trail[rail].z, d }; } // (it is on your way: along it, wherever that goes)
    for (let i = trail.length - 1; i >= 0; i--) { const p = trail[i]; if (abs(p.y - at) < 0.3 && open(st.x, st.z, p.x, p.z, st.y - st.alt)) return { x: p.x, z: p.z, d }; } return null;
  };
  const steer = (dt, creature, v, to, way) => { // one moment of going somewhere → what it was told
    const b = atan2(to.x - st.x, to.z - st.z), d = wrap(b - st.yaw), tight = o.long * (0.26 + 0.3 * clamp(v / (o.usual('run') || v || 1), 0, 1)) + 0.05, most = min(3, max(v, 0.12 * o.long) / tight), turn = clamp(d * 2.2, -1, 1) * most; return { v, turn, d, way, say: clamp(d * 1.4, -1, 1) };
  };

  // curious: it looks up, comes over, stops a little way before you, looks at you for a while and goes back to what it was doing
  let visit = null, sated = dice() * 5, spin = false, tall = 0; // (tall: the taller, the further off it stops, so that you see all of it)
  const keen = 1 + dice() * 0.5, keeps = () => (o.long * 0.5 + 1.8 + max(0, tall - 1.6) * 0.8) * keen, enough = (eye) => { visit = null; spin = false; sated = 30 + dice() * 45; if (st.act !== 'fly') stop(); left = 0.5 + dice() * 2; const to = seek(o.long * 1.5 + 3, o.long * 3 + 9, eye); if (to) go(!feet ? st.act : has('walk') ? 'walk' : st.act, to); };
  const intoYou = (x, z) => { if (!(o.nosy > 0) || o.way !== 'roam' || !last || !lastLevel) return false; const d = hypot(last.x - x, last.z - z); return d < o.long * 0.5 + 0.5 && d < hypot(last.x - st.x, last.z - st.z); }; let lastLevel = false; // (a curious one never walks into you)
  const curious = (dt, eye, near) => {
    const v = visit; v.left -= dt; v.after -= dt; v.wait -= dt; if (v.left <= 0 || v.seen <= 0) { enough(eye); return; } if (v.wait > 0 && goal) return;
    if (v.after <= 0 && o.comes && !v.here && near > keeps() + short() + (goal ? 0 : 0.8 + o.long * 0.15)) {
      if (hypot(st.x - o.home.x, st.z - o.home.z) > o.far + o.nosy + 30) { enough(eye); return; } const k = (l) => ({ x: eye.x + ((st.x - eye.x) / near) * l, z: eye.z + ((st.z - eye.z) / near) * l }); spin = false;
      if (v.wings && near > 14 + o.long * 3) { v.wings = false; go('fly', k(keeps() + o.long * 2.5), 3); return; } goal = k(keeps()); st.act = !feet ? (has('swim') ? 'swim' : o.acts[0]) : has('walk') ? 'walk' : st.act; left = 3; return;
    }
    if (goal) stop(); if (feet) st.act = has('stand') ? 'stand' : st.act; if (v.after <= 0) v.seen -= dt;
  };

  const api = {
    get x() { return st.x; }, get y() { return st.y; }, get z() { return st.z; }, get yaw() { return st.yaw; }, get act() { return st.act; }, get up() { return st.alt; }, get lean() { return st.lean; }, get moved() { return st.moved; }, get goal() { return goal; }, get wary() { return wary > 0; }, get visits() { return !!visit; },
    set(more) { const way = o.way, home = o.home; Object.assign(o, more); if (more.acts) idle = calm(); if (o.way !== way) { goal = rail = null; trail = []; left = 0.4; } if (more.home && (home.x !== o.home.x || home.z !== o.home.z) && more.jump) api.rest(); },
    rest() { goal = rail = null; trail = []; last = null; visit = null; spin = false; st.x = o.home.x; st.z = o.home.z; st.yaw = o.home.yaw || 0; st.act = feet ? 'stand' : o.acts[0]; st.alt = feet ? 0 : o.hang; perch = null; st.y = (o.home.y ?? o.floor(st.x, st.z, 0)) + st.alt; left = 1 + dice() * 3; wary = 0; st.lean = climb = 0; },
    step(dt, creature, eye = null) {
      dt = min(0.1, dt); st.moved = false; tall = creature.size?.y || o.long * 0.5; left -= dt; wary = max(0, wary - dt); sated = max(0, sated - dt); const near = eye ? hypot(eye.x - st.x, eye.z - st.z) : Infinity, level = eye && abs((eye.y || 0) - (st.y - st.alt)) < 2.5, coming = last && eye ? (hypot(last.x - st.x, last.z - st.z) - near) / max(dt, 1e-3) : 0; last = eye ? { x: eye.x, z: eye.z } : null; lastLevel = !!level;
      const air = st.act === 'fly' && feet, minds = o.way === 'roam' && o.nosy > 0 && eye && abs((eye.y || 0) - (st.y - st.alt)) < 3 + near * 0.7 && near < o.nosy * (visit ? 1.6 : 1); if (visit && !minds) { visit = null; spin = false; if (!air) stop(); }
      if (minds && !visit && sated <= 0 && wary <= 0 && !air) { visit = { after: 0.6 + dice() * 2.4, left: 60 + dice() * 30, seen: 9 + dice() * 14, wait: 0, tries: 0, here: false, wings: o.sky > 0.6 && has('fly') && dice() < 0.6 }; stop(); }
      // ── what it wants ──
      let want = null; const still = !goal && !rail;
      if (o.way === 'follow' && eye) { const reach = perch !== null ? o.long * 0.3 + 0.5 : o.long * 0.5 + (still ? 2.1 : 1.35), to = tail(eye, reach); if (to) { goal = to; const quick = has('run') && to.d > 6 + o.long * 2, a = !feet ? (has('swim') ? 'swim' : o.acts[0]) : quick ? 'run' : 'walk'; if (o.sky > 0.6 && has('fly') && feet && to.d > 14) st.act = 'fly'; else if (st.act !== 'fly' || st.alt < 0.1) st.act = has(a) ? a : st.act; left = 3; idleOn = false; } else if (!still) stop(); }
      else if (o.way === 'roam' && o.shy > 0 && level && near < o.shy && (wary <= 0 || !goal)) { // it is wild: off it goes
        const to = seek(o.shy * 1.2, o.shy * 2.4, eye) || seek(o.long * 2, o.shy, eye); if (to) { go(has('fly') && feet && o.sky > 0.6 && o.long < 2.2 ? 'fly' : has('run') ? 'run' : 'walk', to); wary = 4; }
      } else if (o.way === 'roam' && level && near < o.long * 0.5 + 0.75 && coming > 0.15 && still && wary <= 0) { const to = seek(o.long * 0.8 + 0.6, o.long * 2 + 1, eye); wary = 2.5; spin = false; if (to) go(!feet ? st.act : has('walk') ? 'walk' : st.act, to); } // you want to come past
      else if (visit && wary <= 0 && !air) curious(dt, eye, max(1e-3, near));
      if (goal && o.way !== 'follow' && (hypot(goal.x - st.x, goal.z - st.z) < short() || left <= 0)) { if (st.act === 'fly' && feet) goal = null; else stop(); } if (st.act === 'fly' && feet && !goal && st.alt < 0.04) { st.alt = 0; st.act = 'stand'; stop(); }
      if (!goal && left <= 0 && !visit && !(st.act === 'fly' && feet)) choose(); if (idleOn && !goal && !(st.act === 'fly' && feet)) st.act = perch !== null && has('stand') ? 'stand' : idle(dt); if (o.way === 'follow' && !goal && near < o.long + 2.5 && coming > 0.4 && has('stand')) st.act = 'stand';
      // ── how it goes there ──
      const moves = GOES.has(st.act); let v = moves ? o.usual(st.act) : 0, turn = 0, say = 0;
      if (moves && goal) { const q = steer(dt, creature, v, goal), to = hypot(goal.x - st.x, goal.z - st.z); if (abs(q.d) > 0.9 && st.act !== 'run') v *= 0.6; else if (st.act === 'run' && abs(q.d) > 0.9) v *= 0.5; if (o.way === 'follow' && st.act !== 'fly') v = min(v, max(o.usual('walk') || v, (to - o.long * 0.4) * 1.5)); if (st.act !== 'fly') v = min(v, max(o.usual(st.act) * 0.35, to * 1.6)); turn = q.turn; say = q.say; } else if (moves && !goal) { if (st.act === 'fly' && feet) { v *= clamp(st.alt / 1.5, 0.15, 0.7); } else v = 0; }
      // looks at you while it has nothing better to do
      const see = eye && (visit || (level && near < 3.5 + o.long * 2.5)) && !['rest', 'graze'].includes(st.act), rel = see ? wrap(atan2(eye.x - st.x, eye.z - st.z) - st.yaw) : 0, look = see && abs(rel) < 1.9 && (!moves || visit || o.way === 'follow') ? [clamp(rel, -1.2, 1.2), clamp(atan2(st.y + (creature.size?.y || o.long * 0.5) * 0.85 - ((eye.y || 0) + 1.5), max(0.5, near - o.long * 0.4)), -0.6, 0.6)] : null;
      if (visit && !goal && !moves && visit.after <= 0) { const to = wrap(atan2(eye.x - st.x, eye.z - st.z) - st.yaw); spin = abs(to) > (spin ? 0.15 : 0.7); if (spin) say = to; } else spin = false; // it steps round to face you
      if (spin) { creature.step(dt, { act: has('walk') ? 'walk' : st.act, speed: (o.usual('walk') || o.usual(st.act) || 0.3) * 0.4, turn: clamp(say, -1, 1), look, ground: api.uneven || null }); st.yaw = wrap(st.yaw + clamp(say * 2, -1, 1) * dt * min(1.5, 1 / max(0.5, o.long * 0.6))); }
      if (pivot > 0) v = min(v, (o.usual('walk') || v) * 0.5); const gone = spin ? 0 : creature.step(dt, { act: st.act, speed: v, turn: say, look, ground: api.uneven || null });
      // ── where that brings it ──
      if (!spin && (gone > 1e-6 || turn)) {
        const dir = turn * dt * (moves ? clamp(gone / max(1e-6, v * dt), 0.25, 1) : 0), yaw = st.yaw + dir, x = st.x + sin(yaw) * gone, z = st.z + cos(yaw) * gone, onRail = rail !== null && o.way === 'follow'; pivot = max(0, pivot - dt);
        if (onRail || (o.airy && st.alt > 1.2) || (o.can(x, z, st.y - st.alt, st) && !intoYou(x, z))) { st.x = x; st.z = z; st.yaw = wrap(yaw); stuck = 0; st.moved = gone > 1e-6; if (onRail && trail[rail] && hypot(trail[rail].x - x, trail[rail].z - z) < 0.3) { if (trail[rail + 1]) rail += 1; else if (perch === null) rail = null; } if (onRail && trail[rail]) { const from = perch ?? st.y - st.alt; perch = from + clamp(trail[rail].y - from, -gone * 1.1, gone * 1.1); if (gone > 1e-5) climb += (clamp((perch - from) / gone, -0.8, 0.8) - climb) * (1 - exp(-gone * 5)); } }
        else { // something is in the way: it turns on the spot, stepping, toward where it is open
          stuck += dt; pivot = 0.4; const side = turn ? Math.sign(turn) : 1; st.yaw = wrap(st.yaw + side * dt * min(1.8, 1.1 / max(0.4, o.long * 0.6))); if (stuck > 1.1 && o.way !== 'follow') { stuck = 0; if (visit) { visit.wait = 2.5; visit.here = ++visit.tries > 3; } const to = seek(o.long, o.far); if (to) go(feet ? (has('walk') ? 'walk' : st.act) : st.act, to); else stop(); } else if (stuck > 3) { stuck = 0; stop(); }
        }
      }
      // ── how high ──
      if (perch !== null) { const f = o.floor(st.x, st.z, perch); if (abs(f - perch) < 0.12 && !(rail !== null && trail[rail] && abs(trail[rail].y - f) > 0.12)) perch = null; } const land = perch ?? o.floor(st.x, st.z, st.y - st.alt), aim = st.act === 'fly' && feet ? (goal ? min(o.sky, (1.2 + o.long * 2.2) * (o.airy ? 1.7 : 1)) * clamp(hypot(goal.x - st.x, goal.z - st.z) / max(1, o.long * 3), 0.25, 1) : 0) : feet ? 0 : o.hang + sin(calls * 0.002) * 0.05; if (feet) { const rate = max(0.5, o.long * 0.9); st.alt += clamp(aim - st.alt, -rate * dt * 1.1, rate * dt); if (aim === 0 && st.act !== 'fly') st.alt = max(0, st.alt - rate * dt); } else st.alt += (aim - st.alt) * (1 - exp(-dt)); const to = land + st.alt; st.y += abs(to - st.y) > 2 ? to - st.y : (to - st.y) * (1 - exp(-dt * 12));
      if (feet) { const l = o.long * 0.32, s = sin(st.yaw), c = cos(st.yaw), tip = st.alt > 0.15 ? 0 : perch !== null ? climb : o.slopes ? clamp((o.floor(st.x + s * l, st.z + c * l, st.y) - o.floor(st.x - s * l, st.z - c * l, st.y)) / (l * 2), -0.9, 0.9) : 0; st.lean += (Math.atan(tip) - st.lean) * (1 - exp(-dt * 5)); if (perch === null) climb = 0; }
      return st.moved || moves || spin || !!look;
    },
  }; return api;
}
