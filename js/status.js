// Whether a home is still free. There is no list of sales yet, so the states are drawn by lot, always the same for the
// same home. A booking made by the visitor is kept on the device.
import { sides, unitFloors } from './data/project.js?v=419f967728';

const KEY = 'neo-city-bookings';
const SOLD = 0.32, BOOKED = 0.44;

export const STATUS = { free: 'Свободно', booked: 'Бронь', sold: 'Продано' };

export const unitId = (b, { id, mirrored }, floor) => `${b.id}/${id}/${floor}/${mirrored ? 1 : 0}`;

const bookings = () => JSON.parse(localStorage.getItem(KEY) ?? '[]');
export const bookedHere = (id) => bookings().includes(id);
export function setBooking(id, on) {
  const others = bookings().filter((x) => x !== id);
  localStorage.setItem(KEY, JSON.stringify(on ? [...others, id] : others));
}

// A number from 0 to 1 that belongs to the text.
function lot(text) {
  let n = 2166136261;
  for (const c of text) n = Math.imul(n ^ c.codePointAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 15), 2246822507);
  n = Math.imul(n ^ (n >>> 13), 3266489909);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

export function statusOf(id) {
  if (bookedHere(id)) return 'booked';
  const drawn = lot(id);
  return drawn < SOLD ? 'sold' : drawn < BOOKED ? 'booked' : 'free';
}

// The ids of all homes in a house, or only those on one storey or of one type.
export function unitsOf(b, { floor = null, type = null } = {}) {
  const floors = floor ? [floor] : Array.from({ length: unitFloors(b) }, (_, i) => b.first + i);
  return floors.flatMap((f) => b.layout.types.filter(({ id }) => !type || id === type)
    .flatMap(({ id }) => sides(b).map((mirrored) => unitId(b, { id, mirrored }, f))));
}

// What the visitor picked is not a booking until the sales office has made it one.
export const statusName = (id) => (bookedHere(id) ? 'Ваш выбор' : STATUS[statusOf(id)]);

export function countStatuses(ids) {
  const counts = { free: 0, booked: 0, sold: 0 };
  for (const id of ids) counts[statusOf(id)]++;
  return counts;
}
