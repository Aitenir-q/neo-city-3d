// A clean line drawing of one flat, generated from its traced geometry.
import { buildLayout } from './model/layout.js?v=f8f2170ace';
import { points, s } from './ui.js?v=f8f2170ace';

export function schematic(flat) {
  const layout = buildLayout(flat);
  const { minX, maxX, minZ, maxZ } = layout.bounds;
  const pad = 0.25;
  const line = (item, kind, width) => s('line', {
    class: kind, 'stroke-width': width,
    x1: item.axis === 'x' ? item.from : item.at, y1: item.axis === 'x' ? item.at : item.from,
    x2: item.axis === 'x' ? item.to : item.at, y2: item.axis === 'x' ? item.at : item.to,
  });
  return s('svg', { class: 'schematic', viewBox: `${minX - pad} ${minZ - pad} ${maxX - minX + pad * 2} ${maxZ - minZ + pad * 2}` },
    layout.rooms.map((r) => s('polygon', { class: `room ${r.kind}`, points: points(r.poly) })),
    layout.columns.map((c) => s('rect', { class: 'column', x: c.x0, y: c.y0, width: c.x1 - c.x0, height: c.y1 - c.y0 })),
    layout.solid.map((w) => line(w, 'wall', w.shared ? 0.12 : 0.22)),
    layout.openings.filter((o) => o.kind === 'windows' || o.kind === 'glass').map((o) => line(o, 'window', 0.1)));
}
