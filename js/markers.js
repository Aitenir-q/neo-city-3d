// Labels pinned to points of the 3D world.
import { isOffice, unitsPerFloor } from './data/project.js?v=a3d909a916';
import { icon } from './icons.js?v=a3d909a916';
import { area, countText, h, unitName } from './ui.js?v=a3d909a916';

const pin = (kind, onclick, ...children) => h('div', { class: `marker ${kind}` }, h('button', { onclick }, ...children));

export function markerFactory(go) {
  return {
    building: (b, count) => pin('m-building', () => go(`#/b/${b.id}`),
      h('span', { class: 'dot' }, String(b.id)),
      h('span', { class: 'tag' }, countText(b, count))),
    floor: (b, floor, selected) => pin(`m-floor${selected ? ' on' : ''}`, () => go(`#/f/${b.id}/${floor}`),
      h('span', { class: 'dot' }, String(floor)),
      h('span', { class: 'tag' }, countText(b, unitsPerFloor(b)))),
    unit: (b, floor, unit) => pin(isOffice(b) ? 'm-unit m-office' : 'm-unit', () => go(`#/a/${b.id}/${unit.id}/${floor}/${unit.mirrored ? 1 : 0}`),
      h('span', { class: 'dot', title: isOffice(b) ? 'Номер офиса' : 'Количество спален' },
        isOffice(b) ? unit.id : `${unit.apartment.bedrooms}сп`),
      h('span', { class: 'tag' },
        isOffice(b) ? null : h('b', null, unitName(b, unit.id)),
        h('span', null, `${area(unit.apartment.area)} м²`))),
    room: (room, onclick) => pin('m-room', onclick,
      h('span', { class: 'name' }, room.name),
      room.area === null ? null : h('span', { class: 'size' }, `${area(room.area)} м²`),
      h('span', { class: 'point' })),
    step: (room, onclick) => pin('m-step', onclick,
      h('span', { class: 'dot' }, icon('walker', 24)),
      h('span', { class: 'tag' }, room.name)),
  };
}
