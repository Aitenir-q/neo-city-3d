// The name of the complex on the roof line of the office tower, as in the developer's renders: solid letters beside an
// emblem of three towers. Drawn as outlines, so it needs no font and stays sharp from any distance.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Each letter is [width, outline, hole], in units of which a letter is seven high.
const LETTERS = {
  N: [5, [0, 0, 0, 7, 1.4, 7, 3.6, 2.6, 3.6, 7, 5, 7, 5, 0, 3.6, 0, 1.4, 4.4, 1.4, 0]],
  E: [4.4, [0, 0, 0, 7, 4.4, 7, 4.4, 5.7, 1.4, 5.7, 1.4, 4.15, 4, 4.15, 4, 2.85, 1.4, 2.85, 1.4, 1.3, 4.4, 1.3, 4.4, 0]],
  O: [5.2, [1.3, 0, 0, 1.3, 0, 5.7, 1.3, 7, 3.9, 7, 5.2, 5.7, 5.2, 1.3, 3.9, 0],
    [1.9, 1.3, 1.4, 1.8, 1.4, 5.2, 1.9, 5.7, 3.3, 5.7, 3.8, 5.2, 3.8, 1.8, 3.3, 1.3]],
  C: [5, [1.3, 0, 0, 1.3, 0, 5.7, 1.3, 7, 3.7, 7, 5, 5.7, 5, 4.6, 3.6, 4.6, 3.6, 5.2, 3.1, 5.7, 1.9, 5.7, 1.4, 5.2, 1.4, 1.8,
    1.9, 1.3, 3.1, 1.3, 3.6, 1.8, 3.6, 2.4, 5, 2.4, 5, 1.3, 3.7, 0]],
  I: [1.4, [0, 0, 0, 7, 1.4, 7, 1.4, 0]],
  T: [5, [1.8, 0, 1.8, 5.7, 0, 5.7, 0, 7, 5, 7, 5, 5.7, 3.2, 5.7, 3.2, 0]],
  Y: [5, [1.8, 0, 1.8, 2.8, 0, 7, 1.5, 7, 2.5, 4.3, 3.5, 7, 5, 7, 3.2, 2.8, 3.2, 0]],
};
const EMBLEM = [
  [[0, 0, 0, 9, 3.4, 10.4, 3.4, 0], [1.1, 1.2, 1.1, 8.2, 2.3, 8.7, 2.3, 1.2]],
  [[4, 0, 4, 12.8, 6, 15.4, 8, 12.8, 8, 0], [5.3, 1.2, 5.3, 12.2, 6, 13.1, 6.7, 12.2, 6.7, 1.2]],
  [[8.6, 0, 8.6, 12, 12, 9.4, 12, 0], [9.7, 1.2, 9.7, 9.9, 10.9, 9, 10.9, 1.2]],
];
const TEXT_FROM = 13.6, WIDTH = 32.4;

const points = (flat, x, y) => Array.from({ length: flat.length / 2 }, (_, i) => new THREE.Vector2(flat[i * 2] + x, flat[i * 2 + 1] + y));

function solid(outline, hole, x, y) {
  const shape = new THREE.Shape(points(outline, x, y));
  if (hole) shape.holes.push(new THREE.Path(points(hole, x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
}

// The lower left corner lies at the origin and the letters stand out towards +z.
export function signGeometry(width, deep) {
  const parts = EMBLEM.map(([outline, hole]) => solid(outline, hole, 0, 0));
  [['NEO', 8.4, 1.1], ['CITY', 0, 0.8]].forEach(([word, y, gap]) => {
    let x = TEXT_FROM;
    for (const letter of word) {
      const [wide, outline, hole] = LETTERS[letter];
      parts.push(solid(outline, hole, x, y));
      x += wide + gap;
    }
  });
  return mergeGeometries(parts).scale(width / WIDTH, width / WIDTH, deep);
}
