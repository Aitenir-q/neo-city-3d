import { BUILDINGS, apartment, building, isOffice, typeList } from '../data/project.js?v=f8f2170ace';
import { favorites } from '../favorites.js?v=f8f2170ace';
import { schematic } from '../schematic.js?v=f8f2170ace';
import { statusName, statusOf, unitsOf } from '../status.js?v=f8f2170ace';
import { area, h, plural, unitName } from '../ui.js?v=f8f2170ace';

const BANDS = [
  ['any', 'Любая', 0, Infinity],
  ['s', 'до 50', 0, 50],
  ['m', '50–70', 50, 70],
  ['l', '70–90', 70, 90],
  ['xl', 'от 90', 90, Infinity],
];
const state = { bedrooms: 0, band: 'any', building: 0 };

const card = (flat, href, lines) => h('li', null, h('a', { class: 'card', href },
  schematic(flat),
  h('strong', null, `${area(flat.area)} м²`),
  lines.map((text) => h('span', null, text))));

export function searchScreen(root) {
  const housing = BUILDINGS.filter((b) => !isOffice(b));
  const all = housing.flatMap(typeList);
  const results = h('ul', { class: 'cards' });
  const count = h('p', { class: 'count' });

  function group(label, key, options) {
    const buttons = options.map(([value, text]) => h('button', {
      class: state[key] === value ? 'seg on' : 'seg',
      onclick: (e) => {
        state[key] = value;
        e.currentTarget.parentElement.querySelectorAll('.seg').forEach((el) => el.classList.toggle('on', el === e.currentTarget));
        refresh();
      },
    }, text));
    return h('div', { class: 'filter' }, h('span', null, label), h('div', { class: 'segmented' }, buttons));
  }

  function refresh() {
    const [, , from, to] = BANDS.find((x) => x[0] === state.band);
    const found = all
      .filter((t) => !state.bedrooms || t.bedrooms === state.bedrooms)
      .filter((t) => t.area >= from && t.area < to)
      .filter((t) => !state.building || t.building.id === state.building)
      .sort((p, q) => p.area - q.area);
    count.textContent = found.length
      ? `${found.length} ${plural(found.length, 'планировка', 'планировки', 'планировок')}`
      : 'Таких планировок нет. Измените один из фильтров.';
    results.replaceChildren(...found.map((t) => {
      const units = unitsOf(t.building, { type: t.id }), free = units.filter((id) => statusOf(id) === 'free');
      // A card leads to one that can still be had, about halfway up.
      return card(t, `#/a/${free[free.length >> 1] ?? units[units.length >> 1]}`, [
        `Дом ${t.building.id}, тип ${t.id}`, `Свободно ${free.length} из ${units.length}`,
        `Спален: ${t.bedrooms}. Этажи ${t.building.first}–${t.building.floors}`,
      ]);
    }));
  }

  root.append(
    h('header', { class: 'page-head' }, h('h1', null, 'Выбрать квартиру'), count),
    h('div', { class: 'filters' },
      group('Спальни', 'bedrooms', [[0, 'Любое'], [1, '1'], [2, '2'], [3, '3']]),
      group('Площадь, м²', 'band', BANDS.map(([key, text]) => [key, text])),
      group('Дом', 'building', [[0, 'Все'], ...housing.map((b) => [b.id, String(b.id)])])),
    h('p', { class: 'note' }, 'Статусы квартир показаны условно. Точное наличие уточняйте в отделе продаж.'),
    results,
  );
  refresh();
}

export function favoritesScreen(root) {
  const list = favorites().map((id) => {
    const [buildingId, type, floor, mirrored] = id.split('/');
    const b = building(buildingId);
    const flat = apartment(b.id, type, mirrored === '1');
    return card(flat, `#/a/${id}`, [`Дом ${b.id}, этаж ${floor}`, statusName(id), isOffice(b) ? unitName(b, type) : `Тип ${type}, спален: ${flat.bedrooms}`]);
  });
  root.append(
    h('header', { class: 'page-head' }, h('h1', null, 'Избранное')),
    list.length ? h('ul', { class: 'cards' }, list)
      : h('p', { class: 'note' }, 'Здесь появятся квартиры, отмеченные сердцем.'),
  );
}
