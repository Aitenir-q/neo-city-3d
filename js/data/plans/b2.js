import { rect as r } from '../geom.js?v=f8f2170ace';
import { HOUSE_2 } from './cores.js?v=f8f2170ace';

// Traced from PDF page 84. Coordinates are master drawing preview pixels; the floor is not mirrored.
const TOP = 454, BOTTOM = 865, UPPER = 633, LOWER = 680, LEFT = 334.5, RIGHT = 1289;

// How far the recesses in front of the doors reach into the offices.
const RECESS = { upper: UPPER - 613, lower: 700.5 - LOWER };
// Columns by the window and by the corridor: half their width and how far they reach in from the line of the wall. The
// larger ones by the window go on as a short piece of thick wall, the stem.
const SMALL = { half: 8.7, deep: 18.7 }, LARGE = { half: 20.5, deep: 14.8 }, STEM = { half: 6.4, deep: 62.5 }, INNER = { half: 8.8, deep: 23 };
const SMALL_AT = [368.3, 1256.2], LARGE_AT = { upper: [516.8, 675.3, 834, 992.5, 1151], lower: [516.8, 1151] };

// A through-room with desks along both side walls, the window opposite the door. The door stands back from the corridor
// in a recess that begins at the line `recess` and ends at the nearer side wall.
function office(id, area, x0, x1, door, recess, side) {
  const upper = side === 'upper';
  const [y0, y1] = upper ? [TOP, UPPER] : [LOWER, BOTTOM];
  const [windowWall, doorWall] = upper ? [y0, y1] : [y1, y0], inward = upper ? 1 : -1;
  const largeAt = LARGE_AT[side], doorLine = doorWall - inward * RECESS[side];
  const doorOnLeft = (door[0] + door[1]) / 2 < (x0 + x1) / 2;
  const band = (from, to) => [windowWall + inward * from, windowWall + inward * to].sort((a, b) => a - b);

  // Of a column in the line of a side wall each office has its half.
  const columns = [];
  const column = (at, { half }, from, to) => {
    const [a, b] = [Math.max(x0, at - half), Math.min(x1, at + half)], [c, d] = band(from, to);
    if (b - a > 1) columns.push([a, c, b, d]);
  };
  const depth = y1 - y0;
  for (const at of SMALL_AT) column(at, SMALL, 0, SMALL.deep);
  for (const at of largeAt) {
    column(at, LARGE, 0, LARGE.deep);
    column(at, STEM, LARGE.deep, STEM.deep);
  }
  const windows = [];
  let from = x0 + 9;
  for (const [a, , b] of columns.filter((c) => c[upper ? 1 : 3] === windowWall).sort((p, q) => p[0] - q[0])) {
    if (a > from) windows.push([from, windowWall, a, windowWall]);
    from = Math.max(from, b);
  }
  if (x1 - 9 > from) windows.push([from, windowWall, x1 - 9, windowWall]);
  for (const at of [...SMALL_AT, ...largeAt]) {
    // Beside a door the column stands in the recess, not in the room.
    const recessed = doorOnLeft ? at < recess : at > recess;
    column(at, INNER, depth - (recessed ? RECESS[side] : INNER.deep), depth);
  }

  const furniture = [];
  for (const [near, far] of [[20, 50], [68, 98]]) {
    const [a, b] = band(near, far);
    const stem = (wall) => (near < STEM.deep && largeAt.find((at) => Math.abs(at - wall) < 3)) || null;
    const left = stem(x0) ? stem(x0) + STEM.half + 1 : x0 + 3, right = stem(x1) ? stem(x1) - STEM.half - 1 : x1 - 3;
    furniture.push(['desk', left, a, left + 24, b, 'e'], ['desk', right - 24, a, right, b, 'w']);
  }
  // Away from the door, but not in front of the glass of an outer wall.
  const onRight = x1 !== RIGHT && (doorOnLeft || x0 === LEFT);
  const [a, b] = band(114, 148);
  furniture.push(onRight ? ['wardrobe', x1 - 12, a, x1 - 3, b, 'w'] : ['wardrobe', x0 + 3, a, x0 + 12, b, 'e']);
  if (x1 - x0 > 110) {
    const [c, d] = band(30, 100);
    const middle = (x0 + x1) / 2;
    furniture.push(['table', middle - 13, c, middle + 13, d]);
  }
  if (x0 === LEFT || x1 === RIGHT) {
    const edge = x0 === LEFT ? LEFT : RIGHT;
    windows.push([edge, y0 + 28, edge, y1 - 28]);
  }
  const outline = doorOnLeft
    ? [x0, windowWall, x1, windowWall, x1, doorWall, recess, doorWall, recess, doorLine, x0, doorLine]
    : [x0, windowWall, x1, windowWall, x1, doorLine, recess, doorLine, recess, doorWall, x0, doorWall];
  return {
    id, area,
    rooms: [['office', area, outline]],
    entry: [[door[0], doorLine, door[1], doorLine]],
    doors: [], windows, columns, furniture,
  };
}

const toilets = (x0, x1, from, count) => Array.from({ length: count }, (_, i) => ['toilet', x0, from + i * 18, x1, from + i * 18 + 13, 'w']);

export default {
  ppm: 19.84,
  origin: [LEFT, TOP],
  mirror: false,
  types: [
    office('1', 40.28, LEFT, 437, [409.5, 433], 405.2, 'upper'),
    office('2', 30.72, 437, 515.5, [442, 465.5], 470.3, 'upper'),
    office('3', 30.72, 515.5, 595.5, [568.5, 592], 563.7, 'upper'),
    office('4', 30.72, 595.5, 676, [600.8, 624.5], 629, 'upper'),
    office('5', 30.72, 676, 755, [727, 750.3], 722.1, 'upper'),
    office('6', 30.72, 755, 834, [759.5, 783], 788, 'upper'),
    office('7', 30.72, 834, 912.5, [885.3, 908.8], 880.8, 'upper'),
    office('8', 30.72, 912.5, 991.5, [917.8, 941.3], 946.1, 'upper'),
    office('12', 54.75, 1150, RIGHT, [1163, 1186.5], 1190.8, 'upper'),
    office('14', 41.75, LEFT, 437, [409.5, 433], 405.2, 'lower'),
    office('15', 31.86, 437, 516.5, [442, 465.5], 470.3, 'lower'),
    office('16', 31.86, 516.5, 596.5, [568.5, 592], 563.7, 'lower'),
    office('20', 31.60, 997.5, 1073.5, [1005, 1028.5], 1032.7, 'lower'),
    office('21', 31.81, 1073.5, 1150, [1115.5, 1139], 1111.2, 'lower'),
    office('22', 56.76, 1150, RIGHT, [1163, 1186.5], 1190.8, 'lower'),
  ],
  // Shared parts of the storey: shown on the floor view, not selectable.
  common: {
    id: 'common', area: 63.58,
    rooms: [
      ['bath', 29.66, [991.5, TOP, 1074, TOP, 1074, 580.5, 1049, 580.5, 1049, UPPER, 991.5, UPPER]],
      ['bath', 28.42, [1074, TOP, 1150, TOP, 1150, UPPER, 1095, UPPER, 1095, 580.5, 1074, 580.5]],
      ['bath', 5.50, r(1049, 580.5, 1095, UPPER)],
    ],
    entry: [],
    doors: [[1062, UPPER, 1084, UPPER]],
    open: [[998, UPPER, 1043, UPPER], [1100, UPPER, 1145, UPPER]],
    windows: [[1000, TOP, 1066, TOP], [1082, TOP, 1142, TOP]],
    furniture: [
      ...toilets(1050, 1072, 466, 6), ...toilets(1124, 1147, 466, 4),
      ['sink', 1037, 590, 1048, 628, 'w'], ['sink', 1096, 590, 1107, 628, 'e'],
    ],
  },
  core: HOUSE_2,
};
