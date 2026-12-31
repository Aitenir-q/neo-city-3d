// A shape as it is seen from afar, with a fraction of its corners.
import * as THREE from 'three';

// All corners of one kind within the same cube of side `cell` become one in their middle. `kindOf` gives the kind of a
// corner by its number: 0 to 15. Kinds that lie on one skin and must not come apart have the same `skinOf`.
export function coarser(geometry, cell, kindOf, skinOf = kindOf) {
  const { position } = geometry.attributes;
  geometry.computeBoundingBox();
  const low = geometry.boundingBox.min.toArray();
  function gather(sortOf, wanted) {
    const cells = new Map(), counts = [];
    const sums = Object.entries(geometry.attributes).filter(([name, a]) => !a.isInstancedBufferAttribute && wanted(name))
      .map(([name, attribute]) => ({ name, attribute, width: attribute.itemSize, list: [] }));
    const at = Uint32Array.from({ length: position.count }, (_, i) => {
      const [x, y, z] = low.map((from, k) => Math.floor((position.getComponent(i, k) - from) / cell));
      const key = sortOf(i) + 16 * (x + 4096 * (y + 4096 * z));
      if (!cells.has(key)) {
        cells.set(key, counts.push(0) - 1);
        for (const { width, list } of sums) for (let k = 0; k < width; k++) list.push(0);
      }
      const one = cells.get(key);
      counts[one]++;
      for (const { attribute, width, list } of sums) for (let k = 0; k < width; k++) list[one * width + k] += attribute.getComponent(i, k);
      return one;
    });
    return { at, count: counts.length, means: sums.map(({ name, width, list }) => ({ name, width, list: list.map((v, i) => v / counts[Math.floor(i / width)]) })) };
  }
  const lies = (name) => name === 'position' || name === 'normal';
  const skin = gather(skinOf, lies), kinds = gather(kindOf, (name) => !lies(name)), { at } = kinds;
  const plain = new THREE.BufferGeometry(), index = [];
  for (const { name, width, list } of kinds.means) plain.setAttribute(name, new THREE.Float32BufferAttribute(list, width));
  for (const { name, list } of skin.means) {
    const own = new Float32Array(kinds.count * 3);
    at.forEach((one, i) => { for (let k = 0; k < 3; k++) own[one * 3 + k] = list[skin.at[i] * 3 + k]; });
    plain.setAttribute(name, new THREE.BufferAttribute(own, 3));
  }
  for (let t = 0; t < geometry.index.count; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at[geometry.index.getX(t + k)]);
    if (a !== b && b !== c && c !== a) index.push(a, b, c);
  }
  plain.setIndex(index);
  return plain;
}
