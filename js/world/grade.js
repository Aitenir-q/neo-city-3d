// The light of every hour from morning to night, and its colour grade after the look of big open-world games, with a
// coloured sun, cool shadows against warm highlights, rich colours and haze. The grade runs inside the tone mapping
// of every material, so it needs no extra pass and costs a phone nothing.
import * as THREE from 'three';

// The sun goes its true way over Bishkek on a midsummer day. Which way is south and west in the model follows from the
// map, see tools/make_district.py.
const LATITUDE = 42.83, TILT = 23.4, NOON = 13.05;
export const SOUTH = [0.9993, -0.0366], WEST = [0.0366, 0.9993];
const { degToRad, radToDeg, lerp, clamp, smoothstep } = THREE.MathUtils;

function sunAt(hour) {
  const turn = degToRad((hour - NOON) * 15), place = degToRad(LATITUDE), tilt = degToRad(TILT);
  const up = Math.sin(place) * Math.sin(tilt) + Math.cos(place) * Math.cos(tilt) * Math.cos(turn);
  const south = Math.sin(place) * Math.cos(tilt) * Math.cos(turn) - Math.cos(place) * Math.sin(tilt);
  const west = Math.cos(tilt) * Math.sin(turn);
  const length = Math.hypot(south, west);
  return { height: radToDeg(Math.asin(up)), way: [0, 1].map((i) => (SOUTH[i] * south + WEST[i] * west) / length) };
}

// A direction towards the light, so many degrees above the horizon.
const raised = ([x, z], degrees) => {
  const up = degToRad(degrees);
  return new THREE.Vector3(x * Math.cos(up), Math.sin(up), z * Math.cos(up));
};
// After sunset the glow that is left lights the place from just above the horizon, further north than where the sun
// went down.
const LOWEST = 7.5, GLOW = [-0.94, 0.34];

// The looks between which the light moves, each for a height of the sun in degrees. `lamps` is how many of the lamps
// and windows are alight and `grade` how much of the evening's colour grade is in; `dusk` and `dark` are for the sky
// (sky.js). `halo` is how strongly things glow that are brighter than `glare`.
const colour = (hex) => new THREE.Color(hex);
const LOOKS = [
  {
    at: -17, sun: colour(0x93a9d8), intensity: 1.1, sky: colour(0x5d7fb4), ground: colour(0x2c2d36), fill: 1.15,
    ambient: 1.05, exposure: 1.1, haze: colour(0x243650), near: 450, far: 7800, lamps: 1, grade: 1, dusk: 1, dark: 1,
    glare: 0.72, halo: 1,
  },
  {
    at: -7.6, sun: colour(0xffa468), intensity: 2.4, sky: colour(0x7ba4d6), ground: colour(0x3a3a40), fill: 1.35,
    ambient: 1.15, exposure: 1.1, haze: colour(0x4a6484), near: 450, far: 7800, lamps: 1, grade: 1, dusk: 1, dark: 0,
    glare: 0.72, halo: 1,
  },
  {
    at: 0, sun: colour(0xffb566), intensity: 2.7, sky: colour(0x9fbbd8), ground: colour(0x6d6a5c), fill: 1.25,
    ambient: 1, exposure: 1.03, haze: colour(0xa8a496), near: 400, far: 8000, lamps: 0.3, grade: 0.6, dusk: 0.7, dark: 0,
    glare: 0.85, halo: 0.7,
  },
  {
    at: 10, sun: colour(0xffcf8c), intensity: 3.6, sky: colour(0xb4cae4), ground: colour(0x9a9482), fill: 1.45,
    ambient: 1, exposure: 0.98, haze: colour(0xd6d2c4), near: 350, far: 8200, lamps: 0, grade: 0.15, dusk: 0.22, dark: 0,
    glare: 0.94, halo: 0.5,
  },
  {
    at: 32, sun: colour(0xffe9c8), intensity: 4.5, sky: colour(0xc2d6ea), ground: colour(0xa6ab96), fill: 1.7,
    ambient: 1, exposure: 0.96, haze: colour(0xc6dcee), near: 300, far: 8500, lamps: 0, grade: 0, dusk: 0, dark: 0,
    glare: 0.97, halo: 0.45,
  },
];
const DAY = LOOKS.at(-1);

function blend(a, b, k) {
  return Object.fromEntries(Object.keys(a).map((key) => [key, a[key].isColor ? a[key].clone().lerp(b[key], k) : lerp(a[key], b[key], k)]));
}

const KEY = 'neo-city-time';
export const HOURS = [6, 23];
// The blue hour, when the lamps and the windows are alight under a sky that is still bright.
const BLUE = 21.5;
// Earlier versions knew only the day and the night.
const saved = localStorage.getItem(KEY);
let hour = clamp({ day: 17, night: BLUE }[saved] ?? (Number(saved) || BLUE), ...HOURS);

export const hourNow = () => hour;
export function setHour(next) {
  hour = clamp(next, ...HOURS);
}
export const saveHour = () => localStorage.setItem(KEY, hour.toFixed(2));

// `sunFrom` points at the light. `sky` is the colour that falls from above, `heaven` what sky.js has to paint.
export function outdoorLook(at = hour) {
  const { height, way: real } = sunAt(at);
  const above = Math.max(1, LOOKS.findIndex((look) => look.at >= height));
  const [low, high] = height > DAY.at ? [DAY, DAY] : [LOOKS[above - 1], LOOKS[above]];
  const look = blend(low, high, low === high ? 0 : clamp((height - low.at) / (high.at - low.at), 0, 1));
  const gone = smoothstep(look.lamps, 0.3, 1), [x, z] = [0, 1].map((i) => lerp(real[i], GLOW[i], gone));
  const way = [x, z].map((v) => v / Math.hypot(x, z)), sunFrom = raised(way, Math.max(height, LOWEST));
  return { ...look, sunFrom, way, heaven: { hour: at, sun: sunFrom, dusk: look.dusk, dark: look.dark } };
}

// In the shade of the trees and houses the eye opens up.
export function onFoot() {
  const look = outdoorLook();
  return { ...look, intensity: look.intensity * 0.86, fill: look.fill * 1.9, ambient: look.ambient * 1.7 };
}

// Rooms seen from above keep the colours of the district, but their sun comes down more steeply, or the low one
// would stripe them with the long shadows of their own walls; it is weaker by as much, so that the ground stays as
// bright. The blue of the sky is held back too, or the shadows on the pale floors would turn blue.
// Haloes would smear a lit room. Inside at night only a little of the dusk comes in and the lamps do the
// rest.
const STEEP = 44;
const BY_DAY = { intensity: 2.9, sky: colour(0xe8e9ea), ground: colour(0xb5b0a6), fill: 1.5, ambient: 0.3 };
const BY_NIGHT = { intensity: 0.7, sky: colour(0xb9bec8), ground: colour(0x3a3a40), fill: 1.35, ambient: 0.6 };
const INSIDE = {
  sun: colour(0x8ea6e8), intensity: 0.5, sky: colour(0xc9c2c4), ground: colour(0x7a6556), fill: 0.45, ambient: 0.5, exposure: 0.71,
};
const MOON = new THREE.Vector3(-0.7, 0.5, 0.4).normalize();

export function roomsAbove() {
  const look = outdoorLook();
  const rooms = blend({ ...BY_DAY, intensity: (BY_DAY.intensity * look.intensity) / DAY.intensity }, BY_NIGHT, look.lamps);
  return { ...look, ...rooms, sunFrom: raised(look.way, Math.max(radToDeg(Math.asin(look.sunFrom.y)), STEEP)), rooms: true };
}

// `mood` is the light a finish asks for by day, see styles.js.
export function insideLook(mood) {
  const look = outdoorLook();
  const day = {
    // The colour of a low sun comes in through the windows.
    sun: colour(mood.sun).multiply(look.sun).multiply(new THREE.Color(1 / DAY.sun.r, 1 / DAY.sun.g, 1 / DAY.sun.b)),
    intensity: (2 * mood.sunGain * look.intensity) / DAY.intensity, sky: colour(mood.sky), ground: colour(mood.ground),
    // The grade deepens the highlights, so less light is let in or the white walls would burn out.
    fill: mood.fill, ambient: mood.ambient, exposure: mood.exposure * 0.78,
  };
  const sunFrom = look.sunFrom.clone().lerp(MOON, smoothstep(look.lamps, 0.2, 1)).normalize();
  return { ...look, ...blend(day, INSIDE, look.lamps), sunFrom, rooms: true, inside: true };
}

// For a flat whose light was worked out beforehand (baked.js): what comes in through its windows and from its lamps.
// Next to the sun outside a room is far darker than a picture can show, so everything indoors is given more light.
const LIFT = 3;
// How strongly the lamps shine by day and at night.
const LAMPLIGHT = [1.3, 2.4];
export function throughWindows(look, lamp) {
  const { lamps, sky, fill, ground, sun: rays, intensity: strength, sunFrom } = outdoorLook();
  const lawn = (strength * sunFrom.y * (1 - lamps) + fill) * 0.55;
  return {
    sky: sky.clone().multiplyScalar((LIFT * fill) / Math.PI), ground: ground.clone().lerp(rays, 0.2).multiplyScalar((LIFT * lawn) / Math.PI),
    sun: look.sun.clone().multiplyScalar(LIFT * look.intensity), sunFrom: look.sunFrom,
    // The eye takes the light of lamps for whiter than it is.
    lamps: colour(lamp).lerp(new THREE.Color(1, 1, 1), 0.55).multiplyScalar(lerp(...LAMPLIGHT, lamps)),
    // An evening is meant to look warm.
    usedTo: lerp(0.75, 0.45, lamps),
  };
}

// The eye gets used to a dark flat and to a bright one, but not wholly. `level` is how much light it has on the whole,
// `gain` makes up for a dark finish, which throws back less of it.
// Above 9 it would run into the hundredths of `graded`.
export const adapted = (level, gain) => Math.min(9, 3.7 * gain * (0.5 / Math.max(level, 0.02)) ** 0.8);

// By day the exposure that suits a flat suits the view from its windows too. In the evening the lamps are inside, and
// the same exposure would turn the dusk back into day: the town then keeps the light it has from the street, and the
// flat alone is lifted above it. `inner` is by how much, `rays` what is left of the straight light in the flat.
const STREET = { intensity: 0.45, exposure: 1.25 };
export function pastWindows(look, exposure) {
  const { sun, intensity, sky, ground, fill, ambient, exposure: own } = outdoorLook();
  const street = { sun, intensity: intensity * STREET.intensity, sky, ground, fill, ambient, exposure: own * STREET.exposure };
  const flat = Object.fromEntries(Object.keys(street).map((key) => [key, look[key]]));
  const seen = blend({ ...flat, exposure }, street, look.lamps);
  // Once the sun is down no beam of it should draw a sharp edge on a wall.
  const beam = look.intensity * lerp(1, 0.2, look.lamps);
  const rays = ['r', 'g', 'b'].map((c) => (look.sun[c] * beam) / (seen.sun[c] * seen.intensity));
  return { look: { ...look, ...seen, baked: true }, inner: exposure / seen.exposure, rays: new THREE.Color(...rays) };
}

// Both ends of the grade are in one function, and how much of the evening's is in comes along with the exposure, a value
// the materials already receive, so that the time of day recompiles nothing: the hundredths in tens, then the exposure.
export const graded = ({ exposure, grade }) => exposure + 10 * Math.round(grade * 100);

const GRADES = {
  day: { saturation: 1.02, contrast: 0.32, shadows: [0, 0.008, 0.024], lights: [0.018, 0.008, -0.012] },
  evening: { saturation: 1.08, contrast: 0.24, shadows: [-0.008, 0.01, 0.022], lights: [0.035, 0.012, -0.026] },
};
const glsl = (value) => (Array.isArray(value) ? `vec3(${value.map(glsl).join(', ')})` : value.toFixed(4));
const either = (name) => `mix( ${glsl(GRADES.day[name])}, ${glsl(GRADES.evening[name])}, evening )`;

// Must run before the first material is compiled.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    float tens = floor( toneMappingExposure / 10.0 ), evening = tens / 100.0;
    color *= 1.0 - tens * 10.0 / toneMappingExposure;
    vec3 c = pow( saturate( NeutralToneMapping( color ) ), vec3( 1.0 / 2.2 ) );
    float light = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
    c = saturate( mix( vec3( light ), c, ${either('saturation')} ) );
    c = mix( c, c * c * ( 3.0 - 2.0 * c ), ${either('contrast')} );
    c += ${either('shadows')} * ( 1.0 - smoothstep( 0.0, 0.6, light ) ) + ${either('lights')} * smoothstep( 0.4, 1.0, light );
    return pow( saturate( c ), vec3( 2.2 ) );
  }`,
);
