import { byDetail } from '@/lib/detailSetting';
import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { OrbitControls } from '@/lib/orbitControls';
import { getBiome, bilinearSample } from '@/lib/noise';
import { buildRibbonGeometry } from '@/lib/rivers';

const WORLD_W = 2048;
const WORLD_H = 1024;
const S = 0.02;        // world units → scene units
const ELEV = 2.4;      // vertical exaggeration
const MAX_SEG = 110;

function disposeObj(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
      else o.material.dispose();
    }
  });
}

// Heightmap grid → displaced mesh geometry with biome vertex colors.
function buildTerrainGeom(terrain, c, w, d, sl) {
  const cols = c.cols, rows = c.rows;
  const stepX = Math.max(1, Math.floor((cols - 1) / MAX_SEG));
  const stepY = Math.max(1, Math.floor((rows - 1) / MAX_SEG));
  const NX = Math.floor((cols - 1) / stepX) + 1;
  const NY = Math.floor((rows - 1) / stepY) + 1;
  const positions = new Float32Array(NX * NY * 3);
  const colors = new Float32Array(NX * NY * 3);
  const indices = [];
  for (let iy = 0; iy < NY; iy++) {
    const gy = iy * stepY;
    for (let ix = 0; ix < NX; ix++) {
      const gx = ix * stepX;
      const h = terrain?.heightmap?.[gy]?.[gx] ?? 0;
      const m = terrain?.moisture?.[gy]?.[gx] ?? 0.5;
      const tp = terrain?.temperature?.[gy]?.[gx] ?? 0.5;
      const k = (iy * NX + ix) * 3;
      positions[k] = (gx / (cols - 1) - 0.5) * w;
      positions[k + 1] = (h - sl) * ELEV;
      positions[k + 2] = (gy / (rows - 1) - 0.5) * d;
      const col = h < sl ? [20, 50, 82] : getBiome(h, m, tp, sl).color;
      colors[k] = col[0] / 255;
      colors[k + 1] = col[1] / 255;
      colors[k + 2] = col[2] / 255;
    }
  }
  for (let iy = 0; iy < NY - 1; iy++) {
    for (let ix = 0; ix < NX - 1; ix++) {
      const a = iy * NX + ix;
      const b = a + 1;
      const cc = a + NX;
      const dd = cc + 1;
      indices.push(a, cc, b, b, cc, dd);
    }
  }
  return { positions, colors, indices };
}

export default function Map3DView({ continents = [], getTerrain, riversByContinent = {}, selectedId, onSelect, version = 0 }) {
  const mountRef = useRef(null);
  const coreRef = useRef(null);
  const propsRef = useRef({});
  propsRef.current = { continents, getTerrain, riversByContinent, selectedId, onSelect, version };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const start = (w, h) => {
      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x050810, 30, 130);
      const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
      camera.position.set(0, 32, 46);

      const renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, byDetail(1.25, 2, 3)));
      renderer.setClearColor(0x050810, 1);
      mount.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.09;
      controls.minDistance = 8;
      controls.maxDistance = 130;
      controls.maxPolarAngle = Math.PI * 0.495;

      const ocean = new THREE.Mesh(
        new THREE.PlaneGeometry(WORLD_W * S * 1.3, WORLD_H * S * 2.0),
        new THREE.MeshBasicMaterial({ color: 0x0e2942 })
      );
      ocean.rotation.x = -Math.PI / 2;
      scene.add(ocean);

      const group = new THREE.Group();
      scene.add(group);

      const raycaster = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      const el = renderer.domElement;

      const onPointerUp = (e) => {
        const rect = el.getBoundingClientRect();
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(group.children, true);
        let id = null;
        if (hits.length) {
          let o = hits[0].object;
          while (o && !o.userData.continentId) o = o.parent;
          id = o?.userData?.continentId ?? null;
        }
        propsRef.current.onSelect?.(id);
      };
      el.addEventListener('pointerup', onPointerUp);

      const onResize = () => {
        const nw = mount.clientWidth, nh = mount.clientHeight;
        if (!nw || !nh) return;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', onResize);

      let raf;
      const animate = () => {
        raf = requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
      };
      animate();

      coreRef.current = { scene, camera, renderer, group };

      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', onResize);
        el.removeEventListener('pointerup', onPointerUp);
        controls.dispose(); disposeObj(group);
        ocean.geometry.dispose();
        ocean.material.dispose();
        if (mount.contains(el)) mount.removeChild(el);
        renderer.dispose(); renderer.forceContextLoss(); // (browsers only allow a few at once)
        coreRef.current = null;
      };
    };

    let cleanup;
    const w = mount.clientWidth, h = mount.clientHeight;
    if (w > 0 && h > 0) cleanup = start(w, h);
    else {
      const ro = new ResizeObserver(() => {
        const nw = mount.clientWidth, nh = mount.clientHeight;
        if (nw > 0 && nh > 0) { ro.disconnect(); cleanup = start(nw, nh); }
      });
      ro.observe(mount);
      cleanup = () => ro.disconnect();
    }
    return () => { cleanup?.(); };
  }, []);

  // Rebuild world contents
  useEffect(() => {
    const core = coreRef.current;
    if (!core) return;
    const { continents: list, getTerrain: gt, riversByContinent: rbc, selectedId: selId } = propsRef.current;
    const group = core.group;
    while (group.children.length) {
      const ch = group.children[0];
      group.remove(ch);
      disposeObj(ch);
    }

    for (const c of list) {
      if (c.hidden) continue;
      const terrain = gt ? gt(c.id) : null;
      const sl = c.sea_level ?? 0.4;
      const w = c.cols * c.scale * S;
      const d = c.rows * c.scale * S;

      const g = new THREE.Group();
      g.position.set((c.pos_x - WORLD_W / 2) * S, 0, (c.pos_y - WORLD_H / 2) * S);
      g.rotation.y = -((c.rotation || 0) * Math.PI) / 180;
      g.userData.continentId = c.id;

      const { positions, colors, indices } = buildTerrainGeom(terrain, c, w, d, sl);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })));

      if (c.id === selId) {
        const yT = 0.06;
        const corners = [
          new THREE.Vector3(-w / 2, yT, -d / 2),
          new THREE.Vector3(w / 2, yT, -d / 2),
          new THREE.Vector3(w / 2, yT, d / 2),
          new THREE.Vector3(-w / 2, yT, d / 2),
        ];
        const lg = new THREE.BufferGeometry().setFromPoints([...corners, corners[0]]);
        g.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x7cc4ff })));
      }

      const rivers = rbc[c.id] || [];
      if (terrain && rivers.length) {
        const cellArc = c.scale * S;
        for (const r of rivers) {
          if (r.hidden || !r.points || r.points.length < 2) continue;
          const pts = [], normals = [], halves = [];
          for (const p of r.points) {
            const hh = bilinearSample(terrain.heightmap, terrain.cols, terrain.rows, p.x, p.y);
            pts.push(new THREE.Vector3(
              (p.x / (c.cols - 1) - 0.5) * w,
              (hh - sl) * ELEV + 0.03,
              (p.y / (c.rows - 1) - 0.5) * d
            ));
            normals.push(new THREE.Vector3(0, 1, 0));
            halves.push(Math.max(0.01, (p.w ?? 0.5) * 1.2 * cellArc));
          }
          const rg = buildRibbonGeometry(pts, normals, halves, 0.012);
          if (rg) g.add(new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: new THREE.Color(r.color || '#8fe0ff') })));
        }
      }

      group.add(g);
    }
  }, [continents, selectedId, riversByContinent, version]);

  return (
    <div ref={mountRef} className="absolute inset-0" style={{ background: '#050810' }}>
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs backdrop-blur-md"
        style={{ background: 'rgba(10,14,24,0.75)', color: 'rgba(210,225,245,0.85)' }}>
        Drag to orbit · scroll to zoom · click a landmass to select
      </div>
    </div>
  );
}