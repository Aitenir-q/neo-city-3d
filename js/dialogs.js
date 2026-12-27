import { favorites, toggleFavorite } from './favorites.js?v=a3d909a916';
import { icon } from './icons.js?v=a3d909a916';
import { schematic } from './schematic.js?v=a3d909a916';
import { area, h, unitName } from './ui.js?v=a3d909a916';

// Only the word is lowercased: the type letter (А, B) stays as it is.
const inSentence = (text) => text[0].toLowerCase() + text.slice(1);

function open(title, ...content) {
  const dialog = h('dialog', { class: 'sheet-dialog', onclose: () => dialog.remove() },
    h('header', null, h('h2', null, title), h('button', { class: 'square', 'aria-label': 'Закрыть', onclick: () => dialog.close() }, icon('close'))),
    content);
  document.body.append(dialog);
  dialog.showModal();
}

export function detailsDialog(b, flat) {
  open(`Дом ${b.id}, ${inSentence(unitName(b, flat.id))}`,
    h('div', { class: 'details' },
      schematic(flat),
      h('div', null,
        h('table', null, h('tbody', null,
          flat.rooms.map((r) => h('tr', null, h('th', { scope: 'row' }, r.name), h('td', null, r.area === null ? '—' : `${area(r.area)} м²`))),
          h('tr', { class: 'total' }, h('th', { scope: 'row' }, 'Всего'), h('td', null, `${area(flat.area)} м²`)))),
        h('p', null, `Этажи ${b.first}–${b.floors}. Площади по эскизному проекту.`))));
}

export function bookingDialog(b, flat, floor, id, onChange) {
  if (!favorites().includes(id)) {
    toggleFavorite(id);
    onChange();
  }
  open('Бронирование',
    h('div', { class: 'booking' },
      h('p', { class: 'headline' }, `Дом ${b.id}, этаж ${floor}, ${inSentence(unitName(b, flat.id))}, ${area(flat.area)} м²`),
      h('p', null, 'Покажите этот экран менеджеру отдела продаж. Помещение сохранено в «Избранном».')));
}
