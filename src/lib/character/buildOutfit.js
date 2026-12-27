import * as THREE from 'three';
import { mesh, place, sphere, cone, box, METAL } from './mesh';

const GOLD = '#e5b93a';
const hem = (rTop, rBot, h, color, o) => mesh(new THREE.CylinderGeometry(rTop, rBot, h, 24, 1, true), color, { double: true, ...o });

// Belts, hems, pauldrons, robes and skirts layered over the base body.
export function buildOutfit(root, a, d) {
  const { rt, hipY, shoulderY, legLen } = d;
  const belt = (color) => {
    const b = mesh(new THREE.TorusGeometry(rt * 0.98, 0.022, 8, 28), color);
    b.rotation.x = Math.PI / 2; b.scale.y = 0.65; b.position.y = hipY + 0.03; root.add(b);
    root.add(place(box(0.05, 0.045, 0.02, a.metal, METAL), 0, hipY + 0.03, rt * 0.65));
  };
  if (['tunic', 'leather', 'chainmail', 'plate'].includes(a.torso)) belt('#3b2a1f');
  if (a.torso === 'tunic') root.add(place(hem(rt * 0.95, rt * 1.15, 0.14, a.primary), 0, hipY - 0.05));
  if (a.torso === 'chainmail' || a.torso === 'plate') root.add(place(hem(rt * 0.95, rt * 1.15, 0.14, a.metal, METAL), 0, hipY - 0.05));
  if (a.torso === 'plate') [-1, 1].forEach((s) => {
    const p = sphere(rt * 0.5, a.metal, METAL); p.scale.y = 0.7; root.add(place(p, s * (rt + 0.02), shoulderY + 0.01, 0));
  });
  if (a.torso === 'robe') {
    root.add(place(mesh(new THREE.CylinderGeometry(rt * 0.9, rt * 1.7, hipY, 24), a.primary), 0, hipY / 2 + 0.02));
    belt(a.secondary);
  }
  if (a.legs === 'skirt' && a.torso !== 'robe') root.add(place(hem(rt * 0.92, rt * 1.45, legLen * 0.55, a.secondary), 0, hipY + 0.02 - legLen * 0.275));
}

export function buildHeadgear(g, a, R) {
  const hg = a.headgear;
  if (hg === 'helmet' || hg === 'horned_helm') {
    g.add(place(mesh(new THREE.SphereGeometry(R * 1.12, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), a.metal, METAL), 0, R * 0.02));
    g.add(place(mesh(new THREE.TorusGeometry(R * 1.1, R * 0.06, 8, 32), a.metal, METAL), 0, -R * 0.15, 0, Math.PI / 2));
    g.add(place(box(R * 0.12, R * 0.55, R * 0.1, a.metal, METAL), 0, -R * 0.05, R * 1.06));
    if (hg === 'horned_helm') [-1, 1].forEach((s) => g.add(place(cone(R * 0.16, R * 0.9, '#efe6d2'), s * R * 1.15, R * 0.6, 0, 0, 0, -s * 0.9)));
  }
  if (hg === 'hood') {
    const h = mesh(new THREE.SphereGeometry(R * 1.2, 28, 18, Math.PI / 2 + 0.7, Math.PI * 2 - 1.4, 0, Math.PI * 0.75), a.primary, { double: true });
    g.add(place(h, 0, 0, -R * 0.05));
  }
  if (hg === 'wizard_hat') {
    g.add(place(mesh(new THREE.CylinderGeometry(R * 1.7, R * 1.7, R * 0.06, 32), a.primary), 0, R * 0.55, 0, -0.08));
    g.add(place(cone(R * 0.95, R * 2.4, a.primary, {}, 24), 0, R * 1.75, -R * 0.15, -0.2));
    g.add(place(mesh(new THREE.TorusGeometry(R * 0.92, R * 0.07, 8, 28), a.secondary), 0, R * 0.65, 0, Math.PI / 2 - 0.08));
  }
  if (hg === 'crown') {
    g.add(place(hem(R * 0.82, R * 0.82, R * 0.28, GOLD, METAL), 0, R * 0.62));
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      g.add(place(cone(R * 0.08, R * 0.28, GOLD, METAL, 6), Math.sin(ang) * R * 0.82, R * 0.9, Math.cos(ang) * R * 0.82));
    }
    g.add(place(sphere(R * 0.09, a.primary, { glow: true }), 0, R * 0.62, R * 0.84));
  }
  if (hg === 'circlet') {
    g.add(place(mesh(new THREE.TorusGeometry(R * 0.97, R * 0.035, 8, 32), GOLD, METAL), 0, R * 0.3, 0, Math.PI / 2 - 0.15));
    g.add(place(sphere(R * 0.1, a.primary, { glow: true }), 0, R * 0.42, R * 0.97));
  }
}