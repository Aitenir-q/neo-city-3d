// One renderer, scene and camera for the whole application. Every frame, moving or still, is drawn the
// same way at the screen's resolution, so the picture never changes character when the camera stops.
// Frames are drawn only when something changes.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LITE } from './assets.js?v=419f967728';
import { mirrored } from './facade.js?v=419f967728';
import { createFrame } from './frame.js?v=419f967728';
import { createGlow } from './glow.js?v=419f967728';
import { graded } from './grade.js?v=419f967728';
import { lightLamps } from './lamps.js?v=419f967728';
import { createOcclusion } from './occlusion.js?v=419f967728';
import { lightRange } from './mountains.js?v=419f967728';
import { createPace } from './pace.js?v=419f967728';
import { createSky } from './sky.js?v=419f967728';

// The most one frame may advance an animation, so a slow frame never shows as a jump.
const FRAME_CAP = 34;
// Stacked markers are added once they stand this many pixels apart, and left out again only when they would touch: with
// one limit for both they would come and go at the slightest move.
const MARKER_GAP = 38, MARKER_SIZE = 34;
// What a marker needs beside its point, in pixels.
const MARKER_ROOM = 80;
// Numbers of houses nearer to each other than this many pixels cannot both be read.
const COVERED = 34;
// How many frames without a change count as standing still.
const STILL = 20;
// A view that never stands still is not waited for longer than this, in milliseconds.
const PATIENCE = 4000;
// Background work comes in portions of so many milliseconds, with a breath of at most BREATH after each.
const PORTION = 8, BREATH = 100;
// Some drivers never report that they are done. After so many milliseconds the picture is drawn all the same.
const GIVE_UP = 8000;
// The haze is set for a camera this far from its subject; from further off it starts later by as much, so that it
// hangs behind the buildings and never over them.
const HAZE_VIEW = 400;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

export function createStage(host, markerLayer) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  // Every view has the colour grade of grade.js.
  renderer.toneMapping = THREE.CustomToneMapping;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog();

  const sky = createSky(renderer);
  scene.add(sky.dome);
  scene.environment = sky.light;
  mirrored.panorama.value = sky.panorama;

  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  const fill = new THREE.HemisphereLight();
  scene.add(sun, sun.target, fill);

  const camera = new THREE.PerspectiveCamera(32, 1, 1, 8000);
  camera.position.set(500, 500, 800);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.autoRotateSpeed = 0.6;

  // The height the camera must keep over a place, given by the view.
  let over = null;
  const spot = new THREE.Vector3();
  // How far down an orbit may tilt before it runs into a house.
  function tilt({ radius, phi, theta }, centre) {
    const clear = (angle) => {
      spot.setFromSphericalCoords(radius, angle, theta).add(centre);
      return spot.y >= over(spot.x, spot.z);
    };
    if (!over || clear(phi)) return phi;
    let low = phi, high = phi;
    while (!clear(high)) {
      low = high;
      high -= 0.03;
      if (high < controls.minPolarAngle) return phi;
    }
    for (let i = 0; i < 12; i++) {
      const middle = (low + high) / 2;
      if (clear(middle)) high = middle;
      else low = middle;
    }
    return high;
  }

  // Nothing is drawn before the shaders are ready, see compile().
  let awake = false;
  let dirty = true, lastTick = performance.now(), still = 0;
  // Those waiting for the camera to arrive and those waiting for the picture to stand still.
  const arriving = [], resting = [];
  // `indoors` is set on leaving a walk: a flight from there would pass through the walls, so the camera jumps.
  let flight = null, tween = null, walker = null, indoors = false, markers = [], stride = 1, inset = 0, shift = 0;
  const size = { w: 1, h: 1 };
  const picks = new Set();
  const invalidate = () => { dirty = true; };
  // Where the camera stood when the picture was last drawn.
  const seenFrom = new THREE.Vector3();

  // A phone does without: the second drawing of the scene is more than it can spare.
  const occlusion = LITE ? null : createOcclusion(renderer, scene, camera);
  const frame = createFrame(renderer), glow = createGlow(renderer);
  const drawn = new THREE.Vector2();
  let halo = null, shade = true, haze = [0, 0], detail = 1;
  // A screen with very many dots stays sharp with fewer of them drawn; a weak card has to do with half of them each way.
  const pace = createPace(() => Math.min(LITE ? 0.5 : 0.8, 1150 / Math.sqrt(drawn.x * drawn.y)), (share) => {
    detail = share;
    resize();
  });
  // While the hours run by, the sky and the shadows are drawn anew in turns: both at once would make the picture stutter.
  let passing = false, turn = 0;
  function draw() {
    renderer.setRenderTarget(frame.target);
    renderer.render(scene, camera);
    frame.show(halo && glow.of(frame.target.texture, halo.from), halo?.strength);
    if (shade) occlusion?.render();
  }

  // Resolves when the graphics card has done all it was given, or after `limit` milliseconds.
  async function caughtUp(limit = GIVE_UP) {
    const gl = renderer.getContext(), fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), from = performance.now();
    gl.flush();
    do await new Promise((resolve) => { setTimeout(resolve, 10); });
    while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - from < limit);
    gl.deleteSync(fence);
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    Object.assign(size, { w, h });
    renderer.setSize(w, h);
    renderer.getDrawingBufferSize(drawn);
    frame.setSize(drawn.x, drawn.y, detail);
    const { width, height } = frame.target;
    occlusion?.setSize(width, height);
    glow.setSize(width, height);
    camera.aspect = w / h;
    // The bottom bar covers part of the picture, so the view centre is moved clear of it.
    camera.setViewOffset(w, h, -shift * w, inset / 2, w, h);
    camera.updateProjectionMatrix();
    invalidate();
  }
  new ResizeObserver(resize).observe(host);

  const projected = new THREE.Vector3();

  // Labels with a choice of `spots` take those where, once the camera has arrived, they cover one another least; the
  // first spot is the one they like best.
  function arrange(labels) {
    const eye = camera.clone();
    if (flight) {
      const { target, orbit, fov } = flight.to;
      eye.fov = fov;
      eye.updateProjectionMatrix();
      eye.position.setFromSpherical(orbit).add(target);
      eye.lookAt(target);
      eye.updateMatrixWorld();
    }
    const items = labels.map((label) => {
      const { offsetWidth: w, offsetHeight: h } = label.element.firstChild;
      const boxes = label.spots.map((spot) => {
        projected.copy(spot).project(eye);
        const x = ((projected.x + 1) / 2) * size.w, y = ((1 - projected.y) / 2) * size.h;
        return [x - w / 2 - 3, y - h - 3, x + w / 2 + 3, y + 3];
      });
      return { label, boxes, at: 0 };
    });
    const shared = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    for (let round = 0; round < 4; round++) {
      for (const item of items) {
        const others = items.filter((other) => other !== item).map(({ boxes, at }) => boxes[at]), [first] = item.boxes;
        const costs = item.boxes.map((box) => others.reduce((sum, other) => sum + shared(box, other), Math.hypot(box[0] - first[0], box[1] - first[1]) * 0.5));
        item.at = costs.indexOf(Math.min(...costs));
      }
    }
    for (const { label, at } of items) label.position = label.spots[at];
  }

  function placeMarkers() {
    const { w, h } = size;
    const toScreen = (position) => {
      projected.copy(position).project(camera);
      return [((projected.x + 1) / 2) * w, ((1 - projected.y) / 2) * h, projected.z];
    };
    const placed = markers.map((marker) => {
      const position = typeof marker.position === 'function' ? marker.position(camera) : marker.position;
      const [x, y, z] = toScreen(position);
      const visible = z < 1 && x > -60 && x < w + 60 && y > -60 && y < h + 60;
      return { marker, x, y, z, visible, behind: visible && Boolean(marker.behind?.()), side: 0 };
    });
    // Of those out of sight to the left and to the right, the nearest waits at the edge of the screen.
    for (const side of [-1, 1]) {
      const waiting = placed.filter(({ marker, x, z }) => marker.waits && (z >= 1 || x < MARKER_ROOM / 2 || x > w - MARKER_ROOM)
        && Math.sign(projected.copy(marker.position).applyMatrix4(camera.matrixWorldInverse).x || 1) === side);
      const nearest = waiting.sort((a, b) => a.marker.position.distanceTo(camera.position) - b.marker.position.distanceTo(camera.position))[0];
      for (const item of waiting) item.visible = item === nearest;
      if (nearest) Object.assign(nearest, { side, x: side < 0 ? 0 : w, y: h * 0.6, behind: false });
    }
    // Markers stacked up a facade are thinned out when they would pile on one another: to every second, fourth, eighth.
    // So those on show stay where they are as the view comes nearer, and others only join them in between.
    const stack = placed.filter(({ marker }) => marker.stack);
    if (stack.length > 1) {
      const gap = Math.min(...stack.slice(1).map(({ y }, i) => Math.abs(y - stack[i].y)));
      while (stride > 1 && (stride / 2) * gap >= MARKER_GAP) stride /= 2;
      while (stride < stack.length && stride * gap < MARKER_SIZE) stride *= 2;
      const first = Math.max(0, stack.findIndex(({ marker }) => marker.keep));
      stack.forEach((item, i) => { if ((i - first) % stride) item.behind = true; });
    }
    // Of two numbers of which one would cover most of the other, only the nearer is shown.
    const fronts = [];
    for (const item of placed.filter((p) => p.marker.single && p.visible && !p.behind).sort((a, b) => a.z - b.z)) {
      item.behind = fronts.some((front) => Math.hypot(front.x - item.x, front.y - item.y) < COVERED);
      if (!item.behind) fronts.push(item);
    }
    // Markers never move off their points (pushing them apart made them jump as the view moved);
    // where two meet, the nearer one lies on top.
    [...placed].sort((a, b) => b.z - a.z).forEach(({ marker }, i) => marker.element.style.setProperty('--near', i));
    for (const { marker, x, y, visible, behind, side } of placed) {
      marker.element.style.display = visible ? '' : 'none';
      marker.element.classList.toggle('behind', behind);
      marker.element.classList.toggle('to-left', side < 0);
      marker.element.classList.toggle('to-right', side > 0);
      marker.element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (marker.floor) marker.element.style.setProperty('--drop', `${Math.max(0, toScreen(marker.floor)[1] - y)}px`);
    }
  }

  function advance(motion, delta) {
    if (motion.started) motion.t = Math.min(1, motion.t + Math.min(delta, FRAME_CAP) / motion.duration);
    motion.started = true;
    return ease(motion.t);
  }

  const offset = new THREE.Vector3();
  function tick(now) {
    const delta = now - lastTick, begun = performance.now(), moved = !still && !flight && !tween && !passing;
    lastTick = now;
    if (tween) {
      tween.step(advance(tween, delta));
      if (tween.t === 1) {
        tween.done?.();
        tween = null;
      }
      dirty = true;
    }
    if (flight) {
      const k = advance(flight, delta);
      const { from, to } = flight;
      controls.target.lerpVectors(from.target, to.target, k);
      // The camera swings round the subject instead of cutting straight through the buildings.
      offset.setFromSphericalCoords(
        Math.exp(THREE.MathUtils.lerp(Math.log(from.orbit.radius), Math.log(to.orbit.radius), k)),
        THREE.MathUtils.lerp(from.orbit.phi, to.orbit.phi, k),
        from.orbit.theta + flight.turn * k,
      );
      camera.position.copy(controls.target).add(offset);
      camera.fov = THREE.MathUtils.lerp(from.fov, to.fov, k);
      camera.updateProjectionMatrix();
      camera.lookAt(controls.target);
      if (flight.t === 1) {
        flight = null;
        controls.enabled = !walker;
      }
      dirty = true;
    } else if (walker) {
      if (walker.update(Math.min(delta / 1000, 0.05))) dirty = true;
    } else {
      controls.update();
      if (over) {
        const orbit = orbitFrom(camera.position, controls.target), phi = tilt(orbit, controls.target);
        if (phi < orbit.phi) {
          orbit.phi = phi;
          camera.position.setFromSpherical(orbit).add(controls.target);
          camera.lookAt(controls.target);
        }
      }
      // Their own word is not taken for it: at the limit of the zoom they report a change for ever, out of rounding.
      if (camera.position.distanceToSquared(seenFrom) > 1e-6) dirty = true;
    }
    if (dirty && awake) {
      // Far away, depth is only fine enough to keep ground layers a few centimetres apart if the near plane moves
      // out with the camera. Walking keeps its own.
      if (!walker) {
        const distance = camera.position.distanceTo(controls.target);
        const further = Math.max(0, distance - HAZE_VIEW);
        Object.assign(scene.fog, { near: haze[0] + further, far: haze[1] + further });
        const near = THREE.MathUtils.clamp(distance * 0.05, 1, 30);
        if (Math.abs(camera.near - near) > near * 0.1) {
          camera.near = near;
          camera.updateProjectionMatrix();
        }
      }
      camera.updateMatrixWorld();
      draw();
      seenFrom.copy(camera.position);
      placeMarkers();
      dirty = false;
      if (moved) pace(delta, performance.now() - begun);
      still = 0;
    } else still++;
    if (!flight && !tween) {
      for (const go of arriving.splice(0)) go();
      if (resting.length && (still > STILL || now - resting[0].since > PATIENCE)) resting.shift().go();
    }
    requestAnimationFrame(tick);
  }

  const ray = new THREE.Raycaster();
  let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
    const box = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      -((e.clientY - box.top) / box.height) * 2 + 1,
    ), camera);
    for (const pick of picks) pick(ray);
  });

  const orbitFrom = (position, centre) => {
    const orbit = new THREE.Spherical().setFromVector3(position.clone().sub(centre));
    orbit.radius = Math.max(orbit.radius, 1);
    return orbit;
  };

  resize();
  requestAnimationFrame(tick);

  return {
    renderer, scene, camera, controls, invalidate,
    onPick: (handler) => picks.add(handler),
    refreshShadows() {
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    },
    // Shadow detail follows whatever is on screen: the whole district or a single flat. `look` is a light and grade of
    // grade.js, `shadow` the size of the shadow map.
    light({ centre, radius, look, shadow = 2048 }) {
      sun.target.position.copy(centre);
      sun.position.copy(look.sunFrom).multiplyScalar(radius * 2.5).add(centre);
      sun.intensity = look.intensity;
      sun.color.copy(look.sun);
      fill.color.copy(look.sky);
      fill.groundColor.copy(look.ground);
      fill.intensity = look.fill;
      scene.fog.color.copy(look.haze);
      haze = [look.near, look.far];
      Object.assign(scene.fog, { near: look.near, far: look.far });
      lightRange(look);
      turn++;
      if (!passing || turn % 2) sky.paint(look.heaven);
      // Haloes would smear a lit room. The shade in corners is for rooms only: outdoors the soft light (skylight.js)
      // does its work, while a second drawing of the whole district would cut the frame rate to a third.
      halo = look.rooms ? null : { from: look.glare, strength: look.halo };
      shade = Boolean(look.rooms) && !look.baked;
      if (sun.shadow.mapSize.x !== shadow) {
        sun.shadow.mapSize.set(shadow, shadow);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      sun.shadow.radius = look.inside ? 5 : 3;
      occlusion?.set({ radius: 0.6, strength: 0.9 });
      Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.5, far: radius * 5 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = look.baked ? -0.0002 : -0.0004;
      // Seen from afar the shadows are coarse; people need finer ones.
      sun.shadow.normalBias = radius > 200 ? 0.5 : radius > 60 ? 0.1 : look.baked ? 0.012 : 0.03;
      scene.environmentIntensity = look.ambient;
      renderer.toneMappingExposure = graded(look);
      if (!passing || turn % 2 === 0) renderer.shadowMap.needsUpdate = true;
      invalidate();
    },
    setPassing(on) {
      passing = on;
    },
    // See lamps.js; without a list the lamps are off.
    setLamps(list = [], color = 0xfff0dd) {
      lightLamps(list, color);
      invalidate();
    },
    // `bottom` is in pixels; `aside` moves the subject right by that share of the width.
    setInset(bottom, aside = 0) {
      inset = bottom;
      shift = aside;
      resize();
    },
    setMarkers(next) {
      markers = next;
      stride = 64;
      markerLayer.replaceChildren(...next.map((m) => m.element));
      arrange(next.filter((m) => m.spots));
      invalidate();
    },
    setWalker(next) {
      indoors = !next && (indoors || Boolean(walker));
      walker?.dispose();
      walker = next;
      controls.enabled = !next && !flight;
      invalidate();
    },
    // Runs step(0..1) alongside whatever the camera is doing; a new call replaces the old one.
    animate(duration, step, done) {
      tween = step ? { t: 0, duration, step, done, started: false } : null;
      invalidate();
    },
    fly(position, centre, { duration = 1400, fov = 32, limits, over: height = null } = {}) {
      over = height;
      controls.autoRotate = false;
      Object.assign(controls, { minDistance: 0, maxDistance: Infinity, minPolarAngle: 0, maxPolarAngle: Math.PI }, limits);
      camera.near = 1;
      camera.far = 8000;
      controls.enabled = false;
      const from = { target: controls.target.clone(), orbit: orbitFrom(camera.position, controls.target), fov: camera.fov };
      const to = { target: centre.clone(), orbit: orbitFrom(position, centre), fov };
      to.orbit.radius = THREE.MathUtils.clamp(to.orbit.radius, controls.minDistance, controls.maxDistance);
      to.orbit.phi = tilt(to.orbit, centre);
      const turn = Math.atan2(Math.sin(to.orbit.theta - from.orbit.theta), Math.cos(to.orbit.theta - from.orbit.theta));
      flight = { t: 0, duration: indoors ? 1 : Math.max(duration, 1), from, to, turn, started: indoors };
      indoors = false;
      invalidate();
    },
    stopFlight() {
      flight = null;
    },
    // Resolves when the camera is not on its way anywhere.
    arrived: () => new Promise((resolve) => { arriving.push(resolve); }),
    // Resolves once the picture has stood still for a moment, so that heavy work can be slipped in unnoticed.
    rested: () => new Promise((resolve) => { resting.push({ go: resolve, since: performance.now() }); }),
    // Compiles the shaders of everything in `what`, shown or hidden. The graphics driver does it on several threads
    // of its own, so the page stays alive meanwhile; drawing would compile them one by one and freeze it. `target` is
    // given for a picture that is not drawn on the screen: its shaders differ. Even handing them over takes the card
    // a while, so once the picture is on show it is done a few materials at a time, with `between` called after each.
    async compile({ what = scene, target = null, between = null, onProgress = () => {} } = {}) {
      const start = (object, surroundings) => {
        renderer.setRenderTarget(target);
        renderer.compile(object, camera, surroundings);
        renderer.setRenderTarget(null);
      };
      if (between) {
        const kinds = new Map();
        what.traverse((o) => {
          if (o.material) kinds.set([[o.material].flat().map((m) => m.uuid), o.isInstancedMesh, Boolean(o.instanceColor), Object.keys(o.geometry.attributes)].join(), o);
        });
        let from = performance.now(), known = renderer.info.programs.length;
        for (const object of kinds.values()) {
          start(object, scene);
          if (renderer.info.programs.length === known && performance.now() - from < PORTION) continue;
          await caughtUp(BREATH);
          await between();
          from = performance.now();
          known = renderer.info.programs.length;
        }
      } else start(what, null);
      // One that has been thrown away meanwhile will never be ready.
      const { programs } = renderer.info, unfinished = (program) => programs.includes(program) && !program.isReady();
      const making = programs.filter(unfinished), begun = performance.now();
      for (let left = making; left.length && performance.now() - begun < GIVE_UP; left = left.filter(unfinished)) {
        onProgress(1 - left.length / making.length);
        await new Promise((resolve) => { setTimeout(resolve, 30); });
      }
      onProgress(1);
    },
    // Sends the pictures of a group to the graphics card a few at a time.
    async upload(group) {
      const textures = new Set();
      group.traverse((o) => {
        for (const material of [o.material ?? []].flat()) for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      });
      let from = performance.now();
      for (const texture of textures) {
        if (texture.isRenderTargetTexture) continue;
        renderer.initTexture(texture);
        if (performance.now() - from < PORTION) continue;
        await caughtUp(BREATH);
        from = performance.now();
      }
    },
    // Makes the sky ready to be painted without holding anything up.
    async prepareSky() {
      const target = new THREE.WebGLRenderTarget(1, 1);
      await this.compile({ what: sky.sheets, target });
      target.dispose();
    },
    // Draws everything once, in view or not, and with it the `hidden` groups. The first drawing of anything takes the
    // graphics card long; resolves when it is done. Nothing of this is seen, because the present view is drawn again
    // before the screen is refreshed.
    async warm({ hidden = [] } = {}) {
      const culled = [];
      scene.traverse((o) => {
        if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); }
      });
      for (const o of hidden) o.visible = true;
      renderer.shadowMap.needsUpdate = true;
      draw();
      if (hidden.length) occlusion?.render();
      for (const o of hidden) o.visible = false;
      for (const o of culled) o.frustumCulled = true;
      renderer.shadowMap.needsUpdate = true;
      if (awake) draw();
      awake = true;
      invalidate();
      await caughtUp();
    },
  };
}
