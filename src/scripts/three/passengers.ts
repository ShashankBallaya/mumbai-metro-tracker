/**
 * The passengers of the 3D interchange views. Eight kinds, made in Blender (hero/blender/interchange_people.py).
 * Each kind is one instanced mesh, and the limbs swing in the shader, so a full platform costs a few draw calls.
 * They are decoration: nobody stands on the reader's way, and nobody walks in a station that is not built.
 */
import * as THREE from 'three';
import { unpack } from './packed';
import url from '../../assets/interchange/people.bin?url';

export const KINDS = ['commuter', 'office', 'student', 'kurta', 'saree', 'child', 'reader', 'dabbawala'] as const;
export type Kind = (typeof KINDS)[number] | 'cat' | 'helmet';
export type People = Record<string, THREE.BufferGeometry>;
/** Stands at the only point of `path`, or walks along it and starts again. */
export interface Passenger { kind: Kind; path: THREE.Vector3[]; face?: number; speed?: number; ride?: [number, number]; at?: number }

let once: Promise<People> | null = null;
export const loadPeople = () => (once ??= (async () => {
  const b = await unpack(url), n = new DataView(b).getUint32(0, true), base = 4 + n;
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
attribute vec2 aPart; attribute vec3 aMove; attribute vec3 aTop; attribute vec3 aLow; attribute vec3 aSkin; attribute vec3 aBag;
uniform float uTall; varying float vFade;
// Turns a point and its normal around the side axis at height h, by angle a.
void bend(inout vec3 p, inout vec3 n, float h, float a) {
  float s = sin(a), c = cos(a); p.y -= h;
  p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c); n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c); p.y += h;
}
void pose(inout vec3 p, inout vec3 n) {
  float limb = aPart.x, t = aMove.x, go = aMove.y, y = p.y / uTall;
  if (limb > 0.5 && limb < 2.5) {
    float q = limb < 1.5 ? t : t + 3.14159;
    bend(p, n, 0.47 * uTall, -go * (0.1 + 0.85 * max(0.0, cos(q))) * smoothstep(0.55, 0.4, y));
    bend(p, n, 0.9 * uTall, go * (0.06 + 0.42 * sin(q)) * smoothstep(0.96, 0.75, y));
  } else if (limb > 2.5 && limb < 4.5) {
    float q = limb < 3.5 ? t + 3.14159 : t;
    bend(p, n, 1.12 * uTall, go * (0.3 + 0.12 * sin(q)) * smoothstep(1.18, 1.06, y));
    bend(p, n, 1.385 * uTall, go * 0.36 * sin(q) * smoothstep(1.47, 1.33, y));
  } else if (limb > 4.5) bend(p, n, 0.95 * uTall, go * 0.15 * sin(t + (p.z > 0.0 ? 3.14159 : 0.0)) * smoothstep(0.9, 0.2, y));
  p.y += go * 0.022 * abs(cos(t)) * uTall;
  p.x += (1.0 - go) * 0.01 * sin(t) * y; // a standing person sways a little
}
`;

function material(tall: number) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTall = { value: tall };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 posed = position; pose(posed, objectNormal); vFade = aMove.z;')
      .replace('#include <begin_vertex>', 'vec3 transformed = posed;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = aPart.y < 0.5 ? color : aPart.y < 1.5 ? aTop : aPart.y < 2.5 ? aLow : aPart.y < 3.5 ? aSkin : aBag;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('void main() {', 'void main() {\n  if (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > vFade) discard;');
  };
  return m;
}

/** Small repeatable numbers, so every visit shows the same people. */
export const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

export interface Crowd { group: THREE.Group; people: (Passenger & { now: THREE.Vector3; hop: number })[]; update(clock: number, dt: number): void; dispose(): void }

/** A soft dark spot under the feet: cheap, and it puts everybody on the floor. */
function shadowPicture() {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 64;
  const r = g.createRadialGradient(32, 32, 3, 32, 32, 31);
  r.addColorStop(0, 'rgba(8,12,22,0.62)'); r.addColorStop(0.45, 'rgba(8,12,22,0.26)'); r.addColorStop(1, 'rgba(8,12,22,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function shadows(n: number) {
  const g = new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: shadowPicture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), n);
  m.frustumCulled = false;
  return m;
}

export function crowd(geo: People, list: Passenger[], seed = 7): Crowd {
  const roll = dice(seed), pick = (a: string[]) => new THREE.Color(a[Math.floor(roll() * a.length)]);
  const group = new THREE.Group(), people: Crowd['people'] = list.map((p) => ({ ...p, now: p.path[0].clone(), hop: 0 }));
  const sets = [...new Set(list.map((p) => p.kind))].map((kind) => {
    const who = people.filter((p) => p.kind === kind), g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(geo[kind].attributes)) g.setAttribute(k, a);
    g.setIndex(geo[kind].index);
    const inst = (name: string, fill: (i: number) => THREE.Color) => {
      const a = new Float32Array(who.length * 3);
      who.forEach((_, i) => fill(i).toArray(a, i * 3));
      g.setAttribute(name, new THREE.InstancedBufferAttribute(a, 3));
    };
    inst('aTop', () => pick(TOPS)); inst('aLow', () => pick(LOWS)); inst('aSkin', () => pick(SKINS)); inst('aBag', () => pick(BAGS));
    const move = new THREE.InstancedBufferAttribute(new Float32Array(who.length * 3), 3);
    g.setAttribute('aMove', move);
    const mesh = new THREE.InstancedMesh(g, material(kind === 'child' ? 0.68 : 1), who.length);
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, move, who: who.map((p) => {
      const cum = [0];
      p.path.slice(1).forEach((q, i) => cum.push(cum[i] + q.distanceTo(p.path[i])));
      return { p, cum, len: cum.at(-1)!, off: p.at ?? roll(), beat: roll() * 6.28 };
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
        s.who.forEach(({ p, cum, len, off, beat }, i) => {
          let face = p.face ?? 0, go = 0, fade = 1, phase = beat + clock * 0.9;
          if (len > 0) {
            const d = (off * len + clock * (p.speed ?? 1.2)) % len;
            let k = 1;
            while (k < cum.length - 1 && cum[k] < d) k++;
            at.copy(p.path[k - 1]).lerp(p.path[k], (d - cum[k - 1]) / (cum[k] - cum[k - 1] || 1));
            const a = p.path[k - 1], b = p.path[k];
            face = Math.atan2(-(b.z - a.z), b.x - a.x);
            go = p.ride && d > p.ride[0] && d < p.ride[1] ? 0 : 1; // on an escalator they stand
            if (go) phase = beat + (d * 6.28) / 1.35; // two steps in 1.35 m, so the feet do not slide
            fade = Math.min(1, d / 0.7, (len - d) / 0.7);
          } else at.copy(p.path[0]);
          p.now.copy(at);
          if (p.hop > 0) { p.hop = Math.max(0, p.hop - dt); at.y += Math.abs(Math.sin(p.hop * 7.85)) * 0.32; }
          s.mesh.setMatrixAt(i, m.compose(at, q.setFromAxisAngle(up, face), one));
          s.move.setXYZ(i, phase, go, fade);
          under.setMatrixAt(n++, m.compose(at.copy(p.now).setY(p.now.y + 0.05), flat, size.setScalar(fade * (p.kind === 'cat' || p.kind === 'child' ? 0.7 : 1))));
        });
        s.mesh.instanceMatrix.needsUpdate = true;
        s.move.needsUpdate = true;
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
  const paint = (n: string, col: THREE.Color) => col.toArray((you.geometry.attributes[n] as THREE.BufferAttribute).array as Float32Array, 0);
  paint('aTop', signal); paint('aBag', signal.clone().multiplyScalar(0.8)); paint('aLow', new THREE.Color('#1f2533')); paint('aSkin', new THREE.Color('#a87250'));
  c.update(0, 0);
  // Our mark on the bag, seen all the way as the camera walks behind.
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshLambertMaterial({ map: mark }));
  badge.position.set(-0.322, 1.13, 0);
  badge.rotation.y = -Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 36), new THREE.MeshBasicMaterial({ color: signal, transparent: true, fog: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.26;
  ring.renderOrder = 4;
  // Drawn after the faint copy of the path, which shows through everything else.
  for (const s of [...c.group.children, badge]) { s.renderOrder = 5; ((s as THREE.Mesh).material as THREE.Material).transparent = true; }
  c.group.add(badge, ring);
  return { group: c.group, pose(phase: number, go: number) { for (const s of c.group.children) { const a = (s as THREE.InstancedMesh).geometry.attributes.aMove as THREE.BufferAttribute | undefined; if (a) { a.setXYZ(0, phase, go, 1); a.needsUpdate = true; } } } };
}
