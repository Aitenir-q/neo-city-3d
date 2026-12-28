// The bottom bar: building tabs, floor grid, flat card and main menu.
import { BUILDINGS, isOffice } from './data/project.js?v=d78660e356';
import { STYLES } from './data/styles.js?v=d78660e356';
import { favorites, isFavorite, toggleFavorite } from './favorites.js?v=d78660e356';
import { icon } from './icons.js?v=d78660e356';
import { STATUS, bookedHere, countStatuses, statusOf, unitId, unitsOf } from './status.js?v=d78660e356';
import { area, h } from './ui.js?v=d78660e356';
import { HOURS } from './world/grade.js?v=d78660e356';

const item = (label, value, kind = '') => h('div', { class: `fact ${kind}` }, h('span', null, label), h('strong', null, value));

// How many homes of the house, or of the storey if one is open, are in each state; the marks explain the plan as well.
function counts(b, floor) {
  const found = countStatuses(unitsOf(b, { floor }));
  return h('div', { class: 'counts' }, Object.entries(STATUS).map(([status, name]) => h('div', { class: `fact ${status}` },
    h('span', null, h('i', { class: 'mark' }), name), h('strong', null, String(found[status])))));
}

function tabs(current, floor, go) {
  return h('div', { class: 'strip tabs' },
    BUILDINGS.map((b) => h('button', { class: b === current ? 'on' : '', onclick: () => go(`#/b/${b.id}`) }, `Дом ${b.id}`)),
    current && counts(current, floor));
}

// The places of the yard walk; choosing one leads straight there.
function placeTabs({ places, place, go }) {
  return h('div', { class: 'strip tabs places' }, places.map(({ name }, i) => h('button', { class: i === place ? 'on' : '', onclick: () => go(`#/y/${i}`) }, name)));
}

function floorGrid(b, selected, go) {
  return h('div', { class: 'strip grid', style: `--columns: ${Math.ceil(b.floors / 2)}` },
    Array.from({ length: b.floors }, (_, i) => i + 1).map((f) => h('button', {
      class: f === selected ? 'on' : '', disabled: f < b.first,
      title: f < b.first ? 'Коммерческие и общие помещения' : `Этаж ${f}`,
      onclick: () => go(`#/f/${b.id}/${f}`),
    }, String(f))));
}

function card({ b, flat, floor, mode, go, onDetails, onBooking, onStyle, style, redraw }) {
  const id = unitId(b, flat, floor), status = statusOf(id), own = bookedHere(id);
  // Floor by floor is one step of the visitor, not many.
  const toFloor = (f) => location.replace(`#/${mode}/${unitId(b, flat, f)}`);
  const saved = isFavorite(id);
  return h('div', { class: 'strip card-bar' },
    item('Дом', String(b.id), 'named'),
    h('div', { class: 'fact floor-step' },
      h('span', null, 'Этаж'),
      h('div', null,
        h('button', { 'aria-label': 'Этаж ниже', disabled: floor <= b.first, onclick: () => toFloor(floor - 1) }, '−'),
        h('strong', null, String(floor)),
        h('button', { 'aria-label': 'Этаж выше', disabled: floor >= b.floors, onclick: () => toFloor(floor + 1) }, '+'))),
    item(isOffice(b) ? 'Офис' : 'Тип', flat.id, 'named'),
    isOffice(b) ? null : item('Спален', String(flat.bedrooms), 'bedrooms'),
    item('Площадь, м²', area(flat.area)),
    h('div', { class: `fact status ${status}` }, h('span', null, 'Статус'), h('strong', null, h('i', { class: 'mark' }), own ? 'Ваша бронь' : STATUS[status])),
    h('div', { class: 'fact styles' },
      h('span', null, `Отделка: ${style.name}`),
      h('div', { class: 'swatches' }, STYLES.map((s) => h('button', {
        class: s.id === style.id ? 'swatch on' : 'swatch', 'aria-label': `Отделка: ${s.name}`, 'aria-pressed': s.id === style.id,
        style: `--a: ${s.swatch[0]}; --b: ${s.swatch[1]}; --c: ${s.swatch[2]}`,
        onclick: () => s.id !== style.id && onStyle(s.id),
      })))),
    h('div', { class: 'actions' },
      h('button', { class: 'book', disabled: status !== 'free' && !own, onclick: () => onBooking(id) }, icon('home'), own ? 'Снять бронь' : 'Забронировать'),
      h('button', { onclick: onDetails }, icon('info'), 'Подробнее')),
    h('button', {
      class: `square heart${saved ? ' on' : ''}`, 'aria-label': saved ? 'Убрать из избранного' : 'В избранное', 'aria-pressed': saved,
      onclick: () => { toggleFavorite(id); redraw(); },
    }, icon('heart', 24)),
    h('button', { class: 'mode', onclick: () => go(`#/${mode === 'a' ? 'w' : 'a'}/${id}`) },
      icon(mode === 'a' ? 'walker' : 'cube', 26), mode === 'a' ? 'Прогулка' : 'Вид сверху'));
}

// What colour the sky has in each hour of the slider, from sunrise to night.
const SKY = [
  '#f1c795', '#d5d8d0', '#aecde2', '#93c1e4', '#80b6e2', '#74afe0', '#6daadd', '#6daadd', '#74afe0', '#80b6e2', '#93c1e4',
  '#aecde2', '#d2d5c6', '#efc182', '#e58f49', '#46698d', '#1d3248',
];
const [FIRST, LAST] = HOURS;
const clock = (hour) => {
  const minutes = Math.round(hour * 12) * 5;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
};

function timeSlider(hour, onTime) {
  const shown = h('strong', null, clock(hour));
  const place = (at) => ((at - FIRST) / (LAST - FIRST)) * 100;
  const cells = SKY.map((colour, i) => `${colour} ${place(FIRST + i)}% ${place(FIRST + i + 1)}%`);
  const numbers = [6, 9, 12, 15, 18, 21].map((at) => h('span', { class: at > 20 ? 'late' : '', style: `left: ${place(at)}%`, 'aria-hidden': 'true' }, String(at)));
  // The number under the handle would be half covered.
  const uncover = (at) => numbers.forEach((number) => { number.hidden = Math.abs(Number(number.textContent) + 0.4 - at) < 0.7; });
  uncover(hour);
  const slider = h('input', {
    type: 'range', min: FIRST, max: LAST, step: 'any', value: hour, 'aria-label': 'Время суток', 'aria-valuetext': clock(hour),
    oninput: () => {
      shown.textContent = clock(slider.valueAsNumber);
      slider.setAttribute('aria-valuetext', shown.textContent);
      uncover(slider.valueAsNumber);
      onTime(slider.valueAsNumber);
    },
    // The arrow keys belong to the walk again once the finger is off.
    onpointerup: () => slider.blur(),
  });
  return h('div', { class: 'strip time' }, shown,
    h('div', { class: 'hours', style: `background-image: linear-gradient(90deg, ${cells.join(', ')})` },
      numbers, slider));
}

export function renderBar(host, state) {
  const { b, floor, mode, go, onRotate, rotating, hour, onTime } = state;
  const menu = [
    ['3d', 'home', 'Генплан'], ['y', 'walker', 'Прогулка'], ['search', 'search', 'Выбрать квартиру'],
    ['favorites', 'heart', `Избранное${favorites().length ? ` (${favorites().length})` : ''}`],
    ['gallery', 'image', 'Галерея'], ['about', 'info', 'О проекте'],
  ];
  const flatMode = mode === 'a' || mode === 'w';
  // On a phone the menu does not fit beside the tabs: it opens as a list above the tools instead.
  const sheet = h('div', { class: 'strip sheet', hidden: true });
  const toggle = h('button', {
    class: 'wide menu-toggle', 'aria-expanded': 'false',
    onclick: () => {
      sheet.hidden = !sheet.hidden;
      toggle.setAttribute('aria-expanded', String(!sheet.hidden));
    },
  }, icon('menu', 22), 'Меню');
  sheet.append(...menu.map(([route, glyph, label]) => h('button', {
    onclick: () => {
      sheet.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      go(`#/${route}`);
    },
  }, icon(glyph), label)));
  host.replaceChildren(
    ...[
      flatMode ? card(state) : mode === 'y' ? placeTabs(state) : tabs(b, mode === 'f' ? floor : null, go),
      !flatMode && b ? floorGrid(b, floor, go) : null,
      sheet,
      h('div', { class: 'menu-row' },
        h('nav', { class: 'strip menu' }, menu.map(([route, glyph, label]) => h('button', { onclick: () => go(`#/${route}`) }, icon(glyph), label))),
        timeSlider(hour, onTime),
        h('div', { class: 'tools' },
          !flatMode && mode !== 'y' && h('button', { class: rotating ? 'on' : '', 'aria-label': 'Вращать камеру', onclick: onRotate }, icon('rotate', 22)),
          // iPhones cannot take a page to full screen.
          document.documentElement.requestFullscreen && h('button', {
            'aria-label': 'Полный экран',
            onclick: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()),
          }, icon('full', 22)),
          toggle)),
    ].filter(Boolean),
  );
  // On a narrow screen the floors and the places scroll sideways; the chosen one is brought into view.
  const chosen = host.querySelector('.grid .on, .places .on');
  if (chosen) chosen.parentElement.scrollLeft = chosen.offsetLeft - (chosen.parentElement.clientWidth - chosen.offsetWidth) / 2;
}
