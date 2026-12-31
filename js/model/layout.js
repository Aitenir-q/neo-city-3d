// Turns traced room polygons into wall pieces, openings and a walkable grid. All units are metres.
const SNAP = 0.14;
const OPENING_REACH = 0.22;

export const WALL = { inner: 0.1, outer: 0.2 };
// How close the walking camera may come to the surface of a wall or door frame.
export const CLEARANCE = 0.26;

function clusters(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const groups = [];
  for (const v of sorted) {
    const last = groups[groups.length - 1];
    if (last && v - last[0] <= SNAP) last.push(v);
    else groups.push([v]);
  }
  const centres = groups.map((g) => g.reduce((a, b) => a + b, 0) / g.length);
  return (v) => {
    const best = centres.reduce((a, c) => (Math.abs(c - v) < Math.abs(a - v) ? c : a), centres[0]);
    return Math.abs(best - v) <= SNAP ? best : v;
  };
}

export function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i], zi = poly[i + 1], xj = poly[j], zj = poly[j + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function buildLayout(apartment) {
  const xs = apartment.rooms.flatMap((r) => r.poly.filter((_, i) => i % 2 === 0));
  const zs = apartment.rooms.flatMap((r) => r.poly.filter((_, i) => i % 2 === 1));
  const snapX = clusters(xs);
  const snapZ = clusters(zs);
  const rooms = apartment.rooms.map((r) => ({ ...r, poly: r.poly.map((v, i) => (i % 2 ? snapZ(v) : snapX(v))) }));

  const lines = new Map();
  for (const { poly } of rooms) {
    for (let i = 0; i < poly.length; i += 2) {
      const j = (i + 2) % poly.length;
      const [x0, z0, x1, z1] = [poly[i], poly[i + 1], poly[j], poly[j + 1]];
      const axis = Math.abs(x0 - x1) < Math.abs(z0 - z1) ? 'z' : 'x';
      const at = axis === 'z' ? x0 : z0;
      const [a, b] = axis === 'z' ? [z0, z1] : [x0, x1];
      if (Math.abs(a - b) < 0.02) continue;
      const key = `${axis}:${at.toFixed(3)}`;
      if (!lines.has(key)) lines.set(key, { axis, at, spans: [] });
      lines.get(key).spans.push([Math.min(a, b), Math.max(a, b)]);
    }
  }

  const segments = [];
  for (const { axis, at, spans } of lines.values()) {
    const cuts = [...new Set(spans.flat())].sort((a, b) => a - b);
    let previous = null;
    for (let i = 0; i + 1 < cuts.length; i++) {
      const mid = (cuts[i] + cuts[i + 1]) / 2;
      const count = spans.filter(([a, b]) => a < mid && b > mid).length;
      if (!count) { previous = null; continue; }
      const shared = count > 1;
      if (previous && previous.shared === shared) previous.to = cuts[i + 1];
      else segments.push((previous = { axis, at, from: cuts[i], to: cuts[i + 1], shared }));
    }
  }

  const openings = [];
  for (const kind of ['entry', 'doors', 'open', 'glass', 'windows']) {
    for (const [x0, z0, x1, z1] of apartment[kind]) {
      const axis = Math.abs(x0 - x1) < Math.abs(z0 - z1) ? 'z' : 'x';
      const raw = axis === 'z' ? x0 : z0;
      const [a, b] = axis === 'z' ? [z0, z1] : [x0, x1];
      const from = Math.min(a, b), to = Math.max(a, b);
      const near = segments
        .filter((s) => s.axis === axis && Math.abs(s.at - raw) <= OPENING_REACH && s.to > from && s.from < to)
        .sort((p, q) => Math.abs(p.at - raw) - Math.abs(q.at - raw))[0];
      if (near) openings.push({ kind, axis, at: near.at, from, to, shared: near.shared });
    }
  }

  const solid = [];
  for (const s of segments) {
    const holes = openings
      .filter((o) => o.axis === s.axis && Math.abs(o.at - s.at) < 0.01 && o.to > s.from && o.from < s.to)
      .sort((a, b) => a.from - b.from);
    let start = s.from;
    for (const hole of holes) {
      if (hole.from - start > 0.03) solid.push({ ...s, from: start, to: hole.from, capStart: start === s.from, capEnd: false });
      start = Math.max(start, hole.to);
    }
    if (s.to - start > 0.03) solid.push({ ...s, from: start, capStart: start === s.from, capEnd: true });
  }

  const allX = rooms.flatMap((r) => r.poly.filter((_, i) => i % 2 === 0));
  const allZ = rooms.flatMap((r) => r.poly.filter((_, i) => i % 2 === 1));
  const bounds = { minX: Math.min(...allX), maxX: Math.max(...allX), minZ: Math.min(...allZ), maxZ: Math.max(...allZ) };
  return { rooms, segments, solid, openings, columns: apartment.columns, bounds };
}

const barriersOf = (layout) => [
  ...[...layout.solid, ...layout.openings.filter((o) => o.kind === 'windows' || o.kind === 'entry')].map(footprint),
  ...layout.columns.map(({ x0, y0, x1, y1 }) => [x0, y0, x1, y1]),
];

const distanceTo = ([x0, z0, x1, z1], x, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));

// Distance from a point to the nearest wall surface.
export const wallDistance = (layout, x, z) => Math.min(...barriersOf(layout).map((area) => distanceTo(area, x, z)));

const BLOCKING = new Set(['bed', 'stand', 'sofa', 'armchair', 'coffee', 'tv', 'table', 'kitchen', 'fridge', 'wardrobe', 'cabinet', 'shelf', 'toilet', 'sink', 'shower', 'desk']);

const TALL = new Set(['fridge', 'wardrobe', 'shelf']);

// The floor area a wall occupies as it is drawn, door frames included.
function footprint(item) {
  const half = (item.shared ? WALL.inner : WALL.outer) / 2;
  const frame = 0.035;
  const from = item.from - (item.kind ? 0 : item.capStart ? half : frame);
  const to = item.to + (item.kind ? 0 : item.capEnd ? half : frame);
  return item.axis === 'x' ? [from, item.at - half, to, item.at + half] : [item.at - half, from, item.at + half, to];
}

export function buildGrid(layout, furniture, cell = 0.08) {
  const { minX, maxX, minZ, maxZ } = layout.bounds;
  const cols = Math.ceil((maxX - minX) / cell);
  const rows = Math.ceil((maxZ - minZ) / cell);
  const free = new Uint8Array(cols * rows);
  const centre = (i) => [minX + ((i % cols) + 0.5) * cell, minZ + (Math.floor(i / cols) + 0.5) * cell];

  for (let i = 0; i < free.length; i++) {
    const [x, z] = centre(i);
    if (layout.rooms.some((r) => pointInPolygon(x, z, r.poly))) free[i] = 1;
  }

  const block = (x0, z0, x1, z1, hits = () => true) => {
    const c0 = Math.max(0, Math.floor((x0 - minX) / cell));
    const c1 = Math.min(cols - 1, Math.floor((x1 - minX) / cell));
    const r0 = Math.max(0, Math.floor((z0 - minZ) / cell));
    const r1 = Math.min(rows - 1, Math.floor((z1 - minZ) / cell));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const [x, z] = centre(r * cols + c);
        if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && hits(x, z)) free[r * cols + c] = 0;
      }
    }
  };

  for (const area of barriersOf(layout)) {
    const [x0, z0, x1, z1] = area;
    block(x0 - CLEARANCE, z0 - CLEARANCE, x1 + CLEARANCE, z1 + CLEARANCE, (x, z) => distanceTo(area, x, z) < CLEARANCE);
  }
  const soft = Uint8Array.from(free);
  for (const f of furniture) {
    if (BLOCKING.has(f.kind)) block(f.x0 - 0.05, f.y0 - 0.05, f.x1 + 0.05, f.y1 + 0.05);
  }

  const index = (x, z) => {
    const c = Math.floor((x - minX) / cell), r = Math.floor((z - minZ) / cell);
    return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c;
  };
  return { cols, rows, cell, free, soft, centre, index };
}

function neighbours(grid, i, cells) {
  const { cols, rows } = grid;
  const c = i % cols, r = Math.floor(i / cols);
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const n = nr * cols + nc;
      if (!cells[n] || (dr && dc && (!cells[r * cols + nc] || !cells[nr * cols + c]))) continue;
      out.push([n, dr && dc ? Math.SQRT2 : 1]);
    }
  }
  return out;
}

// Furniture is solid for walking, except where honouring it would seal off part of the flat:
// then it only costs extra, so a path still gets through.
const cost = (grid, i) => (grid.free[i] ? 1 : 12);

export function findPath(grid, start, goal) {
  const from = grid.index(...start);
  const to = grid.index(...goal);
  if (from < 0 || to < 0) return [];
  const g = new Map([[from, 0]]);
  const parent = new Map();
  const h = (i) => {
    const dx = (i % grid.cols) - (to % grid.cols), dz = Math.floor(i / grid.cols) - Math.floor(to / grid.cols);
    return Math.hypot(dx, dz);
  };
  const open = queue();
  open.push([h(from), from]);
  const closed = new Set();
  let best = from;
  while (open.size()) {
    const [, current] = open.pop();
    if (closed.has(current)) continue;
    closed.add(current);
    if (grid.free[current] && h(current) < h(best)) best = current;
    if (current === to) break;
    for (const [next, step] of neighbours(grid, current, grid.soft)) {
      const value = g.get(current) + step * cost(grid, next);
      if (value < (g.get(next) ?? Infinity)) {
        g.set(next, value);
        parent.set(next, current);
        open.push([value + h(next), next]);
      }
    }
  }
  const end = closed.has(to) && grid.free[to] ? to : best;
  const path = [];
  for (let i = end; i !== undefined && i !== from; i = parent.get(i)) path.unshift(i);
  return smooth(grid, [start, ...path.map(grid.centre)]);
}

// A binary heap of [priority, value] pairs, smallest first.
function queue() {
  const items = [];
  const swap = (i, j) => { [items[i], items[j]] = [items[j], items[i]]; };
  return {
    size: () => items.length,
    push(item) {
      items.push(item);
      for (let i = items.length - 1; i > 0;) {
        const up = (i - 1) >> 1;
        if (items[up][0] <= items[i][0]) break;
        swap(i, up);
        i = up;
      }
    },
    pop() {
      const top = items[0], last = items.pop();
      if (items.length) {
        items[0] = last;
        for (let i = 0; ;) {
          const left = 2 * i + 1;
          if (left >= items.length) break;
          const child = left + 1 < items.length && items[left + 1][0] < items[left][0] ? left + 1 : left;
          if (items[i][0] <= items[child][0]) break;
          swap(i, child);
          i = child;
        }
      }
      return top;
    },
  };
}

function clear(grid, a, b) {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (grid.cell / 2));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const n = grid.index(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
    if (n < 0 || !grid.free[n]) return false;
  }
  return true;
}

function smooth(grid, points) {
  const out = [points[0]];
  let i = 0;
  while (i < points.length - 1) {
    let j = points.length - 1;
    while (j > i + 1 && !clear(grid, points[i], points[j])) j--;
    out.push(points[j]);
    i = j;
  }
  return out.slice(1);
}

// Rounds the corners of a path wherever the curve still keeps clear of the walls.
export function roundPath(grid, points) {
  const out = [points[0]];
  const towards = (from, to, distance) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    return [from[0] + ((to[0] - from[0]) * distance) / length, from[1] + ((to[1] - from[1]) * distance) / length];
  };
  for (let i = 1; i < points.length - 1; i++) {
    const [a, corner, b] = [points[i - 1], points[i], points[i + 1]];
    const radius = Math.min(0.55, Math.hypot(a[0] - corner[0], a[1] - corner[1]) / 2, Math.hypot(b[0] - corner[0], b[1] - corner[1]) / 2);
    const start = towards(corner, a, radius), end = towards(corner, b, radius);
    const curve = Array.from({ length: 11 }, (_, k) => {
      const t = k / 10, u = 1 - t;
      return [0, 1].map((axis) => u * u * start[axis] + 2 * u * t * corner[axis] + t * t * end[axis]);
    });
    const allowed = curve.every((p) => grid.soft[grid.index(p[0], p[1])]);
    out.push(...(allowed ? curve : [corner]));
  }
  if (points.length > 1) out.push(points.at(-1));
  return out;
}

export function entryPoint(layout) {
  const door = layout.openings.find((o) => o.kind === 'entry');
  const mid = (door.from + door.to) / 2;
  for (const side of [-0.65, 0.65]) {
    const p = door.axis === 'x' ? [mid, door.at + side] : [door.at + side, mid];
    if (layout.rooms.some((r) => pointInPolygon(p[0], p[1], r.poly))) {
      const inward = door.axis === 'x' ? [0, Math.sign(side)] : [Math.sign(side), 0];
      return { position: p, inward };
    }
  }
  throw new Error('Входная дверь не примыкает ни к одной комнате');
}

// Share of the way from a to b at which the first wall is met; 1 when nothing is in between.
function reach(walls, [ax, az], [bx, bz]) {
  let first = 1;
  for (const w of walls) {
    const [a0, b0, a1, b1] = w.axis === 'x' ? [az, bz, ax, bx] : [ax, bx, az, bz];
    if ((a0 - w.at) * (b0 - w.at) >= 0) continue;
    const t = (w.at - a0) / (b0 - a0);
    const cross = a1 + t * (b1 - a1);
    if (cross >= w.from - 0.05 && cross <= w.to + 0.05) first = Math.min(first, t);
  }
  return first;
}

// How far the eye can travel on average across the picture when looking from `from` towards `aim`.
// A wall within a step of the eye spoils the picture, however far one sees past it.
function openness(walls, from, aim) {
  const heading = Math.atan2(aim[1] - from[1], aim[0] - from[0]);
  const range = 5;
  return [-0.7, -0.35, 0, 0.35, 0.7].reduce((sum, turn) => {
    const free = range * reach(walls, from, [from[0] + Math.cos(heading + turn) * range, from[1] + Math.sin(heading + turn) * range]);
    return sum + (free < 1.4 ? free - 3 : free);
  }, 0) / 5;
}

// Where to stand to see a room well: a spot with as much of its furniture in sight as possible,
// from a few steps away and without a wall filling the picture.
export function roomViewpoint(layout, grid, room, furniture) {
  const xs = room.poly.filter((_, i) => i % 2 === 0);
  const zs = room.poly.filter((_, i) => i % 2 === 1);
  const middle = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const items = furniture
    .filter((f) => f.kind !== 'rug')
    .map((f) => ({ at: [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2], weight: Math.sqrt((f.x1 - f.x0) * (f.y1 - f.y0)) }))
    .filter(({ at }) => pointInPolygon(at[0], at[1], room.poly));
  // Cupboards as tall as a person close the view like walls; what shows through a door is not this room.
  const doors = layout.openings.filter((o) => o.kind === 'doors' || o.kind === 'entry');
  const barriers = [...layout.solid, ...doors, ...[...furniture.filter((f) => TALL.has(f.kind)), ...layout.columns].flatMap(({ x0, y0, x1, y1 }) => [
    { axis: 'x', at: y0, from: x0, to: x1 }, { axis: 'x', at: y1, from: x0, to: x1 },
    { axis: 'z', at: x0, from: y0, to: y1 }, { axis: 'z', at: x1, from: y0, to: y1 },
  ])];
  let best = null, focus = middle, score = -Infinity;
  // In a room filled by furniture the only places to stand are inside its footprint.
  const inside = (cells) => cells.some((open, i) => open && pointInPolygon(...grid.centre(i), room.poly));
  const cells = inside(grid.free) ? grid.free : grid.soft;
  const candidates = [];
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] && pointInPolygon(...grid.centre(i), room.poly)) candidates.push(i);
  }
  // Every other cell in each direction is plenty, unless the room is tiny.
  const sparse = candidates.filter((i) => (i % grid.cols) % 2 === 0 && Math.floor(i / grid.cols) % 2 === 0);
  for (const i of sparse.length > 3 ? sparse : candidates) {
    const [x, z] = grid.centre(i);
    const seen = items.filter(({ at }) => reach(layout.solid, [x, z], at) === 1);
    const total = seen.reduce((sum, s) => sum + s.weight, 0);
    const aim = total ? [0, 1].map((k) => seen.reduce((sum, s) => sum + s.at[k] * s.weight, 0) / total) : middle;
    const distance = Math.hypot(x - aim[0], z - aim[1]);
    // Standing right under wall units or beside a wardrobe fills half the picture with a cupboard.
    const crowded = furniture.some((f) => (TALL.has(f.kind) || f.kind === 'kitchen')
      && x > f.x0 - 0.55 && x < f.x1 + 0.55 && z > f.y0 - 0.55 && z < f.y1 + 0.55);
    // Beside a dining table its lamp hangs right in front of the eyes.
    const lamp = furniture.some((f) => f.kind === 'table' && Math.hypot(x - (f.x0 + f.x1) / 2, z - (f.y0 + f.y1) / 2) < 1.5);
    const value = total + Math.min(distance, 3.4) * 0.7 + openness(barriers, [x, z], aim) * 1.1 - (crowded ? 2.5 : 0) - (lamp ? 1.5 : 0);
    if (value > score) { score = value; best = [x, z]; focus = aim; }
  }
  return { position: best ?? middle, focus };
}
