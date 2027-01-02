// Moves the one 3D world between its views: district, building, storey, flat and walk.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BUILDINGS, floorElevation, unitFloors, unitsPerFloor } from '../data/project.js?v=419f967728';
import { pointInPolygon } from '../model/layout.js?v=419f967728';
import { currentStyle, saveStyle, styleById } from '../data/styles.js?v=419f967728';
import { createKit } from './furniture.js?v=419f967728';
import { createFloor, planFrame } from './floor.js?v=419f967728';
import { createCeiling, createInterior } from './interior.js?v=419f967728';
import { LITE, loadRooms } from './assets.js?v=419f967728';
import { createBaked, lightName, loadLight } from './baked.js?v=419f967728';
import { adapted, hourNow, insideLook, onFoot, outdoorLook, pastWindows, roomsAbove, saveHour, setHour, throughWindows } from './grade.js?v=419f967728';
import { lamplit, warmRooms } from './lamps.js?v=419f967728';
import { blockOf, chunk } from './shapes.js?v=419f967728';
import { createSite } from './site.js?v=419f967728';
import { REAL } from './vegetation.js?v=419f967728';
import { finish, spread } from './steps.js?v=419f967728';
import { createRing, createWalk, flatGround } from './walk.js?v=419f967728';

const UP = new THREE.Vector3(0, 1, 0);
// Each takes up to a hundred megabytes of the graphics card.
const WALK_CACHE = 3;
// How fast the light follows the time slider: the share of the way left after a second is e to the minus this.
const PURSUIT = 7;

function release(object) {
  object.removeFromParent();
  object.traverse((o) => {
    if (o.geometry && !o.userData.shared) o.geometry.dispose();
  });
}

export function createDirector(stage, assets, marker) {
  // The studio light that fills every room.
  let roomLight = null;
  async function makeRoomLight() {
    const pmrem = new THREE.PMREMGenerator(stage.renderer), target = site.cube(), studio = new RoomEnvironment();
    await stage.compile({ what: studio, target });
    roomLight = pmrem.fromScene(studio, 0.04).texture;
    target.dispose();
    pmrem.dispose();
  }
  const kits = new Map();
  let style = currentStyle();
  const kitFor = (chosen) => {
    if (!kits.has(chosen.id)) {
      const made = createKit(assets, roomLight, chosen);
      // Alike in every finish, so that a new one needs no shaders of its own.
      lamplit(samples(made));
      kits.set(chosen.id, made);
    }
    return kits.get(chosen.id);
  };
  // There is none until the furniture has been fetched.
  let kit = null;
  const firstSky = stage.prepareSky();
  const site = createSite(assets);
  stage.scene.add(site.group);

  const storeys = new Map(), walks = new Map(), cuts = new Map();
  let view = { name: 'none' };

  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xe2a93b, transparent: true, opacity: 0.62, toneMapped: false, depthWrite: false }),
  );
  edge.visible = false;
  stage.scene.add(edge);

  const frameOf = (b) => site.buildings.get(b.id).frame;

  // Volumes of the towers in their own coordinates, for finding unobstructed camera positions.
  const neighbours = site.neighbours.map(({ p, h }) => blockOf(chunk(p), h));
  const volumes = neighbours.map(({ x, z, turn, w, d, h }) => ({
    inverse: new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z).invert(),
    box: new THREE.Box3(new THREE.Vector3(-w / 2 - 1, 0, -d / 2 - 1), new THREE.Vector3(w / 2 + 1, h + 4.5, d / 2 + 1)),
  }));
  volumes.push(...BUILDINGS.map((b) => {
    const [d, w] = b.size;
    const frame = frameOf(b);
    frame.updateMatrixWorld(true);
    return {
      id: b.id,
      inverse: frame.matrixWorld.clone().invert(),
      box: new THREE.Box3(new THREE.Vector3(-w / 2 - 1, 0, -d / 2 - 1), new THREE.Vector3(w / 2 + 1, site.buildings.get(b.id).tower.peak + 0.7, d / 2 + 1)),
    };
  }));
  const ray = new THREE.Ray();
  const from = new THREE.Vector3(), to = new THREE.Vector3(), hit = new THREE.Vector3();
  // How many of the points cannot be seen from the position because another tower stands in the way.
  function blocked(position, points, own) {
    return points.filter((point) => volumes.some((v) => {
      if (v.id === own) return false;
      from.copy(position).applyMatrix4(v.inverse);
      to.copy(point).applyMatrix4(v.inverse);
      if (v.box.containsPoint(from)) return true;
      ray.set(from, to.clone().sub(from).normalize());
      return ray.intersectBox(v.box, hit) !== null && hit.distanceTo(from) < to.distanceTo(from) - 0.5;
    })).length;
  }

  // How high the camera has to be over a place so as to pass above the towers there and not through them.
  const heightOver = (own) => (x, z) => volumes.reduce((height, { id, inverse, box }) => {
    if (id !== undefined && id === own) return height;
    const apart = box.distanceToPoint(from.set(x, 0, z).applyMatrix4(inverse));
    return Math.max(height, (box.max.y + 6) * (1 - THREE.MathUtils.smoothstep(apart, 10, 120)));
  }, 0);

  // A number seen through another tower, or over its roof while that of its own house is hidden, would be taken for the
  // number of the other one.
  const behind = (b, at, roof = [at]) => () => blocked(stage.camera.position, [at], b.id) > 0
    || blocked(stage.camera.position, roof, b.id) === roof.length;
  const ACROSS = [-0.5, -0.25, 0, 0.25, 0.5];
  const roofOf = (b) => ACROSS.flatMap((i) => ACROSS.map((k) => offset(b, i * b.size[1], b.height, k * b.size[0]).add(frameOf(b).position)));

  function setCut(b, floor) {
    cuts.set(b.id, floor);
    site.buildings.get(b.id).tower.cut(floor);
  }

  function keepStorey(b, data) {
    data.group.visible = false;
    frameOf(b).add(data.group);
    storeys.set(b.id, data);
  }

  function storey(b) {
    if (!storeys.has(b.id)) keepStorey(b, finish(createFloor(b, kit)));
    return storeys.get(b.id);
  }

  // The worked-out light by flat and finish. Without it, because it could not be fetched, a flat is lit as the storeys are.
  const lights = new Map();
  const lightKey = (b, apartment) => `${lightName(b, apartment)}/${style.id}`;
  function fetchLight(b, apartment) {
    const key = lightKey(b, apartment);
    if (!lights.has(key)) {
      const entry = { light: null };
      entry.done = loadLight(lightName(b, apartment), style.id).then((light) => { entry.light = light; }, (error) => console.error(error)).then(() => { entry.over = true; });
      lights.set(key, entry);
    }
    return lights.get(key);
  }

  function interiorFor(b, apartment) {
    const light = lights.get(lightKey(b, apartment))?.light;
    const key = `${b.id}/${apartment.id}/${apartment.mirrored}/${Boolean(light)}`;
    let entry = walks.get(key);
    if (!entry) {
      const height = b.typical - 0.25;
      const group = planFrame(b, 0), holder = new THREE.Group();
      const interior = createInterior(apartment, kit, { walk: true, height, baked: Boolean(light) });
      const ceiling = createCeiling(interior.layout, kit, height, Boolean(light));
      holder.add(interior.group, ceiling.group);
      const baked = light ? createBaked({ renderer: stage.renderer, holder, layout: interior.layout, height, light }) : null;
      group.add(baked?.group ?? holder);
      group.visible = false;
      if (!baked) lamplit(group);
      frameOf(b).add(group);
      entry = { group, interior, lamps: ceiling.lamps, baked };
      walks.set(key, entry);
      if (walks.size > WALK_CACHE) {
        const [oldest, old] = walks.entries().next().value;
        dropWalk(old);
        walks.delete(oldest);
      }
    }
    return entry;
  }

  function dropWalk({ group, baked }) {
    release(group);
    baked?.dispose();
  }

  // The last flat in the finish before. Shaders go with the last thing that wears them, and to make them anew holds the
  // picture up for seconds, so it stays, unseen, until the next flat has been drawn.
  let former = null;
  function dropFormer() {
    if (former) dropWalk(former);
    former = null;
  }

  // Every material and piece of furniture once, including those the first storey and flat lack.
  function samples(kit) {
    const group = new THREE.Group();
    const dot = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    for (const material of [...Object.values(kit.materials), ...kit.art, ...kit.films, ...kit.work, kit.board]) group.add(new THREE.Mesh(dot, material));
    for (const { scene } of Object.values(kit.models)) group.add(scene.clone());
    group.add(createRing());
    return group;
  }

  // The rooms are fetched and made ready in the background from the moment a house is chosen. `told` hears how far
  // that has come.
  let furniture = null, told = () => {};
  const opening = new Map(), opened = new Set();
  // Heavy steps wait for a moment when nothing moves, unless the visitor is already waiting for the rooms.
  let hurry, hurried;
  const calm = () => { hurried = new Promise((resolve) => { hurry = resolve; }); };
  calm();
  // A failed download may be tried again.
  const furnish = () => (furniture ??= loadRooms(assets, (share) => told(share * 0.6)).then(async () => {
    await Promise.race([stage.arrived(), hurried]);
    await makeRoomLight();
    kit = kitFor(style);
  }).catch((error) => { furniture = null; throw error; }));

  async function makeRooms(b) {
    await furnish();
    if (!storeys.has(b.id)) {
      const chosen = kit;
      const data = await spread(createFloor(b, chosen));
      // The finish may have been changed meanwhile.
      if (chosen === kit && !storeys.has(b.id)) keepStorey(b, data);
      else release(data.group);
    }
    told(0.7);
    const { apartment } = storey(b).units[0];
    await fetchLight(b, apartment).done;
    const { group, baked } = interiorFor(b, apartment);
    baked?.mix(throughWindows(insideLook(style.mood), style.mood.lamp));
    // What a room mirrors is drawn aside.
    const target = site.cube();
    await stage.compile({ target, between: () => {} });
    target.dispose();
    const extra = samples(kit);
    group.add(extra);
    for (const [i, rooms] of [storey(b).group, group].entries()) {
      await stage.compile({ what: rooms, between: () => {}, onProgress: (share) => told(0.7 + (i + share) * 0.08) });
    }
    await stage.upload(group);
    told(0.9);
    await Promise.race([stage.rested(), hurried]);
    await stage.warm({ hidden: [storey(b).group, group] });
    extra.removeFromParent();
    opened.add(b.id);
  }

  function open(b) {
    if (!opening.has(b.id)) opening.set(b.id, makeRooms(b).catch((error) => { opening.delete(b.id); throw error; }));
    return opening.get(b.id);
  }

  // Whether a view can be shown at once, and the wait until it can.
  const ready = (name, b, flat) => !['f', 'a', 'w'].includes(name)
    || (opened.has(b.id) && (name !== 'w' || Boolean(lights.get(lightKey(b, flat))?.over)));
  async function reach(b, onProgress, flat) {
    told = onProgress;
    hurry();
    try {
      await Promise.all([open(b), flat && fetchLight(b, flat).done]);
    } finally {
      calm();
    }
    onProgress(1);
  }

  // Clears the previous view. A building named in `keep` stays cut open so its change can be animated.
  function reset(keep) {
    stage.setWalker(null);
    stage.animate(0, null);
    stage.setLamps();
    site.setClose(false);
    edge.visible = false;
    for (const { group } of walks.values()) group.visible = false;
    for (const data of storeys.values()) data.group.visible = false;
    for (const b of BUILDINGS) {
      if (b !== keep) setCut(b, null);
    }
  }

  // Lifts the upper storeys off (or puts them back) from one level to another.
  function peel(b, start, end, data, done) {
    site.setDetailShadows(false);
    let steps = 0;
    const place = (k) => {
      const floor = Math.round(THREE.MathUtils.lerp(start, end, k));
      setCut(b, floor > b.floors ? null : floor);
      if (data) data.group.position.y = THREE.MathUtils.lerp(floorElevation(b, start), floorElevation(b, end), k);
      // Shadows follow on every second step; redrawing them each time halves the frame rate.
      if (k === 0 || k === 1 || ++steps % 2 === 0) stage.refreshShadows();
      else stage.invalidate();
    };
    place(0);
    stage.animate(Math.min(900, 250 + Math.abs(end - start) * 45), place, done);
  }

  // Offset from the target in the building's own axes, turned into world space.
  const offset = (b, x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, frameOf(b).rotation.y);

  // Distance at which a width x height rectangle fits the part of the screen left above the bar.
  function fit(width, height, fov) {
    const half = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const { clientWidth: w, clientHeight: h } = stage.renderer.domElement;
    const usable = Math.max(0.5, 1 - view.inset / h);
    return Math.max(width / (2 * half * (w / h)), height / (2 * half * usable));
  }

  const outdoors = (centre) => ({ centre, radius: 340, shadow: LITE ? 2048 : 4096, look: outdoorLook() });

  // Lights the present view, and again whenever the time slider moves.
  function illuminate(relight) {
    view.relight = () => {
      site.setTime();
      warmRooms(outdoorLook().lamps);
      relight();
    };
    view.relight();
  }

  function districtLight(centre) {
    site.setDetailShadows(true);
    illuminate(() => stage.light(outdoors(centre)));
  }

  function complex(options) {
    view = { name: 'complex', ...options };
    reset();
    const target = new THREE.Vector3(8, 62, 6);
    // From the corner where no house hides the number of another, and low down, so that the mountains stay in the picture.
    // An upright screen has sky to spare, and from higher up the numbers stand further apart on it.
    const direction = new THREE.Vector3(-0.477, stage.camera.aspect < 1 ? 0.194 : 0.14, 0.879).normalize();
    const position = target.clone().addScaledVector(direction, Math.max(440, 700 / stage.camera.aspect));
    districtLight(new THREE.Vector3(0, 20, 0));
    stage.fly(position, target, { over: heightOver(), limits: { minDistance: 160, maxDistance: 900, minPolarAngle: 0.2, maxPolarAngle: 1.47 } });
    stage.setMarkers(BUILDINGS.map((b) => {
      const position = frameOf(b).position.clone().setY(site.buildings.get(b.id).tower.peak + 3.7);
      return { position, single: true, behind: behind(b, position, roofOf(b)), element: marker.building(b, unitsPerFloor(b) * unitFloors(b)) };
    }));
    refine();
  }

  // The vertical edge of the tower nearest to the eye carries the floor markers. They stay at the `last` one until
  // another is clearly nearer, or they would jump to and fro between two edges equally far away.
  function nearestCorner(b, eye, last) {
    const [d, w] = b.size;
    let best = null, score = Infinity;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = offset(b, sx * (w / 2 + 0.6), 0, sz * (d / 2 + 0.6)).add(frameOf(b).position);
        const distance = Math.hypot(corner.x - eye.x, corner.z - eye.z) - (last?.equals(corner) ? 2 : 0);
        if (distance < score) { score = distance; best = corner; }
      }
    }
    return best;
  }

  function highlight(b, floor) {
    edge.visible = floor != null;
    if (floor == null) return;
    const [d, w] = b.size;
    const frame = frameOf(b);
    edge.scale.set(w + 1.9, b.typical * 0.8, d + 1.9);
    edge.position.set(frame.position.x, floorElevation(b, floor) + b.typical / 2, frame.position.z);
    edge.rotation.y = frame.rotation.y;
    stage.invalidate();
  }

  // How much the other towers squeeze up against the chosen one on screen. The neighbours' houses may stand behind it but
  // not in the foreground at all.
  function crowding(b, position, target) {
    const heading = (point) => Math.atan2(point.x - position.x, point.z - position.z);
    const range = (point) => Math.hypot(point.x - position.x, point.z - position.z);
    const aside = (centre) => Math.abs(Math.atan2(Math.sin(heading(centre) - heading(target)), Math.cos(heading(centre) - heading(target))));
    const foreground = neighbours.filter((centre) => range(centre) < range(target)).reduce((sum, centre) => sum
      + Math.max(0, 1 - aside(centre) / (0.6 + Math.atan(20 / range(centre)))) * 18, 0);
    return BUILDINGS.filter((other) => other !== b).reduce((sum, other) => {
      const centre = frameOf(other).position;
      const apart = aside(centre);
      const needed = Math.atan(26 / range(target)) + Math.atan(22 / range(centre)) + 0.1;
      const weight = range(centre) < range(target) ? 16 : 7;
      return sum + (Math.max(0, needed - apart) / needed) * weight;
    }, foreground);
  }

  // A three-quarter view of the tower from a side where no other tower is in the way.
  function towerPosition(b, target, distance) {
    const preferred = offset(b, 0.7, 0, 0.66);
    const start = Math.atan2(preferred.x, preferred.z);
    let best = null, score = Infinity;
    for (const elevation of [0.17, 0.38]) {
      for (let step = -12; step < 12; step++) {
        const around = start + (step * Math.PI) / 12;
        const direction = new THREE.Vector3(Math.sin(around) * Math.cos(elevation), Math.sin(elevation), Math.cos(around) * Math.cos(elevation));
        const position = target.clone().addScaledVector(direction, distance);
        const side = new THREE.Vector3(Math.cos(around), 0, -Math.sin(around));
        const points = [0.14, 0.42, 0.7, 0.96].flatMap((h) => [-18, 0, 18].map((s) => target.clone()
          .addScaledVector(side, s).addScaledVector(new THREE.Vector3(Math.sin(around), 0, Math.cos(around)), 17).setY(b.height * h)));
        const value = blocked(position, points, b.id) * 10 + crowding(b, position, target)
          + Math.abs(step) * 0.14 + (elevation > 0.3 ? 3 : 0);
        if (value < score) { score = value; best = position; }
      }
    }
    return best;
  }

  function tower(b, floor, options) {
    const previous = view;
    view = { name: 'building', b, ...options };
    const cutAt = previous.b === b ? cuts.get(b.id) : null;
    reset(cutAt ? b : null);
    const frame = frameOf(b);
    const target = new THREE.Vector3(frame.position.x, b.height * 0.5, frame.position.z);
    const distance = fit(90, b.height * 1.38, 32);
    districtLight(target);
    const position = towerPosition(b, target, distance);
    stage.fly(position, target, {
      over: heightOver(b.id),
      limits: { minDistance: distance * 0.55, maxDistance: distance * 1.8, minPolarAngle: 0.6, maxPolarAngle: 1.46 },
    });
    const markers = [];
    // On the way there the numbers already stand where they will be seen from the end of it.
    let corner = nearestCorner(b, position), arrived = false;
    stage.arrived().then(() => { arrived = true; });
    for (let f = b.first; f <= b.floors; f++) {
      const height = floorElevation(b, f) + b.typical / 2;
      const point = new THREE.Vector3();
      markers.push({
        stack: true,
        keep: f === floor,
        position: (camera) => {
          if (arrived) corner = nearestCorner(b, camera.position, corner);
          return point.copy(corner).setY(height);
        },
        behind: behind(b, point),
        element: marker.floor(b, f, f === floor),
      });
    }
    stage.setMarkers([]);
    const settle = () => {
      setCut(b, null);
      stage.setMarkers(markers);
      highlight(b, floor);
      stage.refreshShadows();
    };
    if (cutAt) peel(b, cutAt, b.floors + 1, null, settle);
    else settle();
    // Without a connection it is tried again when a floor is chosen.
    open(b).catch(() => {}).then(refine);
  }

  // Looking down on a storey, from whichever side and height nothing stands in the way.
  function above(b, centre, across, deep, tilts, fov, prefer) {
    const along = b.span[0] > b.span[1] ? offset(b, 1, 0, 0) : offset(b, 0, 0, 1);
    const sideways = b.span[0] > b.span[1] ? offset(b, 0, 0, 1) : offset(b, 1, 0, 0);
    const points = [-0.5, -0.25, 0, 0.25, 0.5].flatMap((u) => [-0.5, 0, 0.5].map((v) => centre.clone()
      .addScaledVector(sideways, u * across).addScaledVector(along, v * deep).setY(centre.y + 1)));
    let best = null, score = Infinity;
    tilts.forEach((tilt, rank) => {
      for (const side of [prefer, -prefer]) {
        const distance = fit(across * 1.12, deep * Math.cos(tilt) * 1.2 + 3, fov);
        const position = centre.clone().addScaledVector(along, side * distance * Math.sin(tilt)).addScaledVector(UP, distance * Math.cos(tilt));
        const value = blocked(position, points, b.id) * 100 + rank * 3 + (side === prefer ? 0 : 1);
        if (value < score) { score = value; best = { position, distance }; }
      }
    });
    stage.fly(best.position, centre, {
      fov,
      limits: { minDistance: best.distance * 0.55, maxDistance: best.distance * 2.2, minPolarAngle: 0.05, maxPolarAngle: 1.05 },
    });
  }

  function openStorey(b, number, unitOf) {
    const previous = view.b === b ? cuts.get(b.id) ?? b.floors + 1 : b.floors + 1;
    reset(b);
    const data = storey(b);
    data.group.visible = true;
    const unit = unitOf?.(data) ?? null;
    data.select(unit);
    data.group.position.y = floorElevation(b, number);
    data.group.updateWorldMatrix(true, true);
    return { data, unit, previous };
  }

  function floor(b, number, options) {
    const { data, previous } = openStorey(b, number);
    view = { name: 'floor', b, ...options };
    const [w, d] = b.span;
    const centre = data.group.localToWorld(new THREE.Vector3(w / 2, 0.5, d / 2));
    above(b, centre, Math.max(w, d), Math.min(w, d), [0.55, 0.4, 0.25, 0.1], 32, 1);
    site.setDetailShadows(false);
    illuminate(() => stage.light({ centre, radius: 34, look: roomsAbove() }));
    const markers = data.units.map((unit) => {
      const room = unit.layout.rooms.find((r) => r.kind === 'living') ?? unit.layout.rooms[0];
      const xs = room.poly.filter((_, i) => i % 2 === 0), zs = room.poly.filter((_, i) => i % 2 === 1);
      const point = new THREE.Vector3((Math.min(...xs) + Math.max(...xs)) / 2, 1.6, (Math.min(...zs) + Math.max(...zs)) / 2);
      return { position: data.group.localToWorld(point), element: marker.unit(b, number, unit) };
    });
    stage.setMarkers([]);
    if (previous === number) stage.setMarkers(markers);
    else peel(b, previous, number, data, () => stage.setMarkers(markers));
  }

  function flat(b, number, type, mirrored, options) {
    const { data, unit, previous } = openStorey(b, number, (d) => d.units.find((u) => u.id === type && u.mirrored === mirrored));
    view = { name: 'flat', b, ...options };
    // The next step is often inside.
    fetchLight(b, unit);
    const { minX, maxX, minZ, maxZ } = unit.layout.bounds;
    const centre = data.group.localToWorld(new THREE.Vector3((minX + maxX) / 2, 0.3, (minZ + maxZ) / 2));
    const [w, d] = b.span;
    const [across, deep] = w > d ? [maxX - minX, maxZ - minZ] : [maxZ - minZ, maxX - minX];
    // Prefer to look in from the side of the building the flat is on.
    const local = frameOf(b).worldToLocal(centre.clone());
    const outer = Math.sign(w > d ? local.x : local.z) || 1;
    above(b, centre, across, deep, [0.5, 0.34, 0.18, 0.06], 30, outer);
    site.setDetailShadows(false);
    const radius = Math.max(across, deep) * 0.9;
    // At night a lamp glows in every room of the flat that is looked into.
    const lamps = unit.layout.rooms.filter((room) => room.kind !== 'balcony').map((room) => {
      const xs = room.poly.filter((_, i) => i % 2 === 0), zs = room.poly.filter((_, i) => i % 2 === 1);
      return data.group.localToWorld(new THREE.Vector3((Math.min(...xs) + Math.max(...xs)) / 2, 2.1, (Math.min(...zs) + Math.max(...zs)) / 2));
    });
    illuminate(() => {
      const look = roomsAbove();
      stage.light({ centre, radius, look, shadow: LITE ? 2048 : 4096 });
      stage.setLamps(look.lamps > 0 ? lamps.map((position) => ({ position, intensity: 1.8 * look.lamps })) : [], style.mood.lamp);
    });
    const markers = unit.layout.rooms.map((room, index) => {
      const xs = room.poly.filter((_, i) => i % 2 === 0), zs = room.poly.filter((_, i) => i % 2 === 1);
      let x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2;
      if (room.kind === 'hall' || room.kind === 'living') z = Math.min(...zs) + (Math.max(...zs) - Math.min(...zs)) * 0.6;
      x = Math.min(Math.max(x, Math.min(...xs) + 0.4), Math.max(...xs) - 0.4);
      const spots = [[x, z]], STEP = 0.25;
      for (let u = Math.min(...xs) + STEP; u < Math.max(...xs); u += STEP) {
        for (let v = Math.min(...zs) + STEP; v < Math.max(...zs); v += STEP) if (pointInPolygon(u, v, room.poly)) spots.push([u, v]);
      }
      return {
        spots: spots.map(([u, v]) => data.group.localToWorld(new THREE.Vector3(u, 1.9, v))),
        element: marker.room(room, () => options.onRoom(index)),
      };
    });
    stage.setMarkers([]);
    if (previous === number) stage.setMarkers(markers);
    else peel(b, previous, number, data, () => stage.setMarkers(markers));
  }

  function stroll(b, number, apartment, options) {
    reset();
    // The tower is removed from this storey up so that only this flat stands at this level.
    setCut(b, number);
    const { group, interior, lamps, baked } = interiorFor(b, apartment);
    view = { name: 'walk', b, baked, apartment, key: `${b.id}/${number}/${apartment.id}/${apartment.mirrored}/${style.id}`, ...options };
    group.position.y = floorElevation(b, number);
    group.visible = true;
    group.updateWorldMatrix(true, true);
    const { bounds, rooms, openings } = interior.layout;
    const centre = group.localToWorld(new THREE.Vector3((bounds.minX + bounds.maxX) / 2, 1.2, (bounds.minZ + bounds.maxZ) / 2));
    const radius = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) * 0.85;
    site.setClose(centre.y < REAL, centre);
    site.setDetailShadows(false);
    const places = lamps.map((l) => group.localToWorld(l.position.clone()));
    illuminate(() => {
      const look = insideLook(style.mood), gain = style.mood.lampGain * THREE.MathUtils.lerp(1, 1.35, look.lamps);
      if (baked) {
        const exposure = adapted(baked.mix(throughWindows(look, style.mood.lamp)), style.mood.lampGain);
        const seen = pastWindows(look, exposure);
        baked.lift(seen.inner, seen.rays);
        stage.light({ centre, radius, look: seen.look, shadow: LITE ? 2048 : 4096 });
        return;
      }
      stage.light({ centre, radius, look, shadow: LITE ? 2048 : 4096 });
      stage.setLamps(lamps.map((l, i) => ({ position: places[i], intensity: l.intensity * gain })), style.mood.lamp);
    });
    stage.stopFlight();

    const roomAt = (x, z) => rooms.findIndex((r) => pointInPolygon(x, z, r.poly));
    const passages = openings.filter((o) => ['doors', 'open', 'glass'].includes(o.kind)).map((o) => {
      const mid = (o.from + o.to) / 2;
      const [x, z] = o.axis === 'x' ? [mid, o.at] : [o.at, mid];
      const [a, c] = [-0.35, 0.35].map((s) => roomAt(o.axis === 'x' ? x : x + s, o.axis === 'x' ? z + s : z));
      return { x, z, a, c };
    }).filter((p) => p.a >= 0 && p.c >= 0 && p.a !== p.c);

    // How far above eye level the marks of doors in much the same direction are put, one over the other, as seen from where
    // one stands in the room. They are set once: moved about as the view turns, they would jump.
    const staggered = (doors, [x, z]) => {
      const seen = doors.map((door) => ({ door, away: Math.hypot(door.x - x, door.z - z), course: Math.atan2(door.x - x, door.z - z) }));
      seen.sort((a, b) => a.away - b.away).forEach((item, i) => {
        const beside = seen.slice(0, i).filter(({ course }) => Math.abs(Math.atan2(Math.sin(course - item.course), Math.cos(course - item.course))) < 0.32);
        item.level = 0;
        while (beside.some(({ level }) => level === item.level)) item.level++;
      });
      return seen.map(({ door, away, level }) => ({ ...door, y: 1.45 + level * away * 0.09 }));
    };
    const ground = flatGround(apartment, interior.layout, interior.group);
    const controller = createWalk(stage, {
      ground, frame: group, start: options.startRoom,
      onPart(current) {
        // Hotspots lead through the doorways of the room the visitor is standing in.
        const doors = staggered(passages.filter((p) => p.a === current || p.c === current), ground.view(current).position);
        stage.setMarkers(doors.map((p) => {
          const next = p.a === current ? p.c : p.a;
          return {
            position: group.localToWorld(new THREE.Vector3(p.x, p.y, p.z)),
            floor: group.localToWorld(new THREE.Vector3(p.x, 0.05, p.z)),
            element: marker.step(rooms[next], () => controller.goTo(next)),
          };
        }));
        options.onRoom(current);
      },
    });
    stage.setWalker(controller);
    // Puts the camera into the room, whose mirrors come first.
    controller.update(0);
    if (baked) mirrorRooms();
    const old = former;
    stage.rested().then(() => { if (former === old) dropFormer(); });
    return controller;
  }

  // A walk round the yard, from one of its places to the next.
  function outing(place, options) {
    view = { name: 'outing', ...options };
    reset();
    site.dressUp(stage).then(stage.refreshShadows);
    site.setClose(true);
    site.setDetailShadows(true);
    illuminate(() => stage.light({ ...outdoors(site.outing.middle), radius: site.outing.radius, look: onFoot() }));
    stage.stopFlight();
    const { places } = site.outing;
    const controller = createWalk(stage, {
      ground: site.outing, frame: site.group, start: place, onView: () => site.see(stage.camera),
      onPart(current) {
        const [fromX, fromZ] = places[current].position, away = (i) => Math.hypot(places[i].position[0] - fromX, places[i].position[1] - fromZ);
        const ways = [];
        // Of several places in one direction only the nearest is named.
        for (const next of places.map((_, i) => i).filter((i) => i !== current).sort((a, b) => away(a) - away(b))) {
          const [x, z] = site.outing.towards(current, next);
          const course = new THREE.Vector2(x - fromX, z - fromZ).normalize();
          if (ways.some((way) => way.course.dot(course) > 0.98)) continue;
          ways.push({ next, x, z, course });
        }
        stage.setMarkers(ways.map(({ next, x, z }) => {
          const position = new THREE.Vector3(x, 2.6, z);
          return {
            position, floor: new THREE.Vector3(x, 0.4, z), waits: true, behind: () => site.outing.hidden(stage.camera.position, position),
            element: marker.step(places[next], () => controller.goTo(next)),
          };
        }));
        options.onPlace(current);
      },
    });
    stage.setWalker(controller);
    controller.update(0);
    refine();
  }

  // What the floors and the fronts of a flat mirror changes with the hour, but not while the hours run by.
  let mirroringRooms = false;
  async function mirrorRooms() {
    if (mirroringRooms) return;
    mirroringRooms = true;
    for (let shown = null; view.name === 'walk' && view.baked && shown !== `${view.key}/${hourNow()}` && !running;) {
      const { baked } = view;
      shown = `${view.key}/${hourNow()}`;
      await baked.mirror(stage.scene, stage.camera.position, () => new Promise((resolve) => { requestAnimationFrame(() => resolve(view.baked === baked)); }));
      stage.invalidate();
    }
    mirroringRooms = false;
  }

  // Everything built with the old kit is dropped and made again when next shown.
  function refit() {
    if (!kit) return;
    kit = kitFor(style);
    for (const data of storeys.values()) release(data.group);
    const latest = [...walks.values()].filter((entry) => entry.baked).pop();
    if (latest) {
      dropFormer();
      former = latest;
      former.group.visible = false;
    }
    for (const entry of walks.values()) if (entry !== former) dropWalk(entry);
    storeys.clear();
    walks.clear();
    lights.clear();
  }

  // Switches the interior finish. Resolves when the flat in view can be shown in it.
  async function setStyle(id) {
    style = styleById(id);
    saveStyle(style.id);
    refit();
    if (view.name === 'walk') await fetchLight(view.b, view.apartment).done;
  }

  // Lets the light run after the time slider, so that a jump shows all the hours between. Only the light changes: the
  // camera stays where the visitor put it.
  let wanted = hourNow(), running = false;
  function setTime(hour) {
    wanted = hour;
    if (running) return;
    running = true;
    let last = performance.now();
    const step = (now) => {
      const left = (wanted - hourNow()) * Math.exp((-PURSUIT * Math.max(now - last, 0)) / 1000);
      last = now;
      setHour(Math.abs(left) < 0.01 ? wanted : wanted - left);
      running = hourNow() !== wanted;
      stage.setPassing(running);
      view.relight();
      if (running) requestAnimationFrame(step);
      else {
        saveHour();
        refine();
        mirrorRooms();
      }
    };
    requestAnimationFrame(step);
  }

  // Only what the district needs is made ready before it is shown; the rooms follow when a house is chosen.
  async function prepare(onProgress) {
    const centre = new THREE.Vector3();
    await firstSky;
    stage.light(outdoors(centre));
    const compiled = stage.compile({ onProgress });
    // Meanwhile the soft light is worked out.
    districtLight(centre);
    await compiled;
    site.photograph(stage.renderer);
    await stage.warm();
  }

  // Resolves when nothing moves and no rooms are being made: the visitor may be waiting for those.
  async function idle() {
    let known;
    do {
      known = opening.size;
      await Promise.allSettled(opening.values());
      await stage.rested();
    } while (opening.size !== known || running);
  }

  // Finishing touches for the outdoors: the picture mirrored by the water and the soft light of the other hours.
  let refining = false, mirroring = false;
  async function refine() {
    if (refining) return;
    refining = true;
    await idle();
    await site.dressUp(stage);
    await site.prepareLight(idle);
    const unlit = site.unlit();
    if (unlit.length && !mirroring) await stage.warm({ hidden: unlit });
    if (!mirroring) {
      const target = site.cube();
      await stage.compile({ target, between: idle });
      target.dispose();
      mirroring = true;
    }
    for (;;) {
      await idle();
      // The view and the hour may have been changed meanwhile.
      if (!['complex', 'building', 'outing'].includes(view.name) || site.hasReflections()) break;
      const marked = edge.visible;
      edge.visible = false;
      site.captureReflections(stage.renderer, stage.scene);
      edge.visible = marked;
      stage.refreshShadows();
    }
    refining = false;
  }

  stage.onPick((pointer) => {
    if (view.name !== 'complex') return;
    const found = pointer.intersectObjects([...site.buildings.values()].map((b) => b.frame), true)
      .find((h) => h.object.userData.building);
    if (found) view.onPick(found.object.userData.building);
  });

  return { complex, tower, floor, flat, stroll, outing, prepare, ready, reach, setStyle, setTime, places: site.outing.places, get style() { return style; }, get hour() { return wanted; } };
}
