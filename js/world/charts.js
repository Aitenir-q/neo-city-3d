// How the surfaces of a flat are laid out in the picture that holds its light (baked.js). The app and the program
// that works the light out (bake-light.html) both go through this file, so that both number the surfaces alike.
import * as THREE from 'three';

// The two directions in which a surface is laid out flat, by the axis it faces: x, y or z.
const FLAT = [[2, 1], [0, 2], [0, 1]];

// Glass, and what only casts a shadow, wears no light.
const bare = (o) => o.material.transparent || o.material.isMeshBasicMaterial;

// Every mesh of the flat in a fixed order with its charts, in the coordinates of `holder`. A furniture model, or a mesh
// marked as `unfolded`, is one chart, its own texture coordinates being used; anything else gets one for each of the
// six ways its faces look.
export function surfacesOf(holder) {
  holder.updateMatrixWorld(true);
  const inverse = holder.matrixWorld.clone().invert();
  const surfaces = [];
  let count = 0;
  holder.traverse((mesh) => {
    if (!mesh.isMesh || bare(mesh)) return;
    const matrix = inverse.clone().multiply(mesh.matrixWorld);
    if (mesh.userData.shared || mesh.userData.unfolded) {
      surfaces.push({ mesh, matrix, model: true, first: count++, charts: [null] });
      return;
    }
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geometry.applyMatrix4(matrix);
    const p = geometry.attributes.position.array, triangles = p.length / 9;
    const known = new Map(), charts = [], chartOf = new Uint16Array(triangles);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t < triangles; t++) {
      a.fromArray(p, t * 9);
      b.fromArray(p, t * 9 + 3).sub(a);
      c.fromArray(p, t * 9 + 6).sub(a);
      const normal = b.cross(c).toArray(), sizes = normal.map(Math.abs);
      const axis = sizes[1] >= sizes[0] && sizes[1] >= sizes[2] ? 1 : sizes[0] >= sizes[2] ? 0 : 2;
      const key = axis * 2 + (normal[axis] > 0 ? 1 : 0);
      if (!known.has(key)) {
        known.set(key, charts.length);
        charts.push({ flat: FLAT[axis], down: key === 2, low: [Infinity, Infinity], high: [-Infinity, -Infinity] });
      }
      const chart = charts[(chartOf[t] = known.get(key))];
      for (let v = 0; v < 3; v++) {
        for (const i of [0, 1]) {
          const at = p[t * 9 + v * 3 + chart.flat[i]];
          chart.low[i] = Math.min(chart.low[i], at);
          chart.high[i] = Math.max(chart.high[i], at);
        }
      }
    }
    surfaces.push({ mesh, matrix, geometry, charts, chartOf, first: count });
    count += charts.length;
  });
  return { surfaces, count };
}

// The place in the picture, from 0 to 1, of every corner of a surface that is not a furniture model. `rects` holds
// x, y, width and height of each chart in pixels; the outermost pixels lie with their centres on the edges.
export function placeOnPicture({ geometry, charts, chartOf, first }, rects, size) {
  const p = geometry.attributes.position.array, places = new Float32Array((p.length / 3) * 2);
  for (let v = 0; v < p.length / 3; v++) {
    const index = chartOf[Math.floor(v / 3)], { flat, low, high } = charts[index], rect = (first + index) * 4;
    for (const i of [0, 1]) {
      const share = (p[v * 3 + flat[i]] - low[i]) / Math.max(high[i] - low[i], 1e-6);
      places[v * 2 + i] = (rects[rect + i] + 0.5 + share * Math.max(rects[rect + 2 + i] - 1, 0)) / size[i];
    }
  }
  return places;
}
