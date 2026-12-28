// A tower after the developer's renders. Housing: ribbon windows between white bands with a copper edge, a slate recess
// between white piers, a golden screen under a flat white roof. Offices: a curtain wall with white fins, short ones on
// bronze beside the gap between the two towers, and a glass screen round most of the roof. The walls themselves are flat
// and drawn by facade.js; what stands out of them is modelled. Everything is ordered storey by storey, so the tower can
// be cut open at any level by drawing less of it.
import * as THREE from 'three';
import { floorElevation } from '../data/project.js?v=d78660e356';
import { WALLS } from './facade.js?v=d78660e356';
import { signGeometry } from './sign.js?v=d78660e356';
import { random } from './textures.js?v=d78660e356';

const unit = new THREE.BoxGeometry(1, 1, 1);
const sheet = new THREE.PlaneGeometry(1, 1);
// How far behind the footprint the glazing lies, and how much further the recess between the bays.
const SET = 0.3, RECESS = 1.1;
// Where the recess begins and ends, as a share of a long and of a short side.
const SPLIT = { long: [0.3, 0.46], short: [0.41, 0.59] };

// The share of the wall with short fins on the side of the avenue and on the side of the gap; of the roof, the part
// inside the glass screen, and the heights of its two rows. The rest of the roof is an open terrace.
const SHORT_FINS = { avenue: 0.37, gap: 0.64 }, SCREEN = { share: 0.72, rows: [2.6, 4.4] };

const local = new THREE.Matrix4(), scale = new THREE.Vector3();

// A side of a building: `turn` brings the outward direction from +z to where it looks. Places are given along the side
// (from its middle), up, and outwards from it.
function side(span, reach, turn, x = 0, z = 0) {
  const frame = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z).multiply(new THREE.Matrix4().makeTranslation(0, 0, reach));
  return {
    span,
    place: (along, y, out, wide, high, deep) => local.makeTranslation(along, y, out).scale(scale.set(wide, high, deep)).premultiply(frame).clone(),
  };
}

const sides = (w, d, z = 0) => [side(w, d / 2, 0, 0, z), side(d, w / 2, Math.PI / 2, 0, z), side(w, d / 2, Math.PI, 0, z), side(d, w / 2, -Math.PI / 2, 0, z)];

// Where the walls of an office tower change from long fins to short ones: beside the gap (`inner` tells its end) on the
// avenue, which the last side looks at, and round the corner from there. Returns [where, towards which end the short
// ones are], or null for a side with long fins only.
function change(index, span, pitch, inner) {
  const avenue = index === 3;
  if (!avenue && index !== (inner > 0 ? 0 : 2)) return null;
  const end = avenue ? inner : -inner;
  // On a line of the glazing where a pair of long fins ends.
  const wide = 2 * pitch * Math.round(((avenue ? SHORT_FINS.avenue : SHORT_FINS.gap) * span) / (2 * pitch));
  return [end * (span / 2 - wide), end];
}

// Items are { f, matrix } with, for walls, `wall` and `stand` (facade.js). cut(n) leaves the storeys below n.
function layer(items, material) {
  items.sort((a, b) => a.f - b.f);
  const flat = items[0].wall !== undefined;
  const mesh = new THREE.InstancedMesh(flat ? sheet.clone() : unit, material, items.length);
  items.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
  if (flat) {
    for (const name of ['wall', 'stand']) {
      mesh.geometry.setAttribute(name, new THREE.InstancedBufferAttribute(Float32Array.from(items.flatMap((item) => item[name])), 4));
    }
  }
  // Hundreds of thin parts casting shadows on each other shimmer as the camera moves, so they only take those of the
  // towers; the shadows they throw on the wall behind them are worked out there.
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  // Left out of the corner shade, which speckles on parts this thin; the plain volume of the tower stands in.
  mesh.userData.fine = true;
  mesh.computeBoundingSphere();
  mesh.userData.cut = (n) => { mesh.count = n == null ? items.length : items.filter((item) => item.f < n).length; };
  return mesh;
}

function box(material, w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(unit, material);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  return mesh;
}

// The shops at the foot of a building: glazing, columns and a cornice over every level.
function shopfront(face, bottom, height, { f, own }, { walls, stone }) {
  const wide = face.span - 0.6;
  walls.push({ f, matrix: face.place(0, bottom + height / 2, -0.35, wide, height, 1), wall: [wide, height, WALLS.shop, own], stand: [own, f, 0, 1] });
  stone.push({ f, matrix: face.place(0, bottom + height - 0.22, 0.05, face.span + 0.9, 0.62, 0.9) });
  const count = Math.max(1, Math.round(face.span / 7));
  for (let i = 0; i <= count; i++) {
    stone.push({ f, matrix: face.place(-face.span / 2 + (face.span / count) * i, bottom + height / 2, -0.05, 0.55, height, 0.6) });
  }
}

// The low buildings with shops between the towers: `points` are the corners [x, z] of the outline.
export function createShops(points, levels, m) {
  const parts = { walls: [], stone: [] };
  const area = points.reduce((sum, [x, z], i) => {
    const [u, v] = points[(i + 1) % points.length];
    return sum + x * v - u * z;
  }, 0);
  const around = area > 0 ? [...points].reverse() : points;
  around.forEach(([x, z], i) => {
    const [u, v] = around[(i + 1) % around.length];
    const face = side(Math.hypot(u - x, v - z), 0.45, -Math.atan2(v - z, u - x), (x + u) / 2, (z + v) / 2);
    let bottom = 0;
    levels.forEach((height, level) => {
      shopfront(face, bottom, height, { f: level, own: i * 3 + level + Math.abs(x) }, parts);
      bottom += height;
    });
  });
  const group = new THREE.Group();
  group.add(layer(parts.walls, m.wall), layer(parts.stone, m.stone));
  return group;
}

export function createTower(b, m) {
  const group = new THREE.Group();
  // Plan width runs along local z and plan depth along local x.
  const [d, w] = b.size;
  const base = floorElevation(b, b.first);
  const floors = b.floors - b.first + 1;
  const step = b.typical, rise = floors * step, top = base + rise;
  const office = b.use !== 'Жилой дом';
  const walls = [], bands = [], stone = [], fine = [];
  const faces = sides(w, d);

  faces.forEach((face, index) => {
    const { span, place } = face, half = span / 2;
    // The walls meet at the corners behind the bands, which on the first and third side run on round the corner.
    const ends = index % 2 ? -SET : 0.2;
    const long = span > Math.min(w, d) + 1;
    const [from, to] = (long ? SPLIT.long : SPLIT.short).map((share) => share * span - half);
    const pitch = span / Math.round(span / 1.4);
    const [turn, end] = (office && change(index, span, pitch, b.inner)) || [];
    let stretches;
    if (!office) stretches = [[-half + SET, from, WALLS.bays], [from, to, WALLS.recess], [to, half - SET, WALLS.bays]];
    else if (!end) stretches = [[-half + SET, half - SET, WALLS.fins]];
    else stretches = [[-half + SET, turn, end > 0 ? WALLS.fins : WALLS.stagger], [turn, half - SET, end > 0 ? WALLS.stagger : WALLS.fins]];

    for (let f = 0; f < floors; f++) {
      const y = base + f * step;
      stretches.forEach(([a, c, kind], i) => {
        const deep = kind === WALLS.recess ? SET + RECESS : SET, wide = c - a, middle = (a + c) / 2;
        walls.push({
          f, matrix: place(middle, y + step / 2, -deep, wide, step, 1),
          wall: [wide, step, kind, office ? pitch : index + i], stand: [a + half + (office ? 0 : index * 20), f, f * step, rise],
        });
        if (kind !== WALLS.bays) return;
        // A deeper ledge marks the fifth storey, as in the renders.
        const ledge = f === 4 ? 0.3 : 0;
        const start = i ? a : a - SET - ends, end = i ? c + SET + ends : c;
        bands.push({ f, matrix: place((start + end) / 2, y + 0.14 + ledge / 2, -0.05 + ledge / 2, end - start, 0.82 + ledge, 0.5 + ledge) });
      });
      if (office) {
        if (end) stone.push({ f, matrix: place(turn, y + step / 2, 0, 0.7, step, 0.8) });
        if (!(index % 2)) for (const at of [-half, half]) stone.push({ f, matrix: place(at, y + step / 2, -0.15, 0.95, step, 0.95) });
      } else {
        for (const at of [from, to]) {
          stone.push({ f, matrix: place(at, y + step / 2, -0.55, 0.5, step, 1.75) });
        }
      }
    }
    for (let level = 1; level < b.first; level++) {
      const bottom = floorElevation(b, level);
      shopfront(face, bottom, floorElevation(b, level + 1) - bottom, { f: -1, own: b.id * 9 + index + level * 4 }, { walls, stone });
    }
  });

  const layers = [layer(walls, m.wall), layer(stone, office ? m.silver : m.stone)];
  if (bands.length) layers.push(layer(bands, m.band));
  group.add(...layers);

  // The shadow of the tower comes from a simple volume inside the recesses.
  const inner = 2 * (SET + RECESS) + 0.5;
  const body = box(m.caster, w - inner, 1, d - inner, 0, 0, 0);
  body.castShadow = true;
  // The shade in corners is worked out on a volume round the whole facade: posts standing out of it would be stained
  // by what is behind them.
  const shell = box(m.caster, w + 0.8, 1, d + 0.8, 0, 0, 0);
  shell.userData.solid = true;
  group.add(body, shell);

  const crown = new THREE.Group();
  const rnd = random(b.id * 131);
  crown.add(box(m.roof, w - 0.7, 0.3, d - 0.7, 0, top + 0.15, 0));
  // The part of the roof with the plant room, and its middle.
  const deck = office ? d * SCREEN.share : d, mid = office ? (b.inner * (d - deck)) / 2 : 0;
  crown.add(box(m.roof, w * 0.4, 3.4, deck * 0.32, 0, top + 1.9, mid));
  fine.push(layer([{ f: 0, matrix: new THREE.Matrix4().makeTranslation(0, top + 3.7, mid).scale(scale.set(w * 0.43, 0.3, deck * 0.35)) }], m.stone));
  // Ventilation and cooling plant, which every real roof has.
  const plant = [];
  for (let i = 0; i < 9; i++) {
    const end = i % 2 ? 1 : -1, size = 0.9 + rnd() * 1.6;
    plant.push({ f: 0, matrix: new THREE.Matrix4().makeTranslation((rnd() - 0.5) * w * 0.5, top + 0.3 + size * 0.35, mid + end * deck * (0.24 + rnd() * 0.1)).scale(scale.set(size * 1.3, size * 0.7, size)) });
  }
  if (office) {
    const fins = [], panes = [];
    for (const { span, place } of faces) fins.push({ f: 0, matrix: place(0, top + 0.1, -0.05, span + 0.7, 0.6, 0.7) });
    for (const { span, place } of sides(w, deck, mid)) {
      const count = Math.round(span / 2.3), gap = span / count;
      let bottom = top + 0.3;
      SCREEN.rows.forEach((height, row) => {
        // The posts of the lower row stand between those of the upper one.
        for (let i = row ? 0 : 0.5; i <= count; i++) fins.push({ f: 0, matrix: place(-span / 2 + gap * i, bottom + height / 2, -0.05, 0.2, height, 0.36) });
        bottom += height;
        fins.push({ f: 0, matrix: place(0, bottom, -0.05, span + 0.3, 0.2, 0.42) });
      });
      panes.push({ f: 0, matrix: place(0, (top + 0.3 + bottom) / 2, -0.12, span - 0.3, bottom - top - 0.3, 0.05) });
    }
    fine.push(layer(fins, m.silver), layer(panes, m.screen));
    crown.add(box(m.green, w - 2, 0.2, d - 2, 0, top + 0.36, 0));
    if (b.sign) {
      const wide = 10.4, sign = new THREE.Mesh(signGeometry(wide, 0.35), m.sign);
      sign.applyMatrix4(faces[3].place(-b.inner * (d / 2 - 1.6) - (b.inner < 0 ? wide : 0), top - 6.4, 0.25, 1, 1, 1));
      fine.push(sign);
    }
  } else {
    // A ring round the roof, open where the facades have their recess.
    const screens = [], ring = [];
    faces.forEach(({ span, place }, index) => {
      const long = span > Math.min(w, d) + 1, half = span / 2;
      const [from, to] = (long ? SPLIT.long : SPLIT.short).map((share) => share * span - half);
      const wing = index % 2 ? -2.7 : 0.75, body_ = index % 2 ? -2.7 : -0.2;
      for (const [start, end] of [[-1, from], [to, 1]]) {
        const stretch = (reach) => [start === -1 ? -half - reach : start, end === 1 ? half + reach : end];
        const [a, c] = stretch(body_), [e, g] = stretch(wing);
        screens.push({ f: 0, matrix: place((a + c) / 2, top + 1.5, -1.35, c - a, 2.8, 2.3) });
        ring.push({ f: 0, matrix: place((e + g) / 2, top + 3.1, -0.975, g - e, 0.42, 3.45) });
        ring.push({ f: 0, matrix: place((a + c) / 2, top + 1.5, -2.55, c - a, 2.8, 0.2) });
      }
      for (const at of [from, to]) ring.push({ f: 0, matrix: place(at, top + 1.45, -0.55, 0.5, 2.9, 1.75) });
      ring.push({ f: 0, matrix: place((from + to) / 2, top + 0.45, -SET - RECESS - 0.1, to - from, 0.9, 0.3) });
    });
    fine.push(layer(screens, m.gold), layer(ring, m.stone));
  }
  fine.push(layer(plant, m.plant));
  // The volume that throws the shadow of the tower ends above the roof and would darken its own crown.
  for (const mesh of fine) mesh.receiveShadow = false;
  crown.add(...fine);
  group.add(crown);

  // floor = null draws the whole tower; otherwise everything from that storey up is removed.
  function cut(floor) {
    const count = floor == null ? floors : Math.min(floors, Math.max(0, floor - b.first));
    for (const mesh of layers) mesh.userData.cut(count);
    const height = floor == null ? base + rise + 3 : base + count * step - 0.6;
    body.scale.y = height;
    body.position.y = height / 2;
    shell.scale.y = floor == null ? base + rise + 0.29 : height;
    shell.position.y = shell.scale.y / 2;
    crown.visible = floor == null;
  }
  cut(null);
  return { group, cut, peak: top + (office ? 0.3 + SCREEN.rows[0] + SCREEN.rows[1] : 3.3) };
}
