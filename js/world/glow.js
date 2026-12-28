// A soft halo round the lights of the evening and, fainter, round the white walls in the sun. The brightest parts of the
// finished picture are blurred at a quarter and an eighth of the size; frame.js adds them, which is cheap enough for a
// phone.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';

const shader = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
  uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false,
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
  const quad = new FullScreenQuad(bright);
  const target = () => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const quarter = [target(), target()], eighth = [target(), target()];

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
      bright.uniforms.texel.value.set(1 / width, 1 / height);
      for (const t of quarter) t.setSize(Math.ceil(width / 4), Math.ceil(height / 4));
      for (const t of eighth) t.setSize(Math.ceil(width / 8), Math.ceil(height / 8));
    },
    // Parts of the picture brighter than `from` glow. Returns the narrow and the wide halo.
    of(picture, from) {
      bright.uniforms.from.value = from;
      bright.uniforms.map.value = picture;
      draw(bright, quarter[0]);
      const near = soften(quarter[0].texture, [quarter[1], quarter[0]]);
      return { near, wide: soften(near, eighth) };
    },
  };
}
