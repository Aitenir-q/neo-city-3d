// Trees too far away to be worth their thousands of leaves. Each kind of tree is photographed once from 64 sides of the
// half sphere above it, its colours apart from its shape; a tree of the wood is then a single card that is turned to the
// eye and shows the three pictures nearest to where it is seen from, lit by the sun of the hour like everything else.
import * as THREE from 'three';
import { LITE } from './assets.js?v=f8f2170ace';
import { mirrored } from './facade.js?v=f8f2170ace';

const SIDES = 8, FRAME = LITE ? 64 : 128;
// Room left free round a tree in its picture.
const MARGIN = 0.94;
// Trees are drawn in portions of so many metres, the nearer ones first, and so are those of a portion as seen from one of
// `WAYS` directions: what stands behind them, or out of view, costs next to nothing.
const PORTION = 320, WAYS = 12;

// The half sphere is laid out on a square: its middle looks down from above, its rim along the ground.
const LAYOUT = `
  vec3 wayOf( vec2 e ) { vec2 p = vec2( e.x + e.y, e.x - e.y ) * 0.5; return normalize( vec3( p.x, 1.0 - abs( p.x ) - abs( p.y ), p.y ) ); }
  vec2 placeOf( vec3 way ) { way.y = max( way.y, 0.0 ); way /= abs( way.x ) + way.y + abs( way.z ); return vec2( way.x + way.z, way.x - way.z ); }
`;

function photograph(renderer, kinds) {
  const side = SIDES * FRAME, options = { type: THREE.UnsignedByteType, depthBuffer: false };
  const atlases = [0, 1].map(() => new THREE.WebGLRenderTarget(side * 2, side * 2, {
    ...options, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4,
  }));
  // Taken at twice the size and brought down, for soft edges.
  const film = new THREE.WebGLRenderTarget(side * 2, side * 2);
  const camera = new THREE.OrthographicCamera(), scene = new THREE.Scene();
  const picture = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, shape: { value: false } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 color; varying vec2 vSpot; varying vec3 vShade; varying vec3 vFacing;
      void main() { vSpot = uv; vShade = color; vFacing = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: `uniform sampler2D map; uniform bool shape; varying vec2 vSpot; varying vec3 vShade; varying vec3 vFacing;
      void main() {
        vec4 leaf = texture2D( map, vSpot );
        if ( leaf.a < 0.5 ) discard;
        gl_FragColor = shape ? vec4( normalize( vFacing ) * 0.5 + 0.5, ( 1.0 - step( 0.5, vSpot.x ) * step( 0.5, vSpot.y ) ) * ( 0.25 + 0.6 * vShade.r ) ) : vec4( pow( leaf.rgb * vShade, vec3( 1.0 / 2.2 ) ), 1.0 );
      }`,
  });
  const copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { film: { value: film.texture } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: 'uniform sampler2D film; varying vec2 vUv; void main() { gl_FragColor = texture2D( film, vUv ); }',
  }));
  copy.frustumCulled = false;
  const flat = new THREE.Camera(), colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), autoClear = renderer.autoClear;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const way = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  kinds.forEach(({ geometry, map, middle, reach }, kind) => {
    const mesh = new THREE.Mesh(geometry, picture);
    picture.uniforms.map.value = map;
    scene.clear().add(mesh);
    const half = reach / MARGIN;
    Object.assign(camera, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: half * 4 });
    camera.updateProjectionMatrix();
    atlases.forEach((atlas, i) => {
      picture.uniforms.shape.value = i === 1;
      film.scissorTest = false;
      film.viewport.set(0, 0, film.width, film.height);
      renderer.setRenderTarget(film);
      renderer.clear();
      for (let row = 0; row < SIDES; row++) {
        for (let col = 0; col < SIDES; col++) {
          const [ex, ey] = [col, row].map((v) => (v / (SIDES - 1)) * 2 - 1), [px, pz] = [(ex + ey) / 2, (ex - ey) / 2];
          way.set(px, 1 - Math.abs(px) - Math.abs(pz), pz).normalize();
          camera.position.copy(way).multiplyScalar(half * 2).add(middle);
          camera.up.copy(up);
          camera.lookAt(middle);
          const size = FRAME * 2;
          film.viewport.set(col * size, row * size, size, size);
          renderer.setRenderTarget(film);
          renderer.render(scene, camera);
        }
      }
      atlas.viewport.set((kind % 2) * side, Math.floor(kind / 2) * side, side, side);
      renderer.setRenderTarget(atlas);
      renderer.render(copy, flat);
    });
  });
  for (const atlas of atlases) atlas.viewport.set(0, 0, side * 2, side * 2);
  renderer.setRenderTarget(null);
  renderer.setClearColor(colour, alpha);
  renderer.autoClear = autoClear;
  film.dispose();
  picture.dispose();
  return atlases.map((atlas) => atlas.texture);
}

const VERTEX = `
  attribute vec3 sight; // kind, height of the middle, reach
  attribute vec3 outline; // half the width and half the height of the tree, as shares of the reach; 1 if it has a real twin
  uniform vec3 sunWay;
  uniform vec3 twins; // x and z of the middle and the radius of the circle in which the real trees stand
  varying vec2 vFrom0; varying vec2 vFrom1; varying vec2 vFrom2; flat varying vec3 vShares; flat varying vec2 vTurned; flat varying vec2 vCell0; flat varying vec2 vCell1; flat varying vec2 vCell2;
  ${LAYOUT}
  // Where the line of sight through \`spot\` meets the picture taken from \`way\`.
  vec2 on( vec3 spot, vec3 eye, vec3 way ) {
    vec3 across = normalize( cross( vec3( 0.0, 1.0, 0.0 ), way ) ), rise = cross( way, across );
    vec3 met = spot - eye * dot( spot, way ) / max( dot( eye, way ), 0.2 );
    return vec2( dot( met, across ), dot( met, rise ) );
  }
`;
const TURN = `
  mat3 own = mat3( instanceMatrix );
  vec3 middle = ( modelMatrix * instanceMatrix * vec4( 0.0, sight.y, 0.0, 1.0 ) ).xyz;
  #ifdef FROM_SUN
    vec3 towards = vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] );
  #else
    vec3 towards = cameraPosition - middle;
  #endif
  vec3 eye = normalize( inverse( own ) * towards );
  vec3 aside = normalize( cross( abs( eye.y ) > 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 0.0, 1.0, 0.0 ), eye ) ), upright = cross( eye, aside );
  vec3 spot = ( aside * position.x * outline.x + upright * position.y * ( outline.y * upright.y + outline.x * abs( eye.y ) ) ) * sight.z;
  #ifdef FROM_SUN
    if ( outline.z * twins.z > 0.0 ) spot = vec3( 0.0 );
  #else
    if ( outline.z * twins.z > distance( middle.xz, twins.xy ) ) spot = vec3( 0.0 );
  #endif
  vec2 grid = clamp( ( placeOf( eye ) * 0.5 + 0.5 ) * SIDES_1, vec2( 0.0 ), vec2( SIDES_1 - 0.001 ) ), cell = floor( grid ), part = grid - cell;
  vec2 second = cell + ( part.x > part.y ? vec2( 1.0, 0.0 ) : vec2( 0.0, 1.0 ) );
  vShares = vec3( 1.0 - max( part.x, part.y ), abs( part.x - part.y ), min( part.x, part.y ) );
  vCell0 = cell; vCell1 = second; vCell2 = cell + 1.0;
  vFrom0 = on( spot, eye, wayOf( vCell0 / SIDES_1 * 2.0 - 1.0 ) ) / sight.z;
  vFrom1 = on( spot, eye, wayOf( vCell1 / SIDES_1 * 2.0 - 1.0 ) ) / sight.z;
  vFrom2 = on( spot, eye, wayOf( vCell2 / SIDES_1 * 2.0 - 1.0 ) ) / sight.z;
  vec2 sheet = vec2( mod( sight.x, 2.0 ), floor( sight.x * 0.5 ) ) * SIDES;
  vCell0 += sheet; vCell1 += sheet; vCell2 += sheet;
  vTurned = normalize( vec2( own[ 0 ][ 0 ], - own[ 0 ][ 2 ] ) );
  vec3 transformed = vec3( 0.0, sight.y, 0.0 ) + spot;
`;
const FRAGMENT = `
  varying vec2 vFrom0; varying vec2 vFrom1; varying vec2 vFrom2; flat varying vec3 vShares; flat varying vec2 vTurned; flat varying vec2 vCell0; flat varying vec2 vCell1; flat varying vec2 vCell2;
  uniform sampler2D views; uniform sampler2D shapes;
  vec2 within( vec2 cell, vec2 from ) { return ( cell + clamp( from * 0.47 + 0.5, 0.004, 0.996 ) ) / ( SIDES * 2.0 ); }
`;
const defines = { SIDES: `${SIDES}.0`, SIDES_1: `${SIDES - 1}.0` };

// `kinds` are up to four { geometry, map, middle, reach }: the middle and the radius of the ball round the tree.
export function createImpostors(kinds) {
  const pictures = { views: { value: null }, shapes: { value: null }, sunWay: mirrored.sunWay, twins: { value: new THREE.Vector3() } };
  const material = new THREE.MeshLambertMaterial({
    alphaToCoverage: true, reflectivity: 0, shadowSide: THREE.DoubleSide,
    // See the leaves in vegetation.js.
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, pictures);
    shader.defines = { ...shader.defines, ...defines };
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${VERTEX}\nvoid main() {`)
      .replace('#include <begin_vertex>', TURN)
      // Its own flat card must not shade a tree: whether it stands in the sun is asked just outside the crown.
      .replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace(
        'worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 )',
        'worldPosition + vec4( sunWay * sight.z * 1.1 * length( own[ 0 ] ), 0.0 )'));
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${FRAGMENT}\nvoid main() {`)
      .replace('#include <map_fragment>', `
        vec2 at0 = within( vCell0, vFrom0 ), at1 = within( vCell1, vFrom1 ), at2 = within( vCell2, vFrom2 );
        vec4 seen = texture2D( views, at0 ) * vShares.x + texture2D( views, at1 ) * vShares.y + texture2D( views, at2 ) * vShares.z;
        diffuseColor.a = smoothstep( 0.22, 0.62, seen.a );
        if ( diffuseColor.a < 0.02 ) discard;
        vec4 form = ( texture2D( shapes, at0 ) * vShares.x + texture2D( shapes, at1 ) * vShares.y + texture2D( shapes, at2 ) * vShares.z ) / seen.a;`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= pow( seen.rgb / seen.a, vec3( 2.2 ) ) * mix( vec3( 1.0 ), vColor.rgb, smoothstep( 0.1, 0.3, form.a ) );')
      .replace('#include <normal_fragment_maps>', `
        vec3 grown = normalize( form.xyz * 2.0 - 1.0 );
        normal = normalize( ( viewMatrix * vec4( grown.x * vTurned.x + grown.z * vTurned.y, grown.y, grown.z * vTurned.x - grown.x * vTurned.y, 0.0 ) ).xyz );`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/(vDirectionalShadowCoord\[ i \] \) : 1\.0;\s*#endif)/, `$1
        // The outer leaves keep the sun from those below and behind them.
        directLight.color *= mix( 1.0, smoothstep( 0.42, 0.82, form.a ) * smoothstep( - 0.25, 0.5, dot( geometryNormal, directLight.direction ) ), step( 0.1, form.a ) );
        reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * diffuseColor.rgb * vec3( 1.1, 1.2, 0.45 )
          * ( 0.22 + 0.5 * pow( saturate( dot( - geometryViewDir, directLight.direction ) ), 4.0 ) ) * step( 0.1, form.a );`));
  };
  material.customProgramCacheKey = () => 'impostor';

  const shade = new THREE.MeshDepthMaterial();
  shade.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, pictures);
    shader.defines = { ...shader.defines, ...defines, FROM_SUN: '' };
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${VERTEX}\nvoid main() {`).replace('#include <begin_vertex>', TURN);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${FRAGMENT}\nvoid main() {`)
      .replace('#include <map_fragment>', `if ( texture2D( views, within( vCell0, vFrom0 ) ).a * vShares.x + texture2D( views, within( vCell1, vFrom1 ) ).a * vShares.y
        + texture2D( views, within( vCell2, vFrom2 ) ).a * vShares.z < 0.4 ) discard;`);
  };
  shade.customProgramCacheKey = () => 'impostor-shade';

  const outlines = kinds.map(({ geometry, middle, reach }) => {
    const { x, y, z } = (geometry.computeBoundingBox(), geometry.boundingBox.max);
    return [Math.min(1, Math.hypot(x, z) / reach), Math.min(1, Math.max(y - middle.y, middle.y) / reach)];
  });
  // Eight-sided: the corners of a square would hold nothing but air, and air costs as much to look up as leaves.
  const card = new THREE.CircleGeometry(1 / Math.cos(Math.PI / 8), 8, Math.PI / 8);
  function portion(items, shadows, twins) {
    const geometry = card.clone(), dummy = new THREE.Object3D();
    const sight = new Float32Array(items.length * 3), outline = new Float32Array(items.length * 3);
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    const at = (axis) => { const all = items.map((item) => item[axis]); return (Math.min(...all) + Math.max(...all)) / 2; };
    mesh.position.set(at('x'), 0, at('z'));
    const reach = Math.max(...items.map(({ x, z, sx, sy, kind }) => Math.hypot(x - mesh.position.x, z - mesh.position.z) + kinds[kind].reach * 2 * Math.max(sx, sy)));
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach);
    items.forEach(({ x, z, sx, sy, turn, color, kind }, i) => {
      dummy.position.set(x - mesh.position.x, 0, z - mesh.position.z);
      dummy.scale.set(sx, sy, sx);
      dummy.rotation.y = turn;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color);
      sight.set([kind, kinds[kind].middle.y, kinds[kind].reach], i * 3);
      outline.set([...outlines[kind], twins ? 1 : 0], i * 3);
    });
    geometry.setAttribute('sight', new THREE.InstancedBufferAttribute(sight, 3));
    geometry.setAttribute('outline', new THREE.InstancedBufferAttribute(outline, 3));
    mesh.customDepthMaterial = shade;
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;

    const rows = [mesh.instanceMatrix, mesh.instanceColor, geometry.attributes.sight, geometry.attributes.outline].map((attribute) => ({ attribute, first: attribute.array.slice() }));
    let shown = null;
    mesh.onBeforeRender = (renderer, scene, { matrixWorld: { elements: eye } }) => {
      const way = Math.round((Math.atan2(eye[14] - mesh.position.z, eye[12] - mesh.position.x) / (2 * Math.PI)) * WAYS);
      if (way === shown) return;
      shown = way;
      const angle = (way / WAYS) * 2 * Math.PI, depth = items.map(({ x, z }) => x * Math.cos(angle) + z * Math.sin(angle));
      const order = items.map((_, i) => i).sort((a, b) => depth[b] - depth[a]);
      for (const { attribute, first } of rows) {
        const n = attribute.itemSize;
        order.forEach((from, to) => attribute.array.set(first.subarray(from * n, from * n + n), to * n));
        attribute.needsUpdate = true;
      }
    };
    return mesh;
  }
  // `items` are { x, z, sx, sy, turn, color, kind }. With `twins` they give way to real trees near the visitor.
  function stand(items, shadows, twins = false) {
    const portions = new Map();
    for (const item of items) {
      const size = PORTION * Math.max(1, Math.round(Math.hypot(item.x, item.z) / 900)), key = `${size} ${Math.floor(item.x / size)} ${Math.floor(item.z / size)}`;
      if (!portions.has(key)) portions.set(key, []);
      portions.get(key).push(item);
    }
    return new THREE.Group().add(...[...portions.values()].map((mine) => portion(mine, shadows, twins)));
  }
  return { material, stand, twins: pictures.twins.value, photograph(renderer) { [pictures.views.value, pictures.shapes.value] = photograph(renderer, kinds); } };
}
