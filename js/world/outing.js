// The walk outdoors: where a visitor on foot can go, and the places worth seeing.
import * as THREE from 'three';
import { findPath } from '../model/layout.js?v=f8f2170ace';
import { PLAZA, PLAZA_GROUNDS } from './plaza.js?v=f8f2170ace';
import { chunk, pairs, toWorld, world } from './shapes.js?v=f8f2170ace';
import { GROUNDS } from './yard.js?v=f8f2170ace';

// Each place is [name, plan position of the visitor, what they look at].
const PLACES = [
  ['Площадь', [505, 700], [800, 760]],
  ['Торговая улица', [866, 560], [862, 800]],
  ['Сад', [1034, 682], [1050, 780]],
  ['Бассейн', [1181, 640], [1132, 592]],
  ['Пруд', [1346, 912], [1235, 850]],
  ['Детская площадка', [1543, 1117], [1582, 1172]],
].map(([name, at, focus]) => ({ name, position: toWorld(...at), focus: toWorld(...focus) }));

const CELL = 0.5, CLEARANCE = 0.45;
// The part of the plan that is mapped, in metres.
const [MIN_X, MIN_Z] = toWorld(395, 380), [MAX_X, MAX_Z] = toWorld(1690, 1310);

// The plan is painted in black and white and read back dot by dot. Outlines are flat lists in metres.
function board(cell) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: Math.ceil((MAX_X - MIN_X) / cell), height: Math.ceil((MAX_Z - MIN_Z) / cell) });
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.scale(1 / cell, 1 / cell);
  g.translate(-MIN_X, -MIN_Z);
  g.lineJoin = 'round';
  const trace = (points) => {
    g.beginPath();
    points.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x, z));
  };
  const all = (colour) => {
    g.fillStyle = colour;
    g.fillRect(MIN_X, MIN_Z, MAX_X - MIN_X, MAX_Z - MIN_Z);
  };
  // With `grow` it reaches so far beyond its outline.
  const area = (points, colour, grow = 0) => {
    trace(points);
    g.closePath();
    g.fillStyle = g.strokeStyle = colour;
    g.fill();
    if (!grow) return;
    g.lineWidth = grow * 2;
    g.stroke();
  };
  const line = (points, width, colour) => {
    trace(points);
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.stroke();
  };
  const round = ([x, z], r, colour) => {
    g.beginPath();
    g.arc(x, z, r, 0, 7);
    g.fillStyle = colour;
    g.fill();
  };
  return { canvas, all, area, line, round, read: () => g.getImageData(0, 0, canvas.width, canvas.height).data };
}

// `walls` and `obstacles` are outlines in metres, `posts` are what stands in the way as [x, z, radius].
export function createOuting({ walls, obstacles, posts }) {
  const map = board(CELL), { width: cols, height: rows } = map.canvas;
  map.all('#000');
  for (const flat of [PLAZA, ...GROUNDS.paved]) map.area(pairs(flat), '#fff');
  for (const flat of [...PLAZA_GROUNDS.lawns, ...GROUNDS.lawns]) map.area(pairs(flat), '#000');
  for (const [width, points] of [...PLAZA_GROUNDS.paths, ...GROUNDS.paths]) map.line(world(points), width, '#fff');
  for (const flat of GROUNDS.floors) map.area(pairs(flat), '#fff');
  for (const flat of GROUNDS.closed) map.area(pairs(flat), '#000', CLEARANCE);
  for (const [from, to, width] of GROUNDS.planters) map.line(world([from, to]), width + 2 * CLEARANCE, '#000');
  for (const flat of [...walls, ...obstacles]) map.area(chunk(flat), '#000', CLEARANCE);
  for (const [x, z, r] of posts) map.round([x, z], r + CLEARANCE, '#000');
  const dots = map.read(), free = Uint8Array.from({ length: cols * rows }, (_, i) => (dots[i * 4] > 128 ? 1 : 0));

  // What cannot be seen through.
  map.all('#fff');
  for (const flat of walls) map.area(chunk(flat), '#000');
  const open = map.read();

  // Where grass grows, much finer: a kerb is narrower than a cell.
  const turf = board(CELL / 2);
  turf.all('#000');
  for (const flat of [...PLAZA_GROUNDS.lawns, ...GROUNDS.lawns]) turf.area(pairs(flat), '#fff');
  for (const flat of [...PLAZA_GROUNDS.lawns, ...GROUNDS.lawns]) turf.line(world([...chunk(flat), ...chunk(flat).slice(0, 2)]), 0.9, '#000');
  for (const [width, points] of [...PLAZA_GROUNDS.paths, ...GROUNDS.paths]) turf.line(world(points), width + 0.7, '#000');
  for (const flat of [...GROUNDS.floors, ...GROUNDS.closed]) turf.area(pairs(flat), '#000', 0.4);
  for (const [u, v, r] of GROUNDS.rounds) turf.round(toWorld(u, v), r / 4.27 + 0.2, '#000');
  for (const flat of walls) turf.area(chunk(flat), '#000');

  const grid = {
    cols, rows, cell: CELL, free, soft: free,
    centre: (i) => [MIN_X + ((i % cols) + 0.5) * CELL, MIN_Z + (Math.floor(i / cols) + 0.5) * CELL],
    index(x, z) {
      const c = Math.floor((x - MIN_X) / CELL), r = Math.floor((z - MIN_Z) / CELL);
      return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c;
    },
  };
  // How far one gets on the straight way towards `to` before the first wall.
  function before(from, to) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    let last = from;
    for (let s = 0; s <= length; s += CELL / 2) {
      const spot = [0, 1].map((axis) => from[axis] + ((to[axis] - from[axis]) * s) / length), i = grid.index(...spot);
      if (i < 0 || !open[i * 4]) break;
      last = spot;
    }
    return last;
  }
  const inSight = (from, to) => {
    const end = before(from, to);
    return Math.hypot(end[0] - to[0], end[1] - to[1]) < 1;
  };
  const away = ([x, z], i) => Math.hypot(PLACES[i].position[0] - x, PLACES[i].position[1] - z);
  return {
    // As createWalk() wants it, see flatGround() in walk.js.
    grid, eye: 1.95, pace: 3.2, speed: 4.5, tilt: 0.05, ring: 0.52, near: 0.2, far: 8000,
    view: (place) => PLACES[place],
    lens: (_, aspect) => (aspect < 1 ? 78 : 62),
    // The nearest place is the one the visitor is at.
    partAt: (x, z) => PLACES.reduce((best, _, i) => (away([x, z], i) < away([x, z], best) ? i : best), 0),
    touched({ ray: { origin, direction } }, _, from) {
      if (direction.y > -0.01) return null;
      const far = Math.min((0.35 - origin.y) / direction.y, 90);
      return before(from, [origin.x + direction.x * far, origin.z + direction.z * far]);
    },
    places: PLACES, middle: new THREE.Vector3((MIN_X + MAX_X) / 2, 0, (MIN_Z + MAX_Z) / 2), radius: 190,
    hidden: (eye, { x, z }) => !inSight([eye.x, eye.z], [x, z]),
    // Where one standing in place `from` heads first to get to place `to`: straight there or to the last corner in sight.
    towards(from, to) {
      const start = PLACES[from].position, end = PLACES[to].position;
      return inSight(start, end) ? end : findPath(grid, start, end).findLast((spot) => inSight(start, spot)) ?? end;
    },
    turf: { lawns: turf.canvas, span: [MIN_X, MIN_Z, MAX_X - MIN_X, MAX_Z - MIN_Z] },
  };
}
