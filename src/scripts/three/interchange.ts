/**
 * How to change lines, in 3D. One kit draws any interchange from src/data/interchanges-3d.json.
 *   plan  the opening view: the floors pulled apart like printed sheets, in ink.
 *   walk  the camera walks behind the reader, one step at a time.
 * A link that is not built is drawn as it is planned, and the view says "Not open yet" at all times.
 * A hollow path means no source shows it step by step.
 * Escalator, stairs, railings, screen doors and the train come from Blender (hero/blender/interchange_kit.py and
 * interchange_train.py, about 120 KB together when sent). The passengers (passengers.ts) come after the first picture.
 * Everything else is made here.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import kitUrl from '../../assets/interchange/kit.bin?url';
import trainUrl from '../../assets/interchange/train.bin?url';
import frontCol from '../../assets/interchange/front-col.webp?url';
import frontMask from '../../assets/interchange/front-mask.webp?url';
import frontEmit from '../../assets/interchange/front-emit.webp?url';
import { unpack } from './packed';
import { createStage, lightRig, box, flat, readPalette, type Palette } from './common';
import { ITEMS, lampLight, luck, nameBoard, sky, traffic, trees } from './surroundings';
import { loadPeople, crowd, figure, dice, KINDS, type Crowd, type Passenger, type People } from './passengers';
import { StationSound } from './station-sound';
import type { IxLine, Level, PathPoint, SceneData, Step } from '../../lib/interchanges';

export interface IxData { place: string; arrows: Record<string, string>; lines: IxLine[]; levels: Level[]; scene: SceneData; ways: { id: string; checked: boolean; steps: Pick<Step, 'go' | 'title' | 'tag' | 'path'>[] }[] }
export interface IxApi {
  /** -1 is the opening view; 0 and up walk to that step. */
  go(step: number, jump?: boolean): void;
  way(i: number): void;
  zoom(d: number): void;
  turn(d: number): void;
  reset(): void;
  sound(on: boolean): void;
  /** Stops the walker where they stand, or lets them go on. */
  hold(on: boolean): void;
  /** How fast time runs in the walk: 1 is a normal walk. People, belts and traffic keep step with each other. */
  pace(rate: number): void;
  /** How much of this step is walked, 0 to 1. */
  progress(): number;
  /** Draws everything again, after the page changed the view between day and night. */
  repaint(): void;
}
/** Small surprises. `found` names the one the reader tapped, and how many there are. */
export interface Egg { text: string; found: number; of: number }
type Mode = 'plan' | 'walk';
type Std = THREE.MeshStandardMaterial;
type Kit = Record<string, { g: THREE.BufferGeometry; m: Std }[]>;

// The kit's own sizes: 7 m up over 13 m, steps 0.4 m deep, train doors every 5.4 m.
/** Height and side of our strip: on the coloured band above the windows. */
const STRIP = [3.23, 1.575];
/** How fast an escalator moves, in metres a second along the floor. Its riders move at the same speed. */
const BELT = 0.8;
const RISE = 7, RUN = 13, STEPS = 35, SLOPE = Math.tan(Math.PI / 6), FLAT = (RUN - RISE / SLOPE) / 2, RAIL = 1.08, SLAB = 0.8;
const UP = new THREE.Vector3(0, 1, 0);
const mix = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, t);
const hexOf = (c: THREE.Color) => '#' + c.getHexString();

function stepHeight(x: number) {
  const bend = (t: number) => (Math.abs(t) < 0.9 ? ((0.9 - Math.abs(t)) ** 2 / 3.6) * SLOPE : 0);
  return Math.max(0, Math.min(RISE, (x - FLAT) * SLOPE)) + bend(x - FLAT) - bend(x - (RUN - FLAT));
}

async function loadKit(): Promise<Kit> {
  const files = await Promise.all([kitUrl, trainUrl].map((u) => unpack(u).then((b) => new GLTFLoader().parseAsync(b, ''))));
  const kit: Kit = {};
  for (const o of files.flatMap((f) => f.scene.children)) {
    kit[o.name] = [];
    o.traverse((m) => { if (m instanceof THREE.Mesh) kit[o.name].push({ g: m.geometry, m: m.material as Std }); });
  }
  return kit;
}

/** The painted cab front: it takes the line's colour where the mask is white. */
async function loadFront() {
  const [col, mask, emit] = await Promise.all([frontCol, frontMask, frontEmit].map((u) => new THREE.ImageLoader().loadAsync(u)));
  const w = col.width, h = col.height;
  const read = (im: HTMLImageElement) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(im, 0, 0, w, h);
    return { c, g, d: g.getImageData(0, 0, w, h) };
  };
  const m = read(mask).d.data;
  const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return t; };
  return {
    paint(colour: THREE.Color) {
      const p = read(col), d = p.d.data, n = colour.getHex(), k = [n >> 16, (n >> 8) & 255, n & 255];
      for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] += (k[j] - d[i + j]) * (m[i] / 255);
      p.g.putImageData(p.d, 0, 0);
      return tex(p.c);
    },
    lamps: () => tex(read(emit).c),
  };
}

/** Bakes a group to one mesh with a colour for each face, and one set of ink lines. */
function bake(g: THREE.Group, unlit: boolean, edge: THREE.Color, opacity: number, tiles = false): THREE.Group {
  g.updateMatrixWorld(true);
  const faces: THREE.BufferGeometry[] = [], lines: THREE.BufferGeometry[] = [];
  g.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    const src = (m.geometry as THREE.BufferGeometry).toNonIndexed().applyMatrix4(m.matrixWorld);
    for (const k of Object.keys(src.attributes)) if (k !== 'position') src.deleteAttribute(k);
    src.computeVertexNormals();
    const n = src.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) (m.material as THREE.MeshLambertMaterial).color.toArray(col, i * 3);
    src.setAttribute('color', new THREE.BufferAttribute(col, 3));
    faces.push(src);
    if (!m.userData.noEdge) lines.push(new THREE.EdgesGeometry(m.geometry, 25).applyMatrix4(m.matrixWorld));
    m.geometry.dispose();
  });
  const out = new THREE.Group();
  const o = { vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide } as const;
  if (faces.length) {
    const m = unlit ? new THREE.MeshBasicMaterial(o) : new THREE.MeshLambertMaterial({ ...o, flatShading: true });
    // Granite tiles on the floors of the walk, drawn from the position: no picture to load.
    if (tiles) m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying float vTop;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position; vTop = step(0.9, normal.y);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying float vTop;').replace('#include <color_fragment>', `#include <color_fragment>
        vec2 tq = vSpot.xz / 0.9, tw = fwidth(tq); vec2 te = abs(fract(tq) - 0.5);
        float near = vTop * (1.0 - smoothstep(0.12, 0.45, max(tw.x, tw.y)));
        vec2 tj = smoothstep(0.5 - 0.012 - tw, vec2(0.5), te);
        float tone = fract(sin(dot(floor(tq), vec2(41.3, 289.1))) * 43758.5);
        diffuseColor.rgb *= 1.0 + near * ((tone - 0.5) * 0.07 - 0.2 * max(tj.x, tj.y));`);
    };
    out.add(new THREE.Mesh(mergeGeometries(faces), m));
  }
  if (lines.length) out.add(new THREE.LineSegments(mergeGeometries(lines), new THREE.LineBasicMaterial({ color: edge, transparent: true, opacity })));
  return out;
}

/** A station sign, in the site's own type. */
function sign(text: string, bg: string, fg: string, height: number): THREE.Sprite {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, H = 160;
  const font = `800 ${H * 0.74}px "Anek Latin Variable", sans-serif`;
  const setType = () => { g.font = font; (g as unknown as { fontStretch: string }).fontStretch = 'condensed'; g.textAlign = 'center'; g.textBaseline = 'middle'; };
  setType();
  c.width = Math.max(H, Math.ceil(g.measureText(text).width + H * 0.55));
  c.height = H;
  setType();
  g.fillStyle = bg; g.fillRect(0, 0, c.width, H);
  g.fillStyle = fg; g.fillText(text, c.width / 2, H * 0.57);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true }));
  s.scale.set((height * c.width) / H, height, 1);
  return s;
}

/** Our mark, as in public/favicon.svg. */
function drawMark(g: CanvasRenderingContext2D, x: number, y: number, size: number, ground = true) {
  g.save();
  g.translate(x, y);
  g.scale(size / 32, size / 32);
  if (ground) { g.fillStyle = '#0c1422'; g.fillRect(0, 0, 32, 32); }
  g.strokeStyle = '#f26b1d'; g.lineWidth = 5.5; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.moveTo(7.5, 24.5); g.lineTo(7.5, 8.5); g.lineTo(16, 17); g.lineTo(24.5, 8.5); g.lineTo(24.5, 24.5); g.stroke();
  g.fillStyle = '#ece5d8';
  for (const [a, b] of [[7.5, 24.5], [24.5, 24.5], [16, 17]]) { g.beginPath(); g.arc(a, b, 1.8, 0, 7); g.fill(); }
  g.restore();
}
function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const face = (g: CanvasRenderingContext2D, px: number, colour: string) => { g.font = `800 ${px}px "Anek Latin Variable", sans-serif`; (g as unknown as { fontStretch: string }).fontStretch = 'condensed'; g.fillStyle = colour; };
const markPicture = () => picture(128, 128, (g) => drawMark(g, 0, 0, 128));
const stripPicture = (ink: string) => picture(768, 96, (g) => { drawMark(g, 0, 0, 96); face(g, 84, ink); g.textBaseline = 'middle'; g.fillText('MUMBAI METRO TRACKER', 116, 54, 640); });
/** The poster on the platform: our front page, with the train and the two line colours of this change. */
const posterPicture = (a: string, b: string) => picture(384, 576, (g) => {
  g.fillStyle = '#ece5d8'; g.fillRect(0, 0, 384, 576);
  drawMark(g, 24, 24, 66);
  face(g, 41, '#0c1422'); g.fillText('MUMBAI METRO', 104, 55); g.fillText('TRACKER', 104, 92);
  g.fillRect(24, 106, 336, 7);
  g.fillStyle = '#0c1422'; g.fillRect(24, 126, 336, 210);
  g.fillStyle = '#f26b1d'; g.beginPath(); g.arc(270, 214, 46, 0, 7); g.fill();
  // The skyline and the train on its viaduct.
  g.fillStyle = '#24304a';
  [[24, 60], [58, 96], [84, 72], [120, 118], [150, 84], [196, 104], [226, 64], [262, 88], [300, 112], [330, 76]].forEach(([x, h]) => g.fillRect(x, 292 - h, 30, h));
  g.fillStyle = '#ece5d8'; g.fillRect(24, 262, 250, 34); g.beginPath(); g.moveTo(274, 262); g.quadraticCurveTo(318, 266, 322, 296); g.lineTo(274, 296); g.fill();
  g.fillStyle = '#0c1422'; for (let x = 36; x < 262; x += 34) g.fillRect(x, 268, 24, 12);
  g.fillStyle = a; g.fillRect(24, 286, 125, 6); g.fillStyle = b; g.fillRect(149, 286, 150, 6);
  g.fillStyle = '#8b8677'; g.fillRect(24, 298, 336, 12); for (let x = 60; x < 350; x += 110) g.fillRect(x, 310, 16, 26);
  face(g, 68, '#0c1422'); ['EVERY LINE.', 'EVERY STATION.'].forEach((t, i) => g.fillText(t, 24, 400 + i * 62, 336));
  g.fillStyle = a; g.fillRect(24, 484, 168, 10); g.fillStyle = b; g.fillRect(192, 484, 168, 10);
  face(g, 27, '#0c1422'); g.fillText('mumbaimetrotracker.com', 24, 532, 336);
});

function chevrons(ink: string, paper: string, hollow: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 128;
  g.fillStyle = hollow ? paper : ink;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = hollow ? ink : paper;
  g.lineWidth = hollow ? 15 : 18;
  g.beginPath(); g.moveTo(40, 26); g.lineTo(82, 64); g.lineTo(40, 102); g.stroke();
  g.fillStyle = hollow ? ink : paper;
  g.fillRect(0, 0, 128, hollow ? 17 : 5);
  g.fillRect(0, hollow ? 111 : 123, 128, 17);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export async function mount(host: HTMLElement, labels: HTMLElement, data: IxData, reduced: boolean, onTap: (i: number) => void, onEgg: (e: Egg) => void, onArrive: () => void): Promise<IxApi> {
  // Colours come from the view, not from the page: the view has its own day and night.
  const cssColour = (n: string) => new THREE.Color(getComputedStyle(host).getPropertyValue(n).trim() || '#888'), palette = () => readPalette(host);
  const [kit, front] = await Promise.all([loadKit(), loadFront(), document.fonts.load('800 100px "Anek Latin Variable"').catch(() => null)]);
  const shared = new Set(Object.values(kit).flat().map((p) => p.g));
  const stage = createStage(host, { animate: !reduced });
  const { scene } = stage;
  const sun = lightRig(scene), dome = scene.children.find((o) => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  // A plain lit room for steel and glass to mirror, made once in code.
  const pm = new THREE.PMREMGenerator(stage.renderer);
  const mirror = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();

  const S = data.scene;
  const level = new Map(data.levels.map((l) => [l.id, l]));
  const Y = (id: string, mode: Mode) => { const l = level.get(id)!; return l.y + (mode === 'plan' ? l.sheet * S.gap : 0); };
  const place = (b: SceneData['buildings'][number]) => new THREE.Matrix4().makeRotationY((b.turn * Math.PI) / 180).setPosition(b.at[0], 0, b.at[1]);

  /** The points of a walk. In the plan a stair keeps its real height, and the walk then jumps to the sheet above. */
  const line3 = (path: PathPoint[], mode: Mode) => path.flatMap((p, i) => {
    const at = new THREE.Vector3(p[0], Y(p[2], mode), p[1]);
    const q = path[i - 1];
    const a = level.get(p[2])!, b = q && level.get(q[2])!;
    if (mode === 'walk' || !b || a.sheet === b.sheet) return [at];
    const [hi, lo] = a.sheet > b.sheet ? [p, q] : [q, p];
    return [new THREE.Vector3(hi[0], Y(lo[2], mode) + level.get(hi[2])!.y - level.get(lo[2])!.y, hi[1]), at];
  });

  // ---------- the two worlds, each made when first needed ----------
  interface World {
    root: THREE.Group; route: THREE.Group; curve: THREE.Vector3[]; cum: number[]; marks: number[]; zones: { from: number; to: number; belt: boolean }[];
    ribbons: { mesh: THREE.Mesh; ghost: THREE.Mesh; tex: THREE.Texture }[];
    belts: { mesh: THREE.InstancedMesh; base: THREE.Matrix4; run: number }[];
    leaves: { mesh: THREE.InstancedMesh; base: THREE.Matrix4; at: number[]; y: number; z: number; half: number; slide: number; open: number; line: number }[];
    you: THREE.Group; solids: { p: THREE.Vector3; r: number }[]; cars?: { update(clock: number): void }; sky?: THREE.Group; crowd?: Crowd; pose?: (phase: number, go: number) => void; names: { line: Pick<IxLine, 'name' | 'sub'>; p: THREE.Vector3 }[];
  }
  let worlds: Partial<Record<Mode, World>> = {};
  let people: People | null = null;
  const markMap = markPicture(), sound = new StationSound();
  let mode: Mode = 'plan', way = 0, step = -1, clock = 0, ajar = data.lines.map(() => 0);
  const lines = data.lines.map((l) => ({ ...l, on: `--on-${l.colour}`, css: `--${l.colour}` }));

  function wipe(g: THREE.Object3D) {
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && !shared.has(m.geometry) && !(o instanceof THREE.Sprite)) m.geometry.dispose();
      const mat = m.material as (THREE.Material & { map?: THREE.Texture | null }) | undefined;
      if (mat) { mat.map?.dispose(); mat.dispose(); }
    });
    g.removeFromParent();
  }

  function build(mo: Mode): World {
    const pal = palette(), ink = pal.ink, plan = mo === 'plan';
    const night = pal.paper.getHSL({ h: 0, s: 0, l: 0 }).l < 0.4;
    const col = lines.map((l) => cssColour(l.css));
    const slabC = plan ? pal.paper : night ? mix(pal.paper3, ink, 0.3) : mix(pal.paper, new THREE.Color('#fff'), 0.35);
    const lowC = plan ? pal.paper3 : night ? mix(pal.paper3, ink, 0.14) : pal.paper3;
    const bedC = plan ? pal.paper2 : night ? mix(pal.paper3, ink, 0.06) : pal.concrete;
    const partC = plan ? pal.paper2 : night ? mix(pal.paper3, ink, 0.5) : mix(pal.concrete, pal.paper, 0.35);
    const mSlab = flat(slabC), mLow = flat(lowC), mBed = flat(bedC), mPart = flat(partC), mInk = flat(ink), mTactile = flat('#d9a21b'), mLine = col.map(flat);
    const root = new THREE.Group();
    const w: World = { root, route: new THREE.Group(), curve: [], cum: [], marks: [], zones: [], ribbons: [], belts: [], leaves: [], you: new THREE.Group(), solids: [], names: [] };
    const lamps: { p: THREE.Vector3; floor: number; r: number }[] = [];
    /** A colour from daylight, as it looks now. */
    const tint = (c: THREE.ColorRepresentation) => (night ? mix(new THREE.Color(c), new THREE.Color('#1b2a4c'), 0.42) : new THREE.Color(c));

    const dress = (m: Std): THREE.Material => {
      const see = m.opacity < 1;
      if (plan) {
        const c = m.name === 'yellow' ? cssColour('--line-2b') : m.name === 'rubber' || m.name === 'dark' ? mix(pal.paper3, ink, 0.55) : see ? pal.paper2 : m.name === 'tread' ? pal.paper3 : pal.paper;
        return new THREE.MeshBasicMaterial({ color: c, transparent: see, opacity: see ? 0.35 : 1, depthWrite: !see, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      }
      const c = m.clone();
      c.side = THREE.DoubleSide;
      c.depthWrite = !see;
      c.envMap = mirror; // only these parts mirror the room, so the flat floors keep the paper's colours
      c.envMapIntensity = night ? 0.5 : 0.7;
      if (night && m.name === 'lamp') { c.emissive.copy(c.color); c.emissiveIntensity = 1.5; }
      return c;
    };
    const coat = (m: Std, colour: THREE.Color): THREE.Material => {
      if (m.name === 'front') return plan
        ? new THREE.MeshBasicMaterial({ map: front.paint(colour), side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({ map: front.paint(colour), emissive: '#ffffff', emissiveMap: front.lamps(), emissiveIntensity: 1.2, roughness: 0.22, envMap: mirror, envMapIntensity: 0.6, side: THREE.DoubleSide });
      if (plan) {
        const c = m.name === 'livery' ? colour : m.name === 'dark' ? mix(pal.paper3, ink, 0.6) : m.name === 'pane' ? mix(pal.paper3, ink, 0.3) : m.name === 'roof' || m.name === 'blue' ? pal.paper3 : pal.paper;
        return new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      }
      const c = dress(m) as Std;
      if (m.name === 'livery') { c.color.copy(colour).multiplyScalar(0.8); c.envMapIntensity = 0.25; }
      if (m.name === 'lit') { c.emissive.copy(c.color); c.emissiveIntensity = night ? 1.4 : 0.6; }
      if (m.name === 'lining' && night) { c.emissive.set('#ffe2b8'); c.emissiveIntensity = 0.35; }
      return c;
    };

    // Kit parts are placed first and then joined: one mesh for each material.
    const placed = new Map<Std, THREE.BufferGeometry[]>();
    const guides: THREE.Vector3[] = [];
    const named = new Set<number>();
    const putAt = (name: string, m: THREE.Matrix4) => { for (const p of kit[name]) placed.set(p.m, [...(placed.get(p.m) ?? []), p.g.clone().applyMatrix4(m)]); };
    const walked = keepFree(mo);
    const { offRoute, deckAt } = floorPlan(walked, mo);

    for (const b of S.buildings) {
      const M = place(b), g = new THREE.Group(), colour = col[b.line];
      g.applyMatrix4(M);
      const put = (name: string, x: number, y: number, z: number, turn = 0, sx = 1, k = 1) => putAt(name, M.clone().multiply(new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(sx * k, k, k)).setPosition(x, y, z)));
      const slab = (x0: number, x1: number, z0: number, z1: number, y: number, m: THREE.Material, line?: THREE.Color) => {
        if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
        const s = box(x1 - x0, SLAB, z1 - z0, m, (x0 + x1) / 2, y - SLAB / 2, (z0 + z1) / 2);
        s.userData.line = line;
        g.add(s);
      };
      const trim = (m: THREE.Mesh) => { m.userData.skip = true; g.add(m); };

      for (const p of b.platforms) {
        const y = Y(p.level, mo), [x0, x1] = p.x, [z0, z1] = p.z;
        if (p.doors) {
          const { z, first, count, open } = p.doors, at = Array.from({ length: count }, (_, i) => first + i * 5.4);
          at.forEach((x, i) => {
            put('psd_door', x, y, z);
            const gap = (at[i + 1] ?? x1 + 2) - 4 - x;
            if (gap > 0.05) put('psd_fill', x + 2, y, z, 0, gap);
          });
          if (first - 2 - x0 > 0.05) put('psd_fill', x0, y, z, 0, first - 2 - x0);
          for (const part of kit.psd_leaf) {
            const mesh = new THREE.InstancedMesh(part.g, dress(part.m), count * 2);
            w.leaves.push({ mesh, base: M, at, y, z, half: 0.46, slide: 0.84, open, line: b.line });
            root.add(mesh);
          }
        }
        if (p.hole) {
          const [a, c, d, e] = p.hole;
          slab(x0, a, z0, z1, y, mSlab); slab(c, x1, z0, z1, y, mSlab); slab(a, c, z0, d, y, mSlab); slab(a, c, e, z1, y, mSlab);
          const n = Math.max(1, Math.round((c - a) / 2.2));
          for (const z of [d, e]) for (let i = 0; i < n; i++) put('rail', a + (i * (c - a)) / n, y, z, 0, (c - a) / n);
          // The closed end of the opening is the end away from the top of the stair.
          const top = b.stairs.find((s) => s.to === p.level && s.at[1] > d && s.at[1] < e);
          put('rail', top && top.dir > 0 ? a : c, y, d, -Math.PI / 2, e - d);
          if (plan) for (const x of [a, c]) for (const z of [d, e]) {
            const lo = top ? Y(top.from, mo) : y, rise = top ? level.get(top.to)!.y - level.get(top.from)!.y : 0;
            const high = top && (top.dir > 0 ? x === c : x === a);
            guides.push(new THREE.Vector3(x, high ? lo + rise + 1.1 : lo, z).applyMatrix4(M), new THREE.Vector3(x, y - SLAB, z).applyMatrix4(M));
          }
        } else slab(x0, x1, z0, z1, y, mSlab, colour);
        // The cut face and the platform edges carry the line's colour.
        trim(box(0.5, SLAB + 0.02, z1 - z0, mLine[b.line], x1 + 0.2, y - SLAB / 2, (z0 + z1) / 2));
        for (const z of [z0 + 0.35, z1 - 0.35]) trim(box(x1 - x0, 0.06, 0.3, mLine[b.line], (x0 + x1) / 2, y + 0.03, z));
        // The yellow tactile strip, one step in from each edge.
        if (!plan) for (const z of [z0 + 0.95, z1 - 0.95]) for (const [a, c] of p.hole && z > p.hole[2] - 0.2 && z < p.hole[3] + 0.2 ? [[x0, p.hole[0]], [p.hole[1], x1]] : [[x0, x1]]) { const s = box(c - a, 0.02, 0.32, mTactile, (a + c) / 2, y + 0.012, z); s.userData.noEdge = true; trim(s); }
        if (!named.has(b.line)) {
          named.add(b.line);
          const zs = b.platforms.flatMap((k) => k.z);
          w.names.push({ line: { name: data.lines[b.line].name, sub: b.built ? data.lines[b.line].sub : `${data.lines[b.line].sub}, not open yet` }, p: new THREE.Vector3(x0 + 7, y + (b.roofs.length ? 10 : 3.5), (Math.min(...zs) + Math.max(...zs)) / 2).applyMatrix4(M) });
        }
      }
      for (const t of b.tracks) {
        const y = Y(t.level, mo), [x0, x1] = t.x, mid = (x0 + x1) / 2;
        g.add(box(x1 - x0, 0.5, 4, mBed, mid, y - 1.45, t.z));
        for (const d of [-0.72, 0.72]) trim(box(x1 - x0, 0.14, 0.12, mInk, mid, y - 1.15, t.z + d));
        if (t.train === undefined) continue;
        const at = (dx: number) => M.clone().multiply(new THREE.Matrix4().setPosition(t.train! + dx, y - RAIL, t.z));
        for (const [name, m] of [['car_mid', at(0)], ['car_head', at(21.6)], ['cab_front', at(21.6)]] as const) for (const part of kit[name]) {
          const mesh = new THREE.Mesh(part.g, coat(part.m, colour));
          mesh.applyMatrix4(m);
          root.add(mesh);
          if (plan && ['livery', 'blue', 'silver', 'roof', 'pane', 'front'].includes(part.m.name)) {
            const e = new THREE.LineSegments(new THREE.EdgesGeometry(part.g, 40), new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.4 }));
            e.applyMatrix4(m);
            root.add(e);
          }
        }
        const print = stripPicture(hexOf(cssColour(lines[b.line].on)));
        for (const side of [1, -1]) for (const x of [5.4, 16.2, 27, 37.8]) {
          const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 0.26), new THREE.MeshLambertMaterial({ map: print, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
          strip.position.set(t.train + x, y - RAIL + STRIP[0], t.z + side * STRIP[1]);
          if (side < 0) strip.rotation.y = Math.PI;
          strip.applyMatrix4(M);
          root.add(strip);
        }
        const doors = Array.from({ length: 8 }, (_, i) => t.train! + 2.7 + i * 5.4);
        for (const part of kit.leaf) for (const side of [1, -1]) {
          const mesh = new THREE.InstancedMesh(part.g, coat(part.m, colour), 16);
          w.leaves.push({ mesh, base: M, at: doors, y: y - RAIL, z: t.z + side * 1.555, half: 0.35, slide: 0.66, open: side === t.side && t.open !== undefined ? t.open : NaN, line: b.line });
          root.add(mesh);
        }
      }
      // A planned station gets the same roof as an open one, at its far end.
      for (const r of b.built ? b.roofs : [{ level: b.platforms[0].level, x: [b.platforms[0].x[0], b.platforms[0].x[0] + 12] as [number, number], z: [-9.5, 9.5] as [number, number] }]) {
        const y = Y(r.level, mo), [x0, x1] = r.x, [z0, z1] = r.z, mid = (z0 + z1) / 2, half = (z1 - z0) / 2;
        for (const s of [-1, 1]) {
          const m = box(x1 - x0, 0.35, Math.hypot(half, 1.6), mLine[b.line], (x0 + x1) / 2, y + 7.3, mid + (s * half) / 2);
          m.rotation.x = s * Math.atan2(1.6, half);
          g.add(m);
        }
        for (const x of [x0 + 1, x1 - 0.6]) for (const z of [z0 + 1.2, z1 - 1.2]) g.add(box(0.4, 6.6, 0.4, mPart, x, y + 3.3, z));
      }
      for (const c of b.floors) slab(c.x[0], c.x[1], c.z[0], c.z[1], Y(c.level, mo), mLow);
      for (const k of b.gates) for (let z = k.z[0] + 0.8; z < k.z[1]; z += 1.7) g.add(box(1.7, 1.1, 0.4, mPart, k.x, Y(k.level, mo) + 0.55, z));
      for (const s of b.stairs) {
        const y = Y(s.from, mo), k = (level.get(s.to)!.y - level.get(s.from)!.y) / RISE, turn = s.dir < 0 ? Math.PI : 0;
        put(s.kind === 'escalator' ? 'esc_body' : 'stairs', s.at[0], y, s.at[1], turn, 1, k);
        if (s.kind !== 'escalator') continue;
        const base = M.clone().multiply(new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(k, k, k)).setPosition(s.at[0], y, s.at[1]));
        for (const part of kit.esc_step) {
          const mesh = new THREE.InstancedMesh(part.g, dress(part.m), STEPS);
          mesh.frustumCulled = false;
          w.belts.push({ mesh, base, run: s.run ?? 1 });
          root.add(mesh);
        }
      }
      if (!plan) for (const [x, z, top] of b.pillars) {
        const h = Y(top, mo) - SLAB;
        g.add(box(1.6, h, 1.6, mPart, x, h / 2, z));
        g.add(box(1.8, 1, 9, mPart, x, h - 0.5, z));
      }
      for (const n of b.numbers) {
        const h = plan ? 4.6 : 3.4, p = new THREE.Vector3(n.at[0], Y(n.level, mo), n.at[1]).applyMatrix4(M);
        const s = sign(n.n, hexOf(colour), hexOf(cssColour(lines[b.line].on)), plan ? 3.1 : 1.7);
        s.position.copy(p).setY(p.y + h);
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.14, h - 1, 0.14), new THREE.MeshBasicMaterial({ color: ink }));
        pole.position.copy(p).setY(p.y + (h - 1) / 2);
        root.add(s, pole);
      }
      if (!plan) furnish(b, M, g, trim, offRoute, deckAt, w, lamps, hexOf(colour), putAt, tint);
      root.add(bake(g, plan, ink, plan ? 1 : night ? 0.16 : 0.22, !plan));
    }

    // ---------- bridges, shared floors, the street ----------
    const spans = new THREE.Group();
    for (const l of S.links) l.points.slice(1).forEach((p, i) => {
      const q = l.points[i], a = new THREE.Vector3(q[0], Y(q[2], mo), q[1]), b = new THREE.Vector3(p[0], Y(p[2], mo), p[1]);
      const dir = b.clone().sub(a).normalize(), steep = Math.abs(dir.y) > 0.3;
      if (i && !steep) a.addScaledVector(dir, l.width / 2); // the first deck owns the corner
      if (i < l.points.length - 2) b.addScaledVector(dir, l.width / 2);
      const len = a.distanceTo(b), seg = new THREE.Group(), side = new THREE.Vector3().crossVectors(dir, UP).normalize();
      if (steep) {
        // Stairs to the street, one box for each step.
        const rise = Math.abs(b.y - a.y), n = Math.round(rise / 0.19), low = a.y < b.y ? a : b, high = low === a ? b : a, way = high.clone().sub(low).setY(0).normalize();
        const run = Math.hypot(high.x - low.x, high.z - low.z), turn = Math.atan2(-way.z, way.x);
        for (let k = 0; k < n; k++) {
          const h = (rise / n) * (k + 1), c = low.clone().addScaledVector(way, (run / n) * (k + 0.5)), s = box(run / n + 0.02, 0.34, l.width - 0.3, k % 2 ? mSlab : mLow, c.x, low.y + h - 0.17, c.z);
          s.rotation.y = turn; s.userData.noEdge = true; spans.add(s);
        }
        for (const e of [-1, 1]) for (const [y, h] of [[0.98, 0.1], [0.3, 0.75]] as const) {
          const r = box(len, h, 0.1, mPart), mid = a.clone().lerp(b, 0.5).addScaledVector(side, (e * l.width) / 2).add(new THREE.Vector3(0, y, 0));
          r.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, new THREE.Vector3().crossVectors(side, dir).normalize(), side)); r.position.copy(mid); spans.add(r);
        }
        return;
      }
      seg.position.copy(a).lerp(b, 0.5);
      seg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, new THREE.Vector3().crossVectors(side, dir).normalize(), side));
      seg.add(box(len, 0.6, l.width, mLow, 0, -0.3, 0));
      if (l.kind === 'footbridge' && plan) for (const e of [-1, 1]) seg.add(box(len, 1.1, 0.12, mPart, 0, 0.55, (e * l.width) / 2));
      spans.add(seg);
      if (plan) return;
      // On the walk: glass railings where nothing else joins, a steel frame over the way, and lamps on the posts.
      const n = Math.max(1, Math.round(len / 2.2)), turn = Math.atan2(-dir.z, dir.x), own = `${S.links.indexOf(l)}.${i}`;
      for (const e of [-1, 1]) for (let k = 0; k < n; k++) {
        const c = a.clone().addScaledVector(dir, (len / n) * k).addScaledVector(side, (e * (l.width - 0.1)) / 2), m = c.clone().addScaledVector(dir, len / n / 2).addScaledVector(side, e * 0.2);
        if (deckAt(m, own)) continue;
        putAt('rail', new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(len / n, 1, 1)).setPosition(c));
        seg.add(box(len / n, 0.34, 0.14, mLine[0], -len / 2 + (len / n) * (k + 0.5), -0.24, (e * (l.width + 0.1)) / 2));
      }
      const posts = Math.floor(len / 7);
      for (let k = 0; k < posts; k++) {
        const x = -len / 2 + (len / posts) * (k + 0.5), foot = seg.position.clone().addScaledVector(dir, x);
        const both = [-1, 1].every((e) => !deckAt(foot.clone().addScaledVector(side, e * (l.width / 2 + 0.2)), own));
        if (!both || l.kind !== 'footbridge') continue;
        for (const e of [-1, 1]) seg.add(box(0.16, 5.6, 0.16, mPart, x, 2.6, e * (l.width / 2 + 0.06)));
        seg.add(box(0.2, 0.2, l.width + 0.3, mPart, x, 5.4, 0));
        const e = k % 2 ? 1 : -1, z = e * (l.width / 2 - 0.12);
        seg.add(box(0.14, 0.34, 0.14, flat('#fff3d2'), x, 2.9, z));
        lamps.push({ p: foot.clone().addScaledVector(side, z).setY(foot.y + 2.9), floor: foot.y, r: 2.4 });
        if (foot.y > 5) spans.add(k % 2 ? box(1.1, foot.y - 0.6, 1.1, mPart, foot.x, (foot.y - 0.6) / 2, foot.z) : new THREE.Group());
      }
    });
    if (spans.children.length) root.add(bake(spans, plan, ink, plan ? 1 : night ? 0.16 : 0.22, !plan));
    const land = new THREE.Group(), green: THREE.Vector3[] = [];
    for (const s of S.ground ?? []) w.names.push({ line: { name: level.get(s.level)!.name, sub: '' }, p: new THREE.Vector3(s.x[1] - 8, Y(s.level, mo) + 0.5, s.z[1] - 5) });
    for (const s of S.ground ?? []) land.add(box(s.x[1] - s.x[0], SLAB, s.z[1] - s.z[0], plan ? mBed : flat(night ? mix(pal.paper2, pal.paper3, 0.6) : pal.paper2), (s.x[0] + s.x[1]) / 2, Y(s.level, mo) - SLAB / 2, (s.z[0] + s.z[1]) / 2));
    if (!plan) for (const r of S.roads) {
      const lx = r.x[1] - r.x[0], lz = r.z[1] - r.z[0], cx = (r.x[0] + r.x[1]) / 2, cz = (r.z[0] + r.z[1]) / 2, along = lx > lz;
      const add = (m: THREE.Mesh) => { m.userData.noEdge = true; land.add(m); };
      add(box(lx, 0.1, lz, flat(night ? mix(pal.paper2, pal.paper3, 0.5) : pal.paper2), cx, 0, cz));
      const mark = flat(night ? mix(pal.ink3, pal.paper2, 0.4) : pal.paper), kerb = flat(tint('#b9b1a2')), out = (along ? lz : lx) / 2;
      for (let d = 4; d < (along ? lx : lz); d += 9) add(along ? box(4, 0.05, 0.35, mark, r.x[0] + d, 0.1, cz) : box(0.35, 0.05, 4, mark, cx, 0.1, r.z[0] + d));
      // The pavements, with trees and street lamps where nothing stands or hangs.
      for (const s of [-1, 1]) {
        add(along ? box(lx, 0.26, 2.6, kerb, cx, 0.03, cz + s * (out + 1.3)) : box(2.6, 0.26, lz, kerb, cx + s * (out + 1.3), 0.03, cz));
        for (let d = 5, i = 0; d < (along ? lx : lz) - 4; d += 8, i++) {
          const p = along ? new THREE.Vector3(r.x[0] + d, 0.15, cz + s * (out + 1.5)) : new THREE.Vector3(cx + s * (out + 1.5), 0.15, r.z[0] + d);
          if (S.roads.some((o) => o !== r && p.x > o.x[0] - 1 && p.x < o.x[1] + 1 && p.z > o.z[0] - 1 && p.z < o.z[1] + 1) || deckAt(p, '', 12)) continue;
          if (i % 3 === 1) {
            land.add(box(0.16, 6.4, 0.16, mPart, p.x, 3.2, p.z));
            const reach = along ? new THREE.Vector3(0, 0, -s * 1.6) : new THREE.Vector3(-s * 1.6, 0, 0), h = p.clone().add(reach);
            land.add(along ? box(0.14, 0.12, 1.8, mPart, p.x, 6.4, p.z - s * 0.8) : box(1.8, 0.12, 0.14, mPart, p.x - s * 0.8, 6.4, p.z));
            lamps.push({ p: h.clone().setY(6.3), floor: 0.1, r: 4.6 });
          } else green.push(p);
        }
      }
    }
    if (land.children.length) root.add(bake(land, plan, ink, plan ? 1 : 0.2));
    if (!plan) {
      if (!S.ground) {
        root.add(city(pal, night));
        const earth = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: night ? '#111c33' : '#d3ccb8' }));
        earth.position.y = -0.2;
        root.add(earth);
      } else for (const s of S.ground) for (let x = s.x[0] + 3, i = 0; x < s.x[1] - 2; x += 6.5, i++) { const p = new THREE.Vector3(x, Y(s.level, mo), s.z[1] - 2); if (offRoute(p) > 3.4 && !deckAt(p, '', 5)) { if (i % 3 === 1) { lamps.push({ p: p.clone().setY(p.y + 3.6), floor: p.y, r: 3.4 }); root.add(box(0.14, 3.6, 0.14, mPart, p.x, p.y + 1.8, p.z)); } else green.push(p); } }
      const wood = trees(green, tint);
      if (wood) root.add(wood);
      const cars = traffic(S.roads, tint, night);
      if (cars) { cars.update(0); root.add(cars.group); w.cars = cars; }
      if (night) root.add(lampLight(lamps));
      w.sky = sky(night);
      root.add(w.sky);
    }

    for (const [m, gs] of placed) {
      const g = mergeGeometries(gs);
      root.add(new THREE.Mesh(g, dress(m)));
      if (plan && m.name !== 'dark') root.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 40), new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.55 })));
    }
    if (guides.length) {
      const g = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(guides), new THREE.LineDashedMaterial({ color: ink, dashSize: 0.9, gapSize: 0.7 }));
      g.computeLineDistances();
      root.add(g);
    }
    const sig = new THREE.MeshBasicMaterial({ color: cssColour('--signal'), transparent: true, fog: false }), k = plan ? 1.5 : 1;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34 * k, 0.75 * k, 4, 10), sig), head = new THREE.Mesh(new THREE.SphereGeometry(0.27 * k, 12, 10), sig);
    body.position.y = 0.95 * k; head.position.y = 1.95 * k;
    body.renderOrder = head.renderOrder = 4;
    w.you.add(body, head);
    root.add(w.you);
    scene.add(root);
    buildRoute(w, mo);
    if (people) populate(w, mo);
    return w;
  }

  /** Every way, with the place where the camera waits. Nothing may stand there. */
  function keepFree(mo: Mode): THREE.Vector3[][] {
    return data.ways.map((r) => {
      const way = r.steps.flatMap((s) => line3(s.path, mo));
      // At a train door the camera waits on the platform behind the walker: that place stays free too.
      if (r.steps[0].go === 'off') { const door = way[1], on = way.find((q, i) => i > 1 && q.distanceTo(door) > 0.5)!; way.unshift(door.clone().add(door.clone().sub(on).setY(0).setLength(10)), door.clone()); }
      return way;
    });
  }

  /** Where the reader walks, and what lies where: used to keep furniture, railings and trees out of the way. */
  function floorPlan(walked: THREE.Vector3[][], mo: Mode) {
    const seg = new THREE.Line3(), near = new THREE.Vector3();
    const offRoute = (p: THREE.Vector3) => Math.min(...walked.flatMap((r) => r.slice(1).map((q, i) => { seg.set(r[i], q).closestPointToPoint(p, true, near); return Math.abs(near.y - p.y) < 3 ? near.distanceTo(p) : 99; })));
    const rects = S.buildings.flatMap((b, bi) => { const inv = place(b).invert(); return [...b.floors, ...b.platforms].map((f, fi) => ({ id: `b${bi}.${b.floors.length > fi ? 'f' : 'p'}${fi}`, inv, x: f.x, z: f.z, y: Y(f.level, mo) })); });
    const decks = S.links.flatMap((l, li) => l.points.slice(1).map((p, i) => ({ id: `${li}.${i}`, a: new THREE.Vector3(l.points[i][0], Y(l.points[i][2], mo), l.points[i][1]), b: new THREE.Vector3(p[0], Y(p[2], mo), p[1]), half: l.width / 2 })));
    const v = new THREE.Vector3();
    /** Is there a floor or a bridge at this point? `above` also counts what hangs up to that many metres higher. */
    const deckAt = (p: THREE.Vector3, own: string, above = 1) => rects.some((r) => { if (r.id === own || r.y < p.y - 1 || r.y > p.y + above) return false; v.copy(p).applyMatrix4(r.inv); return v.x > r.x[0] && v.x < r.x[1] && v.z > r.z[0] && v.z < r.z[1]; })
      || decks.some((d) => { if (d.id === own) return false; seg.set(d.a, d.b).closestPointToPoint(p, true, near); const h = near.y - p.y; return h > -1 && h < above && Math.hypot(near.x - p.x, near.z - p.z) < d.half - 0.05; });
    return { offRoute, deckAt };
  }

  /** Benches, bins, plants, machines, a stall, lamps and railings. The way, the stairs, the gates and the doors stay free. */
  function furnish(b: SceneData['buildings'][number], M: THREE.Matrix4, g: THREE.Group, trim: (m: THREE.Mesh) => void, offRoute: (p: THREE.Vector3) => number, deckAt: (p: THREE.Vector3, own: string, above?: number) => boolean, w: World, lamps: { p: THREE.Vector3; floor: number; r: number }[], line: string, putAt: (name: string, m: THREE.Matrix4) => void, tint: (c: THREE.ColorRepresentation) => THREE.Color) {
    const bi = S.buildings.indexOf(b), paint = new Map<string, THREE.Material>(), mat = (c: string) => { let m = paint.get(c); if (!m) paint.set(c, (m = flat(c === '#fff3d2' ? c : tint(c)))); return m; };
    const spot = (f: { level: string; x: [number, number]; z: [number, number]; hole?: [number, number, number, number]; doors?: { z: number } }, x: number, z: number, r: number, edge: number) => {
      if (x - r < f.x[0] || x + r > f.x[1] || z - edge < f.z[0] || z + edge > f.z[1]) return null;
      if (f.hole && x + r > f.hole[0] - 1 && x - r < f.hole[1] + 1 && z + r > f.hole[2] - 0.4 && z - r < f.hole[3] + 0.4) return null;
      if (f.doors && Math.abs(z - f.doors.z) < 2 + edge / 2) return null;
      if (b.stairs.some((s) => (s.from === f.level || s.to === f.level) && Math.abs(z - s.at[1]) < 1.2 + r && (x - s.at[0]) * s.dir > -3 - r && (x - s.at[0]) * s.dir < RUN + 2.5 + r)) return null;
      if (b.pillars.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.3 + r) || b.gates.some((k) => k.level === f.level && Math.abs(k.x - x) < 2 + r) || b.numbers.some((n) => n.level === f.level && Math.hypot(n.at[0] - x, n.at[1] - z) < 1 + r)) return null;
      const p = new THREE.Vector3(x, Y(f.level, 'walk'), z).applyMatrix4(M);
      return offRoute(p) < r + 1.15 || w.solids.some((s) => Math.abs(s.p.y - p.y) < 2 && s.p.distanceTo(p) < s.r + r + 0.5) ? null : p;
    };
    const set = (kind: string, x: number, z: number, p: THREE.Vector3, turn: number) => {
      const it = ITEMS[kind], h = new THREE.Group();
      h.position.set(x, Y0(p), z); h.rotation.y = turn;
      it.make((ww, hh, dd, c, dx, dy, dz) => { const m = box(ww, hh, dd, mat(c), dx, dy, dz); m.userData.noEdge = ww * hh * dd < 0.05; h.add(m); }, line);
      g.add(h);
      w.solids.push({ p, r: it.r });
      for (const y of it.lamp ?? []) lamps.push({ p: p.clone().setY(p.y + y), floor: p.y, r: kind === 'stall' ? 2.6 : 3.3 });
    };
    const Y0 = (p: THREE.Vector3) => p.y; // buildings only turn and move sideways, so the height is the same in both
    /** The first free spot nearest to where the item should stand. */
    const find = (f: Parameters<typeof spot>[0], kind: string, x: number, lanes: number[], turn: (z: number) => number, reach = 3) => {
      const r = ITEMS[kind].r;
      for (let d = 0; d <= reach; d += 0.6) for (const e of d ? [d, -d] : [0]) for (const z of lanes) { const p = spot(f, x + e, z, r, kind === 'lamp' ? 0.5 : 0.7); if (p) { set(kind, x + e, z, p, turn(z)); return; } }
    };
    for (const p of b.platforms) {
      const mid = (p.z[0] + p.z[1]) / 2, wide = p.z[1] - p.z[0], lanes = wide > 7 ? [mid, mid + 1.6, mid - 1.6] : [mid, mid + 0.7, mid - 0.7], [x0, x1] = p.x;
      // The name of the station, once on each platform, near the reader's way.
      const words = nameOf(b.line);
      for (const x of [0.5, 0.36, 0.64, 0.22, 0.78, 0.12, 0.88].map((k) => x0 + (x1 - x0) * k)) { let hit = false; for (const z of lanes) { const q = spot(p, x, z, 1.7, 0.6); if (!q) continue; const h = nameBoard(words, line, hexOf(cssColour(lines[b.line].on))); h.applyMatrix4(M.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2 - (z > mid ? 0.0 : 0)).setPosition(x, q.y, z))); w.root.add(h); w.solids.push({ p: q, r: 1.6 }); hit = true; break; } if (hit) break; }
      for (let x = x0 + 4, i = 0; x < x1 - 2; x += 5.2, i++) find(p, ['lamp', 'bench', 'plant', 'lamp', 'bins', 'bench'][i % 6], x, lanes, (z) => (z >= mid ? 0 : Math.PI), 2);
      // The end of a platform has a railing.
      for (const x of [x0 + 0.1, x1 - 0.1]) { const n = Math.floor((wide - 1.4) / 1.7), k = (wide - 1.4) / n; for (let i = 0; i < n; i++) { const c = new THREE.Vector3(x, Y(p.level, 'walk'), p.z[0] + 0.7 + k * (i + 0.5)).applyMatrix4(M); if (offRoute(c) > 1.4) putAt('rail', M.clone().multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2).scale(new THREE.Vector3(k, 1, 1)).setPosition(x, Y(p.level, 'walk'), p.z[0] + 0.7 + k * i))); } }
    }
    for (const [fi, f] of b.floors.entries()) {
      const y = Y(f.level, 'walk'), [x0, x1] = f.x, [z0, z1] = f.z, own = `b${bi}.f${fi}`;
      // Railings around the hall, open where a bridge, a stair or the way goes through.
      for (const [ax, az, len, turn] of [[x0, z0 + 0.12, x1 - x0, 0], [x0, z1 - 0.12, x1 - x0, 0], [x0 + 0.12, z0, z1 - z0, -Math.PI / 2], [x1 - 0.12, z0, z1 - z0, -Math.PI / 2]] as const) {
        const n = Math.max(1, Math.round(len / 2.2)), k = len / n, dx = turn ? 0 : 1, dz = turn ? 1 : 0, nx = turn ? Math.sign(ax - (x0 + x1) / 2) : 0, nz = turn ? 0 : Math.sign(az - (z0 + z1) / 2);
        for (let i = 0; i < n; i++) {
          const cx = ax + dx * k * (i + 0.5), cz = az + dz * k * (i + 0.5), c = new THREE.Vector3(cx, y, cz).applyMatrix4(M), o = new THREE.Vector3(cx + nx * 0.5, y, cz + nz * 0.5).applyMatrix4(M);
          if (offRoute(c) < 1.9 || deckAt(o, own) || b.stairs.some((s) => (s.from === f.level || s.to === f.level) && Math.abs(cz - s.at[1]) < 1.6 && Math.min(Math.abs(cx - s.at[0]), Math.abs(cx - s.at[0] - s.dir * RUN)) < 1.6)) continue;
          putAt('rail', M.clone().multiply(new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(k, 1, 1)).setPosition(ax + dx * k * i, y, az + dz * k * i)));
        }
      }
      const wall = [z0 + 1.6, z1 - 1.6], mid = (z0 + z1) / 2, face = (z: number) => (z > mid ? Math.PI : 0), along = x1 - x0 > 20;
      if (along) { find(f, 'tickets', x0 + (x1 - x0) * 0.3, wall, face, 12); find(f, 'stall', x0 + (x1 - x0) * 0.68, wall, face, 14); }
      for (let x = x0 + 3, i = 0; x < x1 - 2; x += along ? 5.4 : 4.4, i++) { find(f, ['lamp', 'plant', 'bench', 'lamp', 'bins'][i % 5], x, [wall[0], z0 + 3, wall[1]], face, 2); find(f, ['bench', 'lamp', 'plant', 'bins', 'lamp'][i % 5], x, [wall[1], z1 - 3, mid], face, 2); }
    }
    void trim;
  }
  const nameOf = (i: number) => { const s = data.lines[i].sub; return s.includes(', ') ? s.split(', ').pop()! : !s || /^Lines? /.test(s) ? data.place : s; };

  /** Plain blocks around the station, pale like a print from behind. They stand for "a city", not for real buildings. */
  function city(pal: Palette, night: boolean): THREE.Mesh {
    const all = new THREE.Box3(), keep: THREE.Box3[] = [];
    const rect = (x0: number, x1: number, z0: number, z1: number, M?: THREE.Matrix4) => { const b = new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 1, z1)); if (M) b.applyMatrix4(M); all.union(b); keep.push(b.expandByVector(new THREE.Vector3(9, 99, 9))); };
    for (const b of S.buildings) { const M = place(b); for (const f of [...b.tracks.map((t) => ({ x: [t.x[0] - 60, t.x[1] + 60], z: [t.z, t.z] })), ...b.platforms, ...b.floors]) rect(f.x[0], f.x[1], f.z[0], f.z[1], M); }
    for (const l of S.links) l.points.slice(1).forEach((p, i) => { const q = l.points[i]; rect(Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])); });
    for (const r of S.roads) keep.push(new THREE.Box3(new THREE.Vector3(r.x[0] - 80, -99, r.z[0] - 3), new THREE.Vector3(r.x[1] + 80, 99, r.z[1] + 3)));
    const g: THREE.BufferGeometry[] = [], spot = new THREE.Box3();
    for (let x = all.min.x - 60, i = 0; x < all.max.x + 60; x += 17) for (let z = all.min.z - 60; z < all.max.z + 60; z += 17, i++) {
      const w = 9 + luck(i) * 5, d = 9 + luck(i + 0.3) * 5, h = 5 + luck(i + 0.6) ** 2 * 30;
      spot.min.set(x - w / 2, 0, z - d / 2); spot.max.set(x + w / 2, h, z + d / 2);
      if (luck(i + 0.9) < 0.25 || keep.some((k) => k.intersectsBox(spot))) continue;
      // Painted walls, as on any Mumbai street: cream, ochre, brick and pale green, all a little faded.
      const block = new THREE.BoxGeometry(w, h, d).translate(x, h / 2, z), paint = new THREE.Color(['#e6d7b8', '#d9bd92', '#cfa58c', '#b9c4b0', '#c9ced2', '#e2cfc0'][Math.floor(luck(i + 0.7) * 6)]).lerp(new THREE.Color('#dfe2dc'), 0.25);
      if (night) paint.lerp(new THREE.Color('#1b2a4c'), 0.8);
      block.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: block.attributes.position.count }, () => paint.toArray()).flat(), 3));
      g.push(block);
    }
    const m = new THREE.MeshBasicMaterial({ vertexColors: true });
    m.onBeforeCompile = (s) => {
      s.uniforms.uPane = { value: night ? mix(pal.paper3, new THREE.Color('#ffcf7a'), 0.62) : new THREE.Color('#74879a') };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying vec3 vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position; vFace = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPane; varying vec3 vSpot; varying vec3 vFace;').replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= 1.0 - 0.16 * abs(vFace.x) + 0.03 * vFace.y;
        vec2 wq = vec2((abs(vFace.x) > 0.5 ? vSpot.z : vSpot.x) / 2.4, vSpot.y / 3.1), wa = fwidth(wq) + 0.001, we = abs(fract(wq) - 0.5);
        vec2 wp = 1.0 - smoothstep(vec2(0.24, 0.22) - wa, vec2(0.24, 0.22) + wa, we);
        float lit = ${night ? 'step(0.62, fract(sin(dot(floor(wq), vec2(41.3, 289.1))) * 43758.5))' : '1.0'};
        diffuseColor.rgb = mix(diffuseColor.rgb, uPane, wp.x * wp.y * lit * step(abs(vFace.y), 0.5));`);
    };
    return new THREE.Mesh(g.length ? mergeGeometries(g) : new THREE.BufferGeometry(), m);
  }

  // ---------- people, posters and small surprises ----------
  const eggs: { kind: string; text: string; tap(p?: { hop: number }): void }[] = [
    { kind: 'cat', text: lines.every((l) => l.state === 'open') ? 'The station cat. It never pays for a ticket.' : 'The station cat. It is first in line for opening day.', tap(p) { if (p) p.hop = 0.4; sound.meow(); } },
  ];
  if (S.buildings.some((b) => b.built && b.platforms.length)) eggs.push(
    { kind: 'dabbawala', text: 'A dabbawala, with lunch for a whole office. Please make way.', tap(p) { if (p) p.hop = 0.4; sound.clink(); } },
    { kind: 'reader', text: 'A regular reader. He has the Late City Edition.', tap(p) { if (p) p.hop = 0.4; sound.rustle(); } },
    { kind: 'child', text: 'Look, a train!', tap(p) { if (p) p.hop = 1.2; sound.giggle(); } },
    { kind: 'train', text: 'The driver says hello.', tap() { sound.horn(); } },
  );
  const found = new Set<string>(), fronts: THREE.Vector3[] = [];

  /** Fills the built stations. The route, the stairs, the gates and the doors stay free. */
  function populate(w: World, mo: Mode) {
    w.crowd?.dispose();
    const roll = dice(41), list: Passenger[] = [], V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const small = matchMedia('(max-width: 40rem)').matches;
    const routes = keepFree(mo);
    const seg = new THREE.Line3(), near = new THREE.Vector3();
    const toRoute = (p: THREE.Vector3) => Math.min(...routes.flatMap((r) => r.slice(1).map((q, i) => { seg.set(r[i], q).closestPointToPoint(p, true, near); return Math.abs(near.y - p.y) < 3 ? near.distanceTo(p) : 99; })));
    const clear = (p: THREE.Vector3, gap = 0.45) => !w.solids.some((s) => Math.abs(s.p.y - p.y) < 2 && s.p.distanceTo(p) < s.r + gap);
    const free = (p: THREE.Vector3, gap: number) => toRoute(p) > gap && clear(p) && !list.some((q) => q.path.length < 2 && q.path[0].distanceTo(p) < 0.75);
    const spots: { p: THREE.Vector3; face: number; d: number }[] = [];
    const posters: { p: THREE.Vector3; turn: number }[] = [];
    /** One poster on a floor: near the reader's way, and turned to face along it. */
    const poster = (b: SceneData['buildings'][number], f: { level: string; x: [number, number]; z: [number, number] }, ok: (x: number, z: number) => boolean) => {
      let best: { p: THREE.Vector3; d: number } | undefined;
      for (let x = f.x[0] + 2; x < f.x[1] - 1.5; x += 1.7) for (const z of [f.z[0] + 2.2, (f.z[0] + f.z[1]) / 2, f.z[1] - 2.2]) {
        const p = V(x, Y(f.level, mo), z).applyMatrix4(place(b)), d = toRoute(p);
        if (d > 2.1 && d < (best?.d ?? 99) && ok(x, z) && clear(p, 1.1) && !posters.some((q) => q.p.distanceTo(p) < 17)) best = { p, d };
      }
      if (!best) return;
      let turn = (b.turn * Math.PI) / 180, low = 1e9;
      for (const r of routes) r.slice(1).forEach((q, i) => { const k = seg.set(r[i], q).closestPointToPoint(best.p, true, near).distanceTo(best.p); if (k < low) { low = k; turn = Math.atan2(-(q.z - r[i].z), q.x - r[i].x); } });
      posters.push({ p: best.p, turn });
    };
    for (const b of S.buildings) {
      const M = place(b), turn = (b.turn * Math.PI) / 180, W3 = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(M);
      if (!b.built) continue;
      for (const p of b.platforms) {
        const y = Y(p.level, mo);
        for (let i = 0; i < (p.x[1] - p.x[0]) / 1.4; i++) {
          const x = p.x[0] + 2 + roll() * (p.x[1] - p.x[0] - 4), side = b.tracks.some((t) => t.z < p.z[0]) && (roll() < 0.5 || !b.tracks.some((t) => t.z > p.z[1])) ? -1 : 1;
          const z = side < 0 ? p.z[0] + 1.1 + roll() * 0.9 : p.z[1] - 1.1 - roll() * 0.9;
          if (p.hole && x > p.hole[0] - 3 && x < p.hole[1] + 3 && z > p.hole[2] - 0.6 && z < p.hole[3] + 0.6) continue;
          const at3 = W3(x, y, z);
          if (toRoute(at3) > 1.15) spots.push({ p: at3, face: turn + (side < 0 ? Math.PI / 2 : -Math.PI / 2) + (roll() - 0.5) * 1.6, d: toRoute(at3) });
        }
        poster(b, p, (x, z) => !(p.hole && x > p.hole[0] - 2 && x < p.hole[1] + 2) && !b.numbers.some((n) => Math.hypot(n.at[0] - x, n.at[1] - z) < 3) && !b.stairs.some((s) => s.from === p.level && Math.abs(s.at[1] - z) < 2.4 && (x - s.at[0]) * s.dir > -3 && (x - s.at[0]) * s.dir < RUN));
      }
      for (const f of b.floors) {
        const y = Y(f.level, mo), along = f.x[1] - f.x[0] > f.z[1] - f.z[0];
        poster(b, f, (x, z) => !b.stairs.some((s) => Math.abs(s.at[1] - z) < 2.4 && (x - s.at[0]) * s.dir > -3 && (x - s.at[0]) * s.dir < RUN + 1) && !b.pillars.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.5) && !b.gates.some((g) => Math.abs(g.x - x) < 3));
        // Some people stop and talk, or look at a phone.
        for (let i = 0; i < (f.x[1] - f.x[0]) / 2.5; i++) {
          const x = f.x[0] + 1.5 + roll() * (f.x[1] - f.x[0] - 3), z = f.z[0] + 1.5 + roll() * (f.z[1] - f.z[0] - 3), at3 = W3(x, y, z), d = toRoute(at3);
          if (d < 1.6 || b.stairs.some((s) => Math.abs(z - s.at[1]) < 1.8 && (x - s.at[0]) * s.dir > -3 && (x - s.at[0]) * s.dir < RUN + 2) || b.pillars.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.7) || b.gates.some((g) => Math.abs(g.x - x) < 1.6)) continue;
          spots.push({ p: at3, face: roll() * 6.28, d });
        }
        for (let i = 0, n = 0; i < 40 && n < (small ? 3 : 5); i++) {
          const lane = (along ? f.z[0] : f.x[0]) + 1 + roll() * ((along ? f.z[1] - f.z[0] : f.x[1] - f.x[0]) - 2);
          const from = (along ? f.x[0] : f.z[0]) + 1, to = (along ? f.x[1] : f.z[1]) - 1, pt = (d: number): [number, number] => (along ? [d, lane] : [lane, d]);
          let ok = true;
          for (let d = from; d <= to && ok; d += 0.7) {
            const [x, z] = pt(d);
            ok = clear(W3(x, y, z), 0.5) && !b.stairs.some((s) => (s.from === f.level || s.to === f.level) && Math.abs(z - s.at[1]) < 1.5 && (x - s.at[0]) * s.dir > -2.2 && (x - s.at[0]) * s.dir < RUN + 2)
              && !b.pillars.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.7)
              && !b.gates.some((g) => g.level === f.level && Math.abs(g.x - x) < 0.8 && Math.min(...Array.from({ length: 40 }, (_, k) => g.z[0] + 0.8 + k * 1.7).filter((c) => c < g.z[1]).map((c) => Math.abs(Math.abs(c - z) - 0.85))) > 0.45 && z > g.z[0] && z < g.z[1]);
          }
          if (!ok) continue;
          n++;
          const ends = [W3(pt(from)[0], y, pt(from)[1]), W3(pt(to)[0], y, pt(to)[1])];
          if (roll() < 0.5) ends.reverse();
          list.push({ kind: (['commuter', 'office', 'student', 'kurta', 'saree'] as const)[Math.floor(roll() * 5)], path: ends, speed: 1.05 + roll() * 0.35 });
        }
      }
      for (const s of b.stairs) {
        const y = Y(s.from, mo), k = (level.get(s.to)!.y - level.get(s.from)!.y) / RISE, up = s.kind === 'escalator' ? (s.run ?? 1) > 0 : roll() < 0.5;
        if (mo === 'plan' && level.get(s.from)!.sheet !== level.get(s.to)!.sheet) continue; // cut there: nobody walks off the edge
        const pts = [W3(s.at[0] - s.dir * 1.6, y, s.at[1])];
        for (let x = 0; x <= RUN; x += 0.5) pts.push(W3(s.at[0] + s.dir * x * k, y + stepHeight(x) * k, s.at[1]));
        pts.push(W3(s.at[0] + s.dir * (RUN * k + 1.6), y + RISE * k, s.at[1]));
        const mine = toRoute(pts[Math.floor(pts.length / 2)]) < 1;
        if (mine) continue; // the reader rides this one
        if (!up) pts.reverse();
        const len = pts.slice(1).reduce((a, q, i) => a + q.distanceTo(pts[i]), 0);
        for (let i = 0; i < 4; i++) list.push({ kind: KINDS[[0, 4, 2, 1][i]], path: pts, speed: s.kind === 'escalator' ? BELT * (Math.hypot(RUN, RISE) / RUN) : 0.62, ride: s.kind === 'escalator' ? [1.8, len - 1.8] : undefined, at: (i + roll() * 0.6) / 4 });
      }
    }
    // The special ones stand where the reader passes; the rest fill the platforms.
    spots.sort((a, b) => a.d - b.d);
    const want: Passenger['kind'][] = ['reader', 'dabbawala', 'child', 'kurta'], stand = small ? 18 : 34;
    for (const kind of want) { const s = spots.find((q) => q.d > 1.5 && free(q.p, 1.4) && !list.some((o) => o.path.length < 2 && o.kind !== 'child' && o.path[0].distanceTo(q.p) < 2.2)); if (s) list.push({ kind, path: [s.p], face: s.face }); }
    const rest = spots.map((s) => ({ s, k: roll() })).sort((a, b) => a.k - b.k);
    let n = 0;
    for (const { s } of rest) { if (n >= stand) break; if (free(s.p, 1.15)) { list.push({ kind: (['commuter', 'office', 'student', 'kurta', 'saree', 'commuter', 'student'] as const)[n % 7], path: [s.p], face: s.face }); n++; } }
    // The cat sits beside the poster, or, where nothing is built, beside the planned way.
    const r = routes[0], first = r[0].clone().lerp(r[1], 0.62), dir = r[1].clone().sub(r[0]).normalize();
    const cat = posters.find((q) => toRoute(q.p) < 30)?.p.clone().add(V(0, 0, 0)) ?? first.add(V(-dir.z * 1.9, 0, dir.x * 1.9));
    if (posters.length) cat.add(V(Math.cos(posters[0].turn) * 0.9, 0, -Math.sin(posters[0].turn) * 0.9));
    list.push({ kind: 'cat', path: [cat], face: Math.atan2(dir.z, -dir.x) });
    w.crowd = crowd(people!, list);
    const g = w.crowd.group;
    const css = lines.map((l) => hexOf(cssColour(l.css)));
    const map = posterPicture(css[0], css[1]), print = new THREE.MeshBasicMaterial({ map }), frame = new THREE.MeshLambertMaterial({ color: '#20242c' });
    for (const q of posters) {
      const h = new THREE.Group(), back = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 1.5), frame);
      back.position.y = 1.25;
      h.add(back);
      for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 2.04), print); p.position.set(s * 0.09, 1.36, 0); p.rotation.y = (s * Math.PI) / 2; h.add(p); }
      h.position.copy(q.p);
      h.rotation.y = q.turn;
      g.add(h);
    }
    w.root.add(g);
    // The reader's own figure, now as a person.
    w.you.clear();
    const me = figure(people!, cssColour('--signal'), markMap, !S.links.every((l) => l.built));
    if (mo === 'plan') me.group.scale.setScalar(1.7);
    w.you.add(me.group);
    w.pose = me.pose;
    w.crowd.update(clock, 0);
  }

  /** The arrow path and the signs of one direction. */
  function buildRoute(w: World, mo: Mode) {
    wipe(w.route);
    w.route = new THREE.Group();
    w.root.add(w.route);
    const pal = palette(), R = data.ways[way], hw = mo === 'plan' ? 1.15 : 0.75;
    w.ribbons = R.steps.map((s) => {
      const pts = line3(s.path, mo), pos: number[] = [], uv: number[] = [];
      let u = 0;
      pts.slice(1).forEach((end, i) => {
        const a = pts[i].clone(), b = end.clone(), flatLen = Math.hypot(b.x - a.x, b.z - a.z);
        if (flatLen < 0.01) return; // the gap between two sheets
        const steep = Math.abs(b.y - a.y) / flatLen > 0.2, dir = b.clone().sub(a).normalize();
        const w2 = steep ? (mo === 'walk' ? 0.17 : 0.5) : hw;
        a.y += steep ? 0.34 : 0.22; b.y += steep ? 0.34 : 0.22;
        const turnAt = (p: THREE.Vector3 | undefined, q: THREE.Vector3) => p && Math.abs(p.y - q.y) < 0.6 && Math.abs(p.clone().sub(q).setY(0).normalize().dot(dir)) < 0.5;
        if (!steep && turnAt(pts[i + 2], end)) b.addScaledVector(dir, hw);
        if (!steep && turnAt(pts[i - 1], pts[i])) a.addScaledVector(dir, hw);
        const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(w2);
        const u1 = u + a.distanceTo(b) / (w2 * 2);
        const q = [a.clone().sub(side), a.clone().add(side), b.clone().add(side), b.clone().sub(side)], t = [[u, 0], [u, 1], [u1, 1], [u1, 0]];
        for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k].toArray()); uv.push(...t[k]); }
        u = u1;
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const tex = chevrons(hexOf(pal.ink), hexOf(pal.paper), !R.checked);
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, fog: false }));
      // Seen faintly through a floor, so the way never disappears.
      const ghost = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: pal.ink, side: THREE.DoubleSide, transparent: true, opacity: 0.16, depthTest: false, fog: false }));
      mesh.renderOrder = 3; ghost.renderOrder = 2;
      w.route.add(ghost, mesh);
      return { mesh, ghost, tex };
    });
    if (mo === 'walk') for (const b of S.buildings) for (const s of b.signs) {
      if (s.way && s.way !== R.id) continue;
      const m = sign(s.text, hexOf(cssColour(lines[b.line].css)), hexOf(cssColour(lines[b.line].on)), 1.2);
      const p = new THREE.Vector3(s.at[0], 0, s.at[1]).applyMatrix4(place(b));
      m.position.set(p.x, Y(s.level, mo) + 4.2 - (s.drop ?? 0), p.z);
      w.route.add(m);
    }
    w.curve = []; w.cum = [0]; w.marks = [0]; w.zones = [];
    R.steps.forEach((s) => {
      line3(s.path, mo).forEach((q) => {
        const last = w.curve.at(-1);
        if (last && last.distanceTo(q) < 0.01) return;
        if (last) {
          const from = w.cum.at(-1)!;
          w.cum.push(from + last.distanceTo(q));
          if (Math.abs(q.y - last.y) > 2) {
            const mid = last.clone().lerp(q, 0.5);
            const belt = S.buildings.some((b) => b.stairs.some((k) => k.kind === 'escalator' && Math.hypot(...(new THREE.Vector3(k.at[0] + (k.dir * RUN) / 2, 0, k.at[1]).applyMatrix4(place(b)).sub(mid).setY(0).toArray().filter((_, j) => j !== 1) as [number, number])) < 1.2 && Math.min(Y(k.from, mo), Y(k.to, mo)) < mid.y && Math.max(Y(k.from, mo), Y(k.to, mo)) > mid.y));
            w.zones.push({ from, to: w.cum.at(-1)!, belt });
          }
        }
        w.curve.push(q);
      });
      w.marks.push(w.cum.at(-1)!);
    });
  }
  const now = () => (worlds[mode] ??= build(mode));
  const at = (w: World, s: number) => {
    s = Math.max(0, Math.min(w.cum.at(-1)!, s));
    let i = 1;
    while (i < w.cum.length - 1 && w.cum[i] < s) i++;
    const a = w.curve[i - 1], b = w.curve[i], p = a.clone().lerp(b, (s - w.cum[i - 1]) / (w.cum[i] - w.cum[i - 1] || 1)), rise = Math.abs(b.y - a.y);
    // On a stair or an escalator the feet follow its real shape: level at both ends.
    if (rise > 2) { const low = a.y < b.y ? a : b, k = rise / RISE, run = Math.hypot(b.x - a.x, b.z - a.z); if (Math.abs(run - RUN * k) < 0.6) p.y = low.y + stepHeight((Math.hypot(p.x - low.x, p.z - low.z) / run) * RUN) * k; }
    return p;
  };

  // ---------- moving parts ----------
  const mx = new THREE.Matrix4();
  function moveParts(w: World) {
    for (const b of w.belts) {
      const len = STEPS * 0.4;
      for (let i = 0; i < STEPS; i++) {
        const x = ((((i * 0.4 + clock * BELT * b.run) % len) + len) % len) - 0.5;
        b.mesh.setMatrixAt(i, mx.makeTranslation(x, stepHeight(x), 0).premultiply(b.base));
      }
      b.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const l of w.leaves) {
      l.at.forEach((x, i) => { for (const q of [-1, 1]) l.mesh.setMatrixAt(i * 2 + (q > 0 ? 1 : 0), mx.makeTranslation(x + q * (l.half + (Math.abs(x - l.open) < 0.1 ? ajar[l.line] * l.slide : 0)), l.y, l.z).premultiply(l.base)); });
      l.mesh.instanceMatrix.needsUpdate = true;
      l.mesh.computeBoundingSphere();
    }
  }
  /** Doors open at the train the reader leaves or boards. */
  const busyHall = S.buildings.some((b) => b.built);
  let lastS = 0, stride = 0, gait = 0;
  const wantAjar = () => data.lines.map((_, i) => {
    const s = data.ways[way].steps[step];
    return s && ((s.go === 'off' && i === way) || (s.go === 'board' && i !== way)) ? 1 : 0;
  });

  // ---------- camera ----------
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -400, 800), persp = new THREE.PerspectiveCamera(50, 1, 0.3, 400);
  const HOME = S.az ?? 0.62, EL = 0.5;
  const cur = { az: HOME, zoom: 1, s: 0, half: 30, tx: 0, ty: 12, tz: 0 };
  const goal = { ...cur };
  let W = 1, H = 1;
  const haze = new THREE.Color(), hall = new THREE.Color();
  const facing = (az: number) => new THREE.Vector3(Math.sin(az) * Math.cos(EL), Math.sin(EL), Math.cos(az) * Math.cos(EL));
  /** Where a step ends. A stair or an escalator is ridden to its end, inside its own step. */
  function stopOf(w: World, i: number) {
    const s = data.ways[way].steps[i], a = w.marks[i], b = w.marks[i + 1];
    if (s.go === 'off') return Math.min(a + 7, w.zones[0]?.from ?? 1e9, w.marks[i + 2] ?? b);
    const last = w.zones.filter((z) => z.from >= a - 0.1 && z.to <= b + 0.1).at(-1);
    if (last) return Math.min(Math.max(b - 0.6, last.to), last.to + 2, w.cum.at(-1)!);
    const next = w.zones.find((z) => z.from >= b - 0.1 && z.from < b + 1.5);
    return s.go === 'board' ? b : Math.max(a + 1, b - (next ? 1.4 : 0.8));
  }
  const startOf = (w: World, i: number) => (i <= 0 ? 0 : stopOf(w, i - 1));

  // The walker: a steady pace, slower before a stair, and still on an escalator while the steps do the work.
  let pace = 0, there = true, trip = 1, stopped = false, rate = 1;
  function stride1(w: World, dt: number) {
    const left = goal.s - cur.s;
    if (Math.abs(left) < 0.02) { cur.s = goal.s; pace = 0; if (!there) { there = true; onArrive(); } return; }
    const z = w.zones.find((k) => cur.s > k.from && cur.s < k.to), soon = w.zones.find((k) => k.from >= cur.s && k.from - cur.s < 1.6);
    const top = z ? (z.belt ? BELT * (Math.hypot(RUN, RISE) / RUN) : 0.95) : soon ? 1.25 : trip;
    const want = stopped ? 0 : Math.min(top, Math.sqrt(2 * 1.3 * Math.abs(left)) + 0.03);
    pace += (want - pace) * (1 - Math.exp(-dt * (want < pace ? 5 : 2.4)));
    cur.s += Math.sign(left) * Math.min(Math.abs(left), pace * dt);
  }
  function setOff(w: World) {
    const flat = Math.abs(goal.s - cur.s) - w.zones.reduce((n, z) => n + Math.max(0, Math.min(goal.s, z.to) - Math.max(cur.s, z.from)), 0);
    trip = Math.max(1.7, Math.min(4, flat / 9)); // a long bridge goes by faster, so no step takes the reader's patience
    there = false;
  }
  function aim() {
    const w = now();
    if (mode === 'plan') {
      const f = facing(goal.az), r = new THREE.Vector3(Math.cos(goal.az), 0, -Math.sin(goal.az)), u = f.clone().cross(r);
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
      for (const p of [...w.curve, ...w.names.map((n) => n.p)]) { const x = p.dot(r), y = p.dot(u); a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
      const mid = r.multiplyScalar((a + b) / 2).addScaledVector(u, (c + d) / 2), pad = W < 600 ? 3.5 : 6;
      goal.tx = mid.x; goal.ty = mid.y; goal.tz = mid.z;
      goal.half = Math.max((d - c) / 2 + pad + 2, ((b - a) / 2 + pad) * (H / W));
      goal.s = 0;
      return;
    }
    goal.s = stopOf(w, Math.max(0, step));
  }
  function setCam() {
    const w = now(), p = at(w, cur.s);
    w.you.position.copy(p);
    const ahead = at(w, cur.s + 0.5).sub(at(w, cur.s - 0.5)).setY(0);
    if (ahead.lengthSq() > 0.01) w.you.rotation.y = Math.atan2(-ahead.z, ahead.x);
    if (mode === 'walk') {
      host.closest<HTMLElement>('[data-stage]')!.toggleAttribute('data-under', p.y < -2.5);
      if (w.sky) w.sky.visible = p.y > -2.5;
      if (scene.fog) scene.fog.color.copy(p.y < -2.5 ? hall : haze);
      const dir = at(w, cur.s + 9).sub(at(w, cur.s - 6)), rise = at(w, cur.s + 9).y - p.y;
      dir.setY(0);
      if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
      dir.normalize();
      // The camera goes where the walker went, some metres behind and above. So it rides the stairs with them, and never enters a floor, a wall or a train.
      const back = 7.5 / cur.zoom, turn = cur.az - HOME, along = Math.max(0, Math.cos(turn)), behind = new THREE.Vector3();
      // Before the walk begins there is no way behind. Then the camera waits on the platform, in line with the way, not over the train.
      const door = data.ways[way].steps[0].go === 'off' ? w.marks[1] : 0, lane = at(w, door + 3).sub(at(w, door)).setY(0).normalize();
      for (const k of [-2.4, -1.2, 0, 1.2, 2.4]) { const s = cur.s - back + k; behind.addScaledVector(s < door ? at(w, door).addScaledVector(lane, s - door) : at(w, s), 0.2); }
      const off = behind.clone().sub(p), low = off.y;
      off.setY(0);
      if (off.length() < 5 / cur.zoom) off.addScaledVector(dir, off.length() - 5 / cur.zoom); // the way folds back: stay behind
      off.applyAxisAngle(UP, turn);
      dir.applyAxisAngle(UP, turn);
      persp.position.copy(p).add(off);
      persp.position.y += low * along;
      persp.position.y += Math.max(4.4 / Math.sqrt(cur.zoom), 4.6 * Math.min(1, Math.abs(Math.sin(cur.az - HOME)) * 1.6)); // turned to the side it stays above the train
      persp.position.y += Math.sin(stride * 2) * 0.022 * gait; // the small rise and fall of a person who walks
      w.sky?.position.copy(persp.position);
      // A sign that is too near would fill the view, so it fades. A sign that is faded must not hide what is behind it.
      for (const o of [...w.route.children, ...w.root.children]) if (o instanceof THREE.Sprite) {
        const v = THREE.MathUtils.smoothstep(o.position.distanceTo(persp.position), 4, 8);
        o.visible = v > 0.02; o.material.opacity = v; o.material.depthWrite = v > 0.98;
      }
      persp.lookAt(p.clone().addScaledVector(dir, 3).addScaledVector(off.clone().normalize(), -3).add(new THREE.Vector3(0, rise * 0.45 + 0.8, 0)));
      persp.aspect = W / H;
      persp.fov = W < H ? 64 : 50;
      persp.updateProjectionMatrix();
      persp.updateMatrixWorld(true);
      return persp;
    }
    const t = new THREE.Vector3(cur.tx, cur.ty, cur.tz), h = cur.half / cur.zoom;
    ortho.position.copy(t).addScaledVector(facing(cur.az), 150);
    ortho.lookAt(t);
    ortho.top = h; ortho.bottom = -h; ortho.right = (h * W) / H; ortho.left = -ortho.right;
    ortho.updateProjectionMatrix();
    ortho.updateMatrixWorld(true);
    return ortho;
  }

  // ---------- labels: HTML over the picture, so the type stays sharp (plan only; in the walk the sign speaks) ----------
  let tags: { el: HTMLElement; p: THREE.Vector3; w: number; h: number }[] = [];
  function buildTags() {
    labels.textContent = '';
    tags = [];
    if (mode === 'walk') return;
    const w = now();
    const add = (el: HTMLElement, cls: string, p: THREE.Vector3, bits: [string, string][]) => {
      el.className = cls;
      for (const [tag, text] of bits) { const n = document.createElement(tag); n.textContent = text; el.append(n); }
      labels.append(el);
      tags.push({ el, p, w: 0, h: 0 });
    };
    data.ways[way].steps.forEach((s, i) => {
      const t = s.go === 'off' ? 0.2 : s.go === 'board' ? 0.9 : s.go === 'across' ? 0.5 : 0.6;
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1; // the list of steps is the keyboard's way in
      b.addEventListener('click', () => onTap(i));
      add(b, 'ix-tag', at(w, w.marks[i] + (w.marks[i + 1] - w.marks[i]) * t).add(new THREE.Vector3(0, 2.6, 0)), [['b', String(i + 1)], ['span', s.tag]]);
      if (s.go !== 'off' && s.go !== 'board') {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), d = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        svg.setAttribute('viewBox', '0 0 24 24');
        d.setAttribute('d', data.arrows[s.go]);
        svg.append(d);
        b.append(svg);
      }
    });
    for (const n of w.names) add(document.createElement('span'), 'ix-line', n.p, [['b', n.line.name], ...(n.line.sub ? [['small', n.line.sub] as [string, string]] : [])]);
    measure();
  }
  const measure = () => tags.forEach((t) => { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; });
  const pr = new THREE.Vector3();
  function placeTags(cam: THREE.Camera) {
    const done: { x: number; y: number; w: number; h: number }[] = [];
    for (const t of tags) {
      pr.copy(t.p).project(cam);
      let x = ((pr.x + 1) / 2) * W, y = ((1 - pr.y) / 2) * H;
      const off = x < -20 || x > W + 20 || y < 0 || y > H + 20;
      t.el.classList.toggle('is-off', off);
      if (off) continue;
      x = Math.max(t.w / 2 + 6, Math.min(W - t.w / 2 - 6, x));
      y = Math.max(t.h + 6, y);
      let down = false;
      for (let k = 0; k < 8; k++) {
        const hit = done.find((b) => Math.abs(b.x - x) < (b.w + t.w) / 2 + 4 && Math.abs(b.y - b.h / 2 - (y - t.h / 2)) < (b.h + t.h) / 2 + 4);
        if (!hit) break;
        y = down ? hit.y + t.h + 5 : hit.y - hit.h - 5;
        if (y < t.h + 6) { down = true; y = hit.y + t.h + 5; }
      }
      done.push({ x, y, w: t.w, h: t.h });
      t.el.style.transform = `translate(${(x - t.w / 2).toFixed(1)}px, ${(y - t.h).toFixed(1)}px)`;
    }
  }

  function findFronts() {
    fronts.length = 0;
    for (const b of S.buildings) for (const t of b.tracks) if (t.train !== undefined) fronts.push(new THREE.Vector3(t.train + 42.6, Y(t.level, mode) - RAIL, t.z).applyMatrix4(place(b)));
  }
  const fit = (w: number, h: number) => { W = w; H = h; measure(); aim(); Object.assign(cur, goal); };
  function show(mo: Mode) {
    mode = mo;
    const w = now();
    for (const [k, v] of Object.entries(worlds)) if (v) v.root.visible = k === mo;
    const after = palette().paper.getHSL({ h: 0, s: 0, l: 0 }).l < 0.4, real = mo === 'walk';
    haze.copy(cssColour('--haze')); hall.copy(palette().paper2);
    scene.fog = real ? new THREE.Fog(haze.clone(), 34, 125) : null;
    // Daylight is warm and strong. After dark a little moonlight stays, and the lamps do the rest.
    sun.color.set(real ? (after ? '#aebfff' : '#fff0d2') : '#ffffff'); sun.intensity = real ? (after ? 0.85 : 2.1) : 1.9;
    dome.color.set(real ? (after ? '#c3ceff' : '#f3f8ff') : '#ffffff'); dome.intensity = real ? (after ? 1.35 : 1.55) : 1.6;
    buildTags();
    findFronts();
    ajar = wantAjar();
    moveParts(w);
    goal.az = HOME; goal.zoom = 1;
    stage.setCamera(mo === 'walk' ? persp : ortho, fit);
    stage.renderOnce();
  }
  const still = (jump = false) => { if (reduced || jump) { Object.assign(cur, goal); ajar = wantAjar(); moveParts(now()); stage.renderOnce(); } };

  stage.onFrame((_t, dt) => {
    const w = now();
    if (dt > 0) {
      if (!held && Math.abs(spin) > 0.01) { goal.az += spin * dt; spin *= Math.exp(-dt * 4); } // a flick of the finger runs on a little
      const k = 1 - Math.exp(-dt * (mode === 'walk' ? 4 : 5)); // quick to start, no overshoot, and a new tap can change it at any time
      for (const key of Object.keys(cur) as (keyof typeof cur)[]) if (key !== 's' || mode === 'plan') cur[key] += (goal[key] - cur[key]) * k;
      if (mode === 'walk') dt *= rate;
      clock += dt;
      if (mode === 'walk') stride1(w, dt);
      w.cars?.update(clock);
      const want = wantAjar();
      ajar = ajar.map((v, i) => v + (want[i] - v) * (1 - Math.exp(-dt * 3)));
      moveParts(w);
      for (const r of w.ribbons) r.tex.offset.x -= dt * 0.55;
      w.crowd?.update(clock, dt);
      const moved = cur.s - lastS;
      lastS = cur.s;
      const on = w.zones.find((z) => cur.s > z.from - 0.2 && cur.s < z.to), riding = Boolean(on?.belt), v = Math.min(1, Math.abs(moved) / dt / (on ? 0.7 : 1.1));
      gait += (((riding ? 0 : v) - gait) * (1 - Math.exp(-dt * 9)));
      stride += (Math.min(Math.abs(moved), dt * 2.7) * 6.28) / (on ? 0.8 : 1.35) + dt * 0.9 * (1 - gait);
      w.pose?.(stride, gait);
      const s = data.ways[way].steps[step];
      sound.run(gait > 0.25 ? stride / 3.14 : 0, mode === 'walk' && riding ? 1 : 0, s?.go === 'off' || s?.go === 'board' ? 1 : 0, busyHall);
    }
    placeTags(setCam());
  });

  // Drag sideways turns the view. Up and down stays with the page, so the scroll is never caught.
  let px = 0, held = false, spin = 0, last = 0;
  let downX = 0, downY = 0;
  host.addEventListener('pointerdown', (e) => { held = true; spin = 0; last = e.timeStamp; px = downX = e.clientX; downY = e.clientY; host.setPointerCapture(e.pointerId); });
  host.addEventListener('pointermove', (e) => { if (!held) return; const d = -(e.clientX - px) * 0.007, gap = Math.max(8, e.timeStamp - last) / 1000; goal.az = cur.az = cur.az + d; spin = spin * 0.6 + Math.max(-5, Math.min(5, d / gap)) * 0.4; last = e.timeStamp; px = e.clientX; if (reduced) stage.renderOnce(); });
  for (const n of ['pointerup', 'pointercancel']) host.addEventListener(n, (e) => { held = false; if (reduced || (e as PointerEvent).timeStamp - last > 90) spin = 0; });
  // A tap on somebody. The nearest one within a finger's width answers.
  host.addEventListener('pointerup', (e) => {
    const w = now(), box = host.getBoundingClientRect();
    if (!w.crowd || Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
    const cam = mode === 'walk' ? persp : ortho, v = new THREE.Vector3();
    const far = (p: THREE.Vector3, h: number) => { v.copy(p); v.y += h; v.project(cam); return v.z > 1 || v.z < -1 ? 999 : Math.hypot(((v.x + 1) / 2) * W - (e.clientX - box.left), ((1 - v.y) / 2) * H - (e.clientY - box.top)); };
    const hits = [
      ...w.crowd.people.map((p) => ({ kind: p.kind as string, p: p as { hop: number } | undefined, d: far(p.now, p.kind === 'cat' ? 0.25 : 0.95) })),
      ...fronts.map((f) => ({ kind: 'train', p: undefined, d: far(f, 1.8) - 8 })),
    ].filter((h) => eggs.some((g) => g.kind === h.kind) && h.d < 34).sort((a, b) => a.d - b.d);
    const egg = hits[0] && eggs.find((g) => g.kind === hits[0].kind);
    if (!egg) return;
    found.add(egg.kind);
    egg.tap(hits[0].p);
    onEgg({ text: egg.text, found: found.size, of: eggs.length });
  });
  const repaint = () => { for (const w of Object.values(worlds)) if (w) wipe(w.root); worlds = {}; const s = { ...cur }, g = { ...goal }; show(mode); Object.assign(cur, s); Object.assign(goal, g); stage.renderOnce(); };

  show('plan');
  // The walk is made while the reader looks at the plan, so the first step does not wait.
  if (!reduced) setTimeout(() => { if (!worlds.walk) { worlds.walk = build('walk'); worlds.walk.root.visible = mode === 'walk'; } }, 700);

  // The picture is up; the people arrive when their file does. Without it the view works as before.
  loadPeople().then((p) => { people = p; for (const [k, w] of Object.entries(worlds)) if (w) populate(w, k as Mode); stage.renderOnce(); }).catch((e) => console.error('The passengers did not load', e));
  new IntersectionObserver((en) => sound.pause(!en.at(-1)!.isIntersecting)).observe(host);
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden));

  let turnNo = 0, begun = 0, fading = false;
  return {
    go(i, jump = false) {
      const next: Mode = i < 0 ? 'plan' : 'walk', first = mode !== next, before = step;
      const run = () => {
        fading = false;
        step = i;
        const s = data.ways[way].steps[i];
        if (s?.go === 'off' || s?.go === 'board') sound.doors();
        spin = 0;
        if (first) show(next); else { goal.az = HOME; aim(); }
        if (next === 'plan') { still(jump); return; }
        const w = now();
        if (first || cutTo) cur.s = lastS = startOf(w, i);
        pace = 0;
        stopped = false;
        begun = cur.s;
        if (reduced || jump) { still(true); there = true; setTimeout(() => { if (no === turnNo) onArrive(); }, 900); } else setOff(w);
      };
      const no = ++turnNo;
      // The next step walks on from here. Any other step, or a tap in the middle of a walk, starts at that step's own beginning.
      const cutTo = !first && next === 'walk' && !(i === before + 1 && there);
      if (reduced || jump || (!first && !cutTo)) { stage.canvas.style.opacity = '1'; run(); return; }
      // A short fade, not a camera flight between two places.
      step = i;
      fading = true;
      stage.canvas.style.transition = 'opacity 140ms ease-out';
      stage.canvas.style.opacity = '0';
      labels.textContent = '';
      tags = [];
      setTimeout(() => { if (no === turnNo) { run(); stage.canvas.style.transition = 'opacity 260ms ease-out'; stage.canvas.style.opacity = '1'; } }, 140);
    },
    way(i) {
      way = i;
      for (const [k, w] of Object.entries(worlds)) if (w) buildRoute(w, k as Mode);
      buildTags(); aim(); cur.s = goal.s; still();
    },
    zoom(d) { goal.zoom = Math.max(0.6, Math.min(3, goal.zoom * (d > 0 ? 1.3 : 1 / 1.3))); still(); },
    turn(d) { spin = 0; goal.az += d * 0.4; still(); },
    sound(on) { sound.set(on); },
    hold(on) { stopped = on; },
    pace(r) { rate = r; },
    progress: () => (fading ? 0 : there || Math.abs(goal.s - begun) < 0.1 ? 1 : Math.max(0, Math.min(1, (cur.s - begun) / (goal.s - begun)))),
    repaint,
    reset() { goal.zoom = 1; goal.az = HOME; aim(); still(); },
  };
}
