/**
 * The way in at an open station: bag on the scanner, through the metal detector to the guard, bag back, tap at the gate.
 * This file holds the timing and the places. The models come from hero/blender/interchange_check.py.
 * Where the equipment stands is our drawing, so the view keeps its "Layout not checked" mark.
 */
import * as THREE from 'three';
import type { Building, CheckSpot, PathPoint } from '../../lib/interchanges';

export type Act = 'drop' | 'frisk' | 'pick' | 'tap';
/** How long each stop takes, in seconds. */
export const HOLD: Record<Act, number> = { drop: 1.9, frisk: 3, pick: 1.7, tap: 1.1 };
/** Metres from the start of the belt, along the walk: where a passenger stops. The metal detector stands between the first two. */
export const AT = { drop: 0.35, frame: 1.25, frisk: 2.3, pick: 3.5 };
/** A passenger taps this far before the middle of the gate. */
export const TAP = 1.3;
/** Moments inside a stop, in seconds: the bag meets the belt, the bag comes off it, the reader takes the ticket. */
export const BEAT = { land: 0.95, lift: 0.55, read: 0.4 };
const BELT_Y = 0.67, BELT_V = 0.5, PITCH = 1;

const ease = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (6 * x - 15) + 10); };
/** Up between a and b, down between c and d. */
const hump = (t: number, a: number, b: number, c: number, d: number) => ease((t - a) / (b - a)) - ease((t - c) / (d - c));

/** `yaw`: turned to the belt. `spread`: arms out. `reach`: arms forward, or below 0 the right arm alone. */
export interface Pose { yaw: number; spread: number; reach: number }
export const REST: Pose = { yaw: 0, spread: 0, reach: 0 };
export function gesture(act: Act, t: number): Pose {
  if (act === 'drop') return { yaw: hump(t, 0, 0.4, 1.4, 1.9), spread: 0, reach: hump(t, 0.35, 0.8, 1, 1.45) };
  if (act === 'frisk') return { yaw: 0, spread: hump(t, 0.1, 0.65, 2.3, 2.9), reach: 0 };
  if (act === 'pick') return { yaw: hump(t, 0, 0.35, 1.2, 1.7), spread: 0, reach: hump(t, 0.2, 0.55, 0.8, 1.2) };
  return { yaw: 0, spread: 0, reach: -hump(t, 0, 0.35, 0.7, 1.1) };
}

/** One check on its floor, in the scene's metres. `u` runs along the walk, `v` to the side of the scanner. */
export interface Check { at(u: number, v: number, y?: number): THREE.Vector3; heading: number; yaw: number; gate: number; busy: boolean; tail?: PathPoint[]; frisk: number }
export function check(c: CheckSpot, y: number, M: THREE.Matrix4): Check {
  const d = new THREE.Vector3(c.dir[0], 0, c.dir[1]).normalize(), n = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(c.side), o = new THREE.Vector3(c.at[0], y, c.at[1]);
  const w = d.clone().transformDirection(M);
  return {
    at: (u, v, up = 0) => o.clone().addScaledVector(d, u).addScaledVector(n, v).setY(y + up).applyMatrix4(M),
    heading: Math.atan2(-w.z, w.x), yaw: (-c.side * Math.PI) / 2, gate: c.gate, busy: c.busy ?? false, tail: c.tail, frisk: -1,
  };
}

/** Where the bag is, `t` seconds after its owner stopped at the belt; `back` counts from the stop where they take it again. Null: on their back. */
export function bagSpot(c: Check, t: number, back = -1): { p: THREE.Vector3; face: number } | null {
  if (t < 0.4 || back >= 0.95) return null;
  const run = AT.pick - AT.drop, u = AT.drop + Math.min(run, Math.max(0, t - BEAT.land) * 0.5), p = c.at(u, 1, BELT_Y);
  const lift = back >= BEAT.lift ? 1 - ease((back - BEAT.lift) / 0.4) : ease((t - 0.4) / 0.55);
  if (lift < 1) {
    // From the shoulder, past the side, down to the belt; and the same way back.
    const swing = Math.sin(lift * Math.PI);
    p.lerp(c.at(u, -0.22, 1.12), 1 - lift).add(c.at(0.3 * swing, 0, 0).sub(c.at(0, 0, 0))).setY(p.y + 0.12 * swing);
  }
  return { p, face: c.heading };
}

/** A line of ticket gates: its cabinets, the lanes between them, and the way a passenger walks through. */
export interface Gates { cabs: THREE.Vector3[]; lanes: { p: THREE.Vector3; open: number }[]; through: THREE.Vector3; turn: number }
export function gateLine(k: Building['gates'][number], y: number, M: THREE.Matrix4): Gates {
  const side = Array.isArray(k.z), [a, b] = (side ? k.z : k.x) as [number, number], n = Math.max(1, Math.floor((b - a - 0.28) / PITCH + 1e-6));
  const pt = (s: number) => new THREE.Vector3(side ? (k.x as number) : s, y, side ? s : (k.z as number)).applyMatrix4(M);
  const through = new THREE.Vector3(side ? 1 : 0, 0, side ? 0 : 1).transformDirection(M);
  return {
    cabs: Array.from({ length: n + 1 }, (_, i) => pt(a + 0.14 + i * PITCH)),
    lanes: Array.from({ length: n }, (_, i) => ({ p: pt(a + 0.14 + (i + 0.5) * PITCH), open: 0 })),
    through, turn: Math.atan2(-through.z, through.x),
  };
}
/** How far a point is from a lane or a cabinet: along the walk, and to the side. */
export const offGate = (g: Gates, c: THREE.Vector3, p: THREE.Vector3) => {
  const x = p.x - c.x, z = p.z - c.z, along = x * g.through.x + z * g.through.z;
  return { along: Math.abs(along), side: Math.abs(x * g.through.z - z * g.through.x), level: Math.abs(p.y - c.y) < 1.2 };
};

/** Where the kit's parts stand around a check. */
export function furnishCheck(c: Check, put: (name: string, m: THREE.Matrix4) => void) {
  const set = (name: string, p: THREE.Vector3, turn: number) => put(name, new THREE.Matrix4().makeRotationY(turn).setPosition(p));
  set('scanner', c.at(0, 1), c.heading);
  set('frame', c.at(AT.frame, 0), c.heading);
  const away = c.at(0, 1).sub(c.at(0, 0));
  set('desk', c.at(1.75, 1 + BELT_V + 0.5), Math.atan2(-away.x, -away.z));
}
/** Round places that furniture and other passengers keep out of. */
export const checkSolids = (c: Check) => [
  ...[[0.3, 1, 0.7], [1.75, 1, 0.85], [3.3, 1, 0.75], [1.75, 2.3, 0.9], [AT.frame, 0, 0.8], [3.1, -0.7, 0.5], [-1.6, 2.4, 1.7], [0.6, 3.6, 1.2]].map(([u, v, r]) => ({ p: c.at(u, v), r })),
  ...Array.from({ length: Math.ceil((c.gate + 4) / 1.2) }, (_, i) => ({ p: c.at(-2.6 + i * 1.2, 0), r: 0.65 })),
];

/** A green light that comes on and fades: the ticket was read, or the metal detector let you pass. */
export function lamp() {
  const c = document.createElement('canvas'), x = c.getContext('2d')!;
  c.width = c.height = 64;
  const r = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(214,255,226,1)'); r.addColorStop(0.28, 'rgba(60,224,120,0.85)'); r.addColorStop(1, 'rgba(60,224,120,0)');
  x.fillStyle = r; x.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }));
  s.visible = false;
  let t = 9;
  return {
    sprite: s,
    on(p: THREE.Vector3) { t = 0; s.position.copy(p); },
    off() { t = 9; s.visible = false; },
    /** Full at once, held long enough to be seen, and gone after 0.9 s. */
    run(dt: number) {
      if (t > 0.9) { s.visible = false; return; }
      t += dt;
      s.visible = true;
      s.scale.setScalar(0.42 + 0.26 * (1 - Math.pow(1 - Math.min(1, t / 0.3), 3)));
      s.material.opacity = 1 - ease((t - 0.4) / 0.5);
    },
  };
}
