import * as THREE from 'three';

// What shiny things in a room reflect: the room itself, with its windows and lamps, as it looks from the middle of it.
// It is taken anew when something has changed: one of its six sides with each picture drawn, so that nothing ever halts.
//   from(): where it is taken from · hide(): puts away what must not be in it → puts it back
// Call step() just before a picture is drawn, with the lights as they are for that picture.
const SIDE = 256; // (as large as the plain one it stands in for, so that it needs no shader of its own)
export function createReflect({ renderer, scene, from, hide }) {
  let cube = null, eye = null, soft = null, out = null, side = -1, asked = 0, due = Infinity, done = -1e9, first = true, dead = false;
  const begin = () => { cube = new THREE.WebGLCubeRenderTarget(SIDE, { type: THREE.HalfFloatType, generateMipmaps: false }); eye = new THREE.CubeCamera(0.12, 900, cube); eye.coordinateSystem = renderer.coordinateSystem; eye.updateCoordinateSystem(); soft = new THREE.PMREMGenerator(renderer); };
  return {
    get texture() { return out?.texture || null; },
    // soon: something was changed by hand · otherwise the light has moved a little, and there is no hurry
    stale(soon = true) { const now = performance.now(); if (soon || due === Infinity) due = Math.min(due, soon ? now + 350 : Math.max(now + 1000, done + 9000)); asked = now; },
    step() {
      const now = performance.now(); if (dead || (side < 0 && (now < due || (now - asked < 300 && now - due < 1500)))) return false; if (!cube) begin();
      if (side < 0) { side = 0; due = Infinity; const [x, y, z] = from(); eye.position.set(x, y, z); eye.updateMatrixWorld(true); }
      if (side < 6) { const back = hide?.(), was = renderer.getRenderTarget(), info = renderer.info.autoReset; renderer.info.autoReset = false; try { renderer.setRenderTarget(cube, side); renderer.render(scene, eye.children[side]); } finally { renderer.setRenderTarget(was); renderer.info.autoReset = info; back?.(); } side += 1; return false; }
      side = -1; out = soft.fromCubemap(cube.texture, out); done = now; if (first) { first = false; due = Math.min(due, now + 4000); } return true; // (and once more, when the pictures and books have come)
    },
    // the graphics were taken away for a moment: everything in them is gone
    again() { cube?.dispose(); soft?.dispose(); out?.dispose(); cube = eye = soft = out = null; side = -1; due = 0; asked = 0; },
    dispose() { dead = true; cube?.dispose(); soft?.dispose(); out?.dispose(); out = null; },
  };
}
