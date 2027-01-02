// The ground far and near is not one even green: broad patches of drier and darker grass break it up, and beyond the map
// it is covered with the trees and roofs of the city.
import * as THREE from 'three';
import { random } from './textures.js?v=419f967728';

// Soft spots of several sizes whose edges meet, two different ones in red and green.
function patches(size = 256) {
  const data = new Uint8Array(size * size * 4).fill(255);
  for (const channel of [0, 1]) {
    const rnd = random(401 + channel), sum = new Float32Array(size * size);
    for (let cells = 4, share = 1; cells <= 64; cells *= 2, share *= 0.55) {
      const grid = Array.from({ length: cells * cells }, rnd), step = size / cells;
      const smooth = (t) => t * t * (3 - 2 * t);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = Math.floor(x / step), j = Math.floor(y / step), fx = smooth(x / step - i), fy = smooth(y / step - j);
          const at = (a, b) => grid[((b % cells) * cells) + (a % cells)];
          sum[y * size + x] += share * ((at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy - 0.5);
        }
      }
    }
    const most = Math.max(...sum.map(Math.abs));
    sum.forEach((v, i) => { data[i * 4 + channel] = 127.5 + (v / most) * 127; });
  }
  const texture = new THREE.DataTexture(data, size, size);
  Object.assign(texture, {
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true, anisotropy: 4, needsUpdate: true,
  });
  return texture;
}

export const spots = { value: null };

// `city` is how far from the middle the trees and roofs of the city begin, in metres.
export function varied(material, { strength = 1, city = 0 } = {}) {
  spots.value ??= patches();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.spots = spots;
    shader.vertexShader = `varying vec2 vLand;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      vLand = ( modelMatrix * vec4( position, 1.0 ) ).xz;`);
    shader.fragmentShader = `uniform sampler2D spots; varying vec2 vLand;
      float lot( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
      ${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      {
        float dry = 0.45 * texture2D( spots, vLand / 1130.0 ).r + 0.4 * texture2D( spots, vLand / 210.0 + 0.3 ).g + 0.35 * texture2D( spots, vLand / 47.0 ).r - 0.1;
        dry = smoothstep( 0.28, 0.72, dry );
        diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.68, 0.78, 0.72 ), vec3( 1.32, 1.18, 1.0 ), dry ), ${strength.toFixed(2)} );
        ${city ? `
        float beyond = smoothstep( ${city.toFixed(1)}, ${(city + 260).toFixed(1)}, max( abs( vLand.x ), abs( vLand.y ) ) );
        if ( beyond > 0.0 ) {
          vec2 cell = vLand / vec2( 13.0, 11.0 );
          float own = lot( floor( cell ) ), wood = texture2D( spots, vLand / 900.0 ).g;
          vec3 roof = own > 0.965 ? vec3( 0.46, 0.45, 0.43 ) : own > 0.93 ? vec3( 0.27, 0.12, 0.085 ) : vec3( 0.3, 0.29, 0.26 );
          vec3 seen = own > mix( 0.8, 0.97, smoothstep( 0.4, 0.6, wood ) ) ? roof : mix( vec3( 0.028, 0.046, 0.018 ), vec3( 0.075, 0.1, 0.038 ), own );
          float blurred = smoothstep( 0.35, 1.1, max( fwidth( cell.x ), fwidth( cell.y ) ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, mix( seen, vec3( 0.085, 0.098, 0.052 ), blurred ), beyond );
        }` : ''}
      }`);
  };
  material.customProgramCacheKey = () => `varied/${strength}/${city}`;
  return material;
}

// Lets the ground melt into the sky painted behind it before it ends, `reach` metres from the middle or where the camera
// sees no further. The haze alone has one colour all round and would leave a line against the sky.
export function melting(material, reach) {
  // A transparent material would be drawn after all the ground cover that lies on this one.
  Object.assign(material, {
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = `varying vec2 vGone;\n${shader.vertexShader}`.replace('#include <fog_vertex>', `#include <fog_vertex>
      vGone = vec2( length( ( modelMatrix * vec4( position, 1.0 ) ).xz ) / ${reach.toFixed(1)},
        - mvPosition.z * ( projectionMatrix[ 2 ][ 2 ] + 1.0 ) / projectionMatrix[ 3 ][ 2 ] );`);
    shader.fragmentShader = `varying vec2 vGone;\n${shader.fragmentShader}`.replace('#include <fog_fragment>', `#include <fog_fragment>
      gl_FragColor.a *= ( 1.0 - smoothstep( 0.4, 0.98, vGone.x ) ) * ( 1.0 - smoothstep( 0.3, 0.95, vGone.y ) );`);
  };
  material.customProgramCacheKey = () => `${key}/melting/${reach}`;
  return material;
}
