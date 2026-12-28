// Trees, shrubs and flowers. A crown is made of cards with a painted spray of leaves on each, standing at all angles
// round its lobes; near ones hang on real branches, and those of the woods are pictures of such trees (impostors.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE } from './assets.js?v=d78660e356';
import { createImpostors } from './impostors.js?v=d78660e356';
import { alongGround } from './selection.js?v=d78660e356';
import { leaves, random } from './textures.js?v=d78660e356';

const UP = new THREE.Vector3(0, 1, 0);
const SEEDS = [3, 14];
// The quarters of the picture of leaves: two broad sprays, a fine one, and bark.
const BROAD = [[0, 0], [0.5, 0]], FINE = [[0, 0.5]], BARK = [0.5, 0.5];

const jitter = (rnd, amount) => new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(amount);

// A round crown: lobes [x, y, z, radius, stretch] around a middle.
function roundLobes(rnd, count) {
  return Array.from({ length: count }, (_, i) => {
    const a = i * 2.4 + rnd(), h = (i / (count - 1)) * 2 - 1, ring = Math.sqrt(1 - h * h * 0.7) * (0.8 + rnd() * 0.5);
    return [Math.cos(a) * ring * 1.35, 4.55 + h * 1.45, Math.sin(a) * ring * 1.35, 1 + rnd() * 0.5, 0.92];
  });
}

const tallLobes = (rnd) => [0.8, 1, 1.05, 1, 0.82, 0.55]
  .map((radius, i) => [(rnd() - 0.5) * 0.3, 2 + i * 1.25, (rnd() - 0.5) * 0.3, radius, 1.35]);

// `amount` cards on the lobes. `deep` is how dark it is inside the crown, `lift` how much of the light from above
// reaches its underside.
function foliage(lobes, { amount, size, tiles, rnd, deep = 0.42, lift = 0.35, centre = null, spread = 0.9 }) {
  const position = [], normal = [], uv = [], color = [], index = [], outer = [];
  const middle = centre ?? lobes.reduce((sum, [x, y, z]) => sum.add(new THREE.Vector3(x, y, z)), new THREE.Vector3()).divideScalar(lobes.length);
  const low = Math.min(...lobes.map(([, y, , r, s = 1]) => y - r * s)), high = Math.max(...lobes.map(([, y, , r, s = 1]) => y + r * s));
  const weights = lobes.map(([, , , r, s = 1]) => r * r * s), whole = weights.reduce((a, b) => a + b);
  const spot = new THREE.Vector3(), side = new THREE.Vector3(), rise = new THREE.Vector3(), facing = new THREE.Vector3(), lit = new THREE.Vector3();
  let done = 0;
  lobes.forEach(([x, y, z, radius, stretch = 1], l) => {
    const count = Math.round((amount * weights[l]) / whole);
    for (let i = 0; i < count; i++) {
      const h = 1 - (2 * (i + 0.5)) / count, ring = Math.sqrt(1 - h * h), a = i * 2.39996 + l;
      const out = new THREE.Vector3(Math.cos(a) * ring, h, Math.sin(a) * ring);
      const reach = radius * (spread - rnd() ** 2 * 0.55);
      spot.set(x + out.x * reach, y + out.y * reach * stretch, z + out.z * reach);
      // Turned well away from the surface, or a crown would look like a ball with stickers on it.
      facing.copy(out).add(jitter(rnd, 1.9)).normalize();
      side.crossVectors(Math.abs(facing.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP, facing).normalize();
      rise.crossVectors(facing, side).applyAxisAngle(facing, (rnd() - 0.5) * 1.6);
      side.crossVectors(rise, facing);
      const half = (size * (0.75 + rnd() * 0.5)) / 2, [u, v] = tiles[done % tiles.length], flip = rnd() > 0.5;
      // Lit as one soft volume with its lobes showing.
      lit.copy(spot).sub(middle).normalize().multiplyScalar(0.7).add(out).addScaledVector(UP, lift).add(jitter(rnd, 0.9)).normalize();
      const height = (spot.y - low) / (high - low), depth = (reach / radius - 0.35) / 0.55;
      const shade = THREE.MathUtils.lerp(deep, 1, THREE.MathUtils.clamp(0.25 + 0.45 * height + 0.4 * depth - 0.25 * Math.max(0, -out.y), 0, 1)) * (0.78 + rnd() * 0.36);
      for (const [i2, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        position.push(spot.x + (side.x * i2 + rise.x * j) * half, spot.y + (side.y * i2 + rise.y * j) * half, spot.z + (side.z * i2 + rise.z * j) * half);
        normal.push(lit.x, lit.y, lit.z);
        uv.push(u + 0.25 + (flip ? -i2 : i2) * 0.244, v + 0.25 + j * 0.244);
        color.push(shade, shade, shade);
      }
      outer.push([spot.distanceToSquared(middle), done++ * 4]);
    }
  });
  // The outer leaves come first: what they cover is then not painted at all.
  for (const [, at] of outer.sort((a, b) => b[0] - a[0])) index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  return geometry;
}

// A round stick along a line of points that grows thinner from one radius to the other.
function stick(points, from, to, sides, light = 1) {
  const position = [], normal = [], uv = [], color = [], index = [];
  const way = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), out = new THREE.Vector3();
  points.forEach((p, i) => {
    way.subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]).normalize();
    a.crossVectors(way, Math.abs(way.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
    b.crossVectors(way, a);
    const radius = THREE.MathUtils.lerp(from, to, i / (points.length - 1));
    for (let k = 0; k <= sides; k++) {
      const turn = (k / sides) * Math.PI * 2;
      out.copy(a).multiplyScalar(Math.cos(turn)).addScaledVector(b, Math.sin(turn));
      position.push(p.x + out.x * radius, p.y + out.y * radius, p.z + out.z * radius);
      normal.push(out.x, out.y, out.z);
      uv.push(BARK[0] + 0.04 + (k / sides) * 0.42, BARK[1] + 0.04 + ((i / (points.length - 1)) % 1.0001) * 0.42);
      color.push(light, light, light);
      if (i && k) {
        const at = i * (sides + 1) + k;
        index.push(at - 1, at, at - sides - 2, at, at - sides - 1, at - sides - 2);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  return geometry;
}

const line = (...points) => new THREE.CatmullRomCurve3(points);

// Trunk, limbs and twigs up to the middles of the lobes.
function skeleton(lobes, rnd, fork) {
  const top = new THREE.Vector3((rnd() - 0.5) * 0.3, fork + 1.6, (rnd() - 0.5) * 0.3);
  const trunk = line(new THREE.Vector3(), new THREE.Vector3((rnd() - 0.5) * 0.14, fork * 0.6, (rnd() - 0.5) * 0.14), top);
  const parts = [stick(trunk.getPoints(8), 0.17, 0.07, 9)];
  // The foot spreads into the ground.
  parts.push(stick([new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, 0.32, 0)], 0.27, 0.16, 9));
  for (const [x, y, z, radius] of lobes) {
    const from = trunk.getPoint(THREE.MathUtils.clamp((y - radius * 1.6) / top.y, 0.5, 0.95)), to = new THREE.Vector3(x, y, z);
    const bend = from.clone().lerp(to, 0.5).add(new THREE.Vector3((x - from.x) * 0.18, -0.12, (z - from.z) * 0.18));
    const limb = line(from, bend, to);
    parts.push(stick(limb.getPoints(5), 0.065, 0.025, 6, 0.8));
    for (let i = 0; i < 4; i++) {
      const start = limb.getPoint(0.45 + i * 0.17), end = to.clone().add(jitter(rnd, 1).normalize().multiplyScalar(radius * 0.8));
      parts.push(stick([start, start.clone().lerp(end, 0.5).add(jitter(rnd, 0.16)), end], 0.026, 0.008, 4, 0.7));
    }
  }
  return parts;
}

// `own` tells which corners keep their colour whatever an instance is tinted with.
function patchLeaves(material, own = 'uv.x > 0.5 && uv.y > 0.5') {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        if ( ${own} ) vColor.rgb = color.rgb;
      #endif`);
    shader.fragmentShader = shader.fragmentShader
      // Both faces of a card are lit alike.
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      // Sunlight comes through the leaves, most of all when one looks towards the sun.
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/(vDirectionalShadowCoord\[ i \] \) : 1\.0;\s*#endif)/, `$1
        reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * diffuseColor.rgb * vec3( 1.1, 1.2, 0.45 )
          * ( 0.22 + 0.5 * pow( saturate( dot( - geometryViewDir, directLight.direction ) ), 4.0 ) ) ${material.map ? '* ( 1.0 - step( 0.5, vMapUv.x ) * step( 0.5, vMapUv.y ) )' : ''};`))
      // So does the light of the sky.
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vec3( 1.45, 1.55, 1.15 );');
  };
  material.customProgramCacheKey = () => `leaves/${own}`;
  return material;
}

// Open flowers on thin stalks over a few leaves; the ground is 1.25 below the middle. The petals take the colour of the
// clump, the leaves are green.
function blossoms(count) {
  const rnd = random(61), position = [], normal = [], color = [];
  const face = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), at = new THREE.Vector3();
  const put = (middle, x, y, z, light) => {
    at.copy(middle).addScaledVector(a, x).addScaledVector(b, y).addScaledVector(face, z);
    position.push(at.x, at.y, at.z);
    normal.push(face.x, face.y, face.z);
    color.push(...light);
  };
  const turnTo = (x, y, z) => {
    face.set(x, y, z).normalize();
    a.crossVectors(face, new THREE.Vector3(0.3, 0.1, 1)).normalize();
    b.crossVectors(face, a);
  };
  for (let i = 0; i < count; i++) {
    const turn = i * 2.4, far = Math.sqrt((i + 0.5) / count) * 1.2, middle = new THREE.Vector3(Math.cos(turn) * far, 0.75 - far * 0.5 + rnd() * 0.5, Math.sin(turn) * far);
    turnTo(Math.cos(turn) * far * 0.6 + (rnd() - 0.5) * 0.5, 1, Math.sin(turn) * far * 0.6 + (rnd() - 0.5) * 0.5);
    const r = 0.34 + rnd() * 0.14, tone = 0.82 + rnd() * 0.25, inner = [tone * 0.72, tone * 0.66, tone * 0.6], outer = [tone, tone, tone];
    for (let k = 0; k < 6; k++) {
      const c = (k * Math.PI) / 3, edge = (off, reach) => [Math.cos(c + off) * r * reach, Math.sin(c + off) * r * reach];
      const [left, tip, right] = [edge(-0.5, 0.72), edge(0, 1), edge(0.5, 0.72)];
      for (const [[p, up], [q, high]] of [[[left, 0.05], [tip, 0.12]], [[tip, 0.12], [right, 0.05]]]) {
        put(middle, 0, 0, 0, inner);
        put(middle, ...p, up, outer);
        put(middle, ...q, high, outer);
      }
    }
    for (let k = 0; k < 2; k++) {
      const way = turn + rnd() * 6, long = 0.6 + rnd() * 0.5, foot = new THREE.Vector3(Math.cos(way) * 0.3, -1.25, Math.sin(way) * 0.3), green = [0.075, 0.17 + rnd() * 0.08, 0.045];
      face.set(Math.cos(way) * 0.6, 0.8, Math.sin(way) * 0.6).normalize();
      a.set(-Math.sin(way), 0, Math.cos(way));
      b.set(Math.cos(way) * 0.55, 0.83, Math.sin(way) * 0.55);
      for (const [x, y] of [[0, 0], [0.17, long], [-0.17, long], [0.17, long], [0, long * 1.9], [-0.17, long]]) put(foot, x, y, 0, green);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

const GREENS = [0x58772f, 0x6a8638, 0x4c6b2f, 0x788c3c, 0x597b3a, 0x657f33];
const POPLARS = [0x527033, 0x617c3c, 0x486531];
const SHRUBS = [0x466430, 0x537035, 0x3c572a, 0x647c3a, 0x718442];
const BLOSSOM = [0xe59ab0, 0xb8452e, 0xd99a2e, 0xead9cf];

// How far from a visitor on foot (metres) the trees, and the bushes and flowers, are shown leaf by leaf.
export const REAL = LITE ? 24 : 48, FINE_LEAVES = LITE ? 12 : 28;

export function createVegetation(selection) {
  const map = leaves();
  const leafy = patchLeaves(new THREE.MeshLambertMaterial({
    map, vertexColors: true, reflectivity: 0, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true,
    // How much of a dot is covered must not be written into the picture, or the page would show through it.
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));

  // In the pictures the trunk is a plain stick under a coarse crown; close by the leaves are small and the branches show.
  const middle = SEEDS.map((seed) => {
    const rnd = random(seed), lobes = roundLobes(rnd, 7);
    return mergeGeometries([foliage(lobes, { amount: LITE ? 80 : 150, size: LITE ? 2 : 1.5, tiles: BROAD, rnd }), stick([new THREE.Vector3(), new THREE.Vector3(0, 3.9, 0)], 0.2, 0.1, 5)]);
  });
  const near = SEEDS.map((seed) => {
    const rnd = random(seed), lobes = roundLobes(rnd, 7);
    return mergeGeometries([foliage(lobes, { amount: LITE ? 260 : 760, size: LITE ? 1.35 : 0.95, tiles: BROAD, rnd, spread: 1.05, deep: 0.62, lift: 0.95 }), ...skeleton(lobes, rnd, 2.1)]);
  });
  const poplar = (cards, size) => {
    const rnd = random(17);
    return mergeGeometries([foliage(tallLobes(rnd), { amount: cards, size, tiles: FINE, rnd }), stick([new THREE.Vector3(), new THREE.Vector3(0, 7, 0)], 0.2, 0.05, 5)]);
  };
  const poplars = { middle: poplar(120, 1.15), near: poplar(520, 0.7) };
  // A clump of trees, for the woods on the horizon.
  const clump = mergeGeometries(Array.from({ length: 8 }, (_, i) => middle[i % 2].clone().rotateY(i).translate(Math.cos(i * 2.4) * (2 + i * 1.3), 0, Math.sin(i * 2.4) * (2 + i * 1.1))));
  const TALL = 2, CLUMP = 3;
  const woods = createImpostors([
    { geometry: middle[0], middle: new THREE.Vector3(0, 3.8, 0), reach: 4.3 }, { geometry: middle[1], middle: new THREE.Vector3(0, 3.8, 0), reach: 4.3 },
    { geometry: poplars.middle, middle: new THREE.Vector3(0, 4.8, 0), reach: 5 }, { geometry: clump, middle: new THREE.Vector3(0, 3.6, 0), reach: 14.5 },
  ].map((kind) => ({ ...kind, map })));
  const shrub = (cards, size) => foliage([[0, 0.42, 0, 0.56], [0.36, 0.34, 0.2, 0.42], [-0.3, 0.3, -0.24, 0.4]], {
    amount: cards, size, tiles: FINE, rnd: random(23), deep: 0.35, centre: new THREE.Vector3(0, 0.1, 0),
  });
  const low = shrub(40, 0.62), lowNear = shrub(170, 0.36);
  const dummy = new THREE.Object3D();
  // What stands in the way of a visitor on foot, in two degrees of detail.
  const pairs = [], real = [];

  function instances(geometry, material, items, shadows, colors) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach(({ x, y = 0, z, sx, sy, turn }, i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(sx, sy, sx);
      dummy.rotation.y = turn;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (colors) mesh.setColorAt(i, colors[i]);
    });
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    return mesh;
  }
  function closer(mesh, geometry, size) {
    const other = new THREE.InstancedMesh(geometry, mesh.material, mesh.count);
    Object.assign(other, { instanceMatrix: mesh.instanceMatrix.clone(), instanceColor: mesh.instanceColor.clone(), castShadow: mesh.castShadow, receiveShadow: true, visible: false });
    selection.add(mesh, { size, beyond: FINE_LEAVES });
    selection.add(other, { size, reach: FINE_LEAVES });
    pairs.push([mesh, other]);
    return other;
  }

  // Spots are [x, z, size]; `blossom` is the share of flowering or autumn-coloured trees.
  function grown(spots, { blossom = 0, poplars: share = 0, seed = 1 }) {
    const rnd = random(seed);
    return spots.map(([x, z, size]) => {
      const s = size * (0.75 + rnd() * 0.5), narrow = rnd() < share;
      const palette = rnd() < blossom ? BLOSSOM : narrow ? POPLARS : GREENS;
      const color = new THREE.Color(palette[Math.floor(rnd() * palette.length)]).offsetHSL((rnd() - 0.5) * 0.02, 0, (rnd() - 0.5) * 0.06);
      return { x, z, sx: s, sy: s * (0.9 + rnd() * 0.35), turn: rnd() * 6, color, narrow, variant: Math.floor(rnd() * SEEDS.length) };
    });
  }
  const pictured = (items, ...how) => woods.stand(items.map((item) => ({ ...item, kind: item.kind ?? (item.narrow ? TALL : item.variant) })), ...how);
  // Trees that a visitor on foot stands under: pictures for the view from the air, real ones for that from near by.
  function trees(spots, { shadows = true, ...options }) {
    const items = grown(spots, options), flat = pictured(items, shadows, true), group = new THREE.Group();
    group.visible = false;
    for (const [geometry, mine] of [...near.map((geometry, i) => [geometry, items.filter((m) => !m.narrow && m.variant === i)]), [poplars.near, items.filter((m) => m.narrow)]]) {
      if (!mine.length) continue;
      const mesh = instances(geometry, leafy, mine, true, mine.map((m) => m.color));
      selection.add(mesh, { size: 8.5, reach: REAL });
      group.add(mesh);
    }
    real.push(group);
    return new THREE.Group().add(flat, group);
  }
  // All other trees around; `clumps` are places of whole clumps on the horizon.
  function wood(spots, clumps, options) {
    const far = grown(clumps, { seed: 53 }).map((item) => ({ ...item, kind: CLUMP, color: item.color.multiplyScalar(0.85) }));
    const group = pictured([...grown(spots, options), ...far], options.shadows);
    group.userData.far = true;
    return group;
  }

  // Spots are [x, z, size, height of the soil above the yard].
  function bushes(spots, shadows) {
    const rnd = random(67);
    const items = spots.map(([x, z, size, y = 0]) => ({ x, y: 0.28 + y, z, sx: size, sy: size * (0.85 + rnd() * 0.4), turn: rnd() * 6 }));
    const colors = items.map(() => new THREE.Color(SHRUBS[Math.floor(rnd() * SHRUBS.length)]).offsetHSL(0, 0, (rnd() - 0.5) * 0.06));
    const mesh = instances(low, leafy, items, shadows, colors);
    return new THREE.Group().add(mesh, closer(mesh, lowNear, 1.3));
  }

  // Clumps of flowers, round heads from afar: spots are [x, z, colour, height of the ground above the lawns].
  function flowers(spots) {
    const rnd = random(41);
    const items = spots.map(([x, z, , lift = 0]) => {
      const s = 0.11 + rnd() * 0.09;
      return { x, y: 0.36 + lift + s, z, sx: s, sy: s * 0.9, turn: rnd() * 6 };
    });
    const heads = instances(new THREE.IcosahedronGeometry(1.25, 0), new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }),
      items, false, spots.map((spot) => new THREE.Color(spot[2])));
    const clumps = closer(heads, blossoms(LITE ? 6 : 11), 2);
    clumps.material = patchLeaves(new THREE.MeshLambertMaterial({ vertexColors: true, reflectivity: 0, side: THREE.DoubleSide }), 'color.g > color.r * 1.3');
    return new THREE.Group().add(heads, clumps);
  }

  // The fine plants for one who is near them: all of them, or with `from` those round that point only, which may be a
  // window at some height.
  function setClose(on, from = null, height = 0) {
    for (const group of real) group.visible = on;
    for (const [mesh, other] of pairs) {
      mesh.visible = !on || Boolean(from);
      other.visible = on;
    }
    woods.twins.set(from?.x ?? 0, from?.z ?? 0, !on ? 0 : from ? alongGround(REAL, height) : 1e6);
  }
  const lit = new THREE.Color(0xffffff), dim = new THREE.Color(0xb4c2d2);
  const setEvening = (evening) => { for (const { color } of [leafy, woods.material]) color.lerpColors(lit, dim, evening); };
  return { trees, wood, bushes, flowers, setClose, setEvening, photograph: woods.photograph };
}
