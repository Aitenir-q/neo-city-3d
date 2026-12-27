// A soft halo round the lights of the evening and, fainter, round the white walls in the sun. The finished frame is copied, its brightest parts are blurred at a
// quarter and an eighth of the size and added back, which is cheap enough for a phone.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';

const shader = (uniforms, fragmentShader, options) => new THREE.ShaderMaterial({
  uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, ...options,
});

export function createGlow(renderer) {
  const bright = shader({ map: { value: null }, texel: { value: new THREE.Vector2() }, from: { value: 0 } }, `
    uniform sampler2D map; uniform vec2 texel; uniform float from; varying vec2 vUv;
    void main() {
      vec3 c = ( texture2D( map, vUv + texel * vec2( -1.0, -1.0 ) ).rgb + texture2D( map, vUv + texel * vec2( 1.0, -1.0 ) ).rgb
        + texture2D( map, vUv + texel * vec2( -1.0, 1.0 ) ).rgb + texture2D( map, vUv + texel * vec2( 1.0, 1.0 ) ).rgb ) * 0.25;
      float light = max( c.r, max( c.g, c.b ) );
      gl_FragColor = vec4( c * smoothstep( from, 1.0, light ), 1.0 );
    }`);
  const blur = shader({ map: { value: null }, step: { value: new THREE.Vector2() } }, `
    uniform sampler2D map; uniform vec2 step; varying vec2 vUv;
    void main() {
      vec3 c = texture2D( map, vUv ).rgb * 0.227;
      c += ( texture2D( map, vUv + step * 1.385 ).rgb + texture2D( map, vUv - step * 1.385 ).rgb ) * 0.316;
      c += ( texture2D( map, vUv + step * 3.231 ).rgb + texture2D( map, vUv - step * 3.231 ).rgb ) * 0.070;
      gl_FragColor = vec4( c, 1.0 );
    }`);
  const add = shader({ near: { value: null }, wide: { value: null }, strength: { value: 1 } }, `
    uniform sampler2D near; uniform sampler2D wide; uniform float strength; varying vec2 vUv;
    void main() { gl_FragColor = vec4( ( texture2D( near, vUv ).rgb * 0.4 + texture2D( wide, vUv ).rgb * 0.6 ) * strength, 1.0 ); }`,
  { blending: THREE.AdditiveBlending, transparent: true });
  const quad = new FullScreenQuad(bright);
  const target = () => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const quarter = [target(), target()], eighth = [target(), target()];
  let frame = null;

  const draw = (material, into) => {
    quad.material = material;
    renderer.setRenderTarget(into);
    quad.render(renderer);
  };
  const soften = (from, [first, second]) => {
    blur.uniforms.map.value = from;
    blur.uniforms.step.value.set(1 / first.width, 0);
    draw(blur, first);
    blur.uniforms.map.value = first.texture;
    blur.uniforms.step.value.set(0, 1 / first.height);
    draw(blur, second);
    return second.texture;
  };

  return {
    setSize(width, height) {
      frame?.dispose();
      frame = new THREE.FramebufferTexture(width, height);
      frame.minFilter = frame.magFilter = THREE.LinearFilter;
      bright.uniforms.texel.value.set(1 / width, 1 / height);
      for (const t of quarter) t.setSize(Math.ceil(width / 4), Math.ceil(height / 4));
      for (const t of eighth) t.setSize(Math.ceil(width / 8), Math.ceil(height / 8));
    },
    // Parts brighter than `from` glow.
    render({ from, strength }) {
      bright.uniforms.from.value = from;
      add.uniforms.strength.value = strength;
      renderer.setRenderTarget(null);
      renderer.copyFramebufferToTexture(frame);
      bright.uniforms.map.value = frame;
      draw(bright, quarter[0]);
      add.uniforms.near.value = soften(quarter[0].texture, [quarter[1], quarter[0]]);
      add.uniforms.wide.value = soften(add.uniforms.near.value, eighth);
      renderer.autoClear = false;
      draw(add, null);
      renderer.autoClear = true;
    },
  };
}
