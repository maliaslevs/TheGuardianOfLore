import * as THREE from 'three';

// The ground under a creature that walks where it is: lines that go by under its feet as fast as it goes, fading out around it, and its shadow.
//   wide: how far it reaches, metres · cell: how far its lines are apart → { object, go(metres), free() }
export function movingGround(wide, cell, { color = '#ffffff', strong = 0.28 } = {}) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { by: { value: 0 }, wide: { value: wide }, cell: { value: cell }, ink: { value: new THREE.Color(color) }, strong: { value: strong } },
    vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 at; uniform float by, wide, cell, strong; uniform vec3 ink; void main() { vec2 q = vec2(at.x, -at.y + by) / cell, w = fwidth(q), g = abs(fract(q - 0.5) - 0.5) / max(w, 1e-5); float line = 1.0 - min(1.0, min(g.x, g.y)); line *= 1.0 - smoothstep(0.35, 0.9, max(w.x, w.y)); float far = 1.0 - smoothstep(0.25, 1.0, length(at) / (wide * 0.5)); float a = (line * strong + 0.05) * far; if (a < 0.003) discard; gl_FragColor = vec4(ink, a); }' });
  const object = new THREE.Group(), floor = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide), m); floor.rotation.x = -Math.PI / 2; floor.renderOrder = -1; object.add(floor);
  return { object, go(d) { m.uniforms.by.value = (m.uniforms.by.value + d) % cell; }, free() { floor.geometry.dispose(); m.dispose(); object.removeFromParent(); } };
}
