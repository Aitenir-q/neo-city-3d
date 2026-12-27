import { h } from '../ui.js?v=a3d909a916';

const GROUPS = [
  ['Комплекс', [['aerial', 'Общий вид сверху'], ['panorama', 'Вид с проспекта'], ['towers-front', 'Фасады башен'],
    ['towers-street', 'Главный вход'], ['towers-sky', 'Башни снизу'], ['residential', 'Жилые дома']]],
  ['Двор', [['yard-top', 'Двор сверху'], ['pool', 'Бассейн'], ['yard', 'Лужайка'], ['playground', 'Детская площадка'],
    ['kids', 'Площадка у дороги'], ['pond', 'Павильон у воды'], ['lobby', 'Открытый вестибюль'], ['entrance', 'Вход в дом'], ['gate', 'Въездная группа']]],
  ['Торговая улица', [['street', 'Пешеходная улица'], ['street-evening', 'Улица вечером'], ['boulevard', 'Бульвар с кафе']]],
];

export function galleryScreen(root) {
  const slides = [];
  for (const [, items] of GROUPS) {
    for (const [name, title] of items) slides.push({ image: `assets/gallery/${name}.webp`, thumb: `assets/thumbs/${name}.webp`, title });
  }

  const stage = h('div', { class: 'lightbox-stage' });
  const caption = h('p', null);
  let current = 0;
  const show = (index) => {
    current = (index + slides.length) % slides.length;
    const slide = slides[current];
    stage.replaceChildren(h('img', { src: slide.image, alt: slide.title }));
    caption.textContent = `${slide.title} (${current + 1} из ${slides.length})`;
  };
  const dialog = h('dialog', { class: 'lightbox', onclose: () => stage.replaceChildren() },
    stage,
    h('div', { class: 'lightbox-bar' },
      h('button', { class: 'seg', onclick: () => show(current - 1) }, 'Назад'),
      caption,
      h('button', { class: 'seg', onclick: () => show(current + 1) }, 'Дальше'),
      h('button', { class: 'seg on', onclick: () => dialog.close() }, 'Закрыть')));
  const open = (index) => { show(index); dialog.showModal(); };

  let index = 0;
  const sections = GROUPS.map(([name, items]) => h('section', { class: 'gallery-group' },
    h('h2', null, name),
    h('div', { class: 'tiles' }, items.map(([, title]) => {
      const at = index++;
      return h('button', { class: 'tile', onclick: () => open(at) },
        h('img', { src: slides[at].thumb, alt: '', loading: 'lazy' }), h('span', null, title));
    }))));

  root.append(
    h('header', { class: 'page-head' }, h('h1', null, 'Галерея')),
    h('p', { class: 'note' }, 'Визуализации проекта. Вывески и названия магазинов на изображениях показаны условно.'),
    ...sections,
    dialog);
}
