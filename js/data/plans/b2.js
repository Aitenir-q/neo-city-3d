import { rect as r } from '../geom.js?v=a3d909a916';

// Traced from PDF page 84. Coordinates are master drawing preview pixels; the floor is not mirrored.
const TOP = 454, BOTTOM = 865, UPPER = 633, LOWER = 680, LEFT = 334.5, RIGHT = 1289;

// A through-room with desks along both side walls, the window opposite the door.
function office(id, area, x0, x1, door, side) {
  const upper = side === 'upper';
  const [y0, y1] = upper ? [TOP, UPPER] : [LOWER, BOTTOM];
  const windowWall = upper ? y0 : y1, inward = upper ? 1 : -1;
  const band = (from, to) => [windowWall + inward * from, windowWall + inward * to].sort((a, b) => a - b);
  const furniture = [];
  for (const [from, to] of [[12, 42], [66, 96]]) {
    const [a, b] = band(from, to);
    furniture.push(['desk', x0 + 3, a, x0 + 27, b, 'e'], ['desk', x1 - 27, a, x1 - 3, b, 'w']);
  }
  const doorOnLeft = (door[0] + door[1]) / 2 < (x0 + x1) / 2;
  const [a, b] = band(114, 148);
  furniture.push(doorOnLeft ? ['wardrobe', x1 - 12, a, x1 - 3, b, 'w'] : ['wardrobe', x0 + 3, a, x0 + 12, b, 'e']);
  if (x1 - x0 > 110) {
    const [c, d] = band(30, 100);
    const middle = (x0 + x1) / 2;
    furniture.push(['table', middle - 13, c, middle + 13, d]);
  }
  const windows = [[x0 + 9, windowWall, x1 - 9, windowWall]];
  if (x0 === LEFT || x1 === RIGHT) {
    const edge = x0 === LEFT ? LEFT : RIGHT;
    windows.push([edge, y0 + 28, edge, y1 - 28]);
  }
  const doorWall = upper ? UPPER : LOWER;
  return {
    id, area,
    rooms: [['office', area, r(x0, y0, x1, y1)]],
    entry: [[door[0], doorWall, door[1], doorWall]],
    doors: [], windows, furniture,
  };
}

const toilets = (x0, x1, from, count) => Array.from({ length: count }, (_, i) => ['toilet', x0, from + i * 18, x1, from + i * 18 + 13, 'w']);

export default {
  ppm: 19.84,
  origin: [LEFT, TOP],
  mirror: false,
  types: [
    office('1', 40.28, LEFT, 437, [408.5, 436], 'upper'),
    office('2', 30.72, 437, 515.5, [439, 466], 'upper'),
    office('3', 30.72, 515.5, 595.5, [567, 594], 'upper'),
    office('4', 30.72, 595.5, 676, [598, 625], 'upper'),
    office('5', 30.72, 676, 755, [726, 753], 'upper'),
    office('6', 30.72, 755, 834, [757, 783], 'upper'),
    office('7', 30.72, 834, 912.5, [884, 911], 'upper'),
    office('8', 30.72, 912.5, 991.5, [914, 941], 'upper'),
    office('12', 54.75, 1150, RIGHT, [1159, 1187], 'upper'),
    office('14', 41.75, LEFT, 437, [408, 436], 'lower'),
    office('15', 31.86, 437, 516.5, [439, 466], 'lower'),
    office('16', 31.86, 516.5, 596.5, [566, 594], 'lower'),
    office('20', 31.60, 997.5, 1073.5, [1003, 1030], 'lower'),
    office('21', 31.81, 1073.5, 1150, [1114, 1141], 'lower'),
    office('22', 56.76, 1150, RIGHT, [1161, 1188], 'lower'),
  ],
  // Shared parts of the storey: shown on the floor view, not selectable.
  common: {
    id: 'common', area: 306.42,
    rooms: [
      ['hall', 128.27, r(LEFT, UPPER, RIGHT, LOWER)],
      ['bath', 29.66, [991.5, TOP, 1074, TOP, 1074, 580.5, 1049, 580.5, 1049, UPPER, 991.5, UPPER]],
      ['bath', 28.42, [1074, TOP, 1150, TOP, 1150, UPPER, 1095, UPPER, 1095, 580.5, 1074, 580.5]],
      ['bath', 5.50, r(1049, 580.5, 1095, UPPER)],
      ['stair', 29.22, r(596.5, LOWER, 666, BOTTOM)],
      ['lift', 33.48, r(732.5, LOWER, 805, BOTTOM)],
      ['stair', 51.87, r(871.5, LOWER, 997.5, BOTTOM)],
    ],
    entry: [],
    doors: [[1062, UPPER, 1084, UPPER], [610, LOWER, 642, LOWER], [891, LOWER, 923, LOWER]],
    open: [[998, UPPER, 1043, UPPER], [1100, UPPER, 1145, UPPER], [734, LOWER, 803, LOWER]],
    windows: [[LEFT, 640, LEFT, 674], [RIGHT, 640, RIGHT, 674]],
    furniture: [
      ...toilets(1050, 1072, 466, 6), ...toilets(1124, 1147, 466, 4),
      ['sink', 1037, 590, 1048, 628, 'w'], ['sink', 1096, 590, 1107, 628, 'e'],
      ['stairs', 603, 762, 660, 852], ['stairs', 935, 710, 990, 805],
    ],
  },
  // Lift shafts.
  shafts: [r(666, LOWER, 732.5, BOTTOM), r(805, LOWER, 871.5, 832)],
};
