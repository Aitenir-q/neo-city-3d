// The picture is drawn aside with smooth edges and then laid on the screen in one go, together with the haloes round the
// lights. A screen with smooth edges of its own would have to be copied back for the haloes, which is what a weak
// graphics card is slowest at.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const SMOOTH = 4;

export function createFrame(renderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: SMOOTH, resolveDepthBuffer: false });
  // Makes three.js finish the colours here as it does for the screen: tone and grade belong to the materials.
  target.isXRRenderTarget = true;
  target.texture.colorSpace = THREE.SRGBColorSpace;
  // Without it the smooth and the final copy get different formats, and the one cannot be laid down in the other.
  target.texture.internalFormat = 'RGBA8';

  const uniforms = {
    map: { value: target.texture }, texel: { value: new THREE.Vector2() }, sharpen: { value: 0 },
    near: { value: null }, wide: { value: null }, halo: { value: 0 },
  };
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    // A picture drawn smaller than the screen gets its edges back, less so where they are strong already.
    fragmentShader: `
      uniform sampler2D map; uniform sampler2D near; uniform sampler2D wide; uniform vec2 texel; uniform float sharpen; uniform float halo; varying vec2 vUv;
      void main() {
        vec3 c = texture2D( map, vUv ).rgb;
        if ( sharpen > 0.0 ) {
          vec3 up = texture2D( map, vUv + vec2( 0.0, texel.y ) ).rgb, down = texture2D( map, vUv - vec2( 0.0, texel.y ) ).rgb;
          vec3 right = texture2D( map, vUv + vec2( texel.x, 0.0 ) ).rgb, left = texture2D( map, vUv - vec2( texel.x, 0.0 ) ).rgb;
          vec3 low = min( c, min( min( up, down ), min( left, right ) ) ), high = max( c, max( max( up, down ), max( left, right ) ) );
          vec3 share = sqrt( clamp( min( low, 1.0 - high ) / max( high, 1e-3 ), 0.0, 1.0 ) ) * - 0.2 * sharpen;
          c = clamp( ( c + ( up + down + left + right ) * share ) / ( 1.0 + 4.0 * share ), 0.0, 1.0 );
        }
        if ( halo > 0.0 ) c += ( texture2D( near, vUv ).rgb * 0.4 + texture2D( wide, vUv ).rgb * 0.6 ) * halo;
        gl_FragColor = vec4( c, 1.0 );
      }`,
  }));

  return {
    target,
    // `detail` is how large the picture is drawn next to the screen.
    setSize(width, height, detail) {
      target.setSize(Math.round(width * detail), Math.round(height * detail));
      uniforms.texel.value.set(1 / target.width, 1 / target.height);
      uniforms.sharpen.value = detail < 1 ? 1 : 0;
    },
    // `glow` is what glow.js returns, or null.
    show(glow, strength = 0) {
      uniforms.halo.value = glow ? strength : 0;
      uniforms.near.value = glow?.near ?? null;
      uniforms.wide.value = glow?.wide ?? null;
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
  };
}
