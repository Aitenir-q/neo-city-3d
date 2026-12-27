// The lamps of a flat and the tint of its indoor light. They light only what stands indoors: as lights of the scene they would make the shader of
// every material of the whole district compile once more, which took longer than all the rest of the start-up.
import * as THREE from 'three';

const LAMPS = 8;

const uniforms = {
  lampCount: { value: 0 },
  lampAt: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
  lampLight: { value: Array.from({ length: LAMPS }, () => new THREE.Color()) },
};

// `list` is up to eight {position, intensity}, brightest first; an empty one switches the lamps off.
export function lightLamps(list, color) {
  const lit = list.slice(0, LAMPS);
  uniforms.lampCount.value = lit.length;
  lit.forEach(({ position, intensity }, i) => {
    uniforms.lampAt.value[i].copy(position);
    uniforms.lampLight.value[i].setHex(color).multiplyScalar(intensity);
  });
}

// The studio light every room is filled with (furniture.js) is white by day and has the colour of warm lamps at night.
const WHITE = new THREE.Color(1, 1, 1), WARM = new THREE.Color(1.15, 0.92, 0.7);
const tint = { value: new THREE.Color() }, plain = { value: WHITE };
export const warmRooms = (evening) => tint.value.lerpColors(WHITE, WARM, evening);

const patched = new WeakSet();

function patch(material) {
  if (!material.isMeshStandardMaterial || patched.has(material)) return;
  patched.add(material);
  // Fades to nothing 6.5 metres away.
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { roomTint: material.envMap ? tint : plain });
    shader.fragmentShader = `uniform int lampCount; uniform vec3 lampAt[ ${LAMPS} ]; uniform vec3 lampLight[ ${LAMPS} ]; uniform vec3 roomTint;\n${shader.fragmentShader}`
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      iblIrradiance *= roomTint;
      radiance *= roomTint;`)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
      for ( int i = 0; i < lampCount; i ++ ) {
        vec3 way = ( viewMatrix * vec4( lampAt[ i ], 1.0 ) ).xyz - geometryPosition;
        float distant = length( way );
        if ( distant > 6.5 ) continue;
        directLight.direction = way / distant;
        directLight.color = lampLight[ i ] / max( pow( distant, 1.6 ), 0.01 ) * pow2( saturate( 1.0 - pow4( distant / 6.5 ) ) );
        directLight.visible = true;
        RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      }`);
  };
}

// Makes everything in a group read the lamps. Must be called before it is first drawn.
export function lamplit(group) {
  group.traverse((o) => { for (const material of [o.material ?? []].flat()) patch(material); });
}
