// The real surroundings of the plot, from OpenStreetMap (js/data/district.js, made by tools/make_district.py):
// streets, the canal, parks, the school and the neighbouring buildings with their outlines and storeys. Beyond the map
// the city goes on with made-up quarters up to the horizon.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DISTRICT } from '../data/district.js?v=419f967728';
import { pointInPolygon } from '../model/layout.js?v=419f967728';
import { LITE, surface } from './assets.js?v=419f967728';
import { varied } from './land.js?v=419f967728';
import { lawn, random, windows } from './textures.js?v=419f967728';

const CELL = 2;
const pairs = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]);

// Which squares of the ground are taken by a house, a road or water, so that no tree grows there.
function occupancy() {
  const cells = new Set();
  const key = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  return {
    has: (x, z) => cells.has(key(x, z)),
    polygon(flat) {
      const points = pairs(flat);
      const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
      for (let x = Math.min(...xs); x <= Math.max(...xs) + CELL; x += CELL) {
        for (let z = Math.min(...zs); z <= Math.max(...zs) + CELL; z += CELL) {
          if (pointInPolygon(x, z, flat)) cells.add(key(x, z));
        }
      }
    },
    line(flat, width) {
      const points = pairs(flat);
      const reach = width / 2 + 1;
      for (let i = 0; i + 1 < points.length; i++) {
        const [ax, az] = points[i], [bx, bz] = points[i + 1];
        const length = Math.hypot(bx - ax, bz - az) || 1;
        for (let along = 0; along <= length; along += CELL / 2) {
          const x = ax + ((bx - ax) * along) / length, z = az + ((bz - az) * along) / length;
          for (let off = -reach; off <= reach; off += CELL / 2) {
            cells.add(key(x - ((bz - az) / length) * off, z + ((bx - ax) / length) * off));
          }
        }
      }
    },
  };
}

function flatShape(flat, y) {
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(pairs(flat).map(([x, z]) => new THREE.Vector2(x, -z))));
  geometry.rotateX(-Math.PI / 2).translate(0, y, 0);
  return geometry.toNonIndexed();
}

// A band of the given width along a line, mitred at the bends so that they have no steps or notches.
function stripPositions(flat, width, y, out) {
  const points = pairs(flat).filter(([x, z], i, all) => !i || Math.hypot(x - all[i - 1][0], z - all[i - 1][1]) > 0.05);
  if (points.length < 2) return;
  const half = width / 2;
  const ways = points.slice(1).map(([x, z], i) => {
    const length = Math.hypot(x - points[i][0], z - points[i][1]);
    return [(x - points[i][0]) / length, (z - points[i][1]) / length];
  });
  const edges = points.map(([x, z], i) => {
    const before = ways[Math.max(i - 1, 0)], after = ways[Math.min(i, ways.length - 1)];
    let nx = -(before[1] + after[1]), nz = before[0] + after[0];
    const length = Math.hypot(nx, nz);
    [nx, nz] = length > 1e-3 ? [nx / length, nz / length] : [-before[1], before[0]];
    const reach = half / Math.max(nz * before[0] - nx * before[1], 0.5);
    // Both ends run on a little, which closes the joint with the next stretch of the same street.
    const on = i === 0 ? -half * 0.5 : i === points.length - 1 ? half * 0.5 : 0;
    const cx = x + before[0] * on, cz = z + before[1] * on;
    return [[cx + nx * reach, cz + nz * reach], [cx - nx * reach, cz - nz * reach]];
  });
  for (let i = 0; i + 1 < edges.length; i++) {
    const [a, b] = edges[i], [d, c] = edges[i + 1];
    for (const [px, pz] of [a, c, b, a, d, c]) out.push(px, y, pz);
  }
}

function fromPositions(positions) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const uv = [];
  for (let i = 0; i < positions.length; i += 3) uv.push(positions[i], -positions[i + 2]);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const normal = [];
  for (let i = 0; i < positions.length; i += 3) normal.push(0, 1, 0);
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry;
}

// How far the walls of flat-roofed houses stand above the roof.
const PARAPET = 0.7;
const STOREY = 3.1;
// How many windows stand side by side on a wall.
const baysOf = (length) => Math.max(1, Math.round(length / 3.2));

// Every corner gets the tint of its house; the foot of a wall is darker, for the ground and the trees shade it.
function tinted(geometry, tint, foot = 1) {
  const position = geometry.attributes.position, colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const k = position.getY(i) < 0.01 ? foot : 1;
    colors.set([tint.r * k, tint.g * k, tint.b * k], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

// Walls with window coordinates in metres, and a roof: flat, or hipped on small houses.
function building({ p, h, k }) {
  let points = pairs(p);
  // Walls face outwards when the outline runs clockwise in (x, z).
  const twice = points.reduce((sum, [x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length];
    return sum + x * nz - nx * z;
  }, 0);
  if (twice > 0) points = points.slice().reverse();
  const hipped = k === 'house' && points.length <= 8, top = hipped ? h : h + PARAPET;
  const walls = [], wallUv = [];
  let run = 0;
  for (let i = 0; i < points.length; i++) {
    const [ax, az] = points[i], [bx, bz] = points[(i + 1) % points.length];
    const length = Math.hypot(bx - ax, bz - az);
    // A narrow end of a block has no windows cut off by its corner: the pattern is stretched to whole bays.
    const bays = baysOf(length) / 4;
    const corners = [[ax, 0, az, run, 0], [bx, 0, bz, run + bays, 0], [bx, top, bz, run + bays, top], [ax, top, az, run, top]];
    for (const [x, y, z, u, v] of [0, 1, 2, 0, 2, 3].map((c) => corners[c])) {
      walls.push(x, y, z);
      wallUv.push(u, v / 12.4);
    }
    run += bays;
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
  wall.setAttribute('uv', new THREE.Float32BufferAttribute(wallUv, 2));
  wall.computeVertexNormals();

  let roof;
  if (hipped) {
    const cx = points.reduce((s, q) => s + q[0], 0) / points.length;
    const cz = points.reduce((s, q) => s + q[1], 0) / points.length;
    const slopes = [];
    for (let i = 0; i < points.length; i++) {
      const [ax, az] = points[i], [bx, bz] = points[(i + 1) % points.length];
      slopes.push(ax, h, az, bx, h, bz, cx, h + 2.2, cz);
    }
    roof = new THREE.BufferGeometry();
    roof.setAttribute('position', new THREE.Float32BufferAttribute(slopes, 3));
    roof.computeVertexNormals();
  } else roof = flatShape(p, h);
  return { wall, roof };
}

// The housings of the lifts and stairs on the roof of a tall block, along its longest side.
function housings({ p, h }) {
  const points = pairs(p);
  const xs = points.map((q) => q[0]), zs = points.map((q) => q[1]);
  const [cx, cz] = [xs, zs].map((list) => (Math.min(...list) + Math.max(...list)) / 2);
  const sides = points.map(([x, z], i) => [points[(i + 1) % points.length][0] - x, points[(i + 1) % points.length][1] - z]);
  const [dx, dz] = sides.reduce((a, b) => (Math.hypot(...b) > Math.hypot(...a) ? b : a)), length = Math.hypot(dx, dz);
  const parts = [];
  for (let at = -length / 2 + 11; at < length / 2 - 5; at += 22) {
    const x = cx + (dx / length) * at, z = cz + (dz / length) * at;
    if (pointInPolygon(x, z, p)) parts.push(new THREE.BoxGeometry(5.5, 3, 4).rotateY(-Math.atan2(dz, dx)).translate(x, h + 1.5, z).toNonIndexed());
  }
  return parts;
}

// A new block of flats: blank piers of dark stone at the corners, balconies behind glass, a cornice and a last storey that
// stands back. Everything keeps to the bays of the windows.
function details({ p, h }) {
  const stone = [], light = [], glass = [], corners = pairs(p);
  const middle = [0, 1].map((axis) => corners.reduce((sum, q) => sum + q[axis], 0) / corners.length);
  const crown = corners.map(([x, z]) => [middle[0] + (x - middle[0]) * 0.72, middle[1] + (z - middle[1]) * 0.72]);
  const walk = (points, each) => points.forEach(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length], length = Math.hypot(bx - ax, bz - az), turn = -Math.atan2(bz - az, bx - ax);
    const nx = (bz - az) / length, nz = (ax - bx) / length, out = (ax - middle[0]) * nx + (az - middle[1]) * nz > 0 ? 1 : -1;
    each(length, (list, w, tall, deep, along, y, off) => list.push(new THREE.BoxGeometry(w, tall, deep).rotateY(turn)
      .translate(ax + ((bx - ax) * along) / length + nx * out * off, y, az + ((bz - az) * along) / length + nz * out * off).toNonIndexed()));
  });
  walk(corners, (length, put) => {
    const bays = baysOf(length), bay = length / bays, pairsOfBays = Math.floor((bays - 1) / 3), first = (bays - pairsOfBays * 3 + 1) / 2;
    for (const along of [bay / 2, length - bay / 2]) put(stone, bay + 0.3, h + PARAPET, 0.5, along, (h + PARAPET) / 2, 0.1);
    put(light, length + 0.9, 1.5, 0.7, length / 2, h + 0.1, 0.1);
    for (let k = 0; k < pairsOfBays; k++) {
      const along = (first + k * 3 + 1) * bay;
      for (let y = STOREY; y + STOREY < h; y += STOREY) {
        put(light, bay * 2 - 0.2, 0.24, 1.5, along, y, 0.75);
        put(glass, bay * 2 - 0.3, 0.95, 0.06, along, y + 0.58, 1.44);
      }
    }
  });
  walk(crown, (length, put) => put(light, length + 0.9, 1, 0.7, length / 2, h + 2.9, 0.1));
  return { stone, light, glass, crown: crown.flat() };
}

// Quarters of the city beyond the map, on a grid like the real one: rows of long blocks, streets of small houses and
// parks, taller towards the centre in the north. Each is [x, z, turn, width, depth, height]; `groves` are clumps of
// trees, `lamps` stand along the streets.
const EDGE = 960, HORIZON = LITE ? 3000 : 4300;
function outskirts() {
  const rnd = random(307), blocks = [], houses = [], groves = [], lamps = [];
  const waves = Array.from({ length: 6 }, () => [rnd() * 6, (0.6 + rnd()) / 420, rnd() * 6]);
  const dense = (x, z) => waves.reduce((sum, [turn, pace, phase]) => sum + Math.sin((x * Math.cos(turn) + z * Math.sin(turn)) * pace + phase), 0) / 3.4;
  for (let gx = -HORIZON; gx < HORIZON; gx += 205) {
    for (let gz = -HORIZON; gz < HORIZON; gz += 170) {
      const x = gx + (rnd() - 0.5) * 26, z = gz + (rnd() - 0.5) * 26, reach = Math.hypot(x, z);
      if (Math.max(Math.abs(x), Math.abs(z)) < EDGE + 90 || reach > HORIZON) continue;
      for (let i = 0; i < 4; i++) lamps.push(rnd() < 0.6 ? [gx - 102, gz + i * 42] : [gx + i * 50, gz - 85]);
      const much = dense(x, z) - x / 5200, turn = (rnd() - 0.5) * 0.08 + (rnd() < 0.3 ? Math.PI / 2 : 0);
      const at = (a, b) => [x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn)];
      const trees = (count) => {
        // The further off, the more the ground itself stands in for them.
        for (let i = 0; i < count; i++) if (rnd() < 1500 / reach) groves.push([...at((rnd() - 0.5) * 190, (rnd() - 0.5) * 150), 0.8 + rnd() * 0.5]);
      };
      if (much > 0.05) {
        const storeys = much > 0.42 ? 9 : 5, long = 52 + rnd() * 34;
        for (const row of [-52, 0, 52]) {
          if (rnd() < 0.16) continue;
          const tall = rnd() < 0.09 ? 14 + Math.floor(rnd() * 6) : storeys;
          blocks.push([...at((rnd() - 0.5) * 40, row), turn + (rnd() < 0.22 ? Math.PI / 2 : 0), tall > 9 ? 26 : long, tall > 9 ? 20 : 13, tall * 3 + 1]);
          if (rnd() < 0.5) blocks.push([...at(80, row + 10), turn + Math.PI / 2, 38, 13, storeys * 3 + 1]);
        }
        trees(4);
      } else if (much > -0.5) {
        for (let i = 0; i < 12 && reach < 2300; i++) houses.push([...at(((i % 6) - 2.5) * 30 + rnd() * 8, (i < 6 ? -34 : 30) + rnd() * 14), turn, 9 + rnd() * 5, 8 + rnd() * 4, 3.4 + rnd() * 2.4]);
        trees(7);
      } else trees(11);
    }
  }
  return { blocks, houses, groves, lamps };
}

// Boxes with windows, one instance each; the pattern of windows is laid out by the size of the box.
function farBlocks(list, material, tints, roofShade, rnd) {
  const geometry = new THREE.BoxGeometry().translate(0, 0.5, 0);
  const normal = geometry.attributes.normal, colors = [];
  for (let i = 0; i < normal.count; i++) colors.push(...Array(3).fill(normal.getY(i) > 0.5 ? roofShade : geometry.attributes.position.getY(i) > 0.5 ? 1 : 0.7));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.InstancedMesh(geometry, material, list.length), dummy = new THREE.Object3D();
  list.forEach(([x, z, turn, w, d, h], i) => {
    dummy.position.set(x, 0, z);
    dummy.rotation.y = turn;
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, tints[Math.floor(rnd() * tints.length)]);
  });
  mesh.userData.far = true;
  return mesh;
}

function windowed(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      {
        vec3 size = vec3( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );
        float run = abs( normal.x ) > 0.5 ? size.z : size.x;
        vMapUv = abs( normal.y ) > 0.5 ? vec2( 0.03, 0.965 ) : uv * vec2( floor( run / 3.2 ) / 4.0, floor( size.y / 3.1 ) / 4.0 );
      }`);
  };
  material.customProgramCacheKey = () => 'windowed';
  return material;
}

// The lights come on one after another, all over the district, so they are drawn in no order of place.
function shuffle(list, rnd) {
  for (let i = list.length - 1; i > 0; i--) {
    const k = Math.floor(rnd() * (i + 1));
    [list[i], list[k]] = [list[k], list[i]];
  }
}

// The lit windows of the evening: small panes just in front of the walls of the dwellings and public buildings.
function litWindows() {
  const rnd = random(71);
  const panes = [];
  const tints = [0xffbd6b, 0xffd9a0, 0xff9f4d, 0xe8eeff].map((c) => new THREE.Color(c));
  const color = new THREE.Color();
  for (const { p, h, k } of DISTRICT.buildings) {
    if (k === 'garage' || k === 'build') continue;
    const points = pairs(p);
    const twice = points.reduce((sum, [x, z], i) => {
      const [nx, nz] = points[(i + 1) % points.length];
      return sum + x * nz - nx * z;
    }, 0);
    if (twice > 0) points.reverse();
    points.forEach(([ax, az], i) => {
      const [bx, bz] = points[(i + 1) % points.length];
      const length = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / length, dz = (bz - az) / length;
      // The windows of the new blocks are as wide as their bays, and none are left in the corner piers.
      const bay = length / baysOf(length), [start, step, wide, sill, tall, share, bright] = k === 'tower' ? [bay + 0.3, bay, bay - 0.6, 0.45, 2.3, 0.2, 0.5] : [1, 3.2, 1.3, 1.2, 1.5, 0.12, 1];
      for (let along = start; along + wide < length - (k === 'tower' ? bay : 0); along += step) {
        for (let y = sill; y + tall < h; y += STOREY) {
          if (rnd() > share) continue;
          // Outwards from the wall, by the same winding as in building().
          const x = ax + dx * along - dz * 0.15, z = az + dz * along + dx * 0.15;
          const left = [x, y, z], right = [x + dx * wide, y, z + dz * wide];
          const high = [right[0], y + tall, right[2]], top = [x, y + tall, z];
          color.copy(tints[Math.floor(rnd() * tints.length)]).multiplyScalar((0.55 + rnd() * 0.45) * bright);
          panes.push([[left, right, high, left, high, top].flat(), color.toArray()]);
        }
      }
    });
  }
  shuffle(panes, rnd);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(panes.flatMap(([corners]) => corners), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(panes.flatMap(([, tint]) => [tint, tint, tint, tint, tint, tint].flat()), 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  mesh.userData.far = true;
  return mesh;
}

// A point of light every few dozen metres along the streets of the map.
function streetLights() {
  const positions = [];
  for (const { p, w, k } of DISTRICT.roads) {
    if (k === 'path' || w < 6) continue;
    const points = pairs(p);
    let next = 12;
    for (let i = 0; i + 1 < points.length; i++) {
      const [ax, az] = points[i], [bx, bz] = points[i + 1];
      const length = Math.hypot(bx - ax, bz - az);
      for (; next < length; next += 34) {
        const x = ax + ((bx - ax) * next) / length, z = az + ((bz - az) * next) / length;
        positions.push([x - ((bz - az) / length) * (w / 2), 5.5, z + ((bx - ax) / length) * (w / 2)]);
      }
      next -= length;
    }
  }
  shuffle(positions, random(73));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions.flat(), 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffbe6a, size: 1.6, toneMapped: false }));
}

// `drawn` holds the line and width of each road the app draws itself.
export function createDistrict(assets, drawn) {
  const group = new THREE.Group();
  const rnd = random(23);
  const taken = occupancy();
  for (const { p, w } of drawn) taken.line(p, w);
  const batches = new Map();
  const add = (material, geometry) => (batches.get(material) ?? batches.set(material, []).get(material)).push(geometry);
  const plain = (color, roughness = 0.9, options = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...options });

  const park = varied(new THREE.MeshStandardMaterial({ map: lawn(82, 27, 31, 9), roughness: 1 }));
  const wood = varied(new THREE.MeshStandardMaterial({ map: lawn(84, 24, 22, 17), roughness: 1 }));
  for (const material of [park, wood]) material.map.repeat.set(0.05, 0.05);
  // Yards and sports grounds stay close to the colour of the land, or they stand out as bright squares among the houses.
  // Building land is left as green as the rest: bare earth reads as a hole in the picture.
  const grounds = {
    school: plain(0x747a5a), waterpark: plain(0x80816c), parking: plain(0x7d7c76), court: plain(0x9a9384), pitch: plain(0x5d7446),
  };
  // The big canal carries meltwater: a greyish green that mirrors the sky.
  const water = plain(0x3f6c70, 0.16);
  const bank = plain(0xaaa594);
  const asphalt = surface(assets, 'asphalt_02', 8, { color: 0x9a9da0 });
  const path = plain(0xb4ae9f);
  const kerb = plain(0xa9a69c);

  // Ground cover lies in one plane. Centimetre steps are too fine for the depth buffer at a distance and the layers
  // flicker through each other, so they are painted in this order, leaving no depth, right after the base ground.
  const layers = [park, wood, ...Object.values(grounds), bank, water, path, kerb, asphalt];
  for (const material of layers) material.depthWrite = false;
  const Y = 0.03;

  for (const { p, k } of DISTRICT.grounds) {
    if (grounds[k]) add(grounds[k], flatShape(p, Y));
    if (k === 'court') taken.polygon(p);
  }
  for (const { p, k } of DISTRICT.greens) add(k === 'wood' ? wood : park, flatShape(p, Y));
  for (const flat of DISTRICT.water) {
    add(water, flatShape(flat, Y));
    taken.polygon(flat);
  }
  const streamWater = [], streamBank = [];
  for (const { p, w } of DISTRICT.streams) {
    stripPositions(p, w + 3, Y, streamBank);
    stripPositions(p, w, Y, streamWater);
    taken.line(p, w + 3);
  }
  add(bank, fromPositions(streamBank));
  add(water, fromPositions(streamWater));

  const roads = [], paths = [], kerbs = [];
  for (const { p, w, k } of DISTRICT.roads) {
    if (k === 'path') stripPositions(p, w, Y, paths);
    else {
      if (w >= 6) stripPositions(p, w + 3, Y, kerbs);
      stripPositions(p, w, Y, roads);
    }
    // Wider than the road, so that no crown hangs over it.
    taken.line(p, w + 4);
  }
  add(kerb, fromPositions(kerbs));
  add(asphalt, fromPositions(roads));
  add(path, fromPositions(paths));

  // Neighbouring buildings.
  const glazed = [0, 1, 2, 3].map((style) => {
    const map = windows(style);
    return new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  });
  const wall = plain(0xffffff, 0.9, { vertexColors: true, side: THREE.DoubleSide }), cover = plain(0xffffff, 0.95, { vertexColors: true });
  const [panel, brick, modern, panoramic] = glazed;
  // For every kind of house: the materials of its walls, their tints and the tints of its roof.
  const looks = {
    res: [[panel, panel, brick, modern], [0xffffff, 0xf1e7d6, 0xe6d3ba, 0xf6f6f4, 0xdde3e6, 0xe9d8c6], [0x8d8a84, 0x9b978e]],
    tower: [[panoramic], [0xf4ead9, 0xe6dccd, 0xeeeae2], [0x8d8a84]],
    house: [[wall], [0xd9cfbc, 0xe2ddd3, 0xc3ad90, 0xb98f72, 0xcfd0cc], [0x8c5140, 0x727a80, 0x7a4336, 0x5d6266, 0x8f6c58]],
    school: [[panel], [0xf0dcae, 0xe8e2d4], [0x7f6153, 0x8d8a84]],
    work: [[modern, wall], [0xc9ced2, 0xd8d5cd, 0xb9bfc4], [0x8b9095, 0x9b978e]],
    other: [[wall, brick], [0xd3cdc2, 0xe4dccd, 0xc9b79f], [0x8d8a84, 0x7e5545]],
    build: [[wall], [0x9d988e], [0x8a857c]],
    garage: [[wall], [0xa49e94, 0x948b80, 0xb0a48f], [0x7b7e81, 0x80695a, 0x6d6f70]],
  };
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const walls = new Set([...glazed, wall]);
  for (const spec of DISTRICT.buildings) {
    const [materials, tints, tops] = looks[spec.k];
    const { wall: sides, roof } = building(spec), tint = new THREE.Color(pick(tints)).multiplyScalar(0.9 + rnd() * 0.1);
    add(pick(materials), tinted(sides, tint, 0.68));
    const top = new THREE.Color(pick(tops));
    add(cover, tinted(roof, top));
    if (spec.k === 'res' && spec.h > 11) for (const part of housings(spec)) add(cover, tinted(part, tint));
    if (spec.k === 'tower') {
      const { stone, light, glass, crown } = details(spec), back = building({ p: crown, h: spec.h + 2.4, k: 'tower' });
      for (const [list, hue] of [[stone, 0x786a5f], [light, 0xf0ebe2], [glass, 0x8ea0a8]]) {
        for (const part of list) add(cover, tinted(part, new THREE.Color(hue)));
      }
      add(panoramic, tinted(back.wall, tint));
      add(cover, tinted(back.roof, top));
    }
    taken.polygon(spec.p);
  }

  for (const [material, list] of batches) {
    const usable = list.filter((g) => g.attributes.position.count);
    if (!usable.length) continue;
    for (const geometry of usable) {
      if (!geometry.attributes.uv) {
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
      }
    }
    const mesh = new THREE.Mesh(mergeGeometries(usable), material);
    mesh.receiveShadow = true;
    // Only houses throw shadows; roads and ground cover would cost drawing time for nothing.
    mesh.castShadow = walls.has(material);
    if (layers.includes(material)) mesh.renderOrder = 101 + layers.indexOf(material);
    group.add(mesh);
  }

  const beyond = outskirts(), city = [...walls, cover], shades = (list) => list.map((hex) => new THREE.Color(hex));
  const blocks = farBlocks(beyond.blocks, windowed(new THREE.MeshStandardMaterial({ map: panel.map, vertexColors: true, roughness: 0.8 })), shades(looks.res[1]), 0.62, rnd);
  const houses = farBlocks(beyond.houses, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), shades([0xb9ab96, 0xa8937a, 0x9d9389]), 0.5, rnd);
  city.push(blocks.material, houses.material);
  group.add(blocks, houses);

  const night = new THREE.Group();
  night.add(litWindows(), streetLights());
  night.visible = false;
  group.add(night);
  // `evening` goes from 0 by day to 1.
  // The glow of the sunset is meant for the project; the city round it lies in the dusk.
  const lit = new THREE.Color(0xffffff), dim = new THREE.Color(0x6b86ad);
  const setEvening = (evening) => {
    for (const { color } of city) color.lerpColors(lit, dim, evening);
    night.visible = evening > 0;
    for (const { geometry } of night.children) {
      const all = geometry.attributes.position.count;
      geometry.setDrawRange(0, Math.ceil((all * evening) / 6) * 6);
    }
  };

  // Trees: the mapped ones, then parks and woods filled in, away from roads, water and walls. They stand in groves with
  // clearings between them.
  const trees = DISTRICT.trees.map(([x, z]) => [x, z, 1]);
  const thick = (x, z) => 0.5 + 0.25 * (Math.sin(x / 31 + z / 47) + Math.sin(x / 19 - z / 37 + 2)) + 0.2 * Math.sin(x / 11 + z / 9);
  const fill = (flat, spacing, size, share = 1) => {
    const points = pairs(flat);
    const xs = points.map((q) => q[0]), zs = points.map((q) => q[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += spacing) {
      for (let z = Math.min(...zs); z < Math.max(...zs); z += spacing) {
        const tx = x + (rnd() - 0.5) * spacing * 0.9, tz = z + (rnd() - 0.5) * spacing * 0.9;
        if (thick(tx, tz) < 1 - share || !pointInPolygon(tx, tz, flat) || taken.has(tx, tz)) continue;
        trees.push([tx, tz, size * (0.8 + rnd() * 0.5)]);
      }
    }
  };
  for (const { p, k } of DISTRICT.greens) fill(p, k === 'wood' ? 9 : 11, k === 'wood' ? 1.6 : 1.4, k === 'wood' ? 0.95 : 0.75);
  // What is free around the houses is as green as everywhere in Bishkek.
  fill([-950, -950, 950, -950, 950, 950, -950, 950], 21, 1.35, 0.72);
  // A phone cannot draw them all, so they are thinned evenly.
  const keep = Math.min(1, (LITE ? 3500 : 12000) / trees.length);
  const planted = trees.filter(() => rnd() < keep);
  // The free land close to the project is a wood, as in the developer's renders, and is not thinned.
  trees.length = 0;
  const near = (flat) => pairs(flat).some(([x, z]) => Math.hypot(x, z) < 260);
  for (const flat of [...DISTRICT.grounds.filter(({ k }) => k === 'construction').map(({ p }) => p), ...DISTRICT.sites].filter(near)) fill(flat, LITE ? 14 : 9, 1.5, 0.68);
  fill([-420, -420, 420, -420, 420, 420, -420, 420], LITE ? 19 : 13, 1.45, 0.66);
  const towers = DISTRICT.buildings.filter(({ k }) => k === 'tower');
  return { group, night, setEvening, towers, trees: [...planted, ...trees], beyond, occupied: (x, z) => taken.has(x, z) };
}
