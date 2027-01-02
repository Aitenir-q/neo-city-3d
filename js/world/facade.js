// What the towers are clad in, after the developer's renders. Glazing, window frames, louvres and the fins of the
// offices are worked out for every pixel instead of being modelled: a 5 cm frame is then exactly as faint as it should
// be from afar and never flickers. Behind the glass there are rooms, and the glass mirrors the sky and the other towers.
import * as THREE from 'three';
import { spots } from './land.js?v=419f967728';
import { RANGE, range } from './mountains.js?v=419f967728';
import { SHOWCASE, showcase } from './showcase.js?v=419f967728';

// 1 when the lights are on in the evening, 0 by day.
export const lamplight = { value: 0 };

// What the glass mirrors: the drawn sky with the mountains, the woods below, and the other towers as upright boxes, found
// by a ray from every pixel, so that each storey shows its own part of them. `at` is x, z, cosine and sine of the turn,
// `size` half width, height and half depth; `land` is the light that falls on the woods.
export const mirrored = {
  panorama: { value: null }, towerAt: { value: [] }, towerSize: { value: [] }, sunWay: { value: new THREE.Vector3() }, gloss: { value: 1 },
  land: { value: new THREE.Color() },
};

// The kinds of wall the shader knows.
export const WALLS = { bays: 0, recess: 1, fins: 2, stagger: 3, shop: 4 };

const COMMON = `
  float chance( vec2 p ) {
    vec3 q = fract( vec3( p.xyx ) * 0.1031 );
    q += dot( q, q.yzx + 33.33 );
    return fract( ( q.x + q.y ) * q.z );
  }
  // How much of a pixel, \`wide\` metres across and centred on x, lies between a and b.
  float span( float x, float a, float b, float wide ) {
    return clamp( ( min( x + wide * 0.5, b ) - max( x - wide * 0.5, a ) ) / wide, 0.0, 1.0 );
  }
`;

const REFLECTION = `
  uniform vec4 towerAt[ TOWERS ]; uniform vec3 towerSize[ TOWERS ]; uniform vec3 sunWay; uniform float gloss; uniform sampler2D panorama; uniform vec3 land; uniform sampler2D spots;
  ${RANGE}
  vec3 mirrored( vec3 ray ) {
    vec3 mist = texture2D( panorama, equirectUv( normalize( vec3( ray.x, 0.012, ray.z ) ) ) ).rgb;
    vec3 sky = withRange( texture2D( panorama, equirectUv( ray ) ).rgb, mist, ray );
    // Coated glass takes most of the blue out of the sky.
    sky = mix( vec3( dot( sky, vec3( 0.2126, 0.7152, 0.0722 ) ) ), sky, mix( 0.72, 0.9, lamplight ) );
    // Looking down it meets the crowns of the woods, which fade into the haze.
    float drop = vAt.y / max( - ray.y, 0.004 );
    vec2 met = ( vAt.xz + ray.xz * drop ) / 380.0;
    float crowns = smoothstep( 0.3, 0.7, 0.55 * texture2D( spots, met ).r + 0.45 * texture2D( spots, met * 0.31 + 0.4 ).g );
    vec3 woods = mix( land * mix( vec3( 0.024, 0.042, 0.016 ), vec3( 0.1, 0.14, 0.055 ), crowns ), mist, 0.85 - 0.85 * exp( - drop / 1500.0 ) );
    sky = mix( woods, sky, smoothstep( - 0.02, 0.01, ray.y ) );
    float near = 400.0;
    vec3 spot = vec3( 0.0 ), side = vec3( 0.0 );
    vec4 turn = vec4( 0.0 );
    for ( int i = 0; i < TOWERS; i ++ ) {
      vec4 at = towerAt[ i ];
      vec3 reach = towerSize[ i ] * vec3( 1.0, 0.5, 1.0 );
      vec2 o = vAt.xz - at.xy;
      vec3 p = vec3( o.x * at.z - o.y * at.w, vAt.y - reach.y, o.x * at.w + o.y * at.z );
      vec3 q = vec3( ray.x * at.z - ray.z * at.w, ray.y, ray.x * at.w + ray.z * at.z );
      vec3 m = 1.0 / q, k = abs( m ) * reach;
      vec3 a = - m * p - k, b = - m * p + k;
      float enter = max( max( a.x, a.y ), a.z ), leave = min( min( b.x, b.y ), b.z );
      if ( enter > 3.0 && enter < leave && enter < near ) {
        near = enter;
        spot = p + q * enter + vec3( 0.0, reach.y, 0.0 );
        side = - sign( q ) * step( vec3( enter ), a );
        turn = at;
      }
    }
    // Trees and low roofs stand between the towers, so the lowest storeys look into green shade.
    float low = 0.8 * ( 1.0 - smoothstep( 3.0, 17.0, vAt.y + ray.y * 22.0 ) );
    vec3 shade = land * vec3( 0.045, 0.066, 0.034 );
    if ( near < 400.0 ) {
      vec3 facing = vec3( side.x * turn.z + side.z * turn.w, side.y, - side.x * turn.w + side.z * turn.z );
      float along = abs( side.x ) > 0.5 ? spot.z : spot.x;
      float storey = spot.y / 3.3, clear = exp( - near / 70.0 );
      float band = mix( 0.26, smoothstep( 0.24, 0.38, abs( fract( storey ) - 0.5 ) ), clear );
      float lit = max( dot( facing, sunWay ), 0.0 );
      vec3 day = mix( vec3( 0.11, 0.16, 0.22 ), vec3( 0.7, 0.71, 0.72 ), band ) * ( 0.42 + 0.9 * lit );
      float lamp = step( 0.7, chance( floor( vec2( storey, along / 4.0 ) ) ) );
      vec3 night = vec3( 0.022, 0.028, 0.05 ) + vec3( 1.0, 0.62, 0.3 ) * lamp * ( 1.0 - band ) * 0.5;
      sky = mix( day, night, lamplight );
    }
    return mix( sky, shade, low ) * gloss;
  }
`;

// A room seen through the glass: the ray from the eye goes on until it meets a wall, the floor or the ceiling of a box.
// `at` is where it enters, along the room and above its floor; `way` points along, up and into the building.
const ROOM = `
  // What a shop sells, and how much of it can be made out from where the visitor stands.
  float trade = 0.0, nearby = 0.0;
  vec3 inside( vec2 at, vec3 way, vec3 room, vec2 id, vec2 wide, float work, float shop, float sunny ) {
    way += vec3( 0.0001 );
    // A ray that enters above the ceiling would find the room behind the eye.
    at.y = min( at.y, room.y - 0.02 );
    vec3 reach = vec3( ( way.x > 0.0 ? room.x : 0.0 ) - at.x, ( way.y > 0.0 ? room.y : 0.0 ) - at.y, room.z ) / way;
    float far = min( reach.x, min( reach.y, reach.z ) );
    vec3 spot = vec3( at, 0.0 ) + way * far;
    float a = chance( id ), b = chance( id + 17.3 ), c = chance( id + 41.9 );
    vec2 blur = wide * ( 1.0 + far * 0.15 );

    vec3 wall = mix( mix( vec3( 0.66, 0.6, 0.52 ), vec3( 0.5, 0.55, 0.58 ), b ), vec3( 0.7 ), work );
    vec3 surface = wall;
    // How much of the pixel shows the floor and not the far wall above it: a hard line there would creep in steps.
    float ground = way.y < 0.0 ? clamp( 0.5 - ( at.y + way.y * reach.z ) / ( wide.y * ( 1.0 + reach.z * 0.15 ) ), 0.0, 1.0 ) : 0.0;
    if ( far == reach.x ) surface = wall * 0.88;
    else if ( far == reach.z || ( ground > 0.0 && ground < 1.0 ) ) {
      // Something low against the far wall, something tall beside it, and a picture.
      float low = span( spot.x, room.x * ( 0.12 + 0.2 * b ), room.x * ( 0.5 + 0.2 * b ), blur.x ) * span( spot.y, 0.0, 0.85, blur.y );
      float tall = span( spot.x, room.x * ( 0.78 + 0.1 * c ), room.x, blur.x ) * span( spot.y, 0.0, 2.15, blur.y );
      float picture = span( spot.x, room.x * ( 0.22 + 0.2 * b ), room.x * ( 0.4 + 0.2 * b ), blur.x ) * span( spot.y, 1.3, 2.0, blur.y );
      surface = mix( surface, mix( vec3( 0.2, 0.21, 0.24 ), vec3( 0.42, 0.3, 0.2 ), c ), max( low, tall ) );
      surface = mix( surface, 0.25 + 0.5 * vec3( a, c, b ), picture * ( 1.0 - work ) );
      // Shelves full of goods.
      vec2 shelf = vec2( spot.x / 0.45, spot.y / 0.5 );
      float goods = chance( floor( shelf ) + id * 7.0 ), blurred = smoothstep( 0.4, 1.2, max( blur.x / 0.45, blur.y / 0.5 ) );
      vec3 ware = mix( vec3( 0.75, 0.62, 0.45 ), vec3( goods, fract( goods * 7.3 ), fract( goods * 13.7 ) ), 0.25 ) * step( 0.14, fract( shelf.y ) );
      surface = mix( surface, mix( ware, vec3( 0.52, 0.45, 0.36 ), blurred ), shop );
    } else surface = vec3( 0.78 );
    if ( far != reach.x ) surface = mix( surface, mix( vec3( 0.3, 0.19, 0.11 ), vec3( 0.2, 0.21, 0.23 ), work ), ground );

    // The same shelves run along the side walls.
    if ( nearby > 0.0 && ( far == reach.x || far == reach.z ) ) {
      vec2 on = far == reach.x ? vec2( spot.z / room.z, spot.y / 2.55 ) : vec2( spot.x / room.x, spot.y / 2.55 );
      surface = mix( surface, shopBack( trade, on, blur * vec2( far == reach.x ? 1.0 / ( room.z * max( abs( way.x ), 0.1 ) ) : 1.0 / room.x, 1.0 / 2.55 ) ).rgb * 0.85, nearby * ( far == reach.z ? 1.0 - ground : 1.0 ) );
    }

    float on = max( step( 1.0 - mix( 0.03 + 0.4 * lamplight, 0.45 - 0.05 * lamplight, work ), a ), shop );
    vec3 bulb = mix( mix( vec3( 1.0, 0.6, 0.28 ), vec3( 1.0, 0.78, 0.52 ), b ), vec3( 1.0, 0.9, 0.76 ), work ) * mix( 0.5, 2.3, lamplight );
    bulb = mix( bulb, vec3( 1.0, 0.7, 0.42 ) * mix( 2.2, 1.35, lamplight ), shop );
    vec3 off = spot - vec3( room.x * 0.5, room.y - 0.15, min( 2.4, room.z * 0.5 ) );
    vec3 day = vec3( 0.66, 0.72, 0.78 ) * exp( - spot.z * 0.3 ) * 0.62 * ( 1.0 - lamplight );
    vec3 seen = surface * ( day + bulb * on * max( 1.5 / ( 1.0 + 0.3 * dot( off, off ) ), 0.12 + 0.13 * work + 0.45 * shop ) );
    if ( far == reach.y && way.y > 0.0 ) {
      float strip = mix( span( spot.z, 1.9, 2.15, blur.y + 0.05 ) * span( spot.x, room.x * 0.25, room.x * 0.75, blur.x ),
        span( fract( spot.x / 2.2 ), 0.3, 0.6, blur.x / 2.2 ) * span( fract( spot.z / 2.4 ), 0.42, 0.56, blur.y / 2.4 + 0.02 ), work );
      seen += bulb * strip * on * 1.6;
    }

    if ( nearby > 0.0 ) {
      vec2 front = at + way.xy / way.z * 0.8;
      if ( front.x > 0.0 && front.x < room.x && front.y > 0.0 && front.y < 1.7 ) {
        vec4 thing = shopFront( trade, front / vec2( room.x, 1.7 ), wide * 1.1 / vec2( room.x, 1.7 ) );
        seen = seen * ( 1.0 - thing.a * nearby ) + nearby * thing.rgb * ( bulb * 0.42 + vec3( 0.3, 0.33, 0.36 ) * ( 0.5 + 1.6 * sunny ) * ( 1.0 - lamplight ) );
      }
    }

    // Curtains hang just behind the glass; offices have blinds.
    float x = at.x + way.x / way.z * 0.25;
    float drawn;
    if ( work > 0.5 ) drawn = 0.4 * ( 1.0 - shop ) * step( 0.72, b ) * span( at.y + way.y / way.z * 0.15, room.y * ( 1.0 - 0.45 * c ), room.y + 1.0, wide.y );
    else {
      float share = b < 0.16 ? 1.0 : b < 0.42 ? 0.3 + 0.3 * c : 0.05 + 0.13 * c;
      drawn = max( span( x, - 1.0, room.x * share, wide.x ), span( x, room.x * ( b < 0.42 && b > 0.16 ? 0.93 : 1.0 - share ), room.x + 1.0, wide.x ) );
    }
    vec3 cloth = mix( vec3( 0.8, 0.76, 0.69 ), mix( vec3( 0.62, 0.64, 0.66 ), vec3( 0.86, 0.85, 0.83 ), a ), c );
    cloth *= 1.0 - 0.16 * ( 0.5 + 0.5 * sin( x * 30.0 ) ) * ( 1.0 - smoothstep( 0.03, 0.12, wide.x ) ) * ( 1.0 - work );
    vec3 hung = cloth * ( vec3( 0.36, 0.39, 0.43 ) * ( 0.7 + 1.1 * sunny ) * ( 1.0 - lamplight ) + bulb * on * 0.5 );
    return mix( seen, hung, drawn * 0.94 );
  }
`;

// Boxes standing out of the wall, seen from the eye or from the sun: x is the part of a pixel covered by their front,
// y by front and flank together. `slope` is how far the line of sight runs along the wall for each metre out of it.
const FINS = `
  vec2 fin( float x, float at, float thick, float deep, float slope, float wide ) {
    float slide = slope * deep;
    return vec2( span( x + slide, at - thick * 0.5, at + thick * 0.5, wide ),
      span( x, at - thick * 0.5 - max( slide, 0.0 ), at + thick * 0.5 - min( slide, 0.0 ), wide ) );
  }
  // The fins of the offices stand close together at the foot and at the top of the tower and join in pairs between.
  vec2 pairs( float x, float pitch, float rise, float slope, float wide ) {
    float parted = 0.5 * max( 1.0 - smoothstep( 0.0, 0.1, rise ), smoothstep( 0.62, 0.75, rise ) );
    float u = x / pitch, pair = floor( ( u + 0.5 ) * 0.5 ) * 2.0 + 0.5;
    vec2 sum = vec2( 0.0 );
    for ( float k = - 1.0; k < 1.5; k ++ ) {
      vec2 one = fin( u * pitch, ( pair + k * 2.0 - parted ) * pitch, 0.27, 0.5, slope, wide );
      vec2 other = fin( u * pitch, ( pair + k * 2.0 + parted ) * pitch, 0.27, 0.5, slope, wide );
      sum += parted < 0.08 ? max( one, other ) : one + other;
    }
    return min( sum, 1.0 );
  }
  // Short fins on every other line of the glazing, moved over by one from storey to storey. The third number is the
  // bronze board each stands on, which keeps the wall warm when it is seen straight on.
  vec3 staggered( vec2 spot, float pitch, float storey, float high, vec2 slope, vec2 wide ) {
    const float DEEP = 0.55;
    float gap = pitch * 2.0, x = spot.x + pitch * mod( storey, 2.0 ), k = floor( x / gap + 0.5 );
    float foot = 0.4, head = high * 0.88;
    vec3 sum = vec3( 0.0 );
    for ( float i = - 2.0; i < 2.5; i ++ ) {
      float off = x - ( k + i ) * gap;
      vec2 one = fin( off, 0.0, 0.18, DEEP, slope.x, wide.x );
      // How far out of the wall the flank is met, and from there how high up.
      float away = clamp( ( abs( off ) - 0.09 ) / max( abs( slope.x ), 0.05 ), 0.0, DEEP );
      float front = one.x * span( spot.y + slope.y * DEEP, foot, head, wide.y );
      sum += vec3( front, front + ( one.y - one.x ) * span( spot.y + slope.y * away, foot, head, wide.y ), span( off, - 0.2, 0.2, wide.x ) );
    }
    return min( sum, 1.0 );
  }
`;

const WALL = `
  vec3 outward = transformNormalByInverseViewMatrix( normal, viewMatrix );
  vec3 along = vec3( outward.z, 0.0, - outward.x );
  vec3 look = normalize( vAt - cameraPosition );
  vec3 way = vec3( dot( look, along ), look.y, max( - dot( look, outward ), 0.05 ) );
  vec2 tilt = clamp( - way.xy / way.z, - 6.0, 6.0 );
  float slope = tilt.x;
  #if NUM_DIR_LIGHTS > 0
    vec3 beam = transformDirectionByInverseViewMatrix( directionalLights[ 0 ].direction, viewMatrix );
  #else
    vec3 beam = outward;
  #endif
  vec2 sunSlope = vec2( dot( beam, along ), beam.y ) / max( dot( beam, outward ), 0.08 );
  vec2 wide = clamp( vec2( length( vec2( dFdx( vSpot.x ), dFdy( vSpot.x ) ) ), length( vec2( dFdx( vSpot.y ), dFdy( vSpot.y ) ) ) ), 0.002, 50.0 );
  vec2 soft = max( wide, 0.06 );
  float x = vSpot.x, y = vSpot.y, W = vWall.x, H = vWall.y, storey = vStand.y;
  float glassy = 0.0, sunShare = 1.0, nook = 1.0, work = 0.0, uneven = 1.0;
  vec3 matte = vec3( 0.0 ), room = vec3( 5.0, H - 0.3, 5.5 );
  vec2 cell = vec2( 0.0 ), pane = vec2( 0.0 ), fins = vec2( 0.0 );
  vec3 flank = vec3( 0.8 ), dull = vec3( 0.0 );
  float at = 0.0, hidden = 0.0;
  const vec3 FRAME = vec3( 0.03, 0.038, 0.048 ), BRONZE = vec3( 0.46, 0.225, 0.085 );

  if ( vWall.z < 0.5 ) {
    // Ribbon windows: a wide pane, a narrow sash, louvres that hide the air conditioners, another wide pane.
    float count = max( 1.0, floor( W / 5.0 + 0.5 ) ), P = W / count;
    float n = clamp( floor( x / P ), 0.0, count - 1.0 );
    at = x - n * P;
    float v = mod( n + vWall.w, 2.0 ) > 0.5 ? P - at : at;
    float a = P * 0.36, b = P * 0.52, c = P * 0.64, foot = 0.58, head = H - 0.24;
    float tall = span( y, foot, head, wide.y ), louvre = span( v, b, c, wide.x );
    float bars = span( v, - 0.05, 0.05, wide.x ) + span( v, a - 0.045, a + 0.045, wide.x ) + span( v, b - 0.05, b + 0.05, wide.x )
      + span( v, c - 0.05, c + 0.05, wide.x ) + span( v, P - 0.05, P + 0.05, wide.x );
    float rails = span( y, foot, foot + 0.07, wide.y ) + span( y, head - 0.08, head, wide.y ) + span( y, foot + 0.82, foot + 0.88, wide.y ) * ( 1.0 - louvre );
    float frame = min( bars + rails, 1.0 );
    float ripple = 0.72 + 0.28 * sin( v * 48.0 ) * ( 1.0 - smoothstep( 0.03, 0.1, wide.x ) );
    glassy = tall * ( 1.0 - frame ) * ( 1.0 - louvre );
    matte = tall * ( FRAME * frame + vec3( 0.085, 0.1, 0.122 ) * ripple * louvre * ( 1.0 - frame ) ) + vec3( 0.05, 0.06, 0.07 ) * ( 1.0 - tall );
    sunShare = 1.0 - span( y, H - 0.27 - 0.5 * sunSlope.y, H + 9.0, soft.y );
    nook = 1.0 - 0.5 * exp( ( y - H + 0.27 ) / 0.45 );
    room.x = P;
    cell = vec2( n + floor( vStand.x ), storey );
    pane = vec2( n * 4.0 + step( a, v ) + step( c, v ), storey );
  } else if ( vWall.z < 1.5 ) {
    // The recess between the bays: slate panels with a window and a louvre in each.
    float count = max( 1.0, floor( W / 2.7 + 0.5 ) ), P = W / count;
    float n = clamp( floor( x / P ), 0.0, count - 1.0 );
    at = x - n * P;
    float foot = 0.85, head = H - 0.3, a = P * 0.08, b = P * 0.62;
    float window = span( at, a, b, wide.x ) * span( y, foot, head, wide.y );
    float open = span( at, a + 0.07, b - 0.07, wide.x ) * span( y, foot + 0.07, head - 0.07, wide.y )
      * ( 1.0 - span( at, P * 0.4 - 0.04, P * 0.4 + 0.04, wide.x ) ) * ( 1.0 - span( y, foot + 0.62, foot + 0.68, wide.y ) );
    float louvre = span( at, P * 0.67, P * 0.95, wide.x ) * span( y, foot, head, wide.y );
    float joint = max( span( y, - 0.02, 0.025, wide.y ), max( span( at, - 0.015, 0.015, wide.x ), span( y, foot - 0.03, foot, wide.y ) ) );
    vec3 slate = vec3( 0.21, 0.23, 0.25 ) * ( 1.0 - 0.6 * joint );
    float ripple = 0.75 + 0.25 * sin( at * 48.0 ) * ( 1.0 - smoothstep( 0.03, 0.1, wide.x ) );
    glassy = open;
    matte = mix( mix( slate, vec3( 0.085, 0.1, 0.122 ) * ripple, louvre ), FRAME, window ) * ( 1.0 - open );
    sunShare = span( x + sunSlope.x * 1.4, 0.0, W, soft.x );
    nook = 1.0 - 0.42 * ( exp( - x / 0.9 ) + exp( ( x - W ) / 0.9 ) );
    room.x = P;
    room.z = 4.0;
    cell = vec2( n + 50.0 + floor( vStand.x ), storey );
    pane = vec2( n * 2.0 + step( P * 0.4, at ) + 90.0, storey );
  } else if ( vWall.z < 3.5 ) {
    // Curtain wall of the offices. The edge of the floor is dark glass with nothing to see behind it.
    float pitch = vWall.w;
    float v = mod( vStand.x + x + pitch * 0.5, pitch ) - pitch * 0.5;
    float thread = span( v, - 0.03, 0.03, wide.x );
    // It goes on into the storeys above and below, or light would show through the line between them.
    hidden = max( span( y, - 9.0, 0.55, wide.y ), span( y, H - 0.3, H + 9.0, wide.y ) );
    dull = vec3( 0.05, 0.065, 0.08 );
    // Large panes set flush: they mirror the sky in one piece.
    uneven = 0.2;
    float rise = ( vStand.z + y ) / vStand.w;
    float run = vStand.x + x;
    vec2 shade;
    if ( vWall.z < 2.5 ) {
      // The joints are only hinted at: the sun and the shade of the fins would break a solid line up into dashes.
      float joint = 0.3 * max( thread, span( y, 0.0, 0.06, wide.y ) + span( y - H, 0.0, 0.06, wide.y ) );
      glassy = 1.0 - joint;
      matte = FRAME * joint;
      fins = pairs( run, pitch, rise, slope, wide.x );
      shade = pairs( run, pitch, rise, sunSlope.x, soft.x );
    } else {
      vec3 seen = staggered( vec2( run, y ), pitch, storey, H, tilt, wide );
      // With that of the next storey, which a pixel at the top of this one reaches into.
      float sill = span( y, 0.0, 0.17, wide.y ) + span( y - H, 0.0, 0.17, wide.y ), bronze = max( seen.z, 0.7 * thread ) * ( 1.0 - sill );
      glassy = ( 1.0 - sill ) * ( 1.0 - bronze );
      matte = diffuseColor.rgb * sill + BRONZE * bronze;
      fins = seen.xy;
      shade = staggered( vec2( run, y ), pitch, storey, H, sunSlope, soft ).xy;
      flank = BRONZE * 1.6;
    }
    sunShare = 1.0 - shade.y;
    work = 1.0;
    float P = pitch * 4.0, n = floor( run / P );
    at = run - n * P;
    room = vec3( P, H - 0.35, 8.0 );
    cell = vec2( n, storey );
    pane = vec2( floor( run / pitch + 0.5 ), storey );
  } else {
    // Shops: tall panes in bronze frames under a dark fascia.
    // One shop from column to column, see shopfront() in tower.js.
    float count = max( 1.0, floor( ( W + 0.6 ) / 7.0 + 0.5 ) ), wing = ( W + 0.6 ) / count, P = wing / 4.0;
    float hall = clamp( floor( ( x + 0.3 ) / wing ), 0.0, count - 1.0 );
    at = x + 0.3 - hall * wing;
    float n = hall * 4.0 + floor( at / P );
    float v = mod( at, P ), head = H - 1.15, street = 1.0 - step( 6.0, vAt.y );
    float bars = span( v, - 0.045, 0.045, wide.x ) + span( v, P - 0.045, P + 0.045, wide.x );
    float rails = span( y, 0.0, 0.22, wide.y ) + span( y, head - 0.09, head, wide.y ) + span( y, 2.5, 2.56, wide.y );
    float frame = min( bars + rails, 1.0 ), fascia = span( y, head, H + 1.0, wide.y );
    vec3 bronze = vec3( 0.13, 0.075, 0.04 );
    glassy = ( 1.0 - frame ) * ( 1.0 - fascia );
    matte = mix( bronze * frame, vec3( 0.12, 0.1, 0.085 ), fascia );
    sunShare = 1.0 - span( y, H - 0.4 - 0.7 * sunSlope.y, H + 9.0, soft.y );
    nook = 1.0 - 0.4 * exp( ( y - H + 0.4 ) / 0.6 );
    work = 1.0;
    room = vec3( wing, H - 0.4, 7.0 );
    cell = vec2( hall + floor( vStand.x * 3.0 ) + 7.0, storey + 31.0 );
    pane = vec2( n + 200.0, storey );
    nearby = 1.0 - smoothstep( 60.0, 120.0, distance( vAt, cameraPosition ) );
    trade = mod( hall * 3.0 + floor( vStand.x * 3.0 ) + 5.0 * ( 1.0 - street ), 8.0 );
    // The name on the fascia, in letters that are lit from inside.
    vec2 board = vec2( at - wing * 0.5, y - head - 0.31 ) / vec2( 4.6, 0.575 ) + 0.5;
    if ( street * nearby > 0.0 && all( greaterThan( board, vec2( 0.0 ) ) ) && all( lessThan( board, vec2( 1.0 ) ) ) ) {
      vec4 letters = shopBoard( trade * 2.0 + mod( floor( hall * 0.5 + vStand.x ), 2.0 ), board, wide / vec2( 4.6, 0.575 ) );
      matte = matte * ( 1.0 - letters.a * nearby ) + letters.rgb * nearby * 0.8;
      totalEmissiveRadiance += letters.rgb * nearby * mix( 0.25, 1.5, lamplight );
    }
  }

  // Real panes never sit quite flat: each leans its own way and bulges a little, so a facade breaks its reflections up.
  // Only slightly, or single windows flash on and off as the view moves.
  vec2 lean = uneven * ( ( vec2( chance( pane ), chance( pane + 7.7 ) ) - 0.5 ) * 0.014 + sin( vec2( x, y ) * vec2( 1.9, 1.5 ) + 6.0 * chance( pane ) ) * 0.0025 );
  normal = normalize( normal + ( viewMatrix * vec4( along * lean.x + vec3( 0.0, lean.y, 0.0 ), 0.0 ) ).xyz * glassy );

  glassy *= 1.0 - fins.y;
  matte *= ( 1.0 - fins.y ) * nook;
  vec3 mirror = mix( vec3( 0.28, 0.31, 0.345 ), vec3( 0.2, 0.24, 0.29 ), lamplight );
  if ( vWall.z > 3.5 ) mirror *= 0.45;
  if ( glassy > 0.004 ) {
    float above = max( y - 0.12, 0.0 ), shop = step( 3.5, vWall.z ), sunny = sunShare * max( dot( beam, outward ), 0.0 );
    vec3 seen = inside( vec2( at, above ), way, room, cell, wide, work, shop, sunny );
    // Where a pixel shows two rooms, both are looked into: the edge of a lit one beside a dark one would creep in steps.
    float next = at < room.x * 0.5 ? - 1.0 : 1.0, share = 0.5 - min( at, room.x - at ) / wide.x;
    if ( share > 0.0 ) {
      vec2 beside = vec2( next < 0.0 ? room.x - 0.01 : 0.01, above );
      seen = mix( seen, inside( beside, way, room, cell + vec2( next, 0.0 ), wide, work, shop, sunny ), min( share, 0.5 ) );
    }
    vec3 passed = 1.0 - ( mirror + ( 1.0 - mirror ) * pow( 1.0 - way.z, 5.0 ) );
    totalEmissiveRadiance += mix( seen, dull * ( 1.0 - 0.8 * lamplight ), hidden ) * passed * vec3( 0.86, 0.95, 0.93 ) * glassy;
  }
  // The fins stand out of the shade that lies on the wall behind them, so their light is worked out apart.
  vec3 frontColor = diffuseColor.rgb * fins.x;
  metalnessFactor = glassy;
  // A pixel with only some glass in it has the gloss of glass, or its highlight would be smeared over the frames.
  roughnessFactor = mix( 0.55, 0.05, min( glassy * 4.0, 1.0 ) );
  // The flanks stand in each other's shade.
  vec3 flankColor = 0.62 * flank * ( fins.y - fins.x );
  vec3 flankNormal = ( viewMatrix * vec4( along * ( slope > 0.0 ? 1.0 : - 1.0 ), 0.0 ) ).xyz;
`;

const standard = (options) => new THREE.MeshStandardMaterial(options);
const sunlight = THREE.ShaderChunk.lights_fragment_begin.replace(
  /(vDirectionalShadowCoord\[ i \] \) : 1\.0;\s*#endif)/,
  `$1
    reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI
      * ( saturate( dot( directLight.direction, flankNormal ) ) * flankColor + saturate( dot( directLight.direction, nonPerturbedNormal ) ) * frontColor );
    directLight.color *= sunShare;`,
);

// Every instance is one storey of one wall. `wall` holds its width, height, kind and a number of its own (the spacing of
// the fins for offices); `stand` holds where it starts along the building, its storey, its height above the first
// storey and the height of the whole facade.
function walls() {
  const material = standard({ color: 0xf0f2f4, roughness: 0.5, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mirrored, range, { lamplight, spots, showcase });
    shader.defines = { ...shader.defines, TOWERS: mirrored.towerAt.value.length };
    shader.vertexShader = `attribute vec4 wall; attribute vec4 stand; varying vec3 vAt; varying vec2 vSpot; flat varying vec4 vWall; flat varying vec4 vStand;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vWall = wall;
      vStand = stand;
      vSpot = ( position.xy + 0.5 ) * wall.xy;
      vAt = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;`);
    shader.fragmentShader = `uniform float lamplight; varying vec3 vAt; varying vec2 vSpot; flat varying vec4 vWall; flat varying vec4 vStand;\n${shader.fragmentShader}`
      .replace('#include <envmap_physical_pars_fragment>', COMMON + REFLECTION + SHOWCASE + ROOM + FINS + THREE.ShaderChunk.envmap_physical_pars_fragment
        // The reflected ray is lifted a little: seen from above, flat glass would mirror nothing but the ground.
        .replace('vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );',
          `reflectVec.y = reflectVec.y * 0.7 + 0.05;
          vec4 envMapColor = vec4( mirrored( normalize( reflectVec ) ), 1.0 );`))
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${WALL}`)
      // The library takes a pixel that is half glass for a half metal and dims its matte half once more: thin fins would
      // change their brightness with every step across the pixels.
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.diffuseColor = mirror;
      material.diffuseContribution = matte;
      material.specularColorBlended = mix( material.specularColor, mirror, glassy );`)
      .replace('#include <lights_fragment_begin>', sunlight)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectDiffuse += ( irradiance + iblIrradiance ) * ( flankColor + frontColor ) * RECIPROCAL_PI;`);
  };
  material.customProgramCacheKey = () => 'wall';
  return material;
}

// White metal and stone made of panels, each a shade of its own; `copper` puts a line of it along the lower edge.
function panelled(options, copper = false) {
  const material = standard(options);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 vPart; flat varying vec3 vSize; flat varying float vOwn;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vSize = vec3( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );
      vPart = ( position + 0.5 ) * vSize;
      vOwn = float( gl_InstanceID );`);
    shader.fragmentShader = `varying vec3 vPart; flat varying vec3 vSize; flat varying float vOwn;\n${COMMON}\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 grain = max( vec2( fwidth( vPart.x ), fwidth( vPart.y ) ), 0.002 );
      float panel = floor( vPart.x / 2.6 );
      diffuseColor.rgb *= 0.95 + 0.07 * chance( vec2( panel, vOwn ) );
      diffuseColor.rgb *= 1.0 - 0.45 * span( fract( vPart.x / 2.6 ) * 2.6, 0.0, 0.025, grain.x );
      // The posts of the offices are two profiles with a groove between them, jointed at every floor.
      if ( vSize.x > 0.6 && vSize.y > 2.0 * vSize.x ) {
        diffuseColor.rgb *= 1.0 - 0.6 * span( vPart.x, vSize.x * 0.5 - 0.05, vSize.x * 0.5 + 0.05, grain.x );
        diffuseColor.rgb *= 1.0 - 0.45 * span( vPart.y, 0.0, 0.04, grain.y );
      }
      ${copper ? 'diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.5, 0.215, 0.06 ), span( vPart.y, - 1.0, 0.1, grain.y ) );' : ''}`);
  };
  material.customProgramCacheKey = () => `panelled/${copper}`;
  return material;
}

// A screen of folded golden metal.
function folded(options) {
  const material = standard(options);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying float vFold;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vFold = position.x * length( instanceMatrix[ 0 ].xyz );`);
    shader.fragmentShader = `varying float vFold;\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
      float ply = fract( vFold / 0.7 ), plain = smoothstep( 0.1, 0.6, fwidth( vFold ) );
      diffuseColor.rgb *= mix( ply < 0.5 ? 0.62 + 0.5 * ply : 1.22 - 0.3 * ply, 0.93, plain );`);
  };
  material.customProgramCacheKey = () => 'folded';
  return material;
}

export function facadeMaterials() {
  return {
    wall: walls(),
    band: panelled({ color: 0xedebe5, roughness: 0.55 }, true),
    stone: panelled({ color: 0xedebe5, roughness: 0.6 }),
    silver: panelled({ color: 0xc6ccd1, roughness: 0.6 }),
    // The screens round the roofs of the offices.
    screen: standard({ color: 0x9fb6c6, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false }),
    sign: standard({ color: 0xe9ebed, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 }),
    gold: folded({ color: 0xc07f3e, metalness: 0.25, roughness: 0.42, emissive: 0x201000 }),
    roof: standard({ color: 0xa9a7a1, roughness: 0.95 }),
    plant: standard({ color: 0x8d9298, metalness: 0.4, roughness: 0.6 }),
    green: standard({ color: 0x6f9a4a, roughness: 1 }),
    // Drawn into the shadow map only, by its sunny side: the far side lies so close behind the facade that the bias
    // would let the sun through to the shaded storeys.
    caster: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.FrontSide }),
  };
}
