import { emptyPlan, blankFloor, refreshFloor } from './floorplan';
import { DEFAULT_WALL_STYLE, addWall, inPoly, newId } from './floorplanGeom';
import { lookOf, metresOf, planDefaults } from './room/planLook';
import { SHIPS } from './shipPlans';

// Trains, carriages, buses, boats, flying things and beasts with a house on
// their back, as floorplans you can furnish, walk about in and put on a map.
// Which one it is is kept in the plan (`vehicle`), so that later a trade or
// transit route can be given one to run on it: see `travelOf`.
// Lengths are metres: x from the back (0) to the front, y across, left (−) to right (+).

export const WAYS = [['rail', 'On rails'], ['road', 'On the road'], ['snow', 'Over snow'], ['beast', 'On a beast’s back'], ['water', 'On the water'], ['air', 'In the air'], ['space', 'In space']];

// ── the parts vehicles are put together from ──
// A car: { name, long, wide, rooms, door, sides, win, front, back, open }
//   rooms, from the back: [name, share of the length, fill, { open, split }]
//   door: where along it (0–1), sides: 1 right only, 2 both · win: windows { w, lo, hi, every, kind }
//   front / back: [length, width there 0–1] where it narrows · fence: what is round it when it is open
const WIDE = { w: 1.3, lo: 0.95, hi: 1.95, every: 1.75, kind: 'window_wide' }, SMALL = { w: 0.7, lo: 1.05, hi: 1.75, every: 1.6, kind: 'window' }, ROUND = { w: 0.6, lo: 1.05, hi: 1.65, every: 1.7, kind: 'window_round' };
const coach = (more) => ({ long: 15, wide: 3, door: 0.06, sides: 2, win: WIDE, ...more });
export const CARS = {
  coach: { label: 'Passenger coach', ...coach({ name: 'Passenger coach', rooms: [['Passenger coach', 1, 'rows']] }) },
  dining: { label: 'Dining car', ...coach({ name: 'Dining car', rooms: [['Dining car', 0.7, 'dining'], ['Kitchen', 0.3, 'galley']] }) },
  sleeper: { label: 'Sleeping car', ...coach({ name: 'Sleeping car', rooms: [['Vestibule', 0.13, 'none'], ['Corridor', 0.87, 'none', { split: ['Compartment', 'berths', 2.6] }]] }) },
  lounge: { label: 'Lounge car', ...coach({ name: 'Lounge car', rooms: [['Lounge car', 0.68, 'lounge'], ['Library', 0.32, 'library']] }) },
  private: { label: 'Private car', ...coach({ name: 'Private car', rooms: [['Private saloon', 0.6, 'lounge'], ['Bedroom', 0.4, 'bedroom']] }) },
  baggage: { label: 'Baggage car', ...coach({ name: 'Baggage car', long: 12, door: 0.5, win: { ...SMALL, every: 4 }, rooms: [['Baggage car', 1, 'baggage']] }) },
  goods: { label: 'Goods wagon', long: 10, wide: 2.9, door: 0.5, sides: 2, rooms: [['Goods wagon', 1, 'cargo']] },
  flat: { label: 'Open wagon', long: 10, wide: 2.9, door: 0.5, sides: 2, open: true, fence: ['board', 0.9], rooms: [['Open wagon', 1, 'cargo']] },
  metro: { label: 'Metro car', long: 16, wide: 2.9, door: 0.5, sides: 2, win: WIDE, rooms: [['Metro car', 1, 'metro']] },
  mine: { label: 'Mine cart', long: 3.4, wide: 2, door: 0.5, sides: 1, open: true, fence: ['board', 0.85], rooms: [['Mine cart', 1, 'cart']] },
  ore: { label: 'Ore cart', long: 3.4, wide: 2, door: 0.5, sides: 1, open: true, fence: ['board', 0.85], rooms: [['Ore cart', 1, 'ore']] },
};
const STEAM_CARS = ['coach', 'dining', 'sleeper', 'lounge', 'coach', 'private', 'baggage'];

// how the inside is painted, beside a vehicle's usual look
const SALOON = { finish: 'panel', ceil: 'coffers', walls: '#8a4f2c', roof: '#ece0c6', trim: '#4a2a18', wood: '#6b3c20', metal: '#c9a253', fabric: '#7a2430' };
const MODERN = { finish: 'plating', ceil: 'plating', walls: '#e3e8eb', roof: '#eef1f3', trim: '#56616c', wood: '#9aa5ae', metal: '#9aa5ae', fabric: '#2c5a8c', lights: '#f4f8ff' };
const PLAIN = { finish: 'plaster', ceil: 'plaster', walls: '#ece6d8', roof: '#f3efe4', trim: '#5d6670', wood: '#a8875c', metal: '#8d979f', fabric: '#2f6b58' };
const HOMELY = { finish: 'planks', ceil: 'planks', walls: '#b98a55', roof: '#d9bd8a', trim: '#7a3324', wood: '#8a5a32', metal: '#c9a253', fabric: '#2f6d63' };
const VELVET = { finish: 'drapes', ceil: 'tent', walls: '#7a2430', roof: '#caa45a', trim: '#5b3a20', wood: '#5e3a22', metal: '#d8b052', fabric: '#7a2430' };

// on: what it travels on (WAYS) · speed: about how many km an hour · pull: what moves it
// lift: how high its floor is above the ground (or, below 0, how far it sits in the water)
// wall, roof, band: its colours outside · out: what is built on to it outside (see landscape/vehicleParts.js)
// cars: how many it usually has, and at most; `line`: which, from the front · decks: { usual, most }
const V = (key, on, label, about, speed, more) => ({ key, on, label, about, speed, lift: 0.9, wall: '#8a5a34', roof: '#5d4430', band: '#3b332c', floor: 'wood', look: HOMELY, ...more });
export const VEHICLES = [
  V('steam_train', 'rail', 'Steam train', 'An engine and tender, with coaches, a dining car, sleepers and baggage', 80, { pull: 'steam', lift: 1.2, wall: '#7c2b2b', roof: '#3f444a', band: '#c49a4a', look: SALOON, floor: 'carpet', carpet: '#6b2f3c', cars: { usual: 4, most: 10, line: STEAM_CARS }, kinds: ['coach', 'dining', 'sleeper', 'lounge', 'private', 'baggage', 'goods', 'flat'], gangway: 'open',
    lead: [{ name: 'Tender', long: 5, wide: 2.8, open: true, fence: ['board', 1.3], rooms: [['Tender', 1, 'coal']] }, { name: 'Engine cab', long: 3, wide: 2.8, door: 0.3, sides: 2, win: SMALL, plate: true, rooms: [['Engine cab', 1, 'cab']] }], out: { front: 'steam', under: 'bogies' } }),
  V('express', 'rail', 'Express train', 'Sleek and electric, with a driver’s cab in the nose', 250, { pull: 'electric', lift: 0.9, wall: '#e8ecef', roof: '#c3ccd3', band: '#1f5fa8', look: MODERN, floor: 'carpet', carpet: '#3a5068', cars: { usual: 3, most: 10, line: ['coach', 'dining', 'coach', 'sleeper', 'coach', 'lounge'] }, kinds: ['coach', 'dining', 'sleeper', 'lounge', 'private', 'baggage'], gangway: 'closed',
    lead: [{ name: 'Front coach', long: 17, wide: 3, door: 0.08, sides: 2, win: WIDE, front: [6, 0.32], rooms: [['Front coach', 0.68, 'rows'], ['Driver’s cab', 0.32, 'driver']] }], out: { under: 'bogies', front: 'lamps', top: 'pantograph' } }),
  V('metro', 'rail', 'Metro train', 'A city train with long benches and poles to hold', 60, { pull: 'electric', lift: 1, wall: '#c9d0d6', roof: '#9aa5ae', band: '#c43c3c', look: MODERN, floor: 'plate', cars: { usual: 2, most: 8, line: ['metro'] }, kinds: ['metro'], gangway: 'closed',
    lead: [{ name: 'Front car', long: 16, wide: 2.9, door: 0.4, sides: 2, win: WIDE, rooms: [['Front car', 0.82, 'metro'], ['Driver’s cab', 0.18, 'driver']] }], out: { under: 'bogies', front: 'lamps' } }),
  V('tram', 'rail', 'Tram', 'A street tram with polished seats, one deck or two', 30, { pull: 'electric', lift: 0.7, wall: '#2f6b4a', roof: '#e6dcc0', band: '#e2c270', look: SALOON, decks: { usual: 1, most: 2, name: 'Upper deck', fill: 'rows' }, lead: [{ name: 'Tram', long: 11, wide: 2.7, door: 0.1, sides: 2, win: WIDE, rooms: [['Passenger saloon', 0.8, 'rows'], ['Driver’s platform', 0.2, 'driver']] }], out: { under: 'bogies', front: 'lamps', top: 'pole' } }),
  V('monorail', 'rail', 'Monorail', 'Glides along a single beam', 120, { pull: 'magnets', lift: 3.4, wall: '#f0f2f4', roof: '#aab6bf', band: '#e07b2f', look: MODERN, floor: 'plate', cars: { usual: 1, most: 8, line: ['coach', 'metro'] }, kinds: ['coach', 'metro', 'lounge', 'dining'], gangway: 'closed',
    lead: [{ name: 'Front car', long: 14, wide: 3, door: 0.1, sides: 2, win: WIDE, front: [3.4, 0.45], rooms: [['Front car', 0.7, 'rows'], ['Driver’s cab', 0.3, 'driver']] }], out: { under: 'beam', front: 'lamps' } }),
  V('mine_train', 'rail', 'Mine train', 'Open carts behind a little engine', 15, { pull: 'steam', lift: 0.6, wall: '#6d5a44', roof: '#4b4640', band: '#3f3a34', cars: { usual: 3, most: 12, line: ['mine', 'ore'] }, kinds: ['mine', 'ore'], gangway: 'open',
    lead: [{ name: 'Engine', long: 2.8, wide: 2, open: true, fence: ['board', 1], door: 0.5, sides: 1, rooms: [['Engine', 1, 'cab']] }], out: { under: 'carts', front: 'small_steam' } }),

  V('carriage', 'road', 'Horse-drawn carriage', 'A closed carriage for four, with a coachman’s seat', 14, { pull: 'horses', lift: 0.95, wall: '#22303f', roof: '#1b2027', band: '#c49a4a', look: VELVET, floor: 'carpet', carpet: '#6b2f3c', lead: [{ name: 'Carriage', long: 2.7, wide: 2, door: 0.5, sides: 2, win: { ...SMALL, w: 0.5, every: 0.8 }, ends: true, rooms: [['Carriage', 1, 'facing']] }], out: { under: 'spoked', front: 'horses', pairs: 1 } }),
  V('royal_carriage', 'road', 'Royal carriage', 'Gilded, with a crown on the roof and four horses', 12, { pull: 'horses', lift: 1, wall: '#c9a03c', roof: '#7a2430', band: '#f0dc9a', look: { ...VELVET, metal: '#e0b84c' }, floor: 'carpet', carpet: '#7a2430', lead: [{ name: 'Royal carriage', long: 3.4, wide: 2.3, door: 0.5, sides: 2, win: { w: 0.7, lo: 0.9, hi: 1.95, every: 1, kind: 'window_arched' }, ends: true, rooms: [['Royal carriage', 1, 'facing']] }], out: { under: 'spoked', front: 'horses', pairs: 2, top: 'crown' } }),
  V('stagecoach', 'road', 'Stagecoach', 'Carries travellers and the post between towns', 11, { pull: 'horses', lift: 1.05, wall: '#a4402c', roof: '#5b4632', band: '#d9b45a', look: HOMELY, lead: [{ name: 'Stagecoach', long: 3, wide: 2.1, door: 0.5, sides: 2, win: { ...SMALL, w: 0.6, every: 0.95 }, rooms: [['Stagecoach', 1, 'facing']] }], out: { under: 'spoked', front: 'horses', pairs: 2, top: 'luggage' } }),
  V('covered_wagon', 'road', 'Covered wagon', 'Canvas over hoops, for a long way across country', 6, { pull: 'oxen', lift: 1, wall: '#8a6a44', roof: '#ece2cc', band: '#6b4c2e', look: { ...HOMELY, ceil: 'tent', roof: '#ece2cc' }, lead: [{ name: 'Covered wagon', long: 5, wide: 2.3, door: 0, back: null, rooms: [['Covered wagon', 1, 'settler']] }], out: { under: 'spoked', front: 'horses', pairs: 1, beast: 'ox', top: 'canvas' } }),
  V('caravan', 'road', 'Traveller’s caravan', 'A painted wooden home on wheels, with a stove and a bunk', 7, { pull: 'horses', lift: 1.05, wall: '#2f7a5a', roof: '#d8b052', band: '#b23a2c', look: HOMELY, lead: [{ name: 'Caravan', long: 5.4, wide: 2.6, door: 0, win: { ...SMALL, w: 0.75, every: 2.2 }, rooms: [['Caravan', 1, 'home']] }], out: { under: 'spoked', front: 'horses', pairs: 0.5, top: 'stovepipe', back: 'steps' } }),
  V('cart', 'road', 'Market cart', 'An open cart for goods and a few passengers', 8, { pull: 'horses', lift: 0.9, wall: '#8a6a44', roof: '#8a6a44', band: '#6b4c2e', lead: [{ name: 'Cart', long: 3.8, wide: 2.2, door: 0, open: true, fence: ['board', 0.7], rooms: [['Cart', 1, 'market']] }], out: { under: 'spoked', front: 'horses', pairs: 0.5 } }),
  V('horse_bus', 'road', 'Horse omnibus', 'Seats inside, and more in the open on the roof', 10, { pull: 'horses', lift: 0.85, wall: '#b8862e', roof: '#5b4632', band: '#5a2020', look: SALOON, decks: { usual: 2, most: 2, name: 'Top deck', fill: 'rows', open: true }, lead: [{ name: 'Omnibus', long: 7, wide: 2.6, door: 0, win: WIDE, rooms: [['Omnibus', 1, 'metro']] }], out: { under: 'spoked', front: 'horses', pairs: 1, back: 'steps' } }),
  V('bus', 'road', 'Bus', 'Rows of seats and a driver at the front', 60, { pull: 'motor', lift: 0.55, wall: '#c8a23a', roof: '#e9e4d4', band: '#394149', look: PLAIN, floor: 'plate', lead: [{ name: 'Bus', long: 11, wide: 2.8, door: 0.8, sides: 1, win: WIDE, rooms: [['Bus', 1, 'bus']] }], out: { under: 'tyres', front: 'lamps' } }),
  V('double_decker', 'road', 'Double-decker bus', 'Two decks, joined by stairs at the back', 50, { pull: 'motor', lift: 0.55, wall: '#b3262b', roof: '#d9d3c4', band: '#e9e4d4', look: PLAIN, floor: 'plate', decks: { usual: 2, most: 3, name: 'Upper deck', fill: 'rows' }, lead: [{ name: 'Double-decker bus', long: 11, wide: 2.8, door: 0.8, sides: 1, win: WIDE, rooms: [['Lower deck', 1, 'bus']] }], out: { under: 'tyres', front: 'lamps' } }),
  V('motor_car', 'road', 'Motor car', 'A saloon from the early days of motoring', 70, { pull: 'motor', lift: 0.6, wall: '#233a5e', roof: '#1d2126', band: '#b9bfc4', look: { ...SALOON, fabric: '#6a4a30' }, lead: [{ name: 'Motor car', long: 3.2, wide: 2.1, door: 0.41, sides: 2, win: { ...SMALL, w: 0.75, every: 1 }, ends: true, rooms: [['Motor car', 1, 'car']] }], out: { under: 'tyres', front: 'bonnet' } }),
  V('lorry', 'road', 'Lorry', 'A cab in front and a great box for goods behind', 70, { pull: 'motor', lift: 1, wall: '#4a6f8a', roof: '#cfd4d8', band: '#2b3036', look: PLAIN, floor: 'plate', lead: [{ name: 'Lorry', long: 9.4, wide: 2.7, door: 0.83, sides: 2, win: null, rooms: [['Goods box', 0.76, 'cargo'], ['Cab', 0.24, 'driver']] }], out: { under: 'tyres', front: 'lamps' } }),
  V('camper', 'road', 'Camper van', 'A little home with a bed, a table and a kitchen', 80, { pull: 'motor', lift: 0.6, wall: '#5fa8a0', roof: '#f1ead6', band: '#f1ead6', look: { ...HOMELY, walls: '#d9c39a' }, lead: [{ name: 'Camper van', long: 6.4, wide: 2.6, door: 0.6, sides: 1, win: { ...WIDE, w: 1, every: 1.6 }, rooms: [['Living space', 0.68, 'home'], ['Cab', 0.32, 'driver']] }], out: { under: 'tyres', front: 'lamps' } }),

  V('sleigh', 'snow', 'Sleigh', 'An open sleigh drawn by reindeer', 20, { pull: 'reindeer', lift: 0.6, wall: '#8c2430', roof: '#8c2430', band: '#d8b052', floor: 'carpet', carpet: '#5f1f28', lead: [{ name: 'Sleigh', long: 3.6, wide: 2, door: 0.5, sides: 2, open: true, fence: ['board', 0.85], rooms: [['Sleigh', 1, 'benches']] }], out: { under: 'runners', front: 'horses', pairs: 2, beast: 'reindeer' } }),
  V('snow_train', 'snow', 'Snow crawler', 'A warm cabin on tracks, for ice and deep snow', 25, { pull: 'motor', lift: 1.1, wall: '#d2572c', roof: '#ece8de', band: '#2b3036', look: PLAIN, floor: 'plate', lead: [{ name: 'Snow crawler', long: 8, wide: 3, door: 0.5, sides: 2, win: { ...SMALL, w: 0.9 }, rooms: [['Cabin', 0.68, 'home'], ['Driver’s cab', 0.32, 'driver']] }], out: { under: 'tracks', front: 'lamps' } }),

  V('howdah', 'beast', 'Elephant howdah', 'A covered seat on an elephant’s back', 7, { pull: 'elephant', lift: 3.1, wall: '#9c2f3a', roof: '#d8a83c', band: '#d8a83c', look: { ...VELVET, walls: '#9c2f3a' }, floor: 'carpet', carpet: '#7a2430', lead: [{ name: 'Howdah', long: 2.6, wide: 2.1, door: 0.62, sides: 1, win: { w: 0.8, lo: 0.85, hi: 2, every: 1.2, kind: 'window_arched' }, ends: true, rooms: [['Howdah', 1, 'cushions']] }], out: { under: 'elephant', top: 'tent' } }),
  V('tortoise', 'beast', 'Great tortoise', 'A cottage on the shell of an enormous tortoise', 3, { pull: 'tortoise', lift: 4.6, wall: '#d9c7a2', roof: '#9a5139', band: '#6b4c32', look: { ...HOMELY, finish: 'timber', walls: '#e0d5bd' }, lead: [{ name: 'Tortoise house', long: 8, wide: 5, door: 0.35, sides: 1, win: { ...SMALL, w: 0.9, every: 2.4 }, rooms: [['Bedroom', 0.42, 'bedroom'], ['Living room', 0.58, 'living']] }], out: { under: 'tortoise', top: 'gable' } }),

  V('rowing_boat', 'water', 'Rowing boat', 'Benches, and a pair of oars', 5, { pull: 'oars', lift: -0.05, wall: '#9a6b3e', roof: '#9a6b3e', band: '#5d3f25', lead: [{ name: 'Rowing boat', long: 5, wide: 1.9, open: true, fence: ['board', 0.5], front: [2, 0.08], back: [0.8, 0.7], rooms: [['Rowing boat', 1, 'benches']] }], out: { under: 'hull', side: 'oars', oars: 1 } }),
  V('gondola', 'water', 'Gondola', 'Slim and black, for narrow canals', 5, { pull: 'oars', lift: 0, wall: '#1f2126', roof: '#1f2126', band: '#c49a4a', floor: 'carpet', carpet: '#7a2430', lead: [{ name: 'Gondola', long: 8.4, wide: 1.8, open: true, fence: ['board', 0.45], front: [3.2, 0.05], back: [3, 0.05], rooms: [['Gondola', 1, 'cushions']] }], out: { under: 'hull', front: 'ferro' } }),
  V('longship', 'water', 'Longship', 'Oars, shields along the sides and one square sail', 18, { pull: 'sail and oars', lift: 0.1, wall: '#7a5230', roof: '#d9cdb0', band: '#4a3220', lead: [{ name: 'Longship', long: 20, wide: 4.6, open: true, fence: ['board', 0.75], front: [6.5, 0.05], back: [6.5, 0.05], rooms: [['Longship', 1, 'rowers']] }], out: { under: 'hull', side: 'oars', oars: 8, shields: true, front: 'dragon', top: 'sail' } }),
  V('narrowboat', 'water', 'Canal boat', 'A long, painted home for canals', 6, { pull: 'motor', lift: -0.35, wall: '#24563f', roof: '#7a2430', band: '#c49a4a', look: HOMELY, lead: [{ name: 'Canal boat', long: 16, wide: 2.8, door: 0.06, sides: 2, win: ROUND, front: [2, 0.4], rooms: [['Steering deck', 0.14, 'tiller', { open: true }], ['Cabin', 0.36, 'living'], ['Bedroom', 0.26, 'bedroom'], ['Hold', 0.24, 'cargo']] }], out: { under: 'hull', top: 'stovepipe' } }),
  V('ferry', 'water', 'Ferry', 'Open car deck below, a saloon and a wheelhouse above', 25, { pull: 'motor', lift: 0.5, wall: '#e9ecee', roof: '#b9c4cb', band: '#1f4f7a', look: PLAIN, floor: 'plate', decks: { usual: 2, most: 3, name: 'Passenger deck', fill: 'rows' }, lead: [{ name: 'Ferry', long: 26, wide: 8, door: 0.5, sides: 2, win: ROUND, front: [5, 0.45], back: [2, 0.8], rooms: [['Loading deck', 0.24, 'none', { open: true }], ['Car deck', 0.46, 'cargo'], ['Fore saloon', 0.3, 'lounge']] }], out: { under: 'hull', top: 'funnel' } }),
  V('submarine', 'water', 'Submarine', 'Explores what lies beneath the waves', 30, { pull: 'motor', lift: -1.7, wall: '#4f6470', roof: '#5f7682', band: '#c49a4a', look: { ...MODERN, walls: '#8d9a92', roof: '#76837c', trim: '#6b4c32', metal: '#c49a4a' }, floor: 'plate', hatch: true, lead: [{ name: 'Submarine', long: 24, wide: 4.6, door: 0.56, sides: 1, win: { ...ROUND, every: 3 }, front: [4, 0.3], back: [5, 0.2], rooms: [['Engine room', 0.28, 'engine'], ['Crew’s quarters', 0.24, 'berths'], ['Control room', 0.24, 'sub'], ['Observation room', 0.24, 'lounge']] }], out: { under: 'keel', top: 'conning', back: 'screw' } }),

  V('airship', 'air', 'Airship', 'A long gondola beneath a great balloon', 110, { pull: 'propellers', lift: 1.6, wall: '#8a5a34', roof: '#d8c39a', band: '#c49a4a', look: SALOON, floor: 'carpet', carpet: '#3f4f5e', decks: { usual: 1, most: 3, name: 'Upper deck', fill: 'lounge' }, lead: [{ name: 'Airship', long: 22, wide: 5, door: 0.36, sides: 1, win: WIDE, front: [4, 0.4], back: [2.5, 0.55], rooms: [['Engine room', 0.2, 'engine'], ['Cabins', 0.3, 'berths'], ['Saloon', 0.28, 'dining'], ['Bridge', 0.22, 'helm']] }], out: { top: 'envelope', under: 'moored' } }),
  V('balloon', 'air', 'Hot-air balloon', 'A wicker basket under a bright balloon', 20, { pull: 'the wind', lift: 0.3, wall: '#a87b45', roof: '#c8472f', band: '#6b4c2e', lead: [{ name: 'Basket', long: 2.8, wide: 2.8, door: 0.5, sides: 1, open: true, fence: ['wattle', 1.1], rooms: [['Basket', 1, 'basket']] }], out: { top: 'balloon', under: 'moored' } }),
  V('aeroplane', 'air', 'Aeroplane', 'Propellers, wide wings and seats by the window', 400, { pull: 'propellers', lift: 2.2, wall: '#e6eaed', roof: '#f3f5f6', band: '#8a2f2f', look: MODERN, floor: 'carpet', carpet: '#3a5068', lead: [{ name: 'Aeroplane', long: 22, wide: 3.4, door: 0.27, sides: 1, win: ROUND, front: [4, 0.35], back: [5, 0.3], rooms: [['Galley', 0.2, 'galley'], ['Passenger cabin', 0.6, 'rows'], ['Cockpit', 0.2, 'driver']] }], out: { side: 'wings', under: 'gear' } }),
  V('carpet', 'air', 'Flying carpet', 'Hold on to the tassels', 60, { pull: 'magic', lift: 1.4, wall: '#7a2f5e', roof: '#7a2f5e', band: '#d8a83c', floor: 'carpet', carpet: '#7a2f5e', lead: [{ name: 'Flying carpet', long: 4.6, wide: 2.8, open: true, fence: null, rooms: [['Flying carpet', 1, 'cushions']] }], out: { under: 'rug' } }),
  V('cable_car', 'air', 'Cable car', 'Hangs from a wire over the valley', 25, { pull: 'cable', lift: 2.6, wall: '#c4452f', roof: '#e9e4d4', band: '#394149', look: PLAIN, floor: 'plate', lead: [{ name: 'Cable car', long: 5, wide: 3, door: 0.5, sides: 1, win: WIDE, ends: true, rooms: [['Cabin', 1, 'metro']] }], out: { top: 'cable' } }),
];
const BY_KEY = new Map(VEHICLES.map((v) => [v.key, v]));
export const vehicleOf = (plan) => BY_KEY.get(plan?.vehicle) || null;
// the same, from a map's canvas_data without opening the plan
export const vehicleIn = (canvasData) => BY_KEY.get(/"vehicle":"(\w+)"/.exec((canvasData || '').slice(0, 400))?.[1]) || null;

// ── for routes ──
// How a ship or vehicle travels: { key, label, on, speed (km an hour), pull }, or null for a building.
const SHIP_TRAVEL = { sloop: [14, 'sail'], galleon: [11, 'sail'], caravel: [13, 'sail'], frigate: [20, 'sail'], steamer: [38, 'steam'], riverboat: [17, 'steam'], shuttle: [40000, 'engines'], colonyship: [45000, 'engines'], station: [9000, 'engines'], scout: [90000, 'engines'], freighter: [30000, 'engines'], cruiser: [60000, 'engines'], saucer: [120000, 'engines'] };
export function travelOf(plan, type) {
  const v = type === 'vehicle' && vehicleOf(plan); if (v) return { key: v.key, label: v.label, on: v.on, speed: v.speed, pull: v.pull };
  if (type !== 'ship' && type !== 'starship') return null; const s = SHIPS.find((q) => q.key === plan?.vehicle), sea = type === 'ship', [speed, pull] = SHIP_TRAVEL[s?.key] || (sea ? [12, 'sail'] : [50000, 'engines']);
  return { key: s?.key || type, label: s?.label || (sea ? 'Ship' : 'Spaceship'), on: sea ? 'water' : 'space', speed, pull };
}
export const VEHICLE_SIZES = [[1, 'True to life'], [1.25, 'Roomier'], [1.6, 'Huge']];

// ── drawing one ──
const r3 = (n) => Math.round(n * 1000) / 1000, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

// half as wide as the car is at x, metres from its back
function outline(car, k) {
  const L = car.long * k, W = (car.wide * k) / 2, [fl, fw] = car.front ? [car.front[0] * k, car.front[1]] : [0, 1], [bl, bw] = car.back ? [car.back[0] * k, car.back[1]] : [0, 1], round = (t, w) => w + (1 - w) * Math.sqrt(Math.max(0, 1 - t * t));
  const half = (x) => W * (fl && x > L - fl ? round((x - (L - fl)) / fl, fw) : bl && x < bl ? round((bl - x) / bl, bw) : 1);
  const bends = (l, at) => (l ? [0, 0.38, 0.66, 0.86].map((t) => at(t * l)) : []); return { L, W, half, stops: [...bends(bl, (d) => bl - d), ...bends(fl, (d) => L - fl + d)].sort((a, b) => a - b) };
}

// what is in each room. P: { put(kind, x, y, rot, [across, deep]) → placed?, a, b, h(x): half as wide as the room is, side, y0, y1 }
const FILL = (P) => {
  const { put, a, b, h } = P, mid = (a + b) / 2, long = b - a, w = Math.min(h(a + 0.3), h(b - 0.3)), wide = h(mid);
  const along = (kind, [u, v], { from = a + 0.2, to = b - 0.2, gap = 0.15, most = 99, sides = [-1, 1], turn = 0 } = {}) => { for (const s of sides) { let n = 0; for (let x = from + u / 2; x <= to - u / 2 + 1e-6 && n < most; x += 0.1) { const y = s * (Math.min(h(x - u / 2), h(x + u / 2)) - v / 2 - 0.06); if (put(kind, x, y, (s < 0 ? 0 : 180) + turn, turn % 180 ? [v, u] : [u, v])) { n++; x += u + gap - 0.1; } } } };
  const seat = Math.min(1.05, Math.max(0.5, (wide * 2 - 0.62) / 2 - 0.06)), pair = (x, s, rot) => put('coachseat', x, s * (Math.min(h(x - 0.4), h(x + 0.4)) - seat / 2 - 0.05), rot, [seat, 0.72]);
  const row = (x, rot = 270) => [-1, 1].filter((s) => pair(x, s, rot)).length, rows = (from = a, to = b) => { for (let x = to - 0.75; x >= from + 0.55; x -= 0.95) row(x); };
  const helm = (kind, one = false) => { const wideThere = h(b - 0.1) * 2, u = Math.max(0.6, Math.min(1.7, wideThere - 0.1)), y = one && wideThere > 2 ? -h(b - 0.5) * 0.42 : 0; put(kind, b - 0.42, y, 90, [one ? Math.min(1.1, u) : u, 0.6]); put('flightseat', b - 1.12, y, 270, [0.72, 0.72]); };
  const lamp = () => { for (const x of [a + 0.35, b - 0.35, mid]) for (const s of [-1, 1]) if (put('lamp', x, s * (h(x) - 0.3), 0, [0.4, 0.4])) return; };
  return {
    none() {}, tiller() { for (const s of [-1, 1]) if (put('helm', b - 0.4, s * (h(b - 0.05) - 0.44), 90, [0.8, 0.7])) return; }, // (beside the way into the cabin, never in it)
    rows() { rows(); }, bus() { helm('drivewheel', true); rows(a, b - 1.9); }, driver() { helm('drivewheel'); }, helm() { put('helm', b - 1, 0, 90, [1.2, 1.2]); put('maptable', a + 1.3, -h(a + 1.3) + 0.75, 0, [1.8, 1]); along('console', [1.8, 0.75], { sides: [1], most: 1 }); },
    car() { put('coachseat', a + 0.5, 0, 270, [Math.min(1.6, w * 2 - 0.25), 0.72]); const y = -w * 0.48; put('drivewheel', b - 0.32, y, 90, [0.85, 0.5]); for (const s of [-1, 1]) put('coachseat', b - 0.98, s * w * 0.48, 270, [0.7, 0.68]); },
    facing() { const u = w * 2 - 0.16; put('coachseat', a + 0.42, 0, 270, [u, 0.66]); put('coachseat', b - 0.42, 0, 90, [u, 0.66]); }, benches() { const n = Math.max(1, Math.floor((long - 0.6) / 1.3)); for (let i = 0; i < n; i++) { const x = a + (long * (i + 0.5)) / n; put('bench', x, 0, 90, [Math.max(0.6, Math.min(h(x - 0.3), h(x + 0.3)) * 2 - 0.2), 0.5]); } },
    rowers() { for (let x = a + 2.4; x < b - 2.6; x += 1.5) { const u = Math.min(h(x - 0.3), h(x + 0.3)); if (u < 1.1) continue; for (const s of [-1, 1]) put('bench', x, s * (u - 0.5), 90, [0.85, 0.45]); } put('mast', mid, 0, 0, [0.7, 0.7]); put('chest', a + 2, 0, 270, [0.9, 0.6]); put('barrel', b - 2.4, 0, 0, [0.7, 0.7]); },
    dining() { for (let x = a + 1.15; x + 1 < b; x += 2.35) for (const s of [-1, 1]) { const u = Math.min(seat, 1), y = s * (Math.min(h(x - 0.9), h(x + 0.9)) - u / 2 - 0.05); if (!put('table', x, y, 90, [u, 0.62])) continue; put('coachseat', x - 0.72, y, 270, [u, 0.62]); put('coachseat', x + 0.72, y, 90, [u, 0.62]); } },
    galley() { along('counter', [1.3, 0.6], { most: 1, sides: [-1] }); along('oven', [0.95, 0.75], { most: 1, sides: [1] }); along('shelves', [1.1, 0.45], { most: 1 }); }, metro() { along('bench', [1.8, 0.48], { gap: 0.3 }); for (let x = a + 1.4; x < b - 0.8; x += 2.4) put('grabpole', x, 0, 0, [0.3, 0.3]); },
    berths() { if (P.side) { put('bunk', a + 0.52, P.y, 0, [0.85, Math.min(1.95, P.deep - 0.15)]); put('luggage', b - 0.45, P.side * (Math.abs(P.y) + P.deep / 2 - 0.4), 0, [0.7, 0.55]); } else along('bunk', [1.95, 0.85], { gap: 0.4, turn: 90, most: 3 }); },
    bedroom() { along('bed', [1.95, 1], { most: 1, sides: [-1], turn: 90 }); along('wardrobe', [1.1, 0.6], { most: 1, sides: [-1] }); along('chest', [0.9, 0.55], { most: 1, sides: [1], from: mid }); lamp(); },
    lounge() { along('coachseat', [1.1, 0.72], { gap: 1.1, most: 4 }); for (let x = a + 1.9; x < b - 1; x += 2.6) put('table_round', x, 0, 0, [0.75, 0.75]); if (wide > 1.9) put('rug', mid, 0, 90, [Math.min(2.4, wide), Math.min(long - 1.6, 4)], true); lamp(); }, library() { along('bookshelf', [1.4, 0.45], { most: 1 }); },
    baggage() { along('luggage', [1.1, 0.8], { gap: 0.5, most: 5 }); along('crate', [0.85, 0.85], { gap: 0.3, most: 3 }); }, cargo() { along('crate', [0.95, 0.95], { gap: 0.4, most: Math.max(1, Math.round(long / 2)) }); along('barrel', [0.7, 0.7], { gap: 0.4, most: 2 }); along('sack', [0.9, 0.6], { most: 1 }); },
    market() { along('crate', [0.75, 0.75], { most: 2, sides: [-1], from: a + 1 }); along('sack', [0.8, 0.55], { most: 2, sides: [1], from: a + 1 }); put('barrel', b - 0.5, 0, 0, [0.65, 0.65]); }, settler() { put('bed', b - 1.1, -(w - 0.52), 90, [0.95, 1.9]); along('barrel', [0.65, 0.65], { most: 2, sides: [1], from: mid }); along('chest', [0.9, 0.55], { most: 1, sides: [1] }); along('sack', [0.8, 0.55], { most: 1, sides: [-1], to: mid }); lamp(); },
    living() { along('oven', [0.85, 0.7], { most: 1, sides: [1], from: mid }); along('counter', [1.1, 0.55], { most: 1, sides: [1] }); put('table_round', mid - 0.4, -(w - 0.65), 0, [0.9, 0.9]); for (const [q, r] of [[-1.15, 270], [0.35, 90]]) put('chair', mid + q, -(w - 0.65), r, [0.6, 0.6]); along('bookshelf', [1.2, 0.45], { most: 1, sides: [-1] }); lamp(); },
    home() { along('bed', [1.95, 0.95], { most: 1, sides: [-1], from: Math.max(a + 0.2, b - 2.5), turn: 90 }); along('oven', [0.85, 0.7], { most: 1, sides: [1], from: mid }); along('counter', [1.1, 0.55], { most: 1, sides: [1] }); put('table', a + 1.25, -(w - 0.5), 0, [0.85, 0.75]); put('stool', a + 2, -(w - 0.45), 0, [0.5, 0.5]); lamp(); },
    coal() { put('coalheap', mid, -w * 0.4, 90, [Math.max(0.8, w * 1.1), long - 1.7]); }, cab() { put('locobox', b - 0.4, 0, 90, [Math.min(1.9, w * 2 - 0.3), 0.7]); put('stool', a + 0.7, -(w - 0.45), 0, [0.55, 0.55]); }, ore() { put('coalheap', mid, -w * 0.4, 90, [w, long - 1.7]); }, cart() { along('bench', [1.5, 0.45], { sides: [-1], most: 1 }); },
    cushions() { put('rug', mid, 0, 90, [Math.min(w * 2 - 0.3, 1.7), Math.min(long * 0.6, 2.4)], true); put('coachseat', a + (P.open && long > 6 ? long * 0.4 : 0.55), 0, 270, [Math.min(1.3, w * 2 - 0.4), 0.7]); if (long > 4) put('chest', b - (long > 6 ? long * 0.36 : 0.7), 0, 90, [0.8, 0.5]); lamp(); },
    engine() { put('boiler', mid, 0, 90, [Math.min(1.5, w * 1.1), Math.min(2.4, long - 1.4)]); }, sub() { put('periscope', mid, 0, 0, [0.8, 0.8]); along('console', [1.6, 0.65], { most: 1 }); }, basket() { put('burner', mid, 0, 0, [0.7, 0.7]); along('sack', [0.6, 0.4], { most: 1 }); along('luggage', [0.6, 0.45], { most: 1, sides: [-1] }); },
  };
};

const innerDoor = (v) => (v.hatch ? 'door_hatch' : ['planks', 'timber'].includes(v.look.finish) ? 'door_narrow' : 'door_glass');

// One car, its back at x (metres). way: the opening through each end, { back, front } (half as wide as it is), or nothing
//   `stairs`: { up, down } where a stair stands · `door` is false on upper decks
function drawCar(f, v, car, x0, G, { back = 0, front = 0, stairs = null, upper = false } = {}) {
  const { k, at } = G, { L, half, stops } = outline(car, k), plate = car.plate || v.floor === 'plate', out = { ...DEFAULT_WALL_STYLE, width: 1.2, color: v.band === '#f1ead6' || v.band === '#f0dc9a' || v.band === '#e9e4d4' ? '#5b5348' : v.band }, thin = { ...DEFAULT_WALL_STYLE, color: out.color };
  const fence = car.fence === null ? { ...DEFAULT_WALL_STYLE, dash: 'none' } : { ...DEFAULT_WALL_STYLE, dash: 'fence', fence: car.fence?.[0] || 'rail', fh: car.fence?.[1] || 1 }, all = [];
  const seg = (p, q, style) => addWall(f, at(x0 + p[0], p[1]), at(x0 + q[0], q[1]), { style });
  const open = (w, long, kind, wide, more = {}) => { if (!w || long < wide + 0.12) return null; const o = { id: newId(), t: 0.5, width: r3(wide / G.M), kind, flip: 0, ...more }; (w.openings ||= []).push(o); return o; };
  // the rooms, and where their dividing walls meet the sides
  let a = 0; const parts = car.rooms.map(([name, share, fill, more = {}]) => { const p = { name, fill, a, b: a + share * L, open: !!car.open, ...more }; a = p.b; return p; }); parts.at(-1).b = L;
  const cuts = { [-1]: [], 1: [] }, all2 = parts.slice(1).map((p) => p.a); cuts[-1].push(...all2); cuts[1].push(...all2);
  for (const p of parts) if (p.split) { const n = Math.max(1, Math.floor((p.b - p.a) / (p.split[2] * k))); p.cells = Array.from({ length: n + 1 }, (_, i) => lerp(p.a, p.b, i / n)); cuts[-1].push(...p.cells.slice(1, -1)); }
  // sides, with a door and windows
  const wide = v.key === 'metro' || v.key === 'cable_car' ? 1.3 : ['goods', 'baggage'].some((q) => CARS[q].name === car.name) || car.rooms[0][2] === 'cargo' ? 1.5 : 0.85, dk = v.hatch ? 'door_hatch' : car.open ? 'arch_square' : innerDoor(v) === 'door_glass' ? 'door_glass' : 'door', doorAt = car.door > 0 && !upper ? clamp(car.door * L, 0.65, L - 0.65) : null;
  for (const s of [-1, 1]) {
    const has = doorAt !== null && (car.sides === 2 || s > 0), xs = [0, L, ...stops, ...cuts[s]].filter((x) => !has || Math.abs(x - doorAt) >= wide / 2 + 0.1 || cuts[s].includes(x) || x === 0 || x === L); let d0 = null;
    if (has) { let c = doorAt; for (const q of [0, L, ...cuts[s]]) if (Math.abs(q - c) < wide / 2 + 0.2) c = q + (c >= q ? 1 : -1) * (wide / 2 + 0.2); d0 = c; xs.push(c - wide / 2 - 0.1, c + wide / 2 + 0.1); }
    const line = [...new Set(xs.map(r3))].sort((p, q) => p - q).filter((x, i, l) => !i || x - l[i - 1] > 0.02);
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]], m = (p + q) / 2, room = parts.find((r) => m >= r.a && m <= r.b), long = Math.hypot(q - p, half(q) - half(p)), w = seg([p, s * half(p)], [q, s * half(q)], room.open ? (car.open ? fence : { ...DEFAULT_WALL_STYLE, dash: 'fence', fence: 'rail', fh: 1 }) : out); if (!w) continue; all.push(w);
      if (d0 !== null && Math.abs(m - d0) < 0.02) { const o = open(w, long, room.open ? 'arch_square' : dk, Math.min(wide, long - 0.14), room.open ? {} : { hi: 2.05 }); if (o && !G.door) G.door = o.id; continue; }
      if (room.open || !car.win) continue; const c = car.win, n = Math.max(1, Math.round(long / (c.every * k))), one = Math.min(c.w, long / n - 0.22); if (one < 0.38) continue; w.openings = Array.from({ length: n }, (_, j) => ({ id: newId(), t: r3((j + 0.5) / n), width: r3(one / G.M), kind: c.kind, flip: 0, lo: c.lo, hi: c.hi }));
    }
  }
  // the ends: a way through to the next car, a door at the back, or a window to look out of
  for (const [x, way, end] of [[0, back, -1], [L, front, 1]]) {
    const h = half(x), room = end < 0 ? parts[0] : parts.at(-1), style = room.open ? (car.open ? fence : { ...DEFAULT_WALL_STYLE, dash: 'fence', fence: 'rail', fh: 1 }) : out; if (h < 0.02) continue;
    if (way) { seg([x, -h], [x, -way], style); const w = seg([x, -way], [x, way], style); seg([x, way], [x, h], style); open(w, way * 2, room.open ? 'arch_square' : innerDoor(v), 0.8, room.open ? {} : { hi: 2.05 }); continue; }
    const w = seg([x, -h], [x, h], style); if (!w) continue; if (end < 0 && car.door === 0 && !upper) { const o = open(w, h * 2, car.open ? 'arch_square' : v.key === 'covered_wagon' ? 'arch_round' : dk, 0.85, car.open ? {} : { hi: 2.05 }); if (o && !G.door) G.door = o.id; continue; }
    const looks = room.fill === 'driver' || room.fill === 'bus' || room.fill === 'helm' || room.fill === 'cab' || car.ends || upper; if (!room.open && h > 0.45 && (looks || end < 0) && car.win !== undefined) open(w, h * 2, 'window_wide', Math.min(end > 0 ? h * 2 - 0.4 : 1.1, h * 2 - 0.3), { lo: 0.95, hi: 1.95 });
  }
  // the walls between rooms, and compartments along a corridor
  for (let i = 1; i < parts.length; i++) { const x = parts[i].a, h = half(x), y = parts[i].split || parts[i - 1].split ? h - 0.5 : stairs ? h * 0.35 : 0, w = seg([x, -h], [x, h], parts[i].open || parts[i - 1].open ? out : thin); const o = open(w, h * 2, parts[i].open && parts[i - 1].open ? 'arch_square' : innerDoor(v), 0.8, { hi: 2.05 }); if (o) o.t = r3(clamp((h + y) / (2 * h), 0.5 / (2 * h), 1 - 0.5 / (2 * h))); }
  const rooms = []; for (const p of parts) {
    if (!p.split) { rooms.push({ ...p, h: (x) => half(x - x0) - 0.05, a: x0 + p.a, b: x0 + p.b, spot: [x0 + (p.a + p.b) / 2, 0] }); continue; }
    const W = half((p.a + p.b) / 2), y = W - 1; for (let i = 1; i < p.cells.length; i++) { const [q, r] = [p.cells[i - 1], p.cells[i]], w = seg([q, y], [r, y], thin), o = open(w, r - q, innerDoor(v), 0.75, { hi: 2.05 }); if (o) o.t = 0.66; if (i > 1) seg([q, -half(q)], [q, y], thin); rooms.push({ name: `${p.split[0]} ${i}`, fill: p.split[1], a: x0 + q, b: x0 + r, side: -1, deep: W + y, y: (y - W) / 2, h: () => W, spot: [x0 + (q + r) / 2, (y - W) / 2], keep: [[x0 + lerp(q, r, 0.66), y, 0.95, 1.2]] }); }
    rooms.push({ name: p.name, fill: 'none', a: x0 + p.a, b: x0 + p.b, h: () => 0.5, spot: [x0 + (p.a + p.b) / 2, W - 0.5] });
  }
  const keep = []; if (doorAt !== null) keep.push([x0 + doorAt, half(doorAt) - 0.35, wide, 0.9], ...(car.sides === 2 ? [[x0 + doorAt, -half(doorAt) + 0.35, wide, 0.9]] : [])); if (car.door === 0 && !upper) keep.push([x0 + 0.35, 0, 0.9, 0.8]); for (let i = 1; i < parts.length; i++) keep.push([x0 + parts[i].a, stairs ? half(parts[i].a) * 0.35 : 0, 0.9, 0.75]); if (back) keep.push([x0 + 0.3, 0, 0.9, 0.7]); if (front) keep.push([x0 + L - 0.3, 0, 0.9, 0.7]);
  return { L, rooms, keep, half };
}

// names, floors and furniture, once the walls are all in place
function finish(f, v, rooms, keep, G, furnished) {
  refreshFloor(f, v.floor); const usual = planDefaults('vehicle');
  for (const r of rooms) {
    const p = G.at(...r.spot), face = f._faces.rooms.find((q) => q.roomId && inPoly(p, q.poly) && !(q.holes || []).some((h) => inPoly(p, h.poly))), R = face && f.rooms.find((q) => q.id === face.roomId); if (!R) continue;
    R.name = r.name; if (r.open) R.open = true; else R.look = lookOf('vehicle', { ...usual, ...v.look }); R.floor = ['cargo', 'baggage', 'cab', 'coal', 'ore', 'engine', 'galley', 'driver'].includes(r.fill) ? (v.floor === 'wood' || r.fill === 'coal' || v.look === HOMELY ? 'wood' : 'plate') : v.floor; if (R.floor === 'carpet' && v.carpet) R.floor_color = v.carpet;
  }
  if (!furnished) return; const taken = keep.map(([x, y, u, w]) => ({ x, y, u, v: w }));
  for (const r of rooms) {
    for (const [x, y, u, w] of r.keep || []) taken.push({ x, y, u, v: w });
    const put = (kind, x, y, rot, [across, deep], flat = false) => { // across and deep as it faces you; turned when it is
      const [u, w] = rot % 180 ? [deep, across] : [across, deep]; if (x - u / 2 < r.a + 0.02 || x + u / 2 > r.b - 0.02) return false; if (!r.side && Math.abs(y) + w / 2 > Math.min(r.h(x - u / 2), r.h(x + u / 2)) + 0.03) return false;
      if (!flat && taken.some((t) => Math.abs(t.x - x) < (t.u + u) / 2 - 0.01 && Math.abs(t.y - y) < (t.v + w) / 2 - 0.01)) return false; if (!flat) taken.push({ x, y, u, v: w }); const [px, py] = G.at(x, y); f.items.push({ id: newId(), kind, x: r3(px), y: r3(py), w: r3(across / G.M), h: r3(deep / G.M), rot: ((rot % 360) + 360) % 360 }); return true;
    };
    const P = { ...r, put }; (FILL(P)[r.fill] || (() => {}))();
  }
}

const gap = 1.1, way = 0.55; // between two cars, and half as wide as the way through
function join(f, v, x, G) { // the way from one car (its front at x) to the next
  const open = v.gangway === 'open', style = open ? { ...DEFAULT_WALL_STYLE, dash: 'fence', fence: 'iron', fh: 1 } : { ...DEFAULT_WALL_STYLE, color: '#3b4047' }; for (const s of [-1, 1]) addWall(f, G.at(x, s * way), G.at(x + gap, s * way), { style });
  return { name: 'Gangway', fill: 'none', open, a: x, b: x + gap, h: () => way, spot: [x + gap / 2, 0] };
}
const longOf = (car, k) => car.long * k;

// → { plan, building_type, door }
//   design: one of VEHICLES · cars, decks: how many (where it can have more) · size: 1 is true to life · metric: squares of 1.5 m rather than 5 ft
export function vehiclePlan({ design = 'carriage', cars, decks, size = 1, furnished = true, metric = false } = {}) {
  const v = BY_KEY.get(design) || VEHICLES[0], k = clamp(Number(size) || 1, 1, 2), n = v.cars ? Math.round(clamp(Number(cars ?? v.cars.usual) || 0, 0, v.cars.most)) : 0, high = v.decks ? Math.round(clamp(Number(decks) || v.decks.usual, 1, v.decks.most)) : 1;
  const plan = emptyPlan('vehicle', metric), M = metresOf(plan); plan.vehicle = v.key;
  const line = [...Array.from({ length: n }, (_, i) => CARS[v.cars.line[i % v.cars.line.length]]).reverse(), ...v.lead], long = line.reduce((s, c) => s + longOf(c, k), 0) + gap * (line.length - 1), wide = Math.max(...line.map((c) => c.wide)) * k;
  plan.cols = Math.max(plan.cols, Math.ceil(long / M) + 8); plan.rows = Math.max(plan.rows, Math.ceil(wide / M) + 8); const cx = plan.cols / 2, cy = plan.rows / 2, G = { M, k, at: (x, y) => [r3(cx + (x - long / 2) / M), r3(cy + y / M)], door: null };
  const count = {}, floors = [];
  for (let d = 0; d < high; d++) {
    const f = blankFloor(!d ? (high > 1 ? 'Lower deck' : v.cars ? 'Train' : v.label) : high > 2 && d > 1 ? `${v.decks.name} ${d}` : v.decks.name, d), rooms = [], keep = []; let x = 0;
    line.forEach((c, i) => {
      const last = d && d === high - 1, car = !d ? c : { ...c, open: !!v.decks.open, fence: ['iron', 1], win: v.decks.open ? null : WIDE, rooms: v.key === 'ferry' ? [['Sun deck', 0.24, 'metro', { open: true }], [last ? 'Saloon' : 'Passenger saloon', 0.46, 'rows'], [last ? 'Wheelhouse' : 'Tea room', 0.3, last ? 'helm' : 'dining']] : [[v.decks.name, 1, v.decks.fill]], door: undefined }, drawn = drawCar(f, v, car, x, G, { back: i ? way : 0, front: i < line.length - 1 ? way : 0, stairs: high > 1, upper: d > 0 });
      for (const r of drawn.rooms) { const base = r.name; count[base] = (count[base] || 0) + 1; if (/Compartment/.test(base)) { r.name = `Compartment ${(count.cells = (count.cells || 0) + 1)}`; } else if (count[base] > 1 && !/deck/.test(base)) r.name = `${base} ${count[base]}`; rooms.push(r); } keep.push(...drawn.keep);
      if (high > 1) { // stairs, up one side and then the other
        const big = v.key === 'ferry' || v.key === 'airship', w = big ? 1 : 0.85, l = 2.2, sx = x + drawn.L * (big ? 0.57 : 0) + (big ? 0 : 1.35 + (v.lead[0].door === 0 || v.key === 'tram' ? 0.9 : 0)), sy = (q) => (q % 2 ? 1 : -1) * (drawn.half(sx - x) - w / 2 - 0.08), spot = (q) => [sx, sy(q), l + 0.9, w + 0.1];
        if (d < high - 1) { const [px, py] = G.at(sx, sy(d)); f.items.push({ id: newId(), kind: 'stairs_ship', x: r3(px), y: r3(py), w: r3(w / M), h: r3(l / M), rot: 90, to: 'up' }); keep.push(spot(d)); } if (d) keep.push(spot(d - 1));
      }
      x += drawn.L; if (i < line.length - 1) { rooms.push(join(f, v, x, G)); x += gap; }
    });
    finish(f, v, rooms, keep, G, furnished); floors.push(f);
  }
  plan.floors = floors; return { plan, building_type: 'vehicle', door: G.door };
}

// Another car at the back of a train that is there already. → the plan's lowest floor, or null when there is nothing to follow
export function addCar(plan, kind) {
  const v = vehicleOf(plan), car = CARS[kind], f = plan.floors.reduce((a, b) => (b.level < a.level ? b : a)); if (!v?.cars || !car || !f.nodes.length) return null;
  const M = metresOf(plan), nodes = new Map(f.nodes.map((q) => [q.id, q])), x1 = Math.min(...f.nodes.map((q) => q.x)), ends = f.walls.filter((w) => Math.abs(nodes.get(w.a).x - x1) < 0.02 && Math.abs(nodes.get(w.b).x - x1) < 0.02); if (!ends.length) return null;
  const ys = ends.flatMap((w) => [nodes.get(w.a).y, nodes.get(w.b).y]), cy = (Math.min(...ys) + Math.max(...ys)) / 2, fit = ((Math.max(...ys) - Math.min(...ys)) * M) / car.wide, k = fit > 1.12 ? Math.min(2, fit) : 1, long = longOf(car, k), start = x1 - (long + gap) / M, G = { M, k, at: (x, y) => [r3(start + x / M), r3(cy + y / M)], door: 'has one' };
  // the back wall of the last car opens on to the way through
  const middle = ends.find((w) => { const [p, q] = [nodes.get(w.a).y, nodes.get(w.b).y]; return Math.min(p, q) < cy && Math.max(p, q) > cy; }) || ends[0], style = { ...middle.style }, top = Math.min(nodes.get(middle.a).y, nodes.get(middle.b).y), low = Math.max(nodes.get(middle.a).y, nodes.get(middle.b).y); f.walls = f.walls.filter((w) => w !== middle);
  addWall(f, [x1, top], [x1, r3(cy - way / M)], { style }); const door = addWall(f, [x1, r3(cy - way / M)], [x1, r3(cy + way / M)], { style }); addWall(f, [x1, r3(cy + way / M)], [x1, low], { style }); if (door) door.openings = [{ id: newId(), t: 0.5, width: r3(0.8 / M), kind: style.dash === 'fence' ? 'arch_square' : innerDoor(v), flip: 0, ...(style.dash === 'fence' ? {} : { hi: 2.05 }) }];
  const old = new Map(f.rooms.map((r) => [r.id, { ...r }])), drawn = drawCar(f, v, car, 0, G, { front: way }), names = plan.floors.flatMap((q) => q.rooms.map((r) => r.name)), cells = names.filter((n) => /^Compartment \d/.test(n)).length; let c = 0;
  for (const r of drawn.rooms) { if (/^Compartment/.test(r.name)) r.name = `Compartment ${cells + ++c}`; else { const same = names.filter((n) => n === r.name || (n.startsWith(`${r.name} `) && /^\d+$/.test(n.slice(r.name.length + 1)))).length; if (same) r.name = `${r.name} ${same + 1}`; } }
  finish(f, v, [...drawn.rooms, join(f, v, drawn.L, G)], drawn.keep, G, true); for (const r of f.rooms) if (old.has(r.id)) Object.assign(r, { name: old.get(r.id).name, floor: old.get(r.id).floor }); return f;
}
