// Small textures that are painted at start-up.
import * as THREE from 'three';

export function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function paint(width, height, draw, { size, color = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  if (size) texture.repeat.set(1 / size[0], 1 / size[1]);
  return texture;
}

// Specks of light and dark over the whole of a picture, `strength` being that of the strongest.
let specks = null;
function speckle(g, w, h, strength) {
  if (!specks) {
    const rnd = random(61), data = new ImageData(512, 512);
    for (let i = 0; i < data.data.length; i += 4) {
      data.data.fill(rnd() > 0.5 ? 255 : 0, i, i + 3);
      data.data[i + 3] = rnd() * 255;
    }
    specks = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
    specks.getContext('2d').putImageData(data, 0, 0);
  }
  g.globalAlpha = strength;
  g.fillStyle = g.createPattern(specks, 'repeat');
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;
}

export function fabric(hue, saturation, lightness, size = [0.4, 0.4]) {
  const rnd = random(hue * 5 + lightness);
  return paint(256, 256, (g, w, h) => {
    g.fillStyle = `hsl(${hue} ${saturation}% ${lightness}%)`;
    g.fillRect(0, 0, w, h);
    // Threads going over and under each other, some a little lighter or darker than the rest.
    for (const across of [true, false]) {
      for (let i = 0; i < w; i += 2) {
        const tone = rnd() > 0.5 ? '255,255,255' : '0,0,0', strength = rnd() ** 2 * 0.05;
        for (let k = across ? 0 : 4; k < h; k += 8) {
          g.fillStyle = `rgba(${tone}, ${strength + rnd() * 0.05})`;
          if (across) g.fillRect(k + (i % 4) * 2, i, 6, 2);
          else g.fillRect(i, k + (i % 4) * 2, 2, 6);
        }
      }
    }
  }, { size });
}

// Loops of thick yarn lying every way.
export function loops(hue, saturation, lightness) {
  const rnd = random(hue * 3 + lightness);
  return paint(256, 256, (g, w, h) => {
    g.fillStyle = `hsl(${hue} ${saturation}% ${lightness}%)`;
    g.fillRect(0, 0, w, h);
    g.lineWidth = 2.4;
    for (let i = 0; i < 5200; i++) {
      const x = rnd() * w, y = rnd() * h, r = 2.5 + rnd() * 3.5, turn = rnd() * 7, tone = (rnd() - 0.5) * 13;
      g.strokeStyle = `hsl(${hue} ${saturation}% ${lightness + tone}% / 0.5)`;
      // What runs over one side comes back in at the other.
      for (const dx of x < 8 ? [0, w] : x > w - 8 ? [0, -w] : [0]) {
        for (const dy of y < 8 ? [0, h] : y > h - 8 ? [0, -h] : [0]) {
          g.beginPath();
          g.arc(x + dx, y + dy, r, turn, turn + 4);
          g.stroke();
        }
      }
    }
  }, { size: [0.35, 0.35] });
}

export function grain(hue, saturation, lightness) {
  const rnd = random(lightness * 13);
  return paint(512, 512, (g, w, h) => {
    g.fillStyle = `hsl(${hue} ${saturation}% ${lightness}%)`;
    g.fillRect(0, 0, w, h);
    // Broad soft bands of the year's growth, then fine pores.
    for (const [count, wide, strength] of [[46, 26, 0.05], [900, 1.1, 0.1]]) {
      for (let i = 0; i < count; i++) {
        g.strokeStyle = `rgba(${rnd() > 0.5 ? '45,28,14' : '215,180,140'}, ${rnd() * strength})`;
        g.lineWidth = 0.5 + rnd() * wide;
        const x = rnd() * w, bend = Math.sin(x * 0.021) * 22;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + bend + (rnd() - 0.5) * 6, h * 0.33, x + bend * 0.6 + (rnd() - 0.5) * 6, h * 0.66, x, h);
        g.stroke();
      }
    }
  });
}

// Sprays of leaves on nothing, in quarters: two broad ones above, a fine one and bark below. Near white, so that each
// tree can be tinted its own colour.
export function leaves(size = 1024) {
  const rnd = random(29), half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });

  function leaf(x, y, length, wide, turn, light) {
    const hue = 74 + rnd() * 34, strong = 14 + rnd() * 16;
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    // One half of a leaf catches more light than the other.
    for (const side of [-1, 1]) {
      g.fillStyle = `hsl(${hue} ${strong}% ${light * (side > 0 ? 1 : 0.8)}%)`;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(length * 0.25, side * wide * 0.75, length * 0.7, side * wide * 0.6, length, 0);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  // Twigs of uneven length fan out from the middle with leaves along both sides; those on top are drawn last and are
  // the lightest.
  function sprig(left, top, twigs, count, length, wide) {
    g.save();
    g.beginPath();
    g.rect(left, top, half, half);
    g.clip();
    const cx = left + half / 2, cy = top + half / 2, whole = half * 0.48 - length * 1.35;
    const lines = Array.from({ length: twigs }, (_, i) => {
      const a = (i / twigs) * Math.PI * 2 + rnd() * 0.7, far = whole * (0.5 + 0.5 * rnd()), bend = (rnd() - 0.5) * 0.9;
      return (t) => [cx + Math.cos(a + bend * (1 - t)) * far * t, cy + Math.sin(a + bend * (1 - t)) * far * t, a];
    });
    g.strokeStyle = 'hsl(34 20% 30%)';
    g.lineWidth = half * 0.006;
    for (const at of lines) {
      g.beginPath();
      g.moveTo(cx, cy);
      for (let t = 0.25; t <= 1; t += 0.25) g.lineTo(...at(t));
      g.stroke();
    }
    for (let i = 0; i < count; i++) {
      const [x, y, a] = lines[i % twigs](0.12 + 0.88 * Math.sqrt(rnd())), light = 34 + (i / count) ** 1.4 * 46 + rnd() * 14;
      leaf(x + (rnd() - 0.5) * length * 0.8, y + (rnd() - 0.5) * length * 0.8, length * (0.65 + rnd() * 0.6), wide, a + (rnd() > 0.5 ? 1 : -1) * (0.3 + rnd() * 1.1), light);
    }
    g.restore();
  }
  sprig(0, 0, 13, 250, half * 0.1, half * 0.05);
  sprig(half, 0, 11, 230, half * 0.11, half * 0.046);
  sprig(0, half, 19, 560, half * 0.06, half * 0.03);
  g.fillStyle = 'hsl(30 16% 34%)';
  g.fillRect(half, half, half, half);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `hsla(${26 + rnd() * 14} 16% ${18 + rnd() * 40}% / 0.4)`;
    g.fillRect(half + rnd() * half, half + rnd() * half, 2 + rnd() * 5, 12 + rnd() * 60);
  }

  // Seen from afar a leaf is smaller than a dot of the picture. Plain averaging would thin the crowns out with distance,
  // so in every smaller copy the leaves are made as much wider as it takes to cover the same share.
  let data = g.getImageData(0, 0, size, size).data, side = size;
  const spread = [150, 156, 120];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 0) data.set(spread, i);
  const covered = (pixels, gain) => {
    let count = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] * gain > 127) count++;
    return count / (pixels.length / 4);
  };
  const share = covered(data, 1), levels = [{ data, width: size, height: size }];
  while (side > 8) {
    const next = side / 2, small = new Uint8ClampedArray(next * next * 4);
    for (let y = 0; y < next; y++) {
      for (let x = 0; x < next; x++) {
        const from = [0, 4, side * 4, side * 4 + 4].map((k) => (y * 2 * side + x * 2) * 4 + k), to = (y * next + x) * 4;
        const alpha = from.reduce((sum, i) => sum + data[i + 3], 0);
        for (let c = 0; c < 3; c++) small[to + c] = from.reduce((sum, i) => sum + data[i + c] * (alpha ? data[i + 3] : 1), 0) / (alpha || 4);
        small[to + 3] = alpha / 4;
      }
    }
    let few = 1, many = 8;
    for (let k = 0; k < 9; k++) {
      const gain = (few + many) / 2;
      if (covered(small, gain) < share) few = gain;
      else many = gain;
    }
    levels.push({ data: small.map((v, i) => (i % 4 === 3 ? v * many : v)), width: next, height: next });
    data = small;
    side = next;
  }
  const texture = new THREE.DataTexture(levels[0].data, size, size);
  Object.assign(texture, {
    mipmaps: levels, colorSpace: THREE.SRGBColorSpace, flipY: false, generateMipmaps: false, anisotropy: 4,
    magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, needsUpdate: true,
  });
  return texture;
}

export function lawn(hue, saturation, lightness, size) {
  const rnd = random(hue * 3 + lightness);
  return paint(512, 512, (g, w, h) => {
    g.fillStyle = `hsl(${hue} ${saturation}% ${lightness}%)`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `hsla(${hue + (rnd() - 0.5) * 26} ${saturation}% ${lightness + (rnd() - 0.5) * 18}% / 0.3)`;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 8 + rnd() * 46, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `hsla(${hue + (rnd() - 0.5) * 20} ${saturation + 8}% ${lightness + (rnd() - 0.5) * 30}% / 0.7)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 2 + rnd() * 5);
    }
    // Mown stripes.
    g.fillStyle = 'rgba(255, 255, 255, 0.06)';
    g.fillRect(0, 0, w / 2, h);
  }, { size: [size, size] });
}

// Soft shading painted where surfaces meet, in place of costly real-time ambient occlusion.
// Light stone slabs with joints and a slight difference in tone from slab to slab.
export function slabs() {
  const rnd = random(311);
  return paint(512, 512, (g, w, h) => {
    const count = 4, step = w / count;
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < count; j++) {
        g.fillStyle = `hsl(${34 + rnd() * 6} ${10 + rnd() * 6}% ${68 + rnd() * 6}%)`;
        g.fillRect(i * step, j * step, step, step);
        g.fillStyle = 'rgba(255, 255, 255, 0.10)';
        g.fillRect(i * step, j * step, step, 3);
        for (let k = 0; k < 90; k++) {
          g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '90,80,66'}, ${0.04 + rnd() * 0.07})`;
          g.fillRect(i * step + rnd() * step, j * step + rnd() * step, 1 + rnd() * 3, 1 + rnd() * 3);
        }
      }
    }
    g.strokeStyle = 'rgba(96, 86, 72, 0.55)';
    g.lineWidth = 3;
    for (let k = 0; k <= count; k++) {
      g.beginPath(); g.moveTo(k * step, 0); g.lineTo(k * step, h); g.stroke();
      g.beginPath(); g.moveTo(0, k * step); g.lineTo(w, k * step); g.stroke();
    }
  }, { size: [6, 6] });
}

// Slight waves on still water, as a map of normals.
export function ripples() {
  const rnd = random(59), size = 256, data = new Uint8Array(size * size * 4);
  // Whole numbers of waves across the tile, so that its edges meet.
  const waves = Array.from({ length: 14 }, () => [Math.round((rnd() - 0.5) * 18), Math.round((rnd() - 0.5) * 18), rnd() * 6]);
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) / size) * Math.PI * 2, y = (Math.floor(i / size) / size) * Math.PI * 2;
    let dx = 0, dy = 0;
    for (const [kx, ky, phase] of waves) {
      const slope = Math.cos(kx * x + ky * y + phase) / waves.length;
      dx += slope * Math.sign(kx);
      dy += slope * Math.sign(ky);
    }
    data.set([128 + dx * 120, 128 + dy * 120, 255, 255], i * 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.repeat.set(1 / 7, 1 / 7);
  map.needsUpdate = true;
  return map;
}

// Cool grey granite slabs in running bond; one tile of the texture covers 4.8 m, so a slab is 1.2 by 0.6 m.
export function granite() {
  const rnd = random(421);
  return paint(512, 512, (g, w, h) => {
    const rows = 8, cols = 4, bw = w / cols, bh = h / rows;
    for (let row = 0; row < rows; row++) {
      for (let col = -1; col < cols; col++) {
        const x = col * bw + (row % 2 ? bw / 2 : 0), y = row * bh;
        g.fillStyle = `hsl(${30 + rnd() * 10} ${5 + rnd() * 6}% ${68 + rnd() * 6}%)`;
        g.fillRect(x, y, bw, bh);
        for (let k = 0; k < 40; k++) {
          g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '80,74,68'}, ${0.04 + rnd() * 0.07})`;
          g.fillRect(x + rnd() * bw, y + rnd() * bh, 1 + rnd() * 3, 1 + rnd() * 2);
        }
        g.strokeStyle = 'rgba(92, 88, 82, 0.55)';
        g.lineWidth = 2;
        g.strokeRect(x, y, bw, bh);
      }
    }
  }, { size: [4.8, 4.8] });
}

// Small pavers in running bond, in a few warm tones.
export function pavers() {
  const rnd = random(137);
  const tones = [[34, 10, 74], [30, 14, 68], [36, 8, 80], [28, 14, 63], [38, 8, 72]];
  return paint(512, 512, (g, w, h) => {
    const bw = 64, bh = 32;
    g.fillStyle = 'rgb(120, 108, 94)';
    g.fillRect(0, 0, w, h);
    for (let row = 0; row * bh < h; row++) {
      for (let col = -1; col * bw < w; col++) {
        const x = col * bw + (row % 2 ? bw / 2 : 0), [hue, sat, light] = tones[Math.floor(rnd() * tones.length)];
        g.fillStyle = `hsl(${hue} ${sat}% ${light + (rnd() - 0.5) * 6}%)`;
        g.fillRect(x + 1.5, row * bh + 1.5, bw - 3, bh - 3);
      }
    }
  }, { size: [4, 4] });
}

// Upright boards of a fence with gaps between them; one tile covers a panel.
export function slats() {
  const rnd = random(97);
  return paint(512, 64, (g, w, h) => {
    g.fillStyle = 'rgb(44, 38, 33)';
    g.fillRect(0, 0, w, h);
    const count = 16, step = w / count;
    for (let i = 0; i < count; i++) {
      const light = 34 + rnd() * 8;
      g.fillStyle = `hsl(26 26% ${light}%)`;
      g.fillRect(i * step + 3, 0, step - 6, h);
      g.fillStyle = `hsl(28 26% ${light + 9}%)`;
      g.fillRect(i * step + 3, 0, 3, h);
    }
  });
}

export function softPatch() {
  return paint(256, 256, (g, w, h) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.filter = 'blur(22px)';
    g.fillStyle = '#fff';
    g.beginPath();
    g.roundRect(48, 48, w - 96, h - 96, 28);
    g.fill();
  }, { color: false });
}

export function softEdge() {
  return paint(4, 128, (g, w, h) => {
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, '#fff');
    fade.addColorStop(0.35, '#5a5a5a');
    fade.addColorStop(1, '#000');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  }, { color: false });
}

// Pictures for the walls in the colours of the finish: four wide ones, then four upright ones. `tones` are the accents.
export function painting(which, tones) {
  const rnd = random(which * 97 + 5), css = (hex, light = 0) => `#${new THREE.Color(hex).offsetHSL(0, 0, light).getHexString()}`;
  const paper = '#f1ebe0', ink = '#2b2f33', [a, b, c, d] = tones, upright = which > 3;
  return paint(upright ? 288 : 480, upright ? 400 : 320, (g, w, h) => {
    const ground = (from, to = from) => {
      const fill = g.createLinearGradient(0, 0, 0, h);
      fill.addColorStop(0, from);
      fill.addColorStop(1, to);
      g.fillStyle = fill;
      g.fillRect(0, 0, w, h);
    };
    const disc = (x, y, r, fill, from = 0, to = 7) => {
      g.fillStyle = fill;
      g.beginPath();
      g.arc(x * w, y * h, r * w, from, to);
      g.fill();
    };
    [
      // Ranges of mountains one behind the other, under a low sun.
      () => {
        ground(css(c, 0.1), css(a, 0.14));
        disc(0.68, 0.34, 0.07, '#fff6e4');
        for (let k = 0; k < 5; k++) {
          const base = h * (0.42 + k * 0.13), high = h * (0.2 - k * 0.022), turn = rnd() * 9;
          g.fillStyle = css(k % 2 ? a : d, 0.06 - k * 0.075);
          g.beginPath();
          g.moveTo(0, h);
          for (let x = 0; x <= w; x += 4) {
            const t = x / w, ridge = Math.abs(Math.sin(t * 5 + turn)) * 0.6 + Math.abs(Math.sin(t * 13 + turn * 2)) * 0.26 + Math.sin(t * 47 + turn) * 0.05;
            g.lineTo(x, base - ridge * high);
          }
          g.lineTo(w, h);
          g.fill();
        }
      },
      // Soft fields of colour.
      () => {
        ground(css(c, 0.05));
        g.filter = 'blur(5px)';
        for (const [y, tall, tone] of [[0.07, 0.36, a], [0.48, 0.16, d], [0.69, 0.24, b]]) {
          g.fillStyle = css(tone, -0.04);
          g.fillRect(w * 0.07, h * y, w * 0.86, h * tall);
        }
        g.filter = 'none';
      },
      // Half circles and bars.
      () => {
        ground(paper);
        disc(0.3, 0.62, 0.21, css(a, -0.06), Math.PI, 2 * Math.PI);
        disc(0.3, 0.64, 0.21, css(b, -0.12), 0, Math.PI);
        disc(0.7, 0.36, 0.14, css(d, -0.08));
        g.fillStyle = ink;
        g.fillRect(w * 0.56, h * 0.62, w * 0.3, h * 0.025);
        g.fillStyle = css(c, -0.14);
        g.fillRect(w * 0.56, h * 0.7, w * 0.2, h * 0.14);
      },
      // The sea.
      () => {
        ground(css(b, 0.12), css(c, 0.08));
        const water = g.createLinearGradient(0, h * 0.56, 0, h);
        water.addColorStop(0, css(a, -0.1));
        water.addColorStop(1, css(a, -0.28));
        g.fillStyle = water;
        g.fillRect(0, h * 0.56, w, h);
        for (let k = 0; k < 160; k++) {
          const y = 0.57 + rnd() ** 1.6 * 0.42;
          g.fillStyle = `rgba(255, 252, 244, ${0.05 + rnd() * 0.18})`;
          g.fillRect(rnd() * w, y * h, 10 + rnd() * 90 * y, 1 + rnd() * 2);
        }
      },
      // A branch.
      () => {
        ground(paper);
        g.strokeStyle = g.fillStyle = css(a, -0.3);
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(w * 0.46, h * 0.94);
        g.quadraticCurveTo(w * 0.42, h * 0.5, w * 0.58, h * 0.1);
        g.stroke();
        for (let k = 0; k < 13; k++) {
          const t = 0.08 + k * 0.07, x = w * (0.46 * (1 - t) ** 2 + 0.84 * t * (1 - t) + 0.58 * t * t), y = h * (0.94 * (1 - t) ** 2 + t * (1 - t) + 0.1 * t * t);
          g.save();
          g.translate(x, y);
          g.rotate((k % 2 ? 0.95 : -0.95) - 0.1);
          g.scale(1, 2.5 - t);
          g.globalAlpha = 0.75 + rnd() * 0.25;
          g.beginPath();
          g.ellipse(0, -w * 0.048, w * 0.036, w * 0.048, 0, 0, 7);
          g.fill();
          g.restore();
        }
      },
      // Arches in arches.
      () => {
        ground(css(c, 0.1));
        [d, b, a, c].forEach((tone, k) => {
          const r = 0.36 - k * 0.085;
          disc(0.5, 0.44, r, css(tone, -0.06 - k * 0.03), Math.PI, 2 * Math.PI);
          g.fillRect(w * (0.5 - r), h * 0.439, w * r * 2, h * 0.46);
        });
      },
      // One line drawn round and round.
      () => {
        ground(paper);
        g.strokeStyle = ink;
        g.lineWidth = 2.6;
        g.beginPath();
        for (let k = 0; k <= 400; k++) {
          const t = (k / 400) * Math.PI * 2, x = 0.5 + 0.27 * Math.sin(3 * t + 0.6) + 0.07 * Math.sin(5 * t), y = 0.5 + 0.33 * Math.sin(2 * t) + 0.05 * Math.cos(7 * t);
          g[k ? 'lineTo' : 'moveTo'](x * w, y * h);
        }
        g.stroke();
        disc(0.67, 0.29, 0.09, css(a, -0.08));
      },
      // The sun over hills.
      () => {
        ground(css(c, 0.08));
        disc(0.5, 0.33, 0.2, css(b, -0.14));
        [[0.62, d], [0.75, a], [0.88, b]].forEach(([y, tone], k) => {
          g.fillStyle = css(tone, -0.08 - k * 0.05);
          g.beginPath();
          g.moveTo(0, h);
          for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (y + 0.05 * Math.sin((x / w) * 4 + k * 2.2)));
          g.lineTo(w, h);
          g.fill();
        });
      },
    ][which]();
    // Canvas shows through.
    speckle(g, w, h, 0.06);
  });
}

// A carpet laid over the whole of its rug: 1 is round, with rings; 2 has fine lines and a border.
export function carpet(which, [hue, saturation, lightness]) {
  const tone = (step) => `hsl(${hue} ${saturation}% ${lightness + step}%)`;
  return paint(512, 512, (g, w, h) => {
    g.fillStyle = tone(0);
    g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    if (which === 1) {
      g.strokeStyle = tone(lightness > 60 ? -13 : 14);
      for (const [r, wide] of [[0.46, 9], [0.33, 4], [0.31, 4], [0.17, 14]]) {
        g.lineWidth = wide;
        g.beginPath();
        g.arc(w / 2, h / 2, r * w, 0, 7);
        g.stroke();
      }
    } else {
      g.fillStyle = tone(lightness > 60 ? -11 : 12);
      for (let y = 44; y < h - 40; y += 21) g.fillRect(40, y, w - 80, 4);
      g.lineWidth = 6;
      g.strokeStyle = tone(lightness > 60 ? -22 : 22);
      g.strokeRect(20, 20, w - 40, h - 40);
    }
    speckle(g, w, h, 0.12);
  });
}

// Large glazed tiles, 60 by 120 cm each and set upright, with veins as in marble.
export function wallTiles(hex) {
  const rnd = random(29);
  const tone = (light, alpha = 1) => `#${new THREE.Color(hex).offsetHSL(0, 0, light).getHexString()}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
  return paint(1024, 1024, (g, w, h) => {
    for (const [x, seed] of [[0, 0], [w / 2, 1]]) {
      g.save();
      g.beginPath();
      g.rect(x, 0, w / 2, h);
      g.clip();
      g.fillStyle = tone(seed * 0.008);
      g.fillRect(x, 0, w / 2, h);
      g.filter = 'blur(26px)';
      for (let i = 0; i < 16; i++) {
        g.fillStyle = tone(rnd() > 0.5 ? 0.06 : -0.09, 0.4);
        g.beginPath();
        g.ellipse(x + rnd() * w * 0.5, rnd() * h, 30 + rnd() * 90, 60 + rnd() * 190, 0.5, 0, 7);
        g.fill();
      }
      for (let i = 0; i < 7; i++) {
        g.filter = `blur(${i % 2 ? 1 : 4}px)`;
        g.strokeStyle = tone(-0.3, 0.16 + rnd() * 0.24);
        g.lineWidth = 1 + rnd() * (i % 2 ? 1.5 : 7);
        g.beginPath();
        let at = x + (rnd() * 1.2 - 0.4) * w * 0.5;
        g.moveTo(at, -10);
        for (let y = 40; y <= h + 80; y += 80) {
          const next = at + 26 + (rnd() - 0.5) * 80;
          g.quadraticCurveTo(at + (rnd() - 0.2) * 24, y, (at + next) / 2, y + 40);
          at = next;
        }
        g.stroke();
      }
      g.restore();
    }
    g.fillStyle = tone(-0.24);
    for (const x of [0, w / 2]) g.fillRect(x, 0, 3, h);
    g.fillRect(0, 0, w, 3);
  }, { size: [1.2, 1.2] });
}

// Carpet of an office: four by four squares, laid with their pile turned by a quarter each time.
export function carpetSquares(hex) {
  const rnd = random(53), n = 256, tones = Array.from({ length: 8 }, (_, i) => `#${new THREE.Color(hex).offsetHSL(0, 0, (i - 3.5) * 0.012).getHexString()}`);
  return paint(n * 4, n * 4, (g) => {
    for (let k = 0; k < 16; k++) {
      const x = (k % 4) * n, y = Math.floor(k / 4) * n, across = (k + Math.floor(k / 4)) % 2;
      for (let i = 0; i < n; i += 4) {
        g.fillStyle = tones[Math.floor(rnd() * 5) + (across ? 3 : 0)];
        if (across) g.fillRect(x, y + i, n, 4);
        else g.fillRect(x + i, y, 4, n);
      }
      g.fillStyle = 'rgba(0, 0, 0, 0.16)';
      g.fillRect(x, y, n, 1);
      g.fillRect(x, y, 1, n);
    }
    speckle(g, n * 4, n * 4, 0.14);
  }, { size: [2, 2] });
}

// The backs of books in a row.
export function spines(tones) {
  const rnd = random(77), css = (hex, light) => `#${new THREE.Color(hex).offsetHSL(0, 0, light).getHexString()}`;
  return paint(1024, 128, (g, w, h) => {
    g.fillStyle = '#1d1a17';
    g.fillRect(0, 0, w, h);
    const papers = [...tones.map((t) => css(t, -0.06)), '#efe8da', '#23303c', '#8c3f2f', '#d8c9ac', '#3f5a4c'];
    for (let x = 0; x < w;) {
      const wide = 10 + rnd() * 20, tall = h * (0.72 + rnd() * 0.26);
      g.fillStyle = papers[Math.floor(rnd() * papers.length)];
      g.fillRect(x, h - tall, wide - 1.5, tall);
      g.fillStyle = rnd() > 0.5 ? 'rgba(255, 250, 235, 0.7)' : 'rgba(20, 18, 16, 0.55)';
      g.fillRect(x + wide * 0.3, h - tall * 0.8, wide * 0.36, tall * (0.2 + rnd() * 0.3));
      g.fillRect(x + 1, h - tall * 0.14, wide - 4, 2);
      x += wide;
    }
  });
}

// Facades of the surrounding city: one tile covers four bays by four storeys. Panel houses with loggias, brick ones and
// newer ones with wide windows; near white, so that each house can have a tint of its own.
export function windows(style) {
  const rnd = random(19 + style * 7);
  return paint(1024, 1024, (g, w, h) => {
    g.fillStyle = ['#ece8de', '#e6ddd0', '#efeeea'][style];
    g.fillRect(0, 0, w, h);
    if (style === 1) {
      for (let y = 0; y < h; y += 8) {
        for (let x = (y / 8) % 2 ? -10 : 0; x < w; x += 21) {
          g.fillStyle = `rgba(96, 58, 38, ${0.05 + rnd() * 0.16})`;
          g.fillRect(x, y, 20, 7);
        }
      }
    }
    // Rain leaves streaks below the sills.
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(${rnd() > 0.6 ? '255,255,255' : '70,62,54'}, ${rnd() * 0.05})`;
      g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 16, 20 + rnd() * 90);
    }
    const pane = (x, y, wide, tall, cols) => {
      const glass = g.createLinearGradient(0, y, 0, y + tall), tone = 13 + rnd() * 14;
      glass.addColorStop(0, `hsl(208 20% ${tone + 13}%)`);
      glass.addColorStop(1, `hsl(212 16% ${tone - 4}%)`);
      g.fillStyle = '#e9e8e4';
      g.fillRect(x - 5, y - 5, wide + 10, tall + 10);
      g.fillStyle = glass;
      g.fillRect(x, y, wide, tall);
      if (rnd() < 0.45) {
        g.fillStyle = `hsla(${28 + rnd() * 24} 16% ${52 + rnd() * 26}% / 0.75)`;
        const drawn = wide * (0.2 + rnd() * 0.35);
        g.fillRect(rnd() < 0.5 ? x : x + wide - drawn, y, drawn, tall);
      }
      g.fillStyle = '#dcdbd6';
      for (let c = 1; c < cols; c++) g.fillRect(x + (wide * c) / cols - 3, y, 6, tall);
      g.fillStyle = 'rgba(0, 0, 0, 0.3)';
      g.fillRect(x, y, wide, 7);
    };
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = col * 256, y = row * 256;
        if (style === 2) pane(x + 26, y + 62, 204, 132, 3);
        else if (style === 1) pane(x + 66, y + 62, 124, 132, 2);
        else if (col % 2) pane(x + 58, y + 62, 140, 130, 2);
        else {
          // A loggia: its owners have glazed it in, or it lies open and dark.
          g.fillStyle = 'rgba(38, 38, 42, 0.92)';
          g.fillRect(x + 22, y + 30, 212, 176);
          if (rnd() < 0.6) pane(x + 28, y + 36, 200, 86, 4);
          g.fillStyle = `hsl(${30 + rnd() * 14} ${rnd() < 0.2 ? 30 : 8}% ${70 + rnd() * 16}%)`;
          g.fillRect(x + 16, y + 126, 224, 82);
          g.fillStyle = 'rgba(0, 0, 0, 0.16)';
          g.fillRect(x + 16, y + 200, 224, 10);
        }
        // The joints between the panels.
        g.fillStyle = 'rgba(66, 60, 54, 0.32)';
        if (style !== 1) g.fillRect(x, y, 3, 256);
      }
      g.fillStyle = 'rgba(66, 60, 54, 0.32)';
      g.fillRect(0, row * 256 + 250, w, 5);
    }
  });
}

export function screen() {
  return paint(256, 144, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1d3a5f');
    sky.addColorStop(0.62, '#d98b5f');
    sky.addColorStop(1, '#241c22');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#17181f';
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.62 + Math.sin(x * 0.05) * 14);
    g.lineTo(w, h);
    g.fill();
  });
}
