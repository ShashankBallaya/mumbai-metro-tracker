/**
 * What stands around the way in the 3D interchange walk: benches, bins, plants, ticket machines, a tea stall, lamps,
 * trees, moving traffic and the sky. All of it is made from plain shapes here, and all of it is decoration.
 * Nothing here shows a direction, a platform number or an exit.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, flat } from './common';

/** The same number for the same seed, so the place looks alike on each visit. */
export const luck = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** Adds one box to an item: size, colour, then the middle of the box from the item's foot. */
type Add = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => void;
export interface Item { r: number; make(add: Add, line: string): void; lamp?: number[] }

const STEEL = '#b9bec2', DARK = '#2b3038', WOOD = '#9a6b42', LEAF = '#4f7f4a', LEAF2 = '#6a9a55', CLAY = '#b0623e';
export const ITEMS: Record<string, Item> = {
  bench: { r: 1.25, make(add, line) {
    for (const x of [-0.72, 0, 0.72]) { add(0.62, 0.07, 0.5, STEEL, x, 0.46, 0); add(0.62, 0.5, 0.06, STEEL, x, 0.78, -0.27); }
    add(2.2, 0.08, 0.08, DARK, 0, 0.39, 0);
    for (const x of [-0.85, 0.85]) add(0.08, 0.4, 0.5, DARK, x, 0.2, 0);
    add(2.12, 0.07, 0.07, line, 0, 1.06, -0.27);
  } },
  bins: { r: 0.75, make(add) { for (const [x, c] of [[-0.3, '#2f7d4f'], [0.3, '#2c62a8']] as const) { add(0.46, 0.82, 0.42, c, x, 0.45, 0); add(0.48, 0.09, 0.44, DARK, x, 0.9, 0); } } },
  plant: { r: 0.7, make(add) {
    add(0.8, 0.55, 0.8, CLAY, 0, 0.28, 0); add(0.7, 0.06, 0.7, '#4b3a2c', 0, 0.57, 0);
    for (let i = 0; i < 6; i++) add(0.34, 0.5 + luck(i) * 0.5, 0.34, i % 2 ? LEAF : LEAF2, Math.cos(i * 1.05) * 0.2, 0.86, Math.sin(i * 1.05) * 0.2);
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

/** Low trees with a trunk and two or three crowns. */
export function trees(at: THREE.Vector3[], tint: (hex: string) => THREE.Color): THREE.Mesh | null {
  const parts: THREE.BufferGeometry[] = [];
  const put = (g: THREE.BufferGeometry, c: THREE.Color) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  at.forEach((p, i) => {
    const h = 2 + luck(i) * 1.2;
    put(new THREE.CylinderGeometry(0.12, 0.2, h, 5).toNonIndexed().translate(p.x, p.y + h / 2, p.z), tint('#6b4f38'));
    for (let k = 0; k < 3; k++) { const r = 0.95 + luck(i * 3 + k) * 0.7, a = k * 2.1 + i; put(new THREE.IcosahedronGeometry(r, 1).rotateY(a).scale(1, 0.82, 1).translate(p.x + Math.cos(a) * 0.7, p.y + h + 0.35 + k * 0.45, p.z + Math.sin(a) * 0.7), tint(k % 2 ? LEAF2 : LEAF)); }
  });
  return parts.length ? new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })) : null;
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
export function lampLight(lamps: { p: THREE.Vector3; floor: number; r: number }[]): THREE.Group {
  const out = new THREE.Group();
  if (!lamps.length) return out;
  const halo = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lamps.map((l) => l.p)), glow(2.6, false, '#ffd48a'));
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft(0), color: '#ffb95e', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }), lamps.length);
  lamps.forEach((l, i) => pool.setMatrixAt(i, new THREE.Matrix4().makeScale(l.r, 1, l.r).setPosition(l.p.x, l.floor + 0.05, l.p.z)));
  halo.renderOrder = 7; pool.renderOrder = 1;
  pool.frustumCulled = false;
  out.add(pool, halo);
  return out;
}

/** Clouds and the sun by day, stars and the moon by night. It follows the camera, so it never comes nearer. */
export function sky(night: boolean): THREE.Group {
  const out = new THREE.Group(), R = 300;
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
