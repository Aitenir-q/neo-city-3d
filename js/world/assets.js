// Surface textures and furniture models (Poly Haven, CC0; see tools/materials.json). They come in two parts, each
// fetched when it is first needed: what the district shows and what the rooms show.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Graphics built into older processors, old cards, and a computer that draws without a card at all.
const WEAK = /SwiftShader|Basic Render|llvmpipe|Intel.* U?HD Graphics|GMA|Radeon.* (HD|R[2-5]) |GeForce (GT |[2-8]\d\dM|9[1-3]0M)/;
function weakCard() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const name = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return WEAK.test(name);
}

// A phone, a weak computer, or a device asked to save data, gets the half-size pictures and fewer leaves; both sets of
// pictures are made by tools/make_assets.py.
export const LITE = matchMedia('(max-width: 700px), (max-height: 500px)').matches || navigator.connection?.saveData === true || weakCard();
// The size of the drawn sky (sky.js).
export const PANORAMA = LITE ? [1024, 512] : [2048, 1024];
const ROOT = LITE ? 'assets/ph-lite' : 'assets/ph';
// The web server keeps files for a month: the build gives this file a version (?v=...), and the models follow it.
export const VERSION = new URL(import.meta.url).search;
const ALL = ['diff', 'nor', 'rough'];
const SLOTS = { diff: 'map', nor: 'normalMap', rough: 'roughnessMap' };
const OUTDOORS = { asphalt_02: ALL, wood_floor: ALL };
const INDOORS = { white_plaster_02: ['nor'], large_floor_tiles_02: ALL };
const MODELS = [
  'sofa_02', 'mid_century_lounge_chair', 'modern_arm_chair_01', 'dining_chair_02', 'modern_coffee_table_01',
  'modern_wooden_cabinet', 'round_wooden_table_02', 'potted_plant_01', 'potted_plant_02', 'potted_plant_04', 'ceramic_vase_01',
];

function counting(onProgress) {
  const manager = new THREE.LoadingManager();
  manager.onProgress = (url, done, total) => onProgress(done / total);
  return manager;
}

async function loadSurfaces(manager, wanted) {
  const images = new THREE.TextureLoader(manager);
  return Object.fromEntries(await Promise.all(Object.entries(wanted).map(async ([name, kinds]) => {
    const maps = await Promise.all(kinds.map(async (kind) => {
      const texture = await images.loadAsync(`${ROOT}/textures/${name}_${kind}.webp`);
      if (kind === 'diff') texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 8;
      return [SLOTS[kind], texture];
    }));
    return [name, Object.fromEntries(maps)];
  })));
}

async function loadMountains(manager) {
  const images = new THREE.TextureLoader(manager), folder = `assets/mountains${LITE ? '/lite' : ''}`;
  const [colour, shape] = await Promise.all(['colour', 'shape'].map((name) => images.loadAsync(`${folder}/${name}.webp${VERSION}`)));
  colour.colorSpace = THREE.SRGBColorSpace;
  return { colour, shape };
}

export async function loadAssets(onProgress) {
  const manager = counting(onProgress);
  const [surfaces, mountains] = await Promise.all([loadSurfaces(manager, OUTDOORS), loadMountains(manager)]);
  return { surfaces, mountains, models: {} };
}

export async function loadRooms(assets, onProgress) {
  const manager = counting(onProgress);
  const gltf = new GLTFLoader(manager);
  const modelJobs = MODELS.map(async (name) => {
    const { scene } = await gltf.loadAsync(`${ROOT}/models/${name}/${name}.gltf${VERSION}`);
    scene.traverse((object) => {
      if (!object.isMesh) return;
      object.castShadow = object.receiveShadow = true;
      object.userData.shared = true;
    });
    const box = new THREE.Box3().setFromObject(scene);
    return [name, { scene, box, size: box.getSize(new THREE.Vector3()) }];
  });
  const [surfaces, models] = await Promise.all([loadSurfaces(manager, INDOORS), Promise.all(modelJobs)]);
  Object.assign(assets.surfaces, surfaces);
  assets.models = Object.fromEntries(models);
}

// The pictures of a surface at one size. All finishes share them: each new copy would send the picture to the graphics
// card once more.
const tiled = new Map();

// A tiling surface material; `size` is how many metres one copy of the texture covers. `relief` is for a surface of
// which only the bumps are taken from the photograph, while the colour stays even.
export function surface(assets, name, size, { relief = false, ...options } = {}) {
  const key = `${name}:${size}`;
  if (!tiled.has(key)) {
    tiled.set(key, Object.fromEntries(Object.entries(assets.surfaces[name]).map(([slot, texture]) => {
      const copy = texture.clone();
      copy.repeat.set(1 / size, 1 / size);
      return [slot, copy];
    })));
  }
  const maps = tiled.get(key);
  return new THREE.MeshStandardMaterial({ ...maps, roughness: relief ? 0.9 : 1, metalness: 0, ...options });
}
