// A whole storey cut open: every flat or office with its furniture, set into the footprint of the tower.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { apartment, shaftPolygons, sides } from '../data/project.js?v=d78660e356';
import { WALL } from '../model/layout.js?v=d78660e356';
import { part } from './carpentry.js?v=d78660e356';
import { coarser } from './coarse.js?v=d78660e356';
import { CUT, createInterior } from './interior.js?v=d78660e356';
import { lamplit } from './lamps.js?v=d78660e356';

// Maps plan coordinates of a building onto its tower: child of the building frame.
export function planFrame(b, elevation) {
  const frame = new THREE.Group();
  const [w, d] = b.span;
  frame.position.set(-d / 2, elevation, w / 2);
  frame.rotation.y = Math.PI / 2;
  return frame;
}

// A model of more triangles than FINE is drawn simpler from above: nothing finer than GRAIN metres can be made out there.
const FINE = 20000, GRAIN = 0.02;
const simple = new Map();

// The whole storey is drawn from far fewer objects than the separate flats: walls and boxes of
// all flats are fused per material, and repeated furniture models are instanced, the finest ones in a simpler shape.
function* combine(models) {
  const group = new THREE.Group();
  const fused = new Map(), repeated = new Map();
  const file = (map, key, item) => (map.get(key) ?? map.set(key, []).get(key)).push(item);
  for (const model of models) {
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.shared) file(repeated, `${o.geometry.uuid}:${o.material.uuid}`, o);
      else file(fused, `${o.material.uuid}:${o.castShadow}`, o);
    });
  }
  for (const meshes of fused.values()) {
    const merged = new THREE.Mesh(mergeGeometries(meshes.map((m) => m.geometry)), meshes[0].material);
    merged.castShadow = meshes[0].castShadow;
    merged.receiveShadow = true;
    group.add(merged);
  }
  for (const meshes of repeated.values()) {
    const [{ geometry, material, matrixWorld }] = meshes, fine = geometry.index.count / 3 > FINE;
    if (fine && !simple.has(geometry)) {
      const { normal } = geometry.attributes;
      // The two sides of a leaf stay apart.
      simple.set(geometry, coarser(geometry, GRAIN / matrixWorld.getMaxScaleOnAxis(), (i) => (normal.getY(i) > 0 ? 1 : 0)));
      yield;
    }
    const instanced = new THREE.InstancedMesh(simple.get(geometry) ?? geometry, material, meshes.length);
    meshes.forEach((mesh, i) => instanced.setMatrixAt(i, mesh.matrixWorld));
    instanced.castShadow = instanced.receiveShadow = true;
    instanced.userData.shared = true;
    instanced.computeBoundingSphere();
    group.add(instanced);
  }
  return group;
}

// The room taken up by a flat with its walls, flat on top: it is not seen itself but keeps the veil off the flat.
function maskOf(layout, material) {
  const group = new THREE.Group();
  for (const room of layout.rooms) {
    const shape = new THREE.Shape();
    for (let i = 0; i < room.poly.length; i += 2) {
      if (i) shape.lineTo(room.poly[i], -room.poly[i + 1]);
      else shape.moveTo(room.poly[i], -room.poly[i + 1]);
    }
    group.add(new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), material));
  }
  for (const s of layout.segments) {
    const t = s.shared ? WALL.inner : WALL.outer, length = s.to - s.from + t, mid = (s.from + s.to) / 2;
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(...(s.axis === 'x' ? [length, t] : [t, length])).rotateX(-Math.PI / 2), material);
    strip.position.set(s.axis === 'x' ? mid : s.at, 0, s.axis === 'x' ? s.at : mid);
    group.add(strip);
  }
  group.position.y = CUT + 0.01;
  // After everything that shows, before the veil.
  for (const mesh of group.children) mesh.renderOrder = 1;
  return group;
}

// A generator, see steps.js: a storey takes about half a second to make.
export function* createFloor(b, kit) {
  const group = planFrame(b, 0);
  const [w, d] = b.span;
  const margin = (b.size[0] - w) / 2;
  const plate = new THREE.MeshStandardMaterial({ color: 0xb8b1a5, roughness: 0.95 });
  const core = new THREE.MeshStandardMaterial({ color: 0xdedad1, roughness: 0.8 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xbfe4ff, toneMapped: false });
  part(group, plate, w + margin * 2, 0.35, d + margin * 2, w / 2, -0.36, d / 2);
  // The rest of the storey lies in the dark when a flat is chosen.
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(w + WALL.outer, d + WALL.outer).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x16283c, transparent: true, opacity: 0.62, toneMapped: false, depthWrite: false }),
  );
  veil.position.set(w / 2, CUT + 0.004, d / 2);
  veil.renderOrder = 2;
  veil.visible = false;
  group.add(veil);
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });

  const height = b.typical - 0.3;
  const units = [], models = [];
  for (const { id } of b.layout.types) {
    for (const mirrored of sides(b)) {
      const flat = apartment(b.id, id, mirrored);
      const { group: model, layout } = createInterior(flat, kit, { walk: false, height });
      const outline = new THREE.Group();
      for (const s of layout.segments.filter((x) => !x.shared)) {
        const length = s.to - s.from + WALL.outer, mid = (s.from + s.to) / 2;
        if (s.axis === 'x') part(outline, glow, length, 0.04, 0.09, mid, CUT + 0.02, s.at);
        else part(outline, glow, 0.09, 0.04, length, s.at, CUT + 0.02, mid);
      }
      models.push(model);
      units.push({ id, mirrored, apartment: flat, layout, outline, mask: maskOf(layout, unseen) });
      yield;
    }
  }

  const common = b.layout.common ? [createInterior(apartment(b.id, 'common'), kit, { walk: false, height }).group] : [];
  group.add(yield* combine([...models, ...common]));
  yield;

  // Lift shafts and stairs of the residential cores are simplified to plain blocks.
  const shafts = new THREE.Group();
  const blocks = b.layout.shafts
    ? shaftPolygons(b).map((p) => [(p[0] + p[2]) / 2, (p[1] + p[5]) / 2, p[2] - p[0], p[5] - p[1]])
    : w > d
      ? [[w / 2 - 3.6, d * 0.5, 2.4, 2.4], [w / 2 + 3.6, d * 0.5, 2.4, 2.4], [w / 2, d * 0.78, 5.6, 3.4]]
      : [[w / 2 - 2, d * 0.38, 2.3, 2.5], [w / 2 + 2, d * 0.38, 2.3, 2.5], [w / 2 - 2, d * 0.49, 2.3, 2.5], [w / 2 + 2, d * 0.49, 2.3, 2.5], [w / 2, d * 0.12, 5, 5.6]];
  for (const [x, z, sx, sz] of blocks) part(shafts, core, sx, CUT * 0.8, sz, x, 0, z);
  group.add(shafts);

  for (const { outline, mask } of units) {
    outline.visible = mask.visible = false;
    group.add(outline, mask);
  }

  // Leaves only one flat in the light, or the whole storey.
  function select(unit) {
    veil.visible = Boolean(unit);
    for (const other of units) other.outline.visible = other.mask.visible = other === unit;
  }

  lamplit(group);
  return { group, units, select };
}
