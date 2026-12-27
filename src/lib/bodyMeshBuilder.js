import * as THREE from 'three';
import {
  BLACK_HOLE_PRESETS,
  QUASAR_PRESETS,
  NEBULA_PRESETS,
  PULSAR_PRESETS,
  WORMHOLE_PRESETS,
  SPACE_STATION_PRESETS,
} from '@/lib/planetTextures';
import { createNebulaCloud } from '@/lib/galaxyCloud';
import { createBlackHoleDisk } from '@/lib/blackHoleDisk';
import { creased } from '@/lib/room/finer';
import { byDetail, isPlain } from '@/lib/detailSetting';

// round enough that no corners show along the edge of a planet that fills the picture (fewer where Plain is chosen)
const ball = (r) => new THREE.SphereGeometry(r, byDetail(32, 72, 128), byDetail(32, 48, 88));

export function getBodyConfig(type, preset) {
  switch (type) {
    case 'black_hole': return BLACK_HOLE_PRESETS[preset || 'stellar_mass'] || BLACK_HOLE_PRESETS.stellar_mass;
    case 'quasar': return QUASAR_PRESETS[preset || 'classic_quasar'] || QUASAR_PRESETS.classic_quasar;
    case 'nebula': return NEBULA_PRESETS[preset || 'emission_red'] || NEBULA_PRESETS.emission_red;
    case 'pulsar': return PULSAR_PRESETS[preset || 'radio_pulsar'] || PULSAR_PRESETS.radio_pulsar;
    case 'wormhole': return WORMHOLE_PRESETS[preset || 'blue_portal'] || WORMHOLE_PRESETS.blue_portal;
    case 'space_station': return SPACE_STATION_PRESETS[preset || 'ring_station'] || SPACE_STATION_PRESETS.ring_station;
    default: return null;
  }
}

export function getGeometry(type, size, config) {
  if (type === 'asteroid') {
    // a lump of rock: large dents, and smaller ones in them where one can see them
    const plain = isPlain(), geo = new THREE.IcosahedronGeometry(size, plain ? 1 : 5);
    const pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const vx = pos.getX(j), vy = pos.getY(j), vz = pos.getZ(j);
      let n = (Math.sin(vx * 4 + 1) + Math.cos(vy * 4 + 2) + Math.sin(vz * 4 + 3)) * 0.12;
      if (!plain) { const x = vx / size, y = vy / size, z = vz / size; n += (Math.sin(x * 7 + y * 3 + 1) * Math.cos(z * 6 - y * 4) + Math.sin(y * 13 + z * 9 + 2) * Math.sin(x * 11 - z * 5) * 0.5) * 0.06; }
      pos.setXYZ(j, vx * (1 + n), vy * (1 + n), vz * (1 + n));
    }
    if (plain) geo.computeVertexNormals(); else creased(geo, 1);
    return geo;
  }
  if (type === 'wormhole' || type === 'space_station') {
    return isPlain() ? new THREE.TorusGeometry(size, size * 0.3, 16, 64) : new THREE.TorusGeometry(size, size * 0.3, 28, 128);
  }
  if (type === 'nebula') {
    // Real nebulae are tens to hundreds of light-years across — vastly larger
    // than star systems. Scale multiplies the base size to reflect this.
    const scaleMult = config?.scale === 'massive' ? 8 : config?.scale === 'large' ? 5 : 3;
    return new THREE.SphereGeometry(size * scaleMult, 32, 32);
  }
  return ball(size);
}

export function getInitialColor(type, config, fallbackColor) {
  if (type === 'black_hole') return '#000000';
  if (type === 'quasar') return config?.core || '#FFFFFF';
  if (type === 'nebula') return config?.colors?.[0] || '#FF4422';
  if (type === 'pulsar') return config?.core || '#AACCFF';
  if (type === 'wormhole') return config?.ring || '#4488FF';
  if (type === 'space_station') return config?.base || '#888899';
  return fallbackColor || '#4a7ab8';
}

export function getMaterialOptions(type, color) {
  if (type === 'nebula') {
    // Base mesh is invisible — the nebula is rendered as a particle cloud
    // (keep visible=true so raycasting still works for clicks)
    return { color: new THREE.Color(color), transparent: true, opacity: 0, depthWrite: false };
  }
  if (type === 'black_hole') {
    return { color: new THREE.Color(0x000000) };
  }
  return { color: new THREE.Color(color) };
}

export function addSpecialEffects(mesh, type, size, config) {
  if (!config) return;

  if (type === 'nebula') {
    const scaleMult = config?.scale === 'massive' ? 8 : config?.scale === 'large' ? 5 : 3;
    const cloud = createNebulaCloud(config, size * scaleMult, config.name || 'nebula');
    mesh.add(cloud);
    return;
  }

  if (type === 'black_hole') {
    mesh.add(createBlackHoleDisk(size, config.disk));
  }

  if (type === 'quasar') {
    const jetHeight = size * 5;
    const jetGeo = new THREE.CylinderGeometry(size * 0.15, size * 0.05, jetHeight, 32, 1, true);
    const jetMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(config.jet), transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    const jetUp = new THREE.Mesh(jetGeo, jetMat);
    jetUp.position.y = jetHeight / 2;
    mesh.add(jetUp);
    const jetDown = new THREE.Mesh(jetGeo, jetMat);
    jetDown.position.y = -jetHeight / 2;
    mesh.add(jetDown);
    const disk = new THREE.Mesh(
      new THREE.RingGeometry(size * 1.3, size * 2.2, 128),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(config.disk), transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    disk.rotation.x = Math.PI / 2;
    mesh.add(disk);
    mesh.add(new THREE.Mesh(
      ball(size * 1.5),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(config.core), transparent: true, opacity: 0.15 })
    ));
  }

  if (type === 'pulsar') {
    const beamGeo = new THREE.ConeGeometry(size * 0.3, size * 4, 40, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(config.beam), transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
    const beamUp = new THREE.Mesh(beamGeo, beamMat);
    beamUp.position.y = size * 2;
    mesh.add(beamUp);
    const beamDown = new THREE.Mesh(beamGeo, beamMat);
    beamDown.position.y = -size * 2;
    beamDown.rotation.x = Math.PI;
    mesh.add(beamDown);
  }

  if (type === 'wormhole') {
    mesh.add(new THREE.Mesh(
      ball(size * 0.85),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(config.vortex), transparent: true, opacity: 0.6 })
    ));
  }

  if (type === 'space_station') {
    mesh.add(new THREE.Mesh(
      new THREE.SphereGeometry(size * 0.3, 32, 20),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(config.accent) })
    ));
  }
}