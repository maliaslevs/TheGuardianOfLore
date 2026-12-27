/**
 * Simplified orbital hierarchy — defines which body types each celestial
 * body type is allowed to orbit. An empty array means the body can only
 * orbit the system / universe center (no parent body).
 *
 * Body types in the app map roughly to real categories:
 *   sun            → stars, protostars, brown dwarfs
 *   habitable_planet → terrestrial planets, ocean worlds, super-earths
 *   gas_giant      → gas giants, ice giants, mini-neptunes
 *   dead_planet    → dead planets, dwarf planets
 *   moon           → moons, moonlets
 *   asteroid       → asteroids, trojans, centaurs, KBOs, meteoroids
 *   comet          → comets, interstellar objects
 *   black_hole     → stellar-mass BHs, intermediate BHs
 *   quasar         → supermassive BHs (active)
 *   nebula         → nebulae, circumstellar / protoplanetary disks
 *   pulsar         → neutron stars, magnetars
 *   wormhole       → fictional
 *   space_station  → artificial satellites, stations
 */

export const CAN_ORBIT = {
  sun:            ['sun', 'black_hole'],
  habitable_planet: ['sun', 'black_hole', 'pulsar'],
  gas_giant:      ['sun', 'black_hole', 'pulsar'],
  dead_planet:    ['sun', 'black_hole', 'pulsar'],
  moon:           ['habitable_planet', 'gas_giant', 'dead_planet', 'asteroid'],
  asteroid:       ['sun', 'habitable_planet', 'gas_giant', 'dead_planet'],
  comet:          ['sun'],
  black_hole:     ['sun'],
  quasar:         [],
  nebula:         [],
  pulsar:         ['sun'],
  wormhole:       [],
  space_station:  ['habitable_planet', 'gas_giant', 'dead_planet', 'moon', 'sun'],
};

/** Body types that a SolarSystem can orbit around (universe-level bodies). */
export const SYSTEM_CAN_ORBIT = ['sun', 'black_hole', 'pulsar', 'quasar', 'nebula'];