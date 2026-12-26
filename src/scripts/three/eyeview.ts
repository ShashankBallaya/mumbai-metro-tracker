/**
 * The proof of the eye-height walk (lab only). It draws the scene in three steps: what the polished floor mirrors,
 * the scene itself, and a soft dark edge where things meet. Loaded only when the page asks for it.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { MIRROR } from './surfaces';

export interface EyeView { warm(): Promise<unknown>; draw(camera: THREE.PerspectiveCamera, floor: number, night: boolean): void }

/** The same sky as behind the normal view (--sky in interchange.css), and the plain hall colour under the ground. */
function skyPicture(stops: [number, string][]): THREE.Texture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = 4; c.height = 512;
  const f = g.createLinearGradient(0, 0, 0, 512);
  for (const [at, colour] of stops) f.addColorStop(at, colour);
  g.fillStyle = f; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** `light` is the version for a phone: no soft edges, and a new mirror picture for every third picture. */
export function eyeView(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, light: boolean): EyeView {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  // The soft edges read the depth of the picture itself, so nothing behind a person draws a shade on the person.
  const target = (rt: THREE.WebGLRenderTarget) => { rt.depthTexture?.dispose(); rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType); return rt.depthTexture; };
  target(composer.renderTarget1); target(composer.renderTarget2);
  const ao = new GTAOPass(scene, camera, 4, 4);
  ao.setGBuffer(composer.readBuffer.depthTexture!, undefined);
  ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.2, thickness: 0.5, scale: 1.35, samples: 14, distanceFallOff: 1, screenSpaceRadius: false });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1.6, rings: 2, samples: 12 });
  ao.blendIntensity = 0.9;
  // Far off, the mist takes the shade away.
  const m = ao.gtaoMaterial;
  m.fragmentShader = m.fragmentShader.replace('gl_FragColor = FRAGMENT_OUTPUT;', 'ao = mix(ao, 1.0, smoothstep(14.0, 42.0, -viewPos.z)); gl_FragColor = FRAGMENT_OUTPUT;');
  composer.addPass(new RenderPass(scene, camera));
  if (!light) composer.addPass(ao);
  // The grade, after the tone curve: deeper darks, warm lights and cool shades, and slightly darker corners.
  const out = new OutputPass(), end = out.material.fragmentShader.lastIndexOf('}');
  out.material.fragmentShader = `${out.material.fragmentShader.slice(0, end)}
  vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 1.28); c = clamp(c, 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), 0.62); c = mix(c * vec3(0.95, 0.995, 1.05), c * vec3(1.03, 1.005, 0.965), smoothstep(0.15, 0.8, l));
  vec2 v = vUv - 0.5; c *= 1.0 - 0.24 * smoothstep(0.12, 0.62, dot(v, v) * 1.25);
  gl_FragColor.rgb = c;
}`;
  composer.addPass(out);

  const glass = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const twin = new THREE.PerspectiveCamera(), size = new THREE.Vector2(), last = new THREE.Vector2(), look = new THREE.Vector3(), plane = new THREE.Plane(), cut = new THREE.Vector4(), q = new THREE.Vector4();
  const blank = MIRROR.uGlass.value;
  const day = skyPicture([[0, '#86b8dc'], [0.38, '#bcd9e6'], [0.62, '#dfe7e4']]), dark = skyPicture([[0, '#070d1c'], [0.4, '#14213f'], [0.64, '#26355a']]), hall = new THREE.Color('#55524c');
  let turn = 0;
  const steps = new THREE.Scene(), quad = new THREE.PlaneGeometry(2, 2);

  /** The scene from under the floor, as a mirror shows it. Nothing below the floor is drawn. */
  function mirror(cam: THREE.PerspectiveCamera, floor: number) {
    twin.position.copy(cam.position).setY(2 * floor - cam.position.y);
    cam.getWorldDirection(look); look.y *= -1;
    twin.up.set(0, -1, 0);
    twin.lookAt(look.add(twin.position));
    twin.far = cam.far; twin.updateMatrixWorld();
    twin.projectionMatrix.copy(cam.projectionMatrix);
    MIRROR.uGlassAt.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(twin.projectionMatrix).multiply(twin.matrixWorldInverse);
    // The near side of the view is laid along the floor.
    plane.setComponents(0, 1, 0, -floor - 0.01).applyMatrix4(twin.matrixWorldInverse);
    cut.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = twin.projectionMatrix.elements;
    q.set((Math.sign(cut.x) + e[8]) / e[0], (Math.sign(cut.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    cut.multiplyScalar(2 / cut.dot(q));
    e[2] = cut.x; e[6] = cut.y; e[10] = cut.z + 1; e[14] = cut.w;
    MIRROR.uGlass.value = blank; MIRROR.uGlassOn.value = 0;
    renderer.setRenderTarget(glass); renderer.clear(); renderer.render(scene, twin); renderer.setRenderTarget(null);
    MIRROR.uGlass.value = glass.texture; MIRROR.uGlassOn.value = 1; MIRROR.uGlassY.value = floor;
  }

  return {
    /** Makes the shaders ready for the buffers of this view. The shaders for the screen itself do not fit them. */
    warm() {
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(composer.renderTarget1);
      const jobs = [renderer.compileAsync(scene, camera)];
      if (!light) for (const m of [ao.gtaoMaterial, ao.pdMaterial, ao.copyMaterial, ao.blendMaterial]) steps.add(new THREE.Mesh(quad, m));
      if (steps.children.length) jobs.push(renderer.compileAsync(steps, camera));
      renderer.setRenderTarget(before);
      return Promise.all(jobs).finally(() => steps.clear());
    },
    draw(cam, floor, night) {
      scene.background = floor < -2.5 ? hall : night ? dark : day;
      renderer.getDrawingBufferSize(size);
      if (!size.equals(last)) {
        last.copy(size);
        composer.setPixelRatio(1); composer.setSize(size.x, size.y); ao.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
        const part = light ? 3 : 2;
        glass.setSize(Math.ceil(size.x / part), Math.ceil(size.y / part));
        turn = 0;
      }
      if (!light || turn++ % 3 === 0) mirror(cam, floor);
      const depth = composer.readBuffer.depthTexture;
      ao.gtaoMaterial.uniforms.tDepth.value = depth; ao.pdMaterial.uniforms.tDepth.value = depth;
      composer.render();
      scene.background = null;
    },
  };
}
