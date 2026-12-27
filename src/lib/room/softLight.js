import * as THREE from 'three';

// How lamps light the things right beside them. A point of light grows without end the nearer something is to it, so paper,
// marble or a white wall by a candle would come out far brighter than white: its writing gone, and glowing as if it were a
// flame itself (see the bloom in engine.js). Here the light falling on a surface levels off instead: past `KNEE` it rises
// ever more slowly, and never over `MOST`, the brightest that plain white can be. Dark ink stays dark, as it is the light
// that is held back and not the colour. Flames, lamps and screens give their own light, and still glow.
// (only where there are lamps: the maps and globes have none)
const KNEE = 0.55, MOST = 0.95;
const HOLD = `
#if NUM_POINT_LIGHTS > 0 && defined( RE_IndirectDiffuse )
{
  vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, own = material.diffuseColor;
  float most = max(own.r, max(own.g, own.b)), light = max(lit.r, max(lit.g, lit.b)) / max(most, .02);
  if (light > ${KNEE.toFixed(2)}) {
    float held = (${KNEE.toFixed(2)} + ${(MOST - KNEE).toFixed(2)} * (1. - exp((${KNEE.toFixed(2)} - light) / ${(MOST - KNEE).toFixed(2)}))) / light;
    reflectedLight.directDiffuse *= held; reflectedLight.indirectDiffuse *= held;
    reflectedLight.directSpecular *= mix(1., held, smoothstep(.02, .2, most)); // (metal keeps its glint)
  }
}
#endif
`;
if (!THREE.ShaderChunk.lights_fragment_end.includes('float held')) THREE.ShaderChunk.lights_fragment_end += HOLD;
