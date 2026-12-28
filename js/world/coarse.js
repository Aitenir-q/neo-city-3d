// A shape as it is seen from afar, with a fraction of its corners.
import * as THREE from 'three';

// All corners of one kind within the same cube of side `cell` become one in their middle. `kindOf` gives the kind of a
// corner by its number: 0 to 15.
export function coarser(geometry, cell, kindOf) {
  const { position } = geometry.attributes, cells = new Map(), counts = [];
  const sums = Object.entries(geometry.attributes).filter(([, a]) => !a.isInstancedBufferAttribute)
    .map(([name, attribute]) => ({ name, attribute, width: attribute.itemSize, list: [] }));
  geometry.computeBoundingBox();
  const low = geometry.boundingBox.min.toArray();
  const at = Uint32Array.from({ length: position.count }, (_, i) => {
    const [x, y, z] = low.map((from, k) => Math.floor((position.getComponent(i, k) - from) / cell));
    const key = kindOf(i) + 16 * (x + 4096 * (y + 4096 * z));
    if (!cells.has(key)) {
      cells.set(key, counts.push(0) - 1);
      for (const { width, list } of sums) for (let k = 0; k < width; k++) list.push(0);
    }
    const one = cells.get(key);
    counts[one]++;
    for (const { attribute, width, list } of sums) for (let k = 0; k < width; k++) list[one * width + k] += attribute.getComponent(i, k);
    return one;
  });
  const plain = new THREE.BufferGeometry(), index = [];
  for (const { name, width, list } of sums) plain.setAttribute(name, new THREE.Float32BufferAttribute(list.map((v, i) => v / counts[Math.floor(i / width)]), width));
  for (let t = 0; t < geometry.index.count; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at[geometry.index.getX(t + k)]);
    if (a !== b && b !== c && c !== a) index.push(a, b, c);
  }
  plain.setIndex(index);
  return plain;
}
