const SVG = 'http://www.w3.org/2000/svg';

function build(node, attributes, children) {
  for (const [key, value] of Object.entries(attributes ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

export const h = (tag, attributes, ...children) => build(document.createElement(tag), attributes, children);
export const s = (tag, attributes, ...children) => build(document.createElementNS(SVG, tag), attributes, children);

export const area = (value) => value.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function plural(n, one, few, many) {
  const tail = n % 100, last = n % 10;
  if (tail > 10 && tail < 15) return many;
  if (last === 1) return one;
  return last > 1 && last < 5 ? few : many;
}

export const points = (flat) => flat.map((v, i) => (i % 2 ? `${v} ` : `${v},`)).join('');

export const unitName = (b, id) => (b.use === 'Офисы' ? `Офис ${id}` : `Тип ${id}`);

export const countText = (b, count) => `${count} ${b.use === 'Офисы'
  ? plural(count, 'офис', 'офиса', 'офисов')
  : plural(count, 'квартира', 'квартиры', 'квартир')}`;
