// The pieces that furniture is put together from, and the small things that stand on it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { random } from './textures.js?v=d78660e356';

export function part(group, material, w, h, d, x, y, z, radius = 0) {
  const geometry = radius
    ? new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2.2, h / 2.2, d / 2.2))
    : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = !material.transparent;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function round(group, material, top, bottom, h, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, 24), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// A catalogue model standing on the floor at (x, y, z), scaled to the requested size.
export function model(kit, group, name, { x = 0, y = 0, z = 0, turn = 0, width, depth, height, scale = 1 }) {
  const source = kit.models[name];
  const sx = width ? width / source.size.x : scale;
  const sz = depth ? depth / source.size.z : width ? sx : scale;
  const sy = height ? height / source.size.y : width && depth ? Math.min(1.15, Math.max(0.85, (sx + sz) / 2)) : sx;
  const inner = source.scene.clone();
  const middle = source.box.getCenter(new THREE.Vector3());
  inner.position.set(-middle.x, -source.box.min.y, -middle.z);
  const scaled = new THREE.Group();
  scaled.scale.set(sx, sy, sz);
  scaled.add(inner);
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.rotation.y = turn;
  holder.add(scaled);
  group.add(holder);
  return holder;
}

// A lampshade, open at both ends.
export function tube(group, material, top, bottom, h, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, 28, 1, true), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}

// A stuffed pillow: thick in the middle, thin along its rounded rim.
export function pillow(group, material, w, h, d, x, y, z, lean) {
  const geometry = new THREE.SphereGeometry(1, 36, 18).rotateX(Math.PI / 2), p = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)], r = Math.hypot(a, b) || 1, spread = Math.sqrt(Math.min(r, 1)) / Math.sqrt(Math.max(Math.abs(a), Math.abs(b)) / r || 1);
    p.setXYZ(i, ((a / r) * spread * w) / 2, ((b / r) * spread * h) / 2, (c * d) / 2);
    uv.setXY(i, p.getX(i), p.getY(i));
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y + h / 2, z);
  mesh.rotation.x = lean;
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}

// A mesh whose own texture coordinates run once over the whole of it (see charts.js).
export function sheet(group, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = mesh.userData.unfolded = true;
  group.add(mesh);
  return mesh;
}

// A back that bends round the one who sits: a soft wall along an arc from `-half` to `half` (radians, 0 is straight behind),
// `r` to the middle of its thickness. `rim(t)` is the height of its upper edge, t running from -1 to 1.
export function bentBack({ r, thick, half, low, rim, deep = r }) {
  const along = 36, around = 20, position = [], uv = [], index = [];
  for (let i = 0; i <= along; i++) {
    const t = (i / along) * 2 - 1, turn = t * half, top = rim(t), tall = (top - low) / 2, end = Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(t) - 0.94) / 0.06) ** 2));
    for (let k = 0; k <= around; k++) {
      // The section is a box with round ends.
      const a = (k / around) * 2 * Math.PI, sx = Math.sin(a), sy = -Math.cos(a), out = Math.sign(sx) * Math.abs(sx) ** 0.6 * (thick / 2) * end, up = Math.sign(sy) * Math.abs(sy) ** 0.35 * tall;
      position.push(Math.sin(turn) * (r + out), low + tall + up * (0.6 + 0.4 * end), -Math.cos(turn) * (deep + out));
      uv.push(i / along, k / around);
      if (i && k) {
        const d = i * (around + 1) + k, b = d - around - 2;
        index.push(b, d, d - 1, b, b + 1, d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// A round cushion.
export function puck(r, h, soft) {
  const points = [new THREE.Vector2(0.001, 0)];
  for (const [y, side] of [[soft, -1], [h - soft, 1]]) {
    for (let i = 0; i <= 6; i++) {
      const a = (side < 0 ? 1 - i / 6 : i / 6) * (Math.PI / 2);
      points.push(new THREE.Vector2(r - soft + Math.cos(a) * soft, y + side * Math.sin(a) * soft));
    }
  }
  points.push(new THREE.Vector2(0.001, h));
  return new THREE.LatheGeometry(points, 36);
}

// Tulips standing in the mouth of a vase at (x, y, z).
export function bouquet(group, kit, x, y, z) {
  const rnd = random(Math.round((x + y) * 1000) + 3), tone = Math.floor(rnd() * kit.petals.length);
  const up = new THREE.Vector3(0, 1, 0), mouth = new THREE.Vector3(x, y, z);
  // `along` is the share of the stem at which the middle of the piece sits.
  const grow = (geometry, material, tip, along) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.lerpVectors(mouth, tip, along);
    mesh.quaternion.setFromUnitVectors(up, tip.clone().sub(mouth).normalize());
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  for (let i = 0; i < 13; i++) {
    const turn = i * 2.4, reach = 0.015 + 0.075 * Math.sqrt(i / 13), leaf = i % 4 === 3;
    const tip = mouth.clone().add(new THREE.Vector3(Math.cos(turn) * reach * (leaf ? 1.3 : 1), (leaf ? 0.13 : 0.2) - reach * 0.7 + rnd() * 0.03, Math.sin(turn) * reach * (leaf ? 1.3 : 1)));
    const long = tip.distanceTo(mouth);
    if (leaf) grow(new THREE.SphereGeometry(1, 10, 10).scale(0.014, long / 2, 0.004), kit.stem, tip, 0.5);
    else {
      grow(new THREE.CylinderGeometry(0.0025, 0.003, long, 6), kit.stem, tip, 0.5);
      grow(new THREE.SphereGeometry(0.019, 14, 12).scale(1, 1.4, 1), kit.petals[(tone + (i % 3 ? 0 : 1)) % kit.petals.length], tip, 1);
    }
  }
}

export function plate(g, m, x, z, y) {
  round(g, m.ceramic, 0.13, 0.09, 0.018, x, y, z);
  round(g, m.ceramic, 0.032, 0.028, 0.09, x + 0.17, y, z - 0.07);
}

export function bowl(g, m, x, y, z) {
  round(g, m.walnut, 0.16, 0.09, 0.06, x, y, z);
  for (const [dx, dz] of [[-0.06, 0], [0.05, 0.04], [0.02, -0.06]]) {
    const piece = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), m.fruit);
    piece.position.set(x + dx, y + 0.085, z + dz);
    piece.castShadow = true;
    g.add(piece);
  }
}

// A row of books standing on (x, y, z), its spines to the front.
export function books(g, kit, w, x, y, z, seed = 0) {
  const row = part(g, kit.materials.books, w, 0.19 + (seed % 3) * 0.015, 0.14, x, y, z), uv = row.geometry.attributes.uv;
  // Every row shows another stretch of the picture, as wide as it is itself.
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * w * 0.8 + seed * 0.37);
}

// Books lying on each other.
export function pile(g, kit, x, y, z, tones = [0, 1, 2]) {
  tones.forEach((tone, i) => {
    const book = part(g, kit.covers[tone % kit.covers.length], 0.25 - i * 0.02, 0.028, 0.18 - i * 0.015, x + (i % 2) * 0.01, y + i * 0.029, z, 0.004);
    book.rotation.y = (i - 1) * 0.12;
  });
}
