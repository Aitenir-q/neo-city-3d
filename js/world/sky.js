// The sky of every hour, painted into a panorama that is both what is seen and what lights and is mirrored. By day a
// clear blue one with white clouds; at the blue hour deep blue overhead, the last warm light low on the side where
// the sun went down, and clouds lit from below. The shapes of the clouds take long to work out, so they are drawn once
// and only coloured anew when the hour changes.
import * as THREE from 'three';
import { PANORAMA } from './assets.js?v=419f967728';
import { RANGE, range } from './mountains.js?v=419f967728';

const COMMON = `
  varying vec2 vUv;

  float hash( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
  float noise( vec3 p ) {
    vec3 i = floor( p ), f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( hash( i ), hash( i + vec3( 1, 0, 0 ) ), f.x ), mix( hash( i + vec3( 0, 1, 0 ) ), hash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
      mix( mix( hash( i + vec3( 0, 0, 1 ) ), hash( i + vec3( 1, 0, 1 ) ), f.x ), mix( hash( i + vec3( 0, 1, 1 ) ), hash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
  }
  float clouds( vec3 p ) {
    float sum = 0.0, size = 0.5;
    for ( int i = 0; i < 6; i ++ ) { sum += size * noise( p ); p = p * 2.13 + 3.1; size *= 0.5; }
    return sum;
  }
  vec3 direction() {
    float around = ( vUv.x - 0.5 ) * 6.2831853, up = ( vUv.y - 0.5 ) * 3.1415927;
    return vec3( cos( up ) * cos( around ), sin( up ), cos( up ) * sin( around ) );
  }
`;

// Red: heaps on a flat ceiling, so that they grow smaller towards the horizon. Blue and alpha: the same a little further
// along x and z, which tells the side turned to the sun. Green: long clouds, stretched sideways and squeezed towards the
// horizon.
const CLOUDS = `${COMMON}
  float heaps( vec3 p ) { return clouds( p + clouds( p * 1.9 ) * 0.55 ); }
  void main() {
    vec3 d = direction();
    vec3 p = vec3( d.xz / ( max( d.y, 0.0 ) + 0.16 ) * 1.7, 4.0 );
    vec3 q = vec3( d.x, d.y * 7.0, d.z ) * 2.6;
    gl_FragColor = vec4( heaps( p ), clouds( q + clouds( q * 1.7 ) * 0.9 ), heaps( p + vec3( 0.22, 0.0, 0.0 ) ), heaps( p + vec3( 0.0, 0.22, 0.0 ) ) );
  }
`;

const SKY = `${COMMON}
  uniform sampler2D shapes; uniform vec3 sun; uniform float dusk; uniform float dark;

  vec3 byDay( vec3 d, float h, vec4 shape ) {
    // Low over the horizon the sun is golden and dazzles less.
    float near = max( dot( d, sun ), 0.0 ), low = 1.0 - smoothstep( 0.12, 0.5, sun.y );
    vec3 colour = mix( vec3( 0.4, 0.62, 0.88 ), vec3( 0.15, 0.36, 0.76 ), smoothstep( 0.0, 0.3, h ) );
    colour = mix( colour, vec3( 0.05, 0.16, 0.48 ), smoothstep( 0.25, 1.0, h ) );
    colour += mix( vec3( 1.0, 0.88, 0.68 ), vec3( 0.34, 0.17, 0.03 ), low ) * ( 0.25 * pow( near, 6.0 ) + 1.6 * pow( near, 90.0 ) );

    // The side of a cloud turned to the sun is white and the far side is shaded.
    float beyond = dot( shape.ba - shape.r, sun.xz );
    float cover = smoothstep( 0.6, 0.8, shape.r ) * smoothstep( 0.02, 0.1, h );
    vec3 cloud = mix( vec3( 0.55, 0.64, 0.78 ), mix( vec3( 1.35, 1.3, 1.22 ), vec3( 1.05, 0.86, 0.66 ), low ), smoothstep( -0.1, 0.12, - beyond ) );
    colour = mix( colour, cloud, cover * 0.92 );

    // Haze along the horizon and past the edge of the ground, and well below it the green land that the glass mirrors
    // when it looks down.
    colour = mix( colour, vec3( 0.56, 0.72, 0.86 ), max( exp( - h * 26.0 ) * 0.8, 1.0 - smoothstep( -0.045, 0.004, d.y ) ) );
    return mix( colour, vec3( 0.16, 0.22, 0.14 ), 1.0 - smoothstep( -0.34, -0.2, d.y ) );
  }

  vec3 atDusk( vec3 d, float h, vec4 shape ) {
    float towards = max( dot( normalize( d.xz ), normalize( sun.xz ) ), 0.0 ), glow = 1.0 - 0.8 * dark;
    vec3 colour = mix( vec3( 0.19, 0.32, 0.48 ), vec3( 0.045, 0.13, 0.31 ), smoothstep( 0.0, 0.13, h ) );
    colour = mix( colour, vec3( 0.01, 0.032, 0.095 ), smoothstep( 0.13, 0.85, h ) );
    colour *= 1.0 - 0.55 * dark;
    colour = mix( colour, mix( vec3( 0.3, 0.28, 0.38 ), vec3( 0.72, 0.42, 0.28 ), towards ), exp( - h * 24.0 ) * 0.6 * glow );
    // Any brighter, and the tone mapping would turn the orange white.
    colour = mix( colour, vec3( 0.92, 0.4, 0.13 ), exp( - h * 11.0 ) * pow( towards, 2.5 ) * glow );

    float cover = smoothstep( 0.46, 0.7, shape.g ) * smoothstep( 0.0, 0.035, h ) * ( 1.0 - smoothstep( 0.45, 0.8, h ) );
    vec3 lit = mix( vec3( 0.42, 0.27, 0.27 ), vec3( 1.5, 0.56, 0.22 ), pow( towards, 1.6 ) );
    vec3 cloud = mix( vec3( 0.028, 0.05, 0.11 ), lit, exp( - h * 7.0 ) * glow );
    colour = mix( colour, cloud, cover * 0.9 );

    // Below the horizon: haze first, so that no dark stripe shows past the edge of the ground, then the dark city,
    // which is what the glass mirrors when it looks down.
    colour = mix( colour, vec3( 0.085, 0.145, 0.24 ) * ( 1.0 - 0.5 * dark ), 1.0 - smoothstep( -0.045, 0.004, d.y ) );
    return mix( colour, vec3( 0.028, 0.032, 0.055 ), 1.0 - smoothstep( -0.22, -0.07, d.y ) );
  }

  void main() {
    vec3 d = direction();
    float h = max( d.y, 0.0 );
    vec4 shape = texture2D( shapes, vUv );
    gl_FragColor = vec4( mix( byDay( d, h, shape ), atDusk( d, h, shape ), dusk ), 1.0 );
  }
`;

function sheet(fragmentShader, uniforms = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, fragmentShader, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  }));
  mesh.frustumCulled = false;
  return mesh;
}

export function createSky(renderer) {
  const canvas = (share = 1) => {
    const target = new THREE.WebGLRenderTarget(...PANORAMA.map((side) => side * share), { type: THREE.HalfFloatType, depthBuffer: false });
    target.texture.wrapS = THREE.RepeatWrapping;
    return target;
  };
  // Only the glass mirrors the sky sharply, and it reads the panorama (facade.js). What lights the rest is smaller: it is
  // blurred anew for every hour, which takes the graphics card long.
  const shapes = canvas(), panorama = canvas(), light = canvas(0.25);
  light.texture.mapping = THREE.EquirectangularReflectionMapping;
  const clouds = sheet(CLOUDS);
  const uniforms = { shapes: { value: shapes.texture }, sun: { value: new THREE.Vector3() }, dusk: { value: 0 }, dark: { value: 0 } };
  const painting = sheet(SKY, uniforms);
  const camera = new THREE.Camera();
  const draw = (what, target) => {
    renderer.setRenderTarget(target);
    renderer.render(what, camera);
    renderer.setRenderTarget(null);
  };

  // What is seen. The background of a scene would be turned into a cube once and never again.
  const dome = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { panorama: { value: panorama.texture }, ...range },
    vertexShader: `
      varying vec3 vRay;
      void main() {
        vec4 ray = inverse( projectionMatrix ) * vec4( position.xy, 1.0, 1.0 );
        vRay = transpose( mat3( viewMatrix ) ) * ( ray.xyz / ray.w );
        gl_Position = vec4( position.xy, 1.0, 1.0 );
      }`,
    fragmentShader: `
      #include <common>
      uniform sampler2D panorama; varying vec3 vRay;
      ${RANGE}
      void main() {
        vec3 ray = normalize( vRay );
        vec3 mist = texture2D( panorama, equirectUv( normalize( vec3( ray.x, 0.012, ray.z ) ) ) ).rgb;
        gl_FragColor = vec4( withRange( texture2D( panorama, equirectUv( ray ) ).rgb, mist, ray ), 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  }));
  dome.frustumCulled = false;
  // After all solid things, so that only what is left of the picture is painted, and before the ground, which leaves no
  // depth (site.js).
  dome.renderOrder = 99;
  dome.userData.far = true;

  let shaped = false, painted = null;
  return {
    dome,
    panorama: panorama.texture,
    light: light.texture,
    // To be compiled before the first painting.
    sheets: new THREE.Group().add(clouds, painting),
    paint({ hour, sun, dusk, dark }) {
      if (hour === painted) return;
      if (!shaped) draw(clouds, shapes);
      shaped = true;
      painted = hour;
      uniforms.sun.value.copy(sun);
      uniforms.dusk.value = dusk;
      uniforms.dark.value = dark;
      draw(painting, panorama);
      draw(painting, light);
      light.texture.needsPMREMUpdate = true;
    },
  };
}
