// The front plaza between the avenue and the office towers, after the project render:
// grey granite, angular lawns with white kerbs, diagonal paths, a zebra-paved crossing,
// angled parking and rows of trees.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { granite, random } from './textures.js?v=f8f2170ace';

const SCALE = 4.27;
// The frame follows the avenue-side edge of the site boundary, so that the plaza meets its corners:
// `a` runs along that edge (0 is level with the first crossing), `b` across, from the avenue
// towards the towers; both in metres. The boundary itself lies at b = 46.
const ORIGIN = [435.2, 546.2];
const ALONG = [-0.0695, 0.9976];
const ACROSS = [0.9976, 0.0695];
const TOP = -36.8, END = 111.5, WIDTH = 68, WALK = 45;
// The avenue runs at a slight angle to the plaza: its kerb is this far out at the two ends.
const KERB_TOP = -8.9, KERB_END = -3.6;
const kerbAt = (a) => KERB_TOP + ((KERB_END - KERB_TOP) * (a - TOP)) / (END - TOP);

const at = (a, b) => [
  ORIGIN[0] + (a * ALONG[0] + b * ACROSS[0]) * SCALE,
  ORIGIN[1] + (a * ALONG[1] + b * ACROSS[1]) * SCALE,
];
const flat = (points) => points.flatMap(([a, b]) => at(a, b));
const band = (from, to, start, end) => [[from, start], [to, start], [to, end], [from, end]];

export const PLAZA = flat([[TOP, KERB_TOP], [END, KERB_END], [END, WIDTH], [TOP, WIDTH]]);

// Lawns are rectangles with cut corners and paths run at 45 degrees, so that everything follows the axes of the plaza.
const cut = (a0, b0, a1, b1, c = 4) => [
  [a0 + c, b0], [a1 - c, b0], [a1, b0 + c], [a1, b1 - c], [a1 - c, b1], [a0 + c, b1], [a0, b1 - c], [a0, b0 + c],
];
const BEDS = [[-28, -6], [3, 30], [60, 86], [90, 101]];
const LAWNS = BEDS.flatMap(([from, to]) => [cut(from, 11, to, 31), [[from, 34], [to, 34], [to, 44], [from, 44]]]);
const DIAGONALS = [[[-28, 29], [-10, 11]], [[7, 31], [27, 11]], [[63, 31], [83, 11]]];
const CURVE = [[90, 28], [95, 25], [98, 19], [101, 13]];
const CROSSING = [36, 56];
const offLine = ([a, b], [a0, b0], [a1, b1]) => {
  const da = a1 - a0, db = b1 - b0;
  const t = Math.max(0, Math.min(1, ((a - a0) * da + (b - b0) * db) / (da * da + db * db)));
  return Math.hypot(a - a0 - da * t, b - b0 - db * t);
};
const TREES = BEDS.flatMap(([from, to]) => {
  const spots = [];
  for (let a = from + 5; a < to - 3; a += 6) spots.push([a, 17 + ((a - from) % 12 ? 0 : 7)], [a + 3, 25 - ((a - from) % 12 ? 0 : 5)]);
  // Another row in the bed by the walk. Nothing grows on the paths.
  for (let a = from + 4; a < to; a += 8) spots.push([a, 39]);
  return spots.filter(([a, b]) => ![...DIAGONALS, CURVE].some((path) => path.some((p, i) => i && offLine([a, b], path[i - 1], p) < 2.4)));
});
// For the visitor on foot, as GROUNDS in yard.js.
export const PLAZA_GROUNDS = {
  lawns: LAWNS.map(flat),
  paths: [...DIAGONALS.map((line) => [2.2, line.map(([a, b]) => at(a, b))]), [2.4, CURVE.map(([a, b]) => at(a, b))]],
};
const PARKING = [[-28, -5], [3, 31], [60, 86]];

function parkingRow(from, to, rnd) {
  const spots = [];
  const heading = Math.atan2(ACROSS[0], ACROSS[1]);
  for (let a = from + 1.6; a < to; a += 3.1) if (rnd() < 0.72) spots.push([...at(a, 3.7), heading + (rnd() - 0.5) * 0.05]);
  return spots;
}

// Flat layers lie only centimetres apart; the offset keeps them from flickering at a distance. It must not grow with the
// slope (the factor): seen at a low angle, the ground would then cover the benches and shrubs standing on it.
export const layer = (material, n) => Object.assign(material.clone(), { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -n });

export function createPlaza({ toWorld, ground, ribbon, grass, stone, asphalt, paintWhite, fleet }) {
  const group = new THREE.Group();
  const rnd = random(913);
  const map = granite();
  const light = new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
  const mid = new THREE.MeshStandardMaterial({ map, color: 0xd2d0ca, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ map, color: 0xa8a7a3, roughness: 0.8 });
  const world = (list) => list.map(([a, b]) => toWorld(...at(a, b)));

  group.add(ground(PLAZA, layer(light, 1), 0.24));
  group.add(ground(flat(band(TOP, END, WALK, WIDTH)), layer(mid, 2), 0.255));

  // The crossing towards the podium: bands of light and dark stone.
  const bands = [layer(mid, 3), layer(dark, 3)];
  for (let i = 0, a = CROSSING[0]; a < CROSSING[1]; i++, a += 1.25) {
    group.add(ground(flat(band(a, a + 1.25, kerbAt(a), WIDTH)), bands[i % 2], 0.27));
  }

  // The parking bays open straight off the avenue.
  const drive = layer(asphalt, 2);
  for (const [from, to] of PARKING) {
    group.add(ground(flat([[from - 1, kerbAt(from - 1)], [to + 1, kerbAt(to + 1)], [to + 1, 6.8], [from - 1, 6.8]]), drive, 0.265));
  }

  const turf = layer(grass, 4), kerb = layer(stone, 5);
  for (const poly of LAWNS) {
    group.add(ground(flat(poly), turf, 0.29));
    group.add(ribbon(world([...poly, poly[0]]), 0.7, kerb, 0.33));
  }
  for (const line of DIAGONALS) group.add(ribbon(world(line), 2.2, layer(mid, 6), 0.36));
  const curve = new THREE.CatmullRomCurve3(CURVE.map(([a, b]) => new THREE.Vector3(a, 0, b)), false, 'centripetal');
  group.add(ribbon(world(curve.getPoints(24).map((p) => [p.x, p.z])), 2.4, layer(dark, 7), 0.37));

  // Parking: white slot lines under the cars.
  const lines = layer(paintWhite, 3);
  const parked = PARKING.flatMap(([from, to]) => parkingRow(from, to, rnd));
  for (const [from, to] of PARKING) {
    for (let a = from; a <= to + 0.1; a += 3.1) group.add(ribbon(world([[a, 1], [a, 6.4]]), 0.14, lines, 0.3));
  }

  // Between the bays, street trees stand along the kerb.
  const trees = [...TREES, ...[-1, 33, 59].map((a) => [a, kerbAt(a) + 2])];
  const shrubs = [], flowers = [];
  for (const poly of LAWNS) {
    const heart = poly.reduce(([x, y], [a, b]) => [x + a / poly.length, y + b / poly.length], [0, 0]);
    for (let i = 0; i < poly.length; i++) {
      const [a0, b0] = poly[i], [a1, b1] = poly[(i + 1) % poly.length];
      const length = Math.hypot(a1 - a0, b1 - b0);
      for (let k = 1; k < length; k += 1.3) {
        const t = k / length;
        const a = a0 + (a1 - a0) * t, b = b0 + (b1 - b0) * t;
        // Pulled a metre in from the kerb so that the shrubs stand on the grass.
        const pull = 1 / Math.hypot(heart[0] - a, heart[1] - b);
        const spot = at(a + (heart[0] - a) * pull, b + (heart[1] - b) * pull);
        shrubs.push([...spot, 0.7 + rnd() * 0.3]);
        if (rnd() < 0.3) for (let n = 0; n < 5; n++) flowers.push([spot[0] + (rnd() - 0.5) * 7, spot[1] + (rnd() - 0.5) * 7, 0xf08aa6]);
      }
    }
  }

  const glow = new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffdc96, emissiveIntensity: 1.3 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x42484e, metalness: 0.7, roughness: 0.35 });
  const lamps = { pole: [], bulb: [] };
  const bulbs = [];
  for (let a = TOP + 10; a < END - 8; a += 14) {
    if (a > CROSSING[0] - 2 && a < CROSSING[1] + 2) continue;
    const [x, z] = toWorld(...at(a, 32.5));
    bulbs.push([x, 5.0, z]);
    lamps.pole.push(new THREE.CylinderGeometry(0.05, 0.07, 4.6, 10).translate(x, 2.55, z), new THREE.CylinderGeometry(0.1, 0.13, 0.6, 12).translate(x, 0.55, z), new THREE.CylinderGeometry(0.14, 0.06, 0.12, 12).translate(x, 4.82, z));
    lamps.bulb.push(new THREE.SphereGeometry(0.22, 18, 12).translate(x, 5.0, z));
  }
  for (const [material, list] of [[steel, lamps.pole], [glow, lamps.bulb]]) {
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    mesh.castShadow = true;
    group.add(mesh);
  }

  return { group, bulbs, glow, trees: trees.map(([a, b]) => [...at(a, b), 1]), shrubs, flowers, cars: fleet(parked) };
}
