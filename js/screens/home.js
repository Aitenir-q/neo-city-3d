// The opening screen: the project's own aerial render with every building tappable on it.
import { BUILDINGS, unitFloors, unitsPerFloor } from '../data/project.js?v=a3d909a916';
import { countText, s } from '../ui.js?v=a3d909a916';

const IMAGE = { src: 'assets/gallery/aerial.webp', width: 1588, height: 993 };

// Outline and roof centre of each tower, traced on the render. Listed back to front,
// so that a tap goes to the tower nearest the viewer where outlines overlap.
const SPOTS = [
  { id: 7, roof: [1110, 258], outline: [1049, 250, 1128, 220, 1174, 258, 1160, 330, 1128, 304, 1041, 333] },
  { id: 3, roof: [718, 283], outline: [655, 285, 735, 248, 780, 283, 780, 420, 763, 438, 670, 390, 659, 360] },
  { id: 5, roof: [950, 322], outline: [888, 315, 975, 284, 1016, 325, 1003, 470, 971, 510, 970, 428, 933, 383, 888, 403] },
  { id: 1, roof: [582, 330], outline: [523, 318, 589, 292, 658, 346, 659, 390, 646, 400, 653, 560, 625, 575, 550, 500] },
  { id: 6, roof: [1108, 343], outline: [1041, 335, 1128, 304, 1174, 345, 1153, 500, 1083, 530, 1023, 515] },
  { id: 4, roof: [908, 422], outline: [840, 418, 933, 383, 976, 428, 965, 575, 880, 623, 839, 595] },
  { id: 2, roof: [722, 430], outline: [644, 400, 694, 376, 770, 438, 770, 455, 791, 473, 793, 650, 750, 683, 663, 608, 653, 470] },
];

function pin(b, [x, y]) {
  const label = countText(b, unitsPerFloor(b) * unitFloors(b));
  const width = label.length * 9.6 + 34;
  return s('g', { class: 'pin', transform: `translate(${x} ${y})` },
    s('line', { y1: 0, y2: -34 }),
    s('circle', { class: 'foot', r: 4 }),
    s('g', { transform: 'translate(0 -52)' },
      s('rect', { x: 6, y: -15, width, height: 30 }),
      s('circle', { class: 'dot', r: 21 }),
      s('text', { class: 'number', y: 8 }, String(b.id)),
      s('text', { class: 'label', x: 28, y: 6 }, label)));
}

export function createHome(host, onPick) {
  const areas = SPOTS.map(({ id, outline }) => s('polygon', {
    class: 'area', 'data-id': id, points: outline.join(' '),
    role: 'button', tabindex: 0, 'aria-label': `Дом ${id}`,
    onclick: () => onPick(id),
    onkeydown: (e) => e.key === 'Enter' && onPick(id),
  }));
  const pins = SPOTS.map(({ id, roof }) => {
    const element = pin(BUILDINGS.find((b) => b.id === id), roof);
    element.addEventListener('click', () => onPick(id));
    return element;
  });
  const svg = s('svg', { viewBox: `0 0 ${IMAGE.width} ${IMAGE.height}` },
    s('image', { href: IMAGE.src, width: IMAGE.width, height: IMAGE.height }), areas, pins);
  host.append(svg);

  // A wide screen is filled edge to edge; a tall one shows the part of the render with the complex.
  const fit = () => {
    const wide = host.clientWidth / host.clientHeight > 1.3;
    svg.setAttribute('viewBox', wide ? `0 0 ${IMAGE.width} ${IMAGE.height}` : '430 170 860 620');
    svg.setAttribute('preserveAspectRatio', wide ? 'xMidYMid slice' : 'xMidYMid meet');
  };
  new ResizeObserver(fit).observe(host);
}
