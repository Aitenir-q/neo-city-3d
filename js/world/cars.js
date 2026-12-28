// Cars on the avenue and in the parking bays: a painted body with rounded edges, a glass cabin under a painted roof, and
// wheels. Lengths are in metres; the front looks towards +z.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { toWorld } from './shapes.js?v=d78660e356';

// Mostly white, silver and black ones, as in any street.
const PAINTS = [0xf1f1ee, 0xf1f1ee, 0xb9bdc1, 0x1c1f23, 0xf1f1ee, 0x7d8288, 0x9c1f1d, 0xe6e4de, 0x2a2d31, 0xb9bdc1, 0x23446e, 0xf1f1ee, 0xc9bda6];
// `belt` is the height where the glass begins, `cabin` and `roof` say where glass and roof begin and end along the car.
const KINDS = [
  { length: 4.6, wide: 1.82, foot: 0.24, belt: 0.93, hood: 0.8, top: 1.45, cabin: [-1.75, 0.95], roof: [-1.0, 0.12], wheel: 0.33, axle: 1.38, tail: 0.98 },
  { length: 4.65, wide: 1.9, foot: 0.3, belt: 1.08, hood: 1.0, top: 1.7, cabin: [-2.16, 0.95], roof: [-1.75, 0.22], wheel: 0.38, axle: 1.36, tail: 1.08 },
];

const tinted = (geometry, hex) => {
  const color = new THREE.Color(hex), count = geometry.attributes.position.count;
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => color.toArray()).flat(), 3));
  geometry.deleteAttribute('uv');
  return geometry.index ? geometry.toNonIndexed() : geometry;
};
const block = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// A box whose upper face [halfWidth, y, from, to] is smaller than the lower one.
function cap(low, high) {
  const ring = ([w, y, from, to]) => [[-w, y, from], [w, y, from], [w, y, to], [-w, y, to]];
  const [a, b] = [ring(low), ring(high)], faces = [[b[3], b[2], b[1], b[0]]];
  for (let i = 0; i < 4; i++) faces.push([b[i], b[(i + 1) % 4], a[(i + 1) % 4], a[i]]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap(([p, q, r, s]) => [p, q, r, p, r, s]).flat(), 3));
  geometry.computeVertexNormals();
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(faces.length * 12), 2));
  return geometry;
}

// A straight bar between two points.
function bar(from, to, thick) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)], way = b.clone().sub(a);
  return new THREE.BoxGeometry(thick, way.length(), thick * 1.6)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...a.lerp(b, 0.5));
}

function parts({ length, wide, foot, belt, hood, top, cabin, roof, wheel, axle, tail }) {
  const half = length / 2, bevel = 0.09, arch = wheel + 0.07;
  const side = new THREE.Shape();
  side.moveTo(-half + bevel, foot + 0.06);
  for (const at of [-axle, axle]) {
    side.lineTo(at - arch, foot);
    side.absarc(at, wheel, arch, Math.PI * 1.02, 0, true);
    side.lineTo(at + arch, foot);
  }
  side.lineTo(half - bevel, foot + 0.04);
  side.quadraticCurveTo(half - bevel * 0.4, hood * 0.62, half - 0.14, hood - 0.14);
  side.quadraticCurveTo(half - 0.45, hood, cabin[1] + 0.35, belt - 0.06);
  side.lineTo(cabin[1] - 0.1, belt - 0.02);
  side.lineTo(cabin[0] + 0.1, tail - 0.04);
  side.quadraticCurveTo(-half + 0.15, tail - 0.05, -half + bevel, tail - 0.28);
  const width = wide - bevel * 2;
  // The outline lies in the x and y of the shape and is pushed along z, so it is turned to run along the car.
  const body = toCreasedNormals(new THREE.ExtrudeGeometry(side, { depth: width, bevelSize: bevel * 0.6, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 })
    .translate(0, 0, -width / 2).rotateY(-Math.PI / 2), 0.75);
  const low = wide / 2 - 0.1, high = wide / 2 - 0.27;
  const glassLow = [low, belt - 0.05, ...cabin], glassHigh = [high, top - 0.05, ...roof];
  const pillars = [[0, 0], [0, 1], [1, 0], [1, 1]].flatMap(([s, e]) => {
    const x = s ? 1 : -1;
    return [bar([x * low, belt - 0.05, cabin[e]], [x * high, top - 0.05, roof[e]], 0.07)];
  });
  const middle = [-1, 1].map((x) => bar([x * (low + 0.005), belt - 0.05, -0.32], [x * (high + 0.005), top - 0.05, -0.32], 0.06));
  const paint = [body, cap([high + 0.03, top - 0.07, roof[0] - 0.04, roof[1] + 0.05], [high - 0.1, top, roof[0] + 0.12, roof[1] - 0.14]), ...pillars, ...middle];

  const wheels = [-1, 1].flatMap((x) => [-axle, axle].flatMap((z) => [
    tinted(new THREE.CylinderGeometry(wheel, wheel, 0.22, 20).rotateZ(Math.PI / 2).translate(x * (wide / 2 - 0.13), wheel, z), 0x0b0b0c),
    tinted(new THREE.CylinderGeometry(wheel * 0.62, wheel * 0.62, 0.02, 14).rotateZ(Math.PI / 2).translate(x * (wide / 2 - 0.012), wheel, z), 0x5d6268),
  ]));
  const rest = [
    tinted(cap(glassLow, glassHigh), 0x0e151b),
    // The well of the wheels and the underside.
    tinted(block(wide - 0.3, 0.42, length - 0.6, 0, 0.42, 0), 0x070707),
    ...wheels,
    ...[-1, 1].flatMap((x) => [
      tinted(block(0.42, 0.12, 0.1, x * (wide / 2 - 0.32), hood - 0.23, half - 0.1), 0xf2f5f7),
      tinted(block(0.4, 0.13, 0.08, x * (wide / 2 - 0.3), tail - 0.22, -half + 0.08), 0x8a0d0b),
      tinted(block(0.16, 0.12, 0.09, x * (wide / 2 + 0.07), belt + 0.03, cabin[1] - 0.42), 0x121416),
    ]),
    tinted(block(wide * 0.5, 0.16, 0.06, 0, foot + 0.2, half - 0.05), 0x101214),
    tinted(block(0.5, 0.11, 0.02, 0, foot + 0.2, half), 0xe8e8e8),
    tinted(block(0.5, 0.11, 0.02, 0, tail - 0.42, -half + 0.05), 0xe8e8e8),
  ];
  return [paint.map((geometry) => tinted(geometry, 0xffffff)), rest].map((list) => mergeGeometries(list));
}

// Spots are [u, v, heading].
export function fleet(spots) {
  const group = new THREE.Group(), dummy = new THREE.Object3D();
  const materials = [
    new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.28 }),
    new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.2, roughness: 0.2 }),
  ];
  KINDS.forEach((kind, k) => {
    const mine = spots.map((spot, i) => [...spot, i]).filter(([, , , i]) => (i * 5) % 3 === 0 ? k : !k);
    parts(kind).forEach((geometry, part) => {
      const mesh = new THREE.InstancedMesh(geometry, materials[part], mine.length);
      mine.forEach(([u, v, heading, i], n) => {
        const [x, z] = toWorld(u, v);
        dummy.position.set(x, 0.1, z);
        dummy.rotation.y = heading;
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        if (!part) mesh.setColorAt(n, new THREE.Color(PAINTS[(i * 7) % PAINTS.length]));
      });
      mesh.castShadow = true;
      group.add(mesh);
    });
  });
  return group;
}
