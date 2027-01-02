// People in the yard: a dozen figures (figures.js), each used several times in other clothes. They stand, sit and stroll
// where the visitor passes by, and appear only to a visitor on foot.
import * as THREE from 'three';
import { LITE } from './assets.js?v=419f967728';
import { coarser } from './coarse.js?v=419f967728';
import { createFigure, thing } from './figures.js?v=419f967728';
import { toWorld } from './shapes.js?v=419f967728';
import { PARASOLS } from './yard.js?v=419f967728';

// From how many metres on a figure is drawn with a tenth of its corners.
const PLAIN = LITE ? 9 : 16;

const box = (w, h, d, x, y, z, tilt = 0) => new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z);
const rod = (from, to, r) => {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  return new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate(...a.lerp(b, 0.5).toArray());
};
const wheel = (r, x, y, z) => new THREE.TorusGeometry(r, 0.018, 6, 20).rotateY(Math.PI / 2).translate(x, y, z);
const stroller = [
  ...thing('top', box(0.4, 0.2, 0.62, 0, 0.62, 0.95), new THREE.SphereGeometry(0.27, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.78, 1, 1).rotateX(-0.5).translate(0, 0.72, 0.78)),
  ...thing('shoes', rod([-0.2, 1.0, 0.36], [0.2, 1.0, 0.36], 0.016), ...[-0.2, 0.2].flatMap((x) => [rod([x, 1.0, 0.36], [x, 0.2, 1.12], 0.013), rod([x, 0.62, 0.72], [x, 0.16, 0.66], 0.013), wheel(0.14, x, 0.155, 0.62), wheel(0.12, x, 0.135, 1.16)])),
];
const phone = thing('shoes', box(0.072, 0.145, 0.009, -0.075, 1.225, 0.36, -0.7));
const bag = thing('shoes', box(0.08, 0.2, 0.26, -0.25, 0.95, 0.0), rod([-0.25, 1.05, 0.1], [-0.17, 1.47, 0.02], 0.009), rod([-0.25, 1.05, -0.1], [-0.17, 1.47, -0.04], 0.009));
const cup = [...thing('skin', new THREE.CylinderGeometry(0.036, 0.03, 0.085, 12).translate(-0.1, 0.8, 0.42))];

const HANGING = [[[0.215, 1.135, -0.035], [0.22, 0.89, 0.035]], [[-0.215, 1.135, -0.035], [-0.22, 0.89, 0.035]]];
const AT_EASE = [[[0.1, 0.5, 0.03], [0.115, 0.09, -0.02], 0.2], [[-0.115, 0.5, 0.05], [-0.15, 0.09, 0.05], -0.35]];
const STRIDE = [[[0.09, 0.53, 0.15], [0.09, 0.13, 0.31], 0.05, -0.28], [[-0.09, 0.5, 0.0], [-0.09, 0.2, -0.33], -0.05, 0.75]];
const SEATED = [[[0.12, 0.5, 0.42], [0.13, 0.09, 0.4], 0.15], [[-0.12, 0.5, 0.42], [-0.13, 0.09, 0.34], -0.15]];
const slim = ([x, y, z]) => [x * 0.9, y, z];
const POSES = {
  chat: { legs: AT_EASE, arms: [HANGING[0], [[-0.225, 1.14, 0.0], [-0.16, 1.1, 0.24]]], look: 0.2 },
  pockets: { legs: AT_EASE, arms: [[[0.245, 1.14, -0.08], [0.165, 0.95, 0.06], true], [[-0.245, 1.14, -0.08], [-0.165, 0.95, 0.06], true]], wear: 'coat', look: -0.25 },
  phone: { woman: true, legs: AT_EASE, arms: [HANGING[0].map(slim), [[-0.19, 1.145, 0.02], [-0.09, 1.18, 0.25]]], cut: 'long', nod: 0.42, extra: phone },
  ladyDress: { woman: true, legs: AT_EASE, arms: [HANGING[0].map(slim), [[-0.19, 1.145, 0.01], [-0.09, 1.07, 0.22]]], wear: 'dress', cut: 'bun', look: -0.3 },
  walkMan: { seat: 0.915, legs: STRIDE, arms: [[[0.21, 1.13, -0.12], [0.205, 0.9, -0.09]], [[-0.21, 1.13, 0.06], [-0.19, 0.95, 0.24]]] },
  walkLady: { woman: true, seat: 0.915, legs: STRIDE, arms: [[[0.19, 1.13, -0.11], [0.185, 0.9, -0.09]], [[-0.215, 1.15, -0.02], [-0.185, 1.22, 0.17]]], wear: 'coat', cut: 'bob', extra: bag },
  mother: { woman: true, seat: 0.92, legs: STRIDE, arms: [[[0.195, 1.14, 0.02], [0.165, 1.02, 0.28]], [[-0.195, 1.14, 0.02], [-0.165, 1.02, 0.28]]], cut: 'long', extra: stroller },
  sitMan: { seat: 0.55, legs: SEATED, arms: [[[0.225, 0.79, 0.09], [0.13, 0.785, 0.33]], [[-0.225, 0.79, 0.11], [-0.11, 0.79, 0.34]]], extra: cup, look: 0.3 },
  sitLady: { woman: true, seat: 0.55, legs: SEATED, arms: [[[0.19, 0.79, 0.09], [0.11, 0.785, 0.32]], [[-0.19, 0.8, 0.08], [-0.09, 0.8, 0.31]]], cut: 'long', look: -0.25 },
  rest: { seat: 0.55, legs: SEATED, arms: [[[0.22, 0.77, 0.04], [0.12, 0.655, 0.26]], [[-0.22, 0.77, 0.04], [-0.12, 0.655, 0.26]]], look: 0.4 },
  child: { woman: true, legs: AT_EASE, arms: [[[0.225, 1.16, 0.02], [0.3, 0.97, 0.13]], [[-0.23, 1.2, 0.06], [-0.27, 1.37, 0.21]]], cut: 'bob' },
  boy: { seat: 0.915, legs: STRIDE, arms: [[[0.22, 1.14, -0.12], [0.25, 1.0, 0.03]], [[-0.22, 1.15, 0.09], [-0.18, 1.13, 0.32]]] },
};

// Everyone as [pose, u, v, the point they face, size, height of the ground]; plan pixels and metres.
const seatAt = (table, chair, pose, faces) => {
  const [u, v] = PARASOLS[table], turn = chair * 1.571 + 0.5, far = 0.78 * 4.27;
  return [pose, u + Math.cos(turn) * far, v - Math.sin(turn) * far, faces ?? [u, v], 1, 0.3];
};
const PEOPLE = [
  seatAt(0, 0, 'sitLady'), seatAt(0, 2, 'sitMan'), seatAt(3, 1, 'sitMan'), seatAt(3, 3, 'sitLady'), seatAt(5, 0, 'sitLady'), seatAt(5, 1, 'sitLady'),
  seatAt(6, 0, 'sitMan'), seatAt(6, 2, 'sitLady'), seatAt(7, 3, 'sitMan'), seatAt(9, 1, 'sitLady'), seatAt(1, 2, 'sitMan'), seatAt(2, 1, 'sitLady'), seatAt(2, 3, 'sitMan'),
  // The shopping street.
  ['walkLady', 864, 618, [850, 800]], ['walkMan', 868, 624, [853, 806]], ['walkMan', 853, 690, [868, 500]], ['phone', 889, 590, [860, 600]], ['ladyDress', 886, 636, [900, 640]],
  ['chat', 845, 772, [851, 771]], ['chat', 850, 771, [845, 773]], ['mother', 872, 760, [880, 600]], ['walkLady', 848, 900, [855, 700]], ['pockets', 873, 948, [850, 950]],
  // The plaza.
  ['walkMan', 566, 676, [760, 690]], ['walkLady', 600, 712, [440, 690]], ['chat', 640, 734, [647, 738]], ['pockets', 647, 739, [640, 734]], ['ladyDress', 641, 741, [645, 735]],
  ['walkLady', 690, 700, [820, 706]], ['walkMan', 520, 742, [560, 900]], ['phone', 560, 772, [600, 740]], ['child', 603, 716, [440, 694], 0.62],
  // The garden and the drive.
  ['rest', 990, 760, [1030, 758], 1, 0.36], ['sitLady', 990, 766.5, [1030, 768], 1, 0.36], ['mother', 1076, 685, [960, 676]], ['pockets', 1046, 808, [1056, 770]], ['child', 1057, 762, [1030, 740], 0.6, 0.38],
  ['boy', 1050, 742, [1075, 735], 0.66, 0.38], ['walkMan', 948, 800, [952, 690]], ['walkLady', 1110, 684, [1180, 690]], ['walkMan', 1114, 687, [1180, 694]],
  // The pool and the pond.
  ['chat', 1176, 668, [1181, 664]], ['ladyDress', 1181, 663, [1176, 668]], ['walkMan', 1348, 945, [1346, 915]], ['walkLady', 1344, 948, [1342, 917]], ['rest', 1300, 1000, [1290, 960], 1, 0.36], ['pockets', 1296, 906, [1240, 862], 1, 0.7],
  // The playground.
  ['boy', 1572, 1170, [1545, 1150], 0.62, 0.38], ['child', 1564, 1188, [1572, 1170], 0.58, 0.38], ['boy', 1588, 1186, [1590, 1210], 0.7, 0.38], ['child', 1575, 1140, [1560, 1150], 0.64, 0.38],
  ['chat', 1552, 1136, [1557, 1139], 1, 0.38], ['walkLady', 1536, 1112, [1500, 1106]], ['rest', 1604, 1172.5, [1580, 1170], 1, 0.36], ['ladyDress', 1558, 1140, [1553, 1137], 1, 0.38],
  // By houses 6 and 7.
  ['walkMan', 1390, 1016, [1300, 1000]], ['mother', 1500, 1010, [1430, 990]], ['walkLady', 1160, 1112, [1168, 1050]],
  // The slabs of the plaza lie lower than those of the yard.
].map(([pose, u, v, [toU, toV], size = 1, y = u < 780 ? 0.265 : 0.3], i) => {
  const [x, z] = toWorld(u, v);
  return { pose, x, z, y, turn: Math.atan2(toU - u, toV - v), size: size * (0.96 + ((i * 7) % 9) / 100), n: i };
});
// What a visitor on foot walks round, as [x, z, radius].
export const bystanders = PEOPLE.map(({ pose, x, z, turn }) => (pose === 'mother' ? [x + Math.sin(turn) * 0.45, z + Math.cos(turn) * 0.45, 0.75] : [x, z, 0.3]));

const TOPS = [0x2f3f55, 0xb7493c, 0xd8cdb8, 0x5f7a66, 0xe9e6df, 0x8a5a3e, 0x3b3b40, 0x7f9bb3, 0xd9a441, 0x6b4757, 0xc98f86, 0x40586b];
const BOTTOMS = [0x2b3444, 0x3a3a3c, 0xb09c7c, 0x4d5a6e, 0x25272b, 0x6d6a62];
const HAIRS = [0x17120f, 0x241913, 0x33221a, 0x1b1614, 0x4a3122, 0x6d4a2f];
const TONES = [0xd9a883, 0xe3b592, 0xc99470, 0xecc3a3, 0xd2a07a];
const SHOES = [0x2a2320, 0xe8e6e1, 0x4b3527, 0x1d1e21];

// Two faces side by side, a man's and a woman's, on white: they are laid over the tone of the skin.
function faces() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: 1024, height: 512 });
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 512, 256);
  for (const woman of [false, true]) {
    // Metres from the middle of the skull to dots.
    const X = (x) => (woman ? 384 : 128) + x * 1280, Y = (y) => 256 - ((y + 0.13) / 0.25) * 256;
    const blur = (px, draw) => { g.filter = `blur(${px * 2}px)`; draw(); g.filter = 'none'; };
    const spot = (x, y, rx, ry, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(X(x), Y(y), rx * 1280, ry * 1024, 0, 0, 7); g.fill(); };
    // The shade of the hair on the forehead and the temples.
    blur(8, () => {
      for (const [x, y, rx, ry] of [[0, 0.112, 0.09, 0.03], [-0.07, 0.045, 0.012, 0.06], [0.07, 0.045, 0.012, 0.06]]) spot(x, y, rx, ry, 'rgb(74 44 34 / 0.42)');
    });
    for (const s of [-1, 1]) {
      blur(5, () => { spot(s * 0.031, 0.012, 0.018, 0.013, 'rgb(120 70 50 / 0.42)'); spot(s * 0.046, -0.034, 0.016, 0.014, 'rgb(214 108 90 / 0.14)'); spot(s * 0.05, -0.062, 0.012, 0.02, 'rgb(130 80 60 / 0.16)'); });
      blur(3, () => { spot(s * 0.0125, -0.014, 0.0035, 0.018, 'rgb(130 78 60 / 0.24)'); spot(s * 0.0315, -0.0045, 0.012, 0.0028, 'rgb(130 78 64 / 0.3)'); });
      spot(s * 0.0315, 0.0055, 0.0128, 0.0054, 'rgb(232 226 220)');
      spot(s * 0.0315, 0.0062, 0.0058, 0.0056, 'rgb(74 48 32)');
      spot(s * 0.0315, 0.0062, 0.0026, 0.0028, 'rgb(20 14 12)');
      blur(0.8, () => spot(s * 0.0315, 0.0102, 0.013, 0.0022, 'rgb(40 26 22 / 0.5)'));
      spot(s * 0.0298, 0.0078, 0.0011, 0.0011, 'rgb(255 255 255 / 0.9)');
      g.strokeStyle = 'rgb(38 24 20)';
      g.lineWidth = woman ? 2.8 : 1.8;
      g.beginPath();
      g.moveTo(X(s * 0.0175), Y(0.0045));
      g.quadraticCurveTo(X(s * 0.032), Y(0.0175), X(s * 0.0465), Y(0.007));
      g.stroke();
      blur(0.8, () => {
        g.strokeStyle = `rgb(52 36 28 / ${woman ? 0.6 : 0.72})`;
        g.lineWidth = woman ? 3.4 : 5.6;
        g.beginPath();
        g.moveTo(X(s * 0.015), Y(0.0235));
        g.quadraticCurveTo(X(s * 0.032), Y(0.033), X(s * 0.049), Y(0.022));
        g.stroke();
      });
      blur(1.2, () => spot(s * 0.0075, -0.0375, 0.0035, 0.0022, 'rgb(90 45 35 / 0.7)'));
    }
    blur(1, () => {
      spot(0, -0.063, woman ? 0.021 : 0.022, 0.0052, woman ? 'rgb(214 150 140)' : 'rgb(208 162 148)');
      spot(0, -0.0705, 0.0165, 0.0055, woman ? 'rgb(226 166 154)' : 'rgb(218 174 160)');
      g.strokeStyle = 'rgb(110 48 42 / 0.7)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(X(-0.021), Y(-0.0655));
      g.quadraticCurveTo(X(0), Y(-0.0675), X(0.021), Y(-0.0655));
      g.stroke();
    });
    blur(6, () => spot(0, -0.082, 0.016, 0.004, 'rgb(120 70 50 / 0.35)'));
    // The shadow of a beard.
    if (!woman) blur(9, () => { spot(0, -0.09, 0.05, 0.022, 'rgb(90 80 80 / 0.2)'); });
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Folds in the cloth and strands in the hair, felt only by the light. They fade out where a dot of the screen covers more.
const RELIEF = `
  float seenWidth = max( fwidth( vBody.y ), max( fwidth( vBody.x ), fwidth( vBody.z ) ) ), sheer = 1.0 - smoothstep( 0.004, 0.014, seenWidth ), relief = 0.0;
  if ( vWorn.w > 0.5 && vWorn.w < 2.5 ) {
    float drift = 3.0 * sin( vBody.x * 21.0 + vBody.z * 17.0 ) + 2.0 * sin( vBody.y * 13.0 + vBody.x * 9.0 );
    relief = 0.0016 * sin( vBody.y * 58.0 + drift ) * sin( vBody.x * 27.0 + vBody.z * 24.0 + 1.7 * sin( vBody.y * 19.0 ) ) + 0.0005 * sin( vBody.y * 143.0 + 2.0 * drift + vBody.x * 60.0 );
  } else if ( vWorn.w > 2.5 && vWorn.w < 3.5 ) relief = 0.0011 * ( sin( vWorn.x * 74.0 + 4.0 * sin( vWorn.x * 11.0 + vWorn.y * 9.0 ) ) + 0.6 * sin( vWorn.x * 163.0 + vWorn.y * 24.0 ) );
  vec3 alongX = dFdx( - vViewPosition ), alongY = dFdy( - vViewPosition ), acrossX = cross( alongY, normal ), acrossY = cross( normal, alongX );
  float turned = dot( alongX, acrossX ) * faceDirection;
  normal = normalize( abs( turned ) * normal - sign( turned ) * sheer * ( dFdx( relief ) * acrossX + dFdy( relief ) * acrossY ) );`;

// Necklines, open jackets, buttons, belts and soles, drawn on the clothes for every dot of the screen.
const TAILORING = `
  vec3 dye = vDyed;
  float aside = abs( vWorn.x ), high = vWorn.y, front = smoothstep( - 0.05, 0.1, vWorn.z ), blur = max( fwidth( vWorn.x ), 0.0008 ), fine = max( fwidth( high ), 0.0008 );
  // Where little light gets to it, skin glows red.
  if ( vWorn.w < 0.5 ) dye *= texture2D( map, vMapUv ).rgb * mix( vec3( 1.0, 0.86, 0.8 ), vec3( 1.0 ), smoothstep( 0.1, 0.8, vFree ) );
  else if ( vWorn.w < 1.5 ) {
    #define BAND( x, a, b, soft ) ( smoothstep( ( a ) - soft, ( a ) + soft, x ) * ( 1.0 - smoothstep( ( b ) - soft, ( b ) + soft, x ) ) )
    if ( aside < 1.0 ) {
      if ( vOwn < 0.42 ) {
        // A jacket worn open over something light.
        float open = 0.016 + 0.075 * smoothstep( 1.06, 1.44, high );
        dye = mix( dye, mix( vec3( 0.82, 0.8, 0.76 ), vec3( 0.12, 0.13, 0.16 ), step( 0.3, vOwn ) ), front * ( 1.0 - smoothstep( open - blur, open + blur, aside ) ) );
        dye *= 1.0 - 0.45 * front * BAND( aside, open, open + 0.005, blur );
        dye *= 1.0 - 0.22 * front * BAND( aside, open + 0.034 * smoothstep( 1.1, 1.3, high ), open + 0.034 * smoothstep( 1.1, 1.3, high ) + 0.004, blur ) * step( 1.12, high );
      } else if ( vOwn < 0.7 ) {
        dye *= 1.0 - 0.3 * front * BAND( vWorn.x, 0.014, 0.018, blur ) - 0.12 * front * BAND( vWorn.x, - 0.018, - 0.014, blur );
        float button = length( vec2( vWorn.x, ( fract( high / 0.09 ) - 0.5 ) * 0.09 ) );
        dye = mix( dye, vec3( 0.75 ), 0.8 * front * ( 1.0 - smoothstep( 0.004, 0.007, button ) ) );
      } else if ( vOwn > 0.88 ) dye = mix( dye, vec3( 0.86 ), 0.85 * mix( smoothstep( 0.45, 0.55, fract( high * 22.0 ) ), 0.5, smoothstep( 0.008, 0.02, fine ) ) );
      float neck = length( vec2( aside / 0.078, ( 1.5 - high ) / mix( 0.045, 0.088, front ) ) ), edge = fine * 12.0;
      dye *= 1.0 - 0.25 * BAND( neck, 1.0, 1.1, edge );
      dye = mix( dye, vTone, 1.0 - smoothstep( 1.0 - edge, 1.0 + edge, neck ) );
    }
    #undef BAND
  } else if ( vWorn.w < 2.5 ) {
    // Seams down the sides, and the pockets.
    dye *= 1.0 - 0.18 * ( 1.0 - smoothstep( 0.0, 0.06, abs( vWorn.z ) ) );
    dye *= 1.0 - 0.3 * front * step( 0.88, high ) * ( 1.0 - smoothstep( 0.002, 0.006, abs( aside - 0.075 - ( high - 0.9 ) * - 0.5 ) ) );
  } else if ( vWorn.w < 3.5 ) {
    float strand = sin( vWorn.x * 90.0 + 5.0 * sin( vWorn.x * 13.0 ) ) * 0.5 + sin( vWorn.x * 211.0 + high * 30.0 ) * 0.5;
    dye *= 1.0 + 0.3 * strand;
    dye += 0.05 * dye.r / ( dye.r + 0.1 ) * pow( saturate( normalize( vNormal ).y ), 3.0 ) * ( 1.0 + 0.5 * strand );
  } else if ( aside < 1.0 ) dye = mix( mix( vec3( 0.75 ), dye * 0.4, step( 0.5, vOwn ) ), dye, smoothstep( 0.018, 0.022, high ) );
  diffuseColor.rgb = dye;`;

function clothed() {
  const material = new THREE.MeshLambertMaterial({ map: faces(), reflectivity: 0 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute float slot; attribute vec3 tone; attribute vec3 top; attribute vec3 bottom; attribute vec3 locks; attribute vec3 feet; attribute float own; attribute float free; varying float vFree; varying vec3 vBody; varying vec3 vDyed; varying vec3 vTone; varying vec4 vWorn; flat varying float vOwn;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vDyed = slot < 0.5 ? tone : slot < 1.5 ? top : slot < 2.5 ? bottom : slot < 3.5 ? locks : feet;
      vTone = tone;
      vBody = position;
      vFree = free;
      // The place on the piece of clothing, how much it looks forward, and what piece it is.
      vWorn = vec4( uv, normal.z, slot );
      vOwn = own;`);
    shader.fragmentShader = `varying float vFree; varying vec3 vBody; varying vec3 vDyed; varying vec3 vTone; varying vec4 vWorn; flat varying float vOwn;\n${shader.fragmentShader}`
      .replace('#include <map_fragment>', TAILORING)
      .replace('#include <normal_fragment_maps>', RELIEF)
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= mix( 0.3, 1.0, vFree );
        reflectedLight.directDiffuse *= mix( 0.65, 1.0, vFree );`);
  };
  material.customProgramCacheKey = () => 'people';
  return material;
}

// Works in steps, so that it can go on in the background (steps.js). `userData.seen` is from where to where a mesh is
// drawn, see selection.js.
export function* createPeople() {
  const group = new THREE.Group(), material = clothed(), dummy = new THREE.Object3D();
  for (const [name, pose] of Object.entries(POSES)) {
    const geometry = yield* createFigure({ ...pose, coarse: LITE });
    geometry.computeBoundingBox();
    geometry.translate(0, -geometry.boundingBox.min.y, 0);
    yield;
    const mine = PEOPLE.filter((person) => person.pose === name), mesh = new THREE.InstancedMesh(geometry, material, mine.length);
    mine.forEach(({ x, y, z, turn, size }, i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.y = turn;
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    for (const [part, list, step] of [['tone', TONES, 3], ['top', TOPS, 5], ['bottom', BOTTOMS, 1], ['locks', HAIRS, 5], ['feet', SHOES, 1]]) {
      const colors = mine.flatMap(({ n }) => new THREE.Color(list[(n * step + part.length) % list.length]).toArray());
      geometry.setAttribute(part, new THREE.InstancedBufferAttribute(new Float32Array(colors), 3));
    }
    geometry.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(mine.map(({ n }) => (n * 0.618 + 0.13) % 1)), 1));
    yield;
    // Pieces of clothing stay apart, and so do the arms, whose uv is 3, from the trunk.
    const { slot, uv } = geometry.attributes, plain = coarser(geometry, 0.05, (i) => slot.getX(i) + (uv.getX(i) > 1 ? 8 : 0), (i) => slot.getX(i));
    for (const [part, attribute] of Object.entries(geometry.attributes)) if (attribute.isInstancedBufferAttribute) plain.setAttribute(part, attribute.clone());
    const afar = new THREE.InstancedMesh(plain, material, mine.length);
    afar.instanceMatrix.copy(mesh.instanceMatrix);
    mesh.receiveShadow = afar.receiveShadow = afar.castShadow = true;
    mesh.userData.seen = { reach: PLAIN };
    afar.userData.seen = { beyond: PLAIN };
    group.add(mesh, afar);
  }
  return group;
}
