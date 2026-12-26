/**
 * The passengers of the 3D interchange views. Eight kinds, made in Blender (hero/blender/interchange_people.py).
 * Each kind is one instanced mesh, and the limbs swing in the shader, so a full platform costs a few draw calls.
 * They are decoration: nobody stands on the reader's way, and nobody walks in a station that is not built.
 */
import * as THREE from 'three';
import { unpack } from './packed';
import { NOISE } from './surfaces';
import { HOLD, REST, gesture, bagSpot, type Act, type Check } from './security';
import url from '../../assets/interchange/people.bin?url';
import closeUrl from '../../assets/interchange/people-close.bin?url';

export const KINDS = ['commuter', 'office', 'student', 'kurta', 'saree', 'child', 'reader', 'dabbawala'] as const;
export type Kind = (typeof KINDS)[number] | 'cat' | 'helmet' | 'guard';
export type People = Record<string, THREE.BufferGeometry>;
/** Stands at the only point of `path`, or walks along it and starts again. */
export interface Passenger { kind: Kind; path: THREE.Vector3[]; face?: number; speed?: number; ride?: [number, number]; at?: number;
  /** Stops at a security check, in metres along the path, and the stretch after it that goes at another speed. */
  check?: Check; stops?: { d: number; act: Act }[]; slow?: { from: number; to: number; speed: number; stand: boolean } }

let once: Promise<People> | null = null;
export const loadPeople = (close = false) => (once ??= (async () => {
  const b = await unpack(close ? closeUrl : url), n = new DataView(b).getUint32(0, true), base = 4 + n;
  const head: { name: string; verts: number; faces: number; pos: number; nor: number; col: number; idx: number }[] = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  const out: People = {};
  for (const h of head) {
    const g = new THREE.BufferGeometry(), raw = new Uint8Array(b, base + h.col, h.verts * 4), col = new Float32Array(h.verts * 3), part = new Float32Array(h.verts * 2);
    for (let i = 0; i < h.verts; i++) {
      for (let k = 0; k < 3; k++) col[i * 3 + k] = (raw[i * 4 + k] / 255) ** 2;
      part[i * 2] = raw[i * 4 + 3] >> 4;
      part[i * 2 + 1] = raw[i * 4 + 3] & 15;
    }
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(b, base + h.pos, h.verts * 3), (x) => x / 1e4), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, base + h.nor, h.verts * 3), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPart', new THREE.BufferAttribute(part, 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, base + h.idx, h.faces), 1));
    out[h.name] = g;
  }
  return out;
})());

// Shirts, sarees and kurtas; trousers; skin; bags. Linear colours.
const TOPS = ['#8fa9c4', '#c9c2b2', '#3f5f4a', '#a8433a', '#d9a441', '#5b6f9c', '#e4ddd0', '#7a3b5e', '#2f7f86', '#b9785a'], LOWS = ['#1f2533', '#3b3a3a', '#57503f', '#2b3f63', '#6d675c'];
const SKINS = ['#c08a62', '#a87250', '#8a5a3c', '#d3a079', '#70452e'], BAGS = ['#22262f', '#5a3324', '#3d4a35', '#6b2b2b', '#3b4a66'];

const VERT = /* glsl */ `
attribute vec2 aPart; attribute vec3 aMove; attribute vec3 aTop; attribute vec3 aLow; attribute vec3 aSkin; attribute vec3 aBag; attribute vec3 aAct;
uniform float uTall; varying float vFade;
// Turns a point and its normal around the side axis at height h, by angle a.
void bend(inout vec3 p, inout vec3 n, float h, float a) {
  float s = sin(a), c = cos(a); p.y -= h;
  p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c); n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c); p.y += h;
}
// Lifts an arm to the side: s is 1 for the arm on +z.
void spread(inout vec3 p, inout vec3 n, float h, float w, float s, float a) {
  float k = s * sin(a), c = cos(a); p.y -= h; p.z -= s * w;
  p.yz = vec2(p.y * c + p.z * k, p.z * c - p.y * k); n.yz = vec2(n.y * c + n.z * k, n.z * c - n.y * k); p.y += h; p.z += s * w;
}
// aAct: x hides the bag, y spreads the arms, z reaches forward (below 0 the right arm alone).
void pose(inout vec3 p, inout vec3 n) {
  if (aPart.y > 3.5 && aAct.x > 0.5) p = vec3(0.0, 0.9 * uTall, 0.0);
  float limb = aPart.x, t = aMove.x, go = aMove.y, y = p.y / uTall;
  if (limb > 0.5 && limb < 2.5) {
    float q = limb < 1.5 ? t : t + 3.14159;
    bend(p, n, 0.47 * uTall, -go * (0.1 + 0.85 * max(0.0, cos(q))) * smoothstep(0.55, 0.4, y));
    bend(p, n, 0.9 * uTall, go * (0.06 + 0.42 * sin(q)) * smoothstep(0.96, 0.75, y));
  } else if (limb > 2.5 && limb < 4.5) {
    float q = limb < 3.5 ? t + 3.14159 : t;
    bend(p, n, 1.12 * uTall, go * (0.3 + 0.12 * sin(q)) * smoothstep(1.18, 1.06, y));
    float top = smoothstep(1.47, 1.33, y);
    bend(p, n, 1.385 * uTall, (go * 0.36 * sin(q) + 0.85 * (limb > 3.5 ? abs(aAct.z) : max(0.0, aAct.z))) * top);
    spread(p, n, 1.385 * uTall, 0.17 * uTall, limb < 3.5 ? -1.0 : 1.0, 1.35 * aAct.y * top);
  } else if (limb > 4.5) bend(p, n, 0.95 * uTall, go * 0.15 * sin(t + (p.z > 0.0 ? 3.14159 : 0.0)) * smoothstep(0.9, 0.2, y));
  // Chest and head turn a little against the legs.
  { float a = go * 0.075 * sin(t) * smoothstep(0.92, 1.3, y), s = sin(a), c = cos(a); p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s); n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s); }
  p.y += go * 0.022 * abs(cos(t)) * uTall;
  p.x += (1.0 - go) * 0.01 * sin(t) * y; // a standing person sways a little
}
`;

/** The place of the walker (xyz). With w = 1, nobody stands between the camera and the walker. */
export const WALKER = { value: new THREE.Vector4(0, 0, 0, 0) };

function material(tall: number) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, transparent: true });
  m.userData.solid = true; // it is see-through only for the short moment when somebody comes or goes
  m.onBeforeCompile = (s) => {
    s.uniforms.uTall = { value: tall }; s.uniforms.uWalker = WALKER;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT}\nuniform vec4 uWalker; varying vec3 vBody; varying float vDye;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvBody = position / uTall; vDye = aPart.y; vec3 posed = position; pose(posed, objectNormal); vFade = aMove.z;\n#if defined( USE_INSTANCING ) && ! defined( READER )\n{ vec3 who = (modelMatrix * instanceMatrix * vec4(0.0, 1.2, 0.0, 1.0)).xyz; vFade *= smoothstep(2.0, 2.2, distance(who, cameraPosition));\n  if (uWalker.w > 0.5) { vec2 to = uWalker.xz - cameraPosition.xz, at = who.xz - cameraPosition.xz; float far = length(to), way = dot(at, to) / max(far, 0.01); vFade *= max(smoothstep(0.42, 0.62, length(at - to / max(far, 0.01) * way)), smoothstep(far - 1.0, far - 0.75, way)); } } // nobody fills the view, or hides the walker\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = posed;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = aPart.y < 0.5 ? color : aPart.y < 1.5 ? aTop : aPart.y < 2.5 ? aLow : aPart.y < 3.5 ? aSkin : aBag;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vFade; varying vec3 vBody; varying float vDye;\n${NOISE}
// Cloth: long folds that hang, short ones at waist, elbow, knee and ankle.
float fold(vec3 p) {
  float a = p.z * 14.0 + p.x * 8.0, near = max(max(exp(-pow((p.y - 0.49) / 0.1, 2.0)), 1.3 * exp(-pow((p.y - 0.11) / 0.09, 2.0))), max(exp(-pow((p.y - 1.02) / 0.1, 2.0)), 0.9 * exp(-pow((p.y - 1.2) / 0.1, 2.0)) * smoothstep(0.17, 0.22, abs(p.z))));
  return 0.007 * vn(vec2(a * 3.0, p.y * 2.4 + p.x * 3.0)) + 0.009 * near * (1.0 - 2.0 * abs(vn(vec2(a * 1.6 + p.y * 7.0, p.y * 17.0 - a * 2.0)) - 0.5)) + 0.0025 * vn(vec2(a * 9.0 + p.y * 6.0, p.y * 9.0));
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (vDye > 0.5 && vDye < 2.5) {
  float h = fold(vBody);
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vDye > 2.5 && vDye < 3.5 ? 0.52 : vDye > 0.5 && vDye < 2.5 ? 0.92 : 0.6;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vDye > 0.5 && vDye < 2.5) diffuseColor.rgb *= 0.78 + 34.0 * fold(vBody); diffuseColor.a *= smoothstep(0.0, 1.0, vFade); if (diffuseColor.a < 0.02) discard;');
  };
  return m;
}

/** The same pose for the shadow, so a shadow walks with its owner. */
function shadowOf(tall: number) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    s.uniforms.uTall = { value: tall };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT.replace('attribute vec3 color;', '')}`)
      .replace('#include <begin_vertex>', 'vec3 posed = position, turned = vec3(0.0, 1.0, 0.0); pose(posed, turned);\nvec3 transformed = aMove.z > 0.5 ? posed : vec3(0.0);');
  };
  return m;
}

/** Small repeatable numbers, so every visit shows the same people. */
export const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

export interface Crowd { group: THREE.Group; people: (Passenger & { now: THREE.Vector3; hop: number; tone: THREE.Color; doing: { act: Act; t: number } | null; bag: ReturnType<typeof bagSpot> })[]; update(clock: number, dt: number): void; dispose(): void }

/** A soft dark spot under the feet: cheap, and it puts everybody on the floor. */
function shadowPicture() {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 64;
  const r = g.createRadialGradient(32, 32, 3, 32, 32, 31);
  r.addColorStop(0, 'rgba(1,1,2,0.86)'); r.addColorStop(0.24, 'rgba(1,1,2,0.62)'); r.addColorStop(0.5, 'rgba(1,1,2,0.2)'); r.addColorStop(1, 'rgba(1,1,2,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function shadows(n: number) {
  const g = new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: shadowPicture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), n);
  m.frustumCulled = false;
  return m;
}

/** Seconds a passenger takes to slow down before a stop, and to walk off after it. */
const RAMP = 0.45;
/** Seconds to turn round at the end of a stroll. */
const TURN = 1.3;
/** How much of a stretch is behind them (0 to 1) at time t of T, with a soft start and a soft end where there is a stop. */
function brake(t: number, T: number, from = false, to = false) {
  const r = Math.min(RAMP, T / 2), a = from ? r : 0, b = to ? r : 0, v = 1 / (T - (a + b) / 2);
  if (t < a) return (v * t * t) / (2 * a);
  if (t > T - b) return 1 - (v * (T - t) ** 2) / (2 * b);
  return v * (t - a / 2);
}

export function crowd(geo: People, list: Passenger[], seed = 7): Crowd {
  const roll = dice(seed), pick = (a: string[]) => new THREE.Color(a[Math.floor(roll() * a.length)]);
  const group = new THREE.Group(), people: Crowd['people'] = list.map((p) => ({ ...p, now: p.path[0].clone(), hop: 0, tone: new THREE.Color('#22262f'), doing: null, bag: null }));
  const sets = [...new Set(list.map((p) => p.kind))].map((kind) => {
    const who = people.filter((p) => p.kind === kind), g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(geo[kind].attributes)) g.setAttribute(k, a);
    g.setIndex(geo[kind].index);
    const inst = (name: string, fill: (i: number) => THREE.Color) => {
      const a = new Float32Array(who.length * 3);
      who.forEach((_, i) => fill(i).toArray(a, i * 3));
      g.setAttribute(name, new THREE.InstancedBufferAttribute(a, 3));
    };
    inst('aTop', () => pick(TOPS)); inst('aLow', () => pick(LOWS)); inst('aSkin', () => pick(SKINS)); inst('aBag', (i) => (who[i].tone = pick(BAGS)));
    const move = new THREE.InstancedBufferAttribute(new Float32Array(who.length * 3), 3);
    g.setAttribute('aMove', move);
    const act = new THREE.InstancedBufferAttribute(new Float32Array(who.length * 3), 3);
    g.setAttribute('aAct', act);
    const mesh = new THREE.InstancedMesh(g, material(kind === 'child' ? 0.68 : 1), who.length);
    mesh.customDepthMaterial = shadowOf(kind === 'child' ? 0.68 : 1);
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, move, act, who: who.map((p) => {
      const cum = [0];
      p.path.slice(1).forEach((q, i) => cum.push(cum[i] + q.distanceTo(p.path[i])));
      // With stops the walk is a timetable: when each stretch starts, and where.
      const legs: { t0: number; t1: number; d0: number; d1: number; act?: Act; stand?: boolean; from?: boolean; to?: boolean }[] = [];
      if (p.stops) {
        const len = cum.at(-1)!, cuts = [...p.stops, ...(p.slow ? [{ d: p.slow.from, act: undefined }, { d: p.slow.to, act: undefined }] : []), { d: len, act: undefined }].sort((a, b) => a.d - b.d);
        let t = 0, d = 0;
        for (const c of cuts) {
          const slow = p.slow && d >= p.slow.from - 0.01 && d < p.slow.to - 0.01, dt = (c.d - d) / (slow ? p.slow!.speed : p.speed ?? 1.1);
          if (dt > 0) { legs.push({ t0: t, t1: t + dt, d0: d, d1: c.d, stand: slow ? p.slow!.stand : false, from: Boolean(legs.at(-1)?.act), to: Boolean(c.act) }); t += dt; d = c.d; }
          if (c.act) { legs.push({ t0: t, t1: t + HOLD[c.act], d0: d, d1: d, act: c.act }); t += HOLD[c.act]; }
        }
      }
      return { p, cum, legs, len: cum.at(-1)!, off: p.at ?? roll(), beat: roll() * 6.28 };
    }) };
  });
  const under = shadows(list.length);
  group.add(under);
  const m = new THREE.Matrix4(), size = new THREE.Vector3(), flat = new THREE.Quaternion(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3();
  return {
    group, people,
    update(clock, dt) {
      let n = 0;
      for (const s of sets) {
        s.who.forEach(({ p, cum, legs, len, off, beat }, i) => {
          let face = p.face ?? 0, go = 0, fade = 1, phase = beat + clock * 0.9, act = REST, bare = 0;
          if (len > 0) {
            let d = (off * len + clock * (p.speed ?? 1.2)) % len, still = false, back = 0;
            // Somebody who only walks up and down the hall turns round at the end. Nobody goes up in dots.
            const stroll = !legs.length && !p.ride && p.path.length === 2;
            if (stroll) {
              const T = len / (p.speed ?? 1.2), t = (off * 2 * (T + TURN) + clock) % (2 * (T + TURN)), way = t < T + TURN ? 0 : 1, u = t - way * (T + TURN);
              const r = Math.min(1, u / T), turn = Math.max(0, (u - T) / TURN);
              d = way ? len * (1 - r) : len * r;
              back = Math.PI * (way + turn * turn * (3 - 2 * turn));
              still = turn > 0;
            }
            if (legs.length) {
              const end = legs.at(-1)!.t1, t = (off * end + clock) % end, leg = legs.find((l) => t < l.t1) ?? legs.at(-1)!;
              d = leg.d0 + (leg.d1 - leg.d0) * brake(t - leg.t0, leg.t1 - leg.t0, leg.from, leg.to);
              p.doing = leg.act ? { act: leg.act, t: t - leg.t0 } : null;
              still = Boolean(leg.act || leg.stand);
              if (leg.act) act = gesture(leg.act, t - leg.t0);
              const off0 = legs.find((l) => l.act === 'drop')?.t0 ?? 1e9, on0 = legs.find((l) => l.act === 'pick')?.t0 ?? 1e9;
              p.bag = p.check && t >= off0 ? bagSpot(p.check, t - off0, t - on0) : null;
              bare = p.bag ? 1 : 0;
              // The step gets short before a stop and long after it.
              if (!still) go = Math.min(1, leg.from ? (t - leg.t0) / RAMP : 1, leg.to ? (leg.t1 - t) / RAMP : 1);
            }
            let k = 1;
            while (k < cum.length - 1 && cum[k] < d) k++;
            at.copy(p.path[k - 1]).lerp(p.path[k], (d - cum[k - 1]) / (cum[k] - cum[k - 1] || 1));
            const a = p.path[k - 1], b = p.path[k];
            face = Math.atan2(-(b.z - a.z), b.x - a.x);
            if (stroll) { go = still ? 0 : 1; face += back; } else if (!legs.length) go = p.ride && d > p.ride[0] && d < p.ride[1] ? 0 : 1; // on an escalator they stand
            face += act.yaw * (p.check?.yaw ?? 0);
            if (go) phase = beat + (d * 6.28) / 1.35; // two steps in 1.35 m, so the feet do not slide
            if (stroll) { if (back > 0 && !still) phase = beat + ((len - d) * 6.28) / 1.35; } else fade = Math.min(1, d / 0.35, (len - d) / 0.35);
          } else at.copy(p.path[0]);
          if (p.kind === 'guard') act = { yaw: 0, spread: 0, reach: p.check && p.check.frisk >= 0 ? -(0.24 + 0.24 * Math.sin(p.check.frisk * 5.2)) * Math.min(1, p.check.frisk * 2) : 0 };
          p.now.copy(at);
          if (p.hop > 0) { p.hop = Math.max(0, p.hop - dt); at.y += Math.abs(Math.sin(p.hop * 7.85)) * 0.32; }
          s.mesh.setMatrixAt(i, m.compose(at, q.setFromAxisAngle(up, face), one));
          s.move.setXYZ(i, phase, go, fade);
          s.act.setXYZ(i, bare, act.spread, act.reach);
          under.setMatrixAt(n++, m.compose(at.copy(p.now).setY(p.now.y + 0.03), flat, size.setScalar(fade * (p.kind === 'cat' || p.kind === 'child' ? 0.7 : 1))));
        });
        s.mesh.instanceMatrix.needsUpdate = true;
        s.move.needsUpdate = true;
        s.act.needsUpdate = true;
      }
      under.instanceMatrix.needsUpdate = true;
    },
    dispose() { (under.material as THREE.MeshBasicMaterial).map!.dispose(); (under.material as THREE.Material).dispose(); under.geometry.dispose(); under.dispose(); for (const s of sets) { (s.mesh.material as THREE.Material).dispose(); s.mesh.dispose(); } group.removeFromParent(); },
  };
}

/** The reader: one figure in the signal colour, so it is never lost in the crowd. */
export function figure(geo: People, signal: THREE.Color, mark: THREE.Texture, builder: boolean) {
  const c = crowd(geo, [{ kind: 'commuter', path: [new THREE.Vector3()] }, ...(builder ? [{ kind: 'helmet' as const, path: [new THREE.Vector3()] }] : [])]);
  const you = c.group.children[0] as THREE.InstancedMesh;
  for (const o of c.group.children) ((o as THREE.Mesh).material as THREE.Material).defines = { ...((o as THREE.Mesh).material as THREE.Material).defines, READER: '' }; // the walker never fades
  const paint = (n: string, col: THREE.Color) => col.toArray((you.geometry.attributes[n] as THREE.BufferAttribute).array as Float32Array, 0);
  paint('aTop', signal); paint('aBag', signal.clone().multiplyScalar(0.8)); paint('aLow', new THREE.Color('#1f2533')); paint('aSkin', new THREE.Color('#a87250'));
  c.update(0, 0);
  // Our mark on the bag, seen all the way as the camera walks behind.
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshLambertMaterial({ map: mark }));
  badge.position.set(-0.322, 1.13, 0);
  badge.rotation.y = -Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 36), new THREE.MeshBasicMaterial({ color: signal, transparent: true, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  ring.renderOrder = 4;
  // Drawn after the faint copy of the path, which shows through everything else.
  for (const s of [...c.group.children, badge]) { s.renderOrder = 5; ((s as THREE.Mesh).material as THREE.Material).transparent = true; }
  c.group.add(badge, ring);
  return { group: c.group, pose(phase: number, go: number, spread = 0, reach = 0, bare = false) {
    badge.visible = !bare;
    for (const s of c.group.children) {
      const { aMove: a, aAct: b } = (s as THREE.InstancedMesh).geometry.attributes as Record<string, THREE.BufferAttribute | undefined>;
      if (a) { a.setXYZ(0, phase, go, 1); a.needsUpdate = true; }
      if (b) { b.setXYZ(0, bare ? 1 : 0, spread, reach); b.needsUpdate = true; }
    }
  } };
}
