// Interior finishes. A style sets the paint, floors, timber, upholstery and the mood of the light.
// Colours are hex; tints are multipliers (above 1 brightens a texture); tones are [hue, saturation, lightness].
export const STYLES = [
  {
    id: 'light', name: 'Светлая', swatch: ['#f4efe6', '#b9d3c4', '#c8c4bb'],
    wall: 0xf8f6f1, ceiling: 0xfffaf0,
    floor: { wood: [2.6, 3.5, 5], stone: [3.6, 3.35, 3.1], bath: [3.8, 3.7, 3.6], carpet: 0x7b8893 }, tiles: 0xf3f2ef,
    oak: [34, 34, 72], walnut: [28, 32, 50],
    front: 0xf3f1ec, base: 0xdcd8d0, counter: 0xf6f2ea, brass: 0xcfae78,
    accents: [0xb9d3c4, 0xd6e2ea, 0xeadfcf, 0xe3c9c0],
    covers: [[200, 22, 74], [160, 22, 66], [30, 24, 76]],
    rug: [34, 22, 86], curtain: [40, 14, 92], headboard: [34, 18, 70], towel: [195, 18, 84],
    boucle: [36, 14, 86], leather: 0xb98d62,
    upholstery: { sofa_02: 0xc8c4bb, dining_chair_02: 0xe3dccf, modern_arm_chair_01_pillow: 0xbfc7c4 },
    wood: [1.35, 1.28, 1.15],
    mood: { sun: 0xfff2e0, sunGain: 1, sky: 0xdbe8f7, ground: 0xc9b08e, fill: 0.55, lamp: 0xffe2b8, lampGain: 1, ambient: 0.6, exposure: 0.85 },
  },
  {
    id: 'warm', name: 'Тёплая', swatch: ['#f1dfc6', '#d98b63', '#b77452'],
    wall: 0xf3e4cf, ceiling: 0xfbf0df,
    floor: { wood: [2.3, 2.5, 2.7], stone: 0xf0e0c8, bath: 0xe3d2b8, carpet: 0x927b66 }, tiles: 0xd8c3a4,
    oak: [26, 48, 46], walnut: [22, 46, 30],
    front: 0xeadcc4, base: 0xa88c74, counter: 0xe9dcc6, brass: 0xc79a4c,
    accents: [0xd98b63, 0xe2ae4a, 0xcfa08a, 0x9aa57a],
    covers: [[16, 62, 52], [40, 70, 56], [8, 50, 42]],
    rug: [28, 44, 70], curtain: [30, 40, 82], headboard: [24, 36, 48], towel: [30, 30, 82],
    boucle: [34, 34, 82], leather: 0x7d4429,
    upholstery: { sofa_02: 0xb77452, dining_chair_02: 0x8f6148, modern_arm_chair_01_pillow: 0xc9a27a },
    wood: [1.0, 0.8, 0.65],
    mood: { sun: 0xffdcb0, sunGain: 0.9, sky: 0xf0dcc0, ground: 0xa8784c, fill: 0.6, lamp: 0xffc98a, lampGain: 1.1, ambient: 0.55, exposure: 0.85 },
  },
  {
    id: 'graphite', name: 'Графит', swatch: ['#d9dcdf', '#38434d', '#2d4a45'],
    wall: 0xd9dcdf, ceiling: 0xe8eaec,
    floor: { wood: [1, 1.2, 1.5], stone: 0x9da3a8, bath: 0x6e777d, carpet: 0x474e56 }, tiles: 0x868d92,
    oak: [24, 22, 32], walnut: [22, 20, 22],
    front: 0x55585b, base: 0x46494c, counter: 0x5a5f64, brass: 0xb89255,
    accents: [0x38434d, 0x2d4a45, 0x6b6058, 0x1f2a36],
    covers: [[210, 40, 32], [160, 38, 28], [26, 30, 38]],
    rug: [210, 10, 38], curtain: [210, 8, 46], headboard: [214, 12, 38], towel: [210, 10, 30],
    boucle: [212, 6, 62], leather: 0x4f3324,
    upholstery: { sofa_02: 0x535a61, dining_chair_02: 0x44484d, modern_arm_chair_01_pillow: 0x4a5560 },
    wood: [0.55, 0.5, 0.46],
    mood: { sun: 0xffe6c8, sunGain: 0.8, sky: 0xb8c8dc, ground: 0x6a5a4a, fill: 0.5, lamp: 0xffcf96, lampGain: 1.5, ambient: 0.5, exposure: 0.92 },
  },
];

const KEY = 'neo-city-style';

export const styleById = (id) => STYLES.find((s) => s.id === id) ?? STYLES[0];

export const currentStyle = () => styleById(localStorage.getItem(KEY));

export const saveStyle = (id) => localStorage.setItem(KEY, id);
