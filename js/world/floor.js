// A whole storey cut open: every flat or office with its furniture, set into the footprint of the tower.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { apartment, shaftPolygons, sides } from '../data/project.js?v=a3d909a916';
import { WALL } from '../model/layout.js?v=a3d909a916';
import { part } from './carpentry.js?v=a3d909a916';
import { CUT, createInterior } from './interior.js?v=a3d909a916';
import { lamplit } from './lamps.js?v=a3d909a916';

// Maps plan coordinates of a building onto its tower: child of the building frame.
export function planFrame(b, elevation) {
  const frame = new THREE.Group();
  const [w, d] = b.span;
  frame.position.set(-d / 2, elevation, w / 2);
  frame.rotation.y = Math.PI / 2;
  return frame;
}

// The whole storey is drawn from far fewer objects than the separate flats: walls and boxes of
// all flats are fused per material, and repeated furniture models are instanced.
function combine(models) {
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
    const instanced = new THREE.InstancedMesh(meshes[0].geometry, meshes[0].material, meshes.length);
    meshes.forEach((mesh, i) => instanced.setMatrixAt(i, mesh.matrixWorld));
    instanced.castShadow = instanced.receiveShadow = true;
    instanced.userData.shared = true;
    instanced.computeBoundingSphere();
    group.add(instanced);
  }
  return group;
}

// A thin base that follows the outline of a flat: its rooms and the thickness of its walls.
function baseOf(layout, material) {
  const group = new THREE.Group();
  for (const room of layout.rooms) {
    const shape = new THREE.Shape();
    for (let i = 0; i < room.poly.length; i += 2) {
      if (i) shape.lineTo(room.poly[i], -room.poly[i + 1]);
      else shape.moveTo(room.poly[i], -room.poly[i + 1]);
    }
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }).rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = -0.31;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  for (const s of layout.segments) {
    const t = (s.shared ? WALL.inner : WALL.outer) + 0.3, length = s.to - s.from + t, mid = (s.from + s.to) / 2;
    if (s.axis === 'x') part(group, material, length, 0.3, t, mid, -0.31, s.at);
    else part(group, material, t, 0.3, length, s.at, -0.31, mid);
  }
  return group;
}

// A generator, see steps.js: a storey takes about half a second to make.
export function* createFloor(b, kit) {
  const group = planFrame(b, 0);
  const [w, d] = b.span;
  const margin = (b.size[0] - w) / 2;
  const plate = new THREE.MeshStandardMaterial({ color: 0xb8b1a5, roughness: 0.95 });
  // A selected flat stands on a small base of its own, like a piece of a scale model.
  const base = new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.9 });
  const roof = new THREE.MeshStandardMaterial({ color: 0xc9c4ba, roughness: 0.95 });
  const core = new THREE.MeshStandardMaterial({ color: 0xdedad1, roughness: 0.8 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xbfe4ff, toneMapped: false });
  const storeyPlate = part(group, plate, w + margin * 2, 0.35, d + margin * 2, w / 2, -0.36, d / 2);
  // The rest of the storey is closed by a plain slab, a little below the base of the selected flat.
  const cap = part(group, roof, w + margin * 2, 0.3, d + margin * 2, w / 2, -0.78, d / 2);
  cap.visible = false;

  const height = b.typical - 0.3;
  const units = [];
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
      units.push({ id, mirrored, apartment: flat, layout, model, outline, slab: baseOf(layout, base) });
      yield;
    }
  }

  const common = b.layout.common ? [createInterior(apartment(b.id, 'common'), kit, { walk: false, height }).group] : [];
  const overview = combine([...units.map((u) => u.model), ...common]);
  group.add(overview);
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

  for (const unit of units) {
    unit.model.visible = unit.outline.visible = unit.slab.visible = false;
    group.add(unit.model, unit.outline, unit.slab);
  }

  // Shows one flat on its own plate, or the whole storey.
  function select(unit) {
    overview.visible = shafts.visible = storeyPlate.visible = !unit;
    cap.visible = Boolean(unit);
    for (const other of units) other.model.visible = other.outline.visible = other.slab.visible = other === unit;
  }

  lamplit(group);
  return { group, units, select };
}
