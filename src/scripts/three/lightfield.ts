/**
 * The bounced light of a station. Every 2 m stands a point that knows how much light comes from which side: sky, sun on
 * the floor, lamps, and what walls and ceilings throw back. scripts/bake-light.mjs measures it once (lightbake.ts) and
 * saves a small file for each station. Every material of the walk then takes its soft light from there.
 */
import * as THREE from 'three';
import { unpack } from './packed';

export const LAYERS = 4, MAX = 6;
export interface Field { min: [number, number]; step: number; n: [number, number]; storeys: [number, number][] }
const FILES = import.meta.glob<string>('../../assets/interchange/light-*.bin', { query: '?url', import: 'default' });

const blank = new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1);
blank.type = THREE.HalfFloatType; blank.needsUpdate = true;
/** A lamp that lights what is near it. The measured points stand 2 m apart, so they miss a small lamp. */
export interface Lamp { p: THREE.Vector3; reach: number; colour: THREE.Color; /** Strength after dark, and by day. */ night: number; day: number; /** Nothing lower than this gets its light. */ low: number }
const MOST = 14;
export const LIGHT = {
  uLampP: { value: Array.from({ length: MOST }, () => new THREE.Vector4(0, 0, 0, 1)) }, uLampC: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uLampN: { value: 0 },
  uLr: { value: blank }, uLg: { value: blank }, uLb: { value: blank }, /** 0 while it is measured, 1 with a field, 2 without one. */ uLon: { value: 2 },
  uLbox: { value: new THREE.Vector4() }, uLstoreys: { value: Array.from({ length: MAX }, () => new THREE.Vector2(1e6, 1e6)) }, uLcount: { value: 1 },
  uLsky: { value: new THREE.Color() }, uLground: { value: new THREE.Color() }, uLopen: { value: 1 },
};

export const HEAD = `
uniform mediump sampler3D uLr, uLg, uLb; uniform float uLon, uLcount, uLopen; uniform vec4 uLbox; uniform vec2 uLstoreys[${MAX}]; uniform vec3 uLsky, uLground;
varying vec3 vLat; float gOpen = 1.0;
uniform vec4 uLampP[${MOST}], uLampC[${MOST}]; uniform int uLampN;
vec3 lampLight(vec3 at, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${MOST}; i++) {
    if (i >= uLampN) break;
    vec3 d = uLampP[i].xyz - at; float r = length(d), k = r / uLampP[i].w;
    if (k > 1.0 || at.y < uLampC[i].w) continue;
    d /= max(r, 0.01); float edge = 1.0 - k * k;
    sum += uLampC[i].rgb * edge * edge / (1.0 + 0.09 * r * r) * max(0.0, dot(n, d) * 0.72 + 0.28) * smoothstep(-0.25, 0.3, d.y);
  }
  return sum;
}
vec3 softLight(vec3 at, vec3 n) {
  vec3 p = at + n * 0.45; p.y -= 1.1 * smoothstep(0.5, 0.9, -n.y); // a ceiling takes its light from free air, not from the points inside the lamps
  vec3 open = mix(uLground, uLsky, n.y * 0.5 + 0.5);
  if (uLon < 0.5) { gOpen = 0.0; return vec3(0.0); }
  if (uLon > 1.5) return open;
  vec2 u = (p.xz - uLbox.xy) / uLbox.zw; vec2 e = min(u, 1.0 - u) * uLbox.zw; float inside = smoothstep(-3.0, 3.0, min(e.x, e.y));
  if (inside <= 0.0) return open;
  float s = 0.0; for (int i = 1; i < ${MAX}; i++) if (p.y > uLstoreys[i].x - 0.05) s = float(i);
  vec2 y = uLstoreys[int(s)]; float over = smoothstep(0.0, 6.0, p.y - y.y);
  float w = (s * ${LAYERS}.0 + clamp((p.y - y.x) / (y.y - y.x) * ${LAYERS}.0, 0.5, ${LAYERS}.0 - 0.5)) / (uLcount * ${LAYERS}.0);
  vec3 q = vec3(clamp(u, 0.0, 1.0), w); vec4 r = texture(uLr, q), g = texture(uLg, q), b = texture(uLb, q);
  vec4 k = vec4(0.886227, 1.023328 * n.y, 1.023328 * n.z, 1.023328 * n.x);
  vec3 floorL = 0.886227 * 0.12 * vec3(r.x, g.x, b.x);
  gOpen = mix(1.0, clamp(dot(vec3(r.x, g.x, b.x), vec3(0.3)) * uLopen, 0.04, 1.0), inside * (1.0 - over));
  return mix(open, max(vec3(dot(r, k), dot(g, k), dot(b, k)), floorL), inside * (1.0 - over));
}`;

/** Gives a material of the walk its soft light from the field. */
export function lit(m: THREE.Material): void {
  if (m.userData.lit || !((m as THREE.MeshStandardMaterial).isMeshStandardMaterial || (m as THREE.MeshLambertMaterial).isMeshLambertMaterial)) return;
  m.userData.lit = true;
  const before = m.onBeforeCompile, key = before.toString();
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    Object.assign(s.uniforms, LIGHT);
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vLat;\nvoid main() {').replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 lp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  lp = instanceMatrix * lp;
#endif
  vLat = (modelMatrix * lp).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${HEAD}\nvoid main() {`)
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n{ vec3 wn = inverseTransformDirection(normal, viewMatrix); irradiance = softLight(vLat, wn); if (uLon > 0.5) irradiance += lampLight(vLat, wn); }')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined( RE_IndirectSpecular )
iblIrradiance = vec3(0.0); radiance *= gOpen;
#endif`);
  };
  m.customProgramCacheKey = () => `lit ${key}`;
}

/** The lamps nearest to the walker. The last ones fade in, so no light jumps on. */
export function useLamps(all: Lamp[], at: THREE.Vector3, night: boolean, most = MOST): void {
  const list = all.map((l) => ({ l, d: l.p.distanceTo(at), power: night ? l.night : l.day })).filter((k) => k.power > 0).sort((a, b) => a.d - b.d), end = list[most]?.d ?? 1e6;
  LIGHT.uLampN.value = Math.min(most, list.length);
  for (let i = 0; i < LIGHT.uLampN.value; i++) {
    const { l, d, power } = list[i], f = power * Math.min(1, (end - d) / 5);
    LIGHT.uLampP.value[i].set(l.p.x, l.p.y, l.p.z, l.reach); LIGHT.uLampC.value[i].set(l.colour.r * f, l.colour.g * f, l.colour.b * f, l.low);
  }
}

const half = THREE.DataUtils.toHalfFloat;
/** Twelve bytes for each point: for red, green and blue the strength, and the side it comes from. */
export function pack(sh: Float32Array): { bytes: Uint8Array; top: number } {
  let top = 0; for (let i = 0; i < sh.length; i += 4) top = Math.max(top, sh[i]);
  const bytes = new Uint8Array(sh.length);
  for (let i = 0; i < sh.length; i += 4) { bytes[i] = Math.round(255 * Math.sqrt(Math.max(0, sh[i]) / top)); for (let k = 1; k < 4; k++) bytes[i + k] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, sh[i] > 1e-5 ? sh[i + k] / (sh[i] * 1.74) : 0))); }
  return { bytes, top };
}
function textures(sh: (i: number) => number, f: Field): THREE.Data3DTexture[] {
  const N = f.n[0] * f.n[1] * f.storeys.length * LAYERS;
  return [0, 1, 2].map((c) => {
    const a = new Uint16Array(N * 4);
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) a[i * 4 + k] = half(sh(i * 12 + c * 4 + k));
    const t = new THREE.Data3DTexture(a, f.n[0], f.n[1], f.storeys.length * LAYERS);
    t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  });
}
export interface Lit { use(night: boolean): void }
export function fieldOf(f: Field, day: (i: number) => number, night: (i: number) => number): Lit {
  const made: Partial<Record<'day' | 'night', THREE.Data3DTexture[]>> = {};
  return { use(n) {
    const t = (made[n ? 'night' : 'day'] ??= textures(n ? night : day, f));
    [LIGHT.uLr.value, LIGHT.uLg.value, LIGHT.uLb.value] = t;
    LIGHT.uLbox.value.set(f.min[0] - f.step / 2, f.min[1] - f.step / 2, f.n[0] * f.step, f.n[1] * f.step);
    LIGHT.uLstoreys.value.forEach((v, i) => (f.storeys[i] ? v.set(...f.storeys[i]) : v.set(1e6, 1e6 + 1)));
    LIGHT.uLcount.value = f.storeys.length; LIGHT.uLon.value = 1;
  } };
}
/** The light of a station, or nothing when it was not measured yet. */
export async function loadLight(id: string): Promise<Lit | null> {
  const file = FILES[`../../assets/interchange/light-${id}.bin`];
  if (!file) return null;
  const buf = await unpack(await file()), n = new DataView(buf).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Field & { top: [number, number] }, N = h.n[0] * h.n[1] * h.storeys.length * LAYERS * 12;
  const read = (o: number, top: number) => { const b = new Uint8Array(buf, 4 + n + o, N); return (i: number) => { const s = (b[i & ~3] / 255) ** 2 * top; return i & 3 ? (b[i] / 127.5 - 1) * 1.74 * s : s; }; };
  return fieldOf(h, read(0, h.top[0]), read(N, h.top[1]));
}
