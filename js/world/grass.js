// Blades of grass round a visitor on foot. One patch of tufts goes along with the camera, tile by tile, so it never has
// to be laid anew; a map of the lawns tells every tuft whether it stands on one.
import * as THREE from 'three';
import { LITE } from './assets.js?v=419f967728';
import { random } from './textures.js?v=419f967728';

// The patch is so many metres wide, and beyond half of that the painted lawn is enough.
const PATCH = 26, TUFTS = LITE ? 2600 : 11000, BLADES = 6;

function tuft() {
  const rnd = random(83), position = [], color = [];
  const root = new THREE.Color(0x35501f), tip = new THREE.Color(0x86a548);
  for (let i = 0; i < BLADES; i++) {
    const a = rnd() * 7, far = Math.sqrt(rnd()) * 0.17, x = Math.cos(a) * far, z = Math.sin(a) * far;
    const turn = rnd() * 7, half = 0.0045 + rnd() * 0.003, high = 0.06 + rnd() * 0.06, bend = 0.02 + rnd() * 0.05;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const at = (side, up, out) => [x + cos * side - sin * out, up, z + sin * side + cos * out];
    const [a0, b0, a1, b1, top] = [at(-half, 0, 0), at(half, 0, 0), at(-half * 0.8, high * 0.6, bend * 0.3), at(half * 0.8, high * 0.6, bend * 0.3), at(0, high, bend)];
    for (const [corner, share] of [[a0, 0], [b0, 0], [b1, 0.6], [a0, 0], [b1, 0.6], [a1, 0.6], [a1, 0.6], [b1, 0.6], [top, 1]]) {
      position.push(...corner);
      color.push(...root.clone().lerp(tip, share).multiplyScalar(0.85 + (i % 3) * 0.12).toArray());
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  // Lit like the ground they stand on.
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

// `lawns` is a picture of the lawns, white where grass grows; `span` is where it lies: [x, z, width, depth].
export function createGrass({ lawns, span }) {
  const rnd = random(19), geometry = tuft();
  geometry.instanceCount = TUFTS;
  geometry.setAttribute('seat', new THREE.InstancedBufferAttribute(Float32Array.from({ length: TUFTS * 4 }, (_, i) => (i % 4 < 2 ? rnd() * PATCH : i % 4 === 2 ? rnd() * 6.3 : 0.7 + rnd() * 0.7)), 4));
  const map = new THREE.CanvasTexture(lawns);
  Object.assign(map, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, reflectivity: 0, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { lawns: { value: map }, lawnSpan: { value: new THREE.Vector4(...span) } });
    shader.vertexShader = `attribute vec4 seat; uniform sampler2D lawns; uniform vec4 lawnSpan;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `
      const float PATCH = ${PATCH.toFixed(1)};
      vec2 base = seat.xy + PATCH * floor( ( cameraPosition.xz - seat.xy ) / PATCH + 0.5 );
      float grown = seat.w * smoothstep( 0.45, 0.7, texture2D( lawns, ( base - lawnSpan.xy ) / lawnSpan.zw ).r )
        * ( 1.0 - smoothstep( 0.3, 0.5, distance( base, cameraPosition.xz ) / PATCH ) );
      vec2 bent = mat2( cos( seat.z ), sin( seat.z ), - sin( seat.z ), cos( seat.z ) ) * position.xz;
      vec3 transformed = vec3( base.x + bent.x * step( 0.01, grown ), 0.3 + position.y * grown, base.y + bent.y * step( 0.01, grown ) );`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  material.customProgramCacheKey = () => 'grass';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
