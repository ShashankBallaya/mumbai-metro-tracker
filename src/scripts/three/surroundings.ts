/**
 * What stands around the way in the 3D interchange walk: benches, bins, plants, ticket machines, a tea stall, lamps,
 * trees, moving traffic and the sky. All of it is made from plain shapes here, and all of it is decoration.
 * Nothing here shows a direction, a platform number or an exit.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, flat } from './common';
import { SCAN } from './scans';
import { NOISE } from './surfaces';

/** The same number for the same seed, so the place looks alike on each visit. */
export const luck = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** Adds one box to an item: size, colour, then the middle of the box from the item's foot. */
type Add = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => void;
export interface Item { r: number; make(add: Add, line: string): void; lamp?: number[] }

const STEEL = '#b9bec2', DARK = '#2b3038', WOOD = '#9a6b42';
export const ITEMS: Record<string, Item> = {
  bench: { r: 1.25, make(add, line) {
    for (const x of [-0.72, 0, 0.72]) { add(0.62, 0.07, 0.5, STEEL, x, 0.46, 0); add(0.62, 0.5, 0.06, STEEL, x, 0.78, -0.27); }
    add(2.2, 0.08, 0.08, DARK, 0, 0.39, 0);
    for (const x of [-0.85, 0.85]) add(0.08, 0.4, 0.5, DARK, x, 0.2, 0);
    add(2.12, 0.07, 0.07, line, 0, 1.06, -0.27);
  } },
  bins: { r: 0.75, make(add) { for (const [x, c] of [[-0.3, '#2f7d4f'], [0.3, '#2c62a8']] as const) { add(0.46, 0.82, 0.42, c, x, 0.45, 0); add(0.48, 0.09, 0.44, DARK, x, 0.9, 0); } } },
  plant: { r: 0.7, make(add) {
    add(0.8, 0.5, 0.8, '#8f8b84', 0, 0.27, 0); add(0.88, 0.08, 0.88, '#a19d95', 0, 0.52, 0); add(0.7, 0.03, 0.7, '#3d3026', 0, 0.565, 0); // the leaves come from trees()
  } },
  lamp: { r: 0.45, lamp: [3.62], make(add, line) { add(0.34, 0.12, 0.34, DARK, 0, 0.06, 0); add(0.13, 3.6, 0.13, STEEL, 0, 1.8, 0); add(0.16, 0.5, 0.16, line, 0, 1.55, 0); add(1.5, 0.09, 0.18, STEEL, 0, 3.66, 0); add(1.4, 0.05, 0.14, '#fff3d2', 0, 3.59, 0); } },
  tickets: { r: 1.7, make(add, line) { for (const x of [-0.95, 0, 0.95]) { add(0.82, 1.85, 0.6, '#dfe2e2', x, 0.93, 0); add(0.82, 0.2, 0.62, line, x, 1.76, 0); add(0.5, 0.38, 0.03, '#17324f', x, 1.36, 0.31); add(0.3, 0.12, 0.04, DARK, x, 0.86, 0.31); add(0.44, 0.03, 0.03, '#7fd1e6', x, 1.42, 0.32); } } },
  stall: { r: 2.2, lamp: [2.2], make(add) {
    add(3, 1, 0.9, WOOD, 0, 0.5, 0.4); add(3.1, 0.07, 1.05, '#e8dcc4', 0, 1.03, 0.4); add(3, 2.5, 0.12, '#d9c7a4', 0, 1.25, -0.95);
    for (const x of [-1.45, 1.45]) add(0.1, 2.5, 0.1, WOOD, x, 1.25, 0.8);
    for (let i = 0; i < 6; i++) add(0.52, 0.1, 2.2, i % 2 ? '#f1e4cf' : '#c8322b', -1.3 + i * 0.52, 2.55, 0);
    add(0.34, 0.4, 0.34, '#c9ced0', -0.9, 1.26, 0.35); add(0.26, 0.28, 0.26, '#8d6a3a', -0.4, 1.2, 0.35);
    for (let i = 0; i < 5; i++) add(0.09, 0.12, 0.09, '#a5522d', 0.2 + i * 0.2, 1.12, 0.55);
    for (const y of [1.5, 2]) { add(2.7, 0.05, 0.3, WOOD, 0, y, -0.76); for (let i = 0; i < 8; i++) add(0.2, 0.28, 0.18, ['#e8b21c', '#c8322b', '#2f7d4f', '#2c62a8'][i % 4], -1.2 + i * 0.34, y + 0.17, -0.76); }
  } },
};

/** The board with the station's name, on two posts. */
export function nameBoard(name: string, back: string, fore: string): THREE.Group {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, H = 128;
  const type = '800 74px "Anek Latin Variable", sans-serif';
  g.font = type;
  c.width = Math.ceil(g.measureText(name).width) + 90; c.height = H;
  g.fillStyle = back; g.fillRect(0, 0, c.width, H);
  g.fillStyle = fore; g.fillRect(0, H - 12, c.width, 4);
  g.font = type; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, c.width / 2, H / 2);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const h = 0.85, w = (h * c.width) / H, out = new THREE.Group();
  for (const s of [0, Math.PI]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map })); p.position.set(0, 2.55, s ? -0.05 : 0.05); p.rotation.y = s; out.add(p); }
  out.add(box(w + 0.1, h + 0.1, 0.08, flat(DARK), 0, 2.55, 0));
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) out.add(box(0.1, 2.2, 0.1, flat(STEEL), x, 1.1, 0));
  return out;
}

/** Trees, palms, and the leaves of the pot plants (`pots`). The crowns are round masses with holes cut by noise, so their edge is leafy. */
export function trees(at: THREE.Vector3[], pots: THREE.Vector3[], tint: (hex: string) => THREE.Color, leaves = 0): THREE.Mesh | null {
  const GREEN = ['#3f6b33', '#4c7a38', '#5d8a41', '#365c30'].map(tint);
  /** Copies to write into one mesh: a shape, its size, its place, its colour. Hundreds of crowns share a few shapes, so a phone makes them quickly. */
  const parts: { p: ArrayLike<number>; n: ArrayLike<number>; s: number; x: number; y: number; z: number; c: THREE.Color; leaf: number }[] = [];
  const put = (g0: THREE.BufferGeometry, c: THREE.Color, leaf: number) => { const g = g0.index ? g0.toNonIndexed() : g0; parts.push({ p: g.attributes.position.array, n: g.attributes.normal.array, s: 1, x: 0, y: 0, z: 0, c, leaf }); };
  const crowns = Array.from({ length: 9 }, (_, i) => {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), s = 1 + 0.16 * Math.sin(x * 7 + i) * Math.sin(y * 6 + i * 2) + 0.1 * Math.sin(z * 9); p.setXYZ(k, x * s, y * s * 0.82, z * s); }
    if (!leaves) return { p: p.array, n: g.attributes.normal.array };
    // Close by, a crown is a dark core with real leaves around it. Each leaf takes the light of its place on the crown.
    const core = new THREE.IcosahedronGeometry(0.72, 1), a = Array.from(core.attributes.position.array), b = Array.from(core.attributes.normal.array), v = new THREE.Vector3(), d1 = new THREE.Vector3(), d2 = new THREE.Vector3(), q = new THREE.Vector3();
    for (let k = 0; k < leaves; k++) {
      const y = 1 - (2 * (k + 0.5)) / leaves, r = Math.sqrt(1 - y * y), t = k * 2.39996 + i; v.set(Math.cos(t) * r, y, Math.sin(t) * r);
      d1.set(luck(k + i * 31) - 0.5, luck(k * 1.7 + i) - 0.85, luck(k * 2.3 + i) - 0.5).addScaledVector(v, 0.35).normalize(); d2.crossVectors(d1, v).normalize();
      const far = 0.78 + 0.3 * luck(k * 3.1 + i), s = 0.17 + 0.1 * luck(k + 0.5), at4 = (x: number, z: number, up: number) => { q.copy(v).multiplyScalar(far).addScaledVector(d1, x * s).addScaledVector(d2, z * s).addScaledVector(v, up * s); a.push(q.x, q.y * 0.86, q.z); b.push(v.x, v.y, v.z); };
      const A = [-1, 0, 0] as const, B = [0.1, 0.55, 0.22] as const, C = [1.25, 0, -0.1] as const, D = [0.1, -0.55, 0.22] as const;
      for (const e of [A, B, C, A, C, D]) at4(e[0], e[1], e[2]);
    }
    return { p: a, n: b };
  });
  const blob = (r: number, x: number, y: number, z: number, i: number) => { parts.push({ ...crowns[i % 9], s: r, x, y, z, c: GREEN[Math.floor(luck(i) * 4)], leaf: leaves ? 3 : 1 }); };
  at.forEach((p, i) => {
    if (luck(i + 0.4) < 0.28) {
      // A coconut palm: a thin leaning trunk and a ring of long leaves.
      const h = 5 + luck(i) * 3, lean = (luck(i + 0.2) - 0.5) * 1.2;
      for (let k = 0; k < 5; k++) put(new THREE.CylinderGeometry(0.1, 0.13, h / 5 + 0.04, 6).toNonIndexed().translate(p.x + lean * ((k + 0.5) / 5) ** 2, p.y + (h * (k + 0.5)) / 5, p.z), tint(k % 2 ? '#7d6a55' : '#87745e'), 0);
      for (let f = 0; f < 13; f++) {
        const az = f * 2.4, up = 0.75 - (f / 13) * 1.1, pos: number[] = [], L = 2.3, q = (s: number, w: number) => { const d = s * L, y = up * d - 0.42 * d * d * 0.55; return [p.x + lean + Math.cos(az) * d - Math.sin(az) * w, p.y + h + y - Math.abs(w) * 0.35, p.z + Math.sin(az) * d + Math.cos(az) * w]; };
        for (let k = 0; k < 6; k++) for (const e of [-1, 1]) { const s0 = k / 6, s1 = (k + 1) / 6, w0 = 0.34 * Math.sin(Math.PI * Math.min(1, s0 * 0.9 + 0.12)), w1 = 0.34 * Math.sin(Math.PI * Math.min(1, s1 * 0.9 + 0.12)); pos.push(...q(s0, 0), ...q(s1, 0), ...q(s1, e * w1), ...q(s0, 0), ...q(s1, e * w1), ...q(s0, e * w0)); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); put(g, tint(f % 2 ? '#5a7f38' : '#476c30'), 2);
      }
      return;
    }
    const h = 2.4 + luck(i) * 1.6;
    put(new THREE.CylinderGeometry(0.11, 0.2, h, 7).toNonIndexed().translate(p.x, p.y + h / 2, p.z), tint('#5e4a38'), 0);
    for (let k = 0; k < 6; k++) { const a = k * 2.4 + i, d = k ? 0.75 + luck(i + k) * 0.5 : 0; blob(0.75 + luck(i * 3 + k) * 0.5, p.x + Math.cos(a) * d, p.y + h + 0.3 + (k % 3) * 0.55, p.z + Math.sin(a) * d, i * 7 + k); }
  });
  pots.forEach((p, i) => { for (let k = 0; k < 5; k++) { const a = k * 2.4 + i; blob(0.24 + luck(i + k * 0.3) * 0.12, p.x + Math.cos(a) * 0.2, p.y + 0.76 + (k % 3) * 0.17, p.z + Math.sin(a) * 0.2, i * 5 + k); } });
  if (!parts.length) return null;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const cut = (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }, colour: boolean) => {
    s.uniforms.uTime = SCAN.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLeaf; uniform float uTime; flat varying float vLeaf; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = aLeaf; vAt = position; if (aLeaf > 1.5) { float g = uTime * 1.3 + position.x * 0.35 + position.z * 0.2; transformed += vec3(1.0, 0.25, 0.6) * (0.06 * sin(g) + 0.022 * sin(uTime * 5.1 + position.x * 4.0 + position.y * 6.0)); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying float vLeaf; varying vec3 vAt;\n${NOISE}`).replace('void main() {', `void main() {
  float leaf = vn(vAt.xy * 13.0 + vAt.z * 5.0) * 0.6 + vn(vAt.zy * 17.0 - vAt.x * 6.0) * 0.4;
  float px = max(length(dFdx(vAt)), length(dFdy(vAt))); leaf = mix(leaf, 0.5, smoothstep(0.02, 0.07, px)); // far away the holes would sparkle
  if (vLeaf > 0.5 && vLeaf < 1.5 && leaf < 0.43) discard;`);
    if (colour) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (vLeaf > 0.5) diffuseColor.rgb *= 0.35 + 1.25 * leaf;');
  };
  m.onBeforeCompile = (s) => cut(s, true);
  const n = parts.reduce((k, q) => k + q.p.length / 3, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), leaf = new Float32Array(n);
  let o = 0;
  for (const q of parts) {
    nor.set(q.n, o * 3); leaf.fill(q.leaf, o, o + q.p.length / 3);
    for (let k = 0; k < q.p.length; k += 3, o++) {
      const j = o * 3;
      pos[j] = q.p[k] * q.s + q.x; pos[j + 1] = q.p[k + 1] * q.s + q.y; pos[j + 2] = q.p[k + 2] * q.s + q.z;
      col[j] = q.c.r; col[j + 1] = q.c.g; col[j + 2] = q.c.b;
    }
  }
  const all = new THREE.BufferGeometry();
  for (const [name, a, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aLeaf', leaf, 1]] as const) all.setAttribute(name, new THREE.BufferAttribute(a, size));
  const mesh = new THREE.Mesh(all, m);
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  mesh.customDepthMaterial.onBeforeCompile = (s) => cut(s, false);
  return mesh;
}

/** One city block, in the way Mumbai builds: a tower with bays, balconies, a parapet and water tanks, or a few low houses with sheet roofs. */
export function cityMesh(spots: { x: number; z: number; w: number; d: number; h: number; i: number }[], tint: (hex: string) => THREE.Color, night: boolean, round = false): THREE.Mesh {
  const g: THREE.BufferGeometry[] = [];
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, c: THREE.Color, face: number, turn = 0) => {
    const b = new THREE.BoxGeometry(w, h, d); if (turn) b.rotateY(turn); b.translate(x, y, z);
    const n = b.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) c.toArray(a, k * 3);
    b.deleteAttribute('uv'); b.setAttribute('color', new THREE.BufferAttribute(a, 3)); b.setAttribute('aFace', new THREE.BufferAttribute(new Float32Array(n).fill(face), 1)); g.push(b);
  };
  for (const { x, z, w, d, h, i } of spots) {
    if (h < 7) {
      for (let k = 0; k < 5; k++) { const hw = 3 + luck(i + k) * 2.4, hd = 3 + luck(i + k * 2) * 2, hh = 2.6 + luck(i * 2 + k) * 2.8, px = x + (luck(i * 3 + k) - 0.5) * w, pz = z + (luck(i * 5 + k) - 0.5) * d; add(hw, hh, hd, px, hh / 2, pz, tint(['#b8a184', '#9fae9f', '#c7bba4', '#a98a78'][k % 4]), 2); add(hw + 0.5, 0.12, hd + 0.5, px, hh + 0.06, pz, tint(['#7d8084', '#6d6a66', '#3f6f9e', '#8a6a55'][Math.floor(luck(i + k * 4) * 4)]), 0); }
      continue;
    }
    const paint = tint(['#d9d6cd', '#cfccc4', '#d6cfbf', '#c6c3bc', '#c0ab9a', '#b9c1c2', '#e0ded7'][Math.floor(luck(i + 0.7) * 7)]), trim = paint.clone().multiplyScalar(0.72), kind = 1 + luck(i + 0.15) * 0.9;
    add(w, h, d, x, h / 2, z, paint, kind);
    // Bays that stand out, so the sun draws the shape of the building.
    for (const s of [-1, 1]) { add(w * 0.26, h - 0.8, 1, x + s * w * 0.28, h / 2 - 0.4, z + d / 2 + 0.5, paint, kind); add(w * 0.26, h - 0.8, 1, x + s * w * 0.28, h / 2 - 0.4, z - d / 2 - 0.5, paint, kind); add(1, h - 1.4, d * 0.34, x + s * (w / 2 + 0.5), h / 2 - 0.7, z, trim, kind); }
    add(w + 0.4, 0.9, d + 0.4, x, h + 0.35, z, trim, 0);
    add(w * 0.3, 2.6, d * 0.3, x - w * 0.15, h + 1.9, z, paint, 0);
    for (const s of [-1, 1]) add(1.3, 1.5, 1.3, x + w * 0.28, h + 1.5, z + s * d * 0.2, tint('#22252a'), 0);
  }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFace; flat varying float vKind; varying vec3 vSpot; varying vec3 vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position; vFace = normal; vKind = aFace;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying float vKind; varying vec3 vSpot; varying vec3 vFace; float gPane = 0.0; vec3 gLit = vec3(0.0);\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
{
  float up = step(0.6, abs(vFace.y)), px = max(length(dFdx(vSpot)), length(dFdy(vSpot)));
  vec2 q = abs(vFace.x) > 0.5 ? vSpot.zy : vSpot.xy;
  diffuseColor.rgb *= 0.86 + 0.24 * fbm(q * 0.25);
  if (up < 0.5) diffuseColor.rgb *= 1.0 - 0.22 * smoothstep(0.52, 0.9, vn(vec2(q.x * 1.7, q.y * 0.12)));
  if (up < 0.5 && vKind > 0.5) {
    float wide = vKind > 1.6 ? 2.3 : 3.1; vec2 c = q / vec2(wide, 3.1), id = floor(c), f = fract(c) - 0.5; float r = h21(id + floor(vKind * 91.0));
    vec2 a = vec2(px / wide, px / 3.1) + 0.004, half2 = vec2(vKind > 1.6 ? 0.27 : 0.3, r > 0.72 && vKind < 1.95 ? 0.34 : 0.22);
    vec2 in2 = 1.0 - smoothstep(half2 - a, half2 + a, abs(f)); float pane = in2.x * in2.y;
    vec2 o2 = 1.0 - smoothstep(half2 + 0.035 - a, half2 + 0.035 + a, abs(f)); float frame = o2.x * o2.y - pane;
    float slab = 1.0 - smoothstep(0.03, 0.03 + a.y, 0.5 - abs(f.y));
    float far = smoothstep(0.35, 1.1, px), near = 1.0 - smoothstep(0.03, 0.12, px); pane = mix(pane, half2.x * half2.y * 4.0, far); frame *= 1.0 - far; slab *= 1.0 - far;
    float shade = (1.0 - smoothstep(0.0, 0.16, half2.y - f.y)) * pane;      // the sun shade over a window drops a shadow on it
    vec3 glass = mix(vec3(0.05, 0.065, 0.08), vec3(0.22, 0.28, 0.33), 0.35 + 0.65 * r) * (0.7 + 0.5 * (f.y + 0.5));
    if (fract(r * 7.7) > 0.7) glass = mix(glass, vec3(0.5, 0.42, 0.33) * (0.6 + r), 0.55); // a curtain
    float bar = step(abs(f.x), 0.012 + a.x) * pane;
    diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.22 * slab), diffuseColor.rgb * 1.12, clamp(frame, 0.0, 1.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, glass * (1.0 - 0.6 * shade), pane);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45), bar * 0.6 * near);
    vec2 ac = abs(f - vec2(0.36, -0.36)); if (fract(r * 13.3) > 0.62 && ac.x < 0.09 && ac.y < 0.07) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.62, 0.6) * (ac.x < 0.05 ? 0.7 : 1.0), near);
    gPane = pane;
    ${night ? 'gLit = pane * step(' + (round ? '0.79' : '0.6') + ', r) * ' + (round ? '0.42' : '1.0') + ' * mix(vec3(1.0, 0.72, 0.38), vec3(0.78, 0.88, 1.0), step(0.86, r)) * (0.35 + 0.65 * fract(r * 31.0));' : ''}
  }
}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.92, 0.18, gPane);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gLit;');
  };
  return new THREE.Mesh(g.length ? mergeGeometries(g) : new THREE.BufferGeometry(), m);
}

/** Traffic that keeps to the left, as in Mumbai. Each lane has one speed, so nobody drives into anybody. */
export function traffic(roads: { x: [number, number]; z: [number, number] }[], tint: (hex: string) => THREE.Color, night: boolean): { group: THREE.Group; update(clock: number): void } | null {
  if (!roads.length) return null;
  const group = new THREE.Group();
  const SHAPES: [number, number, number, string, number, number][][] = [
    // Each part: length, height, width, colour, forward, height of its middle.
    [[8.4, 0.5, 2.2, '#17191d', 0, 0.4], [9.4, 1.15, 2.5, '#c8322b', 0, 1.1], [9.2, 0.8, 2.54, '#28303c', 0, 2.05], [9.4, 0.35, 2.5, '#c8322b', 0, 2.62], [8.6, 0.14, 2.2, '#efe6d4', 0, 2.86], [0.06, 1, 2.1, '#5d7688', 4.7, 1.95]],
    [[2.3, 0.35, 1.2, '#17191d', 0, 0.35], [2.6, 0.62, 1.35, '#23252a', 0, 0.82], [1.7, 0.5, 1.2, '#3c4650', -0.1, 1.32], [2, 0.16, 1.34, '#e8b21c', -0.15, 1.64], [0.5, 0.4, 0.9, '#e8b21c', 1.2, 0.85]],
    [[3.6, 0.3, 1.6, '#17191d', 0, 0.34], [4, 0.5, 1.7, '#1d1c1f', 0, 0.7], [2, 0.44, 1.5, '#3c4a58', -0.15, 1.12], [1.9, 0.14, 1.52, '#e8b21c', -0.15, 1.38]],
    [[3.7, 0.3, 1.65, '#17191d', 0, 0.34], [4.2, 0.55, 1.75, '#d8dad8', 0, 0.74], [2.3, 0.46, 1.55, '#3c4a58', -0.2, 1.2], [2, 0.12, 1.5, '#d8dad8', -0.2, 1.46]],
  ];
  interface Ride { kind: number; road: number; side: number; lane: number; off: number; len: number; v: number }
  const list: Ride[] = [], first = roads[0];
  const spans = roads.map((r, i) => {
    const along = r.x[1] - r.x[0] > r.z[1] - r.z[0], [a, b] = along ? r.x : r.z, w = along ? r.z : r.x;
    // A side road stops before the main road, so the two streams do not cross.
    const end = i && !along && r.z[1] > first.z[0] ? first.z[0] - 1 : b;
    return { along, a, len: end - a, mid: (w[0] + w[1]) / 2, half: (w[1] - w[0]) / 2 };
  });
  spans.forEach((s, road) => { for (const side of [-1, 1]) for (const lane of s.half > 5 ? [0.28, 0.72] : [0.5]) {
    const slot = 15, n = Math.floor(s.len / slot), v = 3.6 + luck(road * 7 + side * 3 + lane * 10) * 2.2;
    for (let i = 0; i < n; i++) { const p = luck(i * 7.3 + side * 3 + lane * 40 + road); if (p > 0.24) list.push({ kind: p < 0.34 ? 0 : p < 0.6 ? 1 : p < 0.78 ? 2 : 3, road, side, lane, off: i * (s.len / n) + luck(i + lane) * 3, len: s.len, v }); }
  } });
  const sets = SHAPES.map((shape, kind) => {
    const who = list.filter((r) => r.kind === kind), g = mergeGeometries(shape.map(([l, h, w, c, x, y]) => {
      const b = new THREE.BoxGeometry(l, h, w).translate(x, y, 0), n = b.attributes.position.count, a = new Float32Array(n * 3), col = tint(c);
      for (let i = 0; i < n; i++) col.toArray(a, i * 3);
      b.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return b;
    }));
    const mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), who.length);
    mesh.frustumCulled = false;
    group.add(mesh);
    return { who, mesh, nose: [4.8, 1.4, 2.1, 2.2][kind] };
  });
  // Head lamps and tail lamps, after dark.
  const beams = night ? new THREE.BufferGeometry() : null;
  if (beams) {
    beams.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.length * 6), 3));
    const c = new Float32Array(list.length * 6);
    list.forEach((_, i) => { new THREE.Color('#ffe9b8').toArray(c, i * 6); new THREE.Color('#ff3b22').toArray(c, i * 6 + 3); });
    beams.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const p = new THREE.Points(beams, glow(1.5, true)); p.frustumCulled = false; group.add(p);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3(), go = new THREE.Vector3();
  return { group, update(clock) {
    let n = 0;
    for (const s of sets) {
      s.who.forEach((r, i) => {
        const k = spans[r.road], d = (r.off + clock * r.v) % r.len, dir = k.along ? -r.side : r.side, u = k.a + (dir > 0 ? d : r.len - d), w = k.mid + r.side * k.half * r.lane;
        if (k.along) { at.set(u, 0.05, w); go.set(dir, 0, 0); } else { at.set(w, 0.05, u); go.set(0, 0, dir); }
        const f = Math.max(0.001, Math.min(1, d / 5, (r.len - d) / 5));
        s.mesh.setMatrixAt(i, m.compose(at, q.setFromAxisAngle(up, Math.atan2(-go.z, go.x)), size.setScalar(f)));
        if (beams) { const a = beams.attributes.position as THREE.BufferAttribute; a.setXYZ(n * 2, at.x + go.x * s.nose, f < 0.9 ? -50 : 0.8, at.z + go.z * s.nose); a.setXYZ(n * 2 + 1, at.x - go.x * s.nose, f < 0.9 ? -50 : 0.85, at.z - go.z * s.nose); n++; }
      });
      s.mesh.instanceMatrix.needsUpdate = true;
    }
    if (beams) beams.attributes.position.needsUpdate = true;
  } };
}

/** A soft round spot, drawn once for each user so that each world can clean up its own. */
function soft(inner = 0.1): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 64;
  const f = g.createRadialGradient(32, 32, 32 * inner, 32, 32, 32);
  f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.35, 'rgba(255,255,255,0.38)'); f.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const glow = (size: number, vertexColors = false, color = '#ffffff') => new THREE.PointsMaterial({ size, map: soft(), vertexColors, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });

/** Lamps after dark: a halo at each lamp and a pool of light on the floor below it. */
export function lampLight(lamps: { p: THREE.Vector3; floor: number; r: number }[], eye = false): THREE.Group {
  const out = new THREE.Group();
  if (!lamps.length) return out;
  const halo = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lamps.map((l) => l.p)), glow(eye ? 1.5 : 2.6, false, eye ? '#8a7550' : '#ffd48a'));
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft(0), color: '#ffb95e', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), lamps.length);
  lamps.forEach((l, i) => pool.setMatrixAt(i, new THREE.Matrix4().makeScale(l.r, 1, l.r).setPosition(l.p.x, l.floor + 0.015, l.p.z)));
  halo.renderOrder = 7; pool.renderOrder = 1;
  pool.frustumCulled = false;
  out.add(pool, halo);
  return out;
}

/** A round mark: a green arrow for "go in here", a red bar for "no entry". On the floor, and as a lit plate on a post. */
export function goMark(go: boolean): THREE.Group {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 128;
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill();
  g.fillStyle = go ? '#0c8a4b' : '#c62026'; g.beginPath(); g.arc(64, 64, 57, 0, 7); g.fill();
  g.fillStyle = g.strokeStyle = '#ffffff';
  if (go) { g.lineWidth = 15; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(64, 100); g.lineTo(64, 32); g.moveTo(36, 58); g.lineTo(64, 30); g.lineTo(92, 58); g.stroke(); } else g.fillRect(26, 53, 76, 22);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const ink = new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), out = Object.assign(new THREE.Group(), { userData: { sign: true } }), dark = new THREE.MeshStandardMaterial({ color: '#22262d', roughness: 0.5 });
  // The group looks along +z, to the people who come. The post stands at its right hand.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), ink); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.02, 0.75); floor.renderOrder = 1;
  const plate = new THREE.Mesh(new THREE.CircleGeometry(0.2, 28), ink); plate.position.set(0.95, 1.55, 0.035);
  out.add(floor, plate, box(0.5, 0.5, 0.05, dark, 0.95, 1.55, 0), box(0.06, 1.3, 0.06, dark, 0.95, 0.65, 0), box(0.3, 0.03, 0.3, dark, 0.95, 0.015, 0));
  return out;
}

/** The soft dark edge where furniture meets the floor: it takes the "floating" out of a bench or a cabinet. */
export function contact(at: { p: THREE.Vector3; r: number }[]): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft(0.15), color: '#0b0d12', transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), at.length);
  at.forEach((s, i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(s.r * 1.25, 1, s.r * 1.25).setPosition(s.p.x, s.p.y + 0.02, s.p.z)));
  m.frustumCulled = false;
  return m;
}

/** Clouds and the sun by day, stars and the moon by night. It follows the camera, so it never comes nearer. */
export function sky(night: boolean, round = false): THREE.Group {
  const out = new THREE.Group(), R = 300;
  if (round) { // the sky itself, all round: pale at the horizon, deeper overhead
    const g = new THREE.SphereGeometry(R + 40, 32, 24), p = g.attributes.position, c = new Float32Array(p.count * 3), stops = (night ? ['#33333c', '#1b1f2a', '#10131b'] : ['#d6dde0', '#bcc6cc', '#97a3ac']).map((h) => new THREE.Color(h)), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const e = Math.max(0, p.getY(i) / (R + 40)); k.copy(stops[0]).lerp(stops[1], Math.min(1, e / 0.25)).lerp(stops[2], THREE.MathUtils.smoothstep(e, 0.18, 0.9)); k.toArray(c, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    out.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  }
  const disc = (r: number, c: string, az: number, el: number, o = 1) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: c, fog: false, depthWrite: false, transparent: true, opacity: o })); m.position.set(Math.sin(az) * Math.cos(el) * R, Math.sin(el) * R, Math.cos(az) * Math.cos(el) * R); m.lookAt(0, 0, 0); out.add(m); };
  if (night) {
    const v: number[] = [];
    for (let i = 0; i < 260; i++) { const a = luck(i) * 6.283, e = 0.06 + luck(i + 0.5) * 1.2; v.push(Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R, Math.cos(a) * Math.cos(e) * R); }
    out.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), new THREE.PointsMaterial({ color: '#dfe6ff', size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8, depthWrite: false })));
  }
  for (const az of [1.25, -1.9]) { if (night) { disc(17, '#c9d3ee', az, 0.36, 0.12); disc(11, '#f3efdf', az, 0.36); } else { disc(26, '#fff6d8', az, 0.4, 0.35); disc(15, '#fffbea', az, 0.4); } if (!night || az > 0) continue; }
  for (let i = 0; i < (night ? 0 : 11); i++) for (let k = 0; k < 4; k++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(0.2), color: '#ffffff', opacity: 0.75, fog: false, depthWrite: false, transparent: true })), a = i * 0.571 + luck(i) * 0.3 + k * 0.07, e = 0.14 + luck(i + 0.2) * 0.3;
    s.position.set(Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R, Math.cos(a) * Math.cos(e) * R);
    s.scale.set(52 - k * 5, 15 + luck(i + k) * 9, 1);
    out.add(s);
  }
  out.traverse((o) => { o.renderOrder = -5; o.frustumCulled = false; });
  return out;
}
