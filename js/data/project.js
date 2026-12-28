import b1 from './plans/b1.js?v=d78660e356';
import b2 from './plans/b2.js?v=d78660e356';
import b3 from './plans/b3.js?v=d78660e356';
import b4 from './plans/b4.js?v=d78660e356';
import b5 from './plans/b5.js?v=d78660e356';
import b7 from './plans/b7.js?v=d78660e356';

export const ROOM_NAMES = {
  living: 'Гостиная с кухней',
  kitchen: 'Кухня-столовая',
  bedroom: 'Спальня',
  hall: 'Прихожая',
  bath: 'Санузел',
  storage: 'Кладовая',
  wardrobe: 'Гардеробная',
  balcony: 'Балкон',
  office: 'Офис',
  stair: 'Лестница',
  lift: 'Лифтовой холл',
};

// Positions are in master plan preview pixels (PDF page 15 at 2000 px width); heights are in metres. The two office
// towers mirror each other: `inner` is the end, along the plan width, that looks at the other one.
export const MASTERPLAN = { pxPerMetre: 4.27, centre: [1100, 850] };

export const BUILDINGS = [
  {
    id: 1, title: 'Дом 1', use: 'Апартаменты', floors: 26, first: 3, height: 97.9,
    levels: [5.2, 3.9], typical: 3.7, span: [47, 19.7], size: [48, 20.7], at: [783.5, 609], angle: 4.2,
    inner: 1, layout: b1,
  },
  {
    id: 2, title: 'Дом 2', use: 'Офисы', floors: 25, first: 3, height: 98.8,
    levels: [5.2, 3.9], typical: 3.9, span: [48, 20.7], size: [48, 20.7], at: [756, 899], angle: 4.2,
    inner: -1, sign: true, layout: b2,
  },
  {
    id: 3, title: 'Дом 3', use: 'Жилой дом', floors: 26, first: 3, height: 88.3,
    levels: [5.2, 3.9], typical: 3.3, span: [25.8, 34.8], size: [26.8, 35.8], at: [1025, 595], angle: 4.2,
    layout: b3,
  },
  {
    id: 4, title: 'Дом 4', use: 'Жилой дом', floors: 26, first: 3, height: 88.3,
    levels: [5.2, 3.9], typical: 3.3, span: [25.8, 34.8], size: [26.8, 35.8], at: [984, 1019.5], angle: 16,
    layout: b4,
  },
  {
    id: 5, title: 'Дом 5', use: 'Жилой дом', floors: 26, first: 2, height: 86.4,
    levels: [3.9], typical: 3.3, span: [25.8, 34.8], size: [26.8, 35.8], at: [1206, 908.5], angle: 14.7,
    layout: b5,
  },
  {
    id: 6, title: 'Дом 6', use: 'Жилой дом', floors: 26, first: 3, height: 88.3,
    levels: [5.2, 3.9], typical: 3.3, span: [25.8, 34.8], size: [26.8, 35.8], at: [1327.5, 1103], angle: 14.9,
    layout: b4,
  },
  {
    id: 7, title: 'Дом 7', use: 'Жилой дом', floors: 26, first: 2, height: 86.4,
    levels: [3.9], typical: 3.3, span: [25.8, 34.8], size: [26.8, 35.8], at: [1520, 978.5], angle: 14.2,
    layout: b7,
  },
];

export const building = (id) => BUILDINGS.find((b) => b.id === Number(id));

export function floorElevation(b, floor) {
  let height = 0;
  for (let f = 1; f < floor; f++) height += b.levels[f - 1] ?? b.typical;
  return height;
}

function toMetres(layout, flat) {
  const [ox, oy] = layout.origin;
  return flat.map((v, i) => (v - (i % 2 ? oy : ox)) / layout.ppm);
}

export function polygonArea(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i += 2) {
    const j = (i + 2) % points.length;
    sum += points[i] * points[j + 1] - points[j] * points[i + 1];
  }
  return Math.abs(sum) / 2;
}

// Which of the three collections of furniture (collections.js) a flat is shown with. Neighbours on a storey differ, and
// houses with the same layouts share them along with the light worked out for them (baked.js).
const collectionOf = (layout, type) => (BUILDINGS.findIndex((b) => b.layout === layout) + layout.types.indexOf(type) + 3) % 3;

const cache = new Map();

// Geometry of an apartment or office in metres. Residential layouts are traced on the left half
// of each floor; the right half is its mirror image.
export function apartment(buildingId, typeId, mirrored = false) {
  const key = `${buildingId}/${typeId}/${mirrored}`;
  if (cache.has(key)) return cache.get(key);
  const b = building(buildingId);
  const type = typeId === 'common' ? b.layout.common : b.layout.types.find((t) => t.id === typeId);
  const width = b.span[0];
  const flipX = (x) => (mirrored ? width - x : x);
  const convert = (flat) => toMetres(b.layout, flat).map((v, i) => (i % 2 ? v : flipX(v)));
  const flipFace = { e: 'w', w: 'e', n: 'n', s: 's' };

  const counters = {};
  const rooms = type.rooms.map(([kind, area, flat]) => {
    counters[kind] = (counters[kind] ?? 0) + 1;
    return { kind, area, poly: convert(flat), n: counters[kind] };
  });
  for (const room of rooms) {
    room.name = ROOM_NAMES[room.kind] + (counters[room.kind] > 1 ? ` ${room.n}` : '');
  }

  const furniture = type.furniture.map(([kind, x0, y0, x1, y1, face]) => {
    const [ax, ay, bx, by] = convert([x0, y0, x1, y1]);
    return {
      kind, x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by),
      face: face && (mirrored ? flipFace[face] : face),
    };
  });

  const result = {
    id: type.id, area: type.area, building: b, mirrored, rooms, furniture,
    entry: type.entry.map(convert),
    doors: type.doors.map(convert),
    open: (type.open ?? []).map(convert),
    glass: (type.glass ?? []).map(convert),
    windows: type.windows.map(convert),
    bedrooms: type.rooms.filter(([kind]) => kind === 'bedroom').length,
    set: collectionOf(b.layout, type),
  };
  cache.set(key, result);
  return result;
}

export const typeList = (b) => b.layout.types.map((t) => apartment(b.id, t.id));

export const isOffice = (b) => b.use === 'Офисы';

// Which halves of a storey exist: the traced one and, for housing, its mirror image.
export const sides = (b) => (b.layout.mirror === false ? [false] : [false, true]);

export const unitFloors = (b) => b.floors - b.first + 1;

export const unitsPerFloor = (b) => b.layout.types.length * sides(b).length;

export const shaftPolygons = (b) => (b.layout.shafts ?? []).map((flat) => toMetres(b.layout, flat));
