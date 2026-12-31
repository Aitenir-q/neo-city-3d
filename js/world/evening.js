// What the evening adds around the buildings: light round the lamps and on the ground below them, posts along the
// avenue, the lights of the cars and of the city far away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE } from './assets.js?v=f8f2170ace';
import { random } from './textures.js?v=f8f2170ace';

// A soft round spot, bright in the middle.
function spot() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255, 255, 255, 1)');
  fade.addColorStop(0.25, 'rgba(255, 255, 255, 0.45)');
  fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

// Light is added to what is behind it, and keeps its own colour whatever the grade and the haze do.
const light = (options) => ({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, ...options,
});

function points(positions, options) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions.flat(), 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial(light(options)));
}

// Patches of light lying on the ground, each [x, z, width, length, turn].
function pools(list, map, color, opacity) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial(light({ map, color, opacity })), list.length);
  const dummy = new THREE.Object3D();
  list.forEach(([x, z, width, length, turn], i) => {
    dummy.position.set(x, 0.42, z);
    dummy.scale.set(width, 1, length);
    dummy.rotation.y = turn;
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  return mesh;
}

// The lights of the quarters far away: street lamps and windows on the walls of the blocks [x, z, turn, width, depth,
// height].
function cityLights({ blocks, lamps }) {
  const rnd = random(131);
  const positions = [], colors = [];
  const tints = [0xffb866, 0xffd9a0, 0xff9a4a, 0xdfe8ff].map((c) => new THREE.Color(c));
  const color = new THREE.Color();
  for (const [x, z, turn, w, d, h] of blocks) {
    for (let i = 0; i < (LITE ? 4 : 9); i++) {
      const front = rnd() < 0.8, side = rnd() < 0.5 ? -1 : 1;
      const a = front ? (rnd() - 0.5) * w : side * (w / 2 + 0.5), b = front ? side * (d / 2 + 0.5) : (rnd() - 0.5) * d;
      positions.push(x + a * Math.cos(turn) + b * Math.sin(turn), 1.6 + Math.floor((rnd() * (h - 2)) / 3.1) * 3.1, z - a * Math.sin(turn) + b * Math.cos(turn));
      color.copy(tints[Math.floor(rnd() * tints.length)]).multiplyScalar(0.15 + rnd() * 0.6);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (const [x, z] of lamps) {
    if (rnd() < 0.3) continue;
    positions.push(x + (rnd() - 0.5) * 24, 8, z + (rnd() - 0.5) * 24);
    // Rarely a bright one: equal lights would draw the grid of the streets.
    color.copy(tints[rnd() < 0.75 ? 0 : 1]).multiplyScalar(0.15 + 0.85 * rnd() ** 2.5);
    colors.push(color.r, color.g, color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial(light({ size: 1.8, sizeAttenuation: false, vertexColors: true })));
}

// `bulbs` are the lamps already standing, [x, y, z]; `posts` are places [x, z] for tall ones; `cars` are [x, z, heading];
// `city` holds the blocks and street lamps far away.
// `set` takes how brightly it all shines, from 0 to 1.
export function createEveningLights({ bulbs, posts, cars, city }) {
  const group = new THREE.Group();
  const map = spot();

  // They stand there by day too.
  const poles = mergeGeometries(posts.map(([x, z]) => new THREE.CylinderGeometry(0.1, 0.16, 8, 6).translate(x, 4, z)));
  group.add(
    points(bulbs, { map, color: 0xffc77a, size: 5 }),
    points(posts.map(([x, z]) => [x, 8.1, z]), { map, color: 0xffd9a0, size: 10 }),
    pools([...bulbs.map(([x, , z]) => [x, z, 11, 11, 0]), ...posts.map(([x, z]) => [x, z, 26, 26, 0])], map, 0xff9a3c, 0.55),
  );

  const heads = [], tails = [], beams = [];
  for (const [x, z, heading] of cars) {
    const ahead = [Math.sin(heading), Math.cos(heading)], side = [ahead[1], -ahead[0]];
    for (const way of [-0.65, 0.65]) {
      heads.push([x + ahead[0] * 2.35 + side[0] * way, 0.85, z + ahead[1] * 2.35 + side[1] * way]);
      tails.push([x - ahead[0] * 2.35 + side[0] * way, 0.85, z - ahead[1] * 2.35 + side[1] * way]);
    }
    beams.push([x + ahead[0] * 8, z + ahead[1] * 8, 4.5, 13, heading]);
  }
  group.add(
    points(heads, { map, color: 0xfff6e4, size: 5 }),
    points(tails, { map, color: 0xff2a1c, size: 4.5 }),
    pools(beams, map, 0xffe2b0, 0.6),
    cityLights(city),
  );
  const full = group.children.map((o) => o.material.opacity);
  const set = (level) => {
    group.visible = level > 0;
    group.children.forEach((o, i) => { o.material.opacity = full[i] * level; });
  };
  return { group, set, poles: new THREE.Mesh(poles, new THREE.MeshStandardMaterial({ color: 0x42484e, metalness: 0.7, roughness: 0.35 })) };
}
