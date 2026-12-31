// What the shops at the foot of the houses look like from the pavement: for each trade a picture of the wall at the
// back, one of the things standing in the window, and two names for the board above, all in one file drawn by
// tools/shop_windows.js. It is fetched when the district already stands on the screen; until then, and from afar, the
// glass shows only light and vague shelves (facade.js).
import * as THREE from 'three';
import { LITE, VERSION } from './assets.js?v=f8f2170ace';

// Where the pictures lie: eight of the wall and eight of the window, two in a row, then the names, four in a row.
export const BACK = 384, FRONT = 256, BOARD = 64, SIZE = [2048, 4 * (BACK + FRONT + BOARD)];

export const showcase = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) };
showcase.value.needsUpdate = true;

export async function loadShowcase() {
  const texture = await new THREE.TextureLoader().loadAsync(`assets/shops/${LITE ? 'lite/' : ''}windows.webp${VERSION}`);
  Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4, premultiplyAlpha: true });
  // Unpacked beside the picture on the screen, not in the middle of it.
  await texture.image.decode();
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
