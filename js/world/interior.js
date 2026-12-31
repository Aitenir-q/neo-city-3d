// One apartment in plan coordinates (x = across the plan, z = down the plan, y = up).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isOffice } from '../data/project.js?v=f8f2170ace';
import { WALL, buildLayout, pointInPolygon } from '../model/layout.js?v=f8f2170ace';
import { surface } from './assets.js?v=f8f2170ace';
import { part } from './carpentry.js?v=f8f2170ace';
import { BARE_WALL, FINISH } from './collections.js?v=f8f2170ace';
import { furnish, greenery } from './furniture.js?v=f8f2170ace';
import { carpetSquares, wallTiles } from './textures.js?v=f8f2170ace';

export const CUT = 1.35;
const DOOR = 2.3;
const SILL = 0.12;
// From where to where the panes of a window reach.
export const paneSpan = (height) => [SILL, height - 0.18];

const cache = new WeakMap();

export function shell(kit) {
  if (!cache.has(kit)) {
    const { assets, indoors } = kit;
    const tone = (paint) => (Array.isArray(paint) ? new THREE.Color(...paint) : paint);
    const finish = (name, size, options) => surface(assets, name, size, { ...indoors, ...options });
    cache.set(kit, {
      plaster: finish('white_plaster_02', 2.4, { relief: true, color: kit.style.wall, normalScale: new THREE.Vector2(0.18, 0.18) }),
      ceiling: new THREE.MeshStandardMaterial({ ...indoors, color: kit.style.ceiling, roughness: 1, emissive: 0x4a443a }),
      // With worked-out light it need not glow by itself.
      bakedCeiling: new THREE.MeshStandardMaterial({ ...indoors, color: kit.style.ceiling, roughness: 1 }),
      cap: new THREE.MeshStandardMaterial({ ...indoors, color: 0x2a2e33, roughness: 0.6 }),
      // The walls of bathrooms.
      tiles: new THREE.MeshStandardMaterial({ ...indoors, map: wallTiles(kit.style.tiles), roughness: 0.3 }),
      floors: {
        wood: finish('wood_floor', 2.6, {}),
        stone: finish('large_floor_tiles_02', 2.4, { color: tone(kit.style.floor.stone) }),
        bath: finish('large_floor_tiles_02', 1.5, { color: tone(kit.style.floor.bath) }),
        carpet: new THREE.MeshStandardMaterial({ ...indoors, map: carpetSquares(kit.style.floor.carpet), roughness: 1 }),
        // The corridors that everyone shares keep out of the way of the flats.
        common: finish('large_floor_tiles_02', 2.4, { color: tone([0.95, 0.92, 0.87]) }),
      },
    });
  }
  const found = cache.get(kit);
  found.floors.wood.color.setRGB(...kit.style.floor.wood);
  return found;
}

const FLOOR_OF = {
  living: 'wood', bedroom: 'wood', wardrobe: 'wood', hall: 'stone', kitchen: 'stone', storage: 'stone', balcony: 'stone', bath: 'bath',
  office: 'carpet',
};

// A horizontal polygon facing up, or down for ceilings.
export function polygonMesh(poly, material, y = 0, down = false) {
  const side = down ? 1 : -1;
  const shape = new THREE.Shape();
  for (let i = 0; i < poly.length; i += 2) {
    if (i) shape.lineTo(poly[i], side * poly[i + 1]);
    else shape.moveTo(poly[i], side * poly[i + 1]);
  }
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX((side * Math.PI) / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

// A gathered curtain: a sheet hanging in waves, seen from the front.
const CURTAIN = 0.46;
function drape(width, height, waves = 6, steps = 14) {
  const position = [], normal = [], uv = [], index = [], count = waves * steps;
  const depth = (t) => Math.sin(t * waves * Math.PI * 2) * 0.034 + Math.sin(t * 9.1 + 1) * 0.012;
  let along = 0;
  const lengths = Array.from({ length: count + 1 }, (_, i) => (along += i ? Math.hypot(width / count, depth(i / count) - depth((i - 1) / count)) : 0));
  for (let i = 0; i <= count; i++) {
    const t = i / count, slope = (depth(t + 0.001) - depth(t - 0.001)) / (0.002 * width), length = Math.hypot(1, slope);
    for (const y of [0, height]) {
      position.push((t - 0.5) * width, y, depth(t));
      normal.push(-slope / length, 0, 1 / length);
      uv.push(lengths[i] / along, y / height);
    }
    if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

// Furniture and walls are made of hundreds of small boxes; drawing them one by one is too slow.
// Meshes that share a material are fused, except the catalogue models, which already share geometry.
export function fuse(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const batches = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.userData.shared || Array.isArray(o.material)) return;
    const key = `${o.material.uuid}:${o.castShadow}`;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(o);
  });
  for (const meshes of batches.values()) {
    const { material, castShadow } = meshes[0];
    const geometries = meshes.map((mesh) => {
      let geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geometry.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
      // Wall plaster keeps the same grain size whatever the length of the wall.
      if (material.userData.metric) {
        const p = geometry.attributes.position, n = geometry.attributes.normal, uv = geometry.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const side = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
          uv.setXY(i, side ? p.getZ(i) : p.getX(i), p.getY(i));
        }
      }
      for (const name of Object.keys(geometry.attributes)) {
        if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
      }
      geometry.clearGroups();
      return geometry;
    });
    const merged = new THREE.Mesh(mergeGeometries(geometries), material);
    merged.castShadow = castShadow;
    merged.receiveShadow = true;
    for (const mesh of meshes) mesh.removeFromParent();
    root.add(merged);
  }
}

const within = ({ x0, y0, x1, y1 }, x, z) => x > x0 && x < x1 && z > y0 && z < y1;

// With `baked` the surfaces are left apart for baked.js, and without the painted shadows that it makes needless.
export function createInterior(apartment, kit, { walk, height, baked = false }) {
  const layout = buildLayout(apartment);
  const m = kit.materials;
  const s = shell(kit);
  s.plaster.userData.metric = true;
  const group = new THREE.Group();
  const wallH = walk ? height : CUT;

  for (const room of layout.rooms) group.add(polygonMesh(room.poly, s.floors[FLOOR_OF[room.kind]], 0.01));

  // A box standing on a wall line: `from`/`to` run along the wall, y is its base.
  const onWall = (item, material, from, to, y, h, thickness, shift = 0) => {
    const length = to - from, mid = (from + to) / 2;
    return item.axis === 'x'
      ? part(group, material, length, h, thickness, mid, y, item.at + shift)
      : part(group, material, thickness, h, length, item.at + shift, y, mid);
  };
  const thicknessOf = (item) => (item.shared ? WALL.inner : WALL.outer);
  // The room that a wall line has at one side of it, `along` the line.
  const roomBeside = (wall, along, side) => {
    const near = wall.at + side * (thicknessOf(wall) / 2 + 0.1);
    return layout.rooms.find((r) => pointInPolygon(...(wall.axis === 'x' ? [along, near] : [near, along]), r.poly));
  };

  for (const wall of layout.solid) {
    const t = thicknessOf(wall);
    const from = wall.from - (wall.capStart ? t / 2 : 0);
    const to = wall.to + (wall.capEnd ? t / 2 : 0);
    onWall(wall, s.plaster, from, to, 0, wallH, t);
    if (!walk) onWall(wall, s.cap, from, to, wallH, 0.016, t + 0.006);
    else if (wall.to - wall.from > 0.2) {
      // A board at each side, not one through the wall: only the rim of its top would show, and baked.js takes for
      // hidden what lies mostly inside something.
      for (const side of [-1, 1]) {
        if (![0.1, 0.35, 0.65, 0.9].some((k) => roomBeside(wall, wall.from + (wall.to - wall.from) * k, side))) continue;
        onWall(wall, m.front, from - (wall.capStart ? 0.01 : 0), to + (wall.capEnd ? 0.01 : 0), 0, 0.08, 0.01, side * (t / 2 + 0.005));
      }
    }
  }

  for (const column of layout.columns) {
    const { x0, y0, x1, y1 } = column, x = (x0 + x1) / 2, z = (y0 + y1) / 2, w = x1 - x0, d = y1 - y0;
    part(group, s.plaster, w, wallH, d, x, 0, z);
    if (!walk) part(group, s.cap, w + 0.006, 0.016, d + 0.006, x, wallH, z);
    for (const [ax, az] of walk ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : []) {
      const near = [x + ax * (w / 2 + 0.1), z + az * (d / 2 + 0.1)];
      if (!layout.rooms.some((r) => pointInPolygon(...near, r.poly)) || layout.columns.some((c) => within(c, ...near))) continue;
      part(group, m.front, ax ? 0.01 : w + 0.02, 0.08, az ? 0.01 : d + 0.02, x + ax * (w / 2 + 0.005), 0, z + az * (d / 2 + 0.005));
    }
  }

  for (const hole of layout.openings) {
    const t = thicknessOf(hole);
    const { from, to } = hole;
    const length = to - from;
    if (hole.kind === 'windows') {
      const [, head] = paneSpan(height);
      onWall(hole, s.plaster, from, to, 0, SILL, t);
      if (walk) {
        onWall(hole, s.plaster, from, to, head, height - head, t);
        onWall(hole, m.glass, from, to, SILL, head - SILL, 0.016);
        onWall(hole, m.black, from, to, head - 0.04, 0.04, 0.07);
        onWall(hole, m.black, from, to, 1.05, 0.03, 0.05);
      } else {
        onWall(hole, m.glass, from, to, SILL, CUT - SILL, 0.03);
      }
      onWall(hole, m.black, from, to, SILL, 0.035, 0.1);
      const panes = Math.max(1, Math.round(length / 1.25));
      for (let i = 0; i <= panes; i++) {
        const at = from + (length / panes) * i;
        onWall(hole, m.black, at - 0.018, at + 0.018, SILL, (walk ? head : CUT) - SILL, 0.07);
      }
    } else if (hole.kind === 'entry') {
      onWall(hole, m.walnut, from, to, 0, Math.min(DOOR, wallH), 0.09);
      const handle = from + length * 0.82;
      for (const side of [-0.07, 0.07]) onWall(hole, m.brass, handle - 0.09, handle + 0.07, 1.02, 0.025, 0.03, side);
      if (walk) onWall(hole, s.plaster, from, to, DOOR, height - DOOR, t);
    } else if (hole.kind === 'doors') {
      for (const at of [from, to]) onWall(hole, m.walnut, at - 0.035, at + 0.035, 0, Math.min(DOOR, wallH), t + 0.03);
      if (walk) {
        onWall(hole, m.walnut, from, to, DOOR, 0.06, t + 0.03);
        onWall(hole, s.plaster, from, to, DOOR + 0.06, height - DOOR - 0.06, t);
      }
    } else if (hole.kind === 'glass') {
      const top = walk ? 2.5 : CUT;
      // The leaf is drawn slid aside so the balcony stays walkable.
      onWall(hole, m.glass, from, from + length * 0.2, 0, top, 0.03);
      for (const at of [from, from + length * 0.2, to]) onWall(hole, m.black, at - 0.022, at + 0.022, 0, top, 0.07);
      if (walk) {
        onWall(hole, m.black, from, to, top, 0.04, 0.08);
        onWall(hole, s.plaster, from, to, top + 0.04, height - top - 0.04, t);
      }
    }
  }

  // Bathrooms are tiled up to the ceiling, over the skirting. A stretch is [wall or opening, base, height].
  const [, HEAD] = paneSpan(height), OVER = { doors: DOOR + 0.06, windows: HEAD };
  const plastered = [
    ...layout.solid.map((wall) => [wall, 0, wallH]),
    ...layout.openings.filter((o) => o.kind === 'windows').map((o) => [o, 0, SILL]),
    ...layout.openings.filter((o) => walk && OVER[o.kind]).map((o) => [o, OVER[o.kind], height - OVER[o.kind]]),
  ];
  for (const room of layout.rooms.filter((r) => r.kind === 'bath')) {
    const { poly } = room;
    for (let i = 0; i < poly.length; i += 2) {
      const j = (i + 2) % poly.length, axis = Math.abs(poly[i] - poly[j]) < 0.01 ? 'z' : 'x', k = axis === 'x' ? 0 : 1;
      const at = poly[i + 1 - k], low = Math.min(poly[i + k], poly[j + k]), high = Math.max(poly[i + k], poly[j + k]);
      for (const [item, y, h] of plastered) {
        if (item.axis !== axis || Math.abs(item.at - at) > 0.01 || item.to < low + 0.02 || item.from > high - 0.02) continue;
        const half = thicknessOf(item) / 2, side = [-1, 1].find((way) => roomBeside(item, (low + high) / 2, way) === room);
        // Round a corner that juts into the room the tiles go on to its edge.
        const over = (end, way) => (roomBeside(item, end + way * 0.2, side) === room ? way * (half + 0.012) : 0);
        const from = item.from > low + 0.02 ? item.from : low + over(low, -1), to = item.to < high - 0.02 ? item.to : high + over(high, 1);
        onWall(item, s.tiles, from, to, y, h, 0.011, side * (half + 0.0065));
      }
    }
  }

  const middleOf = (o) => (o.axis === 'x' ? [(o.from + o.to) / 2, o.at] : [o.at, (o.from + o.to) / 2]);
  // Which side of a window faces into the flat.
  const inward = (hole) => [-1, 1].find((side) => {
    const [x, z] = middleOf(hole);
    const px = hole.axis === 'x' ? x : x + side * 0.25, pz = hole.axis === 'x' ? z + side * 0.25 : z;
    return layout.rooms.some((r) => r.kind !== 'balcony' && pointInPolygon(px, pz, r.poly));
  });
  if (walk) {
    for (const hole of layout.openings.filter((o) => o.kind === 'windows' && o.to - o.from > 1.1)) {
      const side = inward(hole);
      if (!side) continue;
      for (const end of [hole.from, hole.to]) {
        const curtain = new THREE.Mesh(drape(CURTAIN, height - 0.07), m.curtain);
        const at = end + (end === hole.from ? 1 : -1) * (CURTAIN / 2 + 0.02), out = hole.at + side * 0.24;
        curtain.position.set(hole.axis === 'x' ? at : out, 0.015, hole.axis === 'x' ? out : at);
        // The side that is lit from the room looks into it.
        curtain.rotation.y = hole.axis === 'x' ? (side > 0 ? 0 : Math.PI) : (side * Math.PI) / 2;
        curtain.castShadow = curtain.receiveShadow = curtain.userData.unfolded = true;
        group.add(curtain);
      }
    }
  }

  // How far from the middle of a piece the face of the solid wall right at one side of it stands, null when there is none,
  // and how far that wall goes on at least to both sides.
  const wallAt = (item, side) => {
    const sideways = side === 'e' || side === 'w';
    const edge = { n: item.y0, s: item.y1, w: item.x0, e: item.x1 }[side];
    const centre = sideways ? (item.y0 + item.y1) / 2 : (item.x0 + item.x1) / 2, middle = sideways ? (item.x0 + item.x1) / 2 : (item.y0 + item.y1) / 2;
    const [low, high, near, far] = sideways ? ['y0', 'y1', 'x0', 'x1'] : ['x0', 'x1', 'y0', 'y1'];
    // A piece with its back to a column has the face of that behind it.
    const column = layout.columns.find((c) => c[low] < centre && c[high] > centre && Math.min(Math.abs(c[near] - edge), Math.abs(c[far] - edge)) < 0.1);
    if (column) return [Math.min(Math.abs(column[near] - middle), Math.abs(column[far] - middle)), Math.min(centre - column[low], column[high] - centre)];
    const wall = layout.solid.find((w) => w.axis === (sideways ? 'z' : 'x') && Math.abs(w.at - edge) < 0.3 && w.from < centre && w.to > centre);
    return wall ? [Math.abs(wall.at - middle) - thicknessOf(wall) / 2, Math.min(centre - wall.from, wall.to - centre)] : [null, 0];
  };
  // Back, left and right of a piece by the way it faces.
  const SIDES = { s: 'nwe', n: 'sew', e: 'wsn', w: 'ens' };
  const wallsOf = (item) => {
    if (!item.face) return { back: null, left: null, right: null, reach: 0 };
    const [[back, reach], [left], [right]] = [...SIDES[item.face]].map((side) => wallAt(item, side));
    return { back, left, right, reach };
  };
  for (const item of apartment.furniture) {
    group.add(furnish(item, kit, { walk, walls: wallsOf(item), height, mirrored: apartment.mirrored, set: apartment.set, office: isOffice(apartment.building) }));
  }

  // Stretches of a wall that a room has at one side of it and where no furniture stands.
  const LOW = ['rug', 'table', 'coffee', 'armchair'], REACH = 0.7, STEP = 0.05;
  function bareStretches(wall, side, room) {
    const middle = wall.at + side * (thicknessOf(wall) / 2 + REACH / 2), found = [];
    const beside = [...apartment.furniture.filter((f) => !LOW.includes(f.kind)), ...layout.columns].map((f) => (wall.axis === 'x' ? [f.x0, f.x1, f.y0, f.y1] : [f.y0, f.y1, f.x0, f.x1]))
      .filter(([, , near, far]) => near < middle + REACH / 2 && far > middle - REACH / 2);
    let from = null;
    for (let at = wall.from + 0.12; ; at += STEP) {
      const over = at > wall.to - 0.12, bare = !over && roomBeside(wall, at, side) === room && !beside.some(([a, b]) => at > a - 0.08 && at < b + 0.08);
      if (bare) from ??= at;
      else if (from !== null) {
        found.push({ wall, side, middle: (from + at - STEP) / 2, length: at - STEP - from });
        from = null;
      }
      if (over) return found;
    }
  }

  // One painted wall behind each bed, sofa and desk.
  const painted = new Set();
  apartment.furniture.filter((f) => ['bed', 'sofa', 'desk'].includes(f.kind) && wallsOf(f).back !== null).forEach((item) => {
    const sideways = item.face === 'e' || item.face === 'w';
    const back = { n: item.y1, s: item.y0, e: item.x0, w: item.x1 }[item.face];
    const centre = sideways ? (item.y0 + item.y1) / 2 : (item.x0 + item.x1) / 2;
    const wall = layout.solid.find((w) => w.axis === (sideways ? 'z' : 'x') && Math.abs(w.at - back) < 0.3 && w.from < centre && w.to > centre);
    if (!wall) return;
    const out = Math.sign((sideways ? (item.x0 + item.x1) / 2 : (item.y0 + item.y1) / 2) - wall.at);
    // A wall line can run on past the room; only the stretch inside this room is painted.
    const room = layout.rooms.find((r) => pointInPolygon((item.x0 + item.x1) / 2, (item.y0 + item.y1) / 2, r.poly));
    if (!room) return;
    const along = room.poly.filter((_, i) => i % 2 === (sideways ? 1 : 0) && Math.abs(room.poly[sideways ? i - 1 : i + 1] - wall.at) < 0.3);
    const from = Math.max(wall.from, Math.min(...along)), to = Math.min(wall.to, Math.max(...along));
    const key = `${wall.axis}:${wall.at}:${from}:${out}`;
    if (painted.has(key)) return;
    painted.add(key);
    const accent = kit.accents[Math.abs(Math.round(wall.at * 5 + wall.from * 3)) % kit.accents.length];
    // It covers the whole top of the skirting: a rim of a millimetre would show as a dotted line.
    onWall(wall, accent, from + 0.06, to - 0.06, 0.08, wallH - 0.08, 0.012, out * (thicknessOf(wall) / 2 + 0.005));
  });

  // Soft shading along the foot of every wall, and along its top while indoors.
  for (const wall of baked ? [] : layout.solid) {
    const mid = (wall.from + wall.to) / 2, half = thicknessOf(wall) / 2;
    for (const side of [-1, 1]) {
      const near = wall.at + side * (half + 0.2);
      if (!layout.rooms.some((r) => pointInPolygon(...(wall.axis === 'x' ? [mid, near] : [near, mid]), r.poly))) continue;
      for (const top of walk ? [false, true] : [false]) {
        const geometry = new THREE.PlaneGeometry(wall.to - wall.from, 0.45).rotateX(top ? Math.PI / 2 : -Math.PI / 2).translate(0, 0, 0.225);
        // The dark end of the gradient belongs against the wall.
        if (top) for (let i = 0; i < geometry.attributes.uv.count; i++) geometry.attributes.uv.setY(i, 1 - geometry.attributes.uv.getY(i));
        const strip = new THREE.Mesh(geometry, kit.shade.edge);
        strip.rotation.y = wall.axis === 'x' ? (side > 0 ? 0 : Math.PI) : (side * Math.PI) / 2;
        const face = wall.at + side * (half + 0.012);
        strip.position.set(wall.axis === 'x' ? mid : face, top ? height - 0.004 : 0.013, wall.axis === 'x' ? face : mid);
        group.add(strip);
      }
    }
  }

  if (walk) {
    // A feature of timber or stone behind the television.
    const { material, wide, gap, deep } = FINISH[apartment.set].panels;
    for (const tv of apartment.furniture.filter((f) => f.kind === 'tv')) {
      const sideways = tv.face === 'e' || tv.face === 'w';
      const centre = sideways ? (tv.y0 + tv.y1) / 2 : (tv.x0 + tv.x1) / 2;
      const span = (sideways ? tv.y1 - tv.y0 : tv.x1 - tv.x0) + 0.5;
      const back = { n: tv.y1, s: tv.y0, e: tv.x0, w: tv.x1 }[tv.face];
      const axis = sideways ? 'z' : 'x';
      const wall = layout.solid.find((w) => w.axis === axis && Math.abs(w.at - back) < 0.3 && w.to > centre && w.from < centre);
      if (!wall) continue;
      const out = Math.sign((sideways ? (tv.x0 + tv.x1) / 2 : (tv.y0 + tv.y1) / 2) - wall.at);
      const from = Math.max(wall.from + 0.08, centre - span / 2), to = Math.min(wall.to - 0.08, centre + span / 2);
      const count = Math.max(1, Math.floor((to - from + gap) / (wide + gap))), step = (to - from + gap) / count;
      for (let k = 0; k < count; k++) onWall(wall, m[material], from + step * k, from + step * k + step - gap, 0.08, height - 0.08, deep, out * (thicknessOf(wall) / 2 + deep / 2));
    }
  }

  layout.rooms.filter((r) => ['living', 'bedroom', 'office'].includes(r.kind)).forEach((room, i) => {
    const xs = room.poly.filter((_, k) => k % 2 === 0), zs = room.poly.filter((_, k) => k % 2 === 1);
    const candidates = [
      [Math.min(...xs) + 0.45, Math.min(...zs) + 0.45], [Math.max(...xs) - 0.45, Math.max(...zs) - 0.45],
      [Math.min(...xs) + 0.45, Math.max(...zs) - 0.45], [Math.max(...xs) - 0.45, Math.min(...zs) + 0.45],
    ];
    const spot = candidates.find(([x, z]) => pointInPolygon(x, z, room.poly)
      && ![...apartment.furniture, ...layout.columns].some((f) => f.kind !== 'rug' && x > f.x0 - 0.35 && x < f.x1 + 0.35 && z > f.y0 - 0.35 && z < f.y1 + 0.35)
      && !layout.openings.some((o) => o.kind !== 'windows' && Math.hypot(x - middleOf(o)[0], z - middleOf(o)[1]) < 0.95));
    if (spot) greenery(kit, group, spot[0], spot[1], 41 + i);
  });

  // The longest stretch of bare wall of a room, in an office the two longest, gets a mirror or pictures.
  for (const [i, room] of walk ? layout.rooms.entries() : []) {
    if (!BARE_WALL[room.kind]) continue;
    const longest = layout.solid.flatMap((wall) => [-1, 1].flatMap((side) => bareStretches(wall, side, room)))
      .filter(({ length }) => length > 0.8).sort((a, b) => b.length - a.length).slice(0, room.kind === 'office' ? 2 : 1);
    for (const [k, { wall, side, middle, length }] of longest.entries()) {
      const face = wall.at + side * (thicknessOf(wall) / 2 + 0.001), spot = new THREE.Group();
      spot.position.set(wall.axis === 'x' ? middle : face, 0, wall.axis === 'x' ? face : middle);
      spot.rotation.y = wall.axis === 'x' ? (side > 0 ? 0 : Math.PI) : (side * Math.PI) / 2;
      BARE_WALL[room.kind](kit, spot, {
        set: apartment.set, width: length, tone: i + k * 2, longest: k === 0, cabinet: apartment.furniture.some((f) => f.kind === 'cabinet'),
      });
      group.add(spot);
    }
  }

  if (baked) {
    const faked = [];
    group.traverse((o) => { if (Object.values(kit.shade).includes(o.material)) faked.push(o); });
    for (const o of faked) o.removeFromParent();
  } else fuse(group);
  return { group, layout };
}

// Where the spotlights of a room sit: in even rows, kept off the walls.
function spotsOf({ poly }, columns) {
  const rows = [0, 1].map((axis) => {
    const along = poly.filter((_, i) => i % 2 === axis), low = Math.min(...along), length = Math.max(...along) - low;
    const count = Math.max(1, Math.round(length / 1.8));
    return Array.from({ length: count }, (_, i) => low + (length * (i + 0.5)) / count);
  });
  return rows[0].flatMap((x) => rows[1].map((z) => [x, z]))
    .filter(([x, z]) => [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].every(([dx, dz]) => pointInPolygon(x + dx, z + dz, poly) && !columns.some((c) => within(c, x + dx, z + dz))));
}

// Ceiling and lamps, used only while walking inside. Worked-out light (`baked`) has as many spotlights as a room asks
// for, and its sun comes in through the windows alone.
export function createCeiling(layout, kit, height, baked = false) {
  const s = shell(kit);
  const group = new THREE.Group();
  const lamps = [];
  for (const room of layout.rooms) {
    // A little lower than the tops of the walls, so that no line of sky shows between them.
    const lid = polygonMesh(room.poly, baked ? s.bakedCeiling : s.ceiling, height - 0.004, true);
    // The sun stands in for daylight bounced around the room, so the ceiling must not block it.
    lid.receiveShadow = baked;
    lid.castShadow = baked;
    group.add(lid);
    if (room.kind === 'balcony') continue;
    const xs = room.poly.filter((_, i) => i % 2 === 0), zs = room.poly.filter((_, i) => i % 2 === 1);
    let x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const z = (Math.min(...zs) + Math.max(...zs)) / 2;
    if (!pointInPolygon(x, z, room.poly)) x = Math.max(...xs) - 0.7;
    const pair = room.kind === 'living' || room.kind === 'office' ? [-0.9, 0.9] : [0];
    for (const [sx, sz] of baked ? spotsOf(room, layout.columns) : pair.map((dx) => [x + dx, z])) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 24), kit.materials.lamp);
      disc.position.set(sx, height - 0.012, sz);
      group.add(disc);
    }
    lamps.push({
      intensity: room.kind === 'living' || room.kind === 'office' ? 5 : 2.4,
      position: new THREE.Vector3(x, height - 0.45, z),
    });
  }
  // Keeps the sun from slipping in through the hairline between walls and ceiling.
  if (baked) {
    const { minX, maxX, minZ, maxZ } = layout.bounds, over = WALL.outer / 2 + 0.02;
    part(group, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), maxX - minX + over * 2, 0.25, maxZ - minZ + over * 2, (minX + maxX) / 2, height + 0.01, (minZ + maxZ) / 2);
  }
  // Brightest rooms first: only a fixed number of lamps can be lit at once.
  return { group, lamps: lamps.sort((a, b) => b.intensity - a.intensity) };
}
