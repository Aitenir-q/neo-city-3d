// On foot most of what stands in the yard by the hundred is behind the visitor's back or hidden by what is near. Of such
// things only those in view are drawn, the nearest first: whatever they cover then costs nothing. For one at a window
// they are chosen once, on all sides: only how far away they are counts.
import * as THREE from 'three';

// How far the visitor may go (metres) and turn (cosine) before the choice is made anew. What lies just outside the
// picture is therefore chosen too: so much of its distance beside the picture.
const STEP = 0.5, TURN = 0.998, MARGIN = 0.12;

// How far along the ground something is that lies `reach` from eyes at this height.
export const alongGround = (reach, height) => Math.sqrt(Math.max(0, reach ** 2 - height ** 2));

export function createSelection() {
  const sets = [], frustum = new THREE.Frustum(), ball = new THREE.Sphere(), seenFrom = new THREE.Vector3(), facing = new THREE.Vector3(), way = new THREE.Vector3();
  let stale = true;

  // `size` is the radius of a thing of scale 1. Only things between `beyond` and `reach` metres away are drawn.
  function add(mesh, { size, beyond = 0, reach = Infinity }) {
    const rows = [mesh.instanceMatrix, mesh.instanceColor, ...Object.values(mesh.geometry.attributes).filter((a) => a.isInstancedBufferAttribute)]
      .filter(Boolean).map((attribute) => ({ attribute, first: attribute.array.slice() }));
    const matrix = new THREE.Matrix4(), scale = new THREE.Vector3(), total = mesh.count;
    const things = Array.from({ length: total }, (_, i) => {
      mesh.getMatrixAt(i, matrix);
      return { i, at: new THREE.Vector3().setFromMatrixPosition(matrix), r: size * scale.setFromMatrixScale(matrix).y, far: 0 };
    });
    mesh.computeBoundingSphere();
    const set = { mesh, rows, things, beyond, reach, total, chosen: total };
    // The shadows are drawn seldom and stay: they need everyone.
    mesh.onBeforeShadow = () => { mesh.count = total; };
    mesh.onAfterShadow = () => { mesh.count = set.chosen; };
    sets.push(set);
    stale = true;
  }

  function choose({ rows, things, ...set }, height) {
    const seen = [], rest = [], [beyond, reach] = [set.beyond, set.reach].map((far) => alongGround(far, height ?? 0));
    for (const thing of things) {
      thing.far = Math.hypot(thing.at.x - seenFrom.x, thing.at.z - seenFrom.z);
      ball.center.copy(thing.at);
      ball.radius = thing.r + thing.far * MARGIN;
      (thing.far >= beyond && thing.far < reach && (height != null || frustum.intersectsSphere(ball)) ? seen : rest).push(thing);
    }
    seen.sort((a, b) => a.far - b.far);
    for (const { attribute, first } of rows) {
      const n = attribute.itemSize;
      [...seen, ...rest].forEach(({ i }, to) => { for (let k = 0; k < n; k++) attribute.array[to * n + k] = first[i * n + k]; });
      attribute.needsUpdate = true;
    }
    return seen.length;
  }

  return {
    add,
    // Returns where the visitor stood when the choice was made.
    see(camera) {
      camera.updateMatrixWorld();
      camera.getWorldDirection(way);
      if (!stale && seenFrom.distanceTo(camera.position) < STEP && facing.dot(way) > TURN) return seenFrom;
      stale = false;
      camera.getWorldPosition(seenFrom);
      facing.copy(way);
      frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const set of sets) set.mesh.count = set.chosen = choose(set);
      return seenFrom;
    },
    around(place) {
      seenFrom.copy(place);
      for (const set of sets) set.mesh.count = set.chosen = choose(set, place.y);
    },
    // Everything is drawn again.
    all() {
      stale = true;
      for (const set of sets) set.mesh.count = set.chosen = set.total;
    },
  };
}
