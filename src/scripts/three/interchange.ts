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
import kitUrl from '../../assets/interchange/kit.bin?url';
import propsUrl from '../../assets/interchange/props.bin?url';
import checkUrl from '../../assets/interchange/check.bin?url';
import trainUrl from '../../assets/interchange/train.bin?url';
import frontCol from '../../assets/interchange/front-col.webp?url';
import frontMask from '../../assets/interchange/front-mask.webp?url';
import frontEmit from '../../assets/interchange/front-emit.webp?url';
import { unpack } from './packed';
import { createStage, lightRig, box, flat, readPalette, type Palette } from './common';
import { ITEMS, cityMesh, contact, goMark, lampLight, luck, nameBoard, sky, traffic, trees } from './surroundings';
import { WALKER, loadPeople, crowd, figure, dice, KINDS, type Crowd, type Passenger, type People } from './passengers';
import { AT, BEAT, HOLD, REST, TAP, bagSpot, check, checkSolids, furnishCheck, gateLine, gesture, lamp, offGate, type Act, type Check, type Gates } from './security';
import { rain, type Rain } from './rain';
import { loadScans, SCAN } from './scans';
import { type Lamp, useLamps, LIGHT, lit, loadLight, type Field } from './lightfield';
import { hallLight, realSurface, surfOf } from './surfaces';
import { street } from './street';
import { StationSound } from './station-sound';
import type { IxLine, Level, PathPoint, SceneData, Step } from '../../lib/interchanges';

export interface IxData { place: string; arrows: Record<string, string>; lines: IxLine[]; levels: Level[]; scene: SceneData; ways: { id: string; checked: boolean; steps: Pick<Step, 'go' | 'title' | 'tag' | 'path'>[] }[] }
export interface IxApi {
  /** -1 is the opening view; 0 and up walk to that step. */
  go(step: number, jump?: boolean): void;
  /** Calls back when the walk can be drawn. The answer is false if the reader must wait for it. */
  ready(then: () => void): boolean;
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

async function loadKit(close: boolean): Promise<Kit> {
  const files = await Promise.all([kitUrl, trainUrl, checkUrl, ...(close ? [propsUrl] : [])].map((u) => unpack(u).then((b) => new GLTFLoader().parseAsync(b, ''))));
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
/** `real` is the one material of the walk: no ink lines there, and each corner carries the kind of its surface. */
function bake(g: THREE.Group, unlit: boolean, edge: THREE.Color, opacity: number, real: THREE.Material | null = null): THREE.Group {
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
    if (real) src.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(n).fill((m.material as THREE.Material).userData.surf ?? 0), 1));
    faces.push(src);
    if (!real && !m.userData.noEdge) lines.push(new THREE.EdgesGeometry(m.geometry, 25).applyMatrix4(m.matrixWorld));
    m.geometry.dispose();
  });
  const out = new THREE.Group();
  const o = { vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide } as const;
  if (faces.length) {
    const m = real ?? (unlit ? new THREE.MeshBasicMaterial(o) : new THREE.MeshLambertMaterial({ ...o, flatShading: true }));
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

/** The same sign as a real board: it hangs on two rods, and it reads from both sides. */
function board(text: string, bg: string, fg: string, height: number, rods: number): THREE.Group {
  const face = sign(text, bg, fg, height), w = face.scale.x, map = face.material.map!, out = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.5, metalness: 0.4 });
  face.material.dispose();
  const print = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, height), print); p.position.z = s * 0.066; if (s < 0) p.rotation.y = Math.PI; out.add(p); }
  out.add(box(w + 0.08, height + 0.08, 0.12, dark));
  if (rods) for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) out.add(box(0.04, Math.abs(rods), 0.04, dark, x, Math.sign(rods) * (height / 2 + Math.abs(rods) / 2), 0));
  return out;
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

/** The painted way on the floor: one arrow for each PACE_M metres, thin edge lines. Hollow where no source shows the way step by step. */
const PACE_M = 1.5, BAND = 0.33, BAND_EYE = 0.2;
function paintedWay(hollow: boolean): THREE.CanvasTexture {
  const green = '#0a7d45', white = '#eef2ec', [ground, ink] = hollow ? [white, green] : [green, white], W = 512, H = 224;
  const t = picture(W, H, (g) => {
    g.fillStyle = ground; g.fillRect(0, 0, W, H);
    g.fillStyle = ink; const e = hollow ? 17 : 9, gap = hollow ? 0 : 9; g.fillRect(0, gap, W, e); g.fillRect(0, H - gap - e, W, e);
    // A solid arrow head with a notch, as painted on a real floor.
    g.beginPath(); g.moveTo(208, 52); g.lineTo(258, 52); g.lineTo(312, 112); g.lineTo(258, 172); g.lineTo(208, 172); g.lineTo(262, 112); g.closePath(); g.fill();
  });
  t.wrapS = THREE.RepeatWrapping; t.anisotropy = 16;
  return t;
}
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
  t.anisotropy = 8;
  return t;
}

export async function mount(host: HTMLElement, labels: HTMLElement, data: IxData, reduced: boolean, onTap: (i: number) => void, onEgg: (e: Egg) => void, onArrive: () => void, onAct: (a: Act) => void = () => {}): Promise<IxApi> {
  // Colours come from the view, not from the page: the view has its own day and night.
  const cssColour = (n: string) => new THREE.Color(getComputedStyle(host).getPropertyValue(n).trim() || '#888'), palette = () => readPalette(host);
  /** The close-up walk: the reader looks over the shoulder of the walker. `data-close` turns it on (InterchangeView.astro). */
  const eye = !!host.closest('[data-close]');
  const [kit, front] = await Promise.all([loadKit(eye), loadFront(), document.fonts.load('800 100px "Anek Latin Variable"').catch(() => null)]);
  const shared = new Set(Object.values(kit).flat().map((p) => p.g));
  const stage = createStage(host, { animate: !reduced, shadows: true });
  stage.renderer.debug.checkShaderErrors = import.meta.env.DEV; // the check makes the browser wait for each shader
  stage.renderer.shadowMap.autoUpdate = false; // setCam says when
  const { scene } = stage;
  const sun = lightRig(scene), dome = scene.children.find((o) => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  scene.add(sun.target);
  const phone = matchMedia('(max-width: 40rem), (pointer: coarse)').matches, REACH = phone ? 20 : 30;
  {
    // The sun's shadow map moves with the walker, so a small map stays sharp.
    const c = sun.shadow.camera, k = phone ? 1024 : 2048;
    sun.shadow.mapSize.set(k, k); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.5;
    c.left = c.bottom = -REACH; c.right = c.top = REACH; c.near = 1; c.far = 170; c.updateProjectionMatrix();
  }
  const SUNNY = eye ? [0, 0] : [4.4, 0.5]; // the eye-height walk has a monsoon sky: no hard sun
  let dark = false;
  const soft = eye ? await loadLight(host.closest<HTMLElement>('[data-ix]')!.dataset.ix!) : null;
  let baking = false, wet: Rain | null = null;
  const SUN = new THREE.Vector3(-0.46, 0.55, 0.7).normalize();
  const SIDE = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), TOP = SUN.clone().cross(SIDE).normalize();
  // What steel, glass and polished stone mirror: made once in code for the day, and once for the night.
  const mirrors: { day?: THREE.Texture; night?: THREE.Texture } = {};
  const mirrorOf = (night: boolean) => (mirrors[night ? 'night' : 'day'] ??= hallLight(stage.renderer, night));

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
    ribbons: { mesh: THREE.Mesh; ghost?: THREE.Mesh; tex: THREE.Texture }[];
    belts: { mesh: THREE.InstancedMesh; base: THREE.Matrix4; run: number }[];
    leaves: { mesh: THREE.InstancedMesh; base: THREE.Matrix4; at: number[]; y: number; z: number; half: number; slide: number; open: number; line: number }[];
    you: THREE.Group; solids: { p: THREE.Vector3; r: number }[]; checks: Check[]; gates: Gates[]; stops: { s: number; act: Act; check?: Check }[];
    flaps?: THREE.InstancedMesh; bags?: THREE.InstancedMesh; cars?: { update(clock: number): void }; sky?: THREE.Group; crowd?: Crowd; pose?: (phase: number, go: number, spread?: number, reach?: number, bare?: boolean) => void; names: { line: Pick<IxLine, 'name' | 'sub'>; p: THREE.Vector3 }[];
    /** Where the pot plants stand; their leaves are made with the trees. */
    pots: THREE.Vector3[];
    /** Furniture that needs a contact shadow, boards that go when the camera is close, and roofs that fade over the walker. */
    feet: { p: THREE.Vector3; r: number }[]; near: THREE.Object3D[]; veils: { mesh: THREE.Mesh; box: THREE.Box3 }[];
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
    const mirror = mirrorOf(night), stone = plan ? null : realSurface(night, eye);
    /** A colour from daylight, as it looks now. The lamps light the inside at night, so only a little blue goes in. */
    const tint = (c: THREE.ColorRepresentation) => (night ? mix(new THREE.Color(c), new THREE.Color('#1b2a4c'), 0.18) : new THREE.Color(c));
    const as = (c: THREE.ColorRepresentation, s: Parameters<typeof surfOf>[1], paper: THREE.ColorRepresentation) => (plan ? flat(paper) : surfOf(flat(tint(c)), s));
    const mSlab = as(eye ? '#6d6c6a' : '#b3ada2', 'granite', slabC), mLow = as(eye ? '#6a6967' : '#a39d93', 'granite', lowC), mBed = as('#8d8981', 'concrete', bedC), mPart = as('#a7a49c', 'concrete', partC), mInk = as('#6c645c', 'steel', ink), mTactile = as('#d59a12', 'studs', '#d9a21b');
    const mLine = col.map((c) => flat(plan ? c : tint(c.clone().multiplyScalar(0.82))));
    const mSteel = as('#8f979c', 'steel', partC), mPanel = as(eye ? '#f4f5f3' : '#dcdbd4', 'panel', partC), mUnder = as(eye ? '#eef1f1' : '#c4c7c6', 'sheet', partC), mGlow = as(eye ? '#f1f5fb' : '#fff1d6', 'glow', partC), mWall = as('#c3beb2', 'concrete', partC);
    const mSheet = col.map((c) => as(c.clone().multiplyScalar(0.72), 'sheet', c));
    const root = new THREE.Group();
    const w: World = { root, route: new THREE.Group(), curve: [], cum: [], marks: [], zones: [], ribbons: [], belts: [], leaves: [], you: new THREE.Group(), solids: [], checks: [], gates: [], stops: [], names: [], pots: [], feet: [], near: [], veils: [] };
    const lamps: { p: THREE.Vector3; floor: number; r: number }[] = [];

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
      // A painted steel body: it takes the light of the platform, not only the sky.
      if (eye && (m.name === 'silver' || m.name === 'roof')) { c.metalness = 0.22; c.roughness = 0.34; if (m.name === 'silver') c.color.set('#c3c8cb'); }
      if (m.name === 'livery') { c.color.copy(colour).multiplyScalar(0.8); c.envMapIntensity = 0.25; }
      if (m.name === 'lit') { c.emissive.copy(c.color); c.emissiveIntensity = night ? 1.4 : 0.6; }
      if (m.name === 'lining' && night) { c.emissive.set('#ffe2b8'); c.emissiveIntensity = 0.35; }
      return c;
    };

    // Kit parts are placed first and then joined: one mesh for each material.
    const placed = new Map<Std, THREE.BufferGeometry[]>();
    const guides: THREE.Vector3[] = [], inside: THREE.BufferGeometry[] = [];
    const named = new Set<number>();
    const putAt = (name: string, m: THREE.Matrix4) => { for (const p of kit[name]) placed.set(p.m, [...(placed.get(p.m) ?? []), p.g.clone().applyMatrix4(m)]); };
    const walked = keepFree(mo);
    const { offRoute, deckAt } = floorPlan(walked, mo);

    // The way in: ticket gates, security checks and the railings between them. First, so that everything else keeps clear.
    for (const b of S.buildings) if (b.built) {
      const M = place(b);
      for (const k of b.gates) {
        const line = gateLine(k, Y(k.level, mo), M);
        w.gates.push(line);
        for (const c of line.cabs) putAt('gate', new THREE.Matrix4().makeRotationY(line.turn).setPosition(c));
      }
      for (const c of b.checks ?? []) { const k = check(c, Y(c.level, mo), M); w.checks.push(k); furnishCheck(k, putAt); w.solids.push(...checkSolids(k)); }
      for (const r of b.rails ?? []) {
        const a = new THREE.Vector3(r.from[0], Y(r.level, mo), r.from[1]).applyMatrix4(M), d = new THREE.Vector3(r.to[0], Y(r.level, mo), r.to[1]).applyMatrix4(M).sub(a), n = Math.max(1, Math.round(d.length() / 2)), k = d.length() / n;
        for (let i = 0; i < n; i++) { const p = a.clone().addScaledVector(d, i / n); putAt('rail', new THREE.Matrix4().makeRotationY(Math.atan2(-d.z, d.x)).scale(new THREE.Vector3(k, 1, 1)).setPosition(p)); w.solids.push({ p: p.addScaledVector(d, 0.5 / n), r: 0.7 }); }
      }
    }
    if (w.gates.length) {
      const f = kit.flap[0];
      w.flaps = new THREE.InstancedMesh(f.g, dress(f.m), w.gates.reduce((n, g) => n + g.lanes.length * 2, 0));
      w.flaps.frustumCulled = false;
      root.add(w.flaps);
    }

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
        for (const z of [z0 + 0.35, z1 - 0.35]) trim(box(x1 - x0, plan ? 0.06 : 0.03, plan ? 0.3 : 0.16, mLine[b.line], (x0 + x1) / 2, y + (plan ? 0.03 : 0.016), z));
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
        for (const d of [-0.72, 0.72]) { trim(box(x1 - x0, 0.14, plan ? 0.12 : 0.075, mInk, mid, y - 1.15, t.z + d)); if (!plan) trim(box(x1 - x0, 0.1, 0.5, mWall, mid, y - 1.18, t.z + d)); }
        if (!plan) for (let x = x0 + 0.4; x < x1; x += 0.7) for (const d of [-0.72, 0.72]) trim(box(0.16, 0.05, 0.34, mSteel, x, y - 1.11, t.z + d));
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
      if (plan) {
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
      } else shell(b, mo, g, { mSheet: mSheet[b.line], mUnder, mSteel, mPanel, mGlow, mWall, mPart }, lamps, M, offRoute, inside);
      for (const c of b.floors) slab(c.x[0], c.x[1], c.z[0], c.z[1], Y(c.level, mo), mLow);
      if (!b.built) for (const k of b.gates) if (Array.isArray(k.z) && !Array.isArray(k.x)) for (let z = k.z[0] + 0.8; z < k.z[1]; z += 1.7) g.add(box(1.7, 1.1, 0.4, mPart, k.x, Y(k.level, mo) + 0.55, z));
      for (const s of b.stairs) {
        const y = Y(s.from, mo), k = (level.get(s.to)!.y - level.get(s.from)!.y) / RISE, turn = s.dir < 0 ? Math.PI : 0;
        put(s.kind === 'escalator' ? 'esc_body' : 'stairs', s.at[0], y, s.at[1], turn, 1, k);
        if (s.kind !== 'escalator') continue;
        const base = M.clone().multiply(new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(k, k, k)).setPosition(s.at[0], y, s.at[1]));
        // Green where you step on, red at the end where the steps come towards you. It follows the steps in the picture.
        if (!plan) for (const atTop of [false, true]) {
          const go = ((s.run ?? 1) > 0) !== atTop, k1 = goMark(go), out = atTop ? s.dir : -s.dir;
          const q = new THREE.Vector3(s.at[0] + (atTop ? s.dir * (RUN * k + 1.45) : -s.dir * 1.45), atTop ? Y(s.to, mo) : y, s.at[1]);
          k1.position.copy(q.applyMatrix4(M)); k1.rotation.y = (out * Math.PI) / 2 + (b.turn * Math.PI) / 180;
          root.add(k1);
          w.solids.push({ p: new THREE.Vector3(0.95, 0, 0).applyEuler(k1.rotation).add(k1.position), r: 0.3 });
        }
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
        const on = hexOf(cssColour(lines[b.line].on)), s = plan ? sign(n.n, hexOf(colour), on, 3.1) : board(n.n, hexOf(colour), on, 1.05, 0);
        s.position.copy(p).setY(p.y + h);
        if (!plan) s.rotation.y = Math.PI / 2 + (b.turn * Math.PI) / 180;
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.14, h - 1, 0.14), new THREE.MeshBasicMaterial({ color: ink }));
        pole.position.copy(p).setY(p.y + (h - 1) / 2);
        root.add(s, pole);
      }
      if (!plan) furnish(b, M, g, trim, offRoute, deckAt, w, lamps, hexOf(colour), putAt, tint);
      root.add(bake(g, plan, ink, 1, stone));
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
        seg.add(box(0.14, 0.34, 0.14, mGlow, x, 2.9, z));
        lamps.push({ p: foot.clone().addScaledVector(side, z).setY(foot.y + 2.9), floor: foot.y, r: 2.4 });
        if (foot.y > 5) spans.add(k % 2 ? box(1.1, foot.y - 0.6, 1.1, mPart, foot.x, (foot.y - 0.6) / 2, foot.z) : new THREE.Group());
      }
    });
    if (spans.children.length) root.add(bake(spans, plan, ink, 1, stone));
    const offRoute2 = offRoute, land = new THREE.Group(), green: THREE.Vector3[] = [];
    for (const s of S.ground ?? []) w.names.push({ line: { name: level.get(s.level)!.name, sub: '' }, p: new THREE.Vector3(s.x[1] - 8, Y(s.level, mo) + 0.5, s.z[1] - 5) });
    const under = new THREE.MeshBasicMaterial({ color: eye ? '#2b2a28' : '#55524c', toneMapped: false, fog: false });
    const mGround = plan ? mBed : S.street ? as('#8b857b', 'fan', bedC) : mWall;
    for (const s of S.ground ?? []) {
      const y = Y(s.level, mo) - SLAB / 2, [a, c, d, e] = s.hole ?? [s.x[1], s.x[1], s.z[0], s.z[1]];
      for (const [x0, x1, z0, z1] of [[s.x[0], a, s.z[0], s.z[1]], [c, s.x[1], s.z[0], s.z[1]], [a, c, s.z[0], d], [a, c, e, s.z[1]]]) if (x1 - x0 > 0.01 && z1 - z0 > 0.01) land.add(box(x1 - x0, SLAB, z1 - z0, mGround, (x0 + x1) / 2, y, (z0 + z1) / 2));
      if (!plan) for (const [x0, x1, z0, z1] of [[-350, s.x[0], -350, 350], [s.x[1], 350, -350, 350], [s.x[0], s.x[1], -350, s.z[0]], [s.x[0], s.x[1], s.z[1], 350]]) {
        land.add(box(x1 - x0, 0.1, z1 - z0, S.street ? as('#7d7972', 'asphalt', bedC) : as('#8f8772', 'earth', bedC), (x0 + x1) / 2, -0.12, (z0 + z1) / 2));
      }
      // From below, the ground is only the dark behind the walls.
      if (!plan) for (const [x0, x1, z0, z1] of [[-350, a, -350, 350], [c, 350, -350, 350], [a, c, -350, d], [a, c, e, 350]]) if (x1 - x0 > 0.01 && z1 - z0 > 0.01) root.add(new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2).translate((x0 + x1) / 2, y - SLAB / 2 - 0.02, (z0 + z1) / 2), under));
      // The sides of the opening, down to the hall.
      if (!plan && s.hole) for (const [w0, x, z, turn] of [[c - a, (a + c) / 2, d, 0], [c - a, (a + c) / 2, e, Math.PI], [e - d, a, (d + e) / 2, Math.PI / 2]] as const) {
        const k = new THREE.PlaneGeometry(w0, 7).rotateY(turn).translate(x, -3.5, z).toNonIndexed(), n = k.attributes.position.count, col3 = tint('#85827e');
        k.deleteAttribute('uv'); k.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => col3.toArray()).flat(), 3)); k.setAttribute('aSurf', new THREE.Float32BufferAttribute(new Array(n).fill(1), 1)); inside.push(k);
      }
    }
    const glows: Lamp[] = [];
    if (!plan && S.street) {
      const q = street(S.street, Y(S.street.level, mo), (c, s) => as(c, s, c), lamps);
      land.add(q.solid); w.near.push(...q.near); w.veils.push(...q.veils); w.solids.push(...q.keep);
      root.add(...q.near, ...q.glass, ...q.veils.map((v) => v.mesh));
      glows.push(...q.lights);
    }
    if (!plan) for (const r of S.roads) {
      const lx = r.x[1] - r.x[0], lz = r.z[1] - r.z[0], cx = (r.x[0] + r.x[1]) / 2, cz = (r.z[0] + r.z[1]) / 2, along = lx > lz;
      const add = (m: THREE.Mesh) => { m.userData.noEdge = true; land.add(m); };
      add(box(lx, 0.1, lz, as('#57565a', 'asphalt', pal.paper2), cx, 0, cz));
      const mark = flat(tint('#d9d6cc')), kerb = as('#a8a298', 'concrete', pal.paper2), out = (along ? lz : lx) / 2;
      for (let d = 4; d < (along ? lx : lz); d += 9) add(along ? box(4, 0.05, 0.35, mark, r.x[0] + d, 0.1, cz) : box(0.35, 0.05, 4, mark, cx, 0.1, r.z[0] + d));
      // The pavements, with trees and street lamps where nothing stands or hangs.
      for (const s of [-1, 1]) {
        add(along ? box(lx, 0.26, 2.6, kerb, cx, 0.03, cz + s * (out + 1.3)) : box(2.6, 0.26, lz, kerb, cx + s * (out + 1.3), 0.03, cz));
        for (let d = 5, i = 0; d < (along ? lx : lz) - 4; d += 8, i++) {
          const p = along ? new THREE.Vector3(r.x[0] + d, 0.15, cz + s * (out + 1.5)) : new THREE.Vector3(cx + s * (out + 1.5), 0.15, r.z[0] + d);
          if (S.roads.some((o) => o !== r && p.x > o.x[0] - 1 && p.x < o.x[1] + 1 && p.z > o.z[0] - 1 && p.z < o.z[1] + 1) || deckAt(p, '', 12) || (S.ground ?? []).some((o) => p.z > o.z[0] && p.z < o.z[1] && p.x > o.x[0] && p.x < o.x[1] && offRoute2(p) < 9)) continue;
          if (i % 3 === 1) {
            land.add(box(0.16, 6.4, 0.16, mPart, p.x, 3.2, p.z));
            const reach = along ? new THREE.Vector3(0, 0, -s * 1.6) : new THREE.Vector3(-s * 1.6, 0, 0), h = p.clone().add(reach);
            land.add(along ? box(0.14, 0.12, 1.8, mPart, p.x, 6.4, p.z - s * 0.8) : box(1.8, 0.12, 0.14, mPart, p.x - s * 0.8, 6.4, p.z));
            land.add(along ? box(0.26, 0.06, 0.7, night ? mGlow : mPart, h.x, 6.32, h.z) : box(0.7, 0.06, 0.26, night ? mGlow : mPart, h.x, 6.32, h.z));
            lamps.push({ p: h.clone().setY(6.3), floor: 0.1, r: 4.6 });
            glows.push({ p: h.clone().setY(6.1), colour: new THREE.Color('#ffe0b4'), reach: 21, night: 12, day: 0, low: -0.6 });
          } else green.push(p);
        }
      }
    }
    if (!plan && !S.ground) { const earth = box(700, 0.1, 700, as('#8f8772', 'earth', bedC), 0, -0.25, 0); land.add(earth); }
    if (land.children.length) root.add(bake(land, plan, ink, 1, stone));
    if (!plan) {
      root.add(city(night, tint, green));
      const wood = trees(green, w.pots, tint, eye && !location.search.includes('bake') ? (phone ? 55 : 120) : 0);
      if (wood) root.add(wood);
      const cars = traffic(S.roads, tint, night);
      if (cars) { cars.update(0); root.add(cars.group); w.cars = cars; }
      if (night && !eye) root.add(lampLight(lamps));
      root.userData.lamps = glows;
      root.add(contact(w.feet));
      w.sky = sky(night, eye);
      root.add(w.sky);
      if (eye) {
        // Dry places: under each roof and each deck.
        const dry: { box: THREE.Vector4; top: number }[] = [], keep = (x0: number, x1: number, z0: number, z1: number, M: THREE.Matrix4, top: number) => { const q = new THREE.Box3().setFromPoints([new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 0, z1)].map((v) => v.applyMatrix4(M))); dry.push({ box: new THREE.Vector4(q.min.x, q.min.z, q.max.x, q.max.z), top }); };
        for (const b of S.buildings) { const M = place(b), z = b.roofs[0]?.z ?? [Math.min(...b.platforms.map((p) => p.z[0]), ...b.tracks.map((q) => q.z - 2.4)), Math.max(...b.platforms.map((p) => p.z[1]), ...b.tracks.map((q) => q.z + 2.4))]; if (b.platforms.length) keep(Math.min(...b.platforms.map((p) => p.x[0])) - 1, Math.max(...b.platforms.map((p) => p.x[1])) + 1, z[0] - 0.9, z[1] + 0.9, M, Y(b.platforms[0].level, mo) + 8.4); for (const q of b.floors) keep(q.x[0], q.x[1], q.z[0], q.z[1], M, Y(q.level, mo) + 5); }
        for (const l of S.links) l.points.slice(1).forEach((q, i) => { const o = l.points[i]; keep(Math.min(o[0], q[0]) - l.width / 2, Math.max(o[0], q[0]) + l.width / 2, Math.min(o[1], q[1]) - l.width / 2, Math.max(o[1], q[1]) + l.width / 2, new THREE.Matrix4(), Math.max(Y(o[2], mo), Y(q[2], mo)) + 3.2); });
        if (S.ground?.length) dry.unshift({ box: new THREE.Vector4(-400, -400, 400, 400), top: -0.4 });
        if (soft) wet = rain(dry, night, phone ? 1300 : 8000); if (wet) root.add(wet.group);
      }
    }

    for (const [m, gs] of placed) {
      const g = mergeGeometries(gs);
      root.add(new THREE.Mesh(g, dress(m)));
      if (plan && m.name !== 'dark') root.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 40), new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.55 })));
    }
    if (inside.length) { const m = realSurface(night); m.side = m.shadowSide = THREE.FrontSide; const wall = new THREE.Mesh(mergeGeometries(inside), m); wall.userData.noShadow = true; root.add(wall); }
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
    if (!plan) shade(root);
    scene.add(root);
    buildRoute(w, mo);
    if (people) populate(w, mo);
    return w;
  }

  /** Three.js picks a shader again each time one material goes from a plain mesh to an instanced one. So each kind gets its own copy, for the picture and for the shadow. */
  const kinds = new WeakMap<THREE.Material, Map<string, THREE.Material>>(), depths = new Map<string, THREE.MeshDepthMaterial>();
  function settle(g: THREE.Object3D) {
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
      if (eye && mode === 'walk') lit(o.material as THREE.Material);
      (o.material as THREE.Material).forceSinglePass = true; // glass seen from both sides is drawn once, not twice
      const inst = o instanceof THREE.InstancedMesh, key = `${inst}${inst && o.instanceColor !== null}`, m = o.material as THREE.Material;
      let own = kinds.get(m);
      if (!own) kinds.set(m, own = new Map([[key, m]]));
      let mine1 = own.get(key);
      if (!mine1) { mine1 = m.clone(); mine1.onBeforeCompile = m.onBeforeCompile; mine1.customProgramCacheKey = m.customProgramCacheKey; own.set(key, mine1); }
      if (mine1 !== m) { kinds.set(mine1, own); o.material = mine1; }
      if (!o.customDepthMaterial) { let d = depths.get(key); if (!d) depths.set(key, d = new THREE.MeshDepthMaterial()); o.customDepthMaterial = d; }
    });
  }

  /** Who throws a shadow, and who takes one. Glass, light and the painted path do neither. */
  function shade(g: THREE.Object3D) {
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
      const m = o.material as THREE.Material, solid = (!m.transparent || m.userData.solid) && !(m instanceof THREE.MeshBasicMaterial);
      o.castShadow = solid && !o.userData.noShadow; o.receiveShadow = solid;
    });
  }

  /** The hall around a station in the walk: a roof on steel trusses over the platforms, a ceiling with lights over each concourse. */
  function shell(b: SceneData['buildings'][number], mo: Mode, g: THREE.Group, m: Record<'mSheet' | 'mUnder' | 'mSteel' | 'mPanel' | 'mGlow' | 'mWall' | 'mPart', THREE.Material>, lamps: { p: THREE.Vector3; floor: number; r: number }[], M: THREE.Matrix4, offRoute: (p: THREE.Vector3) => number, inside: THREE.BufferGeometry[]) {
    if (!b.platforms.length) return;
    const add = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => { const k = box(w, h, d, mat, x, y, z); g.add(k); return k; };
    const top = b.platforms[0].level, y = Y(top, mo), x0 = Math.min(...b.platforms.map((p) => p.x[0])) - 1, x1 = Math.max(...b.platforms.map((p) => p.x[1])) + 1, L = x1 - x0, cx = (x0 + x1) / 2;
    const [z0, z1] = b.roofs[0]?.z ?? [Math.min(...b.platforms.map((p) => p.z[0]), ...b.tracks.map((t) => t.z - 2.4)), Math.max(...b.platforms.map((p) => p.z[1]), ...b.tracks.map((t) => t.z + 2.4))], mid = (z0 + z1) / 2, half = (z1 - z0) / 2;
    const glow1 = (x: number, yy: number, z: number, floor: number, r: number) => lamps.push({ p: new THREE.Vector3(x, yy - 0.1, z).applyMatrix4(M), floor, r });
    if (y > 0) {
      const eave = y + 6.7, rise = 1.7, slope = Math.atan2(rise, half), hyp = Math.hypot(half + 0.9, rise * (1 + 0.9 / half));
      for (const s of [-1, 1]) {
        const zc = mid + (s * (half + 0.9)) / 2, yc = eave + rise / 2 - 0.05;
        const a = add(L, 0.07, hyp, m.mSheet, cx, yc + 0.2, zc), u = add(L - 0.1, 0.05, hyp - 0.1, m.mUnder, cx, yc + 0.1, zc);
        a.rotation.x = u.rotation.x = s * slope;
        // Purlins along the hall, a gutter at the edge, louvres above eye height and a low wall below.
        for (let i = 0; i < 5; i++) { const d = (half * (i + 0.5)) / 5; add(L, 0.12, 0.07, m.mSteel, cx, eave + rise * (1 - d / half) - 0.02, mid + s * d); }
        const e = mid + s * half;
        add(L, 0.28, 0.22, m.mSteel, cx, eave - 0.05, e + s * 0.9);
        for (let i = 0; i < 4; i++) add(L, 0.05, 0.28, m.mSteel, cx, y + 5.2 + i * 0.34, e).rotation.x = s * 0.6;
        add(L, 1.15, 0.16, m.mWall, cx, y + 0.45, e);
      }
      const n = Math.max(2, Math.round(L / 6.6));
      for (let i = 0; i <= n; i++) {
        const x = x0 + 0.5 + ((L - 1) * i) / n;
        for (const s of [-1, 1]) {
          add(0.3, 7.6, 0.3, m.mSteel, x, y + 2.9, mid + s * half);
          const c = add(0.14, 0.18, Math.hypot(half, rise), m.mSteel, x, eave + rise / 2 - 0.16, mid + (s * half) / 2); c.rotation.x = s * slope;
          for (let k = 0; k < 4; k++) {
            const d0 = (half * k) / 4, d1 = (half * (k + 1)) / 4, h0 = rise * (1 - d0 / half), h = h0 + 0.3, len = Math.hypot(h, d1 - d0);
            add(0.07, h, 0.07, m.mSteel, x, eave - 0.36 + h / 2, mid + s * d0);
            const q = add(0.06, len, 0.06, m.mSteel, x, eave - 0.36 + h / 2, mid + (s * (d0 + d1)) / 2); q.rotation.x = -s * Math.atan2(d1 - d0, h);
          }
        }
        add(0.14, 0.16, half * 2, m.mSteel, x, eave - 0.36, mid);
      }
      for (const p of b.platforms) for (const z of p.z[1] - p.z[0] > 6 ? [p.z[0] + 1.5, p.z[1] - 1.5] : [(p.z[0] + p.z[1]) / 2]) {
        add(p.x[1] - p.x[0], 0.08, 0.12, m.mSteel, (p.x[0] + p.x[1]) / 2, y + 5.94, z);
        for (let x = p.x[0] + 1.5, i = 0; x < p.x[1] - 1; x += 3, i++) { add(1.7, 0.06, 0.2, m.mGlow, x, y + 5.86, z); if (i % 2 === 0) glow1(x, y + 5.86, z, y, 3.4); }
      }
    } else {
      // Under the ground: a ceiling, and walls behind the tracks.
      ceiling(x0, x1, z0, z1, y, 5.2, (x, z) => b.stairs.some((s) => { const a = (x - s.at[0]) * s.dir; return s.from === top && Math.abs(z - s.at[1]) < 1.7 && a > 2 && a < RUN + 1.5; }));
      for (const s of [-1, 1]) { side(L, 7, cx, y + 1.8, mid + s * half, s > 0 ? Math.PI : 0); add(L, 0.9, 0.05, m.mSheet, cx, y + 2.2, mid + s * (half - 0.04)); }
    }
    for (const f of b.floors) {
      const fy = Y(f.level, mo), over = Math.min(...S.buildings.filter((o) => o === b).flatMap((o) => [...o.platforms.map((p) => ({ l: p.level, c: 1.85 })), ...o.floors.map((q) => ({ l: q.level, c: 0.95 }))]).map((q) => Y(q.l, mo) - q.c).filter((v) => v > fy + 2), fy + 6);
      // The ceiling is open over each stair, so that nothing cuts the way or the view.
      const open = (x: number, z: number) => b.stairs.some((s) => { const k = (level.get(s.to)!.y - level.get(s.from)!.y) / RISE, lo = Y(s.from, mo), a = (x - s.at[0]) * s.dir; return lo < fy + 3 && lo + k * RISE > fy + 3 && Math.abs(z - s.at[1]) < 1.7 && a > 2 && a < RUN * k + 1.5; });
      ceiling(f.x[0], f.x[1], f.z[0], f.z[1], fy, Math.min(5.1, over - fy), open);
      if (fy < 0) for (const [ax, az, len, along] of [[f.x[0], f.z[0], f.x[1] - f.x[0], true], [f.x[0], f.z[1], f.x[1] - f.x[0], true], [f.x[0], f.z[0], f.z[1] - f.z[0], false], [f.x[1], f.z[0], f.z[1] - f.z[0], false]] as const) for (let d = 0.5; d < len; d++) {
        const x = along ? ax + d : ax, z = along ? az : az + d;
        // Open only where the way or a stair goes through the wall, not where it runs beside it.
        const nx = along ? 0 : ax > (f.x[0] + f.x[1]) / 2 ? 1 : -1, nz = along ? (az > (f.z[0] + f.z[1]) / 2 ? 1 : -1) : 0;
        if (offRoute(new THREE.Vector3(x + nx * 1.6, fy, z + nz * 1.6).applyMatrix4(M)) > 3.4 && !b.stairs.some((s) => { const a = (x + nx - s.at[0]) * s.dir; return Math.abs(z + nz * 1.2 - s.at[1]) < 1.3 && a > -1 && a < RUN + 1; })) side(1, 5.4, x, fy + 2.6, z, along ? (az > (f.z[0] + f.z[1]) / 2 ? Math.PI : 0) : ax > (f.x[0] + f.x[1]) / 2 ? -Math.PI / 2 : Math.PI / 2);
      }
    }
    /** A wall that is seen only from the inside, so it never stands before the camera. */
    function side(len: number, h: number, x: number, yy: number, z: number, turn: number) {
      const k = new THREE.Mesh(new THREE.PlaneGeometry(len, h).rotateY(turn).translate(x, yy, z).applyMatrix4(M).toNonIndexed(), m.mWall), n = k.geometry.attributes.position.count, c = (m.mWall as THREE.MeshLambertMaterial).color;
      k.geometry.deleteAttribute('uv');
      k.geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => c.toArray()).flat(), 3));
      k.geometry.setAttribute('aSurf', new THREE.Float32BufferAttribute(new Array(n).fill(4), 1));
      inside.push(k.geometry);
    }
    function ceiling(a0: number, a1: number, c0: number, c1: number, floor: number, h: number, open: (x: number, z: number) => boolean) {
      const cy = floor + h, step = 1.2, nx = Math.floor((a1 - a0) / step), nz = Math.floor((c1 - c0) / step), sx = (a1 - a0) / nx, sz = (c1 - c0) / nz;
      for (let j = 0; j < nz; j++) {
        const z = c0 + sz * (j + 0.5);
        for (let i = 0, from = -1; i <= nx; i++) {
          const free = i < nx && !open(a0 + sx * (i + 0.5), z);
          if (free && from < 0) from = i;
          if (!free && from >= 0) { add((i - from) * sx, 0.06, sz, m.mPanel, a0 + (sx * (from + i)) / 2, cy, z); from = -1; }
          if (free && i % 3 === 1 && j % 3 === 1) { add(1.1, 0.05, 0.28, m.mGlow, a0 + sx * (i + 0.5), cy - 0.045, z); if ((i + j) % 2 === 0) glow1(a0 + sx * (i + 0.5), cy, z, floor, 3); }
        }
      }
      // The edge of the ceiling, as high as the space above it.
      for (const z of [c0, c1]) add(a1 - a0, 0.95, 0.16, m.mWall, (a0 + a1) / 2, cy + 0.4, z);
      for (const x of [a0, a1]) add(0.16, 0.95, c1 - c0, m.mWall, x, cy + 0.4, (c0 + c1) / 2);
    }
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

  const nearGate = (w: World, p: THREE.Vector3, d: number) => w.gates.some((g) => g.cabs.some((c) => Math.abs(c.y - p.y) < 2 && c.distanceTo(p) < d));

  /** Benches, bins, plants, machines, a stall, lamps and railings. The way, the stairs, the gates and the doors stay free. */
  function furnish(b: SceneData['buildings'][number], M: THREE.Matrix4, g: THREE.Group, trim: (m: THREE.Mesh) => void, offRoute: (p: THREE.Vector3) => number, deckAt: (p: THREE.Vector3, own: string, above?: number) => boolean, w: World, lamps: { p: THREE.Vector3; floor: number; r: number }[], line: string, putAt: (name: string, m: THREE.Matrix4) => void, tint: (c: THREE.ColorRepresentation) => THREE.Color) {
    const bi = S.buildings.indexOf(b), paint = new Map<string, THREE.Material>(), mat = (c: string) => { let m = paint.get(c); if (!m) paint.set(c, (m = surfOf(flat(c === '#fff3d2' ? c : tint(c)), c === '#fff3d2' ? 'glow' : c === '#b9bec2' ? 'steel' : c === '#8f8b84' || c === '#a19d95' ? 'concrete' : 'paint'))); return m; };
    const spot = (f: { level: string; x: [number, number]; z: [number, number]; hole?: [number, number, number, number]; doors?: { z: number } }, x: number, z: number, r: number, edge: number) => {
      if (x - r < f.x[0] || x + r > f.x[1] || z - edge < f.z[0] || z + edge > f.z[1]) return null;
      if (f.hole && x + r > f.hole[0] - 1 && x - r < f.hole[1] + 1 && z + r > f.hole[2] - 0.4 && z - r < f.hole[3] + 0.4) return null;
      if (f.doors && Math.abs(z - f.doors.z) < 2 + edge / 2) return null;
      if (b.stairs.some((s) => (s.from === f.level || s.to === f.level) && Math.abs(z - s.at[1]) < 1.2 + r && (x - s.at[0]) * s.dir > -3 - r && (x - s.at[0]) * s.dir < RUN + 2.5 + r)) return null;
      if (b.pillars.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.3 + r) || b.numbers.some((n) => n.level === f.level && Math.hypot(n.at[0] - x, n.at[1] - z) < 1 + r)) return null;
      const p = new THREE.Vector3(x, Y(f.level, 'walk'), z).applyMatrix4(M);
      return offRoute(p) < r + (eye ? 0.6 : 1.15) || nearGate(w, p, 2.4 + r) || w.solids.some((s) => Math.abs(s.p.y - p.y) < 2 && s.p.distanceTo(p) < s.r + r + 0.5) ? null : p;
    };
    const set = (kind: string, x: number, z: number, p: THREE.Vector3, turn: number) => {
      const it = ITEMS[kind], h = new THREE.Group();
      h.position.set(x, Y0(p), z); h.rotation.y = turn;
      const model = eye ? `prop_${kind}` : '';
      if (kit[model]) putAt(model, M.clone().multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, p.y, z)));
      else it.make((ww, hh, dd, c, dx, dy, dz) => { const m = box(ww, hh, dd, mat(c), dx, dy, dz); m.userData.noEdge = ww * hh * dd < 0.05; h.add(m); }, line);
      g.add(h);
      w.solids.push({ p, r: it.r });
      if (kind === 'plant' && !kit[model]) w.pots.push(p);
      if (!kit[model]) w.feet.push({ p, r: it.r });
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
      if (!eye) for (const x of [0.5, 0.36, 0.64, 0.22, 0.78, 0.12, 0.88].map((k) => x0 + (x1 - x0) * k)) { let hit = false; for (const z of lanes) { const q = spot(p, x, z, 1.7, 0.6); if (!q) continue; const h = nameBoard(words, line, hexOf(cssColour(lines[b.line].on))); h.applyMatrix4(M.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2 - (z > mid ? 0.0 : 0)).setPosition(x, q.y, z))); w.root.add(h); w.solids.push({ p: q, r: 1.6 }); hit = true; break; } if (hit) break; }
      for (let x = x0 + 4, i = 0; x < x1 - 2; x += 7, i++) find(p, ['bench', 'plant', 'bench', 'bins'][i % 4], x, lanes, (z) => (z >= mid ? 0 : Math.PI), 2);
      // The name of the station hangs from the roof.
      if (eye && b.roofs.length) for (let x = x0 + 8; x < x1 - 5; x += 17) { const h = board(words, line, hexOf(cssColour(lines[b.line].on)), 0.42, 1.6); h.applyMatrix4(M.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, Y(p.level, 'walk') + 3.05, mid))); w.root.add(h); w.near.push(h); }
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
      for (let x = x0 + 3, i = 0; x < x1 - 2; x += along ? 7.5 : 6, i++) { find(f, ['plant', 'bench', 'bins'][i % 3], x, [wall[0], z0 + 3, wall[1]], face, 2); find(f, ['bench', 'plant', 'bins'][i % 3], x, [wall[1], z1 - 3, mid], face, 2); }
    }
    void trim;
  }
  const nameOf = (i: number) => { const s = data.lines[i].sub; return s.includes(', ') ? s.split(', ').pop()! : !s || /^Lines? /.test(s) ? data.place : s; };

  /** Blocks around the station. They stand for "a city", not for real buildings. */
  function city(night: boolean, tint: (c: THREE.ColorRepresentation) => THREE.Color, green: THREE.Vector3[]): THREE.Mesh {
    const all = new THREE.Box3(), keep: THREE.Box3[] = [];
    const rect = (x0: number, x1: number, z0: number, z1: number, M?: THREE.Matrix4, gap = 9) => { const b = new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 1, z1)); if (M) b.applyMatrix4(M); all.union(b); keep.push(b.expandByVector(new THREE.Vector3(gap, 99, gap))); };
    for (const b of S.buildings) { const M = place(b); for (const f of [...b.tracks.map((t) => ({ level: t.level, x: [t.x[0] - 60, t.x[1] + 60], z: [t.z, t.z] })), ...b.platforms, ...b.floors]) if (level.get(f.level)!.y > -1) rect(f.x[0], f.x[1], f.z[0], f.z[1], M); }
    for (const l of S.links) l.points.slice(1).forEach((p, i) => { const q = l.points[i]; rect(Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])); });
    for (const s of S.ground ?? []) rect(s.x[0], s.x[1], s.z[0], s.z[1], undefined, 1);
    for (const r of S.roads) keep.push(new THREE.Box3(new THREE.Vector3(r.x[0] - 80, -99, r.z[0] - 3), new THREE.Vector3(r.x[1] + 80, 99, r.z[1] + 3)));
    const list: Parameters<typeof cityMesh>[0] = [], spot = new THREE.Box3(), STEP = 18, FAR = 126;
    for (let x = all.min.x - FAR, i = 0; x < all.max.x + FAR; x += STEP) for (let z = all.min.z - FAR; z < all.max.z + FAR; z += STEP, i++) {
      const away = Math.max(all.min.x - x, x - all.max.x, all.min.z - z, z - all.max.z), low = luck(i + 0.33) < 0.4;
      const w = 10 + luck(i) * 5, d = 10 + luck(i + 0.3) * 4, h = low ? 5 : 10 + luck(i + 0.6) ** 2 * (away > 60 ? 62 : 26);
      spot.min.set(x - w / 2 - 1, 0, z - d / 2 - 1); spot.max.set(x + w / 2 + 1, h, z + d / 2 + 1);
      if (keep.some((k) => k.intersectsBox(spot))) continue;
      if (luck(i + 0.9) < 0.2) { for (let k = 0; k < 4; k++) green.push(new THREE.Vector3(x + (luck(i + k) - 0.5) * 13, 0, z + (luck(i + k * 2 + 0.5) - 0.5) * 13)); continue; }
      list.push({ x, z, w, d, h: Math.round(h / 3.1) * 3.1, i });
    }
    return cityMesh(list, tint, night, eye);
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
        poster(b, f, (x, z) => !b.stairs.some((s) => Math.abs(s.at[1] - z) < 2.4 && (x - s.at[0]) * s.dir > -3 && (x - s.at[0]) * s.dir < RUN + 1) && !b.pillars.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.5) && !nearGate(w, W3(x, y, z), 3));
        // Some people stop and talk, or look at a phone.
        for (let i = 0; i < (f.x[1] - f.x[0]) / 2.5; i++) {
          const x = f.x[0] + 1.5 + roll() * (f.x[1] - f.x[0] - 3), z = f.z[0] + 1.5 + roll() * (f.z[1] - f.z[0] - 3), at3 = W3(x, y, z), d = toRoute(at3);
          if (d < 1.6 || b.stairs.some((s) => Math.abs(z - s.at[1]) < 1.8 && (x - s.at[0]) * s.dir > -3 && (x - s.at[0]) * s.dir < RUN + 2) || b.pillars.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.7) || nearGate(w, at3, 2)) continue;
          spots.push({ p: at3, face: roll() * 6.28, d });
        }
        for (let i = 0, n = 0; i < 40 && n < (small ? 3 : 5); i++) {
          // A hall with ticket gates: walk through the middle of a gate.
          const back = M.clone().invert(), lanes = w.gates.filter((k) => Math.abs(k.lanes[0].p.y - y) < 1).flatMap((k) => k.lanes.map((l) => l.p.clone().applyMatrix4(back))).filter((p) => p.x > f.x[0] && p.x < f.x[1] && p.z > f.z[0] && p.z < f.z[1]).map((p) => (along ? p.z : p.x));
          const free1 = (along ? f.z[0] : f.x[0]) + 1 + roll() * ((along ? f.z[1] - f.z[0] : f.x[1] - f.x[0]) - 2), lane = lanes.length ? lanes[Math.floor(roll() * lanes.length)] : free1;
          const from = (along ? f.x[0] : f.z[0]) + 1, to = (along ? f.x[1] : f.z[1]) - 1, pt = (d: number): [number, number] => (along ? [d, lane] : [lane, d]);
          let ok = true, inWay = 0;
          for (let d = from; d <= to && ok; d += 0.7) {
            const [x, z] = pt(d);
            ok = clear(W3(x, y, z), 0.5) && !b.stairs.some((s) => (s.from === f.level || s.to === f.level) && Math.abs(z - s.at[1]) < 1.5 && (x - s.at[0]) * s.dir > -2.2 && (x - s.at[0]) * s.dir < RUN + 2)
              && !b.pillars.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.7)
              && !w.gates.some((g) => g.cabs.some((c) => { const o = offGate(g, c, W3(x, y, z)); return o.level && o.along < 1 && o.side < 0.4; }));
            if (toRoute(W3(x, y, z)) < 0.95 && ++inWay > 5) ok = false; // they may cross the reader's way, not walk in it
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
    // The way in. Each check has a guard and somebody who reads the X-ray picture; a busy one has a queue of passengers too.
    for (const c of w.checks) {
      const at0 = (u: number, v: number, u1: number, v1: number) => { const p = c.at(u, v), q = c.at(u1, v1); return { path: [p], face: Math.atan2(-(q.z - p.z), q.x - p.x) }; };
      list.push({ kind: 'guard', check: c, ...at0(AT.frisk + 0.72, -0.5, AT.frisk, 0) }, { kind: 'guard', ...at0(1.75, 2.75, 1.75, 0) });
      if (!c.busy) continue;
      const pts = [c.at(-2.6, 0), c.at(c.gate + 1.4, 0)];
      let slow: Passenger['slow'];
      const long = () => pts.slice(1).reduce((n, q, i) => n + q.distanceTo(pts[i]), 0);
      for (const [i, t] of (c.tail ?? []).entries()) {
        const q = new THREE.Vector3(t[0], Y(t[2], mo), t[1]), a = pts.at(-1)!, before = c.tail![i - 1];
        if (Math.abs(q.y - a.y) < 2) { pts.push(q); continue; }
        if (mo === 'plan' && level.get(t[2])!.sheet !== level.get(before[2])!.sheet) break;
        const low = a.y < q.y ? a : q, high = low === a ? q : a, from = long(), N = 26, foot = low.clone(), top = high.clone();
        for (let k = 1; k <= N; k++) { const e = low === a ? k / N : 1 - k / N; pts.push(foot.clone().lerp(top, e).setY(foot.y + (stepHeight(e * RUN) / RISE) * (top.y - foot.y))); }
        const belt = S.buildings.some((b) => b.stairs.some((s) => s.kind === 'escalator' && new THREE.Vector3(s.at[0], Y(s.from, mo), s.at[1]).applyMatrix4(place(b)).distanceTo(foot) < 1));
        slow = { from, to: long(), speed: belt ? BELT * (Math.hypot(RUN, RISE) / RUN) : 0.7, stand: belt };
      }
      const stops = [{ d: 2.6 + AT.drop, act: 'drop' }, { d: 2.6 + AT.frisk, act: 'frisk' }, { d: 2.6 + AT.pick, act: 'pick' }, { d: 2.6 + c.gate - TAP, act: 'tap' }] as { d: number; act: Act }[];
      const time = (long() - (slow ? slow.to - slow.from : 0)) / 1.1 + (slow ? (slow.to - slow.from) / slow.speed : 0) + stops.reduce((n, s) => n + HOLD[s.act], 0), n = Math.max(3, Math.floor(time / (small ? 8 : 6)));
      for (let i = 0; i < n; i++) list.push({ kind: (['commuter', 'kurta', 'commuter'] as const)[i % 3], path: pts, speed: 1.1, at: i / n, check: c, stops, slow });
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
    if (w.checks.length) {
      w.bags = new THREE.InstancedMesh(kit.bag[0].g, new THREE.MeshLambertMaterial(), list.length + 1);
      // One for each passenger, in the colour of their bag, and the last one for the reader.
      w.crowd.people.forEach((p, i) => w.bags!.setColorAt(i, p.tone));
      w.bags.setColorAt(list.length, cssColour('--signal').multiplyScalar(0.8));
      w.bags.frustumCulled = false;
      g.add(w.bags);
    }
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
    if (mo === 'walk') shade(g);
    w.root.add(g);
    // The reader's own figure, now as a person.
    w.you.clear();
    const me = figure(people!, cssColour('--signal'), markMap, !S.links.every((l) => l.built));
    if (mo === 'plan') me.group.scale.setScalar(1.7);
    if (mo === 'walk') shade(me.group);
    w.you.add(me.group);
    w.pose = me.pose;
    w.crowd.update(clock, 0);
    moveWayIn(w, 0, mine(w));
  }

  /** The arrow path and the signs of one direction. */
  /** The line the walker follows. In the walk a corner on a floor is a bend, as people walk it. The marks say where each step ends. */
  function trace(w: World, mo: Mode) {
    const pts: { p: THREE.Vector3; end: boolean }[] = [];
    for (const s of data.ways[way].steps) {
      for (const q of line3(s.path, mo)) if (!pts.length || pts.at(-1)!.p.distanceTo(q) >= 0.01) pts.push({ p: q, end: false });
      pts.at(-1)!.end = true;
    }
    w.curve = []; w.cum = [0]; w.marks = [0]; w.zones = [];
    const add = (q: THREE.Vector3) => {
      const last = w.curve.at(-1);
      if (last && last.distanceTo(q) < 1e-4) return;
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
    };
    pts.forEach(({ p, end }, i) => {
      const a = pts[i - 1]?.p, b = pts[i + 1]?.p, level1 = (q?: THREE.Vector3) => q && Math.abs(q.y - p.y) < 0.05;
      const bend = mo === 'walk' && level1(a) && level1(b) ? Math.min(1.5, a.distanceTo(p) * 0.46, b.distanceTo(p) * 0.46) : 0;
      if (bend < 0.1) { add(p); if (end) w.marks.push(w.cum.at(-1)!); return; }
      const from = p.clone().lerp(a, bend / a.distanceTo(p)), to = p.clone().lerp(b, bend / b.distanceTo(p)), arc = new THREE.QuadraticBezierCurve3(from, p, to), N = 12;
      if (from.distanceTo(to) > bend * 1.99) { add(p); if (end) w.marks.push(w.cum.at(-1)!); return; } // straight on
      for (let k = 0; k <= N; k++) { add(arc.getPoint(k / N)); if (end && k === N / 2) w.marks.push(w.cum.at(-1)!); }
    });
  }

  /** The green way of the walk: one band from the train to the train, painted on the floor, so light and shadow fall on it too. */
  function paintWay(w: World) {
    const steps = data.ways[way].steps, all = w.cum.at(-1)!, first = w.curve[0].distanceTo(w.curve[1]), last = w.curve.at(-1)!.distanceTo(w.curve.at(-2)!);
    // It starts behind the yellow line and stops in front of it.
    const s0 = steps[0].go === 'off' ? Math.min(1.5, first * 0.8) : 0.4, s1 = all - (steps.at(-1)!.go === 'board' ? Math.min(1.5, last * 0.8) : 0.4);
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    const put = (p: THREE.Vector3, u: number, v: number) => { pos.push(p.x, p.y, p.z); nor.push(0, 1, 0); uv.push(u, v); return pos.length / 3 - 1; };
    const spots: number[] = [];
    for (let s = s0; s < s1; s += w.zones.some((z) => s > z.from - 0.5 && s < z.to + 0.5) ? 0.2 : 0.16) spots.push(s);
    spots.push(s1);
    let before = -1;
    const frame = (s: number) => {
      const p = at(w, s), f = at(w, s + 0.06).sub(at(w, s - 0.06)).setY(0).normalize();
      // On a stair the band is narrower and lies over the edges of the steps.
      const z = w.zones.find((q) => s > q.from - 0.4 && s < q.to + 0.4), k = z ? Math.min(THREE.MathUtils.smoothstep(s, z.from - 0.4, z.from + 0.6), 1 - THREE.MathUtils.smoothstep(s, z.to - 0.6, z.to + 0.4)) : 0;
      p.y += (eye ? 0.034 : 0.022) + 0.2 * k;
      return { p, f, side: new THREE.Vector3(-f.z, 0, f.x), half: (eye ? BAND_EYE : BAND) * (1 - 0.42 * k) };
    };
    for (const s of spots) {
      const { p, side, half } = frame(s), u = s / PACE_M, i = put(p.clone().addScaledVector(side, -half), u, 0);
      put(p.clone().addScaledVector(side, half), u, 1);
      if (before >= 0) idx.push(before, before + 1, i + 1, before, i + 1, i);
      before = i;
    }
    // Round ends.
    for (const [s, dir] of [[s0, -1], [s1, 1]] as const) {
      const { p, f, side, half } = frame(s), u = s / PACE_M, N = 14, rings = [1, 0.92, 0.84, 0.76, 0];
      const grid = rings.map((r) => Array.from({ length: N + 1 }, (_, k) => { const a = Math.PI * (k / N); return put(p.clone().addScaledVector(side, -Math.cos(a) * r * half).addScaledVector(f, Math.sin(a) * r * half * dir), u, Math.min((1 - r) / 2, 0.14)); }));
      for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < N; k++) { const q = [grid[r][k], grid[r][k + 1], grid[r + 1][k + 1], grid[r + 1][k]]; idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    }
    const g = new THREE.BufferGeometry();
    for (const [name, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    g.setIndex(idx);
    const tex = paintedWay(!data.ways[way].checked);
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.16, roughness: 0.62, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    mesh.receiveShadow = true; mesh.renderOrder = 3;
    w.route.add(mesh);
    w.ribbons = [{ mesh, tex }];
  }

  function buildRoute(w: World, mo: Mode) {
    wipe(w.route);
    w.route = new THREE.Group();
    w.root.add(w.route);
    const pal = palette(), R = data.ways[way], hw = 1.15;
    w.ribbons = mo === 'walk' ? [] : R.steps.map((s) => {
      const pts = line3(s.path, mo), pos: number[] = [], uv: number[] = [];
      let u = 0;
      pts.slice(1).forEach((end, i) => {
        const a = pts[i].clone(), b = end.clone(), flatLen = Math.hypot(b.x - a.x, b.z - a.z);
        if (flatLen < 0.01) return; // the gap between two sheets
        const steep = Math.abs(b.y - a.y) / flatLen > 0.2, dir = b.clone().sub(a).normalize();
        const w2 = steep ? 0.5 : hw;
        const lift = steep ? 0.34 : 0.22; a.y += lift; b.y += lift;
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
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, opacity: 1, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      // Seen faintly through a floor, so the way never disappears.
      const ghost = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: pal.ink, side: THREE.DoubleSide, transparent: true, opacity: 0.16, depthTest: false, fog: false }));
      mesh.renderOrder = 3; ghost.renderOrder = 2;
      w.route.add(ghost, mesh);
      return { mesh, ghost, tex };
    });
    if (mo === 'walk') for (const b of S.buildings) for (const s of b.signs) {
      if (s.way && s.way !== R.id) continue;
      const m = board(s.text, hexOf(cssColour(lines[b.line].css)), hexOf(cssColour(lines[b.line].on)), 0.85, s.drop ? 0.1 : 1);
      const p = new THREE.Vector3(s.at[0], Y(s.level, mo), s.at[1]).applyMatrix4(place(b).setPosition(place(b).elements[12], 0, place(b).elements[14]));
      m.position.set(p.x, p.y + 3.55 - (s.drop ?? 0) * 0.7, p.z);
      // It faces the people who come along the way.
      const way1 = R.steps.flatMap((q) => line3(q.path, mo)), sg = new THREE.Line3(), nr = new THREE.Vector3(); let best = 1e9;
      way1.slice(1).forEach((q, i) => { const d = sg.set(way1[i], q).closestPointToPoint(p, true, nr).distanceTo(p), v = q.clone().sub(way1[i]); if (d < best - 0.01 && Math.hypot(v.x, v.z) > 1) { best = d; m.rotation.y = Math.atan2(-v.x, -v.z); } });
      m.userData.board = true;
      w.route.add(m);
    }
    trace(w, mo);
    if (mo === 'walk') paintWay(w);
    w.stops = [];
    // Where the reader's way goes through a security check or a ticket gate, the walker does what everybody does there.
    const seg = new THREE.Line3(), near = new THREE.Vector3();
    const meet = (p: THREE.Vector3, way: THREE.Vector3, both: boolean, reach: number) => {
      for (let i = 1; i < w.curve.length; i++) {
        const a = w.curve[i - 1], b = w.curve[i], k = b.clone().sub(a).normalize().dot(way);
        if ((both ? Math.abs(k) : k) > 0.9 && seg.set(a, b).closestPointToPoint(p, true, near).distanceTo(p) < reach) return w.cum[i - 1] + a.distanceTo(near);
      }
      return null;
    };
    for (const c of w.checks) for (const act of ['drop', 'frisk', 'pick'] as const) { const s = meet(c.at(AT[act], 0), c.at(1, 0).sub(c.at(0, 0)), false, 0.3); if (s !== null) w.stops.push({ s, act, check: c }); }
    for (const g of w.gates) for (const l of g.lanes) { const s = meet(l.p, g.through, true, 0.3); if (s !== null) w.stops.push({ s: Math.max(0, s - TAP), act: 'tap' }); }
    w.stops.sort((a, b) => a.s - b.s);
    if (mo === 'walk') for (const k of w.stops) if (k.act === 'tap') {
      const m = goMark(true), p = at(w, k.s), f = at(w, k.s + 0.4).sub(p).setY(0).normalize();
      m.position.copy(p).addScaledVector(f, 0.35); m.rotation.y = Math.atan2(-f.x, -f.z);
      m.children.forEach((o, i) => { o.visible = i === 1 || i === 2; o.position.x = 0.5; o.position.y = 1.38; });
      w.route.add(m);
    }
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
  // ---------- the reader at the security check and the gates ----------
  /** At the scanner the camera goes round on the belt's side, and then to the front: nothing hides the walker, and the bag stays in view. */
  let aside = 0, swing = 0;
  const light = lamp();
  scene.add(light.sprite);
  const wantAside = (w: World) => {
    const near = w.stops.find((k) => k.act === 'drop'), far = w.stops.find((k) => k.act === 'pick');
    return near && far && cur.s > near.s - 1.6 && cur.s < far.s + 0.3 ? -Math.sign(near.check!.yaw) * (cur.s < near.s + 0.4 ? 0.8 : 2.2) : 0;
  };
  let doing: { k: World['stops'][number]; t: number } | null = null, passed = -1, sinceDrop = 99;
  const fresh = (all: boolean) => { doing = null; aside = swing = 0; sinceDrop = 99; light.off(); if (all) passed = -1; };
  /** What the walker does now, and where their bag is. */
  function mine(w: World) {
    const drop = w.stops.find((k) => k.act === 'drop'), pick = w.stops.find((k) => k.act === 'pick');
    // Away from the moment they stop at the belt, until they have it on their back again.
    const away = drop && pick && (doing?.k === drop || doing?.k === pick || (passed > drop.s - 0.01 && passed < pick.s - 0.01 && cur.s > drop.s - 0.05 && cur.s < pick.s + 0.05));
    const bag = away ? bagSpot(drop.check!, doing?.k === drop ? doing.t : sinceDrop, doing?.k === pick ? doing.t : -1) : null;
    return { ...(doing ? gesture(doing.k.act, doing.t) : REST), side: doing?.k.check?.yaw ?? 0, bag };
  }
  const bagTurn = new THREE.Quaternion(), bagSize = new THREE.Vector3();
  /** Gates open for whoever has tapped, the guard's detector moves over whoever stands there, and the bags ride the belt. */
  function moveWayIn(w: World, dt: number, my: ReturnType<typeof mine>) {
    const crowd1 = w.crowd?.people ?? [];
    if (w.flaps) {
      let i = 0, moved = dt === 0;
      for (const g of w.gates) {
        const by = crowd1.filter((p) => { if (p.path.length < 2) return false; const o = offGate(g, g.cabs[0], p.now); return o.level && o.along < TAP + 0.25; });
        for (const l of g.lanes) {
          const here = (p: THREE.Vector3, tapped: boolean) => { const o = offGate(g, l.p, p); return o.level && o.side < 0.4 && o.along < (tapped ? TAP + 0.25 : 1.05); };
          const open = here(w.you.position, doing?.k.act === 'tap' && doing.t > 0.45) || by.some((p) => here(p.now, p.doing?.act === 'tap' && p.doing.t > 0.45));
          if (Math.abs((open ? 1 : 0) - l.open) < 0.002 && dt > 0) { i += 2; continue; } // this lane rests
          moved = true;
          l.open += ((open ? 1 : 0) - l.open) * (dt > 0 ? 1 - Math.exp(-dt * (open ? 11 : 6)) : 1);
          for (const q of [0, 1]) {
            const side = (q ? 1 : -1) * 0.5;
            // The model's fan points to its own -z: turn it to the middle of the lane. An open fan is folded into its cabinet.
            w.flaps.setMatrixAt(i++, mx.makeRotationY(g.turn + (q ? 0 : Math.PI)).scale(bagSize.set(1, 1, 1 - 0.74 * l.open)).setPosition(l.p.x - g.through.z * side, l.p.y, l.p.z + g.through.x * side));
          }
        }
      }
      if (moved) w.flaps.instanceMatrix.needsUpdate = true;
    }
    for (const c of w.checks) {
      const p = crowd1.find((q) => q.check === c && q.doing?.act === 'frisk');
      c.frisk = doing?.k.act === 'frisk' && doing.k.check === c ? doing.t : p?.doing?.t ?? -1;
    }
    if (w.bags) {
      crowd1.forEach((p, i) => { w.bags!.setMatrixAt(i, mx.compose(p.bag?.p ?? UP, bagTurn.setFromAxisAngle(UP, p.bag?.face ?? 0), bagSize.setScalar(p.bag ? 1 : 0))); });
      const n = crowd1.length;
      w.bags.setMatrixAt(n, mx.compose(my.bag?.p ?? UP, bagTurn.setFromAxisAngle(UP, my.bag?.face ?? 0), bagSize.setScalar(my.bag ? 1.05 : 0)));
      w.bags.count = n + 1;
      w.bags.instanceMatrix.needsUpdate = true;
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
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -400, 800), persp = new THREE.PerspectiveCamera(50, 1, 0.4, 420);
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
    if (s.go === 'board') return b;
    // Nobody waits in a ticket gate: the step ends when the walker is out of it.
    const tap = w.stops.find((k) => k.act === 'tap' && k.s > a && k.s < b), clear = tap ? Math.min(tap.s + TAP + 1.5, next ? next.from - 0.3 : b + 1) : 0;
    return Math.max(a + 1, b - (next ? 1.4 : 0.8), clear);
  }
  const startOf = (w: World, i: number) => (i <= 0 ? 0 : stopOf(w, i - 1));

  // The walker: a steady pace, slower before a stair, and still on an escalator while the steps do the work.
  let pace = 0, there = true, trip = 1, stopped = false, rate = 1;
  function stride1(w: World, dt: number) {
    if (!stopped) sinceDrop += dt;
    if (doing) {
      const t0 = doing.t, { act } = doing.k;
      pace = 0;
      if (!stopped) doing.t += dt;
      const now1 = doing.t, at0 = (x: number) => t0 <= x && now1 > x;
      if (act === 'drop' && at0(BEAT.land)) sound.thud();
      if (act === 'pick' && at0(BEAT.lift)) sound.rustle();
      if (act === 'tap' && at0(BEAT.read)) {
        // The reader is on the cabinet at the walker's right hand.
        const r = w.you.rotation.y, f = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r));
        light.on(w.you.position.clone().addScaledVector(f, TAP - 0.76).addScaledVector(new THREE.Vector3(-f.z, 0, f.x), 0.5).setY(w.you.position.y + 0.95));
        sound.beep(); sound.fans();
      }
      if (doing.t >= HOLD[doing.k.act]) { passed = doing.k.s; doing = null; }
      return;
    }
    const k = w.stops.find((q) => q.s > passed + 0.01 && q.s > cur.s - 0.05 && q.s < goal.s + 0.01);
    const left = (k ? k.s : goal.s) - cur.s;
    if (k && Math.abs(left) < 0.02) { cur.s = k.s; doing = { k, t: 0 }; if (k.act === 'drop') sinceDrop = 0; onAct(k.act); return; }
    if (Math.abs(left) < 0.02) { cur.s = goal.s; pace = 0; if (!there) { there = true; onArrive(); } return; }
    const z = w.zones.find((q) => cur.s > q.from && cur.s < q.to), soon = w.zones.find((k) => k.from >= cur.s && k.from - cur.s < 1.6);
    const top = z ? (z.belt ? BELT * (Math.hypot(RUN, RISE) / RUN) : 0.95) : soon ? 1.25 : trip;
    const want = stopped ? 0 : Math.min(top, Math.sqrt(2 * 1.3 * Math.abs(left)) + 0.03);
    pace += (want - pace) * (1 - Math.exp(-dt * (want < pace ? 5 : 2.4)));
    const s0 = cur.s;
    cur.s += Math.sign(left) * Math.min(Math.abs(left), pace * dt);
    const drop = w.stops.find((q) => q.act === 'drop'), frame = drop ? drop.s + AT.frame - AT.drop : 0;
    if (drop && s0 < frame && cur.s >= frame) { light.on(drop.check!.at(AT.frame, 0, 2.46)); sound.pass(); }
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
  /** Between the walls of a stair into the ground there is no room beside the walker: the camera comes back behind them, and turns out again after it. */
  const roomToTurn = (p: THREE.Vector3) => {
    let k = 1;
    for (const s of S.ground ?? []) if (s.hole) {
      const [a, b, c, d] = s.hole, away = Math.hypot(Math.max(a - p.x, 0, p.x - b), Math.max(c - p.z, 0, p.z - d));
      k = Math.min(k, 1 - THREE.MathUtils.smoothstep(-p.y, 0.1, 1.6) * (1 - THREE.MathUtils.smoothstep(away, 3, 9)));
    }
    return k;
  };
  let beat = false, still1 = true, slow = 0, sharp = Math.min(window.devicePixelRatio, 1.75);
  /** A device that cannot keep up gets a picture with fewer points, in two steps, and keeps it. */
  const ease = (dt: number) => {
    slow = Math.max(0, slow + (dt > 1 / 38 ? dt : -dt * 2));
    if (slow > 1.4 && sharp > 1) { sharp = sharp > 1.3 ? 1.25 : 1; slow = 0; stage.renderer.setPixelRatio(sharp); }
  };
  const mid3 = new THREE.Vector3(), camP = new THREE.Vector3(), camL = new THREE.Vector3(), camPv = new THREE.Vector3(), camLv = new THREE.Vector3();
  let camOn = false, camDt = 0;
  function setCam() {
    const w = now(), p = at(w, cur.s);
    w.you.position.copy(p);
    const ahead = at(w, cur.s + 0.5).sub(at(w, cur.s - 0.5)).setY(0);
    const my = mode === 'walk' ? mine(w) : null;
    if (ahead.lengthSq() > 0.01) w.you.rotation.y = Math.atan2(-ahead.z, ahead.x) + (my ? my.yaw * my.side : 0);
    if (mode === 'walk') {
      host.closest<HTMLElement>('[data-stage]')!.toggleAttribute('data-under', p.y < -2.5);
      if (w.sky) w.sky.visible = p.y > -2.5 || persp.position.y > 0;
      if (scene.fog) scene.fog.color.copy(p.y < -2.5 ? hall : haze);
      const dir = at(w, cur.s + 9).sub(at(w, cur.s - 6)), rise = at(w, cur.s + 9).y - p.y;
      dir.setY(0);
      if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
      dir.normalize();
      // The camera goes where the walker went, some metres behind and above. So it rides the stairs with them, and never enters a floor, a wall or a train.
      const back = 7.5 / cur.zoom, turn = (cur.az - HOME) * roomToTurn(p) + aside, along = Math.max(0, Math.cos(turn)), behind = new THREE.Vector3();
      // Before the walk begins there is no way behind. Then the camera waits on the platform, in line with the way, not over the train.
      const door = data.ways[way].steps[0].go === 'off' ? w.marks[1] : 0, lane = at(w, door + 3.4).sub(at(w, door + 1.6)).setY(0).normalize();
      for (const k of [-2.4, -1.2, 0, 1.2, 2.4]) { const s = cur.s - back + k; behind.addScaledVector(s < door ? at(w, door).addScaledVector(lane, s - door) : at(w, s), 0.2); }
      const off = behind.clone().sub(p), low = off.y;
      off.setY(0);
      if (off.length() < 5 / cur.zoom) off.addScaledVector(dir, off.length() - 5 / cur.zoom); // the way folds back: stay behind
      off.applyAxisAngle(UP, turn);
      dir.applyAxisAngle(UP, turn);
      persp.position.copy(p).add(off);
      persp.position.y += low * along;
      persp.position.y += Math.max(3.6 / Math.sqrt(cur.zoom), 4.2 * Math.min(1, Math.abs(Math.sin(turn)) * 1.6)); // turned to the side it stays above the train
      w.sky?.position.copy(persp.position);
      // A sign that is too near would fill the view, so it fades. A sign that is faded must not hide what is behind it.
      for (const o of w.route.children) if (o.userData.board) o.visible = o.position.distanceTo(persp.position) > 2.6;
      for (const o of w.near) o.visible = Math.hypot(o.position.x - persp.position.x, (o.position.z - persp.position.z) * 0.6) > 2.4;
      for (const v of w.veils) { const m = v.mesh.material as THREE.MeshStandardMaterial, want = v.box.containsPoint(p) || v.box.containsPoint(persp.position) ? 0 : 1; m.opacity += (want - m.opacity) * (reduced ? 1 : 0.07); m.depthWrite = m.opacity > 0.9; v.mesh.visible = m.opacity > 0.02; }
      sun.target.position.copy(p).addScaledVector(dir, 8);
      // The map moves in whole points of itself, along its own two sides: so a shadow edge stands still while the walker moves.
      const g = (REACH * 2) / sun.shadow.mapSize.x, c0 = sun.target.position, r = c0.dot(SIDE), u = c0.dot(TOP), d = c0.dot(SUN);
      c0.set(0, 0, 0).addScaledVector(SIDE, Math.round(r / g) * g).addScaledVector(TOP, Math.round(u / g) * g).addScaledVector(SUN, Math.round(d));
      sun.position.copy(sun.target.position).addScaledVector(SUN, 85);
      sun.target.updateMatrixWorld();
      const deep = THREE.MathUtils.smoothstep(-p.y, 1.5, 6); // the sun does not reach under the ground
      // Shadows cost a second drawing of the scene: none under the ground, and on a phone one for every two pictures.
      stage.renderer.shadowMap.needsUpdate = !eye && (!sun.shadow.map || (deep < 1 && (still1 || !phone || (beat = !beat)))); // without a first map nothing that takes shadows is drawn
      sun.intensity = SUNNY[dark ? 1 : 0] * (1 - deep); scene.environmentIntensity = 0.72 + 0.35 * deep;
      if (eye) {
        // Over the right shoulder, 35 mm. The camera has weight: it comes after the walker, and eases into each turn.
        const start = data.ways[way].steps[0].go === 'off' ? w.marks[1] : 0, back = 2.7 / cur.zoom, look = 5.5, s0 = Math.max(0, cur.s);
        const line = (s: number) => (s < start ? at(w, start).addScaledVector(lane, s - start) : at(w, s));
        const eyeAt = line(s0 - back).lerp(line(s0 - back * 0.5), 0.15), to = line(s0 + look).lerp(line(s0 + look * 0.5), 0.45), fwd = to.clone().sub(eyeAt).setY(0);
        if (fwd.lengthSq() < 1) fwd.copy(dir); fwd.normalize();
        const spinBy = cur.az - HOME + aside, flat2 = eyeAt.clone().sub(p).setY(0), low2 = Math.min(Math.max(eyeAt.y, p.y - 0.7), p.y + 0.45); // on a stair the camera stays near the walker's own height, so the walker stays in the picture
        if (flat2.length() < back * 0.75) flat2.addScaledVector(fwd, -(back * 0.75 - flat2.length()));
        const over = Math.min(1, Math.abs(aside) / 0.8); // at the scanner the camera looks over the machine
        // An escalator is narrow: there the camera stays between the handrails, and higher.
        const ride = Math.max(0, ...w.zones.filter((z) => z.belt).map((z) => Math.min(1, (cur.s - z.from + 1.6) / 1.6, (z.to + 4.6 - cur.s) / 1.6)));
        // On a steep stair down it looks further down, so the steps and the way stay in the picture.
        const run1 = Math.hypot(to.x - p.x, to.z - p.z), steep = THREE.MathUtils.smoothstep((p.y - to.y) / Math.max(1, run1), 0.56, 0.72) * (1 - ride);
        flat2.multiplyScalar(1 + 0.3 * over); flat2.applyAxisAngle(UP, spinBy); fwd.applyAxisAngle(UP, spinBy);
        const right = new THREE.Vector3(-fwd.z, 0, fwd.x), wantP = p.clone().add(flat2).addScaledVector(right, 0.62 - 0.46 * ride).setY(THREE.MathUtils.lerp(low2, p.y, 1 - Math.max(0, Math.cos(spinBy))) + 1.78 + 1.15 * over + 0.42 * ride + 0.5 * steep);
        const wantL = p.clone().addScaledVector(fwd, look).addScaledVector(right, 0.25).setY(THREE.MathUtils.lerp(p.y, to.y, 0.7 * Math.max(0, Math.cos(spinBy))) + 1.3 - 1.5 * over - 0.9 * ride - 1.6 * steep);
        // On the way down it looks ahead, not at the ground.
        { const d = Math.hypot(wantL.x - wantP.x, wantL.z - wantP.z); wantL.y = Math.max(wantL.y, wantP.y - d * (0.3 + 0.35 * over + 0.12 * ride + 0.32 * steep)); }
        // The walker stays in the picture, also where the way turns.
        { const vx = wantL.x - wantP.x, vz = wantL.z - wantP.z, wx = p.x - wantP.x, wz = p.z - wantP.z, off = Math.atan2(vx * wz - vz * wx, vx * wx + vz * wz), most = W < H ? 0.15 : 0.3, more = Math.sign(off) * Math.max(0, Math.abs(off) - most); if (more) wantL.sub(wantP).applyAxisAngle(UP, -more).add(wantP); }
        if (!camOn || wantP.distanceTo(camP) > 5 || still1) { camP.copy(wantP); camL.copy(wantL); camPv.set(0, 0, 0); camLv.set(0, 0, 0); camOn = true; }
        else for (let h = camDt; h > 0; h -= 1 / 120) { const q = Math.min(h, 1 / 120); camPv.addScaledVector(wantP.clone().sub(camP), 46 * q).multiplyScalar(Math.max(0, 1 - 13.6 * q)); camP.addScaledVector(camPv, q); camLv.addScaledVector(wantL.clone().sub(camL), 30 * q).multiplyScalar(Math.max(0, 1 - 11 * q)); camL.addScaledVector(camLv, q); }
        persp.position.copy(camP); persp.position.y += 0.012 * gait * Math.sin(stride * 2);
        w.sky?.position.copy(persp.position);
        persp.lookAt(camL);
        persp.aspect = W / H; persp.near = 0.15; persp.fov = W < H ? 52 : 2 * Math.atan(Math.tan(27.2 * Math.PI / 180) / Math.max(persp.aspect, 1.25)) * 180 / Math.PI;
        for (const o of w.near) { const far = o.position.distanceTo(persp.position); o.visible = far > 3.2 && far < (phone ? 42 : 140); }
        stage.renderer.toneMappingExposure = dark ? 1.85 : 1.12 + 0.5 * deep;
        for (const o of w.route.children) if (o.userData.board) o.visible = o.position.distanceTo(persp.position) > 3.6;
        if (!w.root.userData.signs || w.root.userData.of !== w.route) { const list: THREE.Object3D[] = []; w.root.traverse((o) => { if (o.userData.sign) list.push(o); }); w.root.userData.signs = list; w.root.userData.of = w.route; }
        for (const o of w.root.userData.signs as THREE.Object3D[]) o.visible = Math.hypot(o.getWorldPosition(mid3).x - persp.position.x, mid3.z - persp.position.z) > 3.4;
        persp.updateProjectionMatrix(); persp.updateMatrixWorld(true);
        return persp;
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
  /** A new size of the picture, for example a phone that is turned. A walker on the way keeps their place. */
  const fit = (w: number, h: number) => { W = w; H = h; measure(); aim(); const s = cur.s; Object.assign(cur, goal); if (mode === 'walk' && !there) cur.s = s; };
  /** The light, the haze and the colours of a view. */
  /** All views on a page share the numbers of the light, so each view sets its own before it draws. */
  function ownLight(after: boolean) {
    if (soft) soft.use(after); else LIGHT.uLon.value = 2;
    SCAN.uWet.value = soft ? 1 : 0;
    if (after) { LIGHT.uLsky.value.setRGB(0.13, 0.145, 0.19); LIGHT.uLground.value.setRGB(0.1, 0.088, 0.075); } else { LIGHT.uLsky.value.setRGB(1.55, 1.7, 1.8); LIGHT.uLground.value.setRGB(0.55, 0.54, 0.5); }
    // A change that is not built has no measured light, only an even one.
    if (!soft) { if (after) { LIGHT.uLsky.value.setRGB(0.5, 0.52, 0.58); LIGHT.uLground.value.setRGB(0.24, 0.23, 0.22); } else { LIGHT.uLsky.value.setRGB(1.25, 1.36, 1.44); LIGHT.uLground.value.setRGB(0.6, 0.6, 0.57); } }
  }
  function dress(mo: Mode) {
    const after = palette().paper.getHSL({ h: 0, s: 0, l: 0 }).l < 0.4, real = mo === 'walk';
    haze.copy(cssColour('--haze')); hall.set('#55524c');
    scene.fog = real ? new THREE.Fog(haze.clone(), 40, 270) : null;
    // Daylight is warm and strong. After dark a little moonlight stays, and the lamps do the rest.
    sun.color.set(real ? (after ? '#9fb4ff' : '#fff0d9') : '#ffffff'); sun.intensity = real ? SUNNY[after ? 1 : 0] : 1.9; dark = after;
    dome.color.set(real ? (after ? '#aab8ee' : '#dbe8f7') : '#ffffff'); dome.groundColor.set(real ? (after ? '#5b4a35' : '#a3917a') : '#8a8278'); dome.intensity = real ? (after ? 0.55 : 0.75) : 1.6;
    sun.castShadow = real && !eye; // the light of the close-up walk has its shades already
    if (real && eye) { dome.color.set(after ? '#8fa0d0' : '#dfe8ee'); dome.groundColor.set(after ? '#77746c' : '#b4babd'); dome.intensity = 0; ownLight(after);
      haze.set(after ? '#22252f' : '#bcc6cb'); scene.fog = new THREE.FogExp2(haze.clone(), after ? 0.0095 : 0.0075); }
    if (!real) sun.position.set(-40, 90, 60);
    scene.environment = real ? mirrorOf(after) : null; scene.environmentIntensity = after ? 0.75 : 0.72;
    stage.renderer.toneMapping = real ? (eye ? THREE.AgXToneMapping : THREE.NeutralToneMapping) : THREE.NoToneMapping;
    stage.renderer.toneMappingExposure = real && eye ? (after ? 1.85 : 1.12) : 1;
  }
  /** The close-up walk waits for its shaders and keeps the last picture, so the page itself never stops. */
  let prepare = (): Promise<unknown> => stage.renderer.compileAsync(scene, persp), waiting = 0;
  const whenReady: (() => void)[] = [];
  function oneReady() {
    if (--waiting) return;
    if (mode === 'walk') stage.renderOnce();
    for (const f of whenReady.splice(0)) f();
  }
  function getReady() {
    waiting++;
    prepare().catch(() => {}).finally(oneReady);
  }
  /** Makes the shaders of the walk ready while the reader still looks at the plan, so the first step does not freeze the picture. */
  function warm() {
    const w = worlds.walk;
    if (!w) return;
    if (mode === 'walk') { getReady(); return; }
    const plan = worlds.plan?.root;
    settle(w.root); dress('walk'); w.root.visible = true; if (plan) plan.visible = false;
    getReady();
    dress(mode); w.root.visible = false; if (plan) plan.visible = true;
  }
  function show(mo: Mode) {
    mode = mo;
    const w = now();
    settle(w.root);
    for (const [k, v] of Object.entries(worlds)) if (v) v.root.visible = k === mo;
    dress(mo);
    buildTags();
    findFronts();
    ajar = wantAjar();
    moveParts(w);
    goal.az = HOME; goal.zoom = 1;
    if (mo === 'walk') getReady();
    stage.setCamera(mo === 'walk' ? persp : ortho, fit);
    stage.renderOnce();
  }
  const still = (jump = false) => { if (reduced || jump) { Object.assign(cur, goal); aside = wantAside(now()); ajar = wantAjar(); moveParts(now()); moveWayIn(now(), 0, mine(now())); stage.renderOnce(); } };

  stage.onFrame((_t, dt) => {
    if (baking) return;
    if (waiting && mode === 'walk') dt = 0;
    camDt = dt; SCAN.uTime.value += dt; wet?.update(SCAN.uTime.value, persp.position);
    const w = now();
    still1 = dt === 0;
    if (dt > 0) {
      if (mode === 'walk') ease(dt);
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
      for (const r of w.ribbons) r.tex.offset.x -= dt * 0.42;
      w.crowd?.update(clock, dt);
      const my = mine(w);
      moveWayIn(w, dt, my);
      // A spring with no overshoot: the camera eases into the turn, and out of it.
      for (let t = dt; t > 0; t -= 1 / 60) { const h = Math.min(t, 1 / 60); swing += ((wantAside(w) - aside) * 7.3 - swing * 5.4) * h; aside += swing * h; }
      light.run(dt);
      const moved = cur.s - lastS;
      lastS = cur.s;
      const on = w.zones.find((z) => cur.s > z.from - 0.2 && cur.s < z.to), riding = Boolean(on?.belt), v = Math.min(1, Math.abs(moved) / dt / (on ? 0.7 : 1.1));
      gait += (((riding ? 0 : v) - gait) * (1 - Math.exp(-dt * 9)));
      stride += (Math.min(Math.abs(moved), dt * 2.7) * 6.28) / (on ? 0.8 : 1.35) + dt * 0.9 * (1 - gait);
      w.pose?.(stride, gait, my.spread, my.reach, Boolean(my.bag));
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
  // The old station goes only when the new one is ready, so the shaders they share are not made twice.
  const repaint = () => { const old = Object.values(worlds).flatMap((w) => (w ? [w.root] : [])); for (const r of old) r.visible = false; worlds = {}; const s = { ...cur }, g = { ...goal }; show(mode); Object.assign(cur, s); Object.assign(goal, g); stage.renderOnce(); const clear = () => old.forEach(wipe); if (waiting) whenReady.push(clear); else clear(); };

  stage.drawWith((cam) => { if (!waiting || cam !== persp) stage.renderer.render(scene, cam); });
  if (eye) {
    const view = (await import('./eyeview')).eyeView(stage.renderer, scene, persp, phone);
    void loadScans(stage.renderer, phone ? 512 : 1024).catch((e) => console.error('The scanned surfaces did not load', e));
    prepare = () => view.warm();
    stage.drawWith((cam) => { if (baking || (waiting && cam === persp)) return; if (cam === persp) { ownLight(dark); { const q = at(now(), cur.s); WALKER.value.set(q.x, q.y, q.z, 1); } useLamps((now().root.userData.lamps as Lamp[] | undefined) ?? [], at(now(), cur.s), dark, phone ? 8 : 14); view.draw(persp, at(now(), cur.s).y, dark); } else stage.renderer.render(scene, cam); });
  }
  /** Measures the light of this station, for the file that loadLight() reads. Only on a developer's computer. */
  if (import.meta.env.DEV && eye) (host as HTMLElement & { bake?: unknown }).bake = async (passes: number, say: (s: string) => void) => {
    const { bake } = await import('./lightbake'), w = now(), at: THREE.Vector3[] = [], ys = new Set<number>([S.ground || S.street ? 0 : -0.1]);
    for (const b of S.buildings) { const M = place(b); for (const p of [...b.platforms, ...b.floors]) { ys.add(level.get(p.level)!.y); for (const x of p.x) for (const z of p.z) at.push(new THREE.Vector3(x, 0, z).applyMatrix4(M)); } }
    for (const l of S.links) for (const p of l.points) at.push(new THREE.Vector3(p[0], 0, p[1]));
    const box3 = new THREE.Box3().setFromPoints(at).expandByScalar(4), y = [...ys].sort((a, b) => a - b), size = box3.getSize(new THREE.Vector3());
    let step1 = 2; while ((size.x / step1) * (size.z / step1) * y.length * 4 > 15000) step1 += 0.25;
    const f: Field = { min: [box3.min.x, box3.min.z], step: step1, n: [Math.ceil(size.x / step1) + 1, Math.ceil(size.z / step1) + 1], storeys: y.map((v, i) => [v, Math.min((y[i + 1] ?? 1e6) - 0.5, v + 6.5)]) };
    baking = true;
    const off: THREE.Object3D[] = [];
    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (o.visible && (o === w.route || o === w.you || o === w.crowd?.group || (o.parent !== w.sky && m && !Array.isArray(m) && m.transparent))) { o.visible = false; off.push(o); } });
    w.sky?.position.copy(box3.getCenter(new THREE.Vector3()));
    const r = await bake(stage.renderer, scene, f, passes, dark ? 26 : 16, say);
    return { field: f, top: r.top, bytes: btoa(Array.from(r.bytes, (v) => String.fromCharCode(v)).join('')) };
  };
  show('plan');
  // The walk is made while the reader looks at the plan, so the first step does not wait.
  if (!reduced) setTimeout(() => { if (!worlds.walk) { worlds.walk = build('walk'); worlds.walk.root.visible = mode === 'walk'; warm(); } }, 700);

  // The picture is up; the people arrive when their file does. Without it the view works as before.
  waiting++;
  loadPeople(eye && !phone).then((p) => { people = p; for (const [k, w] of Object.entries(worlds)) if (w) populate(w, k as Mode); warm(); stage.renderOnce(); }).catch((e) => console.error('The passengers did not load', e)).finally(oneReady);
  new IntersectionObserver((en) => sound.pause(!en.at(-1)!.isIntersecting)).observe(host);
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden));

  let turnNo = 0, begun = 0, fading = false, opened = false;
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
        if (first || cutTo) { cur.s = lastS = startOf(w, i); fresh(true); }
        pace = 0;
        stopped = false;
        begun = cur.s;
        if (reduced || jump) { fresh(false); still(true); there = true; setTimeout(() => { if (no === turnNo) onArrive(); }, 900); } else setOff(w);
      };
      const no = ++turnNo;
      // The next step walks on from here. Any other step, or a tap in the middle of a walk, starts at that step's own beginning.
      const cutTo = !first && next === 'walk' && !(i === before + 1 && there);
      const opening = !opened;
      opened = true;
      if (reduced || jump || opening || (!first && !cutTo)) { stage.canvas.style.opacity = '1'; run(); return; }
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
      fresh(true);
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
    ready: (then) => { if (waiting) whenReady.push(then); else then(); return !waiting; },
    reset() { goal.zoom = 1; goal.az = HOME; aim(); still(); },
  };
}
