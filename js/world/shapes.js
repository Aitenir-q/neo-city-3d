// Flat and extruded shapes for the ground, drawn from outlines on the master plan. Outlines are flat lists of plan
// pixels, [u, v, u, v, ...]; lines are lists of points.
import * as THREE from 'three';
import { MASTERPLAN } from '../data/project.js?v=a3d909a916';

const { pxPerMetre, centre } = MASTERPLAN;
export const toWorld = (u, v) => [(u - centre[0]) / pxPerMetre, (v - centre[1]) / pxPerMetre];

export const chunk = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]);
export const closed = (flat) => [...chunk(flat), [flat[0], flat[1]]];
export const world = (points) => points.map(([u, v]) => toWorld(u, v));
export const pairs = (flat) => world(chunk(flat));

const contour = (Kind, flat) => new Kind(pairs(flat).map(([x, z]) => new THREE.Vector2(x, -z)));

function outline(flat, holes = []) {
  const shape = contour(THREE.Shape, flat);
  shape.holes = holes.map((hole) => contour(THREE.Path, hole));
  return shape;
}

export function ground(flat, material, y) {
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(outline(flat)), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

export function slab(flat, height, side, top, holes) {
  const geometry = new THREE.ExtrudeGeometry(outline(flat, holes), { depth: height, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, [top, side]);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// For every point of a line, how far to go for each unit of distance to its right.
function mitres(points, loop) {
  const way = (a, b) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  };
  return points.map((p, i) => {
    const before = points[i - 1] ?? (loop ? points.at(-1) : null), after = points[i + 1] ?? (loop ? points[0] : null);
    const a = before ? way(before, p) : way(p, after), b = after ? way(p, after) : a;
    // In a sharp corner the joint is cut short.
    const k = 1 / Math.max(0.4, 1 + a[0] * b[0] + a[1] * b[1]);
    return [-(a[1] + b[1]) * k, (a[0] + b[0]) * k];
  });
}

// A band of even width along a line on the ground, in metres; a closed line ends in its first point. With `rise` it
// stands up from `y` like a kerb.
export function ribbon(points, width, material, y, rise = 0) {
  const loop = points.length > 2 && points[0][0] === points.at(-1)[0] && points[0][1] === points.at(-1)[1];
  const line = loop ? points.slice(0, -1) : points;
  const sides = mitres(line, loop), half = width / 2;
  if (loop) [line, sides].forEach((list) => list.push(list[0]));
  const position = [], uv = [], index = [];
  // One strip of the surface: two rows of points along the line, the first to the right of the second as seen from outside.
  const strip = (first, second) => {
    const from = position.length / 3;
    let length = 0;
    line.forEach((p, i) => {
      if (i) length += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]);
      for (const [out, up, across] of [first, second]) {
        position.push(p[0] + sides[i][0] * out, y + up, p[1] + sides[i][1] * out);
        uv.push(length, across);
      }
      if (i) index.push(from + 2 * i - 2, from + 2 * i, from + 2 * i - 1, from + 2 * i - 1, from + 2 * i, from + 2 * i + 1);
    });
  };
  strip([half, rise, 0], [-half, rise, width]);
  if (rise) {
    strip([half, 0, 0], [half, rise, rise]);
    strip([-half, rise, 0], [-half, 0, rise]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = rise > 0.3;
  return mesh;
}

// The box round an outline, along its longest side; near enough for the soft light, which has no sharp edges.
export function blockOf(flat, h) {
  const points = pairs(flat);
  const sides = points.map(([x, z], i) => [points[(i + 1) % points.length][0] - x, points[(i + 1) % points.length][1] - z]);
  const [dx, dz] = sides.reduce((a, b) => (Math.hypot(...b) > Math.hypot(...a) ? b : a));
  const turn = -Math.atan2(dz, dx), cos = Math.cos(turn), sin = Math.sin(turn);
  const along = points.map(([x, z]) => x * cos - z * sin), across = points.map(([x, z]) => x * sin + z * cos);
  const [a0, a1, b0, b1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)];
  const a = (a0 + a1) / 2, b = (b0 + b1) / 2;
  return { x: a * cos + b * sin, z: -a * sin + b * cos, turn, w: a1 - a0, d: b1 - b0, h };
}

// Rounds an outline or, without `loop`, a line, so that banks and lawns do not look faceted.
export function smoothed(flat, loop = true) {
  const curve = new THREE.CatmullRomCurve3(chunk(flat).map(([u, v]) => new THREE.Vector3(u, 0, v)), loop, 'centripetal');
  return curve.getPoints(flat.length * 3).slice(0, loop ? -1 : undefined).flatMap((p) => [p.x, p.z]);
}

// Rounds only the corners of an outline and leaves its sides straight.
export function rounded(flat, radius) {
  const points = chunk(flat);
  return points.flatMap((p, i) => {
    const towards = (q) => new THREE.Vector2(...p).lerp(new THREE.Vector2(...q), Math.min(radius / Math.hypot(q[0] - p[0], q[1] - p[1]), 0.45));
    const bend = new THREE.QuadraticBezierCurve(towards(points.at(i - 1)), new THREE.Vector2(...p), towards(points[(i + 1) % points.length]));
    return bend.getPoints(6).flatMap((q) => [q.x, q.y]);
  });
}

// A line at a distance to the right of another.
export function beside(points, distance) {
  const sides = mitres(points, false);
  return points.map(([u, v], i) => [u + sides[i][0] * distance, v + sides[i][1] * distance]);
}

// Points every `step` along a line, as [u, v, direction].
export function along(points, step, start = 0) {
  const spots = [];
  let rest = start;
  for (let i = 0; i + 1 < points.length; i++) {
    const [[u0, v0], [u1, v1]] = [points[i], points[i + 1]];
    const length = Math.hypot(u1 - u0, v1 - v0);
    for (; rest < length; rest += step) spots.push([u0 + ((u1 - u0) * rest) / length, v0 + ((v1 - v0) * rest) / length, Math.atan2(v1 - v0, u1 - u0)]);
    rest -= length;
  }
  return spots;
}
