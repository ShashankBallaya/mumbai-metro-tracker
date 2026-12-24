/**
 * The rake of the hub's "Ride the network" tour: it leaves, runs through the night city and arrives at
 * the next line's platform. The pictures come from hero/blender/ride_rake.py (an orthographic camera, so
 * each one can slide along the track and stay correct); a 2D canvas only moves them, which keeps phones cool.
 * The Water Metro stop has its own scene: past the shore wall the rake gives way to an electric ferry.
 * The morning edition has its own pictures, in sunlight. The sound is made here with Web Audio: no files, no recordings.
 */
/** `under`: 'full' arrives in a cavern after a bored tunnel; 'part' passes through a tunnel and arrives in the open. */
export interface Stop { id: string; mark: string; colour: string; ink: string; name: string; route: string; livery: string; under?: 'full' | 'part'; note?: string; sea?: boolean }
interface Platform { from: number; to: number; at: number; stop: Stop; deep: boolean }
interface Zone { from: number; to: number; sea: boolean }
type Meta = [x0: number, top: number, ppm: number];
// Left edge and top of each picture in metres on the levelled plane, and its pixels per metre (hero/ride_sprites.py prints them).
const META = {
  city: [0, 86, 6.966], viaduct: [0, 2.6, 80.184], mast: [-0.827, 8.2, 80.184], station: [0, 9.2, 80.184],
  mid: [-1.102, 5.45, 80.184], head: [-1.102, 5.45, 80.184], leaf_l: [5.343, 3.3, 80.184], leaf_r: [5.937, 3.3, 80.184],
  head_paint: [-1.102, 5.45, 80.184], mid_paint: [-1.102, 5.45, 80.184], leaf_l_paint: [5.343, 3.3, 80.184], leaf_r_paint: [5.937, 3.3, 80.184],
  parapet: [0, 0.75, 80.184], platform: [0, 1.35, 80.184], tunnel: [0, 6.2, 80.184], under: [0, 7.6, 80.184],
  psd_half: [-1.139, 2.7, 80.184], psd_half_l: [0.378, 2.6, 80.184], psd_half_r: [1.141, 2.6, 80.184],
  psd_full: [-1.139, 3.9, 80.184], psd_full_l: [0.378, 3.7, 80.184], psd_full_r: [1.141, 3.7, 80.184],
  p0: [-0.5, 3.05, 80.184], p1: [-0.5, 3.05, 80.184], p2: [-0.5, 3.05, 80.184], p3: [-0.5, 3.05, 80.184],
  p4: [-0.5, 3.05, 80.184], p5: [-0.5, 3.05, 80.184], p6: [-0.5, 3.05, 80.184], p7: [-0.5, 3.05, 80.184],
  ferry: [-2.109, 6.9, 64], gate: [3.7, 2.1, 64], jetty: [-22.896, 4.3, 48], sea: [0, 5, 34],
} satisfies Record<string, Meta>;
type Name = keyof typeof META;
/** Below ground it is always night: these have no morning picture. */
const NIGHT_ONLY = /^(tunnel|under|psd_full)/;
const SEA_NAMES = ['ferry', 'gate', 'jetty', 'sea'];
const isDay = () => { const t = document.documentElement.dataset.theme; return t === 'light' || (t !== 'dark' && !matchMedia('(prefers-color-scheme: dark)').matches); };
const COS = Math.cos((32 * Math.PI) / 180);
const BAY = 816 / 80.184;
const CAR = 21.6 * COS;
const NOSE = 19.97;
const DOORS = [2.7, 8.1, 13.5, 18.9];
/** One door every 5.4 m, on the rake and on the platform. */
const DOOR = 5.4 * COS;
const SIN = Math.sin((32 * Math.PI) / 180);
/** How far a step away from the track (metres, negative towards us) moves a thing down the picture. */
const DEEP = Math.sin((8 * Math.PI) / 180) / COS;
type Painted = 'head' | 'mid' | 'leaf_l' | 'leaf_r';
const TOP = 7;
const BOTTOM = -1.45;
const mod = (a: number, b: number) => ((a % b) + b) % b;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

export class RideTrain {
  readonly canvas = document.createElement('canvas');
  readonly sound = new RideSound();
  private g = this.canvas.getContext('2d', { alpha: false })!;
  private rake = document.createElement('canvas');
  private pics = new Map<Name, ImageBitmap>();
  private stations: Platform[] = [];
  /** Stretches of the way that are not open track: tunnels, and the creek. */
  private zones: Zone[] = [];
  private get tunnels() { return this.zones.filter((z) => !z.sea); }
  private day = isDay();
  private sets = new Map<boolean, Promise<Map<Name, ImageBitmap>>>();
  /** The ferry's pictures have come but have not been drawn. */
  private fresh = false;
  private clock = 0; private foam: HTMLCanvasElement | null = null;
  private coats = new Map<string, Record<Painted, HTMLCanvasElement>>();
  /** The livery on the rake, the one it is changing to, and how far that change has run from the nose to the tail. */
  private coat = ''; private coatNext = ''; private wipe = 1;
  private w = 0; private h = 0; private dpr = 1; private k = 1; private ox = 0;
  private s = 0; private v = 0; private doors = 0;
  private mode: 'dwell' | 'close' | 'run' | 'brake' = 'dwell';
  private t = 0; private brakeFrom = 0; private brakeV = 0; private D = 30; private brakeD = 30; private vmax = 24;
  private next: Stop | null = null;
  private missed: Stop | null = null;
  private raf = 0; private last = 0; private clack = 0; private spark = 0;
  private ro = new ResizeObserver(() => this.size());
  private onHide = () => { this.sound.pause(document.hidden); if (!document.hidden) this.wake(); };
  private onTouch = () => this.sound.wake();
  private theme = new MutationObserver(() => void this.edition());
  private scheme = matchMedia('(prefers-color-scheme: dark)');
  private edition = async () => {
    const day = isDay();
    if (day === this.day) return;
    this.day = day;
    const set = await this.pictures(day);
    if (this.day !== day || !this.pics.size) return;
    this.pics = set; this.coats.clear(); this.wake();
  };
  onArrive: () => void = () => {};
  /** How much of the edition in view has come, 0 to 1, the ferry too: for the loader. A picture that fails counts as done, so the loader always ends. */
  onLoad: (share: number) => void = () => {};
  get moving() { return this.mode !== 'dwell'; }

  constructor(private host: HTMLElement, private still: boolean) {
    this.canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(this.canvas);
    document.addEventListener('visibilitychange', this.onHide);
    for (const e of WAKES) document.addEventListener(e, this.onTouch, { capture: true, passive: true });
    this.theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    this.scheme.addEventListener('change', this.edition);
  }

  /** One edition's pictures. The ferry's come after the others: its stop is the last one. */
  private pictures(day: boolean) {
    let set = this.sets.get(day);
    if (!set) {
      const pics = new Map<Name, ImageBitmap>();
      const get = async (n: Name) => {
        // Unpacked here, away from the main thread: a picture that is unpacked when first drawn stops the ride for a moment.
        try {
          const res = await fetch(`/ride/${day && !NIGHT_ONLY.test(n) ? 'day/' : ''}${n}.webp`);
          if (!res.ok) throw new Error(`${n}: ${res.status}`);
          pics.set(n, await createImageBitmap(await res.blob()));
        } finally {
          came++;
          if (day === this.day) this.onLoad(came / names.length);
        }
      };
      let came = 0;
      const names = Object.keys(META) as Name[], late = (n: Name) => SEA_NAMES.includes(n);
      set = Promise.all(names.filter((n) => !late(n)).map(get)).then(() => {
        void Promise.all(names.filter(late).map(get)).then(() => { this.fresh = true; this.wake(); }, () => {});
        return pics;
      });
      this.sets.set(day, set);
    }
    return set;
  }

  async load(first: Stop) {
    let day: boolean;
    let set: Map<Name, ImageBitmap>;
    do { day = this.day; set = await this.pictures(day); } while (day !== this.day);
    this.pics = set;
    this.ro.observe(this.host);
    this.size();
    if (!this.w) { this.missed = first; return; }
    this.stations = [this.place(0, first)];
    this.coat = this.coatNext = first.livery;
    this.doors = 1;
    this.wake();
  }

  /** At a stop at once, without the way there. */
  private stand(stop: Stop) {
    this.zones = stop.sea ? [{ from: -1e9, to: Infinity, sea: true }] : [];
    this.stations = [this.place(this.s, stop)];
    this.coat = this.coatNext = stop.livery; this.wipe = 1;
    this.mode = 'dwell'; this.v = 0; this.doors = 1; this.next = null;
    this.wake();
  }

  /** Leave for the next stop. Safe at any moment: a train that is already moving just runs on to the new one. */
  go(stop: Stop) {
    if (!this.pics.size) return;
    // A phone on its side has no room for the train: it waits at the stop, and stands there when the phone is turned back.
    if (!this.w || !this.host.clientHeight) { this.missed = stop; this.onArrive(); return; }
    this.sound.say(stop.id);
    if (this.still) { this.stand(stop); this.onArrive(); return; }
    this.next = stop;
    if (this.mode === 'dwell') { this.mode = 'close'; if (this.onSea()) this.sound.horn(); else { this.sound.chime(false); this.sound.doors(); } }
    else if (this.mode === 'brake') this.mode = 'run';
    this.t = 0;
    this.dig();
    this.wake();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.ro.disconnect();
    this.theme.disconnect();
    this.scheme.removeEventListener('change', this.edition);
    document.removeEventListener('visibilitychange', this.onHide);
    for (const e of WAKES) document.removeEventListener(e, this.onTouch, { capture: true });
    this.sound.close();
    this.canvas.remove();
  }

  /** Put the tunnels on the way to the next stop, out of sight ahead. */
  private dig() {
    const ahead = this.s + (this.w - this.ox) / this.k;
    const here = this.stations[this.stations.length - 1];
    const { under, sea = false } = this.next!;
    const ends = sea || under === 'full';
    const deep = Boolean(here?.deep && here.to >= ahead);
    const open = this.zones.find((z) => z.to === Infinity);
    if (open && ends && open.sea === sea) return;
    // A zone that nobody has seen yet is simply taken away; one in view gets an end.
    if (open && open.from > ahead) this.zones.splice(this.zones.indexOf(open), 1);
    else if (open) open.to = Math.max(ahead, open.from) + 14;
    else if (deep && !this.zones.some((z) => z.from === here.to)) {
      if (under === 'full') { this.zones.push({ from: here.to, to: Infinity, sea: false }); return; }
      this.zones.push({ from: here.to, to: here.to + 22, sea: false });
    }
    const past = Math.max(ahead, here ? here.to : 0, ...this.zones.map((z) => z.to)) + 9;
    if (ends) this.zones.push({ from: past, to: Infinity, sea });
    else if (under === 'part' && !open && !deep && !this.tunnels.some((t) => t.to > ahead)) this.zones.push({ from: past, to: past + this.w / this.k + 26 + this.vmax * 1.6, sea: false });
  }

  /** Seconds at speed before the brakes: longer under the ground and on the water, so there is time to look at them. */
  private way = () => (this.next?.sea ? 4.6 : this.next?.under ? 5.4 : 3.7);

  /** The rake's parts in one livery: the neutral paint multiplied by the line's colour, at the size they are drawn. */
  private painted(colour: string) {
    let set = this.coats.get(colour);
    if (set) return set;
    const q = Math.min(1, (this.k * this.dpr) / 80.184);
    set = {} as Record<Painted, HTMLCanvasElement>;
    for (const n of ['head', 'mid', 'leaf_l', 'leaf_r'] as const) {
      const base = this.pics.get(n)!, paint = this.pics.get(`${n}_paint`)!;
      const c = document.createElement('canvas'), w = (c.width = Math.ceil(base.width * q)), h = (c.height = Math.ceil(base.height * q));
      const g = c.getContext('2d')!;
      g.drawImage(paint, 0, 0, w, h);
      g.globalCompositeOperation = 'multiply'; g.fillStyle = colour; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-in'; g.drawImage(paint, 0, 0, w, h);
      g.globalCompositeOperation = 'destination-over'; g.drawImage(base, 0, 0, w, h);
      set[n] = c;
    }
    // Two liveries at a time: the old one and the new one.
    for (const old of this.coats.keys()) if (old !== this.coat && old !== this.coatNext) this.coats.delete(old);
    this.coats.set(colour, set);
    return set;
  }

  /** A platform that fills the view when the world has moved to `at`. */
  private place(at: number, stop: Stop): Platform {
    const left = at - this.ox / this.k - 4;
    return { from: left, to: left + Math.ceil((this.w / this.k + 10) / BAY) * BAY, at, stop, deep: stop.under === 'full' };
  }

  private size() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = w; this.h = h; this.dpr = dpr;
    this.coats.clear();
    this.k = h / (TOP - BOTTOM);
    this.ox = w * (w < 700 ? 0.93 : 0.8) - NOSE * this.k;
    this.canvas.width = this.rake.width = Math.round(w * dpr);
    this.canvas.height = this.rake.height = Math.round(h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.rake.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.D = w / this.k + 12;
    if (this.missed) { const stop = this.missed; this.missed = null; this.stand(stop); }
    this.vmax = this.D / 1.15;
    if (this.mode === 'dwell' && this.stations.length) this.stations = [this.place(this.s, this.stations[this.stations.length - 1].stop)];
    // The window changed as the train came in (full screen): the platform ahead must fill the new width.
    if (this.mode === 'brake' && this.stations.length) { const p = this.stations[this.stations.length - 1]; this.stations[this.stations.length - 1] = this.place(p.at, p.stop); }
    this.wake();
  }

  private wake() {
    if (this.raf || !this.pics.size || !this.w) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    // A moored ferry only rocks on the water: half the frames are enough.
    if (this.mode === 'dwell' && this.doors === 1 && now - this.last < 30) { this.raf = requestAnimationFrame(this.frame); return; }
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.move(dt);
    this.draw();
    // At the platform with its doors open the picture is still: no frames, no battery.
    this.raf = (this.mode !== 'dwell' || this.doors < 1 || (!this.still && this.onSea())) && !document.hidden ? requestAnimationFrame(this.frame) : 0;
  };

  private move(dt: number) {
    this.t += dt;
    this.clock += dt;
    const sea = this.onSea();
    const v0 = this.v;
    if (this.mode === 'dwell') this.doors = Math.min(1, this.doors + dt / 0.7);
    if (this.mode === 'close') {
      this.doors = Math.max(0, this.doors - dt / 0.26);
      if (!this.doors) { this.mode = 'run'; this.t = 0; }
    }
    if (this.mode === 'run') {
      this.doors = 0;
      // A ferry is slower than a train.
      const top = this.vmax * (sea ? 0.6 : 1);
      this.v = this.v > top ? Math.max(top, this.v - this.vmax * 0.6 * dt) : Math.min(top, this.v + (this.vmax / 1.5) * dt);
      this.s += this.v * dt;
      // A new coat for the new line, laid on from the nose to the tail as the rake runs.
      if (this.t > 0.15 && !this.next!.sea && this.coatNext !== this.next!.livery) { if (this.wipe >= 1) this.coat = this.coatNext; this.coatNext = this.next!.livery; this.wipe = 0; }
      const start = this.s + this.D - this.ox / this.k - 4;
      const clear = this.zones.every((z) => (z.to === Infinity ? z.from < start : z.to < start - 3));
      if (this.v === top && this.t > this.way() && this.wipe >= 1 && clear) {
        this.mode = 'brake'; this.t = 0; this.brakeFrom = this.s; this.brakeV = this.v; this.brakeD = this.D;
        this.stations.push(this.place(this.s + this.D, this.next!));
        for (const z of this.zones) if (z.to === Infinity && !z.sea) z.to = start;
      }
    } else if (this.mode === 'brake') {
      const n = 2.3, T = (n * this.brakeD) / this.brakeV, r = clamp(1 - this.t / T);
      this.s = this.brakeFrom + this.brakeD * (1 - r ** n);
      this.v = this.brakeV * r ** (n - 1);
      if (!r) { this.v = 0; this.mode = 'dwell'; if (sea) this.sound.bell(); else { this.sound.hiss(); this.sound.chime(true); this.sound.doors(0.25); } this.onArrive(); }
    }
    if (this.wipe < 1) { this.wipe = Math.min(1, this.wipe + dt / 0.7); if (this.wipe >= 1) this.coat = this.coatNext; }
    this.zones = this.zones.filter((z) => z.to > this.s - this.ox / this.k - 3);
    this.stations = this.stations.filter((p) => p.to > this.s - this.ox / this.k - 2);
    if (!sea && this.s - this.clack > 11 && this.v > 2) { this.clack = this.s; this.sound.joint(this.v / this.vmax); }
    if (!sea && !this.inTunnel() && this.v > this.vmax * 0.6 && Math.random() < dt * 0.5) this.spark = 1;
    this.spark = Math.max(0, this.spark - dt * 9);
    this.sound.run(this.v / this.vmax, dt ? (this.v - v0) / dt / this.vmax : 0, this.inTunnel(), sea, this.clock);
  }

  private onSea = () => this.zones.some((z) => z.sea && this.s + 14 > z.from && this.s + 2 < z.to);
  private inTunnel = () => this.tunnels.some((t) => this.s + 6 > t.from && this.s + 6 < t.to);

  private pic(g: CanvasRenderingContext2D, n: Name, u: number, lift = 0, art?: HTMLCanvasElement) {
    const im = this.pics.get(n)!, [x0, top, ppm] = META[n], q = this.k / ppm;
    g.drawImage(art ?? im, this.ox + (u + x0) * this.k, (TOP - top) * this.k + lift, im.width * q, im.height * q);
  }
  /** Repeat a one-bay picture along the world from `a` to `b` (metres), clipped to those ends. */
  private tile(g: CanvasRenderingContext2D, n: Name, a: number, b: number) {
    const L = -this.ox / this.k, R = (this.w - this.ox) / this.k;
    a = Math.max(a - this.s, L); b = Math.min(b - this.s, R);
    if (b <= a) return;
    g.save();
    g.beginPath(); g.rect(this.ox + a * this.k, 0, (b - a) * this.k, this.h); g.clip();
    const im = this.pics.get(n)!, [, top, ppm] = META[n], q = this.k / ppm;
    // One extra pixel closes the hairline between neighbours.
    for (let u = -mod(this.s, BAY) + Math.floor((a + mod(this.s, BAY)) / BAY) * BAY; u < b; u += BAY)
      g.drawImage(im, this.ox + u * this.k, (TOP - top) * this.k, im.width * q + 1, im.height * q);
    g.restore();
  }

  private draw() {
    const { g, k, w, h, ox } = this;
    const span = this.zones.filter((z) => z.sea).map((z) => [Math.max(0, ox + (z.from - this.s) * k), Math.min(w, ox + (z.to - this.s) * k)] as const).filter(([a, b]) => b > a);
    // The first drawing of the creek makes the graphics card work: do it once under a standing train, which covers it.
    if (this.fresh && this.mode === 'dwell' && !span.length) {
      this.fresh = false;
      const v = this.v;
      this.v = this.vmax; this.water(); this.v = v;
      for (const im of this.pics.values()) g.drawImage(im, 0, 0, 2, 2);
    }
    const all = span.some(([a, b]) => a <= 0 && b >= w);
    if (!all) this.land();
    for (const [a, b] of span) {
      g.save(); g.beginPath(); g.rect(a, 0, b - a, h); g.clip();
      this.water();
      g.restore();
    }
    for (const z of this.zones) if (z.sea) for (const e of [z.from, z.to]) this.portal(e);
    if (!all) this.near();
  }

  /** A pier close to the lens where the way changes: into a tunnel, or out over the creek. */
  private portal(e: number) {
    const { g, k, h } = this;
    if (!Number.isFinite(e)) return;
    const m = this.ox + (e - this.s) * k - 0.9 * k;
    if (m > this.w || m < -2 * k) return;
    const l = g.createLinearGradient(m, 0, m + 1.8 * k, 0);
    for (const [at, c] of this.day ? [[0, '#9b9a94'], [0.5, '#d8d4ca'], [1, '#77777a']] as const : [[0, '#30343d'], [0.5, '#8d9098'], [1, '#23262e']] as const) l.addColorStop(at, c);
    g.fillStyle = l; g.fillRect(m, 0, 1.8 * k, h);
  }

  /** The creek: skyline, water, and the ferry at its floating jetty, at its own scale so that a phone shows the whole boat. */
  private water() {
    const { g, k, w, h, day, clock } = this;
    const ferry = this.pics.get('ferry'), tile = this.pics.get('sea');
    const q = Math.min(k * 0.95, (w * 0.96) / 24.8);
    const bx = w * (w < 700 ? 0.985 : 0.84) - 23 * q, wy = h * 0.8 - 0.525 * q, X = this.s * k;
    const y = (v: number) => wy - v * q, horizon = y(2.1);
    const sky = g.createLinearGradient(0, 0, 0, horizon);
    for (const [at, c] of day ? [[0, '#8fbcd8'], [0.6, '#cfe0e2'], [1, '#f2dfc4']] as const : [[0, '#0a1020'], [0.6, '#1b2440'], [1, '#54404a']] as const) sky.addColorStop(at, c);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const city = this.pics.get('city')!, ch = 5.4 * q, cw = (city.width / city.height) * ch;
    g.globalAlpha = day ? 0.5 : 0.9;
    for (let x = -mod(X * 0.05, cw); x < w; x += cw) g.drawImage(city, x, horizon - ch * 0.9, cw + 1, ch);
    g.globalAlpha = 1;
    g.fillStyle = day ? '#0e2a30' : '#050a14'; g.fillRect(0, horizon, w, h - horizon);
    if (!ferry || !tile) return;
    const put = (n: Name, x: number, dy = 0) => { const im = this.pics.get(n); if (!im) return; const [x0, top, ppm] = META[n]; g.drawImage(im, x + x0 * q, y(top) + dy, (im.width / ppm) * q, (im.height / ppm) * q); };
    // Two sheets of the same ripples, drifting apart: the water glitters without a loop.
    const tw = 48 * q, th = (tile.height / 34) * q;
    for (const [drift, dy, a] of [[clock * 0.35 * q, 0, 1], [tw * 0.37 - clock * 0.5 * q, 0.5 * q, 0.45]] as const) {
      g.globalAlpha = a;
      g.save(); g.beginPath(); g.rect(0, horizon, w, h - horizon); g.clip();
      for (let x = -mod(X + drift, tw); x < w; x += tw) g.drawImage(tile, x, y(5) + dy, tw + 1, th);
      g.restore();
    }
    // The skyline in the water, and haze where water meets shore.
    g.globalAlpha = day ? 0.12 : 0.3;
    g.save(); g.beginPath(); g.rect(0, horizon, w, 2 * q); g.clip(); g.translate(0, 2 * horizon); g.scale(1, -1);
    for (let x = -mod(X * 0.05, cw); x < w; x += cw) g.drawImage(city, x, horizon - ch * 0.62, cw + 1, ch * 0.62);
    g.restore();
    g.globalAlpha = 1;
    const haze = g.createLinearGradient(0, horizon, 0, horizon + 1.6 * q), hz = day ? '226,221,205' : '60,52,70';
    haze.addColorStop(0, `rgba(${hz},.7)`); haze.addColorStop(1, `rgba(${hz},0)`);
    g.fillStyle = haze; g.fillRect(0, horizon, w, 1.6 * q);

    const stop = this.stations.find((p) => p.stop.sea);
    if (stop) this.board(stop, y(0.4));
    // The hull's image in the water breaks into bands that sway.
    const bob = this.still ? 0 : Math.sin(clock * 1.15) * 0.045 * q, line = y(-0.6), share = Math.min(1, this.v / this.vmax / 0.6);
    const n = 26, sh = ferry.height / n / 1.15, fw = (ferry.width / 64) * q, strip = ((sh / 64) * q) * 0.8;
    for (let i = 0; i < n; i++) {
      g.globalAlpha = (day ? 0.34 : 0.42) * (1 - i / n);
      g.drawImage(ferry, 0, ferry.height - (i + 1) * sh, ferry.width, sh, bx - 2.109 * q + (this.still ? 0 : Math.sin(i * 1.4 + clock * 2.6) * 0.05 * q * (1 + i * 0.12)), line + i * strip, fw, strip + 0.6);
    }
    g.globalAlpha = 1;
    put('ferry', bx, bob);
    put('gate', bx - 1.95 * q * this.ease(this.doors), bob);
    if (share > 0.02) {
      // Foam along the hull, a wake behind it, and a bow wave.
      const foam = (this.foam ??= this.makeFoam()), fl = 14 * q, fx = X * 1.0;
      g.save(); g.beginPath(); g.rect(0, 0, bx + 20.2 * q, h); g.clip();
      for (const [dy, tall, a, sp] of [[-0.02, 0.34, 0.9, 1], [0.24, 0.42, 0.4, 0.9]] as const) {
        g.globalAlpha = share * a * (day ? 1 : 0.62);
        for (let x = -mod(fx * sp, fl); x < w; x += fl) g.drawImage(foam, x, line + (dy - tall / 2) * q, fl + 1, tall * q);
      }
      g.restore();
      for (const [u, v] of [[19.9, -0.55], [22.6, 0.45]] as const) {
        const cx = bx + u * q, cy = y(v), r = 1.15 * q, l = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        l.addColorStop(0, `rgba(255,255,255,${0.75 * share * (day ? 1 : 0.6)})`); l.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = l; g.save(); g.translate(cx, cy); g.scale(1, 0.24); g.translate(-cx, -cy); g.fillRect(cx - r, cy - r, r * 2, r * 2); g.restore();
      }
      g.globalAlpha = 1;
    }
    const lamp = (x: number, v: number, r: number, rgb: string, a: number) => { if (!day) this.glow(x, y(v), r * q, rgb, a); };
    g.globalCompositeOperation = 'lighter';
    for (const [u, v, r, rgb, a] of [[16.1, 6.49, 0.9, '255,246,225', 0.8], [16.1, 4.04, 0.8, '60,255,140', 0.7], [18.64, 4.07, 1.2, '255,244,220', 0.7], [19.92, 4.46, 1.2, '255,244,220', 0.7]] as const) lamp(bx + u * q, v + bob / q, r, rgb, a);
    g.globalCompositeOperation = 'source-over';
    if (!stop) return;
    const jx = bx + (stop.at - this.s) * k;
    put('jetty', jx);
    for (const [i, x, z] of [[6, -13.5, -5], [1, -6.4, -5.6], [3, -5.7, -5.8], [2, 5.5, -4.5], [0, 6.3, -4.9], [4, 8.7, -4.6], [7, 9.4, -5.3], [5, 12.6, -5.9]] as const) {
      const u = x * COS + z * SIN, feet = 0.76 + z * DEEP, px = jx + u * q;
      if (px < -q || px > w + q) continue;
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(px, y(feet), 0.34 * q, 0.09 * q, 0, 0, 7); g.fill();
      put(`p${i}` as Name, px, (1.08 - feet) * q);
    }
    g.globalCompositeOperation = 'lighter';
    for (const u of [-14.44, -3.58, 7.27]) lamp(jx + u * q, 2.8, 1.7, '255,214,150', 0.6);
    g.globalCompositeOperation = 'source-over';
  }

  /** Streaks of foam on a strip that repeats. */
  private makeFoam() {
    const c = document.createElement('canvas'); c.width = 900; c.height = 40;
    const g = c.getContext('2d')!;
    for (let i = 0; i < 620; i++) {
      const x = Math.random() * 900, off = (Math.random() + Math.random() + Math.random()) / 3, r = 1 + Math.random() * 3;
      g.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.5})`;
      for (const s of [-900, 0, 900]) { g.beginPath(); g.ellipse(x + s, 4 + off * 32, r * (2 + Math.random() * 3), r * 0.55, 0, 0, 7); g.fill(); }
    }
    return c;
  }

  private land() {
    const { g, k, w, h, ox, day } = this;
    const y = (z: number) => (TOP - z) * k;
    const sky = g.createLinearGradient(0, 0, 0, h);
    for (const [at, c] of day ? [[0, '#8fbcd8'], [0.45, '#cfe0e2'], [0.75, '#f2dfc4']] as const : [[0, '#0a1020'], [0.55, '#1b2440'], [0.8, '#4a3a45']] as const) sky.addColorStop(at, c);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const city = this.pics.get('city')!, ch = 7.4 * k, cw = (city.width / city.height) * ch;
    g.globalAlpha = day ? 0.55 : 1;   // morning haze
    for (let x = -mod(this.s * k * 0.07, cw); x < w; x += cw) g.drawImage(city, x, y(0.9) - ch, cw + 1, ch);
    g.globalAlpha = 1;
    const stations = this.stations.filter((p) => !p.stop.sea);

    const L = this.s - ox / k, R = L + w / k;
    this.tile(g, 'viaduct', L, R);
    g.strokeStyle = day ? 'rgba(50,56,64,.8)' : 'rgba(8,10,16,.9)'; g.lineWidth = Math.max(1, k * 0.035);
    g.beginPath(); g.moveTo(0, y(5.42)); g.lineTo(w, y(5.42)); g.stroke();
    for (let m = Math.floor(L / 34) * 34; m < R + 8; m += 34) if (![...stations, ...this.tunnels].some((p) => m > p.from - 4 && m < p.to)) this.pic(g, 'mast', m - this.s);
    let lit = 0, dark = 0;
    for (const t of this.tunnels) {
      const a = Math.max(0, ox + (t.from - this.s) * k), b = Math.min(w, ox + (t.to - this.s) * k);
      dark = Math.max(dark, clamp((this.s + NOSE - t.from) / 14) * clamp((t.to - this.s + 4) / 14));
      if (b <= a) continue;
      g.fillStyle = '#040507'; g.fillRect(a, 0, b - a, h);
      this.tile(g, 'tunnel', t.from, t.to);
    }
    for (const p of stations) {
      this.tile(g, p.deep ? 'under' : 'station', p.from, p.to);
      this.posters(p);
      this.board(p);
      lit = Math.max(lit, clamp((this.s + NOSE - p.from) / 12) * clamp((p.to - this.s) / 12));
    }

    // The rake, on its own canvas so that passing light falls only on it.
    const r = this.rake.getContext('2d')!;
    r.globalCompositeOperation = 'source-over';
    r.clearRect(0, 0, w, h);
    const cars = Math.min(6, Math.ceil((ox / k) / CAR) + 1);
    const shake = this.v > 1 ? Math.sin(this.s * 1.7) * 0.012 * k * (this.v / this.vmax) : 0;
    const slide = this.ease(this.doors) * 0.66 * COS;
    for (let c = cars - 1; c >= 0; c--) {
      const car = c ? 'mid' : 'head';
      // The change of livery runs along the rake: new paint ahead of the edge, old paint behind it.
      const edge = ox + (NOSE - this.wipe * (NOSE + ox / k)) * k;
      for (const [colour, a, b] of this.wipe < 1 ? [[this.coatNext, edge, w], [this.coat, 0, edge]] as const : [[this.coat, 0, w]] as const) {
        if (b <= a) continue;
        const set = this.painted(colour);
        r.save(); r.beginPath(); r.rect(a, 0, b - a, h); r.clip();
        this.pic(r, car, -c * CAR, shake, set[car]);
        for (const d of DOORS) {
          const u = -c * CAR + (d - 8.1) * COS;
          this.pic(r, 'leaf_l', u - slide, shake, set.leaf_l); this.pic(r, 'leaf_r', u + slide, shake, set.leaf_r);
        }
        r.restore();
      }
    }
    r.globalCompositeOperation = 'source-atop';
    const shade = day ? 0.46 * dark : (0.3 + 0.12 * dark) * (1 - lit);
    if (shade > 0.01) { r.fillStyle = `rgba(7,11,26,${shade})`; r.fillRect(0, 0, w, h); }
    if (this.v > 0.5 && (!day || dark > 0)) for (let u = -mod(this.s, BAY); u < w / k + 6; u += BAY) {
      const x = u * k, b = 2.4 * k, l = r.createLinearGradient(x - b, 0, x + b, 0);
      l.addColorStop(0, 'rgba(255,206,140,0)'); l.addColorStop(0.5, `rgba(255,214,160,${(day ? 0.42 * dark : 0.22 + 0.2 * dark) * clamp(this.v / 6)})`); l.addColorStop(1, 'rgba(255,206,140,0)');
      r.fillStyle = l; r.fillRect(x - b, 0, b * 2, h);
    }
    // The shadow the rake stands in.
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, y(0.12), ox + 18.8 * k, 0.3 * k);
    g.drawImage(this.rake, 0, 0, w, h);

    // Headlights: hot spots, and a beam that the station lamps drown.
    g.globalCompositeOperation = 'lighter';
    const hx = ox + 19.77 * k, hy = y(0.96), sun = day ? 1 - dark : 0, beam = (0.6 - 0.42 * lit + 0.35 * dark) * (1 - 0.92 * sun);
    const cone = g.createLinearGradient(hx, 0, hx + 13 * k, 0);
    cone.addColorStop(0, `rgba(255,240,205,${beam * 0.55})`); cone.addColorStop(1, 'rgba(255,240,205,0)');
    g.fillStyle = cone; g.beginPath(); g.moveTo(hx, hy - 0.1 * k); g.lineTo(hx + 13 * k, hy - 1.7 * k); g.lineTo(hx + 13 * k, hy + 1.6 * k); g.lineTo(hx, hy + 0.1 * k); g.fill();
    for (const [dx, a] of [[-1.11, 1], [0.04, 0.8]] as const) this.glow(hx + dx * k, hy, (1.1 - 0.35 * lit) * k, `255,246,222`, a * (0.85 - 0.25 * lit) * (1 - 0.6 * sun));
    if (this.spark > 0.02) { this.glow(ox - CAR * k + 8.7 * k, y(5.42), 2.4 * k * this.spark, '170,205,255', this.spark); }
    g.globalCompositeOperation = 'source-over';

    // In front: the viaduct's edge, or the platform with the rake in its polish.
    this.tile(g, 'parapet', L, R);
    for (const t of this.tunnels) {
      const a = Math.max(0, ox + (t.from - this.s) * k), b = Math.min(w, ox + (t.to - this.s) * k);
      if (b > a) { g.fillStyle = '#060709'; g.fillRect(a, y(-0.35), b - a, h); }
      // The mouth of the tunnel, wherever it meets the open air.
      for (const e of [t.from, t.to]) {
        if (e === Infinity || stations.some((p) => Math.abs(p.from - e) < 0.1 || Math.abs(p.to - e) < 0.1)) continue;
        this.portal(e);
      }
    }
    for (const p of stations) {
      this.tile(g, 'platform', p.from, p.to);
      const a = Math.max(0, ox + (p.from - this.s) * k), b = Math.min(w, ox + (p.to - this.s) * k), edge = y(0.62);
      if (b <= a) continue;
      g.save();
      g.beginPath(); g.rect(a, edge, b - a, h - edge); g.clip();
      g.globalAlpha = 0.17;
      g.translate(0, 2 * edge - (0.62 - 1.0) * k * -1); g.scale(1, -1);
      g.drawImage(this.rake, 0, 0, w, h);
      g.restore();
      if (this.doors > 0 && !day) {
        g.save(); g.globalCompositeOperation = 'lighter';
        for (let c = 0; c < cars; c++) for (const d of DOORS) {
          const x = ox + (-c * CAR + d * COS - 0.85) * k, s = this.ease(this.doors) * 0.55 * k;
          const l = g.createLinearGradient(0, edge, 0, h); l.addColorStop(0, `rgba(255,226,180,${0.2 * this.doors})`); l.addColorStop(1, 'rgba(255,226,180,0)');
          g.fillStyle = l; g.beginPath(); g.moveTo(x - s, edge); g.lineTo(x + s, edge); g.lineTo(x + s * 1.5 - k, h); g.lineTo(x - s * 1.5 - k, h); g.fill();
        }
        g.restore();
      }
    }
    for (const p of stations) this.crowd(p);
  }

  private near() {
    const { g, k, w, h } = this, rgb = this.day ? '70,76,84' : '4,6,12';
    // Something close to the lens now and then: the clearest sign of speed.
    if (this.v > 1) for (let u = -mod(this.s * 1.9, 74); u < w / k + 4; u += 74) {
      const x = u * k, b = 0.8 * k, l = g.createLinearGradient(x - b, 0, x + b, 0);
      l.addColorStop(0, `rgba(${rgb},0)`); l.addColorStop(0.5, `rgba(${rgb},${this.day ? 0.45 : 0.8})`); l.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = l; g.fillRect(x - b, 0, b * 2, h);
    }
  }

  private ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

  private glow(x: number, y: number, r: number, rgb: string, a: number) {
    const l = this.g.createRadialGradient(x, y, 0, x, y, r);
    l.addColorStop(0, `rgba(${rgb},${a})`); l.addColorStop(0.18, `rgba(${rgb},${a * 0.45})`); l.addColorStop(1, `rgba(${rgb},0)`);
    this.g.fillStyle = l; this.g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /** The platform doors, and the people who wait beside them. Always the same crowd at the same stop. */
  private crowd(p: Platform) {
    const { g, k, w, ox } = this, kind = p.deep ? 'full' : 'half';
    const open = this.ease(this.doors) * 0.86 * COS;
    const near = Math.abs(this.s - p.at) < 0.01;
    const seed = [...p.stop.name].reduce((t, c) => t * 31 + c.charCodeAt(0), 7) >>> 0;
    const first = Math.ceil((p.from - p.at + 1.4) / DOOR), last = Math.floor((p.to - p.at - 0.6) / DOOR) - 1;
    const seen = (u: number) => ox + (u + DOOR) * k > -k && ox + (u - 2) * k < w + k;
    for (let n = first; n <= last; n++) {
      const u = p.at - this.s + n * DOOR;
      if (!seen(u)) continue;
      const slide = near ? open : 0;
      this.pic(g, `psd_${kind}_l`, u - slide); this.pic(g, `psd_${kind}_r`, u + slide); this.pic(g, `psd_${kind}`, u);
    }
    // Farther people first: each row nearer to us covers the one behind it.
    for (const row of [0, 1, 2]) for (let n = first; n <= last; n++) {
      const u = p.at - this.s + n * DOOR;
      if (!seen(u)) continue;
      for (const side of [0, 1]) {
        const r = Math.imul(seed ^ ((n + 40) * 73856093) ^ (row * 19349663) ^ (side * 83492791), 2654435761) >>> 0;
        if ((r >>> 8) % 100 >= [46, 34, 16][row]) continue;
        const x = 2.7 + (side ? 1 : -1) * (1.0 + ((r >>> 3) % 5) * 0.05), z = -2.95 - row * 0.72 - ((r >>> 5) % 4) * 0.06;
        const at = u + x * COS + z * SIN, lift = -z * DEEP * k;
        g.fillStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.ellipse(ox + at * k, (TOP - 1.08) * k + lift, 0.34 * k, 0.09 * k, 0, 0, 7); g.fill();
        this.pic(g, `p${mod(seed + n * 3 + side * 5 + row * 2, 8)}` as Name, at, lift);
      }
    }
  }

  /** The lit panels on the far wall carry the line's colour, and the platform closes with a pillar at each end. */
  private posters(p: Platform) {
    const { g, k, w } = this;
    const x = (u: number) => this.ox + (u - this.s) * k;
    if (p.deep) {
      // Underground the line's colour runs along the tiled wall.
      const a = Math.max(0, x(p.from)), b = Math.min(w, x(p.to));
      if (b > a) { g.fillStyle = p.stop.colour; g.globalAlpha = 0.92; g.fillRect(a, (TOP - 4.62) * k, b - a, 0.34 * k); g.globalAlpha = 1; }
    } else for (let u = Math.floor(p.from / BAY) * BAY; u < p.to; u += BAY) {
      const a = x(u + 2.44), wide = 1.42 * k, top = (TOP - 5.27) * k;
      if (u + 2.44 < p.from || u + 3.9 > p.to || a > w || a + wide < 0) continue;
      g.fillStyle = p.stop.colour; g.fillRect(a, top, wide, 1.95 * k);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(a, top, wide, 0.07 * k);
      if (!p.stop.mark) continue;
      g.font = `800 ${0.62 * k}px "Anek Latin Variable", system-ui, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = p.stop.ink;
      g.fillText(p.stop.mark, a + wide / 2, top + 0.7 * k, wide * 0.9);
    }
    for (const e of [p.from, p.to]) {
      const a = x(e) - 0.45 * k, l = g.createLinearGradient(a, 0, a + 0.9 * k, 0);
      l.addColorStop(0, '#2b2f38'); l.addColorStop(0.55, '#7d828c'); l.addColorStop(1, '#1b1e26');
      g.fillStyle = l; g.fillRect(a, 0, 0.9 * k, 8 * k);
    }
  }

  /** The platform's name board: the line's mark, its name, and where it runs. */
  private board(p: Platform, foot = 0) {
    const { g, k, w } = this;
    const wide = Math.min(w * 0.86, 13 * k), hi = 1.36 * k, y0 = (TOP - 6.35) * k;
    // Centred in view when the train stands: `from` is 4 m left of the view's left edge then.
    const x = this.ox + (p.from + 4 - this.s) * k + (w - wide) / 2;
    if (x > w || x + wide < 0) return;
    g.fillStyle = '#3a3f49'; for (const q of [0.12, 0.88]) g.fillRect(x + wide * q, foot ? y0 : 0, 0.07 * k, foot ? foot - y0 : y0);   // hung from the roof, or on piles in the water
    g.fillStyle = '#0b0f18'; g.fillRect(x, y0, wide, hi);
    g.fillStyle = p.stop.colour; g.fillRect(x, y0 + hi - 0.13 * k, wide, 0.13 * k);
    const font = (px: number, weight: number) => { g.font = `${weight} ${px}px "Anek Latin Variable", system-ui, sans-serif`; (g as unknown as { fontStretch: string }).fontStretch = 'condensed'; };
    g.textBaseline = 'middle';
    const m = hi * 0.6, my = y0 + hi * 0.45;
    let tx = x + hi * 0.24;
    if (p.stop.mark) {
      font(m * 0.72, 800); g.textAlign = 'center';
      const mw = Math.max(m * 1.15, g.measureText(p.stop.mark).width + m * 0.5);
      g.fillStyle = p.stop.colour; g.fillRect(tx, my - m / 2, mw, m);
      g.fillStyle = p.stop.ink; g.fillText(p.stop.mark, tx + mw / 2, my + m * 0.05);
      tx += mw + hi * 0.24;
    }
    let end = x + wide - 6;
    if (p.stop.note) {
      font(hi * 0.3, 700); g.textAlign = 'right'; g.fillStyle = '#9fd3ff';
      g.fillText(p.stop.note, end - hi * 0.12, y0 + hi * 0.29); end -= g.measureText(p.stop.note).width + hi * 0.4;
    }
    g.textAlign = 'left'; g.fillStyle = '#ffc83a';
    font(hi * 0.5, 800); g.fillText(p.stop.name.toUpperCase(), tx, y0 + hi * 0.29, end - tx);
    g.fillStyle = '#f1e8d6'; font(hi * 0.35, 600); g.fillText(p.stop.route, tx, y0 + hi * 0.69, x + wide - tx - 6);
  }
}

/** The moments in which a browser lets a page start its sound. */
const WAKES = ['touchend', 'click', 'keydown'] as const;

/** Motors, wheels, brakes and doors, from noise and oscillators. Silent until turned on by the reader. */
class RideSound {
  private a: AudioContext | null = null;
  private out!: GainNode; private rumble!: GainNode; private low!: BiquadFilterNode; private wind!: GainNode;
  private hum!: GainNode; private echo!: GainNode; private osc: OscillatorNode[] = []; private noise!: AudioBuffer;
  private press!: DynamicsCompressorNode; private ear!: AnalyserNode; private dead = false; private check = 0;
  private voice: AudioBufferSourceNode | null = null; private call = 0; private turn = 0;
  on = false; speaks = true;

  /** The announcement for the next stop, Marathi and then English. It waits for the doors, so a reader who passes many
   *  lines quickly hears (and loads) only the last one. */
  say(id: string) {
    this.quiet();
    if (!id || !this.a || !this.on || !this.speaks) return;
    const turn = this.turn;
    this.call = window.setTimeout(async () => {
      try {
        const asked = performance.now();
        const res = await fetch(`/ride/voice/${id}.mp3`);
        if (!res.ok || !this.a) return;
        const a = this.a, buffer = await a.decodeAudioData(await res.arrayBuffer());
        // On a slow connection the train is nearly there: better silent than late.
        if (turn !== this.turn || a !== this.a || !this.on || performance.now() - asked > 3000) return;
        const s = a.createBufferSource(), g = a.createGain();
        s.buffer = buffer; g.gain.value = 0.9;
        s.connect(g).connect(this.press); s.start();
        this.voice = s;
        this.level();
        s.onended = () => { if (this.voice === s) { this.voice = null; this.level(); } };
      } catch { /* a ride without the announcement */ }
    }, 900);
  }
  speak(yes: boolean) { this.speaks = yes; if (!yes) this.quiet(); }
  private quiet() {
    this.turn++;
    clearTimeout(this.call);
    const s = this.voice;
    this.voice = null;
    if (s) { s.stop(); this.level(); }
  }
  /** The train steps back while the voice speaks. */
  private level() { if (this.a) this.out.gain.setTargetAtTime(!this.on ? 0 : this.voice ? 0.2 : 0.55, this.a.currentTime, this.voice ? 0.12 : 0.05); }

  /** A phone may stop a page's sound at any time (a call, another app, a page opened and closed) and gives it back only
   *  on a touch. So every touch in the ride asks for it again, and an engine that no longer runs is built anew. */
  wake() {
    const a = this.a;
    if (!a || !this.on) return;
    // One bad number in a filter silences it for good.
    const now = new Float32Array(32);
    this.ear.getFloatTimeDomainData(now);
    if (this.dead || a.state === 'closed' || now.some((x) => !Number.isFinite(x))) {
      this.close();
      this.set(true);
      return;
    }
    if (a.state !== 'running') void a.resume().catch(() => {});
    const t = a.currentTime;
    clearTimeout(this.check);
    this.check = window.setTimeout(() => { if (this.a === a && this.on && !document.hidden) this.dead = a.currentTime === t; }, 600);
  }
  /** Built ahead of the first press: it takes a third of a second, and it stays silent until set(true). */
  ready() { if (!this.a) { this.build(); void this.a!.suspend(); } }
  set(on: boolean) {
    this.on = on;
    if (!on) this.quiet();
    if (on && !this.a) this.build();
    if (!this.a) return;
    if (on) void this.a.resume();
    this.level();
  }
  pause(hidden: boolean) { if (this.a) void (hidden || !this.on ? this.a.suspend() : this.a.resume()); }
  close() { this.quiet(); if (this.a && this.a.state !== 'closed') void this.a.close(); this.a = null; this.dead = false; }

  private build() {
    const a = (this.a = new AudioContext());
    this.osc = [];
    this.out = a.createGain(); this.out.gain.value = 0;
    const press = (this.press = a.createDynamicsCompressor());
    this.out.connect(press).connect(a.destination);
    this.ear = a.createAnalyser(); this.ear.fftSize = 32; this.out.connect(this.ear);
    // A tunnel answers back: a short, dull echo that is silent in the open.
    const late = a.createDelay(0.5), dull = a.createBiquadFilter();
    late.delayTime.value = 0.11; dull.type = 'lowpass'; dull.frequency.value = 900;
    this.echo = a.createGain(); this.echo.gain.value = 0;
    this.out.connect(late).connect(dull).connect(this.echo).connect(press); this.echo.connect(late);
    this.noise = a.createBuffer(1, a.sampleRate * 3, a.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const layer = (type: BiquadFilterType, f: number, q: number) => {
      const s = a.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
      const g = a.createGain(); g.gain.value = 0;
      s.connect(b).connect(g).connect(this.out); s.start();
      return [b, g] as const;
    };
    [this.low, this.rumble] = layer('lowpass', 120, 0.8);
    [, this.wind] = layer('bandpass', 780, 0.5);
    this.hum = a.createGain(); this.hum.gain.value = 0;
    const soft = a.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1500;
    for (const type of ['sawtooth', 'triangle'] as const) { const o = a.createOscillator(); o.type = type; o.connect(soft); o.start(); this.osc.push(o); }
    soft.connect(this.hum).connect(this.out);
  }

  /** `v` is speed and `acc` its change per second, both as a share of full speed. */
  run(v: number, acc: number, deep = false, sea = false, clock = 0) {
    const a = this.a; if (!a || !this.on) return;
    const t = a.currentTime, to = (p: AudioParam, x: number) => p.setTargetAtTime(x, t, 0.06);
    if (sea) {
      // An electric boat: wash along the hull, small waves at the jetty, and a low motor.
      const lap = 0.5 + 0.5 * Math.sin(clock * 1.7) * Math.sin(clock * 0.63);
      to(this.low.frequency, 260 + v * 500 + lap * 160); to(this.rumble.gain, 0.05 + lap * 0.09 + v * 0.4); to(this.wind.gain, 0.012 + lap * 0.03 + v * 0.22);
      to(this.echo.gain, 0); to(this.osc[0].frequency, 70 + v * 90); to(this.osc[1].frequency, 105 + v * 135); to(this.hum.gain, v > 0.01 ? 0.03 : 0);
      return;
    }
    to(this.low.frequency, 90 + v * 420); to(this.rumble.gain, v ? 0.25 + v * 0.75 : 0); to(this.wind.gain, v * v * (deep ? 0.42 : 0.16)); to(this.echo.gain, deep ? 0.42 : 0);
    // The inverter climbs in steps as it pulls away, then glides; it sings again under braking.
    const step = acc > 0 && v < 0.35 ? 220 + Math.floor(v * 14) * 55 : 210 + v * 760;
    to(this.osc[0].frequency, step); to(this.osc[1].frequency, step * 1.5);
    to(this.hum.gain, v > 0.01 ? Math.min(0.075, Math.abs(acc) * 0.11) : 0);
  }
  private burst(type: BiquadFilterType, f0: number, f1: number, vol: number, len: number, delay = 0) {
    const a = this.a; if (!a || !this.on) return;
    const t = a.currentTime + delay, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain();
    s.buffer = this.noise; b.type = type; b.Q.value = 1.2;
    b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b).connect(g).connect(this.out); s.start(t, Math.random() * 2); s.stop(t + len + 0.05);
  }
  private tone(f: number, vol: number, rise: number, len: number, type: OscillatorType = 'sine', delay = 0) {
    const a = this.a; if (!a || !this.on) return;
    const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.05);
  }
  /** The ferry's horn: two low notes, held. */
  horn() { for (const [f, vol] of [[196, 0.12], [247, 0.1], [98, 0.1]]) this.tone(f, vol, 0.08, 1.1, 'triangle'); }
  /** The brass bell on the fore deck, struck twice at the jetty. */
  bell() { for (const d of [0, 0.42]) for (const [m, vol, len] of [[1, 0.13, 1.5], [2.02, 0.08, 1], [2.98, 0.05, 0.6], [5.4, 0.025, 0.25]]) this.tone(784 * m, vol, 0.004, len, 'sine', d); }
  joint(v: number) { for (const d of [0, 0.09]) this.burst('lowpass', 420, 90, 0.5 + v * 0.4, 0.09, d); }
  hiss() { this.burst('highpass', 2600, 5200, 0.12, 0.7); }
  doors(delay = 0) { this.burst('bandpass', 500, 1300, 0.28, 0.55, delay + 0.1); this.burst('lowpass', 300, 80, 0.7, 0.12, delay + 0.62); }
  /** Two soft bells: rising when the doors open, falling when they close. */
  chime(open: boolean) {
    const a = this.a; if (!a || !this.on) return;
    (open ? [659, 880] : [880, 659]).forEach((f, i) => {
      const t = a.currentTime + i * 0.2;
      for (const [m, vol] of [[1, 0.16], [2.01, 0.04]]) {
        const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f * m;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
        o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.8);
      }
    });
  }
}
