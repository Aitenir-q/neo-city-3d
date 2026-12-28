// The soft light between the towers. Rays sent from a coarse grid of points over the plot find how much of the sky
// each place sees, whether the ground around it is in the sun, and what colour the sunlit walls and the lamps throw
// back. This takes a moment; afterwards the materials only read two small volumes, which are mixed anew for every hour.
import * as THREE from 'three';
import { LITE } from './assets.js?v=d78660e356';

const CELLS = LITE ? [24, 10, 24] : [36, 13, 36];
const RAYS = 48;
const EDGE = 55;
// What part of the light the facades and the ground send back, and how bright shaded ground is next to sunlit.
const WALL = [0.5, 0.55, 0.6];
const SHADED = 0.45;

const uniforms = {
  skySeen: { value: null }, skyBounce: { value: null },
  skyFrom: { value: new THREE.Vector3() }, skySpan: { value: new THREE.Vector3(1, 1, 1) },
  skyLamp: { value: new THREE.Color(0) },
};

// Evenly spread over the sphere.
const DIRECTIONS = Array.from({ length: RAYS }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / RAYS, ring = Math.sqrt(1 - y * y), turn = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(turn) * ring, y, Math.sin(turn) * ring];
});

function volume() {
  const texture = new THREE.Data3DTexture(new Uint16Array(CELLS[0] * CELLS[1] * CELLS[2] * 4), ...CELLS);
  Object.assign(texture, {
    format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true,
  });
  return texture;
}

// `blocks` are the buildings as upright boxes { x, z, turn, w, d, h }, w along their own x axis.
export function createSkylight(blocks) {
  const reach = (b) => Math.hypot(b.w, b.d) / 2 + EDGE;
  const low = [Math.min(...blocks.map((b) => b.x - reach(b))), 0, Math.min(...blocks.map((b) => b.z - reach(b)))];
  const high = [Math.max(...blocks.map((b) => b.x + reach(b))), Math.max(...blocks.map((b) => b.h)) + 14, Math.max(...blocks.map((b) => b.z + reach(b)))];
  const step = CELLS.map((n, i) => (high[i] - low[i]) / n);
  uniforms.skyFrom.value.set(...low);
  uniforms.skySpan.value.set(...high).sub(uniforms.skyFrom.value);
  const boxes = blocks.map((b) => ({ ...b, cos: Math.cos(b.turn), sin: Math.sin(b.turn) }));
  const inside = (x, y, z) => boxes.some((b) => {
    const dx = x - b.x, dz = z - b.z;
    return y < b.h && Math.abs(dx * b.cos - dz * b.sin) < b.w / 2 && Math.abs(dx * b.sin + dz * b.cos) < b.d / 2;
  });

  // The nearest wall or roof along a ray: how far it is and which way it faces.
  const hit = { t: 0, x: 0, y: 0, z: 0 };
  function cast(x, y, z, ray, limit) {
    const rx = ray[0], ry = ray[1], rz = ray[2];
    hit.t = limit;
    for (let i = 0; i < boxes.length; i++) {
      const { x: cx, z: cz, w, d, h, cos, sin } = boxes[i];
      const ox = x - cx, oz = z - cz;
      const px = ox * cos - oz * sin, pz = ox * sin + oz * cos;
      const qx = rx * cos - rz * sin, qz = rx * sin + rz * cos;
      const wx = qx < 0 ? -w / 2 : w / 2, wz = qz < 0 ? -d / 2 : d / 2;
      const ax = (-wx - px) / qx, az = (-wz - pz) / qz;
      const ay = ry < 0 ? (h - y) / ry : -Infinity;
      const enter = Math.max(ax, az, ay);
      if (enter <= 0.01 || enter >= hit.t) continue;
      if (enter >= Math.min((wx - px) / qx, (wz - pz) / qz, ry > 0 ? (h - y) / ry : Infinity)) continue;
      const nx = enter === ay || enter !== ax ? 0 : -Math.sign(qx), nz = enter === ay || enter === ax ? 0 : -Math.sign(qz);
      hit.t = enter;
      hit.x = nx * cos + nz * sin;
      hit.y = enter === ay ? 1 : 0;
      hit.z = -nx * sin + nz * cos;
    }
    return hit.t < limit;
  }

  // For every direction of the sun what the points of the grid see of the sky and the ground (`open`, four numbers) and
  // how much sunlight the walls round them send back (`lit`); `walls` and `warm`, the reach of the lamps, are the same
  // at all hours. `suns` are directions towards the sun, `lamps` are [x, y, z, strength]. A generator, see steps.js.
  const [nx, ny, nz] = CELLS, count = nx * ny * nz;
  function* bake(suns, lamps) {
    const walls = new Float32Array(count), warm = new Float32Array(count);
    const lights = suns.map(() => ({ open: new Float32Array(count * 4), lit: new Float32Array(count) }));
    const sums = suns.map(() => new Float32Array(5));
    const wrong = [];
    for (let k = 0, at = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, at += 4) {
      const x = low[0] + (i + 0.5) * step[0], y = (j + 0.5) * step[1], z = low[2] + (k + 0.5) * step[2];
      if (inside(x, y, z)) { wrong.push([i, j, k]); continue; }
      let faced = 0;
      for (const sum of sums) sum.fill(0);
      for (const ray of DIRECTIONS) {
        const ground = ray[1] < 0 ? -y / ray[1] : 400;
        const wall = cast(x, y, z, ray, ground);
        const { t, x: hx, y: hy, z: hz } = hit, away = wall ? 0.3 : 0;
        const px = x + ray[0] * t + hx * away, py = Math.max(y + ray[1] * t, 0) + 0.05, pz = z + ray[2] * t + hz * away;
        if (wall) faced++;
        for (let s = 0; s < suns.length; s++) {
          const sum = sums[s], towards = suns[s];
          let open = 1;
          if (wall || ray[1] < 0) {
            const facing = wall ? hx * towards[0] + hy * towards[1] + hz * towards[2] : towards[1];
            const lit = facing > 0 && !cast(px, py, pz, towards, 600) ? facing : 0;
            if (wall) sum[4] += lit;
            open = wall ? 0 : lit ? 1 : SHADED;
          }
          sum[0] += open;
          for (let a = 0; a < 3; a++) sum[a + 1] += 2 * open * ray[a];
        }
      }
      const cell = at / 4;
      walls[cell] = faced / RAYS;
      for (const [lx, ly, lz, strength] of lamps) warm[cell] += strength / (24 + (x - lx) ** 2 + (y - ly) ** 2 + (z - lz) ** 2);
      lights.forEach(({ open, lit }, s) => {
        for (let v = 0; v < 4; v++) open[at + v] = sums[s][v] / RAYS;
        lit[cell] = sums[s][4] / RAYS;
      });
      if (i === nx - 1 && (suns.length > 1 || j % 4 === 3)) yield;
    }

    // A point inside a building sees nothing; it takes the light of its neighbours outside, or dark spots would
    // show through the walls.
    const layers = [[walls, 1], [warm, 1], ...lights.flatMap(({ open, lit }) => [[open, 4], [lit, 1]])];
    let left = wrong;
    while (left.length) {
      const next = [], filled = [];
      const dark = new Set(left.map(([i, j, k]) => i + nx * (j + ny * k)));
      for (const [i, j, k] of left) {
        const from = [];
        for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) {
          const [a, c, e] = [i + di, j + dj, k + dk];
          if (a < 0 || c < 0 || e < 0 || a >= nx || c >= ny || e >= nz) continue;
          const near = a + nx * (c + ny * e);
          if (!dark.has(near)) from.push(near);
        }
        if (from.length) filled.push([i + nx * (j + ny * k), from]);
        else next.push([i, j, k]);
      }
      for (const [layer, width] of layers) {
        for (const [at, from] of filled) {
          for (let v = 0; v < width; v++) layer[at * width + v] = from.reduce((sum, near) => sum + layer[near * width + v], 0) / from.length;
        }
      }
      if (next.length === left.length) break;
      left = next;
    }
    return { walls, warm, lights };
  }

  // Shows the light `k` of the way from the first baked sun to the second. `sun` and `sky` are colours times strength.
  const seen = volume(), bounce = volume();
  function use({ walls, warm }, first, second, k, { sun, sky, lamp }) {
    const half = THREE.DataUtils.toHalfFloat, a = seen.image.data, b = bounce.image.data;
    for (let at = 0; at < count; at++) {
      for (let v = at * 4; v < at * 4 + 4; v++) a[v] = half(first.open[v] + (second.open[v] - first.open[v]) * k);
      const lit = first.lit[at] + (second.lit[at] - first.lit[at]) * k, round = 0.5 * walls[at];
      for (let v = 0; v < 3; v++) b[at * 4 + v] = half(WALL[v] * (lit * sun[v] + round * sky[v]));
      b[at * 4 + 3] = half(warm[at]);
    }
    seen.needsUpdate = bounce.needsUpdate = true;
    uniforms.skySeen.value = seen;
    uniforms.skyBounce.value = bounce;
    uniforms.skyLamp.value.copy(lamp);
  }
  return { bake, use };
}

// Makes a material read the soft light. Must be called before the material is first drawn.
export function skylit(material) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `varying vec3 vPlace;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 place = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        place = instanceMatrix * place;
      #endif
      vPlace = ( modelMatrix * place ).xyz;`);
    shader.fragmentShader = `uniform sampler3D skySeen; uniform sampler3D skyBounce; uniform vec3 skyFrom; uniform vec3 skySpan; uniform vec3 skyLamp;
      varying vec3 vPlace;\n${shader.fragmentShader}`
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      {
        vec3 facing = transformDirectionByInverseViewMatrix( geometryNormal, viewMatrix );
        // Read a little off the surface, clear of the points inside the walls.
        vec3 at = ( vPlace + facing * 3.5 - skyFrom ) / skySpan;
        vec3 rim = smoothstep( vec3( 0.0 ), vec3( 0.12 ), at ) * ( 1.0 - smoothstep( vec3( 0.88 ), vec3( 1.0 ), at ) );
        float within = rim.x * rim.z * ( 1.0 - smoothstep( 0.93, 1.0, at.y ) );
        // Most of the land and of the woods lies outside.
        if ( within > 0.0 ) {
          vec4 seen = textureLod( skySeen, at, 0.0 );
          vec4 bounce = textureLod( skyBounce, at, 0.0 );
          float open = mix( 1.0, clamp( seen.x + dot( seen.yzw, facing ), 0.25, 1.0 ), within );
          // Lamps hang below the ceilings of the passages, but light mostly what stands beside them.
          irradiance = irradiance * open + ( bounce.rgb * ( 1.0 - 0.5 * facing.y ) + skyLamp * bounce.a * ( 1.0 - 0.5 * abs( facing.y ) ) ) * within;
          iblIrradiance *= open;
          #ifdef STANDARD
            radiance *= mix( open, 1.0, metalnessFactor );
          #endif
        }
      }`);
  };
  material.customProgramCacheKey = () => `${key}/skylit`;
}
