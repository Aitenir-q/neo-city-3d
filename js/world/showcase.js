// What the shops at the foot of the houses look like from the pavement: for each trade a picture of the wall at the
// back, one of the things standing in the window, and two names for the board above. Drawn when the district already
// stands on the screen; until then, and from afar, the glass shows only light and vague shelves (facade.js).
import * as THREE from 'three';
import { LITE } from './assets.js?v=a3d909a916';
import { random } from './textures.js?v=a3d909a916';

const NAMES = [
  ['Кофейня', 'Пекарня'], ['Продукты', 'Фермерский рынок'], ['Книги', 'Канцтовары'], ['Одежда', 'Мода и стиль'],
  ['Цветы', 'Букеты'], ['Аптека', 'Здоровье'], ['Салон красоты', 'Барбершоп'], ['Игрушки', 'Подарки'],
];
// One bay of a shop front is 6.8 m wide; the pictures reach 2.55 m and 1.7 m up. All sizes below are in metres.
const WIDE = 6.8, SCALE = 1024 / WIDE, BACK = 384, FRONT = 256, BOARD = 64;
const SIZE = [2048, 4 * (BACK + FRONT + BOARD)];

export const showcase = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) };
showcase.value.needsUpdate = true;

const hsl = (h, s, l, a = 1) => `hsl(${h} ${s}% ${l}% / ${a})`;

function painter(g, left, bottom, rnd) {
  const X = (x) => left + x * SCALE, Y = (y) => bottom - y * SCALE;
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const p = {
    rnd, pick,
    rect(x, y, w, h, fill, round = 0) {
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(X(x), Y(y + h), w * SCALE, h * SCALE, round * SCALE);
      g.fill();
    },
    dot(x, y, r, fill, flat = 1) {
      g.fillStyle = fill;
      g.beginPath();
      g.ellipse(X(x), Y(y), r * SCALE, r * flat * SCALE, 0, 0, 7);
      g.fill();
    },
    shape(points, fill) {
      g.fillStyle = fill;
      g.beginPath();
      points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y)));
      g.fill();
    },
    // A smooth outline, the same on both sides of `x`: points are [half width, height] from the foot up.
    turned(x, y, points, fill) {
      g.fillStyle = fill;
      g.beginPath();
      const side = (list, way) => list.forEach(([w, h], i) => {
        const [pw, ph] = list[i - 1] ?? [w, h];
        if (!i) g[way > 0 ? 'moveTo' : 'lineTo'](X(x + way * w), Y(y + h));
        else g.quadraticCurveTo(X(x + way * pw), Y(y + (ph + h) / 2), X(x + way * w), Y(y + h));
      });
      side(points, 1);
      side([...points].reverse(), -1);
      g.fill();
    },
    line(x0, y0, x1, y1, width, stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = width * SCALE;
      g.beginPath();
      g.moveTo(X(x0), Y(y0));
      g.lineTo(X(x1), Y(y1));
      g.stroke();
    },
    // Shelves from x to x + w with `goods(x, y, height)` put on each; it returns how much room it took.
    shelves(x, w, heights, board, back, goods) {
      p.rect(x, heights[0] - 0.04, w, heights.at(-1) - heights[0] + 0.08, back);
      heights.slice(0, -1).forEach((y, i) => {
        const high = heights[i + 1] - y - 0.04;
        for (let at = x + 0.04; at < x + w - 0.08;) at += goods(at, y, high, x + w - 0.04 - at);
        p.rect(x, y - 0.035, w, 0.035, board);
        // The shade under the shelf above.
        p.rect(x, heights[i + 1] - 0.13, w, 0.1, 'rgb(0 0 0 / 0.16)');
      });
      for (let at = x; at <= x + w + 0.01; at += w / Math.max(1, Math.round(w / 1.15))) p.rect(at - 0.02, heights[0] - 0.04, 0.04, heights.at(-1) - heights[0] + 0.08, board);
    },
    bouquet(x, y, r, hues) {
      for (let i = 0; i < 26; i++) { const a = rnd() * 7, d = Math.sqrt(rnd()) * r * 1.15; p.dot(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, r * 0.22, hsl(95 + rnd() * 35, 34, 22 + rnd() * 18)); }
      for (let i = 0; i < 34; i++) {
        const a = rnd() * 7, d = Math.sqrt(rnd()) * r, hue = pick(hues);
        p.dot(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, r * (0.13 + rnd() * 0.1), hsl(hue, 70, 58 + rnd() * 24));
        p.dot(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, r * 0.05, hsl(hue, 60, 40));
      }
    },
  };
  return p;
}

const bottles = (p, hues) => (x, y, high) => {
  const w = 0.07 + p.rnd() * 0.03, h = Math.min(high * 0.92, 0.2 + p.rnd() * 0.1), hue = p.pick(hues);
  p.rect(x, y, w, h * 0.68, hsl(hue, 45, 28 + p.rnd() * 32), 0.012);
  p.rect(x + w * 0.32, y + h * 0.64, w * 0.36, h * 0.36, hsl(hue, 35, 30));
  p.rect(x + 0.005, y + h * 0.2, w - 0.01, h * 0.26, hsl(45, 30, 88));
  return w + 0.012;
};
const boxes = (p, hues, tidy = false) => {
  let same = 0, hue = 0, w = 0, h = 0, light = 50;
  return (x, y, high) => {
    // The same thing stands several times side by side.
    if (same-- <= 0) { same = 2 + Math.floor(p.rnd() * 4); hue = p.pick(hues); w = tidy ? 0.1 : 0.08 + p.rnd() * 0.12; h = high * (0.6 + p.rnd() * 0.35); light = tidy ? 84 : 38 + p.rnd() * 34; }
    p.rect(x, y, w, h, hsl(hue, tidy ? 26 : 62, light));
    p.rect(x + w * 0.12, y + h * 0.52, w * 0.76, h * 0.26, tidy ? hsl(hue, 55, 48) : hsl(46, 50, 88));
    p.rect(x, y, w * 0.12, h, 'rgb(255 255 255 / 0.16)');
    return w + 0.012;
  };
};
const crate = (p, x, y, w, hue, light = 50) => {
  for (let i = 0; i < 26; i++) { const r = 0.045 + p.rnd() * 0.012; p.dot(x + 0.05 + p.rnd() * (w - 0.1), y + 0.2 + p.rnd() * 0.09, r, hsl(hue + (p.rnd() - 0.5) * 10, 74, light + (p.rnd() - 0.5) * 14)); }
  p.rect(x, y, w, 0.22, '#a87b4c');
  p.rect(x, y + 0.1, w, 0.015, '#7c5835');
};
// A dress form with clothes on.
function mannequin(p, x, y, tone, below, skirt) {
  const skin = '#cbb8a4';
  p.dot(x, y + 1.55, 0.085, skin, 1.3);
  p.rect(x - 0.035, y + 1.36, 0.07, 0.1, skin);
  if (skirt) for (const s of [-0.07, 0.07]) p.rect(x + s - 0.035, y + 0.02, 0.07, 0.6, skin);
  p.turned(x, y, skirt ? [[0.27, 0.42], [0.21, 0.7], [0.13, 0.98]] : [[0.13, 0.03], [0.16, 0.5], [0.165, 0.86]], below);
  if (!skirt) p.shape([[x - 0.022, y], [x + 0.022, y], [x, y + 0.72]], '#d9cfc0');
  p.turned(x, y, [[0.17, 0.8], [0.13, 1.02], [0.18, 1.24], [0.19, 1.33], [0.05, 1.41]], tone);
  for (const s of [-1, 1]) p.shape([[x + s * 0.15, y + 1.35], [x + s * 0.21, y + 1.3], [x + s * 0.25, y + 0.82], [x + s * 0.19, y + 0.82], [x + s * 0.14, y + 1.18]], tone);
  p.line(x, y + 0.84, x, y + 1.36, 0.008, 'rgb(0 0 0 / 0.25)');
}

// For each trade: the wall at the back, then what stands in the window.
const TRADES = [
  [(p) => {
    p.rect(0, 0, WIDE, 2.6, '#a98260');
    for (let x = 0; x < WIDE; x += 0.14) p.rect(x, 0, 0.012, 2.6, 'rgb(60 35 15 / 0.35)');
    p.shelves(0.4, 2.3, [1.35, 1.72, 2.1], '#5b3b22', '#7d5b3f', bottles(p, [20, 28, 40, 140]));
    for (const x of [3.1, 4.3]) {
      p.rect(x, 1.35, 1.05, 0.78, '#26231f', 0.02);
      for (let i = 0; i < 7; i++) { p.rect(x + 0.1, 1.45 + i * 0.09, 0.3 + p.rnd() * 0.28, 0.022, '#e9e2d2'); p.rect(x + 0.82, 1.45 + i * 0.09, 0.12, 0.022, '#e0b25a'); }
    }
    p.shelves(5.6, 1, [0.9, 1.25, 1.6, 1.95, 2.25], '#5b3b22', '#6f4f35', (x, y) => { p.dot(x + 0.08, y + 0.07, 0.075, hsl(30, 62, 48 + p.rnd() * 14), 0.75); return 0.17; });
    p.rect(0.5, 0, 4.8, 1.02, '#2f4a42');
    for (let x = 0.5; x < 5.3; x += 0.2) p.rect(x, 0, 0.014, 0.96, 'rgb(0 0 0 / 0.3)');
    p.rect(0.42, 1.0, 4.96, 0.06, '#d8c3a0');
    p.rect(2.7, 1.06, 2.3, 0.34, 'rgb(230 240 240 / 0.55)');
    for (let x = 2.8; x < 4.9; x += 0.19) p.dot(x, 1.13, 0.075, p.pick(['#c98a43', '#e2b56c', '#8a4b2a', '#d9668a', '#f0e2c6']), 0.7);
    p.rect(0.9, 1.06, 0.75, 0.42, '#c3c7c9', 0.03);
    p.rect(1, 1.12, 0.55, 0.14, '#34383b');
    for (const x of [1.3, 2.7, 4.1, 5.5]) { p.line(x, 2.55, x, 2.2, 0.012, '#201d1a'); p.shape([[x - 0.17, 2.05], [x + 0.17, 2.05], [x + 0.05, 2.22], [x - 0.05, 2.22]], '#201d1a'); p.dot(x, 2.05, 0.1, '#fff1cc', 0.4); }
  }, (p) => {
    p.rect(0.3, 1.02, 5.6, 0.055, '#8a5f3a');
    for (const x of [0.5, 3, 5.7]) p.rect(x, 0, 0.05, 1.02, '#22201e');
    for (const x of [1, 1.75, 2.5, 3.6, 4.4, 5.2]) { p.rect(x - 0.17, 0.7, 0.34, 0.06, '#8a5f3a', 0.02); for (const s of [-0.13, 0.13]) p.line(x + s * 0.7, 0.7, x + s * 1.3, 0, 0.022, '#22201e'); p.line(x - 0.14, 0.26, x + 0.14, 0.26, 0.018, '#22201e'); }
    for (const x of [1.4, 4]) { p.rect(x, 1.08, 0.1, 0.11, '#f5f1e8', 0.01); p.rect(x + 0.3, 1.08, 0.24, 0.02, '#f5f1e8'); }
    p.rect(6.15, 0, 0.42, 0.42, '#c9bda8', 0.03);
    for (let i = 0; i < 60; i++) p.dot(6.36 + (p.rnd() - 0.5) * 0.62, 0.95 + (p.rnd() - 0.5) * 0.9, 0.085, hsl(105 + p.rnd() * 20, 32, 20 + p.rnd() * 20), 0.55);
  }],
  [(p) => {
    p.rect(0, 0, WIDE, 2.6, '#d9d4c8');
    p.shelves(0.1, 4.4, [0.18, 0.58, 0.95, 1.32, 1.69, 2.08], '#8e8a82', '#5f5b54', boxes(p, [8, 28, 46, 95, 140, 205, 330]));
    p.shelves(4.7, 2, [0.25, 0.68, 1.1, 1.52, 1.95], '#cfd6da', '#dff0f4', bottles(p, [120, 200, 30, 350, 48]));
    p.rect(4.7, 1.99, 2, 0.24, '#3c8a4a');
    p.rect(0.1, 2.14, 4.4, 0.24, '#3c8a4a');
    for (let x = 0.4; x < 4.3; x += 0.7) p.rect(x, 2.22, 0.44, 0.05, '#eef4e6');
  }, (p) => {
    const kinds = [[22, 54], [350, 44], [88, 46], [48, 58], [6, 46], [100, 34], [32, 52], [330, 46]];
    kinds.forEach(([hue, light], i) => { const x = 0.25 + i * 0.8; crate(p, x, 0.44, 0.74, hue, light); crate(p, x + 0.02, 0.1, 0.72, (kinds[(i + 3) % 8])[0], (kinds[(i + 3) % 8])[1]); p.rect(x + 0.22, 0.5, 0.3, 0.13, '#2b2a27', 0.01); p.rect(x + 0.27, 0.56, 0.2, 0.025, '#f3efe2'); });
    p.rect(0.2, 0, 6.5, 0.1, '#6d4c2d');
  }],
  [(p) => {
    p.rect(0, 0, WIDE, 2.6, '#c8b99d');
    const spines = (x, y, high) => {
      const w = 0.025 + p.rnd() * 0.035, h = high * (0.68 + p.rnd() * 0.28);
      if (p.rnd() < 0.05) return 0.12;
      p.rect(x, y, w, h, hsl(p.pick([4, 18, 36, 48, 150, 200, 215, 340, 30]), 24 + p.rnd() * 38, 24 + p.rnd() * 46));
      p.rect(x + w * 0.25, y + h * 0.62, w * 0.5, h * 0.18, 'rgb(250 240 215 / 0.65)');
      return w + 0.003;
    };
    p.shelves(0.08, 6.64, [0.12, 0.46, 0.8, 1.14, 1.48, 1.82, 2.16, 2.48], '#7a5434', '#4b3322', spines);
    p.line(3.1, 0, 3.4, 2.5, 0.035, '#a87c4d');
    p.line(3.5, 0, 3.7, 2.5, 0.035, '#a87c4d');
    for (let y = 0.3; y < 2.4; y += 0.3) p.line(3.12 + y * 0.12, y, 3.51 + y * 0.08, y, 0.028, '#a87c4d');
  }, (p) => {
    p.rect(0.3, 0, 6.2, 0.46, '#efe8da');
    p.rect(0.3, 0.44, 6.2, 0.04, '#7a5434');
    for (let x = 0.5; x < 6.2; x += 0.46) {
      const h = 0.36 + p.rnd() * 0.1, hue = p.pick([5, 25, 45, 160, 205, 225, 340]);
      p.rect(x, 0.48, 0.3, h, hsl(hue, 52, 34 + p.rnd() * 26), 0.008);
      p.rect(x + 0.05, 0.48 + h * 0.68, 0.2, 0.035, '#f6efdf');
      p.rect(x + 0.05, 0.48 + h * 0.58, 0.13, 0.02, '#f6efdf');
      p.dot(x + 0.15, 0.48 + h * 0.3, 0.065, hsl(hue + 40, 60, 72));
      for (let k = 0; k < 4; k++) p.rect(x - 0.02, 0.06 + k * 0.085, 0.34, 0.075, hsl(p.pick([10, 40, 200, 150]), 30, 40 + p.rnd() * 30));
    }
  }],
  [(p) => {
    p.rect(0, 0, WIDE, 2.6, '#dcd6cc');
    const rail = (x, w, y, high) => {
      p.line(x, y, x + w, y, 0.02, '#3a3733');
      for (let at = x + 0.06; at < x + w - 0.05; at += 0.075) {
        const h = high * (0.72 + p.rnd() * 0.28), hue = p.pick([210, 220, 28, 34, 350, 150, 0]);
        p.shape([[at, y - 0.05], [at + 0.07, y - 0.11], [at + 0.085, y - h], [at - 0.03, y - h], [at - 0.01, y - 0.11]], hsl(hue, 8 + p.rnd() * 36, 22 + p.rnd() * 58));
      }
    };
    rail(0.3, 2.4, 2.1, 0.86);
    rail(0.3, 2.4, 1.08, 0.86);
    p.shelves(3, 1.5, [0.2, 0.55, 0.9, 1.25, 1.6, 1.95], '#a9805a', '#efeae1', (x, y) => { for (let k = 0; k < 4; k++) p.rect(x, y + k * 0.05, 0.28, 0.045, hsl(p.pick([210, 30, 350, 45, 160]), 26, 30 + p.rnd() * 50), 0.012); return 0.34; });
    p.rect(4.75, 0.1, 0.8, 2, '#8a6240');
    p.rect(4.8, 0.15, 0.7, 1.9, '#b9c4c6');
    p.shape([[4.8, 1.2], [5.5, 1.85], [5.5, 2.05], [4.8, 1.5]], 'rgb(255 255 255 / 0.4)');
    p.shelves(5.75, 0.95, [0.2, 0.5, 0.8, 1.1, 1.4, 1.7, 2], '#a9805a', '#efeae1', (x, y) => { p.shape([[x, y], [x + 0.24, y], [x + 0.24, y + 0.05], [x + 0.12, y + 0.07], [x + 0.08, y + 0.13], [x, y + 0.13]], hsl(p.pick([25, 210, 0, 350]), 40, 20 + p.rnd() * 50)); return 0.29; });
  }, (p) => {
    p.rect(0.4, 0, 6, 0.06, '#f1ede5');
    [[1, '#26364a', '#c9b38f', false], [2.1, '#c8493d', '#c8493d', true], [3.3, '#d9c7a6', '#2c2f36', false], [4.5, '#3f6b5c', '#e6ddcc', true], [5.7, '#8d5a3b', '#394a63', false]]
      .forEach(([x, top, below, skirt]) => mannequin(p, x, 0.05, top, below, skirt));
    p.rect(3.75, 0.06, 0.34, 0.26, '#7b3f2b', 0.03);
    p.line(3.8, 0.32, 3.92, 0.47, 0.018, '#7b3f2b');
    p.line(3.92, 0.47, 4.04, 0.32, 0.018, '#7b3f2b');
  }],
  [(p) => {
    p.rect(0, 0, WIDE, 2.6, '#b9c4ac');
    const hues = [350, 330, 48, 18, 280, 300, 0];
    p.shelves(0.2, 6.4, [0.1, 0.75, 1.4, 2.05], '#83684a', '#93a083', (x, y) => {
      p.bouquet(x + 0.22, y + 0.38, 0.2, [p.pick(hues), p.pick(hues)]);
      p.shape([[x + 0.1, y + 0.24], [x + 0.34, y + 0.24], [x + 0.3, y], [x + 0.14, y]], p.pick(['#8d9aa0', '#c9b79a', '#5d7a6c']));
      return 0.46;
    });
    for (let x = 0.3; x < 6.6; x += 0.12) p.line(x, 2.55, x + (p.rnd() - 0.5) * 0.1, 2.05 + p.rnd() * 0.35, 0.03, hsl(110 + p.rnd() * 20, 34, 24 + p.rnd() * 14));
  }, (p) => {
    const hues = [350, 330, 48, 18, 280, 0, 205];
    [[0.5, 0.4], [1.2, 0.7], [1.95, 0.35], [2.7, 0.62], [3.4, 0.3], [4.15, 0.75], [4.9, 0.4], [5.6, 0.6], [6.3, 0.35]].forEach(([x, y]) => {
      p.rect(x - 0.17, 0, 0.34, y - 0.02, '#a88a68', 0.01);
      p.bouquet(x, y + 0.62, 0.32, [p.pick(hues), p.pick(hues), p.pick(hues)]);
      p.turned(x, y, [[0.1, 0], [0.15, 0.2], [0.13, 0.4]], p.pick(['#e9e4d8', '#4d6b62', '#c98f5e', '#7e8fa0']));
    });
  }],
  [(p) => {
    p.rect(0, 0, WIDE, 2.6, '#eef2ef');
    p.shelves(0.15, 6.5, [0.95, 1.22, 1.49, 1.76, 2.03, 2.3], '#ffffff', '#dfe8e4', boxes(p, [150, 200, 210, 165, 350, 40], true));
    p.rect(0.5, 0, 5.8, 0.92, '#f7f9f7');
    p.rect(0.5, 0.86, 5.8, 0.07, '#2f9c63');
    p.rect(3.05, 0.3, 0.7, 0.22, '#2f9c63');
    p.rect(3.29, 0.06, 0.22, 0.7, '#2f9c63');
    p.rect(1.3, 0.93, 0.4, 0.3, '#30363a', 0.01);
  }, (p) => {
    p.rect(0.3, 0, 6.2, 0.4, '#ffffff');
    p.rect(0.3, 0.36, 6.2, 0.05, '#2f9c63');
    [0.6, 3.1, 5.5].forEach((x, i) => {
      p.rect(x, 0.55, 0.8, 1.05, ['#dff1e6', '#d9ebf5', '#fdeedd'][i], 0.01);
      p.dot(x + 0.4, 1.2, 0.2, ['#7cc79a', '#6fb3d8', '#f0b069'][i]);
      p.rect(x + 0.35, 1.05, 0.1, 0.3, '#ffffff');
      p.rect(x + 0.25, 1.15, 0.3, 0.1, '#ffffff');
      p.rect(x + 0.12, 0.83, 0.56, 0.05, '#4a5a60');
      p.rect(x + 0.12, 0.73, 0.4, 0.035, '#8b989c');
    });
    for (const x of [1.7, 2, 2.3, 4.3, 4.6, 4.9]) { p.rect(x, 0.41, 0.2, 0.2 + p.rnd() * 0.16, '#ffffff'); p.rect(x, 0.46, 0.2, 0.07, p.pick(['#2f9c63', '#3f86b8', '#e08a45'])); }
  }],
  [(p) => {
    p.rect(0, 0, WIDE, 2.6, '#d8b9a8');
    p.rect(0, 0, WIDE, 0.9, '#c49f8c');
    for (const x of [0.5, 2.6, 4.7]) {
      p.rect(x, 0.98, 1.15, 1.3, '#f4e6d8', 0.05);
      p.rect(x + 0.1, 1.08, 0.95, 1.1, '#aebcc0', 0.03);
      p.shape([[x + 0.1, 1.5], [x + 1.05, 2], [x + 1.05, 2.18], [x + 0.1, 1.75]], 'rgb(255 255 255 / 0.4)');
      for (let y = 1.12; y < 2.25; y += 0.26) for (const s of [0.05, 1.1]) p.dot(x + s, y, 0.045, '#fff6dc');
      p.rect(x - 0.05, 0.84, 1.25, 0.06, '#f4ece2');
      for (let k = 0; k < 6; k++) p.rect(x + 0.08 + k * 0.16, 0.9, 0.05, 0.1 + p.rnd() * 0.09, hsl(p.pick([340, 30, 45, 190]), 40, 70), 0.01);
      p.rect(x + 0.3, 0.42, 0.56, 0.5, '#2d2826', 0.08);
      p.rect(x + 0.24, 0.36, 0.68, 0.14, '#3a3431', 0.05);
      p.rect(x + 0.54, 0.05, 0.08, 0.32, '#b9bcbd');
      p.dot(x + 0.58, 0.05, 0.2, '#b9bcbd', 0.2);
    }
    p.shelves(1.85, 0.6, [1, 1.3, 1.6, 1.9, 2.2], '#f4ece2', '#cda996', bottles(p, [340, 28, 190, 45]));
    p.shelves(3.95, 0.6, [1, 1.3, 1.6, 1.9, 2.2], '#f4ece2', '#cda996', bottles(p, [340, 28, 190, 45]));
  }, (p) => {
    for (const [x, y] of [[0.6, 0.5], [1.15, 0.75], [1.7, 0.42], [4.9, 0.45], [5.45, 0.75], [6, 0.52]]) {
      p.rect(x - 0.21, 0, 0.42, y, '#f7f0e7', 0.01);
      for (let k = 0; k < 3; k++) { const hue = p.pick([340, 28, 45, 190]); p.rect(x - 0.15 + k * 0.11, y, 0.075, 0.13 + p.rnd() * 0.13, hsl(hue, 42, 66), 0.015); p.rect(x - 0.13 + k * 0.11, y + 0.1, 0.035, 0.18, '#d7b36b'); }
    }
    p.rect(2.5, 0.3, 1.7, 1.3, '#efe0d3', 0.02);
    p.dot(3.35, 1.02, 0.44, '#e2a78f');
    p.rect(3.16, 0.62, 0.38, 0.56, '#f8ead9', 0.06);
    p.rect(3.27, 1.18, 0.16, 0.2, '#c79a4b', 0.02);
    p.rect(3.24, 0.84, 0.22, 0.12, '#c79a4b');
  }],
  [(p) => {
    p.rect(0, 0, WIDE, 2.6, '#e8d9b8');
    p.shelves(0.15, 6.5, [0.15, 0.62, 1.08, 1.54, 2, 2.4], '#ffffff', '#cfe0e6', (x, y, high) => {
      const kind = Math.floor(p.rnd() * 5), hue = p.pick([0, 22, 45, 140, 200, 215, 320]);
      if (kind === 0) { p.dot(x + 0.12, y + 0.12, 0.12, hsl(hue, 70, 56)); p.dot(x + 0.09, y + 0.16, 0.04, hsl(hue, 70, 82)); return 0.27; }
      if (kind === 1) { const fur = hsl(28, 42, 40 + p.rnd() * 24); p.dot(x + 0.13, y + 0.1, 0.11, fur); p.dot(x + 0.13, y + 0.25, 0.085, fur); for (const s of [0.06, 0.2]) p.dot(x + s, y + 0.32, 0.035, fur); p.dot(x + 0.13, y + 0.235, 0.035, '#f0dcc0'); return 0.29; }
      if (kind === 2) { for (let k = 0; k < 3; k++) p.rect(x + k * 0.02, y + k * 0.1, 0.2 - k * 0.04, 0.095, hsl(p.pick([0, 45, 210, 130]), 70, 55), 0.008); return 0.24; }
      const w = 0.2 + p.rnd() * 0.16, h = high * (0.55 + p.rnd() * 0.35);
      p.rect(x, y, w, h, hsl(hue, 62, 54), 0.008);
      p.dot(x + w / 2, y + h * 0.5, w * 0.28, hsl(hue + 50, 70, 78));
      return w + 0.03;
    });
  }, (p) => {
    p.rect(0.3, 0, 6.2, 0.3, '#f5efe2');
    const bear = (x, s, fur) => { p.dot(x, 0.3 + 0.22 * s, 0.22 * s, fur); for (const k of [-1, 1]) { p.dot(x + k * 0.17 * s, 0.3 + 0.08 * s, 0.09 * s, fur); p.dot(x + k * 0.21 * s, 0.3 + 0.28 * s, 0.075 * s, fur); p.dot(x + k * 0.12 * s, 0.3 + 0.66 * s, 0.06 * s, fur); } p.dot(x, 0.3 + 0.52 * s, 0.17 * s, fur); p.dot(x, 0.3 + 0.47 * s, 0.075 * s, '#f2dfc4'); p.dot(x, 0.3 + 0.5 * s, 0.022 * s, '#2a201a'); for (const k of [-1, 1]) p.dot(x + k * 0.06 * s, 0.3 + 0.57 * s, 0.016 * s, '#2a201a'); };
    bear(0.9, 1.5, '#b07a45');
    bear(5.8, 1.15, '#d8b98a');
    p.dot(1.75, 0.5, 0.2, '#e5533d');
    p.rect(1.56, 0.47, 0.38, 0.06, '#fff4dc');
    ['#d9483b', '#f0b93a', '#3f86c8'].forEach((colour, i) => { const x = 2.4 + i * 0.62; p.rect(x, 0.4, 0.52, 0.3, colour, 0.03); for (const s of [0.12, 0.4]) p.dot(x + s, 0.38, 0.08, '#2c2c2e'); });
    p.rect(2.45, 0.7, 0.16, 0.22, '#2c2c2e');
    [[4.55, 0], [4.95, 0], [4.75, 0.3], [4.75, 0.6]].forEach(([x, y], i) => p.rect(x - 0.16, 0.3 + y, 0.32, 0.29, ['#4aa36c', '#f0b93a', '#d9483b', '#3f86c8'][i], 0.02));
  }],
];

export async function paintShowcase() {
  // Nothing on the page may have asked for these letters yet.
  await document.fonts.load("700 46px 'PT Sans Narrow'", NAMES.flat().join(''));
  const canvas = document.createElement('canvas'), k = LITE ? 0.5 : 1;
  [canvas.width, canvas.height] = SIZE.map((n) => n * k);
  const g = canvas.getContext('2d');
  g.scale(k, k);
  const cell = (left, top, w, h, draw) => {
    g.save();
    g.beginPath();
    g.rect(left, top, w, h);
    g.clip();
    draw();
    g.restore();
  };
  TRADES.forEach(([back, front], i) => {
    const left = (i % 2) * 1024, row = Math.floor(i / 2), rnd = random(71 + i * 13);
    cell(left, row * BACK, 1024, BACK, () => back(painter(g, left, (row + 1) * BACK, rnd)));
    const top = 4 * BACK + row * FRONT;
    cell(left, top, 1024, FRONT, () => front(painter(g, left, top + FRONT, rnd)));
    NAMES[i].forEach((name, n) => {
      const x = ((i * 2 + n) % 4) * 512, y = 4 * (BACK + FRONT) + Math.floor((i * 2 + n) / 4) * BOARD;
      cell(x, y, 512, BOARD, () => {
        g.font = `700 46px 'PT Sans Narrow'`;
        g.letterSpacing = '7px';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#fff3dc';
        g.fillText(name.toUpperCase(), x + 256, y + BOARD / 2 + 2, 490);
      });
    });
  });
  const texture = new THREE.CanvasTexture(canvas);
  Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4, premultiplyAlpha: true });
  showcase.value.dispose();
  showcase.value = texture;
  return texture;
}

// How the pictures are found again: `trade` is 0 to 7, `spot` runs 0 to 1 across and up a picture, `step` is how much
// of the picture one dot of the screen covers.
const at = (n) => (n / SIZE[1]).toFixed(6);
export const SHOWCASE = `
  uniform sampler2D showcase;
  vec4 shownAt( vec2 corner, vec2 part, vec2 spot, vec2 step ) {
    vec2 inner = clamp( spot, step * 0.5 + 0.002, 1.0 - step * 0.5 - 0.002 );
    return textureGrad( showcase, vec2( corner.x + inner.x * part.x, 1.0 - corner.y - ( 1.0 - inner.y ) * part.y ), vec2( step.x * part.x, 0.0 ), vec2( 0.0, step.y * part.y ) );
  }
  vec4 shopBack( float trade, vec2 spot, vec2 step ) {
    return shownAt( vec2( mod( trade, 2.0 ) * 0.5, floor( trade * 0.5 ) * ${at(BACK)} ), vec2( 0.5, ${at(BACK)} ), spot, step );
  }
  vec4 shopFront( float trade, vec2 spot, vec2 step ) {
    return shownAt( vec2( mod( trade, 2.0 ) * 0.5, ${at(4 * BACK)} + floor( trade * 0.5 ) * ${at(FRONT)} ), vec2( 0.5, ${at(FRONT)} ), spot, step );
  }
  vec4 shopBoard( float name, vec2 spot, vec2 step ) {
    return shownAt( vec2( mod( name, 4.0 ) * 0.25, ${at(4 * (BACK + FRONT))} + floor( name * 0.25 ) * ${at(BOARD)} ), vec2( 0.25, ${at(BOARD)} ), spot, step );
  }
`;
