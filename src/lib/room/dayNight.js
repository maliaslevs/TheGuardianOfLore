import * as THREE from 'three';
import { Builder } from './builder';
import { isNight } from './outside';

// The sun and moon dial that stands in every control room: click it and the
// painted disc swings round, and it is day or night outside. Its lower half is
// covered, so only the sun or only the moon can be seen. While a clock runs it turns by itself.
//   addDayNight(room, theme): adds it as the station 'daynight', at room.dial = [x, z]
const lathe = (pts, n = 36) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), TAU = Math.PI * 2, R = 0.235, TOP = 1.08;
const mix = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

function paint(c, d, theme) {
  const x = c.getContext('2d'), S = c.width, m = S / 2, old = theme === 'ancient', gold = old ? d.accent : '#f7c64f', sky = old ? [mix(d.paper, '#ffffff', 0.1), mix(d.paper, d.accent, 0.25)] : ['#3f97d6', '#cfeaf6'], dark = old ? [mix(d.ink, '#000000', 0.25), mix(d.ink, d.walls, 0.25)] : ['#0a1236', '#26346e'];
  const half = ([a, b], draw) => { const g = x.createLinearGradient(0, 0, 0, m); g.addColorStop(0, a); g.addColorStop(1, b); x.save(); x.beginPath(); x.rect(0, 0, S, m + 1); x.clip(); x.fillStyle = g; x.fillRect(0, 0, S, S); draw(); x.restore(); };
  x.clearRect(0, 0, S, S);
  half(sky, () => {
    x.translate(m, m * 0.56); x.fillStyle = gold; x.strokeStyle = gold; x.lineCap = 'round'; x.lineWidth = S * 0.018;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, l = i % 2 ? 0.155 : 0.19; x.beginPath(); x.moveTo(Math.cos(a) * S * 0.118, Math.sin(a) * S * 0.118); x.lineTo(Math.cos(a) * S * l, Math.sin(a) * S * l); x.stroke(); }
    x.beginPath(); x.arc(0, 0, S * 0.092, 0, TAU); x.fill(); if (old) { x.strokeStyle = sky[0]; x.lineWidth = S * 0.012; x.beginPath(); for (let i = 0; i < 60; i++) { const a = i * 0.24, r = S * 0.0013 * i; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); }
  });
  x.save(); x.translate(S, S); x.rotate(Math.PI); // the night is on the other half, upside down
  half(dark, () => {
    x.fillStyle = old ? mix(d.paper, '#ffffff', 0.3) : '#f4f1da'; for (const [u, v, r] of [[0.2, 0.36, 5], [0.31, 0.2, 7], [0.27, 0.62, 4], [0.7, 0.18, 5], [0.79, 0.42, 7], [0.68, 0.68, 4], [0.12, 0.72, 5], [0.87, 0.76, 5], [0.42, 0.1, 4]]) { const k = (r * S) / 512; x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, l = i % 2 ? k * 0.35 : k * 1.5; x.lineTo(u * S + Math.cos(a) * l, v * m + Math.sin(a) * l); } x.fill(); }
    x.beginPath(); x.arc(m, m * 0.54, S * 0.125, 0.783, TAU - 0.783); x.arc(m + S * 0.056, m * 0.54, S * 0.094, TAU - 1.216, 1.216, true); x.fill();
  });
  x.restore();
}

export function addDayNight(room, theme) {
  const [X, Z] = room.dial, g = new THREE.Group(), b = new Builder(), std = (o) => new THREE.MeshStandardMaterial(o), old = theme === 'ancient', tower = !['ship', 'office', 'ancient'].includes(theme);
  g.position.set(X, 0, Z); g.rotation.y = Math.atan2((room.home?.x ?? 0) - X, (room.home?.z ?? 5.2) - Z);
  // what it stands on
  if (theme === 'ship') b.add('metal', new THREE.CylinderGeometry(0.2, 0.25, 0.06, 28), { p: [0, 0.03, 0] }).add('post', new THREE.CylinderGeometry(0.05, 0.085, TOP - 0.06, 18), { p: [0, TOP / 2, 0] }).add('metal', new THREE.TorusGeometry(0.07, 0.014, 8, 30), { p: [0, 0.62, 0], r: [Math.PI / 2, 0, 0] }).add('metal', new THREE.TorusGeometry(0.205, 0.01, 8, 40), { p: [0, 0.064, 0], r: [Math.PI / 2, 0, 0] });
  else if (theme === 'office') { b.add('post', lathe([[0.001, 0], [0.17, 0], [0.175, 0.012], [0.16, 0.022], [0.03, 0.034], [0.014, 0.06], [0.014, TOP - 0.06], [0.022, TOP - 0.03], [0.001, TOP - 0.02]]), {}); }
  else if (tower) b.add('post', lathe([[0.001, 0], [0.21, 0], [0.21, 0.06], [0.18, 0.08], [0.17, 0.12], [0.1, 0.17], [0.078, 0.3], [0.092, 0.52], [0.07, 0.76], [0.085, 0.8], [0.13, 0.86], [0.15, 0.9], [0.15, 0.95], [0.001, 0.95]]), {}).add('metal', lathe([[0.001, 0.95], [0.07, 0.95], [0.03, 0.985], [0.022, TOP - 0.01], [0.001, TOP]]), {});
  else { // a standing stone
    const wide = [0.175, 0.17, 0.155, 0.15, 0.14, 0.135, 0.125, 0.12, 0.115, 0.105, 0.075], p = lathe([[0.001, 0], ...wide.map((r, i) => [r, i * 0.1]), [0.001, 1.03]], 22), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), t = Math.atan2(a.getZ(i), a.getX(i)), k = 1 + Math.sin(y * 9 + t * 2) * 0.09 + Math.sin(y * 21 - t * 3 + 1) * 0.05 + Math.sin(t * 5 + y * 4) * 0.03; a.setX(i, a.getX(i) * k + Math.sin(y * 3) * 0.015); a.setZ(i, a.getZ(i) * k * 0.86); } p.computeVertexNormals(); b.add('post', p, {}).add('metal', new THREE.TorusGeometry(0.128, 0.014, 8, 24), { p: [0, 0.86, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.86, 1] }).add('metal', new THREE.TorusGeometry(0.126, 0.014, 8, 24), { p: [0, 0.888, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.86, 1] }); }
  const rock = old && room.group.getObjectByName('rock')?.material; // the room's own, painted by the room
  const mats = { post: rock || std({ roughness: old ? 0.95 : tower ? 0.6 : 0.28, metalness: old || tower ? 0 : 0.9 }), metal: std({ roughness: old ? 0.9 : 0.28, metalness: old ? 0 : 0.92 }) };
  const stand = b.build(mats); g.add(stand);
  // the dial, leaning back to be read
  const head = new THREE.Group(), h = new Builder(), cover = new THREE.Shape(); head.position.set(0, TOP + R * 0.86, 0.02); head.rotation.x = -0.3; g.add(head); cover.absarc(0, 0, R + 0.004, Math.PI, TAU); cover.closePath();
  h.add('post', new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.02, 48), { r: [Math.PI / 2, 0, 0], p: [0, 0, -0.012] }).add('metal', new THREE.TorusGeometry(R + 0.008, old ? 0.02 : 0.014, 10, 64), {}).add('metal', new THREE.ExtrudeGeometry(cover, { depth: 0.006, bevelEnabled: false, curveSegments: 40 }), { p: [0, 0, 0.004] }).add('metal', new THREE.ConeGeometry(0.018, 0.05, old ? 5 : 14), { p: [0, R + 0.036, 0.004] }).add('metal', new THREE.SphereGeometry(0.02, 18, 12), { p: [0, 0, 0.012], s: [1, 1, 0.6] });
  for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; h.box('post', 0.006, 0.03, 0.004, { p: [Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84, 0.011], r: [0, 0, a - Math.PI / 2] }, 0); }
  const frame = h.build(mats); head.add(frame); for (const q of [stand, frame]) q.children.forEach((m) => { m.castShadow = m.receiveShadow = true; });
  const c = document.createElement('canvas'); c.width = c.height = 512; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 64), std({ map: tex, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.3, roughness: 0.6 })); disc.position.z = 0.002; head.add(disc);

  // how it is pointed at and walked round
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.5, 0.5), new THREE.MeshBasicMaterial({ visible: false })), door = room.stations.get('door'), halo = new THREE.Sprite(door.halo?.material.clone() || new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); hit.position.set(X, 0.75, Z); hit.rotation.y = g.rotation.y; hit.userData.station = 'daynight'; halo.position.set(X, TOP + R * 0.86, Z); halo.scale.setScalar(0.95); halo.material.opacity = 0; room.group.add(hit, halo);
  const away = 1.15, stood = new THREE.Vector3(X + Math.sin(g.rotation.y) * away, 0, Z + Math.cos(g.rotation.y) * away); if (!door.halo) halo.visible = false;
  const kit = room.furniture; kit.start('dial', 'Sun and moon dial', { face: g.rotation.y }); room.group.add(g, hit, halo); kit.block(X, Z, 0.42); const spot = kit.place('daynight', { hit, halo, stand: stood, look: halo.position.clone() }); kit.end(); room.stations.set('daynight', { ...spot, at: spot, places: [spot] }); kit.finish(room);

  let design = null, painted = '', moment = null; const { setDesign, update } = room;
  // With a clock it goes round with the day: the sun comes up on the left, stands at the top at noon and goes down on the right, and then the moon does.
  const turnTo = () => (moment ? (moment.sun.day ? 0.5 : -0.5) * Math.PI - Math.PI * moment.sun.along : isNight(design?.time) ? Math.PI : 0); room.setMoment = (r) => { moment = r; };
  disc.userData.turns = true;
  room.setDesign = (d) => {
    const first = !design; design = d; setDesign(d); mats.metal.color.set(old ? mix(d.weave, '#e8d9b4', 0.2) : theme === 'ship' ? d.trim : d.metal); if (!rock) mats.post.color.set(old ? d.walls : tower ? d.columns || d.wood : theme === 'ship' ? d.hull : d.metal);
    const key = [d.paper, d.accent, d.ink, d.walls].join(); if (key !== painted) { painted = key; paint(c, d, theme); tex.needsUpdate = true; } if (first) disc.rotation.z = turnTo();
  };
  room.update = (dt, still) => { update(dt, still); const to = turnTo(), off = Math.atan2(Math.sin(to - disc.rotation.z), Math.cos(to - disc.rotation.z)); if (Math.abs(off) > 0.0005) disc.rotation.z = still || Math.abs(off) < 0.004 ? to : disc.rotation.z + off * Math.min(1, dt * 5); };
  return room;
}
