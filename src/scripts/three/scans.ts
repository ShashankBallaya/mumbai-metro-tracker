/**
 * Scanned surfaces (Poly Haven, CC0): granite_tile_03, concrete_wall_008, box_profile_metal_sheet, asphalt_02,
 * dirty_concrete, worn_plaster_wall. One picture of colours and one of relief (x, y) and roughness for each, in one array on the card.
 */
import * as THREE from 'three';

const COLOUR = import.meta.glob<string>('../../assets/interchange/scan/*-c.webp', { query: '?url', import: 'default' }), RELIEF = import.meta.glob<string>('../../assets/interchange/scan/*-n.webp', { query: '?url', import: 'default' });
const NAMES = ['granite', 'wall', 'sheet', 'asphalt', 'dirt', 'plaster'];
const none = (v: number[]) => { const t = new THREE.DataArrayTexture(new Uint8Array(v), 1, 1, 1); t.needsUpdate = true; return t; };
/** uWet: how much rain lies on the city, 0 to 1. uTime moves the rings in the puddles. */
export const SCAN = { uScanC: { value: none([128, 128, 128, 255]) }, uScanN: { value: none([128, 128, 200, 255]) }, uScan: { value: 0 }, uWet: { value: 1 }, uTime: { value: 0 } };

let going: Promise<void> | null = null;
/** Loads the scans once for the page. Until then the drawn surfaces show. */
export function loadScans(renderer: THREE.WebGLRenderer, size: number): Promise<void> {
  return (going ??= (async () => {
    const stack = async (files: Record<string, () => Promise<string>>, kind: string, colour: boolean) => {
      const data = new Uint8Array(size * size * 4 * NAMES.length), c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      await Promise.all(NAMES.map(async (n, i) => {
        const blob = await (await fetch(await files[`../../assets/interchange/scan/${n}-${kind}.webp`]())).blob(), img = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
        g.drawImage(img, 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); img.close();
      }));
      const t = new THREE.DataArrayTexture(data, size, size, NAMES.length);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
      return t;
    };
    const [c, n] = await Promise.all([stack(COLOUR, 'c', true), stack(RELIEF, 'n', false)]);
    SCAN.uScanC.value = c; SCAN.uScanN.value = n; SCAN.uScan.value = 1;
  })());
}

/** The shader part: `scan` reads one surface without a visible repeat, `granite` turns each slab of the floor another way. */
export const SCAN_HEAD = `
uniform highp sampler2DArray uScanC, uScanN; uniform float uScan, uWet, uTime; vec3 gBump = vec3(0.0); float gPuddle = 0.0, gDamp = 0.0;
void scan(float l, vec2 uv, out vec3 c, out vec3 n) {
  vec2 dx = dFdx(uv), dy = dFdy(uv); float k = vn(uv * 0.6) * 7.0, i = floor(k), f = smoothstep(0.25, 0.75, fract(k));
  vec2 a = uv + vec2(h21(vec2(i, 1.7)), h21(vec2(i, 9.2))), b = uv + vec2(h21(vec2(i + 1.0, 1.7)), h21(vec2(i + 1.0, 9.2)));
  c = mix(textureGrad(uScanC, vec3(a, l), dx, dy).rgb, textureGrad(uScanC, vec3(b, l), dx, dy).rgb, f);
  n = mix(textureGrad(uScanN, vec3(a, l), dx, dy).rgb, textureGrad(uScanN, vec3(b, l), dx, dy).rgb, f);
}
void plain(float l, vec2 uv, out vec3 c, out vec3 n) { c = texture(uScanC, vec3(uv, l)).rgb; n = texture(uScanN, vec3(uv, l)).rgb; }
void slabs(vec2 q, out vec3 c, out vec3 n, out vec2 id) {
  vec2 t = q / vec2(0.6, 0.9); id = floor(t); vec2 uv = q / vec2(1.8), dx = dFdx(uv), dy = dFdy(uv), hop = floor(vec2(h21(id), h21(id + 7.7)) * vec2(3.0, 2.0)) * vec2(1.0 / 3.0, 0.5);
  c = textureGrad(uScanC, vec3(uv + hop, 0.0), dx, dy).rgb; n = textureGrad(uScanN, vec3(uv + hop, 0.0), dx, dy).rgb;
}
/** Rings where drops fall into standing water. */
vec2 rings(vec2 p) {
  vec2 s = vec2(0.0);
  for (int k = 0; k < 2; k++) { vec2 g = p * (k == 0 ? 3.2 : 5.1) + float(k) * 3.7, id = floor(g); float t = fract(uTime * 0.9 + h21(id + float(k))), h = h21(id + floor(uTime * 0.9 + h21(id + float(k)))); vec2 c = fract(g) - 0.5 - (vec2(h, fract(h * 17.3)) - 0.5) * 0.5; float d = length(c), w = d - t * 0.5; s += normalize(c + 1e-4) * sin(w * 60.0) * smoothstep(0.07, 0.0, abs(w)) * (1.0 - t) * step(0.25, h); }
  return s;
}`;
