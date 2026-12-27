const KEY = 'neo-city-favorites';

export const favorites = () => JSON.parse(localStorage.getItem(KEY) ?? '[]');
export const isFavorite = (id) => favorites().includes(id);

export function toggleFavorite(id) {
  const list = favorites();
  const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  localStorage.setItem(KEY, JSON.stringify(next));
}
