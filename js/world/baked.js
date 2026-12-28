// The light of a flat, worked out beforehand by following its rays from wall to wall (tools/bake_light.js). It comes as
// layers: an even sky, the sunlit ground, the lamps, and what the sun throws back when it shines from sixteen
// directions. For every hour they are mixed into one picture, which the surfaces then simply wear, so that a room costs
// less to draw than with lamps. The straight sun itself is cast as everywhere else.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDINGS } from '../data/project.js?v=d78660e356';
import { pointInPolygon } from '../model/layout.js?v=d78660e356';
import { LITE, VERSION } from './assets.js?v=d78660e356';
import { placeOnPicture, surfacesOf } from './charts.js?v=d78660e356';

const ROOT = 'assets/light';
// Sky, ground and lamps come first; the rest are beams of the sun.
const EVEN = 3;
const EYE = 1.45;
// The layer of what belongs to a flat, for drawing it without the town.
const INDOORS = 1;
const SUNK = 0.002;
// How brightly the lamps themselves shine beside the light they give.
const GLOW = { lamp: 3, bulb: 3, globe: 1.5, shade: 1.1 };

// The name of a flat's or an office's light. Houses with the same layouts share it.
export function lightName(b, { id, mirrored }) {
  return `${BUILDINGS.find((other) => other.layout === b.layout).id}-${id}${mirrored ? '-m' : ''}`;
}

export async function loadLight(name, style) {
  const images = new THREE.TextureLoader();
  const [info, ...sheets] = await Promise.all([
    fetch(`${ROOT}/${name}.json${VERSION}`).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.json(); }),
    ...['even', 'sun'].map((part) => images.loadAsync(`${ROOT}/${name}-${style}-${part}${LITE ? '-lite' : ''}.webp${VERSION}`)),
  ]);
  for (const sheet of sheets) Object.assign(sheet, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter });
  return { ...info, ...info.styles[style], sheets };
}

const MIXER = {
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: `
    uniform sampler2D even, sun; uniform vec3 evenLight[ 3 ], sunLight[ 4 ], white; uniform vec2 sunCell[ 4 ];
    uniform float gamma, vivid, usual;
    varying vec2 vUv;
    vec3 unpacked( vec3 stored ) {
      float grey = dot( stored, vec3( 0.2126, 0.7152, 0.0722 ) );
      return pow( max( grey + ( stored - grey ) / vivid, 0.0 ), vec3( gamma ) );
    }
    void main() {
      vec3 light = unpacked( texture2D( even, vUv / 2.0 ).rgb ) * evenLight[ 0 ]
        + unpacked( texture2D( even, vUv / 2.0 + vec2( 0.5, 0.0 ) ).rgb ) * evenLight[ 1 ]
        + unpacked( texture2D( even, vUv / 2.0 + vec2( 0.0, 0.5 ) ).rgb ) * evenLight[ 2 ];
      for ( int i = 0; i < 4; i ++ ) light += unpacked( texture2D( sun, ( vUv + sunCell[ i ] ) / 4.0 ).rgb ) * sunLight[ i ];
      // Between the window and the far end of a room lies more than a picture can show: like the eye, evens it out a little.
      light *= white * pow( max( dot( light, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.02 * usual ) / usual, - 0.45 );
      gl_FragColor = vec4( light, 1.0 );
    }`,
};

// The largest upright box that fits a room, for working out where a mirrored ray meets its walls.
function boxOf({ poly }, height) {
  const xs = [...new Set(poly.filter((_, i) => i % 2 === 0))], zs = [...new Set(poly.filter((_, i) => i % 2 === 1))];
  let best = null;
  for (const x0 of xs) for (const x1 of xs) for (const z0 of zs) for (const z1 of zs) {
    const area = (x1 - x0) * (z1 - z0);
    if (x1 <= x0 || z1 <= z0 || area <= (best?.area ?? 0)) continue;
    const spots = [0.02, 0.35, 0.65, 0.98].flatMap((u) => [0.02, 0.35, 0.65, 0.98].map((v) => [x0 + (x1 - x0) * u, z0 + (z1 - z0) * v]));
    if (spots.every(([x, z]) => pointInPolygon(x, z, poly))) best = { area, low: new THREE.Vector3(x0, 0, z0), high: new THREE.Vector3(x1, height, z1) };
  }
  return best;
}

// Makes the surfaces of a flat wear their light. `holder` has the flat built with `baked` (interior.js) and is emptied.
export function createBaked({ renderer, holder, layout, height, light }) {
  const size = light.size.map((side) => (LITE ? side / 2 : side));
  const picture = new THREE.WebGLRenderTarget(...size, { type: THREE.HalfFloatType, depthBuffer: false });
  picture.texture.channel = 1;
  const uniforms = {
    even: { value: light.sheets[0] }, sun: { value: light.sheets[1] }, gamma: { value: light.gamma }, vivid: { value: light.vivid },
    usual: { value: 1 }, white: { value: new THREE.Vector3() },
    evenLight: { value: Array.from({ length: EVEN }, () => new THREE.Vector3()) },
    sunLight: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
    sunCell: { value: Array.from({ length: 4 }, () => new THREE.Vector2()) },
  };
  const mixer = new FullScreenQuad(new THREE.ShaderMaterial({ ...MIXER, uniforms, depthTest: false, depthWrite: false }));

  // What each room mirrors: seen from its middle, and laid onto its walls.
  const toFlat = { value: new THREE.Matrix4() };
  // See pastWindows in grade.js.
  const inner = { value: 1 }, rays = { value: new THREE.Color(1, 1, 1) };
  const pmrem = new THREE.PMREMGenerator(renderer), cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const town = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  // Worn until a room has a picture of its own.
  const blank = pmrem.fromCubemap(cube.texture);
  const rooms = layout.rooms.map((room) => {
    const box = boxOf(room, height), at = box.low.clone().lerp(box.high, 0.5).setY(EYE);
    return { ...box, at, mirror: null, wearing: [] };
  });
  const roomAt = (x, z) => Math.max(0, layout.rooms.findIndex((r) => pointInPolygon(x, z, r.poly)));

  // Whatever shines by itself does so as the lamps do.
  const glowing = [];
  const dressed = new Map();
  function dress(material, room, model) {
    const key = `${material.uuid}:${room}:${model}`;
    if (dressed.has(key)) return dressed.get(key);
    const own = material.clone(), { low, high, at, wearing } = rooms[room];
    wearing.push(own);
    own.lightMap = picture.texture;
    own.envMap = blank.texture;
    own.envMapIntensity = 1;
    // By default the far side of a thing casts its shadow, and what stands against a wall would catch the sun behind it.
    own.shadowSide = THREE.DoubleSide;
    // A picture of its own that shines, as on a television, would outshine these rooms, whose exposure is far longer.
    if (own.emissiveMap) own.emissiveIntensity *= 0.3;
    own.customProgramCacheKey = () => (model ? 'baked model' : 'baked');
    own.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { roomLow: { value: low }, roomHigh: { value: high }, mirrorAt: { value: at }, toFlat, inner, rays });
      // Furniture of one kind is drawn at once; where in the picture each piece has its light goes along with it.
      if (model) {
        shader.vertexShader = `attribute vec4 lightRect;\n${shader.vertexShader}`
          .replace('#include <uv_vertex>', '#include <uv_vertex>\n vLightMapUv = lightRect.xy + uv * lightRect.zw;');
      }
      shader.fragmentShader = `uniform vec3 roomLow, roomHigh, mirrorAt, rays; uniform mat4 toFlat; uniform float inner;\n${shader.fragmentShader}`
        .replace('#include <opaque_fragment>', 'outgoingLight *= inner;\n#include <opaque_fragment>')
        .replace('#include <lights_fragment_maps>', `
          reflectedLight.directDiffuse *= rays;
          reflectedLight.directSpecular *= rays;
          // The light was worked out for the smooth surface; its grain is brought out by how far it leans.
          float lean = saturate( dot( geometryNormal, nonPerturbedNormal ) );
          irradiance = texture2D( lightMap, vLightMapUv ).rgb * lean * lean;
          vec3 bounce = normalize( mix( reflect( - geometryViewDir, geometryNormal ), geometryNormal, pow4( material.roughness ) ) );
          vec3 way = mat3( toFlat ) * ( vec4( bounce, 0.0 ) * viewMatrix ).xyz;
          vec3 from = clamp( ( toFlat * vec4( ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition, 1.0 ) ).xyz, roomLow, roomHigh );
          vec3 reach = ( mix( roomLow, roomHigh, step( 0.0, way ) ) - from ) / ( way + step( abs( way ), vec3( 1e-5 ) ) * 1e-5 );
          way = from + way * min( min( reach.x, reach.y ), reach.z ) - mirrorAt;
          radiance = textureLod( envMap, way * mat3( toFlat ), roughnessToMip( material.roughness ) ).rgb * envMapIntensity / inner;
          // Corners that hardly any light gets into have nothing to mirror either.
          vec3 open = PI * textureLod( envMap, ( vec4( nonPerturbedNormal, 0.0 ) * viewMatrix ).xyz, ENVMAP_MAX_LOD ).rgb / inner;
          radiance *= saturate( luminance( irradiance ) / max( luminance( open ), 1e-4 ) );`);
    };
    if (GLOW[own.name]) glowing.push(own);
    dressed.set(key, own);
    return own;
  }

  const group = new THREE.Group();
  const { surfaces } = surfacesOf(holder);
  const batches = new Map(), repeated = new Map();
  const file = (map, key, make) => map.get(key) ?? map.set(key, make()).get(key);
  for (const surface of surfaces) {
    const { mesh, matrix, model, geometry, charts, chartOf, first } = surface;
    if (model) {
      const at = new THREE.Vector3().setFromMatrixPosition(matrix), room = roomAt(at.x, at.z);
      file(repeated, `${mesh.geometry.uuid}:${mesh.material.uuid}:${room}`, () => ({ mesh, room, places: [] })).places.push({ matrix, first });
      continue;
    }
    const { material, castShadow } = mesh, p = geometry.attributes.position, n = geometry.attributes.normal, uv = geometry.attributes.uv;
    // Wall plaster keeps the same grain size whatever the length of the wall.
    if (material.userData.metric) {
      for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > Math.abs(n.getZ(i)) ? p.getZ(i) : p.getX(i), p.getY(i));
    }
    geometry.setAttribute('uv1', new THREE.BufferAttribute(placeOnPicture(surface, light.rects, light.size), 2));
    // Hidden faces often lie in one plane with the visible ones, through which they would flicker.
    for (let v = 0; v < p.count; v++) {
      if (light.rects[(first + chartOf[Math.floor(v / 3)]) * 4 + 2]) continue;
      p.setXYZ(v, p.getX(v) - n.getX(v) * SUNK, p.getY(v) - n.getY(v) * SUNK, p.getZ(v) - n.getZ(v) * SUNK);
    }
    // Both sides of a wall are one box but belong to two rooms.
    const corner = new THREE.Vector3(), facing = new THREE.Vector3();
    const roomOf = charts.map((_, c) => {
      const triangles = [...chartOf.keys()].filter((t) => chartOf[t] === c), middle = new THREE.Vector3();
      facing.fromBufferAttribute(n, triangles[0] * 3);
      for (const t of triangles) for (const v of [0, 1, 2]) middle.add(corner.fromBufferAttribute(p, t * 3 + v));
      middle.divideScalar(triangles.length * 3).addScaledVector(facing, 0.15);
      return roomAt(middle.x, middle.z);
    });
    for (const room of new Set(roomOf)) {
      const wanted = [...chartOf.keys()].filter((t) => roomOf[chartOf[t]] === room);
      const part = new THREE.BufferGeometry();
      for (const [key, width] of [['position', 3], ['normal', 3], ['uv', 2], ['uv1', 2]]) {
        const from = geometry.attributes[key].array, list = new Float32Array(wanted.length * 3 * width);
        wanted.forEach((t, i) => list.set(from.subarray(t * 3 * width, (t + 1) * 3 * width), i * 3 * width));
        part.setAttribute(key, new THREE.BufferAttribute(list, width));
      }
      file(batches, `${material.uuid}:${room}:${castShadow}`, () => ({ material, room, castShadow, parts: [] })).parts.push(part);
    }
    geometry.dispose();
  }
  for (const { material, room, castShadow, parts } of batches.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), dress(material, room, false));
    Object.assign(mesh, { castShadow, receiveShadow: true });
    group.add(mesh);
  }
  for (const { mesh, room, places } of repeated.values()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(mesh.geometry.index);
    for (const [key, attribute] of Object.entries(mesh.geometry.attributes)) geometry.setAttribute(key, attribute);
    geometry.setAttribute('lightRect', new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap(({ first }) => {
      const [x, y, w, h] = light.rects.slice(first * 4, first * 4 + 4);
      return [(x + 0.5) / light.size[0], (y + 0.5) / light.size[1], (w - 1) / light.size[0], (h - 1) / light.size[1]];
    })), 4));
    const all = new THREE.InstancedMesh(geometry, dress(mesh.material, room, true), places.length);
    places.forEach(({ matrix }, i) => all.setMatrixAt(i, matrix));
    all.castShadow = all.receiveShadow = true;
    all.computeBoundingSphere();
    group.add(all);
  }
  // What remains is glass.
  for (const { mesh } of surfaces) mesh.removeFromParent();
  group.add(holder);
  group.traverse((o) => o.layers.enable(INDOORS));

  const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // The part of the picture's light that a beam of the sun has, by its direction in the flat.
  function beamsFor(x, y, z) {
    const turn = ((Math.atan2(z, x) / (2 * Math.PI)) * light.azimuths + light.azimuths) % light.azimuths, a = Math.floor(turn), k = turn - a;
    const [low, high] = light.heights, up = THREE.MathUtils.radToDeg(Math.asin(y));
    const steep = THREE.MathUtils.clamp((up - low) / (high - low), 0, 1);
    // Steeper than the highest beam, less of the sun gets through a window.
    const less = up > high ? Math.cos(Math.asin(y)) / Math.cos(THREE.MathUtils.degToRad(high)) : 1;
    return [[a, 1 - k], [(a + 1) % light.azimuths, k]].flatMap(([i, share]) => [[i * 2, share * (1 - steep)], [i * 2 + 1, share * steep * less]]);
  }

  const towards = new THREE.Vector3(), turned = new THREE.Matrix4();
  return {
    group,
    // Mixes the light: colours of the sky, the ground, the lamps and the sun, and the way to the sun in the world;
    // `usedTo` is how far the eye gets used to the colour of the whole, from 0 to 1.
    // Returns how bright the flat is on the whole.
    mix({ sky, ground, lamps, sun, sunFrom, usedTo }) {
      group.updateWorldMatrix(true, false);
      toFlat.value.copy(group.matrixWorld).invert();
      const mean = [0, 0, 0];
      const set = (target, layer, color, share = 1) => {
        const paint = color.toArray().map((v) => v * share);
        target.fromArray(paint.map((v, i) => v * light.scales[layer][i]));
        paint.forEach((v, i) => { mean[i] += v * light.means[layer][i]; });
      };
      [sky, ground, lamps].forEach((color, i) => set(uniforms.evenLight.value[i], i, color));
      towards.copy(sunFrom).applyMatrix4(turned.extractRotation(toFlat.value)).normalize();
      beamsFor(...towards.toArray()).forEach(([beam, share], i) => {
        set(uniforms.sunLight.value[i], EVEN + beam, sun, share);
        uniforms.sunCell.value[i].set(beam % 4, Math.floor(beam / 4));
      });
      for (const material of glowing) material.emissive.copy(lamps).multiplyScalar(GLOW[material.name]);
      // Nobody sees how yellow the light of lamps is for long, nor how blue that of the sky.
      const level = luminance(mean);
      uniforms.usual.value = Math.max(level, 1e-4);
      uniforms.white.value.fromArray(mean.map((v) => (level / Math.max(v, 1e-4)) ** usedTo));
      renderer.setRenderTarget(picture);
      mixer.render(renderer);
      renderer.setRenderTarget(null);
      return level;
    },
    lift(by, light) {
      inner.value = by;
      rays.value.copy(light);
    },
    // Takes the picture that each room mirrors, beginning with the room of the visitor, who stands at `from`. When the flat
    // is new, the town and that room are done at once; for the rest `between` is awaited after each step and stops it all
    // by answering false.
    async mirror(scene, from, between) {
      const eye = new THREE.CubeCamera(0.05, 6000, cube);
      eye.coordinateSystem = renderer.coordinateSystem;
      eye.updateCoordinateSystem();
      const here = group.worldToLocal(from.clone()), own = rooms[roomAt(here.x, here.z)], fresh = !own.mirror;
      const far = (room) => (room === own ? 0 : room.at.distanceTo(here));
      const standAt = (place) => {
        eye.position.copy(place);
        group.localToWorld(eye.position);
        eye.updateMatrixWorld();
      };
      const take = (target, side) => {
        renderer.setRenderTarget(target, side);
        renderer.render(scene, eye.children[side]);
        renderer.setRenderTarget(null);
      };
      // The town looks the same from every room, and it is by far the most to draw: once will do, without the flat.
      for (let side = 0; side < 6; side++) {
        standAt(own.at);
        // Shadows that are due are drawn along with the next picture, and without the flat they would let the sun in.
        if (renderer.shadowMap.needsUpdate) take(town, side);
        group.visible = false;
        take(town, side);
        group.visible = true;
        if (!fresh && !(await between())) return;
      }
      scene.traverse((o) => { if (o.isLight) o.layers.enable(INDOORS); });
      eye.layers.set(INDOORS);
      for (const room of [...rooms].sort((a, b) => far(a) - far(b))) {
        // The shadows are not drawn anew here, since they would lack the town.
        const { background } = scene, { needsUpdate } = renderer.shadowMap;
        scene.background = town.texture;
        renderer.shadowMap.needsUpdate = false;
        standAt(room.at);
        for (let side = 0; side < 6; side++) take(cube, side);
        scene.background = background;
        renderer.shadowMap.needsUpdate = needsUpdate;
        const taken = pmrem.fromCubemap(cube.texture, room.mirror);
        if (!room.mirror) {
          room.mirror = taken;
          for (const material of room.wearing) material.envMap = taken.texture;
        }
        if (!(fresh && room === own) && !(await between())) return;
      }
    },
    dispose() {
      picture.dispose();
      cube.dispose();
      town.dispose();
      pmrem.dispose();
      mixer.material.dispose();
      mixer.dispose();
      for (const sheet of light.sheets) sheet.dispose();
      blank.dispose();
      for (const { mirror } of rooms) mirror?.dispose();
      for (const material of dressed.values()) material.dispose();
    },
  };
}
