// Furniture in a local frame: the front faces +z, the back (headboard, wall side) faces -z.
import * as THREE from 'three';
import { surface } from './assets.js?v=419f967728';
import { books, bouquet, model, part, pillow, round, tube } from './carpentry.js?v=419f967728';
import { COLLECTIONS, FINISH, mirror, pictures, taskChair } from './collections.js?v=419f967728';
import { board, carpet, fabric, film, grain, loops, painting, random, softEdge, softPatch, spines, workspace } from './textures.js?v=419f967728';

// Each style gets its own copies of the catalogue models' materials: upholstery is recoloured by
// swapping the photographic texture for a plain colour, wood is tinted, and the geometry stays shared.
function styledModels(assets, indoors, style) {
  const out = {};
  for (const [name, source] of Object.entries(assets.models)) {
    const scene = source.scene.clone();
    const copies = new Map();
    scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!copies.has(o.material)) {
        const material = o.material.clone();
        Object.assign(material, indoors);
        // Fringe is cut out like leaves; blended, it would have to be drawn and lit apart from the rest.
        if (material.transparent) Object.assign(material, { transparent: false, depthWrite: true, alphaTest: 0.4 });
        if (style.upholstery[material.name] !== undefined) {
          material.map = null;
          material.color.set(style.upholstery[material.name]);
        } else if (/cabinet|table/.test(name)) {
          material.color.setRGB(...style.wood);
        }
        copies.set(o.material, material);
      }
      o.material = copies.get(o.material);
    });
    out[name] = { ...source, scene };
  }
  return out;
}

// `environment` is the studio lighting reflected by everything indoors; outdoors keeps the sky.
export function createKit(assets, environment, style) {
  const indoors = { envMap: environment, envMapIntensity: 0.8 };
  const standard = (options) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...indoors, ...options });
  const cloth = (...tone) => standard({ map: fabric(...tone), roughness: 0.96 });
  const shading = (map, opacity) => new THREE.MeshBasicMaterial({
    color: 0x24170c, alphaMap: map, transparent: true, opacity, depthWrite: false,
  });
  const flat = (color) => standard({ color, roughness: 0.75 });
  const display = (picture) => standard({ color: 0x000000, emissive: 0xffffff, emissiveMap: picture, emissiveIntensity: 0.75, roughness: 0.15 });
  return {
    assets,
    style,
    indoors,
    models: styledModels(assets, indoors, style),
    shade: { patch: shading(softPatch(), 0.5), edge: shading(softEdge(), 0.34) },
    // Painted feature walls, bedspreads and flowers give each room its colour.
    accents: style.accents.map(flat),
    covers: style.covers.map((tone) => cloth(...tone)),
    // The same for large cloths whose texture coordinates run over the whole of them once.
    throws: style.covers.map((tone) => cloth(...tone, [0.2, 0.35])),
    // And for coverings of chairs.
    wraps: style.covers.map((tone) => cloth(...tone, [0.16, 0.5])),
    petals: [0xe8788a, 0xf3e4d2, 0xf0a35e, 0xb886b0].map(flat),
    stem: flat(0x6f8f4e),
    materials: {
      oak: standard({ map: grain(...style.oak), roughness: 0.5 }),
      walnut: standard({ map: grain(...style.walnut), roughness: 0.45 }),
      front: standard({ color: style.front, roughness: 0.4 }),
      // Kitchen base units.
      graphite: standard({ color: style.base, roughness: 0.38 }),
      stone: surface(assets, 'large_floor_tiles_02', 1.4, { ...indoors, color: style.counter, roughness: 0.35 }),
      linen: cloth(36, 16, 90),
      duvet: cloth(32, 14, 76),
      quilt: cloth(32, 14, 80, [0.2, 0.2]),
      sheet: cloth(36, 16, 90, [0.2, 0.7]),
      throw: cloth(16, 38, 42),
      headboard: cloth(...style.headboard),
      curtain: standard({ map: fabric(...style.curtain, [0.35, 2.2]), roughness: 1, side: THREE.DoubleSide }),
      towel: cloth(...style.towel),
      rug: cloth(...style.rug, [1.1, 1.1]),
      rings: standard({ map: carpet(1, style.rug), roughness: 0.96 }),
      lines: standard({ map: carpet(2, style.rug), roughness: 0.96 }),
      boucle: standard({ map: loops(...style.boucle), roughness: 1 }),
      leather: standard({ color: style.leather, roughness: 0.5 }),
      books: standard({ map: spines(style.accents), roughness: 0.8 }),
      black: standard({ color: 0x131416, roughness: 0.22, metalness: 0.25 }),
      hood: standard({ color: 0x1d1b19, roughness: 0.45, metalness: 0.3, side: THREE.DoubleSide }),
      metal: standard({ color: 0xd0d3d5, roughness: 0.24, metalness: 0.9 }),
      brass: standard({ color: style.brass, roughness: 0.3, metalness: 0.85 }),
      ceramic: standard({ color: 0xf6f5f1, roughness: 0.12 }),
      terracotta: standard({ color: 0xb4684a, roughness: 0.6 }),
      fruit: standard({ color: 0xd9822b, roughness: 0.5 }),
      mirror: standard({ color: 0xd5dde0, roughness: 0.03, metalness: 1 }),
      glass: standard({ color: 0xdcebf2, roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.13, depthWrite: false }),
      lamp: standard({ name: 'lamp', color: 0xfff0d2, emissive: 0xffd89a, emissiveIntensity: 2.4 }),
      bulb: standard({ name: 'bulb', color: 0xfff0d2, emissive: 0xffd89a, emissiveIntensity: 2.4 }),
      globe: standard({ name: 'globe', color: 0xfff6e6, emissive: 0xffd89a, emissiveIntensity: 1.1 }),
      shade: standard({ name: 'shade', color: 0xf4e8d4, emissive: 0xffd89a, emissiveIntensity: 0.7, side: THREE.DoubleSide }),
      frame: standard({ color: 0x1d1b19, roughness: 0.4 }),
    },
    art: Array.from({ length: 8 }, (_, i) => standard({ map: painting(i, style.accents), roughness: 0.8 })),
    // What is on in a living room, and what an office has on its screens and its whiteboard.
    films: Array.from({ length: 4 }, (_, i) => display(film(i))),
    work: Array.from({ length: 3 }, (_, i) => display(workspace(i))),
    board: standard({ map: board(), roughness: 0.25 }),
  };
}

// A soft shadow on the floor under a piece of furniture.
function grounding(group, kit, w, d) {
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.5, d + 0.5).rotateX(-Math.PI / 2), kit.shade.patch);
  patch.position.y = 0.024;
  group.add(patch);
}

// A cloth lying across a bed, `w` wide and reaching from `from` to `to` along it, that hangs down by `drop` at the sides
// and, with `foot`, over the end. Its middle lies at height 0. The texture coordinates run once over the whole of it.
const EDGE = 0.05;
function throwOver(w, from, to, { drop, foot = false, seed = 0 }) {
  const across = 56, along = 40, wide = w / 2 - EDGE, end = foot ? to - EDGE : Infinity, last = foot ? to - EDGE + drop : to;
  const position = [], uv = [], index = [];
  for (let j = 0; j <= along; j++) {
    for (let i = 0; i <= across; i++) {
      const s = (i / across - 0.5) * 2 * (wide + drop), t = from + (j / along) * (last - from);
      const dx = Math.max(Math.abs(s) - wide, 0), dz = Math.max(t - end, 0), over = Math.hypot(dx, dz);
      // Over the edge in a quarter of a circle, then straight down in shallow folds.
      const bend = Math.min(over / EDGE, Math.PI / 2), hang = Math.max(over - (EDGE * Math.PI) / 2, 0);
      const fold = Math.sin((dx > dz ? t : s) * 21 + seed) * Math.min(hang, 0.2) * 0.06, out = EDGE * Math.sin(bend) + fold;
      const wrinkle = 0.006 * Math.sin(s * 5 + t * 9 + seed) + 0.004 * Math.sin(s * 17 - t * 6 + seed * 2) + 0.003 * Math.sin(t * 31 + s * 4);
      // The edges that lie on the bed run out flat.
      const thick = Math.max(0, Math.min(1, (t - from) / 0.05, foot ? 1 : (to - t) / 0.05)), puff = 0.045 * Math.sqrt(1 - (1 - thick) ** 2);
      position.push(
        Math.sign(s) * (Math.min(Math.abs(s), wide) + (over ? (dx / over) * out : 0)),
        puff + wrinkle * (1 - bend / (Math.PI / 2)) - EDGE * (1 - Math.cos(bend)) - hang,
        Math.min(t, end) + (over ? (dz / over) * out : 0),
      );
      uv.push(i / across, j / along);
      if (i && j) {
        const d = j * (across + 1) + i, a = d - across - 2;
        index.push(a, d - 1, d, a, d, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// What hangs on the wall over a desk: a shelf, felt that swallows the noise, or a board for notes.
const OVER_DESK = [
  ({ g, m, kit, wide, wall, tone }) => {
    for (const y of [1.45, 1.82]) part(g, m.oak, wide * 0.86, 0.028, 0.23, 0, y, wall + 0.122);
    for (const [y, x, share] of [[1.478, -0.18, 0.34], [1.848, 0.14, 0.42]]) books(g, kit, wide * share, wide * x, y, wall + 0.11, tone + Math.round(y));
    model(kit, g, 'potted_plant_04', { x: wide * 0.28, y: 1.478, z: wall + 0.12 });
    for (const [i, x] of [-0.34, -0.27].entries()) part(g, i ? m.front : m.graphite, 0.075, 0.27, 0.19, wide * x, 1.848, wall + 0.11);
  },
  ({ g, kit, wide, wall, tone }) => {
    const count = 3, step = wide / count;
    for (let i = 0; i < count; i++) part(g, kit.covers[(tone + i) % kit.covers.length], step - 0.012, 0.9, 0.04, (i - 1) * step, 1.36, wall + 0.021, 0.012);
  },
  ({ g, m, kit, wide, wall, tone }) => {
    const span = wide * 0.8, tall = 0.66, low = 1.4, rnd = random(tone);
    part(g, m.black, span + 0.03, tall + 0.03, 0.014, 0, low - 0.015, wall + 0.008);
    part(g, m.headboard, span, tall, 0.012, 0, low, wall + 0.016);
    for (let i = 0; i < 9; i++) {
      const x = ((i % 5) - 2 + (i > 4 ? 0.5 : 0)) * span * 0.18, big = rnd() > 0.45;
      const sheet = part(g, big ? m.ceramic : kit.covers[i % kit.covers.length], big ? 0.12 : 0.076, big ? 0.17 : 0.076, 0.002, x, low + (i > 4 ? 0.07 : 0.38) + rnd() * 0.05, wall + 0.0235);
      sheet.rotation.z = (rnd() - 0.5) * 0.12;
    }
  },
];

const BUILDERS = {
  // An office workstation: the desk stands at the back of the footprint, its chair in front.
  desk({ g, m, w, d, kit, set, walk, wall, walls, tone }) {
    const top = Math.min(0.7, d * 0.6), middle = -d / 2 + top / 2;
    const wide = w - 0.08;
    part(g, m[FINISH[set].desk], wide, 0.035, top, 0, 0.73, middle, 0.008);
    for (const side of [-1, 1]) part(g, m.black, 0.04, 0.73, top - 0.06, side * (wide / 2 - 0.05), 0, middle);
    part(g, m.black, 0.18, 0.012, 0.14, 0, 0.765, middle - top * 0.22);
    part(g, m.black, 0.035, 0.16, 0.025, 0, 0.765, middle - top * 0.28);
    part(g, m.black, 0.58, 0.34, 0.025, 0, 0.9, middle - top * 0.26, 0.006);
    part(g, kit.work[tone % kit.work.length], 0.55, 0.31, 0.004, 0, 0.915, middle - top * 0.26 + 0.016);
    part(g, m.graphite, 0.4, 0.016, 0.14, 0, 0.765, middle + top * 0.15, 0.004);
    part(g, m.graphite, 0.06, 0.024, 0.1, 0.29, 0.765, middle + top * 0.16);
    part(g, kit.covers[tone % kit.covers.length], 0.16, 0.014, 0.22, -wide * 0.36, 0.765, middle + top * 0.12);
    // Drawers on castors.
    const side = tone % 2 ? 1 : -1, chest = side * (wide / 2 - 0.3);
    part(g, m.front, 0.4, 0.5, top - 0.16, chest, 0.06, middle - 0.02, 0.006);
    for (const y of [0.085, 0.24, 0.395]) part(g, m.black, 0.16, 0.012, 0.012, chest, y + 0.115, middle - 0.02 + (top - 0.16) / 2 + 0.004);
    round(g, m.ceramic, 0.04, 0.035, 0.09, wide * 0.36, 0.765, middle);
    taskChair(kit, g, { x: -side * 0.08, z: middle + top / 2 + 0.2, turn: Math.PI + ((tone % 5) - 2) * 0.2, set });
    const free = Math.min(wide, walls.reach * 2 - 0.1);
    if (walk && wall !== null && free > 0.7) OVER_DESK[(set + (tone % 2)) % OVER_DESK.length]({ g, m, kit, wide: free, wall, tone });
  },
  rug({ g, m, w, d, set }) {
    if (set === 1) round(g, m.rings, Math.min(w, d) * 0.53, Math.min(w, d) * 0.53, 0.016, 0, 0.002, 0);
    else part(g, set ? m.lines : m.rug, w, 0.016, d, 0, 0.002, 0, 0.006);
  },
  bed({ g, m, w, d, walk, wall, kit, tone, set }) {
    const head = 0.08, long = d - head, middle = head / 2, top = 0.45, wood = m[FINISH[set].wood];
    for (const x of [-1, 1]) for (const z of [-1, 1]) part(g, wood, 0.05, 0.12, 0.05, x * (w / 2 - 0.08), 0, middle + z * (long / 2 - 0.1));
    part(g, wood, w, 0.11, long, 0, 0.12, middle, 0.02);
    part(g, m.linen, w - 0.02, 0.22, long - 0.03, 0, 0.22, middle, 0.08);
    const cover = kit.covers[tone % kit.covers.length];
    if (walk) {
      for (const [material, y, ...shape] of [
        [m.quilt, top, w + 0.05, -d * 0.24, d / 2 + 0.03, { drop: 0.2, foot: true, seed: tone }],
        [m.sheet, top + 0.02, w + 0.08, -d * 0.3, -d * 0.14, { drop: 0.15, seed: tone + 2 }],
        [kit.throws[tone % kit.throws.length], top + 0.025, w + 0.11, d * 0.2, d * 0.38, { drop: 0.26, seed: tone + 4 }],
      ]) {
        const cloth = new THREE.Mesh(throwOver(...shape), material);
        cloth.position.y = y;
        cloth.castShadow = cloth.receiveShadow = cloth.userData.unfolded = true;
        g.add(cloth);
      }
    } else {
      part(g, m.duvet, w + 0.03, 0.11, d * 0.72, 0, 0.38, d * 0.13, 0.05);
      part(g, m.linen, w + 0.04, 0.05, 0.28, 0, 0.45, -d * 0.2, 0.025);
      part(g, cover, w + 0.05, 0.05, d * 0.2, 0, 0.47, d * 0.28, 0.02);
    }
    COLLECTIONS.headboard(g, m, set, { w, d, head });
    const pillows = w > 1.15 ? [-w / 4, w / 4] : [0];
    for (const x of pillows) pillow(g, m.linen, Math.min(0.66, w / pillows.length - 0.08), 0.4, 0.17, x, 0.42, -d / 2 + 0.26, -0.75);
    pillow(g, cover, Math.min(0.6, w * 0.45), 0.28, 0.14, 0, 0.45, -d / 2 + 0.44, -0.8);
    if (walk && wall !== null) pictures(kit, g, set, w * 0.6, 0, 1.62, wall, tone + 1);
  },
  // A bedside table with its lamp.
  stand({ g, m, w, d, set }) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) part(g, m.black, 0.02, 0.14, 0.02, x * (w / 2 - 0.03), 0, z * (d / 2 - 0.03));
    part(g, m[FINISH[set].wood], w, 0.32, d, 0, 0.14, 0, 0.01);
    for (const y of [0.155, 0.305]) part(g, m.front, w - 0.03, 0.14, 0.012, 0, y, d / 2 + 0.003);
    round(g, m.brass, 0.05, 0.055, 0.015, 0, 0.46, -0.02);
    round(g, m.brass, 0.008, 0.008, 0.2, 0, 0.475, -0.02);
    tube(g, m.shade, 0.075, 0.095, 0.15, 0, 0.62, -0.02);
  },
  sofa: COLLECTIONS.sofa,
  armchair: COLLECTIONS.armchair,
  coffee: COLLECTIONS.coffee,
  table: COLLECTIONS.table,
  tv(piece) {
    const { g, m, w, d, wall, kit, tone } = piece, wide = Math.min(w * 0.8, 1.45), walled = wall !== null;
    COLLECTIONS.console({ ...piece, walled });
    // In front of the panels, see interior.js.
    const back = walled ? wall + 0.075 : -d / 2 + 0.03;
    // Against a wall the screen hangs above the cabinet; standing free it needs its own foot.
    const low = walled ? 0.78 : 0.55;
    if (!walled) {
      part(g, m.black, wide * 0.3, 0.016, 0.22, 0, 0.465, back + 0.05);
      part(g, m.black, 0.06, 0.12, 0.025, 0, 0.465, back);
    }
    part(g, m.black, wide, wide * 0.57, 0.04, 0, low, back, 0.008);
    part(g, kit.films[tone % kit.films.length], wide - 0.03, wide * 0.57 - 0.03, 0.008, 0, low + 0.015, back + 0.022);
    model(kit, g, 'potted_plant_04', { x: w * 0.42, y: 0.47, scale: 1.1 });
  },
  kitchen({ g, m, w, d, walk, wall, hand, kit, set }) {
    const { base, upper, pull } = FINISH[set];
    part(g, m.black, w, 0.1, d - 0.07, 0, 0, -0.035);
    // Keeps the light behind the units from showing through the gaps between their fronts.
    part(g, m.black, w - 0.02, 0.74, d - 0.08, 0, 0.11, -0.02);
    const units = Math.max(1, Math.round(w / 0.6)), step = w / units;
    // The hob and the sink each take the middle of a unit of their own.
    const unit = (share) => hand * (-w / 2 + step * (Math.floor(units * share) + 0.5)), hob = unit(0.75), sink = unit(0.25);
    for (let i = 0; i < units; i++) {
      const x = -w / 2 + step * (i + 0.5), oven = Math.abs(x - hob) < 0.01;
      part(g, oven ? m.black : m[base], step - 0.006, 0.76, d - 0.02, x, 0.1, -0.01, 0.004);
      part(g, oven ? m.metal : m[pull], step - 0.12, 0.012, 0.02, x, oven ? 0.72 : 0.79, d / 2);
    }
    part(g, m.stone, w + 0.02, 0.04, d + 0.02, 0, 0.86, 0, 0.006);
    part(g, m.black, 0.56, 0.008, d * 0.8, hob, 0.9, 0);
    part(g, m.metal, 0.5, 0.01, d * 0.64, sink, 0.9, 0.01);
    part(g, m.black, 0.44, 0.012, d * 0.54, sink, 0.9, 0.01);
    round(g, m.metal, 0.016, 0.016, 0.3, sink, 0.9, -d * 0.38);
    part(g, m.metal, 0.024, 0.024, 0.19, sink, 1.18, -d * 0.3);
    round(g, m.metal, 0.09, 0.09, 0.13, hob + 0.12, 0.91, -d * 0.16);
    part(g, m.oak, 0.34, 0.025, 0.24, 0, 0.9, 0);
    for (const k of [0, 1, 2]) round(g, k === 1 ? m.terracotta : m.ceramic, 0.045, 0.05, 0.16 + k * 0.04, hand * (w * 0.46 - k * 0.12), 0.9, -d * 0.28);
    if (!walk) return;
    part(g, m.stone, w, 0.55, 0.014, 0, 0.9, Math.max(-d / 2, wall ?? -d / 2) + 0.008);
    part(g, m.lamp, w - 0.1, 0.012, 0.02, 0, 1.445, -d / 2 + 0.3);
    part(g, m.black, w - 0.02, 0.8, 0.31, 0, 1.47, -d / 2 + 0.165);
    for (let i = 0; i < units; i++) {
      const x = -w / 2 + step * (i + 0.5);
      part(g, m[upper], step - 0.006, 0.82, 0.35, x, 1.46, -d / 2 + 0.175, 0.004);
    }
    model(kit, g, 'potted_plant_04', { x: hand * -w * 0.45, y: 0.9, scale: 0.9 });
  },
  // Built in at the end of the kitchen units, as high as they are.
  fridge({ g, m, w, d, walk, hand, set }) {
    const { tall, pull } = FINISH[set];
    const h = walk ? 2.28 : 1.3, joint = h * 0.36;
    part(g, m.black, w, 0.1, d - 0.07, 0, 0, -0.035);
    part(g, m[tall], w, h - 0.1, d - 0.02, 0, 0.1, -0.01);
    for (const [low, high] of [[0.1, joint], [joint, h]]) part(g, m[tall], w - 0.012, high - low - 0.008, 0.016, 0, low + 0.004, d / 2 - 0.004);
    for (const [y, long] of [[joint - 0.34, 0.28], [joint + 0.06, 0.4]]) part(g, m[pull], 0.012, long * (h / 2.28), 0.02, hand * (w / 2 - 0.05), y, d / 2 + 0.012);
  },
  wardrobe({ g, m, w, d, walk, set }) {
    const h = walk ? 2.55 : 1.3, { wood, door, pull } = FINISH[set];
    part(g, m[wood], w, h, d, 0, 0, 0);
    const doors = Math.max(1, Math.round(w / 0.55)), step = w / doors;
    for (let i = 0; i < doors; i++) {
      const x = -w / 2 + step * (i + 0.5);
      part(g, m[door], step - 0.012, h - 0.06, 0.016, x, 0.03, d / 2 + 0.004);
      part(g, m[pull], 0.012, 0.42, 0.02, x + (i % 2 ? -1 : 1) * (step / 2 - 0.05), h * 0.38, d / 2 + 0.02);
    }
  },
  cabinet({ g, m, w, d, kit, walk, wall, set, tone }) {
    part(g, m[FINISH[set].wood], w, 0.8, d, 0, 0.08, 0, 0.012);
    part(g, m.black, w - 0.08, 0.08, d - 0.06, 0, 0, 0);
    model(kit, g, 'ceramic_vase_01', { x: -w * 0.28, y: 0.885, scale: 0.9 });
    bouquet(g, kit, -w * 0.28, 1.24, 0);
    model(kit, g, 'potted_plant_04', { x: w * 0.28, y: 0.885 });
    if (!walk || wall === null || w < 0.7) return;
    if (set === 1) mirror(kit, g, 0, 1.6, wall, 1);
    else pictures(kit, g, set, w * 0.7, 0, 1.62, wall, tone + 2);
  },
  shelf({ g, m, w, d, kit, tone }) {
    for (let i = 0; i < 4; i++) part(g, m.oak, w, 0.03, d, 0, 0.3 + i * 0.42, 0);
    for (const side of [-1, 1]) part(g, m.oak, 0.03, 1.65, d, side * (w / 2 - 0.015), 0, 0);
    model(kit, g, 'ceramic_vase_01', { x: -w * 0.3, y: 1.17, scale: 0.7 });
    model(kit, g, 'potted_plant_04', { x: w * 0.32, y: 0.75 });
    for (const [i, x, wide] of [[0, -0.1, 0.62], [1, -0.2, 0.44], [2, 0.16, 0.5], [3, -0.12, 0.6]]) books(g, kit, w * wide, x * w, 0.33 + i * 0.42, 0, tone + i);
  },
  toilet({ g, m, w, d }) {
    part(g, m.ceramic, Math.min(w, 0.42), 0.4, 0.18, 0, 0.36, -d / 2 + 0.1, 0.05);
    part(g, m.ceramic, 0.24, 0.38, 0.24, 0, 0, -d / 2 + 0.14, 0.03);
    const base = round(g, m.ceramic, 0.19, 0.13, 0.4, 0, 0, d * 0.08);
    base.scale.z = Math.min(1.35, (d - 0.15) / 0.38);
    const seat = round(g, m.ceramic, 0.2, 0.2, 0.035, 0, 0.4, d * 0.08);
    seat.scale.z = base.scale.z;
  },
  sink({ g, m, w, d, walk, wall, set }) {
    part(g, m[FINISH[set].wood], w, 0.4, d, 0, 0.4, 0, 0.012);
    part(g, m.stone, w + 0.01, 0.04, d + 0.01, 0, 0.8, 0, 0.006);
    const basin = round(g, m.ceramic, 0.19, 0.14, 0.12, 0, 0.84, 0.02);
    basin.scale.set(Math.min(1.2, (w * 0.7) / 0.38), 1, Math.min(1, (d * 0.8) / 0.38));
    round(g, m.brass, 0.014, 0.014, 0.24, 0, 0.84, -d / 2 + 0.07);
    round(g, m.ceramic, 0.028, 0.032, 0.14, w * 0.36, 0.84, 0);
    if (!walk) return;
    const back = wall ?? -d / 2;
    part(g, m.lamp, w * 0.9, 0.9, 0.012, 0, 1.13, back + 0.007);
    part(g, m.mirror, w * 0.9 - 0.04, 0.86, 0.016, 0, 1.15, back + 0.018);
  },
  shower({ g, m, w, d, walk, wall, walls, hand }) {
    const h = walk ? 2.05 : 1.2, back = -d / 2, front = d / 2 - 0.01;
    part(g, m.stone, w, 0.04, d, 0, 0, 0);
    round(g, m.metal, 0.05, 0.05, 0.004, 0, 0.04, 0);
    if (walk) part(g, m.stone, w, h + 0.1, 0.012, 0, 0.04, (wall ?? back) + 0.007);
    // Glass only where there is no wall. A wide shower is open at one end, a small one has a door.
    const pane = w > 1.2 ? 0.62 : 1, wide = w * pane, middle = hand * (w - wide) / 2;
    part(g, m.glass, wide, h, 0.01, middle, 0.04, front);
    part(g, m.brass, wide, 0.018, 0.018, middle, h + 0.04, front);
    for (const x of pane < 1 ? [-1, 1] : [-1, -0.1, 1]) part(g, m.brass, 0.016, h, 0.016, middle + x * (wide / 2 - 0.008), 0.04, front);
    for (const [side, x] of [['left', -1], ['right', 1]]) {
      const at = x * (w / 2 - 0.008);
      // Tiles go on the walls, however exactly the shower meets them.
      if (walls[side] === null) {
        part(g, m.glass, 0.01, h, d, at, 0.04, 0);
        part(g, m.brass, 0.018, 0.018, d, at, h + 0.04, 0);
        part(g, m.brass, 0.016, h, 0.016, at, 0.04, back + 0.008);
      } else if (walk) part(g, m.stone, 0.012, h + 0.1, d, x * (walls[side] - 0.007), 0.04, 0);
    }
    const head = hand * (w - Math.min(w, 0.9)) / 2;
    round(g, m.brass, 0.01, 0.01, h - 0.95, head, 0.95, back + 0.05);
    part(g, m.brass, 0.018, 0.018, 0.3, head, h - 0.02, back + 0.18);
    round(g, m.brass, 0.11, 0.11, 0.015, head, h - 0.05, back + 0.32);
    part(g, m.brass, 0.2, 0.035, 0.04, head, 1, back + 0.04);
    part(g, m.brass, 0.34, 0.014, 0.014, middle, 1.16, front + 0.045);
    part(g, m.towel, 0.3, 0.5, 0.024, middle, 0.68, front + 0.045, 0.01);
  },
};

const TURN = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };

// `walls` tells how far from the middle of the piece the faces of the walls at its back and to its left and right stand;
// null where there is no wall; `reach` is how far the one at the back goes on to both sides. `height` is that of the ceiling, `set` the collection (collections.js).
export function furnish(item, kit, { walk, walls, height, mirrored, set, office }) {
  const g = new THREE.Group();
  const face = item.face ?? 's';
  const sideways = face === 'e' || face === 'w';
  const w = sideways ? item.y1 - item.y0 : item.x1 - item.x0;
  const d = sideways ? item.x1 - item.x0 : item.y1 - item.y0;
  const tone = Math.abs(Math.round(item.x0 * 7 + item.y0 * 3));
  const wall = walls.back === null ? null : -walls.back;
  BUILDERS[item.kind]({ g, m: kit.materials, w, d, walk, wall, walls, height, hand: mirrored ? -1 : 1, kit, tone, set, office });
  if (item.kind !== 'rug') grounding(g, kit, w, d);
  g.position.set((item.x0 + item.x1) / 2, 0, (item.y0 + item.y1) / 2);
  g.rotation.y = TURN[face];
  return g;
}

export function greenery(kit, group, x, z, seed) {
  const rnd = random(seed);
  const name = seed % 3 === 0 ? 'potted_plant_02' : 'potted_plant_01';
  model(kit, group, name, { x, z, turn: rnd() * 6, height: name === 'potted_plant_01' ? 1.15 + rnd() * 0.25 : 0.65 });
  const spot = new THREE.Group();
  spot.position.set(x, 0, z);
  grounding(spot, kit, 0.3, 0.3);
  group.add(spot);
}
