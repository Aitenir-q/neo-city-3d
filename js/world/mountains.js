// The Kyrgyz range as it is seen from the plot, worked out from a map of heights by tools/make_mountains.py. It is painted
// on the sky, far behind everything, and lit by the sun of the hour like the rest.
import * as THREE from 'three';
import { SOUTH, WEST } from './grade.js?v=419f967728';

export const range = {
  rangeColour: { value: null }, rangeShape: { value: null },
  rangeSunWay: { value: new THREE.Vector3() }, rangeSun: { value: new THREE.Color() }, rangeSky: { value: new THREE.Color() },
};

export function showRange({ colour, shape }) {
  for (const texture of [colour, shape]) Object.assign(texture, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 1 });
  // The three bands of the shape would run into one another in the smaller copies.
  Object.assign(shape, { generateMipmaps: false, minFilter: THREE.LinearFilter });
  range.rangeColour.value = colour;
  range.rangeShape.value = shape;
}

export function lightRange(look) {
  range.rangeSunWay.value.copy(look.sunFrom);
  // In the evening the light is meant for the project, and only the last of the glow reaches the snow.
  range.rangeSun.value.copy(look.sun).multiplyScalar((look.intensity * (1 - 0.6 * look.lamps)) / Math.PI);
  range.rangeSky.value.copy(look.sky).multiplyScalar(((0.75 - 0.35 * look.lamps) * (look.fill + look.ambient)) / Math.PI);
}

const glsl = ([x, z]) => `vec2( ${x}, ${z} )`;

// What the pictures cover, in degrees: around the south, and up from the horizon. As in the tool that makes them.
export const RANGE = `
  uniform sampler2D rangeColour; uniform sampler2D rangeShape; uniform vec3 rangeSunWay; uniform vec3 rangeSun; uniform vec3 rangeSky;
  // The view along \`ray\` with the mountains in front of \`sky\`; \`mist\` is the colour of the horizon there.
  vec3 withRange( vec3 sky, vec3 mist, vec3 ray ) {
    const vec2 S = ${glsl(SOUTH)}, W = ${glsl(WEST)};
    float around = degrees( atan( dot( ray.xz, W ), dot( ray.xz, S ) ) ), up = degrees( asin( clamp( ray.y, - 1.0, 1.0 ) ) );
    // Drawn a fifth taller than life, as a long lens shows them.
    vec2 at = vec2( around / 200.0 + 0.5, ( up / 1.2 + 0.4 ) / 8.2 );
    if ( at.y > 1.0 || at.y < - 0.8 || at.x < 0.0 || at.x > 1.0 ) return sky;
    at.y = clamp( at.y, 0.004, 0.996 );
    vec4 picture = texture2D( rangeColour, at );
    if ( picture.a < 0.004 ) return sky;
    float third = at.y / 3.0;
    float east = texture2D( rangeShape, vec2( at.x, third + 2.0 / 3.0 ) ).r, north = texture2D( rangeShape, vec2( at.x, third + 1.0 / 3.0 ) ).r;
    float far = texture2D( rangeShape, vec2( at.x, third ) ).r;
    // Below the picture its last row runs on, and every bump of it would run down as a streak.
    vec2 lean = ( vec2( east, north ) * 255.0 - 128.0 ) / 127.0 * smoothstep( - 0.6, 0.3, up );
    vec3 facing = vec3( - lean.x * W.x - lean.y * S.x, sqrt( max( 1.0 - dot( lean, lean ), 0.0 ) ), - lean.x * W.y - lean.y * S.y );
    far *= far * 95.0;
    vec3 lit = picture.rgb * ( rangeSun * max( dot( facing, rangeSunWay ), 0.0 ) + rangeSky * ( 0.6 + 0.4 * facing.y ) );
    // The haze over the valley is thick at the foot of the hills and thins out with height.
    float veil = 1.0 - exp( - far / 60.0 ) * ( 1.0 - 0.55 * exp( - max( up + 0.3, 0.0 ) / 1.6 ) );
    float edge = smoothstep( 0.0, 0.06, at.x ) * ( 1.0 - smoothstep( 0.94, 1.0, at.x ) );
    return mix( sky, mix( lit, mist, veil ), picture.a * edge );
  }
`;
