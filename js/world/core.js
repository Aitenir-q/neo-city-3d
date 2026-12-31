// The lifts, stairs and corridors in the middle of a storey, cut open like the flats round them (plans/cores.js).
import * as THREE from 'three';
import { part } from './carpentry.js?v=f8f2170ace';
import { CUT, fuse, shell } from './interior.js?v=f8f2170ace';

// Which way local +z points.
const TURN = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
// The side that local +x then looks to.
const RIGHT = { s: 'e', n: 'w', e: 'n', w: 's' };
const RISER = 0.165, SLAB = 0.35;
const DOORWAY = 1.1;

// A frame in the middle of a box of the plan that looks to one of its sides, with its width and depth.
function facing([x0, z0, x1, z1, side]) {
  const g = new THREE.Group(), sideways = side === 'e' || side === 'w';
  g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  g.rotation.y = TURN[side];
  g.updateMatrixWorld();
  return { g, w: sideways ? z1 - z0 : x1 - x0, d: sideways ? x1 - x0 : z1 - z0 };
}

function lift(entry, m) {
  const { g, w, d } = facing(entry), wide = Math.min(1.62, w - 0.4), deep = 1.45, front = d / 2 - 0.12, middle = front - deep / 2;
  part(g, m.black, w, 0.01, d, 0, -0.006, 0);
  part(g, m.oak, wide, 0.03, deep, 0, 0, middle);
  for (const side of [-1, 1]) {
    part(g, m.metal, 0.04, CUT - 0.1, deep, side * (wide / 2 + 0.02), 0, middle);
    part(g, m.brass, 0.03, 0.03, deep - 0.3, side * (wide / 2 - 0.05), 0.9, middle);
    // The leaves of the door, a hair apart, in their frame.
    part(g, m.metal, DOORWAY / 2 - 0.012, CUT - 0.02, 0.05, side * (DOORWAY / 4), 0, d / 2 + 0.03);
    part(g, m.black, 0.05, CUT + 0.02, 0.24, side * (DOORWAY / 2 + 0.02), 0, d / 2 + 0.1);
  }
  part(g, m.mirror, wide, CUT - 0.1, 0.04, 0, 0, middle - deep / 2 - 0.02);
  // The counterweight behind the car.
  part(g, m.graphite, wide * 0.7, CUT - 0.3, 0.16, 0, 0, -d / 2 + 0.2);
  return g;
}

// One flight leads up to where the storey is cut, the other one down through the floor: `hole` is the way for it, an
// outline in the plan.
function stairs([x0, z0, x1, z1, way, start, end, down], m, plaster) {
  const { g, w, d } = facing([x0, z0, x1, z1, way]), hand = RIGHT[way] === down ? 1 : -1;
  const along = (v) => Math.abs(v - (way === 's' ? z0 : way === 'n' ? z1 : way === 'e' ? x0 : x1)) - d / 2;
  const from = along(start), to = along(end), steps = 9, tread = (to - from) / steps, flight = w / 2 - 0.06, x = hand * (w / 4 + 0.03);
  for (let i = 0; i < steps; i++) {
    const z = from + tread * (i + 0.5), high = RISER * (i + 1);
    if (high < CUT) {
      part(g, m.stone, flight, high, tread, -x, 0, z);
      part(g, m.graphite, flight, 0.012, 0.04, -x, high - 0.004, z - tread / 2 + 0.02);
    }
    part(g, m.stone, flight, 0.3, tread, x, -high - 0.3, z);
    part(g, m.graphite, flight, 0.012, 0.04, x, -high - 0.004, z - tread / 2 + 0.02);
  }
  const deep = RISER * (steps + 1), landing = d / 2 - to;
  part(g, m.stone, w, 0.2, landing, 0, -deep - 0.2, to + landing / 2);
  part(g, plaster, 0.1, CUT, to - from, 0, 0, (from + to) / 2);
  part(g, m.black, 0.12, 0.016, to - from, 0, CUT, (from + to) / 2);
  // The walls of the well below the floor.
  for (const side of [-1, 1]) part(g, plaster, 0.04, deep, side === hand ? d / 2 - from : landing, side * (w / 2 + 0.02), -deep - 0.02, side === hand ? (from + d / 2) / 2 : to + landing / 2);
  part(g, plaster, w, deep, 0.04, 0, -deep - 0.02, d / 2 + 0.02);
  part(g, plaster, 0.04, deep, to - from, 0, -deep - 0.02, (from + to) / 2);
  // A rail along the edge that one could fall over.
  part(g, m.black, w / 2, 0.04, 0.04, -hand * (w / 4), 0.95, to + 0.04);
  const hole = [[hand * (w / 2), from], [hand * (w / 2), d / 2], [-hand * (w / 2), d / 2], [-hand * (w / 2), to], [0, to], [0, from]]
    .map(([a, b]) => { const at = g.localToWorld(new THREE.Vector3(a, 0, b)); return [at.x, at.z]; });
  return { g, hole };
}

// Returns what stands in the core and the floor of the whole storey, `w` by `d` metres with `margin` round it, open
// where the stairs go down.
export function createCore({ walls, doors, lifts, stairs: wells, glass = [] }, kit, { w, d, margin, over }) {
  const group = new THREE.Group(), m = kit.materials, { plaster, cap, floors } = shell(kit);
  for (const [x0, z0, x1, z1] of walls) {
    part(group, plaster, x1 - x0, CUT, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2);
    part(group, cap, x1 - x0 + 0.006, 0.016, z1 - z0 + 0.006, (x0 + x1) / 2, CUT, (z0 + z1) / 2);
  }
  for (const [x0, z0, x1, z1] of doors) {
    const sideways = z1 - z0 > x1 - x0, length = Math.max(x1 - x0, z1 - z0), leaves = length > 1.3 ? 2 : 1, step = length / leaves;
    for (let i = 0; i < leaves; i++) {
      const at = step * (i + 0.5), size = [step - 0.02, 0.05];
      part(group, m.graphite, ...(sideways ? [size[1], CUT - 0.01, size[0]] : [size[0], CUT - 0.01, size[1]]), sideways ? (x0 + x1) / 2 : x0 + at, 0, sideways ? z0 + at : (z0 + z1) / 2);
      const handle = at + (i ? -1 : 1) * (step / 2 - 0.12);
      part(group, m.brass, sideways ? 0.13 : 0.03, 0.3, sideways ? 0.03 : 0.13, sideways ? (x0 + x1) / 2 : x0 + handle, 0.85, sideways ? z0 + handle : (z0 + z1) / 2);
    }
  }
  for (const [x0, z0, x1, z1] of glass) {
    const sideways = z1 - z0 > x1 - x0, length = Math.max(x1 - x0, z1 - z0), panes = Math.round(length / 1.25), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    const run = (material, long, h, thick, y, off = 0) => part(group, material, ...(sideways ? [thick, h, long] : [long, h, thick]), sideways ? x : x + off, y, sideways ? z + off : z);
    run(plaster, length, 0.12, 0.2, 0);
    run(m.glass, length, CUT - 0.12, 0.03, 0.12);
    run(m.black, length, 0.035, 0.1, 0.12);
    for (let i = 0; i <= panes; i++) run(m.black, 0.036, CUT - 0.12, 0.07, 0.12, (i / panes - 0.5) * length);
  }
  for (const entry of lifts) group.add(lift(entry, m));
  const holes = wells.map((entry) => {
    const { g, hole } = stairs(entry, m, plaster);
    group.add(g);
    return new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z)));
  });

  const slab = (left, top, right, bottom) => {
    const shape = new THREE.Shape([[left, top], [right, top], [right, bottom], [left, bottom]].map(([x, z]) => new THREE.Vector2(x, -z)));
    shape.holes = holes;
    return shape;
  };
  const tiles = new THREE.Mesh(new THREE.ShapeGeometry(slab(-over, -over, w + over, d + over)).rotateX(-Math.PI / 2), floors.common);
  tiles.position.y = -0.012;
  tiles.receiveShadow = true;
  const plate = new THREE.Mesh(
    new THREE.ExtrudeGeometry(slab(-margin, -margin, w + margin, d + margin), { depth: SLAB, bevelEnabled: false }).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xb8b1a5, roughness: 0.95 }),
  );
  plate.position.y = -SLAB - 0.05;
  plate.castShadow = plate.receiveShadow = true;
  group.add(tiles, plate);
  fuse(group);
  return group;
}
