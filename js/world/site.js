// The complex, laid out from the master plan (PDF page 15): the houses and what surrounds the plot. The yard is in
// yard.js, the plaza in plaza.js; the surroundings come from the map (district.js).
import * as THREE from 'three';
import { BUILDINGS } from '../data/project.js?v=419f967728';
import { pointInPolygon } from '../model/layout.js?v=419f967728';
import { fleet } from './cars.js?v=419f967728';
import { createDistrict } from './district.js?v=419f967728';
import { createGrass } from './grass.js?v=419f967728';
import { createEveningLights } from './evening.js?v=419f967728';
import { LITE, surface } from './assets.js?v=419f967728';
import { facadeMaterials, lamplight, mirrored } from './facade.js?v=419f967728';
import { outdoorLook } from './grade.js?v=419f967728';
import { showRange } from './mountains.js?v=419f967728';
import { createOuting } from './outing.js?v=419f967728';
import { bystanders, createPeople } from './people.js?v=419f967728';
import { createPlaza } from './plaza.js?v=419f967728';
import { blockOf, ground, pairs, ribbon, slab, toWorld } from './shapes.js?v=419f967728';
import { melting, varied } from './land.js?v=419f967728';
import { createSkylight, skylit } from './skylight.js?v=419f967728';
import { finish, spread } from './steps.js?v=419f967728';
import { lawn, pavers, random, slabs } from './textures.js?v=419f967728';
import { createSelection } from './selection.js?v=419f967728';
import { createVegetation } from './vegetation.js?v=419f967728';
import { createShops, createTower } from './tower.js?v=419f967728';
import { loadShowcase } from './showcase.js?v=419f967728';
import { BOUNDARY, createYard } from './yard.js?v=419f967728';

// The hours for which the soft light is worked out.
const STOPS = [6, 8, 10, 12, 14, 16, 18, 20, 21.5, 23];

// How far the map reaches from the middle and where the ground ends, in metres.
const MAP = 950, LAND = 7000;
// Trees within this many metres of the plot can be looked at from near by.
const EDGE = 25;

// Polygons are in master plan pixels.
// Straight, like the real avenue, and long enough to run on beyond the map until it is lost in the haze.
const AVENUE = [747.5, -14811, 925.5, -14811, -138.5, 16511, -316.5, 16511];
const AVENUE_LINE = [[836.5, -14811], [-227.5, 16511]];
// Paved from the avenue to the lawns, so that no strip of bare land is left between them.
const SIDEWALK = [415, 150, 433, 150, 389, 1450, 371, 1450];
// The two-storey galleries; under the houses they stand against, their outline runs through the house.
const PODIUMS = [
  [908, 529, 954, 533, 951, 600, 902, 597],
  [902, 600, 951, 602, 940, 700, 926, 934, 917, 934, 912, 967, 950, 975, 1060, 1010, 1070, 1047, 1115, 1058, 1100, 1117, 886, 1061, 872, 1040, 880, 960],
  [1210, 1082, 1262, 1094, 1390, 1098, 1409, 1100, 1535, 1133, 1513, 1222, 1194, 1140],
];
// The same as boxes for the soft light: the gallery between houses 3 and 4 turns a corner.
const LOW = [PODIUMS[0], [902, 600, 947, 602, 920, 1050, 872, 1040], [886, 1025, 1115, 1058, 1100, 1117, 886, 1061], PODIUMS[2]];
const GATE = [1113, 1080, 1210, 1106, 1202, 1128, 1105, 1102];
const PIERS = [[1113, 1080, 1121, 1082, 1113, 1104, 1105, 1102], [1202, 1104, 1210, 1106, 1202, 1128, 1194, 1126]];
// From windows higher than this, in metres, no blade of grass can be told from another.
const BLADES_SEEN = 12;

function laneCars() {
  const rnd = random(61);
  const spots = [];
  const lanes = [[-34, 1], [-16, 1], [16, -1], [34, -1]];
  for (const [offset, way] of lanes) {
    for (let v = -900; v < 2600; v += 70 + rnd() * 170) {
      const t = (v + 1400) / 2850;
      const u = 381 - 99 * t + offset;
      spots.push([u, v, Math.atan2(-99, 2850) + (way > 0 ? 0 : Math.PI)]);
    }
  }
  return spots;
}

// Tall lamps for the evening along both sides of the avenue, as [u, v].
function lampPosts() {
  const [[u0, v0], [u1, v1]] = AVENUE_LINE;
  const posts = [];
  for (let v = -900; v < 2600; v += 130) {
    const u = u0 + ((u1 - u0) * (v - v0)) / (v1 - v0);
    posts.push([u - 94, v], [u + 94, v + 65]);
  }
  return posts;
}

export function createSite(assets) {
  showRange(assets.mountains);
  const group = new THREE.Group();
  const grass = varied(new THREE.MeshStandardMaterial({ map: lawn(88, 32, 35, 9), roughness: 1 }), { strength: 0.6 });
  const meadow = melting(varied(new THREE.MeshStandardMaterial({ map: lawn(72, 26, 34, 44), roughness: 1 }), { city: MAP }), LAND);
  const asphalt = surface(assets, 'asphalt_02', 8, { color: 0xa2a9b0 });
  const paving = new THREE.MeshStandardMaterial({ map: pavers(), roughness: 0.92 });
  const yardStone = new THREE.MeshStandardMaterial({ map: slabs(), roughness: 0.9 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xfaf0dc, roughness: 0.75 });
  const green = new THREE.MeshStandardMaterial({ map: lawn(86, 28, 35, 7), roughness: 1 });
  const paintWhite = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.7 });

  const base = new THREE.CircleGeometry(LAND, 96);
  const uv = base.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * 2 * LAND, (uv.getY(i) - 0.5) * 2 * LAND);
  const plain = new THREE.Mesh(base, meadow);
  plain.rotation.x = -Math.PI / 2;
  plain.receiveShadow = true;
  // Drawn after all that stands on it, which then costs nothing twice, and before the map's ground cover, which is
  // painted over it (district.js).
  meadow.depthWrite = false;
  plain.renderOrder = 100;
  group.add(plain);

  group.add(ground(AVENUE, asphalt, 0.08));
  group.add(ground(SIDEWALK, paving, 0.1));
  group.add(ground(BOUNDARY, yardStone, 0.21));
  for (const offset of [-45, -25, 0, 25, 45]) {
    const line = AVENUE_LINE.map(([u, v]) => toWorld(u + offset, v));
    group.add(ribbon(line, offset ? 0.16 : 0.5, paintWhite, 0.19));
  }
  for (let v = 712; v < 800; v += 12) group.add(ribbon([toWorld(300, v), toWorld(436, v + 9)], 1.1, paintWhite, 0.22));

  const materials = facadeMaterials();
  const core = new THREE.MeshStandardMaterial({ color: 0x3a332d, roughness: 0.9 });
  for (const poly of PODIUMS) group.add(slab(poly, 9.1, core, green), createShops(pairs(poly), [5.2, 3.9], materials));
  // The gate is a portal: a beam on two piers, with the yard seen through it.
  const bronze = new THREE.MeshStandardMaterial({ color: 0xc9a875, roughness: 0.5, metalness: 0.3 });
  const beam = slab(GATE, 1.1, bronze, stone);
  beam.position.y = 5.5;
  group.add(beam, ...PIERS.map((pier) => slab(pier, 5.5, bronze, stone)));

  const buildings = new Map();
  for (const b of BUILDINGS) {
    const frame = new THREE.Group();
    const [x, z] = toWorld(...b.at);
    frame.position.set(x, 0, z);
    frame.rotation.y = THREE.MathUtils.degToRad(-b.angle);
    const tower = createTower(b, materials);
    tower.group.traverse((o) => { o.userData.building = b.id; });
    frame.add(tower.group);
    frame.updateMatrixWorld(true);
    buildings.set(b.id, { frame, tower });
    group.add(frame);
    mirrored.towerAt.value.push(new THREE.Vector4(x, z, Math.cos(frame.rotation.y), Math.sin(frame.rotation.y)));
    mirrored.towerSize.value.push(new THREE.Vector3(b.size[1] / 2, b.height, b.size[0] / 2));
  }

  const plaza = createPlaza({ toWorld, ground, ribbon, grass, stone, asphalt, paintWhite, fleet });
  const yard = createYard({ assets, grass, stone });
  group.add(plaza.group, yard.group);

  const district = createDistrict(assets, [{ p: AVENUE_LINE.flatMap(([u, v]) => toWorld(u, v)), w: 46 }]);
  const selection = createSelection();
  const vegetation = createVegetation(selection);
  const placed = (list) => list.map(([u, v, ...rest]) => [...toWorld(u, v), ...rest]);
  const decoration = new THREE.Group();
  const traffic = laneCars();
  const bulbs = [...plaza.bulbs, ...yard.bulbs];
  // A phone skips the shadows of the thousands of distant trees; they are also left out of the shade in corners
  // (occlusion.js), which cannot be seen that far away.
  // Two metres off the houses, or crowns would stick out of their walls and roofs.
  const roofs = [
    ...PODIUMS.map((poly) => pairs(poly).flat()),
    ...BUILDINGS.map(({ id, size: [d, w] }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j]) => {
      const corner = buildings.get(id).frame.localToWorld(new THREE.Vector3((i * w) / 2, 0, (j * d) / 2));
      return [corner.x, corner.z];
    })),
  ];
  const clear = ([x, z]) => [-2, 0, 2].every((dx) => [-2, 0, 2].every((dz) => !roofs.some((flat) => pointInPolygon(x + dx, z + dz, flat))));
  // What the map plants on the plot itself is left out: there the master plan says where trees stand.
  const wild = district.trees.filter(([x, z]) => !pointInPolygon(x, z, yard.plot));
  const [x0, x1, z0, z1] = [0, 1].flatMap((axis) => { const list = yard.plot.filter((_, i) => i % 2 === axis); return [Math.min(...list), Math.max(...list)]; });
  const close = ([x, z]) => x > x0 - EDGE && x < x1 + EDGE && z > z0 - EDGE && z < z1 + EDGE;
  const growing = { shadows: !LITE, poplars: 0.16 };
  decoration.add(
    vegetation.trees(placed(yard.trees).filter(clear), { seed: 5 }),
    vegetation.trees(placed(yard.bright).filter(clear), { blossom: 1, seed: 15 }),
    vegetation.trees(placed(yard.row).filter(([x, z]) => !district.occupied(x, z)), { seed: 9 }),
    vegetation.trees(wild.filter(close), { ...growing, seed: 13 }),
    vegetation.wood(wild.filter((spot) => !close(spot)), district.beyond.groves, { ...growing, seed: 14 }),
    vegetation.bushes(placed([...yard.shrubs, ...plaza.shrubs]), !LITE),
    vegetation.flowers(placed([...yard.flowers, ...plaza.flowers])),
    vegetation.trees(placed(plaza.trees), { blossom: 0.3, seed: 21 }),
    fleet(traffic), plaza.cars, yard.fixtures,
  );
  const outing = createOuting({
    walls: [...roofs, ...PIERS.map((pier) => pairs(pier).flat())], obstacles: yard.obstacles,
    posts: placed([...yard.trees, ...yard.bright, ...plaza.trees]).filter(clear)
      .map(([x, z, size]) => [x, z, 0.2 * size]).concat(bystanders),
  });
  const blades = createGrass(outing.turf);
  decoration.add(blades);
  const surroundings = district.group;
  const posts = lampPosts().map(([u, v]) => toWorld(u, v));
  const lights = createEveningLights({
    bulbs,
    posts,
    city: district.beyond,
    cars: traffic.map(([u, v, heading]) => [...toWorld(u, v), heading]),
  });
  decoration.add(lights.poles);
  group.add(decoration, surroundings, lights.group);

  const skylight = createSkylight([
    ...BUILDINGS.map((b) => {
      const { position, rotation } = buildings.get(b.id).frame;
      return { x: position.x, z: position.z, turn: rotation.y, w: b.size[1], d: b.size[0], h: b.height };
    }),
    ...LOW.map((poly) => blockOf(pairs(poly), 9.1)),
  ]);
  // What lights the ground after sunset, as [x, y, z, strength]: the lamps and the windows of the shops.
  const lamps = [...bulbs.map((at) => [...at, 24]), ...posts.map(([x, z]) => [x, 8, z, 45])];
  for (const poly of PODIUMS) {
    const points = pairs([...poly, poly[0], poly[1]]);
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]], count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8);
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        lamps.push([a[0] + (b[0] - a[0]) * t, 4, a[1] + (b[1] - a[1]) * t, 9]);
      }
    }
  }
  // The soft light between the towers is worked out for the hour that is shown first and, when there is time, for the
  // hours in `STOPS`; between those it is mixed.
  let soft = null;
  function* softLightAt(hours) {
    const baked = yield* skylight.bake(hours.map((at) => outdoorLook(at).sunFrom.toArray()), lamps);
    soft = { ...baked, hours };
  }
  const LAMP = new THREE.Color(0xffa658);
  function softLight(look) {
    if (!soft) finish(softLightAt([look.heaven.hour]));
    const { hours, lights: baked } = soft, next = Math.max(hours.findIndex((at) => at >= look.heaven.hour), Math.min(1, hours.length - 1));
    const last = Math.max(next - 1, 0);
    const colour = (color, strength) => color.clone().multiplyScalar(strength).toArray();
    skylight.use(soft, baked[last], baked[next], next === last ? 0 : (look.heaven.hour - hours[last]) / (hours[next] - hours[last]), {
      sun: colour(look.sun, look.intensity), sky: colour(look.sky, look.fill + look.ambient), 
      // Among the shops and lamps their light is all one sees by.
      lamp: LAMP.clone().multiplyScalar(near ? 1.2 * look.lamps ** 0.4 : look.lamps),
   
    });
  }
  const outdoor = new Set();
  group.traverse((o) => { for (const m of [o.material ?? []].flat()) if (m.isMeshStandardMaterial || m.isMeshLambertMaterial) outdoor.add(m); });
  outdoor.forEach(skylit);

  // Shadows of the small things matter only when the whole district is on screen; without
  // them the shadow map is cheap enough to redraw on every frame of an animation.
  const casters = [];
  for (const root of [decoration, surroundings]) root.traverse((o) => o.castShadow && casters.push(o));
  const setDetailShadows = (on) => casters.forEach((o) => { o.castShadow = on; });

  // Bright thin bands and fins against dark glass flicker as the view moves, so they are toned down in the evening.
  // By day the land around is darker than the project, which then stands out as it does in the developer's renders. The
  // mountains keep their own colours, so they are darkened by hand.
  const changing = [
    [materials.band.color, 0xedebe5, 0x98a6b2], [materials.stone.color, 0xedebe5, 0x98a6b2],
    [materials.wall.color, 0xe6e8ea, 0x82929f], [materials.silver.color, 0xc6ccd1, 0x82929f],
    [materials.gold.emissive, 0x201000, 0x6e3d0c], 
  ].map(([color, day, evening]) => [color, new THREE.Color(day), new THREE.Color(evening)]);

  // Shows the hour set in grade.js.
  let shown = null;
  function setTime() {
    const look = outdoorLook(), evening = look.lamps;
    if (shown === look.heaven.hour) return;
    shown = look.heaven.hour;
    lamplight.value = evening;
    // The glass is darker and mirrors less after sunset, or a facade facing the glow would drown the lit rooms.
    mirrored.gloss.value = THREE.MathUtils.lerp(1.1, 0.5, evening);
    mirrored.sunWay.value.copy(look.sunFrom);
    mirrored.land.value.copy(look.sun).multiplyScalar(look.intensity * look.sunFrom.y).lerp(look.sky, 0.3).multiplyScalar(1 - 0.7 * evening);
    for (const [color, day, night] of changing) color.lerpColors(day, night, evening);
    materials.sign.emissiveIntensity = 1.3 * evening;
    for (const lamp of [yard.glow, plaza.glow]) lamp.emissiveIntensity = THREE.MathUtils.lerp(0.12, 1.3, evening);
    lights.set(evening);
    district.setEvening(evening);
    vegetation.setEvening(evening);
    softLight(look);
    // Until a new picture is taken the water shows the old one, as bright as the hour asks for.
    for (const water of yard.water) if (water.envMap) water.envMapIntensity = brightness(look) / caught;
  }

  // The water shows the buildings round it, not only the sky, once a picture of them has been taken.
  const cube = () => new THREE.WebGLCubeRenderTarget(LITE ? 256 : 512, { type: THREE.HalfFloatType });
  const brightness = (look) => THREE.MathUtils.lerp(1, 0.2, look.dusk) * (1 - 0.5 * look.dark);
  let dressed = null, people = null, near = false;
  let reflected = null, caught = 1, caughtAt = null;
  // On foot only what is in view is drawn, and from a window only what is near, see selection.js.
  let choice = null;
  function see(camera) {
    choice = () => see(camera);
    vegetation.setClose(true, selection.see(camera));
  }
  function lookOut(window) {
    choice = () => lookOut(window);
    selection.around(window);
    vegetation.setClose(true, window, window.y);
  }
  // Returns what brings the last choice back.
  function everything() {
    const last = choice;
    choice = null;
    vegetation.setClose(near);
    selection.all();
    return last;
  }
  function captureReflections(renderer, scene) {
    reflected ??= cube();
    // A picture cannot be drawn while it is itself in it.
    for (const water of yard.water) water.visible = false;
    const probe = new THREE.CubeCamera(1, 6000, reflected);
    // Over the open yard and below the roofs, so that the towers themselves show in each other's glass.
    probe.position.set(-12, 48, -14);
    renderer.shadowMap.needsUpdate = true;
    const again = everything();
    probe.update(renderer, scene);
    again?.();
    caught = brightness(outdoorLook());
    caughtAt = shown;
    for (const water of yard.water) {
      water.visible = true;
      water.envMapIntensity = 1;
      if (water.envMap) continue;
      water.envMap = reflected.texture;
      water.needsUpdate = true;
    }
  }

  return {
    group, buildings, neighbours: district.towers, outing, captureReflections, cube, setDetailShadows, setTime, photograph: vegetation.photograph,
    // With `window` the visitor stays at that place and looks out.
    setClose(on, window = null) {
      if (on !== near) shown = null;
      near = on;
      blades.visible = on && !(window?.y > BLADES_SEEN);
      if (people) people.visible = on;
      everything();
      if (on && window) lookOut(window);
    },
    see,
    // Makes ready what only a visitor on foot sees.
    dressUp: (stage) => (dressed ??= (async () => {
      stage.renderer.initTexture(await loadShowcase());
      people = await spread(createPeople());
      skylit(people.children[0].material);
      people.visible = near;
      await stage.compile({ what: people, between: () => {} });
      decoration.add(people);
      for (const mesh of people.children) {
        if (mesh.castShadow) casters.push(mesh);
        selection.add(mesh, { size: 1.9, ...mesh.userData.seen });
      }
      everything()?.();
    })()),
    hasReflections: () => caughtAt === shown,
    // The lights that have not come on yet, to be made ready before they do.
    unlit: () => [lights.group, district.night].filter((group) => !group.visible),
    async prepareLight(between) {
      if (soft.hours !== STOPS) await spread(softLightAt(STOPS), between);
    },
  };
}
