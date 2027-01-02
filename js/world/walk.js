// First-person movement inside a flat and round the yard. Positions are in plan coordinates of `frame`.
import * as THREE from 'three';
import { polygonArea } from '../data/project.js?v=419f967728';
import { buildGrid, findPath, pointInPolygon, roomViewpoint, roundPath } from '../model/layout.js?v=419f967728';

const KEYS = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', KeyD: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight',
};

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Share of the remaining distance covered in `dt` seconds; independent of the frame rate.
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export const createRing = () => new THREE.Mesh(
  new THREE.RingGeometry(0.13, 0.19, 40).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xe2a93b, transparent: true, opacity: 0.95, toneMapped: false }),
);

// What createWalk() has to know of the place walked through. Its parts are the rooms of a flat here and the corners of
// the yard outdoors (outing.js).
export function flatGround(apartment, layout, solid) {
  const grid = buildGrid(layout, apartment.furniture);
  return {
    grid, eye: 1.5, pace: 1.35, speed: 1.9, tilt: -0.17, ring: 0.03,
    // The near plane stays well inside the clearance kept from walls, so it can never cut through one.
    near: 0.07, far: 4000,
    view: (room) => roomViewpoint(layout, grid, layout.rooms[room], apartment.furniture),
    // Small rooms get a wider lens, since there is no space to step back.
    lens: (room, aspect) => (aspect < 1 ? 82 : polygonArea(layout.rooms[room].poly) < 9 ? 80 : 66),
    partAt: (x, z) => layout.rooms.findIndex((r) => pointInPolygon(x, z, r.poly)),
    // Where on the floor a tap leads to.
    touched(ray, frame) {
      const hit = ray.intersectObject(solid, true)[0];
      if (!hit) return null;
      const local = frame.worldToLocal(hit.point.clone());
      return [local.x, local.z];
    },
  };
}

// `onView` is told whenever the camera has moved.
export function createWalk(stage, { ground, frame, start, onPart, onView = () => {} }) {
  const { camera, renderer } = stage;
  const element = renderer.domElement;
  const { grid } = ground;
  const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
  // The visit begins already standing in the chosen part, looking at what is worth seeing there.
  const view = ground.view(start);
  const position = [...view.position];
  let yaw = yawTo(view.focus[0] - position[0], view.focus[1] - position[1]);
  let pitch = ground.tilt;
  const aim = { yaw, pitch };
  const velocity = [0, 0];
  let route = null, dirty = true, current = null, drag = null;
  const held = new Set();

  let fov = ground.lens(start, camera.aspect);

  const ring = createRing();
  ring.visible = false;
  frame.add(ring);

  const frameTurn = new THREE.Quaternion();
  frame.updateWorldMatrix(true, false);
  frame.getWorldQuaternion(frameTurn);
  const look = new THREE.Euler(0, 0, 0, 'YXZ');
  camera.near = ground.near;
  camera.far = ground.far;

  function walkTo(target, facing = null) {
    const path = findPath(grid, position, target);
    ring.visible = path.length > 0;
    if (!path.length) {
      if (facing !== null) aim.yaw = facing;
      return;
    }
    const line = roundPath(grid, [[...position], ...path]);
    const along = [0];
    for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const length = along.at(-1);
    route = { line, along, length, t: 0, duration: Math.max(0.9, length / ground.pace), facing };
    const end = line.at(-1);
    ring.position.set(end[0], ground.ring, end[1]);
    dirty = true;
  }

  function pointAt({ line, along, length }, distance) {
    const s = Math.min(length, Math.max(0, distance));
    let i = 1;
    while (i < along.length - 1 && along[i] < s) i++;
    const span = along[i] - along[i - 1] || 1;
    const k = (s - along[i - 1]) / span;
    return [0, 1].map((axis) => line[i - 1][axis] + (line[i][axis] - line[i - 1][axis]) * k);
  }

  const ray = new THREE.Raycaster();
  const onDown = (e) => {
    drag = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false };
    element.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag) return;
    const k = (camera.fov * Math.PI) / 180 / element.clientHeight;
    aim.yaw += (e.clientX - drag.x) * k;
    aim.pitch = THREE.MathUtils.clamp(aim.pitch + (e.clientY - drag.y) * k, -0.75, 0.55);
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8) {
      drag.moved = true;
      if (route) route.facing = null;
    }
    dirty = true;
  };
  const onUp = (e) => {
    const tap = drag && !drag.moved;
    drag = null;
    if (!tap) return;
    const box = element.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      -((e.clientY - box.top) / box.height) * 2 + 1,
    ), camera);
    const target = ground.touched(ray, frame, position);
    if (target) walkTo(target);
  };
  const onKey = (e) => {
    const action = KEYS[e.code];
    if (!action) return;
    e.preventDefault();
    if (e.type === 'keydown') held.add(action);
    else held.delete(action);
  };
  const release = () => { drag = null; };
  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', onUp);
  element.addEventListener('pointercancel', release);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  const canStand = (x, z) => {
    const i = grid.index(x, z), here = grid.index(...position);
    return i >= 0 && (grid.free[i] || (!grid.free[here] && grid.soft[i]));
  };

  function manual(dt) {
    const turn = (held.has('turnLeft') ? 1 : 0) - (held.has('turnRight') ? 1 : 0);
    if (turn) aim.yaw += turn * dt * 1.7;
    const ahead = (held.has('forward') ? 1 : 0) - (held.has('back') ? 1 : 0);
    const side = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    if (ahead || side) {
      route = null;
      ring.visible = false;
    }
    const wanted = [-Math.sin(yaw) * ahead + Math.cos(yaw) * side, -Math.cos(yaw) * ahead - Math.sin(yaw) * side];
    for (const axis of [0, 1]) velocity[axis] += (wanted[axis] * ground.speed - velocity[axis]) * damp(9, dt);
    if (Math.hypot(...velocity) < 0.02) return false;
    const next = [position[0] + velocity[0] * dt, position[1] + velocity[1] * dt];
    if (canStand(next[0], position[1])) position[0] = next[0];
    else velocity[0] = 0;
    if (canStand(position[0], next[1])) position[1] = next[1];
    else velocity[1] = 0;
    return true;
  }

  function follow(dt) {
    if (!route) return false;
    route.t = Math.min(1, route.t + dt / route.duration);
    const distance = (route.length * (1 - Math.cos(Math.PI * route.t))) / 2;
    [position[0], position[1]] = pointAt(route, distance);
    if (!drag) {
      // Look a step ahead along the path, then settle towards the view of the room.
      const ahead = pointAt(route, distance + 1.1);
      let heading = Math.hypot(ahead[0] - position[0], ahead[1] - position[1]) > 0.25
        ? yawTo(ahead[0] - position[0], ahead[1] - position[1]) : aim.yaw;
      if (route.facing !== null) heading += wrap(route.facing - heading) * smooth(0.45, 0.95, route.t);
      aim.yaw = heading;
    }
    if (route.t === 1) {
      route = null;
      ring.visible = false;
    }
    return true;
  }

  function update(dt) {
    const walked = manual(dt) || follow(dt);
    const rate = damp(drag ? 22 : 4.5, dt);
    const turn = wrap(aim.yaw - yaw), tilt = aim.pitch - pitch;
    yaw += turn * rate;
    pitch += tilt * rate;
    const part = ground.partAt(position[0], position[1]);
    if (part >= 0 && part !== current) {
      current = part;
      onPart(part);
    }
    const widen = ground.lens(current ?? start, camera.aspect) - fov;
    fov += widen * damp(3, dt);
    const moved = dirty || walked || Math.abs(turn) > 0.0006 || Math.abs(tilt) > 0.0006 || Math.abs(widen) > 0.08;
    dirty = false;
    if (moved) {
      camera.position.set(position[0], ground.eye, position[1]);
      frame.localToWorld(camera.position);
      look.set(pitch, yaw, 0);
      camera.quaternion.setFromEuler(look).premultiply(frameTurn);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      onView();
    }
    return moved;
  }

  return {
    update,
    goTo(part) {
      const { position: target, focus } = ground.view(part);
      aim.pitch = ground.tilt;
      walkTo(target, yawTo(focus[0] - target[0], focus[1] - target[1]));
    },
    dispose() {
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
      element.removeEventListener('pointercancel', release);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      ring.removeFromParent();
      ring.geometry.dispose();
      ring.material.dispose();
    },
  };
}
