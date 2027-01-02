// Bodies of people. Each part (a jacket, trousers, a head) is described as a few round shapes that melt into each
// other, and the skin over them is worked out as a mesh; clothes made this way hang softly instead of looking like
// tubes. Metres; a figure stands on the ground at 0 and looks along +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish } from './steps.js?v=419f967728';

const { hypot, max, min, sin, sign, sqrt } = Math;

// Distances from a point to the shapes the bodies are made of.
function limb([ax, ay, az], [bx, by, bz], ra, rb) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az, h = px * dx + py * dy + pz * dz, k = h - l2;
    const x2 = (px * l2 - dx * h) ** 2 + (py * l2 - dy * h) ** 2 + (pz * l2 - dz * h) ** 2, y2 = h * h * l2, z2 = k * k * l2;
    const edge = sign(rr) * rr * rr * x2;
    if (sign(k) * a2 * z2 > edge) return sqrt(x2 + z2) * il2 - rb;
    if (sign(h) * a2 * y2 < edge) return sqrt(x2 + y2) * il2 - ra;
    return (sqrt(x2 * a2 * il2) + h * rr) * il2 - ra;
  };
}
const egg = ([cx, cy, cz], [rx, ry, rz]) => (x, y, z) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = hypot(a, b, c);
  return k0 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / hypot(a / rx, b / ry, c / rz);
};
const melt = (a, b, k) => { const h = max(k - Math.abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const joined = (k, ...shapes) => (x, y, z) => shapes.reduce((d, shape) => melt(d, shape(x, y, z), k), 9);
const without = (shape, other, k) => (x, y, z) => -melt(-shape(x, y, z), other(x, y, z), k);
const above = (shape, level) => (x, y, z) => -melt(-shape(x, y, z), y - level, 0.016);
const below = (shape, level) => (x, y, z) => -melt(-shape(x, y, z), level - y, 0.016);
// Creases of cloth.
const creased = (shape, deep) => (x, y, z) => shape(x, y, z) + deep * (sin(21 * x + 9 * y + 3 * sin(11 * z + 5 * y)) * sin(47 * y + 17 * z + 4 * sin(13 * x)) + 0.7 * sin(33 * x + 71 * y + 5 * sin(19 * z + 7 * x)));

// How much of the sky gets to a spot whose surface looks along n, from 0 to 1: less the sooner something else comes in the way.
function openness(field, x, y, z, nx, ny, nz) {
  const shut = (far) => max(0, 1 - max(field(x + nx * far, y + ny * far, z + nz * far), 0) / (far * 0.8)), wide = shut(0.18);
  // Nothing there, and so nothing nearer either.
  return wide ? 1 - 0.4 * wide - 0.6 * shut(0.06) : 1;
}

// The surface where `field` is 0, with one corner in every cell that it passes through. Works in steps (steps.js).
function* grown(field, [...box], cell) {
  // The outermost cells get no faces.
  const [x0, y0, z0] = box.splice(0, 3).map((v) => v - cell), [x1, y1, z1] = box.map((v) => v + cell);
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  const value = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  // Where the middle of a block is far from the surface, all of the block is.
  const BLOCK = 5, clear = BLOCK * cell * 1.2;
  for (let c = 0; c < nz; c += BLOCK, yield) for (let b = 0; b < ny; b += BLOCK) for (let a = 0; a < nx; a += BLOCK) {
    const middle = field(x0 + (a + 2) * cell, y0 + (b + 2) * cell, z0 + (c + 2) * cell), far = Math.abs(middle) > clear;
    for (let k = c; k < min(nz, c + BLOCK); k++) for (let j = b; j < min(ny, b + BLOCK); j++) for (let i = a; i < min(nx, a + BLOCK); i++) {
      value[at(i, j, k)] = far ? middle : field(x0 + i * cell, y0 + j * cell, z0 + k * cell);
    }
  }
  const corner = new Int32Array(value.length).fill(-1), position = [], normal = [], index = [];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8), e = cell * 0.35;
  for (let k = 0; k < nz - 1; k++, yield) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0;
    for (let c = 0; c < 8; c++) { v[c] = value[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) inside++; }
    if (!inside || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGES) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t;
      sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      n++;
    }
    const x = x0 + (i + sx / n) * cell, y = y0 + (j + sy / n) * cell, z = z0 + (k + sz / n) * cell;
    corner[at(i, j, k)] = position.length / 3;
    position.push(x, y, z);
    const gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e), g = hypot(gx, gy, gz) || 1;
    normal.push(gx / g, gy / g, gz / g);
  }
  // A face for every edge of the grid that the surface crosses.
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = value[at(i, j, k)] < 0;
    for (const [there, a, b, c, d] of [
      [at(i + 1, j, k), at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k)],
      [at(i, j + 1, k), at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1)],
      [at(i, j, k + 1), at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k)],
    ]) {
      if (value[there] < 0 === here) continue;
      const [p, q, r, s] = (here ? [a, b, c, d] : [d, c, b, a]).map((cellAt) => corner[cellAt]);
      index.push(p, q, r, p, r, s);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.setIndex(index);
  return geometry;
}
const skin = (...what) => finish(grown(...what));

// A level cut through `field` comes out rounded, a little differently in every cell; this makes the hem sharp again.
function hemmed(geometry, field, hem, cell) {
  const { position } = geometry.attributes, e = cell * 0.1;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) >= hem + cell) continue;
    const x = position.getX(i), z = position.getZ(i), inside = field(x, hem, z);
    position.setY(i, hem);
    if (inside < -cell * 1.5) continue;
    const gx = field(x + e, hem, z) - field(x - e, hem, z), gz = field(x, hem, z + e) - field(x, hem, z - e), g = hypot(gx, gz) || 1;
    position.setX(i, x - (gx / g) * inside);
    position.setZ(i, z - (gz / g) * inside);
  }
  return geometry;
}

// What takes which colour of a person, see people.js.
export const SLOTS = { skin: 0, top: 1, bottom: 2, hair: 3, shoes: 4 };
function dyed(geometry, slot) {
  geometry.setAttribute('slot', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(SLOTS[slot]), 1));
  return geometry;
}
// Tells people.js where on a piece of clothing each corner lies: [aside, up]. Whatever is `off` the piece itself, like
// the sleeves of a jacket, is moved far aside; the faces along such a border get corners of their own.
function measured(geometry, up, off = () => false) {
  const { position } = geometry.attributes, apart = Array.from({ length: position.count }, (_, i) => off(position.getX(i), position.getY(i), position.getZ(i)));
  const from = apart.map((_, i) => i), copies = new Map(), index = [...geometry.index.array];
  for (let t = 0; t < index.length; t += 3) {
    const corners = index.slice(t, t + 3);
    if (!corners.some((i) => apart[i])) continue;
    corners.forEach((i, k) => {
      if (apart[i]) return;
      if (!copies.has(i)) copies.set(i, from.push(i) - 1);
      index[t + k] = copies.get(i);
    });
  }
  const placed = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) placed.setAttribute(name, new THREE.Float32BufferAttribute(from.flatMap((i) => [0, 1, 2].map((k) => geometry.attributes[name].array[i * 3 + k])), 3));
  placed.setAttribute('uv', new THREE.Float32BufferAttribute(from.flatMap((i, n) => [n >= apart.length || apart[i] ? 3 : position.getX(i), position.getY(i) - up]), 2));
  placed.setIndex(index);
  return placed;
}

// The parts that are alike in everyone are made once.
const made = new Map();
const once = (key, make) => made.get(key) ?? made.set(key, make()).get(key);

// The head, its origin in the middle of the skull. The face is painted: `woman` picks the picture.
const head = (woman, coarse) => once(`head/${woman}`, () => {
  const skull = joined(0.045, egg([0, 0.022, -0.012], [0.074, 0.098, 0.093]), egg([0, -0.042, 0.02], [woman ? 0.054 : 0.059, 0.074, 0.067]));
  const face = joined(0.014,
    without(joined(0.03, skull, egg([0, -0.1, 0.052], [woman ? 0.02 : 0.026, 0.018, 0.02])), joined(0.004, egg([0.031, 0.006, 0.1], [0.019, 0.013, 0.02]), egg([-0.031, 0.006, 0.1], [0.019, 0.013, 0.02])), 0.02),
    limb([0, 0.008, 0.077], [0, -0.03, 0.094], 0.006, 0.0115), egg([0, -0.066, 0.075], [0.021, 0.009, 0.012]),
    egg([0.075, -0.012, -0.004], [0.009, 0.029, 0.017]), egg([-0.075, -0.012, -0.004], [0.009, 0.029, 0.017]));
  const whole = joined(0.03, face, limb([0, -0.07, -0.018], [0, -0.2, -0.03], woman ? 0.043 : 0.052, woman ? 0.046 : 0.056));
  const geometry = skin(whole, [-0.1, -0.24, -0.13, 0.1, 0.14, 0.13], coarse ? 0.017 : 0.0105), { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), front = position.getZ(i) > -0.01;
    uv.setXY(i, (woman ? 0.5 : 0) + 0.5 * (front ? THREE.MathUtils.clamp(x / 0.2 + 0.5, 0.02, 0.98) : x > 0 ? 0.98 : 0.02), front ? THREE.MathUtils.clamp((position.getY(i) + 0.13) / 0.25, 0.02, 0.98) : 0.02);
  }
  return dyed(geometry, 'skin');
});

const hair = (style, coarse) => once(`hair/${style}`, () => {
  const long = style === 'long', cap = egg([0, 0.034, -0.02], [0.084, 0.098, 0.102]);
  const shapes = { short: [], bun: [egg([0, 0.055, -0.135], [0.042, 0.042, 0.038])], bob: [limb([0, 0, -0.03], [0, -0.07, -0.035], 0.092, 0.09)], long: [limb([0, 0, -0.035], [0, -0.22, -0.055], 0.09, 0.075)] }[style];
  const open = joined(0.02, egg([0, -0.045, 0.085], [0.07, 0.108, 0.085]), egg([0, -0.17, 0.03], [0.08, 0.13, 0.075]));
  const whole = above(without(creased(joined(0.03, cap, ...shapes), 0.002), open, 0.02), long ? -0.26 : style === 'bob' ? -0.115 : -0.075);
  const geometry = skin(whole, [-0.12, -0.29, -0.2, 0.12, 0.16, 0.11], coarse ? 0.022 : 0.015), { position, uv } = geometry.attributes;
  // Strands run down from the crown.
  for (let i = 0; i < position.count; i++) uv.setXY(i, Math.atan2(Math.abs(position.getX(i)), position.getZ(i) + 0.02), position.getY(i));
  return dyed(geometry, 'hair');
});

const hand = (coarse) => once('hand', () => dyed(skin(joined(0.012,
  egg([0, -0.045, 0], [0.016, 0.045, 0.034]), limb([0, 0.05, 0], [0, -0.02, 0], 0.024, 0.021), limb([0, -0.075, -0.018], [0.008, -0.15, -0.012], 0.0095, 0.007), limb([0, -0.08, -0.003], [0.008, -0.16, 0], 0.0095, 0.007),
  limb([0, -0.078, 0.013], [0.008, -0.148, 0.014], 0.0095, 0.007), limb([0.002, -0.03, 0.026], [0.014, -0.09, 0.048], 0.0105, 0.008)), [-0.035, -0.18, -0.05, 0.035, 0.08, 0.07], coarse ? 0.017 : 0.0115), 'skin'));

const shoe = (coarse) => once('shoe', () => dyed(measured(skin(below(above(joined(0.03, egg([0, 0.035, 0.082], [0.043, 0.042, 0.093]), egg([0, 0.04, -0.03], [0.037, 0.05, 0.056]), limb([0, 0.04, -0.03], [0, 0.11, -0.035], 0.038, 0.04)), 0), 0.12), [-0.07, -0.025, -0.12, 0.07, 0.145, 0.21], coarse ? 0.022 : 0.0185), 0), 'shoes'));

// Puts a part made at the origin, hanging along -y, so that it goes on from `from` to `to`.
function continued(geometry, from, to, roll = 0) {
  const way = new THREE.Vector3().subVectors(new THREE.Vector3(...to), new THREE.Vector3(...from)).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), way);
  return geometry.clone().rotateY(roll).applyQuaternion(turn).translate(...to);
}

// `legs` are [knee, ankle, turn of the foot, lift of the heel], `arms` are [elbow, wrist, hidden hand], left first.
// `seat` is the height of the hips. `wear` is 'trousers', 'dress' or 'coat'. Works in steps (steps.js).
export function* createFigure({ woman = false, seat = 0.93, legs, arms, wear = 'trousers', cut = 'short', nod = 0, look = 0, coarse = false, extra = [] }) {
  const up = seat - 0.93, wide = woman ? 0.143 : 0.166, sitting = seat < 0.8;
  const [y, cell] = [(v) => v + up, coarse ? 0.04 : 0.024];
  const parts = [], sides = [1, -1];
  const hips = sides.map((s) => [s * 0.082, seat, 0]);
  const shoulders = sides.map((s) => [s * wide, y(1.405), -0.014]);
  const box = (points, pad) => [0, 1, 2].map((k) => min(...points.map((p) => p[k])) - pad).concat([0, 1, 2].map((k) => max(...points.map((p) => p[k])) + pad));

  const bare = wear === 'dress';
  const thigh = bare ? 0.064 : woman ? 0.076 : 0.08, calf = bare ? 0.043 : woman ? 0.046 : 0.056, ankle = bare ? 0.03 : woman ? 0.041 : 0.05;
  const legShapes = legs.flatMap(([knee, foot], i) => [limb(hips[i], knee, thigh, calf + 0.007), limb(knee, foot, calf + 0.004, ankle)]);
  const pelvis = egg([0, y(0.965), -0.012], [woman ? 0.152 : 0.145, 0.12, 0.11]);
  const cloth = bare ? joined(0.02, ...legShapes) : creased(joined(0.035, pelvis, ...legShapes), 0.002);
  parts.push(dyed(measured(hemmed(yield* grown(above(cloth, 0.035), box([...hips, ...legs.flatMap(([a, b]) => [a, b]), [0, y(1.06), 0], [0, seat, -0.12]], 0.1), cell), cloth, 0.035, cell), up), bare ? 'skin' : 'bottom'));
  yield;

  const chest = [
    egg([0, y(1.27), 0], [woman ? 0.132 : 0.16, 0.19, woman ? 0.096 : 0.112]), egg([0, y(1.09), 0], [woman ? 0.118 : 0.143, 0.18, 0.102]), limb([0, y(1.38), -0.02], [0, y(1.468), -0.026], 0.075, 0.057),
    // From the neck down to the shoulders.
    ...shoulders.map(([x, , z]) => limb([x * 0.2, y(1.452), -0.024], [x * 0.96, y(1.4), z], 0.052, 0.05)),
  ];
  if (woman) for (const s of sides) chest.push(egg([s * 0.058, y(1.285), 0.07], [0.054, 0.056, 0.048]));
  const sleeves = arms.flatMap(([elbow, wrist], i) => [limb(shoulders[i], elbow, woman ? 0.045 : 0.054, woman ? 0.037 : 0.044), limb(elbow, wrist, woman ? 0.037 : 0.044, woman ? 0.029 : 0.034)]);
  let hem = y(0.89);
  if (wear !== 'trousers') {
    hem = sitting ? y(0.86) : wear === 'coat' ? 0.62 : 0.5;
    chest.push(egg([0, y(0.98), 0], [0.162, 0.16, 0.126]));
    if (sitting) for (const [i, [knee]] of legs.entries()) chest.push(limb([hips[i][0], seat + 0.01, 0.02], [knee[0], knee[1] + 0.012, knee[2] - 0.03], 0.088, 0.075));
    else chest.push(limb([0, y(0.98), 0], [0, hem - 0.1, 0.01], wear === 'coat' ? 0.165 : 0.142, wear === 'coat' ? 0.2 : 0.225));
  } else chest.push(egg([0, y(0.95), -0.006], [woman ? 0.17 : 0.166, 0.15, 0.13]));
  const trunk = joined(0.05, ...chest), arm = joined(0.02, ...sleeves);
  const jacket = creased(joined(0.04, trunk, ...sleeves), 0.0018);
  const loose = sitting && wear !== 'trousers';
  const upper = yield* grown(loose ? jacket : above(jacket, hem), box([...shoulders, ...arms.flatMap(([a, b]) => [a, b]), [0.24, hem, 0.24], [-0.24, hem, -0.24], [0, y(1.5), 0], ...(loose ? legs.map(([k]) => k) : [])], 0.075), cell);
  parts.push(dyed(measured(loose ? upper : hemmed(upper, jacket, hem, cell), up, (a, b, c) => arm(a, b, c) < trunk(a, b, c)), 'top'));
  yield;

  const turned = (geometry) => geometry.clone().rotateX(nod).rotateY(look).translate(0, y(1.638), 0.008 + nod * 0.05);
  parts.push(turned(head(woman, coarse)));
  yield;
  parts.push(turned(hair(cut, coarse)));
  yield;
  arms.forEach(([elbow, wrist, hidden], i) => { if (!hidden) parts.push(continued(hand(coarse), elbow, wrist, i ? 0.4 : -0.4)); });
  legs.forEach(([, foot, turn = 0, lift = 0]) => parts.push(shoe(coarse).clone().translate(0, 0, 0.03).rotateX(lift).rotateY(turn).translate(foot[0], foot[1] - 0.09, foot[2])));
  yield;
  const whole = mergeGeometries([...parts, ...extra]), { position, normal } = whole.attributes, free = new Float32Array(position.count);
  const skull = egg([0, y(1.65), 0.01], [0.082, 0.11, 0.1]);
  const body = (px, py, pz) => min(py, cloth(px, py, pz), jacket(px, py, pz), skull(px, py, pz));
  for (let i = 0; i < position.count; i++) {
    free[i] = openness(body, position.getX(i), position.getY(i), position.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i));
    if (i % 1500 === 1499) yield;
  }
  whole.setAttribute('free', new THREE.BufferAttribute(free, 1));
  return whole;
}

// Things carried or pushed, of plain blocks and tubes.
export const thing = (slot, ...pieces) => pieces.map((piece) => dyed(measured(piece, 0, () => true), slot));
