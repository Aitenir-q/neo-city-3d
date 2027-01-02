// Three collections of furniture, so that not every flat looks like the last one: 0 is made of the catalogue models,
// 1 is soft and round, 2 is straight, on thin black frames. A flat keeps to one of them (`set` in project.js). As in
// furniture.js the front faces +z; `w` and `d` are the width and the depth of the piece.
import * as THREE from 'three';
import { bentBack, books, bouquet, bowl, model, part, pile, pillow, plate, puck, round, sheet, tube } from './carpentry.js?v=419f967728';

// What the built-in furniture of each collection is made of, and the panels behind the television: `wide` pieces with
// a `gap` between them.
export const FINISH = [
  { wood: 'walnut', door: 'front', base: 'graphite', upper: 'oak', tall: 'front', pull: 'brass', desk: 'oak', panels: { material: 'walnut', wide: 0.05, gap: 0.035, deep: 0.04 } },
  { wood: 'oak', door: 'front', base: 'oak', upper: 'front', tall: 'oak', pull: 'brass', desk: 'front', panels: { material: 'stone', wide: 0.62, gap: 0.006, deep: 0.025 } },
  { wood: 'walnut', door: 'graphite', base: 'walnut', upper: 'front', tall: 'walnut', pull: 'black', desk: 'walnut', panels: { material: 'walnut', wide: 0.34, gap: 0.01, deep: 0.03 } },
];

const PENDANT = 1.6;
const mid = (wall, d) => wall ?? -d / 2;

function cord(g, m, x, z, from, height) {
  round(g, m.hood, 0.004, 0.004, height - from, x, from, z);
  round(g, m.hood, 0.045, 0.045, 0.02, x, height - 0.02, z);
}

// Lamps low over a table that is `long` metres along x, or along z when `turned`.
const PENDANTS = [
  (g, m, { long, turned, height }) => {
    for (const t of long < 1.15 ? [0] : [-0.24, 0.24]) {
      const [x, z] = turned ? [0, t * long] : [t * long, 0];
      tube(g, m.hood, 0.035, 0.12, 0.15, x, PENDANT, z);
      round(g, m.brass, 0.018, 0.036, 0.05, x, PENDANT + 0.15, z);
      cord(g, m, x, z, PENDANT + 0.2, height);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), m.bulb);
      bulb.position.set(x, PENDANT + 0.055, z);
      g.add(bulb);
    }
  },
  (g, m, { long, turned, height }) => {
    const spots = long < 1.15 ? [[0, 0.17, 1.62]] : [[-0.2, 0.15, 1.56], [0.2, 0.11, 1.74]];
    for (const [t, r, y] of spots) {
      const [x, z] = turned ? [0, t * long] : [t * long, 0];
      const globe = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m.globe);
      globe.position.set(x, y + r, z);
      globe.castShadow = globe.receiveShadow = true;
      g.add(globe);
      round(g, m.brass, 0.02, 0.03, 0.03, x, y + r * 2 - 0.004, z);
      cord(g, m, x, z, y + r * 2 + 0.026, height);
    }
  },
  (g, m, { long, turned, height }) => {
    const wide = Math.max(0.7, long * 0.78), size = (a, b) => (turned ? [b, a] : [a, b]);
    const put = (material, a, h, b, y) => { const [w, d] = size(a, b); part(g, material, w, h, d, 0, y, 0); };
    put(m.hood, wide, 0.045, 0.05, 1.65);
    put(m.lamp, wide - 0.06, 0.008, 0.026, 1.645);
    for (const t of [-0.4, 0.4]) cord(g, m, turned ? 0 : t * wide, turned ? t * wide : 0, 1.695, height);
  },
];

// A swivel chair at a desk: five feet on castors, a sprung stem, a shell of cloth and rests for the arms.
const STAR = new THREE.Shape(Array.from({ length: 5 }, (_, i) => i * 0.4 * Math.PI).flatMap((turn) => [
  [turn - 0.09, 0.3], [turn + 0.09, 0.3], [turn + 0.55, 0.07], [turn + 0.707, 0.07],
].map(([a, r]) => new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r))));
export function taskChair(kit, g, { x = 0, z = 0, turn = 0, set }) {
  const chair = new THREE.Group(), m = kit.materials;
  const frame = set === 1 ? m.metal : m.black, cover = [kit.wraps[1], m.boucle, m.leather][set];
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(STAR, { depth: 0.026, bevelEnabled: false }).rotateX(-Math.PI / 2), frame);
  star.position.y = 0.055;
  star.castShadow = star.receiveShadow = true;
  chair.add(star);
  for (let i = 0; i < 5; i++) round(chair, m.black, 0.026, 0.026, 0.05, Math.cos(i * 0.4 * Math.PI) * 0.275, 0.006, -Math.sin(i * 0.4 * Math.PI) * 0.275);
  round(chair, m.black, 0.03, 0.036, 0.16, 0, 0.08, 0);
  round(chair, m.metal, 0.016, 0.016, 0.15, 0, 0.24, 0);
  part(chair, m.black, 0.58, 0.022, 0.06, 0, 0.392, 0.03);
  part(chair, m.black, 0.2, 0.04, 0.3, 0, 0.375, -0.04);
  part(chair, cover, 0.49, 0.075, 0.46, 0, 0.412, 0.02, 0.034);
  const spine = part(chair, frame, 0.07, 0.42, 0.018, 0, 0.385, -0.262);
  spine.rotation.x = -0.1;
  sheet(chair, bentBack({ r: 0.46, thick: 0.045, half: 0.53, low: 0.56, rim: (t) => 1.02 - 0.05 * t * t, deep: 0.26, along: 14, around: 10 }), cover, 0, 0, -0.012);
  for (const side of [-1, 1]) {
    part(chair, frame, 0.022, 0.25, 0.045, side * 0.285, 0.392, 0.03);
    part(chair, m.black, 0.07, 0.024, 0.25, side * 0.28, 0.64, 0.03);
  }
  chair.position.set(x, 0, z);
  chair.rotation.y = turn;
  g.add(chair);
}

const CHAIRS = [
  (kit, g, spot) => model(kit, g, 'dining_chair_02', { ...spot, height: 0.9 }),
  // A padded shell on slim legs.
  (kit, g, { x = 0, z = 0, turn = 0 }) => {
    const chair = new THREE.Group(), m = kit.materials;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) round(chair, m.oak, 0.015, 0.01, 0.42, sx * 0.17, 0, sz * 0.17);
    sheet(chair, puck(0.235, 0.1, 0.045), m.boucle, 0, 0.4, 0.01);
    sheet(chair, bentBack({ r: 0.235, thick: 0.055, half: 1.75, low: 0.42, rim: (t) => 0.79 - 0.13 * t * t }), m.boucle);
    chair.position.set(x, 0, z);
    chair.rotation.y = turn;
    g.add(chair);
  },
  // Bent wood on a black frame.
  (kit, g, { x = 0, z = 0, turn = 0 }) => {
    const chair = new THREE.Group(), m = kit.materials;
    for (const sx of [-1, 1]) {
      part(chair, m.black, 0.018, 0.43, 0.018, sx * 0.19, 0, 0.18);
      part(chair, m.black, 0.018, 0.78, 0.018, sx * 0.19, 0, -0.19);
      part(chair, m.black, 0.016, 0.016, 0.36, sx * 0.19, 0.414, 0);
    }
    part(chair, m.walnut, 0.42, 0.022, 0.42, 0, 0.43, 0, 0.01);
    part(chair, m.leather, 0.38, 0.03, 0.38, 0, 0.452, 0, 0.014);
    sheet(chair, bentBack({ r: 0.42, thick: 0.018, half: 0.5, low: 0.6, rim: () => 0.81, deep: 0.23 }), m.walnut);
    chair.position.set(x, 0, z);
    chair.rotation.y = turn;
    g.add(chair);
  },
];

// Pictures: `width` is that of the space they fill, `middle` the height of their middle, `z` the face of the wall.
export function hang(kit, g, which, width, x, middle, z, set) {
  const m = kit.materials, height = width * (which > 3 ? 400 / 288 : 320 / 480), mount = set === 2 ? 0.06 : 0;
  part(g, set === 1 ? m.oak : m.frame, width + 0.04 + mount * 2, height + 0.04 + mount * 2, 0.025, x, middle - height / 2 - 0.02 - mount, z + 0.013);
  if (mount) part(g, m.ceramic, width + mount * 2, height + mount * 2, 0.012, x, middle - height / 2 - mount, z + 0.022);
  part(g, kit.art[which], width, height, 0.012, x, middle - height / 2, z + 0.026);
}
// One wide picture, a pair of upright ones, or a row of three.
const PICTURES = [
  (kit, g, width, x, middle, z, tone) => hang(kit, g, tone % 4, Math.min(1.35, width), x, middle, z, 0),
  (kit, g, width, x, middle, z, tone) => {
    const one = Math.min(0.5, width * 0.4);
    [-1, 1].forEach((side, i) => hang(kit, g, 4 + ((tone + i * 3) % 4), one, x + side * (one / 2 + 0.06), middle, z, 1));
  },
  (kit, g, width, x, middle, z, tone) => {
    const one = Math.min(0.36, width * 0.23);
    [-1, 0, 1].forEach((side, i) => hang(kit, g, 4 + ((tone + i) % 4), one, x + side * (one + 0.2), middle, z, 2));
  },
];
export const pictures = (kit, g, set, ...where) => PICTURES[set](kit, g, ...where);

// A round mirror, or a tall one for a hall.
export function mirror(kit, g, x, middle, z, set) {
  const m = kit.materials;
  if (set === 1) {
    for (const [material, r, h, off] of [[m.brass, 0.37, 0.02, 0.011], [m.mirror, 0.352, 0.012, 0.018]]) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 56).rotateX(Math.PI / 2), material);
      disc.position.set(x, middle, z + off);
      disc.castShadow = disc.receiveShadow = true;
      g.add(disc);
    }
    return;
  }
  const [w, h] = [0.62, set ? 1.7 : 1.2];
  part(g, set ? m.black : m.brass, w + 0.03, h + 0.03, 0.022, x, middle - h / 2 - 0.015, z + 0.012);
  part(g, m.mirror, w, h, 0.012, x, middle - h / 2, z + 0.02);
}

// What a bare stretch of wall, `width` metres long, is given in a room of this kind.
export const BARE_WALL = {
  // With a round mirror over the cabinet already, one is enough.
  hall: (kit, g, { set, width, tone, cabinet }) => {
    if (set === 1 && cabinet) {
      pictures(kit, g, 0, Math.min(1.1, width - 0.2), 0, 1.62, 0, tone);
      return;
    }
    mirror(kit, g, 0, set === 1 ? 1.6 : 1.12, 0, set);
    // Hooks for coats beside it.
    if (width < 1.9) return;
    const m = kit.materials, x = 0.78;
    part(g, set === 1 ? m.oak : m.walnut, 0.62, 0.09, 0.02, x, 1.66, 0.011, 0.004);
    for (const t of [-0.24, -0.08, 0.08, 0.24]) part(g, set === 2 ? m.black : m.brass, 0.016, 0.06, 0.05, x + t, 1.665, 0.045, 0.006);
  },
  living: (kit, g, { set, width, tone }) => pictures(kit, g, (set + 1) % 3, Math.min(1.5, width - 0.2), 0, 1.62, 0, tone + 3),
  bedroom: (kit, g, { set, width, tone }) => {
    if (set === 2) mirror(kit, g, 0, 1.12, 0, 2);
    else pictures(kit, g, set ? 0 : 1, Math.min(1.1, width - 0.2), 0, 1.62, 0, tone + 5);
  },
  // The longer of the two is for drawing on.
  office: (kit, g, { set, width, tone, longest }) => {
    if (longest) {
      const m = kit.materials, wide = Math.min(1.8, width - 0.2), tall = wide * 0.56, low = 1.5 - tall / 2;
      part(g, m.metal, wide + 0.03, tall + 0.03, 0.018, 0, low - 0.015, 0.01);
      part(g, kit.board, wide, tall, 0.006, 0, low, 0.02);
      part(g, m.metal, wide * 0.5, 0.014, 0.06, 0, low - 0.03, 0.045);
      for (const [i, pen] of [m.black, kit.stem, m.terracotta].entries()) part(g, pen, 0.13, 0.016, 0.016, (i - 1) * 0.17, low - 0.016, 0.055);
      return;
    }
    const count = Math.max(1, Math.floor(width / 2.6)), each = width / count;
    for (let i = 0; i < count; i++) pictures(kit, g, set, Math.min(1.9, each - 0.2), (i - (count - 1) / 2) * each, 1.62, 0, tone + i);
  },
};

const SOFAS = [
  ({ g, w, d, kit }) => model(kit, g, 'sofa_02', { width: w, depth: d, height: 0.76 }),
  ({ g, m, w, d, kit }) => {
    part(g, m.black, w - 0.16, 0.07, d - 0.16, 0, 0, 0);
    part(g, m.boucle, w - 0.06, 0.24, d - 0.04, 0, 0.06, 0, 0.07);
    part(g, m.boucle, w - 0.12, 0.62, 0.24, 0, 0.1, -d / 2 + 0.12, 0.11);
    const arm = 0.24, inner = w - arm * 2, seat = d - 0.24;
    for (const side of [-1, 1]) {
      part(g, m.boucle, arm, 0.5, d, side * (w / 2 - arm / 2), 0.08, 0, 0.11);
      part(g, m.boucle, inner / 2 - 0.004, 0.18, seat, (side * inner) / 4, 0.27, d / 2 - seat / 2 + 0.01, 0.075);
      const back = part(g, m.boucle, inner / 2 - 0.01, 0.38, 0.19, (side * inner) / 4, 0.42, -d / 2 + 0.31, 0.09);
      back.rotation.x = -0.16;
    }
    pillow(g, kit.covers[0], 0.44, 0.44, 0.16, -inner / 2 + 0.24, 0.43, -d / 2 + 0.47, -0.32);
    pillow(g, kit.covers[2], 0.36, 0.36, 0.14, -inner / 2 + 0.56, 0.43, -d / 2 + 0.52, -0.36);
    pillow(g, kit.covers[1], 0.44, 0.44, 0.16, inner / 2 - 0.24, 0.43, -d / 2 + 0.47, -0.32);
  },
  ({ g, m, w, d, kit }) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) part(g, m.black, 0.022, 0.15, 0.022, x * (w / 2 - 0.06), 0, z * (d / 2 - 0.07));
    part(g, m.black, w - 0.06, 0.026, d - 0.08, 0, 0.14, 0);
    part(g, m.leather, w - 0.02, 0.13, d - 0.03, 0, 0.166, 0, 0.02);
    const arm = 0.09, inner = w - arm * 2, seats = 3, step = inner / seats, seat = d - 0.16;
    for (const side of [-1, 1]) part(g, m.leather, arm, 0.42, d, side * (w / 2 - arm / 2), 0.17, 0, 0.022);
    part(g, m.leather, inner, 0.5, 0.09, 0, 0.17, -d / 2 + 0.045, 0.022);
    for (let i = 0; i < seats; i++) {
      const x = -inner / 2 + step * (i + 0.5);
      part(g, m.leather, step - 0.006, 0.13, seat, x, 0.292, d / 2 - seat / 2, 0.035);
      const back = part(g, m.leather, step - 0.01, 0.4, 0.13, x, 0.41, -d / 2 + 0.19, 0.045);
      back.rotation.x = -0.14;
    }
    pillow(g, kit.covers[0], 0.42, 0.42, 0.15, inner / 2 - 0.22, 0.42, -d / 2 + 0.35, -0.3);
    pillow(g, kit.covers[1], 0.5, 0.3, 0.13, -inner / 2 + 0.28, 0.42, -d / 2 + 0.35, -0.3);
  },
];

const ARMCHAIRS = [
  // Curved like the sofa and on legs like its own.
  ({ g, m, w, d }) => {
    const r = Math.min(w, d) / 2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) round(g, m.walnut, 0.022, 0.013, 0.17, sx * r * 0.6, 0, sz * r * 0.6);
    sheet(g, puck(r - 0.05, 0.17, 0.06), m.boucle, 0, 0.16, 0.02);
    sheet(g, puck(r - 0.12, 0.13, 0.06), m.boucle, 0, 0.32, 0.05);
    sheet(g, bentBack({ r: r - 0.055, thick: 0.1, half: 1.95, low: 0.18, rim: (t) => 0.78 - 0.2 * t * t }), m.boucle);
    pillow(g, m.linen, 0.4, 0.26, 0.13, 0, 0.45, -r + 0.2, -0.3);
  },
  ({ g, m, w, d, kit }) => {
    const r = Math.min(w, d) / 2;
    round(g, m.walnut, r * 0.62, r * 0.58, 0.07, 0, 0, 0);
    sheet(g, puck(r - 0.04, 0.24, 0.07), kit.wraps[0], 0, 0.065, 0.02);
    sheet(g, puck(r - 0.115, 0.16, 0.065), kit.wraps[0], 0, 0.28, 0.05);
    sheet(g, bentBack({ r: r - 0.06, thick: 0.13, half: 2.05, low: 0.1, rim: (t) => 0.7 - 0.12 * t * t }), kit.wraps[0]);
    pillow(g, m.boucle, 0.36, 0.3, 0.13, 0, 0.42, -r + 0.2, -0.3);
  },
  ({ g, w, d, kit }) => model(kit, g, 'modern_arm_chair_01', { width: w, depth: d }),
];

const COFFEE = [
  ({ g, w, d, kit }) => {
    model(kit, g, 'modern_coffee_table_01', {
      turn: w >= d ? Math.PI / 2 : 0, width: Math.max(0.45, Math.min(w, d)), depth: Math.max(0.8, Math.max(w, d)), height: 0.38,
    });
    model(kit, g, 'ceramic_vase_01', { x: w * 0.18, y: 0.385, scale: 0.7 });
    bouquet(g, kit, w * 0.18, 0.66, 0);
    part(g, kit.covers[1], 0.22, 0.035, 0.16, -w * 0.18, 0.385, 0);
  },
  ({ g, m, w, d, kit }) => {
    const long = Math.max(w, d), at = (t, off) => (w >= d ? [t * long, off] : [off, t * long]);
    const [x, z] = at(-0.17, 0), [sx, sz] = at(0.3, 0.09);
    round(g, m.walnut, 0.22, 0.24, 0.31, x, 0, z);
    round(g, m.stone, 0.32, 0.32, 0.03, x, 0.31, z);
    round(g, m.brass, 0.13, 0.14, 0.012, sx, 0, sz);
    round(g, m.brass, 0.014, 0.014, 0.42, sx, 0.012, sz);
    round(g, m.front, 0.2, 0.2, 0.02, sx, 0.43, sz);
    model(kit, g, 'ceramic_vase_01', { x: x - 0.08, y: 0.34, z, scale: 0.7 });
    bouquet(g, kit, x - 0.08, 0.615, z);
    pile(g, kit, x + 0.13, 0.34, z + 0.06, [2, 0]);
    round(g, m.ceramic, 0.036, 0.03, 0.07, sx, 0.45, sz);
  },
  ({ g, m, w, d, kit }) => {
    const [tw, td] = w >= d ? [Math.max(w, 0.8), Math.max(d, 0.45)] : [Math.max(w, 0.45), Math.max(d, 0.8)];
    for (const x of [-1, 1]) for (const z of [-1, 1]) part(g, m.black, 0.022, 0.35, 0.022, x * (tw / 2 - 0.011), 0, z * (td / 2 - 0.011));
    part(g, m.walnut, tw - 0.04, 0.02, td - 0.04, 0, 0.12, 0);
    part(g, m.stone, tw, 0.028, td, 0, 0.35, 0, 0.006);
    pile(g, kit, tw * 0.12, 0.14, td * 0.1, [0, 2, 1]);
    pile(g, kit, w >= d ? -tw * 0.22 : 0, 0.378, w >= d ? 0 : -td * 0.22, [1, 0]);
    bowl(g, m, w >= d ? tw * 0.22 : 0, 0.378, w >= d ? 0 : td * 0.22);
  },
];

const CONSOLES = [
  ({ g, w, d, kit }) => model(kit, g, 'modern_wooden_cabinet', { width: w, depth: d, height: 0.46 }),
  // Hangs on the wall, or stands on a plinth where there is none.
  ({ g, m, w, d, walled }) => {
    if (!walled) part(g, m.black, w - 0.2, 0.16, d - 0.1, 0, 0, -0.02);
    part(g, m.oak, w, 0.28, d - 0.02, 0, 0.16, -0.01, 0.02);
    const doors = Math.max(2, Math.round(w / 0.5)), step = (w - 0.03) / doors;
    for (let i = 0; i < doors; i++) part(g, m.front, step - 0.006, 0.25, 0.016, -w / 2 + 0.015 + step * (i + 0.5), 0.175, d / 2 - 0.012, 0.006);
  },
  ({ g, m, w, d, kit }) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) part(g, m.black, 0.022, 0.46, 0.022, x * (w / 2 - 0.011), 0, z * (d / 2 - 0.011));
    part(g, m.walnut, w - 0.03, 0.022, d - 0.02, 0, 0.438, 0);
    part(g, m.walnut, w - 0.03, 0.022, d - 0.02, 0, 0.14, 0);
    part(g, m.walnut, w * 0.46, 0.27, d - 0.05, -w * 0.25, 0.165, 0, 0.004);
    books(g, kit, w * 0.24, w * 0.16, 0.162, 0, 3);
    pile(g, kit, w * 0.37, 0.162, 0, [1, 2]);
  },
];

const HEADBOARDS = [
  (g, m, { w, d, head }) => {
    const wide = w + 0.08, panels = Math.round(wide / 0.24);
    for (let i = 0; i < panels; i++) part(g, m.headboard, wide / panels - 0.004, 0.86, head, -wide / 2 + (wide / panels) * (i + 0.5), 0.12, -d / 2 + head / 2, 0.02);
  },
  (g, m, { w, d, head }) => {
    for (const side of [-1, 1]) part(g, m.boucle, w / 2 + 0.06, 0.94, head + 0.03, side * (w / 4 + 0.032), 0.1, -d / 2 + head / 2 + 0.012, 0.05);
  },
  (g, m, { w, d, head }) => {
    part(g, m.walnut, w + 0.1, 0.94, 0.03, 0, 0.1, -d / 2 + 0.015);
    for (const [y, h] of [[0.42, 0.27], [0.7, 0.27]]) part(g, m.leather, w - 0.06, h, head - 0.03, 0, y, -d / 2 + 0.03 + (head - 0.03) / 2, 0.025);
  },
];

// Laid for a meal, or for a meeting in an office.
function table({ g, m, w, d, set, kit, walk, height, office }) {
  const long = w >= d, chair = CHAIRS[office ? Math.max(1, set) : set];
  if (w < 1.15 && d < 1.15) {
    const across = Math.max(0.75, Math.min(w, d));
    if (set === 0) model(kit, g, 'round_wooden_table_02', { width: across, depth: across, height: 0.74 });
    else if (set === 1) {
      round(g, m.stone, across / 2, across / 2, 0.028, 0, 0.715, 0);
      round(g, m.oak, 0.06, 0.2, 0.7, 0, 0.015, 0);
      round(g, m.oak, 0.22, 0.23, 0.02, 0, 0, 0);
    } else {
      part(g, m.stone, across, 0.026, across, 0, 0.716, 0, 0.006);
      part(g, m.black, 0.06, 0.7, 0.06, 0, 0.015, 0);
      part(g, m.black, across * 0.62, 0.016, across * 0.62, 0, 0, 0);
    }
    for (const side of [-1, 1]) chair(kit, g, { x: side * (across / 2 + 0.1), turn: (-side * Math.PI) / 2 });
    bowl(g, m, 0, 0.745, 0);
  } else {
    const tw = long ? w : Math.max(0.75, w - 0.1), td = long ? Math.max(0.75, d - 0.1) : d, run = long ? tw : td, deep = long ? td : tw;
    // Things that belong to the length of the table, wherever it points.
    const put = (material, a, h, b, along, y, across, soft) => (long ? part(g, material, a, h, b, along, y, across, soft) : part(g, material, b, h, a, across, y, along, soft));
    if (set === 0) {
      put(m.walnut, run, 0.045, deep, 0, 0.72, 0, 0.018);
      for (const a of [-1, 1]) for (const b of [-1, 1]) put(m.black, 0.05, 0.72, 0.05, a * (run / 2 - 0.09), 0, b * (deep / 2 - 0.09));
    } else if (set === 1) {
      // A top with round ends.
      const r = deep / 2, half = run / 2 - r, shape = new THREE.Shape();
      shape.moveTo(-half, -r).lineTo(half, -r).absarc(half, 0, r, -Math.PI / 2, Math.PI / 2, false).lineTo(-half, r).absarc(-half, 0, r, Math.PI / 2, Math.PI * 1.5, false);
      const top = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.034, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2), m.oak);
      top.position.y = 0.731;
      if (!long) top.rotation.y = Math.PI / 2;
      top.castShadow = top.receiveShadow = true;
      g.add(top);
      for (const side of [-1, 1]) round(g, m.oak, 0.13, 0.19, 0.731, long ? side * run * 0.25 : 0, 0, long ? 0 : side * run * 0.25);
    } else {
      put(m.stone, run, 0.028, deep, 0, 0.737, 0, 0.006);
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) {
          const leg = put(m.black, 0.03, 0.74, 0.03, a * (run / 2 - 0.2), 0, b * deep * 0.24);
          // The two legs of a trestle lean on each other.
          if (long) leg.rotation.x = b * -0.24;
          else leg.rotation.z = b * 0.24;
        }
        put(m.black, 0.03, 0.02, deep * 0.6, a * (run / 2 - 0.2), 0.717, 0);
      }
    }
    const seats = Math.max(1, Math.round(run / (office ? 0.75 : 0.6)));
    for (let i = 0; i < seats; i++) {
      const t = -0.5 + (i + 0.5) / seats;
      for (const side of [-1, 1]) {
        chair(kit, g, long ? { x: t * tw, z: side * (td / 2 + 0.07), turn: side < 0 ? 0 : Math.PI }
          : { x: side * (tw / 2 + 0.07), z: t * td, turn: (-side * Math.PI) / 2 });
        const [x, z] = long ? [t * tw, side * (td / 2 - 0.2)] : [side * (tw / 2 - 0.2), t * td];
        if (!office) plate(g, m, x, z, 0.765);
        else part(g, kit.covers[(i + (side + 1) / 2) % 3], long ? 0.17 : 0.24, 0.012, long ? 0.24 : 0.17, x, 0.765, z, 0.003);
      }
    }
    if (office) model(kit, g, 'potted_plant_04', { y: 0.765, scale: 1.2 });
    else if (set === 1) {
      model(kit, g, 'ceramic_vase_01', { y: 0.765, scale: 0.8 });
      bouquet(g, kit, 0, 1.08, 0);
    } else bowl(g, m, 0, 0.765, 0);
  }
  if (walk) PENDANTS[set](g, m, { long: Math.max(w, d), turned: !long, height });
}

export const COLLECTIONS = {
  sofa(piece) {
    const { g, kit, set, w, d, walk, wall, tone } = piece;
    SOFAS[set](piece);
    if (walk && wall !== null) pictures(kit, g, set, w * 0.62, 0, set ? 1.62 : 1.72, mid(wall, d), tone);
  },
  armchair: (piece) => ARMCHAIRS[piece.set](piece),
  coffee: (piece) => COFFEE[piece.set](piece),
  table,
  console: (piece) => CONSOLES[piece.set](piece),
  headboard: (g, m, set, size) => HEADBOARDS[set](g, m, size),
};
