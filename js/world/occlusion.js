// Soft shade where surfaces meet (ground-truth ambient occlusion). The picture is drawn as usual and then
// darkened by the occlusion worked out from a second, half-size drawing of its depth and normals.
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export function createOcclusion(renderer, scene, camera) {
  const pass = new GTAOPass(scene, camera, 1, 1);
  pass.output = GTAOPass.OUTPUT.Off;
  pass.blendMaterial.uniforms.tDiffuse.value = pass.gtaoMap;
  const blend = new FullScreenQuad(pass.blendMaterial);

  return {
    setSize(width, height) {
      pass.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
    },
    // `radius` is how far, in metres, one surface can shade another.
    set({ radius, strength }) {
      pass.updateGtaoMaterial({ radius, thickness: radius, distanceFallOff: 1, samples: 8 });
      pass.blendMaterial.uniforms.intensity.value = strength;
    },
    render() {
      // Glass and the volumes that only cast shadows would otherwise count as solid walls, except those marked
      // `solid`, which stand in for the `fine` parts of a facade; `far` marks what is too distant for this shade to
      // be seen on it.
      const hidden = [];
      scene.traverseVisible((o) => {
        const unseen = o.isMesh && !Array.isArray(o.material) && (o.material.transparent || !o.material.colorWrite);
        if (o.userData.far || o.userData.fine || (unseen && !o.userData.solid)) hidden.push(o);
      });
      for (const o of hidden) o.visible = false;
      pass.render(renderer);
      for (const o of hidden) o.visible = true;
      renderer.setRenderTarget(null);
      renderer.autoClear = false;
      blend.render(renderer);
      renderer.autoClear = true;
    },
  };
}
