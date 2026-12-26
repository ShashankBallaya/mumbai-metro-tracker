/**
 * The street at an interchange, as a photo shows it: an arched entrance, a wide flat-roofed entrance, a low row of shops,
 * the yellow guide strip, an entry sign and the wires above. Places and shapes come from `scene.street` in the data.
 */
import * as THREE from 'three';
import { box } from './common';
import { luck } from './surroundings';
import type { Lamp } from './lightfield';
import type { Surf } from './surfaces';
import type { Street } from '../../lib/interchanges';

type Paint = (c: string, s: Surf) => THREE.Material;
/** What the street gives back: things to join, things that fade when the walker is under them, and boards that go when the camera is near. */
export interface StreetParts { solid: THREE.Group; veils: { mesh: THREE.Mesh; box: THREE.Box3 }[]; near: THREE.Object3D[]; glass: THREE.Mesh[]; keep: { p: THREE.Vector3; r: number }[]; lights: Lamp[] }

/** A sheet-metal vault with ribs, along +x from a to b. */
function vault(a: [number, number], b: [number, number], z: number, half: number, rise: number): THREE.BufferGeometry {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 0.11), m = 16, pos: number[] = [];
  const at = (i: number, k: number) => { const t = i / n, w = Math.PI * (k / m), r = 1 + (i % 2 ? 0.018 : 0); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(w) * rise * r, z - Math.cos(w) * half * r]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) pos.push(...at(i, k), ...at(i, k + 1), ...at(i + 1, k + 1), ...at(i, k), ...at(i + 1, k + 1), ...at(i + 1, k));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function print(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.MeshBasicMaterial {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.MeshBasicMaterial({ map, toneMapped: false });
}
const type = (g: CanvasRenderingContext2D, px: number, c: string, weight = 700) => { g.font = `${weight} ${px}px "Anek Latin Variable", sans-serif`; g.fillStyle = c; };

export function street(s: Street, y: number, paint: Paint, lamps: { p: THREE.Vector3; floor: number; r: number }[]): StreetParts {
  const solid = new THREE.Group(), out: StreetParts = { solid, veils: [], near: [], glass: [], keep: [], lights: [] };
  const WARM = new THREE.Color('#ffe6c4'), WHITE = new THREE.Color('#fff4e2');
  const light = (p: THREE.Vector3, colour: THREE.Color, reach: number, night: number, day: number, low: number) => out.lights.push({ p, colour, reach, night, day, low });
  const add = (w: number, h: number, d: number, m: THREE.Material, x: number, yy: number, z: number) => { const b = box(w, h, d, m, x, y + yy, z); solid.add(b); return b; };
  /** A straight bar between two points. */
  const bar = (a: THREE.Vector3, b: THREE.Vector3, w: number, d: number, m: THREE.Material) => { const k = box(w, a.distanceTo(b), d, m); k.position.copy(a).lerp(b, 0.5).setY((a.y + b.y) / 2 + y); k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); solid.add(k); return k; };
  const V = (x: number, yy: number, z: number) => new THREE.Vector3(x, yy, z);
  const steel = paint('#9aa1a5', 'steel'), blue = paint('#1f5fb0', 'paint'), stone = paint('#85827e', 'granite'), white = paint('#d8d8d3', 'paint'), slat = paint('#c9c4b6', 'sheet'), glow = paint('#fff1d6', 'glow'), dark = paint('#26292e', 'paint'), rough = paint('#b4aea2', 'concrete');

  // The arched entrance: a blue sheet roof in two parts over the stairs, on blue posts.
  {
    const [x, z] = s.arch, sheet = new THREE.MeshStandardMaterial({ color: '#2f86c4', roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide, transparent: true });
    sheet.userData.solid = true;
    for (const g of [vault([x - 2.4, 2.75], [x + 2.2, 2.75], z, 2.15, 1.15), vault([x + 1.6, 3.5], [x + 13, 9.6], z, 1.75, 1)]) out.veils.push({ mesh: new THREE.Mesh(g.translate(0, y, 0), sheet), box: new THREE.Box3(V(x - 1.5, y - 1, z - 3), V(x + 14.5, y + 8, z + 3)) });
    for (const dz of [-1.7, 1.7]) {
      for (const [dx, h] of [[-1.9, 2.9], [1.6, 3.6], [5.2, 5.5], [8.8, 7.4]]) add(0.2, h, 0.2, blue, x + dx, h / 2, z + dz);
      bar(V(x + 0.4, 0.2, z + dz), V(x + 12.6, 6.8, z + dz), 0.1, 0.5, blue);
    }
    // A line of lamps under each part of the roof.
    // The lines go with the roof when it fades over the walker.
    const line = new THREE.MeshBasicMaterial({ color: '#fff4e0', transparent: true }), veil = out.veils[0].box;
    for (const [p, q] of [[V(x - 1.6, 3.72, z), V(x + 1.6, 3.72, z)], [V(x + 2, 4.42, z), V(x + 12.6, 10.05, z)]]) { const k = bar(p, q, 0.16, 0.05, line); solid.remove(k); out.veils.push({ mesh: k, box: veil }); }
    for (const [dx, h] of [[-0.6, 3.4], [3.4, 4.8], [7, 6.7], [10.6, 8.6]]) light(V(x + dx, y + h, z), WHITE, 11, 4.6, 1.2, y - 0.6);
    out.keep.push({ p: V(x - 1.9, y, z - 1.7), r: 0.4 }, { p: V(x - 1.9, y, z + 1.7), r: 0.4 });
  }

  // The wide entrance: a flat roof that stands out over the pavement, a slanting steel column, granite walls and a dark name band.
  {
    const { at: [x, z], label, name, name_hi } = s.pavilion, w = 2.75, front = x - 4.2, back = x + 15.2, L = back - front, cx = (front + back) / 2;
    const slab = [add(L, 0.42, 9.4, white, cx, 4.55, z), add(L - 0.3, 0.06, 9, slat, cx, 4.31, z)];
    for (const k of slab) k.rotation.z = -0.022;
    add(0.1, 0.62, 9.44, steel, front, 4.66, z);
    for (let i = 0; i < 6; i++) for (const dz of [-2.6, 0, 2.6]) add(0.16, 0.03, 0.16, glow, front + 1.4 + i * 2.6, 4.27 - i * 0.05, z + dz);
    // Two lines of lamps under the roof, and one on each wall that follows the stair down.
    for (const dz of [-1.35, 1.35]) { add(L - 2.4, 0.05, 0.2, glow, cx, 4.24, z + dz).rotation.z = -0.022; bar(V(x + 4.4, -0.55, z + dz * 0.785), V(x + 12.7, -4.95, z + dz * 0.8), 0.045, 0.04, glow); }
    for (const dx of [-2.6, 1.4, 5.4, 9.4]) light(V(x + dx, y + 4.05, z), WHITE, 13, 5.4, 3.4, y - 3.2);
    for (const [dx, h] of [[5, -0.3], [8.2, -2.1], [11.4, -3.9]]) light(V(x + dx, y + h, z), WHITE, 7.5, 2.4, 2.6, -1e3);
    for (const dx of [15, 18.5]) light(V(x + dx, y - 3.75, z), WHITE, 8, 2, 2.2, -1e3); // over the security check
    for (const dx of [0.6, 5.8]) lamps.push({ p: V(x + dx - 3, y + 4.2, z), floor: y, r: 3.2 });
    add(back - x, 4.3, 0.3, stone, (x + back) / 2, 2.1, z + w + 0.15);
    add(0.3, 4.3, w * 2 + 0.6, stone, back - 0.15, 2.1, z);
    add(1, 4.3, 0.9, steel, x + 0.5, 2.1, z - w - 0.45); add(0.9, 4.3, 1.6, stone, x + 0.45, 2.1, z + w + 0.95);
    // The open side: a low wall, glass, and slanting steel.
    add(back - x - 1, 0.95, 0.24, stone, (x + 1 + back) / 2, 0.47, z - w - 0.12);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(back - x - 1, 3.2).translate((x + 1 + back) / 2, y + 2.55, z - w - 0.12), new THREE.MeshStandardMaterial({ color: '#9fb8bd', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    out.glass.push(pane);
    for (let i = 0; i < 5; i++) bar(V(x + 4.2 + i * 2.6, 0.9, z - w - 0.12), V(x + 2.4 + i * 2.6, 4.25, z - w - 0.12), 0.16, 0.2, steel);
    bar(V(x + 0.2, 0, z - w - 1.1), V(front + 0.5, 4.4, z - w - 1.75), 0.34, 0.5, steel);
    out.keep.push({ p: V(x, y, z - w - 1.1), r: 0.8 });
    // Handrails at the way in.
    for (const dz of [-w + 0.45, w - 0.45]) for (const h of [0.55, 0.95]) add(1.7, 0.05, 0.05, steel, x - 0.6, h, z + dz);
    for (const dz of [-w + 0.45, w - 0.45]) for (const dx of [-1.4, 0.2]) add(0.05, 0.95, 0.05, steel, x + dx, 0.47, z + dz);
    // The name band, seen from the street.
    const band = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, 0.66), print(1100, 132, (g) => {
      g.fillStyle = '#17191c'; g.fillRect(0, 0, 1100, 132);
      g.fillStyle = '#1b8f93'; g.fillRect(0, 0, 118, 132); g.fillRect(960, 0, 140, 132);
      type(g, 84, '#ffffff', 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 59, 72);
      type(g, 40, '#ffffff', 500); g.fillText(name_hi, 540, 34); type(g, 60, '#ffffff'); g.fillText(name, 540, 90); type(g, 44, '#ffffff'); g.fillText('Line 3', 1030, 72);
    }));
    face.rotation.y = -Math.PI / 2; face.position.x = -0.07;
    band.add(face, box(0.12, 0.72, w * 2 + 0.06, dark)); band.position.set(x + 0.3, y + 3.72, z);
    const led = new THREE.Group(), text = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.5), print(460, 100, (g) => { g.fillStyle = '#0c0a0a'; g.fillRect(0, 0, 460, 100); type(g, 54, '#ff4a26'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AQUA LINE', 230, 56); }));
    text.rotation.y = -Math.PI / 2; text.position.x = -0.06; led.add(text, box(0.1, 0.56, 2.36, dark)); led.position.set(x + 2.4, y + 3.1, z);
    out.near.push(band, led);
  }

  // Street lamps beside the way: a post, an arm over the pavement, and a flat head.
  for (const [x, z, ax, az] of s.lamps ?? []) {
    add(0.36, 0.3, 0.36, rough, x, 0.15, z); add(0.13, 6.2, 0.13, steel, x, 3.1, z);
    const arm = add(1.7, 0.09, 0.09, steel, x + ax * 0.75, 6.2, z + az * 0.75), head = add(0.72, 0.07, 0.26, glow, x + ax * 1.55, 6.14, z + az * 1.55); arm.rotation.y = head.rotation.y = Math.atan2(-az, ax);
    light(V(x + ax * 1.55, y + 5.95, z + az * 1.55), WARM, 21, 15, 0, y - 0.6);
    out.keep.push({ p: V(x, y, z), r: 0.5 });
  }

  // The entry sign on its pole, in a block of concrete.
  {
    const [x, z] = s.sign, g = new THREE.Group();
    const face = print(256, 280, (k) => {
      k.fillStyle = '#1d4f9e'; k.fillRect(0, 0, 256, 280); k.fillStyle = '#f4f5f3'; k.beginPath(); k.roundRect(12, 58, 232, 210, 12); k.fill();
      k.textAlign = 'center'; k.textBaseline = 'middle'; type(k, 24, '#ffffff', 500); k.fillText('एम एम आर सी', 128, 18); type(k, 26, '#ffffff'); k.fillText('MMRC', 128, 44); type(k, 62, '#15181d', 800); k.fillText('ENTRY', 128, 104); type(k, 128, '#15181d', 800); k.fillText(s.pavilion.label, 128, 200);
    });
    for (const t of [0, Math.PI]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.94), face); p.position.set(0, 2.45, t ? -0.03 : 0.03); p.rotation.y = t; g.add(p); }
    g.position.set(x, y, z); g.rotation.y = Math.PI * 0.87;
    out.near.push(g);
    add(0.07, 1.98, 0.07, steel, x, 0.99, z).rotation.y = g.rotation.y; add(0.6, 0.28, 0.6, rough, x, 0.14, z);
    out.keep.push({ p: V(x, y, z), r: 0.6 });
  }

  // Shops: painted concrete, shutters, a parapet with a wire fence. The boards stay empty: real shops keep their own names.
  for (const [n, h] of s.shops.entries()) {
    const [x0, x1] = h.x, [z0, z1] = h.z, L = x1 - x0, D = z1 - z0, wall = paint(n ? '#b9b2a3' : '#c9c7c0', 'concrete');
    add(L, h.h, D, wall, (x0 + x1) / 2, h.h / 2, (z0 + z1) / 2);
    add(L + 0.3, 0.35, D + 0.3, rough, (x0 + x1) / 2, h.h + 0.1, (z0 + z1) / 2); add(0.7, 0.12, D + 0.2, rough, x0 - 0.35, 3.1, (z0 + z1) / 2);
    const bays = Math.max(1, Math.round(D / 2.6)), b = D / bays;
    for (let i = 0; i < bays; i++) {
      const z = z0 + b * (i + 0.5), shut = luck(n * 5 + i) > 0.45;
      add(0.08, 2.5, b - 0.5, shut ? paint('#7d8387', 'sheet') : dark, x0 - 0.03, 1.25, z);
      if (!shut) { add(0.5, 0.95, b - 0.9, paint('#8a6a48', 'paint'), x0 - 0.1, 0.47, z); add(0.06, 0.05, b - 0.8, glow, x0 - 0.12, 2.45, z); }
      add(0.12, 0.75, b - 0.24, paint(['#2f7d4f', '#d5d3c8', '#a4392f', '#2c5f94'][(i + n) % 4], 'paint'), x0 - 0.12, 2.85, z);
      add(0.1, 1.2, b * 0.5, paint('#20262d', 'paint'), x0 - 0.02, 4.6, z); add(0.4, 0.08, b * 0.62, rough, x0 - 0.2, 5.35, z);
    }
    for (let z = z0; z <= z1 + 0.01; z += D / 4) add(0.05, 1.5, 0.05, steel, x0, h.h + 0.95, z);
    for (const hh of [0.7, 1.15, 1.65]) add(0.03, 0.03, D, steel, x0, h.h + hh, (z0 + z1) / 2);
    out.keep.push(...Array.from({ length: Math.ceil(D / 1.5) }, (_, i) => ({ p: V(x0, y, z0 + i * 1.5), r: 1 })));
  }

  // The yellow guide strip for people who cannot see: joined pieces, 2 cm high.
  const yellow = paint('#d59a12', 'studs');
  for (const line of s.strips) line.slice(1).forEach((b, i) => {
    const a = line[i], k = box(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.3, 0.03, 0.6, yellow, (a[0] + b[0]) / 2, y + 0.012 + i * 0.002, (a[1] + b[1]) / 2);
    k.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); solid.add(k);
  });

  // Wires from a pole to the roofs.
  for (const c of s.wires) {
    const a = V(...c[0]), b = V(...c[1]), mid = a.clone().lerp(b, 0.5); mid.y -= a.distanceTo(b) * 0.05;
    const k = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 14, 0.018, 4), dark); k.position.y = y; solid.add(k);
  }
  const [px, , pz] = s.wires[0]?.[0] ?? [0, 0, 0];
  if (s.wires.length) { add(0.18, 8.4, 0.18, rough, px, 4.2, pz); add(0.5, 0.5, 0.3, dark, px, 6.4, pz); out.keep.push({ p: V(px, y, pz), r: 0.4 }); }
  return out;
}
