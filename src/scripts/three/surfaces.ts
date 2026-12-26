/**
 * How the interchange walk gets real-looking surfaces without one picture to load: granite, concrete, roof sheet,
 * ceiling panels, asphalt and steel, all drawn from the position on the graphics card. Also the light that they mirror.
 */
import * as THREE from 'three';
import { SCAN, SCAN_HEAD } from './scans';

/** The kind of surface. It travels with each corner of a joined mesh, so one material draws them all. */
export const SURF = { paint: 0, granite: 1, concrete: 2, sheet: 3, panel: 4, asphalt: 5, studs: 6, steel: 7, glow: 8, earth: 9, fan: 10 } as const;
export type Surf = keyof typeof SURF;
export const surfOf = <T extends THREE.Material>(m: T, s: Surf): T => { m.userData.surf = SURF[s]; return m; };

export const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return 0.5 * vn(p) + 0.3 * vn(p * 2.13 + 7.1) + 0.2 * vn(p * 4.37 + 3.7); }
`;

/** One material for all the joined parts of the station. `night` turns the light panels up. */
/** What the polished floor under the reader mirrors, in the eye-height walk. */
export const MIRROR = { uGlass: { value: new THREE.Texture() }, uGlassAt: { value: new THREE.Matrix4() }, uGlassY: { value: 0 }, uGlassOn: { value: 0 } };

export function realSurface(night: boolean, polished = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  if (polished) m.defines = { ...m.defines, POLISHED: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, MIRROR, SCAN);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSurf; flat varying float vSurf; varying vec3 vAt; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vN = normal; vSurf = aSurf;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
flat varying float vSurf; varying vec3 vAt; varying vec3 vN;
float gRough = 0.8, gMetal = 0.0, gHigh = 0.0, gGlow = 0.0, gPolish = 0.0;
#ifdef POLISHED
uniform sampler2D uGlass; uniform mat4 uGlassAt; uniform float uGlassY, uGlassOn;
#endif
${NOISE}${polished ? SCAN_HEAD : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 an = abs(vN);
  vec2 q = an.y > 0.6 ? vAt.xz : an.x > an.z ? vAt.zy : vAt.xy;
  float px = max(length(dFdx(vAt)), length(dFdy(vAt)));       // metres in one pixel: fine detail goes before it can shimmer
  float fine = 1.0 - smoothstep(0.0025, 0.007, px), dots = 1.0 - smoothstep(0.008, 0.024, px), mid = 1.0 - smoothstep(0.03, 0.12, px);
  float wide = fbm(q * 0.35), k = vSurf;
  if (k > 9.5 && an.y < 0.6) k = 2.0;                          // paving lies flat: its sides are plain concrete
  vec3 c = diffuseColor.rgb;
  if (k > 0.5 && k < 1.5) {                                    // granite, polished, 0.6 m tiles
    vec2 tq = q / 0.6, id = floor(tq), e = abs(fract(tq) - 0.5);
    float w = 0.008 + px * 2.4, joint = max(smoothstep(0.5 - w, 0.5, e.x), smoothstep(0.5 - w, 0.5, e.y)) * mid * min(1.0, 0.02 / w + 0.25);
    float speck = vn(q * 95.0 + id * 9.0), grain = vn(q * 38.0 + id * 5.0);
    c *= 0.93 + 0.12 * h21(id) + 0.12 * (wide - 0.5);
    c = mix(c, c * 0.5, fine * smoothstep(0.7, 0.92, speck) * 0.75);
    c = mix(c, c * 1.35, fine * smoothstep(0.72, 0.95, grain) * 0.4);
    c *= 1.0 - 0.42 * joint;
    gRough = an.y > 0.6 ? 0.14 + 0.22 * fbm(q * 0.9) + 0.4 * joint : 0.7;
#ifdef POLISHED
    if (vN.y > 0.6 && abs(vAt.y - uGlassY) < 0.12) { gPolish = uGlassOn * (1.0 - 0.8 * joint) * (0.75 + 0.5 * fbm(q * 1.3)); }
#endif
  } else if (k < 0.5) { c *= 0.96 + 0.08 * wide; gRough = 0.5 + 0.12 * wide; }
  else if (k < 2.5) {                                          // concrete: clouds, small holes, and rain marks down the sides
    float pit = fine * smoothstep(0.86, 0.95, vn(q * 26.0));
    c *= 0.8 + 0.4 * fbm(q * vec2(0.9, 0.9)) - 0.12 * (vn(q * 9.0) - 0.5);
    if (an.y < 0.6) c *= 1.0 - 0.24 * smoothstep(0.5, 0.9, vn(vec2(q.x * 3.1, q.y * 0.22)));
    c *= 1.0 - 0.35 * pit; gRough = 0.92; gHigh = -pit * 0.002;
  } else if (k < 3.5) {                                        // trapezoid roof sheet, ribs down the slope
    float r = abs(fract(vAt.x / 0.25) - 0.5) * 2.0, rib = smoothstep(0.55, 0.8, r);
    c *= mix(0.94, 0.8 + 0.28 * rib, mid) * (0.9 + 0.2 * wide); gRough = 0.42; gHigh = rib * 0.012 * dots;
  } else if (k < 4.5) {                                        // ceiling panels, 0.6 by 1.2 m
    vec2 tq = q / vec2(1.2, 0.6), e = abs(fract(tq) - 0.5) * vec2(1.2, 0.6);
    float w = 0.01 + px * 1.6, j = max(smoothstep(0.6 - w, 0.6, e.x), smoothstep(0.3 - w, 0.3, e.y)) * mid * min(1.0, 0.02 / w + 0.25);
    c *= (0.95 + 0.07 * h21(floor(tq))) * (1.0 - 0.45 * j); gRough = 0.75;
  } else if (k < 5.5) {                                        // asphalt
    c *= 0.82 + 0.3 * fbm(q * 0.5) + fine * 0.35 * (vn(q * 60.0) - 0.5); gRough = 0.95;
  } else if (k < 6.5) {                                        // the yellow warning tiles, with their raised dots
    vec2 e = fract(q / 0.06) - 0.5; float d = 1.0 - smoothstep(0.2, 0.36, length(e));
    c *= 0.88 + 0.18 * mix(0.35, d, dots) + 0.1 * (wide - 0.5); gRough = 0.62; gHigh = d * 0.003 * fine;
  } else if (k < 7.5) { gMetal = 0.75; gRough = 0.38 + 0.15 * wide; }
  else if (k > 9.5) {                                          // pressed concrete paving, in fans of small stones
    vec2 s2 = vec2(2.0, 1.0), best = vec2(0.0); float d = 9.0;
    for (int j = 0; j < 4; j++) { // the front fan covers the ones behind it
      float row = floor(q.y / s2.y) - float(j); vec2 o = vec2((floor(q.x / s2.x - 0.5 * mod(row, 2.0)) + 0.5 + 0.5 * mod(row, 2.0)) * s2.x, row * s2.y);
      float e = length(q - o); if (e < 1.12) { best = q - o; d = e; }
    }
    float ring = d / 0.16, id = floor(ring), n = max(3.0, floor(id * 2.4 + 3.0)), a = (atan(best.y, best.x) / 3.14159) * n + id * 0.5;
    float w = 0.09 + px * 5.0, j2 = max(smoothstep(0.5 - w, 0.5, abs(fract(ring) - 0.5)), smoothstep(0.5 - w * 0.6, 0.5, abs(fract(a) - 0.5))) * (1.0 - smoothstep(0.012, 0.05, px));
    c *= (0.86 + 0.16 * h21(vec2(id, floor(a))) * dots + 0.22 * (wide - 0.4)) * (1.0 - 0.34 * j2) * (0.9 + 0.2 * vn(q * 7.0)); gRough = 0.88;
    c *= 1.0 - 0.22 * smoothstep(0.55, 0.8, fbm(q * 0.22 + 4.0)); // old water marks
  } else if (k > 8.5) {                                          // open ground: dry earth with grass
    float grass = smoothstep(0.42, 0.62, fbm(q * 0.07) * 0.7 + 0.3 * vn(q * 0.6));
    c = mix(c, vec3(0.13, 0.17, 0.065) * (length(c) / 0.45), grass * 0.8) * (0.7 + 0.6 * vn(q * 1.7)); gRough = 1.0;
  } else gGlow = 1.0;
#ifdef POLISHED
  if (uScan > 0.5) {
    vec3 t = vec3(1.0), n = vec3(0.5, 0.5, 0.8), d1, d2; vec3 base = diffuseColor.rgb; bool up = vN.y > 0.6, flatway = an.y > 0.6, real = true; vec2 id = vec2(0.0); float deep = 1.0;
    if (k > 0.5 && k < 1.5) {
      slabs(q, t, n, id); float l = dot(t, vec3(0.3, 0.6, 0.1)); t = mix(vec3(l), t, 0.35);
      c = base * t / 0.098 * (0.9 + 0.2 * h21(id)); gRough = flatway ? 0.3 + 0.35 * n.b : 0.55; deep = 0.5;
    } else if (k > 1.5 && k < 2.5) {
      scan(1.0, q / 2.7, t, n); c = base * mix(vec3(dot(t, vec3(0.333))), t, 0.4) / 0.262; gRough = 0.75 + 0.25 * n.b; deep = 0.35;
    } else if (k > 2.5 && k < 3.5) {
      plain(2.0, vec2(vAt.x, abs(vN.y) > 0.5 ? vAt.z : vAt.y) / 2.0, t, n); float l = dot(t, vec3(0.6, 0.3, 0.1)); c = base * clamp(l / 0.1, 0.55, 1.25); gRough = 0.35 + 0.3 * n.b; deep = 1.3;
    } else if (k > 4.5 && k < 5.5) {
      scan(3.0, q / 3.0, t, n); c = base * t / 0.115; gRough = 0.8;
    } else if (k > 8.5 && k < 9.5) { // earth: the grain of the scan without its cracks, and soil that changes from place to place
      scan(3.0, q / 5.0, t, n); float l = clamp(dot(t, vec3(0.333)) / 0.075, 0.82, 1.2);
      c *= l * (0.78 + 0.3 * vn(q * 2.6) + 0.22 * fine * (vn(q * 31.0) - 0.5) + 0.2 * fbm(q * 0.6)); gRough = 0.95; deep = 0.3;
    }
    else if (k > 5.5 && k < 6.5) { // the yellow tactile tile: 30 cm, six by six domes, worn pale on top, dirt between them
      vec2 u = q / 0.05, f = fract(u) - 0.5; float r = length(f) * 0.05, h = 1.0 - smoothstep(0.0095, 0.0155, r), slope = smoothstep(0.0085, 0.012, r) * (1.0 - smoothstep(0.013, 0.0165, r));
      vec2 e = abs(fract(q / 0.3) - 0.5); float seam = smoothstep(0.488, 0.497, max(e.x, e.y)) * mid; id = floor(q / 0.3);
      scan(4.0, q / 1.7, d1, d2); float dirt = clamp(dot(d1, vec3(0.333)) / 0.24, 0.3, 1.3);
      c = base * (0.86 + 0.2 * h21(id)) * mix(0.62, 1.0, mix(0.75, h, dots)) * mix(1.0, dirt, 0.75) * (1.0 - 0.55 * seam); c = mix(c, c * 1.12 + 0.02, h * dots * 0.4);
      gBump = vec3(f.x, 0.0, f.y) / max(length(f), 0.01) * slope * dots * 0.9; gRough = 0.5 + 0.2 * (1.0 - h); real = false;
    } else real = false;
    if (real) { vec2 m = (n.rg * 2.0 - 1.0) * deep; gBump = an.y > 0.6 ? vec3(m.x, 0.0, -m.y) : an.x > an.z ? vec3(0.0, m.y, m.x) : vec3(m.x, m.y, 0.0); gHigh = 0.0; }
    // Layers of dirt: grey dust in patches on the floor, rain marks and green growth on the walls, dark feet of walls.
    if (k > 0.5 && k < 2.5 || k > 6.5 && k < 7.5) {
      scan(4.0, q / 4.3 + 0.37, d1, d2); float dirt = clamp(dot(d1, vec3(0.333)) / 0.24, 0.25, 1.25); c *= mix(1.0, dirt, up ? 0.3 : 0.16);
      if (!flatway) { float run = smoothstep(0.5, 0.86, vn(vec2(q.x * 2.3, q.y * 0.18)) * 0.7 + 0.3 * vn(q * vec2(9.0, 0.6))); c *= 1.0 - 0.45 * run;
        if (k > 1.5 && k < 2.5) c = mix(c, vec3(0.045, 0.062, 0.022) * (0.6 + dirt), 0.6 * run * smoothstep(0.45, 0.7, fbm(q * 0.8 + 3.0))); }
    }
    // Water: a film where people carry it in, and puddles outside.
    if (up && uWet > 0.0 && (k > 0.5 && k < 2.5 || k > 4.5 && k < 6.5 || k > 8.5)) {
      bool out1 = k > 4.5 && k < 5.5 || k > 8.5; float low = fbm(q * (out1 ? 0.33 : 0.45) + 11.0);
      gPuddle = uWet * smoothstep(out1 ? 0.5 : 0.7, out1 ? 0.56 : 0.8, low); gDamp = uWet * (out1 ? 1.0 : smoothstep(0.52, 0.76, low));
      c *= 1.0 - (k > 0.5 && k < 1.5 ? 0.22 : 0.42) * gDamp; gBump *= 1.0 - 0.92 * gPuddle; gRough = mix(gRough, 0.16, gDamp * 0.75); gRough = mix(gRough, 0.04, gPuddle);
      if (out1) { vec2 w = rings(q) * fine; gBump += vec3(w.x, 0.0, w.y) * 0.35 * gPuddle; }
    }
  }
#endif
  diffuseColor.rgb = c;
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ // The small height of the surface tilts the light, as in a bump picture.
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(gHigh) * r1 + dFdy(gHigh) * r2);
  normal = normalize(abs(det) * normal - g);
${polished ? 'normal = normalize(normal + (viewMatrix * vec4(gBump, 0.0)).xyz * 0.9);' : ''}
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n
totalEmissiveRadiance += gGlow * diffuseColor.rgb * ${night ? '2.6' : '1.7'};`);
    if (polished) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
if (gPolish > 0.0) { // clear close by, softer the farther the thing stands from the floor
  vec4 g = uGlassAt * vec4(vAt, 1.0); vec2 u = g.xy / g.w + gBump.xz * vec2(0.035, 0.05); float f = pow(1.0 - clamp(dot(normalize(vViewPosition), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0), 4.0), wetness = max(gDamp * 0.5, gPuddle);
  vec3 r = vec3(0.0); float sum = 0.0;
  for (int i = -3; i <= 3; i++) { float k = 1.0 - abs(float(i)) * 0.22; r += k * min(textureLod(uGlass, u + vec2(0.0012 * float((i * 5) % 3), 0.0065 * float(i)) * (1.0 - 0.9 * gPuddle), 2.6 * (1.0 - gPuddle)).rgb, vec3(4.0)); sum += k; }
  outgoingLight = mix(outgoingLight, r / sum, clamp(gPolish * (0.03 + 0.03 * wetness + (0.36 + 0.2 * wetness) * f), 0.0, 0.7));
}
#include <opaque_fragment>`);
  };
  return m;
}

/** What polished floors, steel and glass mirror: a bright open side all round, a dark roof, and rows of tube lights. */
export function hallLight(renderer: THREE.WebGLRenderer, night: boolean): THREE.Texture {
  const s = new THREE.Scene(), add = (w: number, h: number, d: number, c: string, k: number, x: number, y: number, z: number, side: THREE.Side = THREE.FrontSide) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side }));
    m.position.set(x, y, z); s.add(m);
  };
  add(60, 40, 60, night ? '#24314f' : '#dfe7ee', night ? 0.35 : 1.25, 0, 0, 0, THREE.BackSide);
  add(59, 0.5, 59, night ? '#23242a' : '#8f8a80', night ? 0.4 : 0.55, 0, -4, 0);
  add(44, 0.5, 44, night ? '#3a3d45' : '#a9adb0', night ? 0.5 : 0.6, 0, 9, 0);
  for (const z of [-15, -9, -3, 3, 9, 15]) add(36, 0.3, 0.7, '#fff3dc', night ? 9 : 6, 0, 8.4, z);
  // Buildings on the horizon, so a mirror is not empty.
  for (let i = 0; i < 14; i++) { const a = i * 0.449, h = 3 + ((i * 7) % 5) * 2; add(4, h, 4, night ? '#1a2136' : '#b9b2a6', night ? 0.5 : 0.8, Math.cos(a) * 27, -4 + h / 2, Math.sin(a) * 27); }
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  s.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  return t;
}
