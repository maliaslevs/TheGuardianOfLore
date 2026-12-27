import { byDetail } from '@/lib/detailSetting';
import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from '@/lib/orbitControls';
import {
  createSunTexture,
  createMoonTexture,
  createGasGiantTexture,
  createDeadPlanetTexture,
  createHabitableTexture,
  createAsteroidTexture,
  createCometTexture,
  createBlackHoleTexture,
  createQuasarTexture,
  createNebulaTexture,
  createPulsarTexture,
  createWormholeTexture,
  createSpaceStationTexture,
  SUN_PRESETS,
  COMET_PRESETS,
} from '@/lib/planetTextures';
import { activeStyle, cachedSurface } from '@/lib/planetStyle';
import { addStyleLayers } from '@/lib/planetStyleMesh';
import {
  getBodyConfig,
  getGeometry,
  getInitialColor,
  getMaterialOptions,
  addSpecialEffects,
} from '@/lib/bodyMeshBuilder';
import { createGasCloud } from '@/lib/galaxyCloud';
import { getMinOrbitRadius } from '@/lib/systemLayout';
import { createFlight } from '@/lib/flight';
import { findSystemCenter } from '@/lib/systemCenter';

function makeLabelSprite(text, labelColor) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 44px sans-serif';
  const metrics = ctx.measureText(text);
  canvas.width = Math.ceil(metrics.width) + 24;
  canvas.height = 56;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillStyle = labelColor || 'rgba(255,255,255,0.85)';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 12, 28);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.7, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  const aspect = canvas.width / canvas.height;
  sprite.scale.set(2 * aspect, 2, 1);
  return sprite;
}

const COARSE = !!window.matchMedia?.('(pointer: coarse)').matches;
const ZOOM_SPEED_KEY = 'guardian_universe_zoom_speed';
const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];

export default function UniverseScene({
  worlds = [],
  galaxies = [],
  onGalaxyClick,
  worldMaps = {},
  solarSystems = [],
  onPlanetClick,
  onPlanetDoubleClick,
  onSystemClick,
  accentColor,
  arrangeMode = false,
  onUpdateWorld,
  focusSystemId,
  paused = false,
  showOrbits = true,
  frozenTimestamp = null,
  speedMultiplier = 1,
  tradeRoutes = [],
  simTimeRef = null,
  simElapsedRef = null,
  initialSimTime = null,
  snapshotRef = null,
  preview = false, // a still-life preview: no controls or readouts
  fly = false, // start in flight: dragging looks around, as aboard the spaceship
  onFly = null, // called when W A S D takes over the camera
}) {
  const mountRef = useRef(null);
  // How fast scrolling zooms (1 = normal), remembered on this device.
  const [zoomSpeed, setZoomSpeed] = useState(() => {
    try { const v = Number(localStorage.getItem(ZOOM_SPEED_KEY)); return v >= 0.25 && v <= 4 ? v : 1; } catch { return 1; }
  });
  const flyRef = useRef(fly), onFlyRef = useRef(onFly), flightRef = useRef(null);
  onFlyRef.current = onFly;
  const [hasFlown, setHasFlown] = useState(false);
  const zoomSpeedRef = useRef(zoomSpeed);
  zoomSpeedRef.current = zoomSpeed;
  const changeZoomSpeed = (v) => { setZoomSpeed(v); try { localStorage.setItem(ZOOM_SPEED_KEY, String(v)); } catch { /* storage unavailable */ } };

  const worldsRef = useRef(worlds);
  const worldMapsRef = useRef(worldMaps);
  const solarSystemsRef = useRef(solarSystems);
  const onPlanetClickRef = useRef(onPlanetClick);
  const onPlanetDoubleClickRef = useRef(onPlanetDoubleClick);
  const onSystemClickRef = useRef(onSystemClick);
  const arrangeModeRef = useRef(arrangeMode);
  const onUpdateWorldRef = useRef(onUpdateWorld);
  const accentColorRef = useRef(accentColor);
  const focusSystemIdRef = useRef(focusSystemId);
  const pausedRef = useRef(paused);
  const frozenTimestampRef = useRef(frozenTimestamp);
  const simTimePropRef = useRef(simTimeRef);
  const simElapsedPropRef = useRef(simElapsedRef);
  const speedMultiplierRef = useRef(speedMultiplier);
  const showOrbitsRef = useRef(showOrbits);
  const orbitRingsRef = useRef([]);
  const initialSimTimeRef = useRef(initialSimTime);
  const snapshotPropRef = useRef(snapshotRef);

  worldsRef.current = worlds;
  worldMapsRef.current = worldMaps;
  solarSystemsRef.current = solarSystems;
  onPlanetClickRef.current = onPlanetClick;
  onPlanetDoubleClickRef.current = onPlanetDoubleClick;
  onSystemClickRef.current = onSystemClick;
  arrangeModeRef.current = arrangeMode;
  onUpdateWorldRef.current = onUpdateWorld;
  accentColorRef.current = accentColor;
  focusSystemIdRef.current = focusSystemId;
  pausedRef.current = paused;
  frozenTimestampRef.current = frozenTimestamp;
  simTimePropRef.current = simTimeRef;
  simElapsedPropRef.current = simElapsedRef;
  speedMultiplierRef.current = speedMultiplier;
  showOrbitsRef.current = showOrbits;
  initialSimTimeRef.current = initialSimTime;
  snapshotPropRef.current = snapshotRef;

  const celestialGroupRef = useRef(null);
  const interactiveMeshesRef = useRef([]);
  const orbitingBodiesRef = useRef([]);
  const sunMeshesRef = useRef(new Map());
  const bodyByIdRef = useRef(new Map());
  const systemGroupsRef = useRef(new Map());
  const focusTargetRef = useRef(null);
  const systemOrbitsRef = useRef([]);
  const galaxiesRef = useRef(galaxies);
  const galaxyGroupsRef = useRef(new Map());
  const galaxyOrbitsRef = useRef([]);
  const onGalaxyClickRef = useRef(onGalaxyClick);
  const tradeRoutesRef = useRef(tradeRoutes);
  const tradeRouteGroupRef = useRef(null);

  galaxiesRef.current = galaxies;
  onGalaxyClickRef.current = onGalaxyClick;
  tradeRoutesRef.current = tradeRoutes;

  const [hovered, setHovered] = useState(null);
  const [draggedWorld, setDraggedWorld] = useState(null);
  const [sceneStatus, setSceneStatus] = useState('init');

  function texFromCanvas(canvas) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function computeFocusTarget() {
    const fid = focusSystemIdRef.current;
    if (!fid) { focusTargetRef.current = null; return; }
    if (fid === '__all__') { focusTargetRef.current = '__ALL__'; return; }
    if (systemGroupsRef.current.has(fid)) {
      const g = systemGroupsRef.current.get(fid);
      const pos = new THREE.Vector3();
      g.getWorldPosition(pos);
      focusTargetRef.current = pos;
    }
  }

  function rebuildBodies() {
    const group = celestialGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (child.material.map) child.material.map.dispose();
        child.material.dispose();
      }
    }
    interactiveMeshesRef.current = [];
    orbitingBodiesRef.current = [];
    sunMeshesRef.current = new Map();
    bodyByIdRef.current = new Map();
    systemGroupsRef.current = new Map();
    systemOrbitsRef.current = [];
    galaxyGroupsRef.current = new Map();
    galaxyOrbitsRef.current = [];
    orbitRingsRef.current = [];

    const list = worldsRef.current;
    if (!list || list.length === 0) { computeFocusTarget(); return; }

    // --- Create galaxy groups with gas clouds ---
    const glx = galaxiesRef.current || [];
    const galaxyMap = new Map();
    glx.forEach((g) => galaxyMap.set(g.id, g));

    const galaxyDepth = (g, seen = new Set()) => {
      if (!g.parent_galaxy_id || !galaxyMap.has(g.parent_galaxy_id) || seen.has(g.id)) return 0;
      seen.add(g.id);
      return 1 + galaxyDepth(galaxyMap.get(g.parent_galaxy_id), seen);
    };
    const sortedGalaxies = [...glx].sort((a, b) => galaxyDepth(a) - galaxyDepth(b));

    const goldenAngle = 2.39996;

    sortedGalaxies.forEach((g, gIdx) => {
      const galGroup = new THREE.Group();
      const orbitRadius = g.orbit_radius || 300;
      const orbitOffset = g.orbit_offset ?? (gIdx * goldenAngle);
      galGroup.position.set(Math.cos(orbitOffset) * orbitRadius, 0, Math.sin(orbitOffset) * orbitRadius);

      if (g.parent_galaxy_id && galaxyGroupsRef.current.has(g.parent_galaxy_id)) {
        galaxyGroupsRef.current.get(g.parent_galaxy_id).add(galGroup);
      } else {
        group.add(galGroup);
      }
      galaxyGroupsRef.current.set(g.id, galGroup);

      const gasSize = g.gas_size || 40;
      const gasCloud = createGasCloud(
        g.color || '#7C3AED',
        g.gas_color_secondary || '#1E1B4B',
        gasSize,
        g.gas_density ?? 0.6,
        g.gas_turbulence ?? 0.5,
        g.id
      );
      galGroup.add(gasCloud);

      const gLabel = makeLabelSprite(g.name, g.label_color);
      gLabel.position.set(0, gasSize + 8, 0);
      gLabel.userData = { galaxy: g, isGalaxyLabel: true, galaxyId: g.id };
      galGroup.add(gLabel);
      interactiveMeshesRef.current.push(gLabel);

      galaxyOrbitsRef.current.push({
        group: galGroup,
        orbitRadius,
        speed: g.orbit_speed ?? 0.01,
        offset: orbitOffset,
      });
    });

    galaxyGroupsRef.current.set('__no_galaxy__', group);

    // --- Group worlds by system ---
    const worldsBySystem = {};
    list.forEach((w) => {
      const sid = w.system_id || '__unassigned__';
      if (!worldsBySystem[sid]) worldsBySystem[sid] = [];
      worldsBySystem[sid].push(w);
    });

    const systems = solarSystemsRef.current || [];
    const systemMap = new Map();
    systems.forEach((s) => systemMap.set(s.id, s));

    const allSystemIds = Object.keys(worldsBySystem);
    const sortedSystemIds = allSystemIds.includes('__unassigned__')
      ? ['__unassigned__', ...allSystemIds.filter((s) => s !== '__unassigned__')]
      : allSystemIds;
    let orbitingSysIdx = 0;
    // Track sibling system positions per parent group so systems never overlap,
    // and store resolved (radius, offset) for reuse in the orbit animation loop.
    const systemSiblingPositions = new Map();
    const resolvedSystemOrbits = new Map();

    sortedSystemIds.forEach((sid) => {
      const sys = systemMap.get(sid);
      const isUnassigned = sid === '__unassigned__';

      const galId = sys?.galaxy_id;
      const parentGroup = (galId && galaxyGroupsRef.current.has(galId))
        ? galaxyGroupsRef.current.get(galId)
        : galaxyGroupsRef.current.get('__no_galaxy__');

      const sysGroup = new THREE.Group();
      const baseRadius = isUnassigned ? 0 : (sys?.orbit_radius || (60 + orbitingSysIdx * 30));
      const parentKey = galId || '__no_galaxy__';

      let sysOrbitOffset = sys?.orbit_offset ?? (orbitingSysIdx * goldenAngle);

      // Prevent overlapping with sibling systems sharing the same parent group.
      // If the configured position collides with an already-placed sibling,
      // redistribute using the golden angle until a clear slot is found.
      if (!isUnassigned) {
        if (!systemSiblingPositions.has(parentKey)) systemSiblingPositions.set(parentKey, []);
        const siblings = systemSiblingPositions.get(parentKey);
        const minSep = 40;
        let distIdx = 0;
        while (true) {
          const px = Math.cos(sysOrbitOffset) * baseRadius;
          const pz = Math.sin(sysOrbitOffset) * baseRadius;
          const collides = siblings.some((s) => Math.hypot(px - s.x, pz - s.z) < minSep);
          if (!collides) break;
          sysOrbitOffset = (siblings.length + distIdx) * goldenAngle;
          distIdx++;
          if (distIdx > siblings.length + 12) break;
        }
        siblings.push({ x: Math.cos(sysOrbitOffset) * baseRadius, z: Math.sin(sysOrbitOffset) * baseRadius });
      }

      resolvedSystemOrbits.set(sid, { radius: baseRadius, offset: sysOrbitOffset });
      sysGroup.position.set(Math.cos(sysOrbitOffset) * baseRadius, 0, Math.sin(sysOrbitOffset) * baseRadius);

      parentGroup.add(sysGroup);
      systemGroupsRef.current.set(sid, sysGroup);
      orbitingSysIdx++;

      const sysName = sys?.name || 'Center of the Universe';
      const label = makeLabelSprite(sysName, sys?.label_color);
      label.position.set(0, 10, 0);
      label.userData = { system: sys, isSystemLabel: true, systemId: sid };
      sysGroup.add(label);
      interactiveMeshesRef.current.push(label);

      const sysWorlds = worldsBySystem[sid];
      const sunsRaw = sysWorlds.filter((w) => w.planet_type === 'sun');
      const others = sysWorlds.filter((w) => w.planet_type !== 'sun');
      // Keep the primary sun first; sort remaining stars by orbit_radius so
      // the sibling-edge separation places inner stars first and respects
      // the user's intended numerical order.
      const centerBody = isUnassigned ? null : findSystemCenter(sysWorlds);
      const firstSun = centerBody?.planet_type === 'sun' ? centerBody : (centerBody ? null : sunsRaw[0]);
      const restSuns = sunsRaw.filter((s) => s !== firstSun).sort((a, b) => (a.orbit_radius || 0) - (b.orbit_radius || 0));
      const suns = firstSun ? [firstSun, ...restSuns] : restSuns;
      const centerId = firstSun?.id || centerBody?.id;

      // Precompute sun sizes so offsets can guarantee pairwise separation
      const sunSizes = suns.map((sw) => Math.max(1.5, (sw.planet_size || 1) * 1.5));
      const primarySunId = firstSun?.id;

      // Tracks the outer orbit edge per parent center so siblings never overlap
      const siblingEdges = new Map();
      const pushSibling = (key, outerEdge) => {
        const cur = siblingEdges.get(key) || 0;
        if (outerEdge > cur) siblingEdges.set(key, outerEdge);
      };

      suns.forEach((sw, sunIdx) => {
        const isPrimary = sw.id === primarySunId;
        const preset = sw.texture_preset || 'yellow_star';
        const cfg = SUN_PRESETS[preset] || SUN_PRESETS.yellow_star;
        const sunSize = sunSizes[sunIdx];

        const sunMesh = new THREE.Mesh(
          new THREE.SphereGeometry(sunSize, 80, 56),
          new THREE.MeshBasicMaterial({ map: texFromCanvas(createSunTexture(preset, sw.planet_color)) })
        );
        sunMesh.userData = { world: sw };
        sysGroup.add(sunMesh);
        interactiveMeshesRef.current.push(sunMesh);
        sunMeshesRef.current.set(isPrimary ? sid : sw.id, sunMesh);

        const halo = new THREE.Mesh(
          new THREE.SphereGeometry(sunSize * 1.35, 64, 40),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(sw.planet_color || cfg.glow), transparent: true, opacity: 0.15 })
        );
        sysGroup.add(halo);

        if (isPrimary) {
          sunMesh.position.set(0, 0, 0);
          halo.position.set(0, 0, 0);
          bodyByIdRef.current.set(sw.id, { mesh: sunMesh, parentId: null, bodySize: sunSize });
        } else {
          // Non-primary suns orbit their configured parent (defaults to the
          // primary sun). Custom orbit params are respected, but the radius
          // is clamped outward so it can never overlap a sibling's orbit band.
          const parentId = sw.parent_id || centerId;
          const parentEntry = bodyByIdRef.current.get(parentId);
          const parentSize = parentEntry?.bodySize || sunSizes[0];
          const minRadius = getMinOrbitRadius(parentSize, sunSize, 4);
          const siblingKey = parentId || '__center__';
          const siblingEdge = siblingEdges.get(siblingKey) || 0;
          const configured = sw.orbit_radius || 0;
          const orbitRadius = Math.max(configured, minRadius, siblingEdge + sunSize + 2);
          pushSibling(siblingKey, orbitRadius + sunSize);
          halo.position.set(0, 0, 0);
          const bodyEntry = {
            mesh: sunMesh, world: sw, orbitRadius,
            speed: sw.orbit_speed ?? 0.15,
            offset: sw.orbit_offset || sunIdx * 1.5,
            parentId, systemGroup: sysGroup,
            ring: null, tail: null, bodySize: sunSize, halo,
          };
          orbitingBodiesRef.current.push(bodyEntry);
          bodyByIdRef.current.set(sw.id, bodyEntry);
        }
      });

      // Sort orbiting bodies by configured orbit_radius so the sibling-edge
      // separation places inner planets first and respects the numerical
      // order the user intends.
      const orbiting = [...others].sort((a, b) => (a.orbit_radius || 0) - (b.orbit_radius || 0));
      orbiting.forEach((w, i) => {
        const type = w.planet_type || 'habitable_planet';
        const size = Math.max(0.4, (w.planet_size || 1) * 0.8);
        const bodyConfig = getBodyConfig(type, w.texture_preset);
        const geo = getGeometry(type, size, bodyConfig);
        const initialColor = getInitialColor(type, bodyConfig, w.planet_color);
        const mat = new THREE.MeshBasicMaterial(getMaterialOptions(type, initialColor));
        const mesh = new THREE.Mesh(geo, mat);
        mesh.userData = { world: w };
        sysGroup.add(mesh);
        interactiveMeshesRef.current.push(mesh);
        addSpecialEffects(mesh, type, size, bodyConfig);

        if (w.has_ring) {
          const ringInner = size * 1.4;
          const ringOuter = size * (1.4 + (w.ring_radius || 2));
          const ringGeo = new THREE.RingGeometry(ringInner, ringOuter, 160);
          const ringMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(w.ring_color || '#C4B5A0'),
            transparent: true,
            opacity: 0.7,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const ringMesh = new THREE.Mesh(ringGeo, ringMat);
          ringMesh.rotation.x = Math.PI / 2;
          mesh.add(ringMesh);
        }

        let tailMesh = null;
        if (type === 'comet') {
          const tailHeight = Math.max(3, size * 6);
          const tailGeo = new THREE.ConeGeometry(size * 0.7, tailHeight, 40, 1, true);
          tailGeo.rotateX(Math.PI / 2);
          tailGeo.translate(0, 0, tailHeight / 2);
          const cometCfg = COMET_PRESETS[w.texture_preset] || COMET_PRESETS.icy_blue;
          const tailMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(w.planet_color || cometCfg.tail),
            transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false,
          });
          tailMesh = new THREE.Mesh(tailGeo, tailMat);
          mesh.add(tailMesh);
        }

        const style = activeStyle(w);
        if (style && type !== 'asteroid') addStyleLayers(mesh, size, style, texFromCanvas);

        setTimeout(() => {
          try {
            if (style && type !== 'habitable_planet') {
              mat.map = texFromCanvas(cachedSurface(style, 768));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'habitable_planet') {
              const continents = worldMapsRef.current?.[w.id] || [];
              const base = style ? cachedSurface(style, 1024) : null;
              createHabitableTexture(w.planet_color || '#1a3a5a', continents, base).then((canvas) => {
                if (!mountRef.current || !mesh.material) return;
                mat.map = texFromCanvas(canvas);
                mat.color = new THREE.Color(0xffffff);
                mat.needsUpdate = true;
              });
            } else if (type === 'sun') {
              mat.map = texFromCanvas(createSunTexture(w.texture_preset || 'yellow_star', w.planet_color));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'moon') {
              mat.map = texFromCanvas(createMoonTexture(w.texture_preset || 'rocky_gray', w.planet_color));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'gas_giant') {
              mat.map = texFromCanvas(createGasGiantTexture(w.planet_color || '#7C3AED'));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'dead_planet') {
              mat.map = texFromCanvas(createDeadPlanetTexture(w.planet_color || '#8a7a5a'));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'asteroid') {
              mat.map = texFromCanvas(createAsteroidTexture(w.texture_preset || 'rocky_brown', w.planet_color));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'comet') {
              mat.map = texFromCanvas(createCometTexture(w.texture_preset || 'icy_blue', w.planet_color));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'black_hole') {
              mat.map = texFromCanvas(createBlackHoleTexture(w.texture_preset || 'stellar_mass', w.planet_color));
              mat.needsUpdate = true;
            } else if (type === 'quasar') {
              mat.map = texFromCanvas(createQuasarTexture(w.texture_preset || 'classic_quasar', w.planet_color));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'nebula') {
              mat.map = texFromCanvas(createNebulaTexture(w.texture_preset || 'emission_red', w.planet_color));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'pulsar') {
              mat.map = texFromCanvas(createPulsarTexture(w.texture_preset || 'radio_pulsar', w.planet_color));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'wormhole') {
              mat.map = texFromCanvas(createWormholeTexture(w.texture_preset || 'blue_portal', w.planet_color));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            } else if (type === 'space_station') {
              mat.map = texFromCanvas(createSpaceStationTexture(w.texture_preset || 'ring_station', w.planet_color));
              mat.color = new THREE.Color(0xffffff);
              mat.needsUpdate = true;
            }
          } catch (e) { /* keep base color */ }
        }, 50);

        // A non-sun center (black hole, pulsar, quasar) sits still at the middle of the system
        if (w.id === centerId) {
          mesh.position.set(0, 0, 0);
          bodyByIdRef.current.set(w.id, { mesh, world: w, parentId: null, bodySize: size });
          return;
        }
        const parentId = w.parent_id || null;
        const parentEntry = parentId ? bodyByIdRef.current.get(parentId) : null;
        const parentSize = parentEntry?.bodySize || 0;
        const minRadius = parentId ? getMinOrbitRadius(parentSize, size, 4) : 6 + i * 4;
        const siblingKey = parentId || '__center__';
        const siblingEdge = siblingEdges.get(siblingKey) || 0;
        const configured = w.orbit_radius || 0;
        const orbitRadius = Math.max(configured, minRadius, siblingEdge + size + 2);
        pushSibling(siblingKey, orbitRadius + size);
        const bodyEntry = {
          mesh, world: w, orbitRadius,
          speed: w.orbit_speed ?? 0.2,
          offset: w.orbit_offset || i * 1.5,
          parentId, systemGroup: sysGroup,
          ring: null,
          tail: tailMesh,
          bodySize: size,
        };
        orbitingBodiesRef.current.push(bodyEntry);
        bodyByIdRef.current.set(w.id, bodyEntry);
      });
    });

    orbitingBodiesRef.current.forEach((b) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(b.orbitRadius - 0.02, b.orbitRadius + 0.02, 256),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide })
      );
      ring.rotation.x = Math.PI / 2;
      if (b.parentId && bodyByIdRef.current.has(b.parentId)) {
        bodyByIdRef.current.get(b.parentId).mesh.add(ring);
      } else {
        b.systemGroup.add(ring);
      }
      b.ring = ring;
      ring.visible = showOrbitsRef.current;
      orbitRingsRef.current.push(ring);
    });

    orbitingBodiesRef.current.forEach((b) => {
      let depth = 0;
      let cur = b;
      const seen = new Set();
      while (cur.parentId && bodyByIdRef.current.has(cur.parentId) && !seen.has(cur.parentId)) {
        seen.add(cur.parentId);
        depth++;
        cur = bodyByIdRef.current.get(cur.parentId);
        if (depth > 10) break;
      }
      b.depth = depth;
    });
    orbitingBodiesRef.current.sort((a, b) => (a.depth || 0) - (b.depth || 0));

    // Set initial positions so bodies are correctly placed before the first
    // animation frame (and while paused). Must run in depth order so parents
    // are positioned before children.
    const t0 = frozenTimestampRef.current ?? (Date.now() * 0.001);
    orbitingBodiesRef.current.forEach((b) => {
      const a = t0 * (b.speed || 0) + (b.offset || 0);
      if (b.parentId && bodyByIdRef.current.has(b.parentId)) {
        const parent = bodyByIdRef.current.get(b.parentId);
        b.mesh.position.set(
          parent.mesh.position.x + Math.cos(a) * b.orbitRadius,
          0,
          parent.mesh.position.z + Math.sin(a) * b.orbitRadius
        );
      } else {
        b.mesh.position.set(Math.cos(a) * b.orbitRadius, 0, Math.sin(a) * b.orbitRadius);
      }
      if (b.halo) b.halo.position.copy(b.mesh.position);
    });

    systems.forEach((sys) => {
      const sysGroup = systemGroupsRef.current.get(sys.id);
      if (!sysGroup) return;
      const resolved = resolvedSystemOrbits.get(sys.id) || {};
      const sysOrbitRadius = resolved.radius ?? (sys.orbit_radius || 100);
      const sysOrbitOffset = resolved.offset ?? (sys.orbit_offset || 0);
      const sysRingGeo = new THREE.RingGeometry(Math.max(0.1, sysOrbitRadius - 0.1), sysOrbitRadius + 0.1, 256);
      const sysRingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false });
      const sysRing = new THREE.Mesh(sysRingGeo, sysRingMat);
      sysRing.rotation.x = Math.PI / 2;
      sysRing.visible = showOrbitsRef.current;
      if (sys.parent_body_id && bodyByIdRef.current.has(sys.parent_body_id)) {
        const parentBody = bodyByIdRef.current.get(sys.parent_body_id).mesh;
        parentBody.add(sysRing);
        systemOrbitsRef.current.push({
          systemGroup: sysGroup,
          parentBody,
          orbitRadius: sysOrbitRadius,
          speed: sys.orbit_speed ?? 0.05,
          offset: sysOrbitOffset,
        });
      } else {
        sysGroup.parent.add(sysRing);
        systemOrbitsRef.current.push({
          systemGroup: sysGroup,
          parentBody: null,
          orbitRadius: sysOrbitRadius,
          speed: sys.orbit_speed ?? 0.05,
          offset: sysOrbitOffset,
        });
      }
      orbitRingsRef.current.push(sysRing);
    });

    computeFocusTarget();
    rebuildTradeRoutes();
  }

  function buildTradeCurve(fromPos, toPos, fromMesh, toMesh) {
    const dist = fromPos.distanceTo(toPos);
    if (dist < 0.001) {
      const mid = fromPos.clone(); mid.y += 2;
      return new THREE.QuadraticBezierCurve3(fromPos.clone(), mid, toPos.clone());
    }
    const dir = new THREE.Vector3().subVectors(toPos, fromPos).normalize();

    // Collect obstacle bodies (everything except the route endpoints)
    const obstacles = [];
    bodyByIdRef.current.forEach((entry) => {
      if (entry.mesh === fromMesh || entry.mesh === toMesh) return;
      const radius = entry.bodySize || 1;
      const pos = new THREE.Vector3();
      entry.mesh.getWorldPosition(pos);
      obstacles.push({ pos, radius });
    });

    // Perpendicular direction in the orbital (XZ) plane
    const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();

    const lift = Math.max(dist * 0.15, 2);
    const waypoints = [fromPos.clone().add(new THREE.Vector3(0, lift * 0.3, 0))];

    obstacles.forEach((obs) => {
      const toObs = new THREE.Vector3().subVectors(obs.pos, fromPos);
      const proj = toObs.dot(dir);
      if (proj < 0 || proj > dist) return; // not between the endpoints

      const closest = fromPos.clone().add(dir.clone().multiplyScalar(proj));
      const perpDist = obs.pos.distanceTo(closest);
      const buffer = obs.radius + 3;
      if (perpDist < buffer) {
        // Side vector: from the line toward the obstacle (or perp if on the line)
        let sideVec = new THREE.Vector3().subVectors(obs.pos, closest);
        if (sideVec.lengthSq() < 0.001) sideVec = perp.clone();
        sideVec.normalize();
        // Detour to the opposite side of the obstacle, plus a Y lift to clear it
        const detour = closest.clone()
          .add(sideVec.multiplyScalar(-(buffer + 2)))
          .add(new THREE.Vector3(0, Math.max(obs.radius * 0.6, lift * 0.4), 0));
        waypoints.push(detour);
      }
    });

    waypoints.push(toPos.clone().add(new THREE.Vector3(0, lift * 0.3, 0)));

    // Sort detours by distance along the travel direction so the path flows
    waypoints.sort((a, b) => {
      const pa = new THREE.Vector3().subVectors(a, fromPos).dot(dir);
      const pb = new THREE.Vector3().subVectors(b, fromPos).dot(dir);
      return pa - pb;
    });

    if (waypoints.length <= 2) {
      const mid = fromPos.clone().lerp(toPos, 0.5);
      mid.y += Math.max(dist * 0.2, 2);
      return new THREE.QuadraticBezierCurve3(fromPos.clone(), mid, toPos.clone());
    }
    return new THREE.CatmullRomCurve3(waypoints, false, 'catmullrom', 0.3);
  }

  function makeTradeVehicleSprite(emoji) {
    // Use a 3D sphere mesh for spacefaring vehicles (spaceship / plane tiers)
    if (emoji === '🚀' || emoji === '✈️') {
      const group = new THREE.Group();

      // Core sphere — light grey/white, unlit flat look
      const geo = new THREE.SphereGeometry(0.45, 32, 20);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe8edf5,
        transparent: true,
        opacity: 0.95,
      });
      const sphere = new THREE.Mesh(geo, mat);
      group.add(sphere);

      // Soft glow halo (larger transparent sphere)
      const haloGeo = new THREE.SphereGeometry(0.7, 32, 20);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xcdd5e0,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      group.add(halo);

      return group;
    }

    // Fallback: emoji sprite for non-space vehicles
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.font = '40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 32, 32);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.5, 1.5, 1);
    return sprite;
  }

  function rebuildTradeRoutes() {
    const group = celestialGroupRef.current;
    if (!group) return;

    if (tradeRouteGroupRef.current) {
      group.remove(tradeRouteGroupRef.current);
      tradeRouteGroupRef.current.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
    }

    const routes = tradeRoutesRef.current;
    if (!routes || routes.length === 0) {
      tradeRouteGroupRef.current = null;
      return;
    }

    const trGroup = new THREE.Group();
    tradeRouteGroupRef.current = trGroup;
    group.add(trGroup);

    routes.forEach((route) => {
      const fromWorld = bodyByIdRef.current.get(route.fromWorldId);
      const toWorld = bodyByIdRef.current.get(route.toWorldId);
      if (!fromWorld || !toWorld) return;

      const fromPos = new THREE.Vector3();
      fromWorld.mesh.getWorldPosition(fromPos);
      const toPos = new THREE.Vector3();
      toWorld.mesh.getWorldPosition(toPos);

      const curve = buildTradeCurve(fromPos, toPos, fromWorld.mesh, toWorld.mesh);

      const points = curve.getPoints(40);
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const mat = new THREE.LineBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.4,
      });
      const line = new THREE.Line(geo, mat);
      trGroup.add(line);

      const sprite = makeTradeVehicleSprite(route.vehicleIcon || '🚀');
      sprite.userData = {
        curve,
        t: Math.random(),
        speed: route.speed || 0.3,
        fromMesh: fromWorld.mesh,
        toMesh: toWorld.mesh,
        line,
      };
      trGroup.add(sprite);
    });
  }

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const start = (w, h) => {
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, logarithmicDepthBuffer: true });
      } catch (e) {
        setSceneStatus('error');
        return () => {};
      }
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, byDetail(1.25, 2, 3)));
      renderer.setClearColor(0x0a0a1a, 1);
      mount.appendChild(renderer.domElement);
      setSceneStatus('ready');

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(55, w / h, 0.0001, 20000);
      camera.position.set(0, 30, 80);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.minDistance = 0.001;
      controls.maxDistance = 20000;
      controls.zoomSpeed = 3.0;
      controls.enableZoom = false;

      const starGeo = new THREE.BufferGeometry();
      const N = 4000;
      const positions = new Float32Array(N * 3);
      const colors = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const r = 0.85 + Math.random() * 0.3;
        const t = Math.random() * Math.PI * 2;
        const p = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = r * Math.sin(p) * Math.cos(t);
        positions[i * 3 + 1] = r * Math.sin(p) * Math.sin(t);
        positions[i * 3 + 2] = r * Math.cos(p);
        const c = 0.5 + Math.random() * 0.5;
        colors[i * 3] = c;
        colors[i * 3 + 1] = c;
        colors[i * 3 + 2] = c + Math.random() * 0.3;
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
        size: 0.6, vertexColors: true, transparent: true, opacity: 0.8,
      }));
      stars.scale.setScalar(450);
      scene.add(stars);

      const group = new THREE.Group();
      celestialGroupRef.current = group;
      scene.add(group);

      rebuildBodies();

      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      let dragging = null;
      let pointerDownPos = null;

      controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
      controls.enableZoom = false;

      const toNDC = (e) => {
        const rect = renderer.domElement.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      };

      // Flying with W A S D: the camera's pivot is kept right in front of it, so
      // dragging looks around instead of circling something far away.
      const flight = createFlight({ camera, controls, bodies: () => interactiveMeshesRef.current, edge: () => lastStarScale * 0.95,
        onStart: () => { focusTargetRef.current = null; setHasFlown(true); onFlyRef.current?.(); } });
      if (!preview) { flight.listen(); flightRef.current = flight; if (import.meta.env.DEV) window.__universe = { camera, controls, flight, bodies: interactiveMeshesRef }; }

      // Coming out of the hatch you face the fullest solar system.
      let facing = !preview && flyRef.current;
      const faceSystem = () => {
        const groups = new Map();
        interactiveMeshesRef.current.forEach((m) => { if (m.userData.world) groups.set(m.parent, [...(groups.get(m.parent) || []), m]); });
        const all = [...groups.values()].sort((a, b) => b.length - a.length)[0];
        if (all) {
          const middle = (all.find((m) => m.userData.world.planet_type === 'sun') || all[0]).getWorldPosition(new THREE.Vector3());
          const reach = Math.max(8, ...all.map((m) => m.getWorldPosition(new THREE.Vector3()).distanceTo(middle)));
          controls.target.copy(middle); camera.position.copy(middle).add(new THREE.Vector3(0.25, 0.32, 1).multiplyScalar(Math.min(reach * 1.7, 400)));
        }
        flight.begin();
      };

      const onWheel = (e) => {
        e.preventDefault();
        const flew = flight.active(); if (flew) flight.loosen();
        toNDC(e);
        raycaster.setFromCamera(mouse, camera);

        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        const plane = new THREE.Plane();
        plane.setFromNormalAndCoplanarPoint(camDir.clone().negate(), controls.target);

        const point = new THREE.Vector3();
        if (!raycaster.ray.intersectPlane(plane, point)) return;

        // Gentle, proportional zoom: each scroll notch changes distance by ~15%,
        // so it stays smooth at every scale (trackpads get finer steps).
        const delta = Math.max(-100, Math.min(100, e.deltaY));
        const zoomFactor = Math.exp(delta * 0.0015 * zoomSpeedRef.current);

        const camOffset = camera.position.clone().sub(point);
        camera.position.copy(point).add(camOffset.multiplyScalar(zoomFactor));

        const targetOffset = controls.target.clone().sub(point);
        controls.target.copy(point).add(targetOffset.multiplyScalar(zoomFactor));

        if (flew) flight.tighten();
        controls.update();
      };

      const onClick = (e) => {
        if (e.button !== 0) return;
        if (pointerDownPos) {
          const dx = Math.abs(e.clientX - pointerDownPos.x);
          const dy = Math.abs(e.clientY - pointerDownPos.y);
          if (dx > 5 || dy > 5) return;
        }
        toNDC(e);
        raycaster.setFromCamera(mouse, camera);
        const hits = raycaster.intersectObjects(interactiveMeshesRef.current);
        if (hits.length > 0) {
          const ud = hits[0].object.userData;
          if (ud.isGalaxyLabel && onGalaxyClickRef.current) {
            onGalaxyClickRef.current(ud.galaxy);
          } else if (ud.isSystemLabel && onSystemClickRef.current) {
            onSystemClickRef.current(ud.system);
          } else if (ud.world && onPlanetClickRef.current) {
            onPlanetClickRef.current(ud.world);
          }
        }
      };

      const onDblClick = (e) => {
        toNDC(e);
        raycaster.setFromCamera(mouse, camera);
        const hits = raycaster.intersectObjects(interactiveMeshesRef.current);
        if (hits.length > 0) {
          const ud = hits[0].object.userData;
          if (ud.world && onPlanetDoubleClickRef.current) {
            onPlanetDoubleClickRef.current(ud.world);
          }
        }
      };

      const onMove = (e) => {
        toNDC(e);
        raycaster.setFromCamera(mouse, camera);

        if (dragging) {
          const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
          const pt = new THREE.Vector3();
          raycaster.ray.intersectPlane(plane, pt);
          if (pt) {
            const sysGroup = dragging.data.systemGroup;
            const localPt = sysGroup.worldToLocal(pt.clone());
            const parent = dragging.data.parentId && bodyByIdRef.current.has(dragging.data.parentId)
              ? bodyByIdRef.current.get(dragging.data.parentId) : null;
            const cx = parent ? parent.mesh.position.x : 0;
            const cz = parent ? parent.mesh.position.z : 0;
            const dx = localPt.x - cx;
            const dz = localPt.z - cz;
            const dist = Math.max(1, Math.sqrt(dx * dx + dz * dz));
            const ang = Math.atan2(dz, dx);
            dragging.data.orbitRadius = dist;
            dragging.data.offset = ang;
            dragging.data.mesh.position.set(cx + Math.cos(ang) * dist, 0, cz + Math.sin(ang) * dist);
            setDraggedWorld(dragging.data.world);
          }
          return;
        }

        if (e.buttons > 0) return;

        const hits = raycaster.intersectObjects(interactiveMeshesRef.current);
        const ud = hits.length > 0 ? hits[0].object.userData : null;
        setHovered(ud && ud.world ? ud.world : null);
        renderer.domElement.style.cursor = hits.length > 0
          ? (arrangeModeRef.current && ud?.world ? 'grab' : 'pointer')
          : 'default';
      };

      const onDown = (e) => {
        if (e.button === 2 && flight.active()) flight.loosen(); // room to pan
        if (e.button !== 0) return;
        pointerDownPos = { x: e.clientX, y: e.clientY };
        if (!arrangeModeRef.current) return;
        toNDC(e);
        raycaster.setFromCamera(mouse, camera);
        const hits = raycaster.intersectObjects(interactiveMeshesRef.current);
        if (hits.length > 0) {
          const body = orbitingBodiesRef.current.find((b) => b.mesh === hits[0].object);
          if (body) {
            dragging = { data: body, sx: e.clientX, sy: e.clientY };
            controls.enabled = false;
            renderer.domElement.style.cursor = 'grabbing';
          }
        }
      };

      const onUp = (e) => {
        if (e.button === 2 && flight.active()) flight.tighten();
        if (!dragging) return;
        const moved = Math.abs(e.clientX - dragging.sx) > 3 || Math.abs(e.clientY - dragging.sy) > 3;
        controls.enabled = true;
        if (moved && onUpdateWorldRef.current) {
          onUpdateWorldRef.current(dragging.data.world.id, {
            orbit_radius: Number(dragging.data.orbitRadius.toFixed(2)),
            orbit_offset: Number(dragging.data.offset.toFixed(2)),
          });
        }
        dragging = null;
        setDraggedWorld(null);
        renderer.domElement.style.cursor = 'default';
      };

      renderer.domElement.addEventListener('click', onClick);
      renderer.domElement.addEventListener('dblclick', onDblClick);
      renderer.domElement.addEventListener('pointermove', onMove);
      renderer.domElement.addEventListener('pointerdown', onDown);
      renderer.domElement.addEventListener('pointerup', onUp);
      renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

      let raf;
      let lastT = 0;
      let frameCount = 0;
      let lastStarScale = 450;
      const simTimeRef = { current: initialSimTimeRef.current ?? (Date.now() * 0.001) };
      const simElapsed = { current: 0 };
      const lastSimTRef = { current: 0 };
      const _box = new THREE.Box3();
      const animate = () => {
        raf = requestAnimationFrame(animate);
        const frozen = frozenTimestampRef.current;
        const held = frozen != null;
        if (pausedRef.current && !held) {
          flight.update(); // time stands still, you don't
          controls.update();
          renderer.render(scene, camera);
          return;
        }
        // Apply global speed multiplier — scales simulated time so all
        // orbiting bodies (galaxies, systems, planets) move faster or slower
        const speedMul = speedMultiplierRef.current;
        const now = Date.now() * 0.001;
        if (!lastSimTRef.current) lastSimTRef.current = now;
        const dt = now - lastSimTRef.current;
        lastSimTRef.current = now;
        // While frozen, hold the clock at the frozen moment so resuming continues from there
        if (held) simTimeRef.current = frozen;
        else simTimeRef.current += dt * speedMul;
        if (!held) simElapsed.current += dt * speedMul;
        const t = simTimeRef.current;
        if (simTimePropRef.current) simTimePropRef.current.current = t;
        if (simElapsedPropRef.current) simElapsedPropRef.current.current = simElapsed.current;
        galaxyOrbitsRef.current.forEach((go) => {
          const a = t * go.speed + go.offset;
          go.group.position.set(
            Math.cos(a) * go.orbitRadius,
            0,
            Math.sin(a) * go.orbitRadius
          );
        });
        galaxyGroupsRef.current.forEach((galGroup) => {
          galGroup.children.forEach((child) => {
            if (child.userData.isGasCloud) child.rotation.y += 0.0005;
          });
        });
        // Slowly rotate nebula layers at different speeds for depth parallax
        orbitingBodiesRef.current.forEach((b) => {
          if (b.mesh) {
            b.mesh.children.forEach((child) => {
              if (child.userData.isNebulaLayer) {
                child.rotation.y += 0.0003;
              }
            });
          }
        });
        systemOrbitsRef.current.forEach((so) => {
          const a = t * so.speed + so.offset;
          if (so.parentBody) {
            const parentWorld = new THREE.Vector3();
            so.parentBody.getWorldPosition(parentWorld);
            const localPos = so.systemGroup.parent.worldToLocal(parentWorld.clone());
            so.systemGroup.position.set(
              localPos.x + Math.cos(a) * so.orbitRadius,
              localPos.y,
              localPos.z + Math.sin(a) * so.orbitRadius
            );
          } else {
            so.systemGroup.position.set(
              Math.cos(a) * so.orbitRadius,
              0,
              Math.sin(a) * so.orbitRadius
            );
          }
        });
        orbitingBodiesRef.current.forEach((b) => {
          const a = t * b.speed + b.offset;
          if (b.parentId && bodyByIdRef.current.has(b.parentId)) {
            const parent = bodyByIdRef.current.get(b.parentId);
            const px = parent.mesh.position.x;
            const pz = parent.mesh.position.z;
            b.mesh.position.set(px + Math.cos(a) * b.orbitRadius, 0, pz + Math.sin(a) * b.orbitRadius);
          } else {
            b.mesh.position.set(Math.cos(a) * b.orbitRadius, 0, Math.sin(a) * b.orbitRadius);
          }
          if (b.halo) b.halo.position.copy(b.mesh.position);
          b.mesh.rotation.y += 0.005;
          if (b.tail) {
            const sysCenter = new THREE.Vector3();
            b.systemGroup.getWorldPosition(sysCenter);
            const cometWorld = new THREE.Vector3();
            b.mesh.getWorldPosition(cometWorld);
            const dir = cometWorld.clone().sub(sysCenter);
            if (dir.lengthSq() > 0.001) {
              b.tail.lookAt(dir.normalize().multiplyScalar(10).add(cometWorld));
            }
          }
        });
        sunMeshesRef.current.forEach((sun) => { sun.rotation.y += 0.002; });

        // Animate trade route vehicles — update positions along curves
        const trGroup = tradeRouteGroupRef.current;
        if (trGroup && trGroup.children.length > 0) {
          trGroup.children.forEach((child) => {
            if (child.userData && child.userData.curve) {
              // Update endpoints from live mesh positions (planets move in orbit)
              const fromPos = new THREE.Vector3();
              const toPos = new THREE.Vector3();
              child.userData.fromMesh.getWorldPosition(fromPos);
              child.userData.toMesh.getWorldPosition(toPos);
              // Rebuild the avoidance curve so routes detour around moving bodies
              const curve = buildTradeCurve(fromPos, toPos, child.userData.fromMesh, child.userData.toMesh);
              child.userData.curve = curve;
              // Refresh the visible path line to match
              if (child.userData.line) {
                child.userData.line.geometry.setFromPoints(curve.getPoints(40));
              }

              child.userData.t += 0.003 * (child.userData.speed || 0.3);
              if (child.userData.t > 1) child.userData.t = 0;
              const pos = curve.getPoint(child.userData.t);
              child.position.copy(pos);
            }
          });
        }

        if (focusTargetRef.current && flight.active()) flight.end(); // off to a chosen place: circle it again
        if (facing && frameCount > 0) { facing = false; faceSystem(); } // once everything is in its place
        flight.update();
        if (focusTargetRef.current === '__ALL__') {
          const desired = new THREE.Vector3(0, 30, 80);
          if (camera.position.distanceTo(desired) > 1) {
            camera.position.lerp(desired, 0.04);
            controls.target.lerp(new THREE.Vector3(0, 0, 0), 0.04);
          } else {
            focusTargetRef.current = null;
          }
        } else if (focusTargetRef.current) {
          const target = focusTargetRef.current;
          const desired = new THREE.Vector3(target.x + 8, target.y + 6, target.z + 16);
          if (camera.position.distanceTo(desired) > 0.5) {
            camera.position.lerp(desired, 0.04);
            controls.target.lerp(target, 0.04);
          } else {
            focusTargetRef.current = null;
          }
        }

        // Keep background stars at the edge of the universe as it expands
        if (frameCount % 30 === 0) {
          const cg = celestialGroupRef.current;
          let targetRadius = 450;
          if (cg && cg.children.length > 0) {
            _box.makeEmpty();
            _box.setFromObject(cg);
            if (!_box.isEmpty()) {
              const ext = Math.max(
                Math.abs(_box.min.x), Math.abs(_box.max.x),
                Math.abs(_box.min.y), Math.abs(_box.max.y),
                Math.abs(_box.min.z), Math.abs(_box.max.z)
              );
              targetRadius = ext * 1.3 + 100;
            }
          }
          lastStarScale += (targetRadius - lastStarScale) * 0.1;
          stars.scale.setScalar(lastStarScale);
        }
        frameCount++;
        stars.rotation.y += 0.00008;
        controls.update();
        renderer.render(scene, camera);
      };
      // Expose a snapshot function so external code can capture the live
      // celestial state (all body positions/rotations) at the current Stardate.
      if (snapshotPropRef.current) {
        snapshotPropRef.current.current = () => {
          const result = { bodies: {}, systems: {}, galaxies: {} };
          bodyByIdRef.current.forEach((entry, id) => {
            const pos = new THREE.Vector3();
            entry.mesh.getWorldPosition(pos);
            result.bodies[id] = {
              name: entry.world?.name,
              type: entry.world?.planet_type,
              position: [pos.x, pos.y, pos.z],
              rotation: entry.mesh.rotation.y,
              parentId: entry.parentId,
              orbitRadius: entry.orbitRadius,
              orbitSpeed: entry.speed,
              orbitOffset: entry.offset,
            };
          });
          systemGroupsRef.current.forEach((group, sid) => {
            const pos = new THREE.Vector3();
            group.getWorldPosition(pos);
            result.systems[sid] = { position: [pos.x, pos.y, pos.z] };
          });
          galaxyGroupsRef.current.forEach((group, gid) => {
            if (gid === '__no_galaxy__') return;
            const pos = new THREE.Vector3();
            group.getWorldPosition(pos);
            result.galaxies[gid] = { position: [pos.x, pos.y, pos.z] };
          });
          return result;
        };
      }

      animate();

      const onResize = () => {
        const nw = mount.clientWidth, nh = mount.clientHeight;
        if (nw === 0 || nh === 0) return;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };
      const ro = new ResizeObserver(onResize);
      ro.observe(mount);

      return () => {
        cancelAnimationFrame(raf);
        flight.stop(); flightRef.current = null; controls.dispose();
        ro.disconnect();
        renderer.domElement.removeEventListener('click', onClick);
        renderer.domElement.removeEventListener('dblclick', onDblClick);
        renderer.domElement.removeEventListener('mousemove', onMove);
        renderer.domElement.removeEventListener('pointerdown', onDown);
        renderer.domElement.removeEventListener('pointerup', onUp);
        renderer.domElement.removeEventListener('pointermove', onMove);
        renderer.domElement.removeEventListener('wheel', onWheel);
        if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
        renderer.dispose(); renderer.forceContextLoss(); // (browsers only allow a few at once)
        celestialGroupRef.current = null;
      };
    };

    let cleanup;
    let started = false;
    const tryStart = () => {
      if (started) return;
      const nw = mount.clientWidth, nh = mount.clientHeight;
      if (nw > 0 && nh > 0) {
        started = true;
        cleanup = start(nw, nh);
        return true;
      }
      return false;
    };

    if (!tryStart()) {
      const ro = new ResizeObserver(() => { tryStart(); });
      ro.observe(mount);
      const timeoutId = setTimeout(() => { tryStart(); }, 200);
      cleanup = () => { ro.disconnect(); clearTimeout(timeoutId); };
    }

    return () => cleanup?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    rebuildBodies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worlds, worldMaps, solarSystems, galaxies]);

  useEffect(() => {
    computeFocusTarget();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSystemId]);

  useEffect(() => {
    rebuildTradeRoutes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tradeRoutes]);

  useEffect(() => {
    showOrbitsRef.current = showOrbits;
    orbitRingsRef.current.forEach((r) => { r.visible = showOrbits; });
  }, [showOrbits]);

  useEffect(() => {
    speedMultiplierRef.current = speedMultiplier;
  }, [speedMultiplier]);

  const systemCount = solarSystems.length || new Set(worlds.map((w) => w.system_id || '__unassigned__')).size;

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />

      {sceneStatus === 'init' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-sm opacity-50" style={{ color: 'hsl(var(--foreground))' }}>Initializing 3D scene...</div>
        </div>
      )}
      {sceneStatus === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="rounded-lg p-4 text-sm" style={{ background: 'hsl(var(--destructive))', color: 'hsl(var(--destructive-foreground))' }}>WebGL is not available in this browser.</div>
        </div>
      )}
      {sceneStatus === 'ready' && worlds.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="text-sm opacity-40" style={{ color: 'hsl(var(--foreground))' }}>No celestial bodies in this universe yet.</div>
        </div>
      )}

      {/* scroll zoom strength */}
      {!preview && <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full px-3 py-1.5 text-xs backdrop-blur-md"
        title="How fast scrolling zooms in and out"
        style={{ background: 'hsl(var(--popover) / 0.85)', color: 'hsl(var(--muted-foreground))', border: '1px solid hsl(var(--border))' }}>
        <span>Zoom speed</span>
        <input type="range" min={0} max={ZOOM_STEPS.length - 1} step={1} aria-label="Zoom speed"
          value={Math.max(0, ZOOM_STEPS.indexOf(zoomSpeed))}
          onChange={(e) => changeZoomSpeed(ZOOM_STEPS[Number(e.target.value)])}
          className="w-24 cursor-pointer accent-[hsl(var(--primary))]" />
        <button onClick={() => changeZoomSpeed(1)} title="Back to normal" className="w-9 text-left tabular-nums" style={{ color: 'hsl(var(--popover-foreground))' }}>
          {zoomSpeed === 0.25 ? '¼' : zoomSpeed === 0.5 ? '½' : zoomSpeed === 0.75 ? '¾' : zoomSpeed}×
        </button>
      </div>}

      {!preview && <div className="pointer-events-none absolute bottom-2 right-2 rounded px-2 py-1 text-xs opacity-30" style={{ color: 'hsl(var(--foreground))' }}>
        {sceneStatus} · {worlds.length} bodies · {systemCount} systems · {galaxies.length} galaxies
      </div>}

      {hovered && (
        <div className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2 rounded-lg px-4 py-2 text-sm font-medium backdrop-blur-md"
          style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))' }}>
          {hovered.name}
          {hovered.description && <span className="ml-2 text-xs opacity-60">— {hovered.description.slice(0, 40)}</span>}
        </div>
      )}

      {draggedWorld && (
        <div className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs backdrop-blur-md"
          style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--muted-foreground))', border: '1px solid hsl(var(--border))' }}>
          Repositioning <strong style={{ color: 'hsl(var(--popover-foreground))' }}>{draggedWorld.name}</strong>
        </div>
      )}

      {arrangeMode && !draggedWorld && (
        <div className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs backdrop-blur-md"
          style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--muted-foreground))', border: '1px solid hsl(var(--border))' }}>
          Drag any celestial body to reposition its orbit
        </div>
      )}

      {!preview && <div className={`pointer-events-none absolute left-1/2 w-max max-w-[60%] ${COARSE ? 'max-sm:hidden' : ''} -translate-x-1/2 rounded-full px-3 py-1 text-center text-xs backdrop-blur-md ${fly && !hasFlown ? 'bottom-14 opacity-95' : 'bottom-2 opacity-40'}`}
        style={{ background: 'hsl(var(--popover))', color: fly && !hasFlown ? 'hsl(var(--popover-foreground))' : 'hsl(var(--muted-foreground))', border: '1px solid hsl(var(--border))' }}>
        {COARSE ? 'Hold the arrows to fly · drag to look · tap a planet'
          : fly || hasFlown ? 'W A S D to fly · E and Q for up and down · Shift for speed · drag to look · scroll to zoom'
          : 'W A S D to fly · right-click + drag to pan · scroll to zoom · left-click + drag to orbit'}
      </div>}

      {/* flying on a phone or tablet: hold to move */}
      {!preview && COARSE && <div className="absolute bottom-24 right-4 flex flex-col gap-2">
        {[['w', 'Fly forwards', '▲'], ['s', 'Fly backwards', '▼']].map(([k, label, sign]) => (
          <button key={k} aria-label={label} onPointerDown={() => flightRef.current?.press(k, true)} onPointerUp={() => flightRef.current?.press(k, false)} onPointerLeave={() => flightRef.current?.press(k, false)} onPointerCancel={() => flightRef.current?.press(k, false)} onContextMenu={(e) => e.preventDefault()}
            className="h-12 w-12 touch-none select-none rounded-full text-lg backdrop-blur-md" style={{ background: 'hsl(var(--popover) / 0.85)', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))' }}>{sign}</button>
        ))}
      </div>}
    </div>
  );
}