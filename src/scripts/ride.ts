/**
 * The ride along the network (src/pages/ride.astro): the map stage in full screen, one line per stop, with a train
 * (ride-train.ts) along its foot. The slips follow the finger, and every stop is chosen at the moment of the press or
 * the release, never when an animation ends.
 */
import { RideTrain, type Stop } from './ride-train';

const stage = document.querySelector<HTMLElement>('[data-stage][data-tour="ride"]');
if (stage) start(stage);

/** From src/data: Line 3 runs underground all along; 13 of the 14 stations of Line 11 do; Line 7A ends below the airport.
 *  Lines 5, 8, 13 and the Thane Ring go underground for a part. */
const UNDER: Record<string, [Stop['under'], string]> = {
  'line-3': ['full', 'Underground'], 'line-11': ['full', 'Mostly underground'], 'line-7a': ['full', 'Part underground'],
  'line-5': ['part', 'Part underground'], 'line-8': ['part', 'Part underground'], 'line-13': ['part', 'Part underground'], 'thane-ring': ['part', 'Part underground'],
};

function start(el: HTMLElement) {
  const frame = el.querySelector<HTMLElement>('.stage__frame')!;
  const rail = el.querySelector<HTMLElement>('[data-rail]')!;
  const dock = el.querySelector<HTMLElement>('.dock')!;
  const panel = el.querySelector<HTMLElement>('[data-ride-start]')!;
  const go = panel.querySelector<HTMLButtonElement>('[data-go]')!;
  const cards = [...el.querySelectorAll<HTMLElement>('[data-card]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width: 64rem)');
  const send = (name: string, detail?: unknown) => el.dispatchEvent(new CustomEvent(name, { detail }));
  const make = (html: string, into: Element = frame) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return into.appendChild(t.content.firstElementChild as HTMLElement);
  };
  /** A computer: a mouse and room for it. A phone, and a window as narrow as one, gets the words and the lists for a finger. Asked anew each time, because a window can change. */
  const computer = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 48rem)');
  /** What the reader chose before, on this device only. A private window may refuse: then nothing is kept. */
  const store = (key: string, value?: string) => { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { /* not kept */ } return null; };
  const nameOf = (c: HTMLElement) => c.querySelector('.slip__name')!.textContent!.trim();
  const shortOf = (i: number) => (i ? nameOf(cards[i]).replace(/ \(.*/, '') : 'the network');
  const routeOf = (c: HTMLElement) => c.querySelector('.slip__route')!.textContent!.trim();
  const arrow = (back = false) => `<svg viewBox="0 0 24 24" aria-hidden="true"${back ? ' style="scale:-1 1"' : ''}><path d="M4 12h15M12 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>`;
  const speaker = (yes: boolean) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="${yes ? 'M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12' : 'M16 9l6 6M22 9l-6 6'}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;

  const horn = (yes: boolean) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5v5h3l1.6 5h2.8L9 14.5h1.5L18 19V5l-7.5 4.5z" fill="currentColor"/><path d="${yes ? 'M20.5 9.5a3.5 3.5 0 0 1 0 5' : 'M3 3l18 18'}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;

  let at = Math.max(0, cards.findIndex((c) => c.classList.contains('is-on')));
  let riding = false;
  let sound = true;
  let voice = store('ride-voice') !== 'off';
  let sheet: HTMLElement | null = null;

  // ----- The train: it stands along the foot of the map before the ride starts -----
  const band = make('<div class="rideband"></div>');
  const train = new RideTrain(band, reduced);
  train.sound.speak(voice);
  const stopOf = (c: HTMLElement): Stop => {
    const m = c.querySelector<HTMLElement>('.lmark');
    if (!m) return { id: '', livery: '#f5b90a', mark: '', colour: '#ff6a13', ink: '#fff', name: 'The network', route: routeOf(c) };
    const css = getComputedStyle(m);
    const [under, note] = UNDER[c.dataset.card!] ?? [];
    const sea = c.dataset.card === 'water';
    return { id: c.dataset.card ?? '', sea, under, note: sea ? 'Proposed' : note, livery: m.classList.contains('lmark--none') ? '#d9d4c8' : css.backgroundColor, mark: m.textContent!.trim(), colour: css.backgroundColor, ink: css.color, name: nameOf(c), route: routeOf(c) };
  };
  const fit = () => {
    // On a phone the slips differ in height: the map keeps clear of the one in front, not of the tallest.
    const front = () => dock.offsetHeight - rail.offsetHeight + (cards[at]?.offsetHeight ?? 0) + 24;
    el.dataset.foot = String(band.offsetHeight + (wide.matches ? 8 : riding ? front() : panel.offsetHeight));
    el.dataset.side = String(wide.matches ? (riding ? 330 : panel.offsetWidth) : 0);
    el.dataset.right = String(wide.matches && sheet?.dataset.kind ? sheet.offsetWidth : 0);
  };
  el.classList.add('is-set', 'has-train', 'has-moved');
  fit();
  // The map frames its line again when the window changes shape (full screen, a turned phone), not when a phone's address bar slides.
  let box = [innerWidth, innerHeight];
  let reframe = 0;
  addEventListener('resize', () => {
    fit();
    if (innerWidth === box[0] && Math.abs(innerHeight - box[1]) < 120) return;
    box = [innerWidth, innerHeight];
    clearTimeout(reframe);
    reframe = window.setTimeout(() => {
      fit();
      if (!el.classList.contains('is-roaming')) send('stage:fit');
      if (riding) { cancelAnimationFrame(spring); rail.scrollLeft = restOf(at); }
    }, 120);
  });

  // ----- The slips' row: it follows the finger, then a spring takes it to its stop with the finger's own speed -----
  const restOf = (i: number) => cards[i].offsetLeft - (parseFloat(getComputedStyle(rail).scrollPaddingLeft) || 0);
  let spring = 0;
  const glideTo = (i: number, speed = 0) => {
    cancelAnimationFrame(spring);
    const to = restOf(i);
    if (reduced) { rail.scrollLeft = to; return; }
    // Critically damped, about 0.3 s: no bounce, and a new press takes over from where the row is.
    const w = 17;
    let x = rail.scrollLeft - to, v = speed, last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0, (now - last) / 1000));
      last = now;
      const c = v + w * x, e = Math.exp(-w * dt);
      x = (x + c * dt) * e;
      v = c * e - w * x;
      if (Math.abs(x) < 0.5 && Math.abs(v) < 20) { rail.scrollLeft = to; return; }
      rail.scrollLeft = to + x;
      spring = requestAnimationFrame(step);
    };
    spring = requestAnimationFrame(step);
  };

  let hud: HTMLElement | null = null;
  let nav: HTMLElement | null = null;
  let end: HTMLElement | null = null;
  const paint = () => {
    if (!hud || !nav) return;
    hud.querySelectorAll('i').forEach((t, i) => { t.classList.toggle('is-past', i <= at); t.classList.toggle('is-at', i === at); });
    hud.querySelector('.hud__at')!.textContent = `${train.moving && wide.matches ? 'Next stop' : 'Stop'} ${at + 1} of ${cards.length}`;
    nav.querySelector('[data-recentre]')!.textContent = `Back to ${shortOf(at)}`;
    nav.querySelector<HTMLButtonElement>('[data-prev]')!.disabled = at === 0;
    if (sheet?.dataset.kind === 'info' && sheet.dataset.at !== String(at)) fill('info');
  };
  train.onArrive = paint;

  let rode = false;
  /** The way in names the line it starts from: after a ride, from a shared link, or after a press on the map. */
  const label = () => { go.firstChild!.textContent = at ? `${rode ? 'Carry on' : 'Start'} from ${shortOf(at)} ` : 'Start the ride '; };

  /** Choose a stop now: the map, the train and the count answer in the same frame; the slip follows. */
  const choose = (i: number, { speed = 0, instant = false } = {}) => {
    const by = Math.sign(i - at);
    if (by) {
      at = i;
      did('move');
      if (!wide.matches) fit();
      send('stage:go', { id: cards[i].dataset.card || null, rail: false });
      train.go(stopOf(cards[i]));
      paint();
    }
    if (!wide.matches && !instant) return glideTo(i, speed);
    cancelAnimationFrame(spring);
    rail.scrollLeft = restOf(i);
    // A wide screen shows one slip: the new one comes from the side the reader is going to. Keys get no motion.
    if (by && !instant && !reduced) cards[i].animate([{ opacity: 0.4, translate: `${by * 28}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  };
  const move = (by: number, instant = false) => {
    if (end && !end.hidden) { if (by < 0) end.hidden = true; return; }
    if (at + by >= cards.length) { end!.hidden = false; end!.querySelector<HTMLElement>('a')!.focus(); return; }
    if (at + by >= 0) choose(at + by, { instant });
  };
  // A line chosen on the map itself (its mark or its stroke): the stage has moved, the ride follows.
  el.addEventListener('stage:line', (event) => {
    const { index } = (event as CustomEvent<{ index: number }>).detail;
    if (index === at) return;
    at = index;
    did('move');
    train.go(stopOf(cards[at]));
    if (riding) { cancelAnimationFrame(spring); rail.scrollLeft = restOf(at); }
    else label();
    paint();
  });

  // ----- The floating panel: more info about the line, or the list of controls -----
  const templates = document.querySelectorAll<HTMLTemplateElement>('template[data-info]');
  const controls = document.querySelector<HTMLTemplateElement>('template[data-info-controls]')!;
  let opener: HTMLElement | null = null;
  const fill = (kind: 'info' | 'keys') => {
    const body = sheet!.querySelector<HTMLElement>('.rpanel__body')!;
    const from = kind === 'keys' ? controls : [...templates].find((t) => t.dataset.info === (cards[at].dataset.card ?? ''));
    body.replaceChildren(from ? from.content.cloneNode(true) : '');
    if (kind === 'keys') {
      body.insertAdjacentHTML('afterbegin', '<div class="rinfo__head"><h2>Controls</h2></div>');
      body.insertAdjacentHTML('beforeend', '<button type="button" class="tbtn tbtn--quiet" data-tips>Show the tips again</button>');
      body.querySelector('[data-tips]')!.addEventListener('click', () => { shut(); teach(true); });
    }
    else {
      // The strip on a phone leaves out the figures, so the panel has them there.
      const more = [...cards[at].querySelectorAll('.slip__undrawn, .slip__facts')].map((n) => n.cloneNode(true));
      body.querySelector('.rinfo__head')?.after(...more);
    }
    body.scrollTop = 0;
    sheet!.dataset.at = String(at);
    sheet!.setAttribute('aria-label', kind === 'keys' ? 'Controls' : `More about ${shortOf(at)}`);
  };
  const buttons = () => el.querySelectorAll<HTMLElement>('[data-more], [data-help]').forEach((b) => b.setAttribute('aria-expanded', String(sheet?.dataset.kind === (b.hasAttribute('data-more') ? 'info' : 'keys'))));
  /** A key gets no motion; a press does. */
  const show = (kind: 'info' | 'keys', instant = false) => {
    if (sheet?.dataset.kind === kind) return shut(instant);
    const was = Boolean(sheet?.dataset.kind);
    if (!was) opener = document.activeElement as HTMLElement | null;
    sheet!.classList.toggle('is-instant', instant || was);
    sheet!.style.translate = '';
    sheet!.dataset.kind = kind;
    sheet!.inert = false;
    fill(kind);
    el.classList.add('has-panel');
    buttons();
    did(kind);
    sheet!.focus({ preventScroll: true });
    if (wide.matches) { fit(); if (!el.classList.contains('is-roaming')) send('stage:go', { id: cards[at].dataset.card || null }); }
  };
  const shut = (instant = false) => {
    if (!sheet?.dataset.kind) return;
    sheet.classList.toggle('is-instant', instant);
    delete sheet.dataset.kind;
    sheet.style.translate = '';
    sheet.inert = true;
    el.classList.remove('has-panel');
    buttons();
    (opener?.isConnected ? opener : nav?.querySelector<HTMLElement>('[data-more]'))?.focus({ preventScroll: true });
    if (wide.matches) { fit(); if (!el.classList.contains('is-roaming')) send('stage:go', { id: cards[at].dataset.card || null }); }
  };
  const makeSheet = () => {
    const s = make('<section class="rpanel" tabindex="-1"><div class="rpanel__bar"><button type="button" class="tbtn tbtn--quiet" data-shut>Close</button></div><div class="rpanel__body" data-lenis-prevent></div></section>');
    s.inert = true;
    s.querySelector('[data-shut]')!.addEventListener('click', () => shut());
    // A phone pulls the sheet down by its bar; upwards it only gives a little.
    const bar = s.querySelector<HTMLElement>('.rpanel__bar')!;
    let pull: { id: number; y: number; t: number } | null = null;
    bar.addEventListener('pointerdown', (e) => {
      if (wide.matches || pull || (e.target as Element).closest('button')) return;
      pull = { id: e.pointerId, y: e.clientY, t: e.timeStamp };
      bar.setPointerCapture(e.pointerId);
      s.classList.add('is-instant');
    });
    bar.addEventListener('pointermove', (e) => {
      if (!pull || e.pointerId !== pull.id) return;
      const dy = e.clientY - pull.y;
      s.style.translate = `0 ${dy > 0 ? dy : dy / 6}px`;
    });
    const drop = (e: PointerEvent) => {
      if (!pull || e.pointerId !== pull.id) return;
      const dy = e.clientY - pull.y, speed = dy / Math.max(1, e.timeStamp - pull.t);
      pull = null;
      s.classList.remove('is-instant');
      if (e.type === 'pointerup' && dy > 12 && (dy > 110 || speed > 0.4)) return shut();
      s.style.translate = '';
    };
    bar.addEventListener('pointerup', drop);
    bar.addEventListener('pointercancel', drop);
    return s;
  };

  // ----- The tips: one at a time, and each one goes when the reader has done it -----
  type Deed = 'move' | 'roam' | 'station' | 'info' | 'keys';
  const tips = (): [Deed, string, string][] => computer.matches
    ? [
        ['move', 'Go to the next line', 'Press the right arrow key, or click "Next line".'],
        ['roam', 'Look around', 'Drag the map. Turn the mouse wheel on it to zoom.'],
        ['station', 'Meet a station', 'Every dot on a line is a station. Click one for its card.'],
        ['info', 'Read about the line', 'Press I, or click "More info", for photos and the latest news.'],
        ['keys', 'See every control', 'Press the question mark key. F is for full screen, M is for sound, A is for the announcements.'],
      ]
    : [
        ['move', 'Go to the next line', 'Swipe the card or the train to the left.'],
        ['roam', 'Look around', 'Drag the map with one finger. Pinch it to zoom.'],
        ['station', 'Meet a station', 'Every dot on a line is a station. Tap one for its card.'],
        ['info', 'Read about the line', 'Tap "More info" for photos and the latest news.'],
      ];
  let tip: HTMLElement | null = null;
  let step = -1;
  let rides = 0;
  let wait = 0;
  const known = new Set<Deed>();
  const hush = (keep: boolean) => {
    clearTimeout(wait);
    const old = tip;
    tip = null;
    step = -1;
    if (keep) store('ride-tips', 'done');
    if (!old) return;
    old.classList.add('is-out');
    setTimeout(() => old.remove(), 160);
  };
  const next = () => {
    clearTimeout(wait);
    const all = tips();
    do step++; while (step < all.length && known.has(all[step][0]));
    if (step >= all.length) return hush(true);
    rides = 0;
    word();
  };
  /** The words of the tip in view, for the device it is read on. */
  const word = () => {
    const all = tips();
    const [, head, text] = all[step];
    tip!.classList.remove('is-done');
    tip!.querySelector('b')!.textContent = head;
    tip!.querySelector('p')!.textContent = text;
    tip!.querySelector('.ridetip__n')!.textContent = `Tip ${step + 1} of ${all.length}`;
    tip!.querySelector('[data-tip-next]')!.textContent = step === all.length - 1 ? 'Done' : 'Next tip';
  };
  const did = (what: Deed) => {
    known.add(what);
    if (!tip || step < 0) return;
    // The reader has done it: say so for a moment, then go on. A tip that is passed over for two lines gives way too.
    const now = tips()[step]?.[0];
    if (now !== what && !(what === 'move' && ++rides >= 2)) return;
    if (tip.classList.contains('is-done')) return;
    if (now === what) tip.classList.add('is-done');
    clearTimeout(wait);
    wait = window.setTimeout(() => tip && next(), 700);
  };
  const teach = (again = false) => {
    if (!riding || (!again && store('ride-tips'))) return;
    if (tip) hush(false);
    if (again) known.clear();
    tip = make('<div class="ridetip" role="status"><span class="ridetip__n"></span><b></b><p></p><div><button type="button" class="tbtn" data-tip-next></button><button type="button" class="tbtn" data-tip-skip>Skip the tips</button></div></div>');
    tip.querySelector('[data-tip-next]')!.addEventListener('click', next);
    tip.querySelector('[data-tip-skip]')!.addEventListener('click', () => hush(true));
    next();
  };
  computer.addEventListener('change', () => { if (tip && step >= 0) { if (step < tips().length) word(); else hush(true); } });
  el.addEventListener('stage:roam', () => did('roam'));
  new MutationObserver(() => { if (riding && el.classList.contains('has-station')) did('station'); }).observe(el, { attributes: true, attributeFilter: ['class'] });

  // ----- Full screen, on a computer: from the start press on, unless the reader turned it off the last time -----
  const canFill = document.fullscreenEnabled;
  const filled = () => Boolean(document.fullscreenElement);
  const fillScreen = (yes: boolean) => { if (canFill && (computer.matches || !yes) && yes !== filled()) void (yes ? document.documentElement.requestFullscreen({ navigationUI: 'hide' }) : document.exitFullscreen()).catch(() => {}); };
  const toggleScreen = () => { store('ride-full', filled() ? 'off' : 'on'); fillScreen(!filled()); };
  document.addEventListener('fullscreenchange', () => {
    const b = hud?.querySelector('[data-full]');
    if (b) { b.setAttribute('aria-pressed', String(filled())); b.innerHTML = corners(filled()); }
  });
  const corners = (yes: boolean) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${yes ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>`;

  // ----- Night or morning: the site's own switch (theme.ts) does the work, this button shows it in the ride -----
  const paper = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const isNight = () => (document.documentElement.dataset.theme ?? (scheme.matches ? 'dark' : 'light')) === 'dark';
  /** A press wipes the other edition in from the button; a key changes it at once (theme.ts reads `detail`). */
  const turn = (e?: MouseEvent) => paper?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: e?.detail ?? 0, clientX: e?.clientX ?? 0, clientY: e?.clientY ?? 0 }));
  const sky = () => {
    const b = hud?.querySelector('[data-sky]');
    if (!b) return;
    const night = isNight();
    b.setAttribute('aria-label', night ? 'Change to day' : 'Change to night');
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${night ? '<circle cx="12" cy="12" r="4.6" fill="currentColor"/><path d="M12 1.5v3.4M12 19.1v3.4M1.5 12h3.4M19.1 12h3.4M4.6 4.6 7 7M17 17l2.4 2.4M19.4 4.6 17 7M7 17l-2.4 2.4" fill="none" stroke="currentColor" stroke-width="2.4"/>' : '<path d="M20.5 14.6A8.8 8.8 0 0 1 9.4 3.5a8.8 8.8 0 1 0 11.1 11.1z" fill="currentColor"/>'}</svg>`;
  };
  new MutationObserver(sky).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  scheme.addEventListener('change', sky);

  // ----- A swipe on the slips or on the train -----
  let drag: { id: number; x: number; left: number; moved: boolean; far: number; log: [number, number][] } | null = null;
  let dragged = false;
  const down = (e: PointerEvent) => {
    // A second finger never takes over a swipe.
    if (!riding || drag || e.button || !e.isPrimary || (e.target as Element).closest('.ridenav')) return;
    dragged = false;
    drag = { id: e.pointerId, x: e.clientX, left: rail.scrollLeft, moved: false, far: 0, log: [[e.timeStamp, e.clientX]] };
  };
  const slide = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 6) return;
      // Only now: a plain press must still open a slip's link.
      drag.moved = dragged = true;
      cancelAnimationFrame(spring);
      drag.left = rail.scrollLeft + dx;
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    }
    if (Math.abs(dx) > Math.abs(drag.far)) drag.far = dx;
    drag.log.push([e.timeStamp, e.clientX]);
    if (drag.log.length > 12) drag.log.shift();
    if (!wide.matches) rail.scrollLeft = drag.left - dx;
  };
  const up = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { x, moved, far, log } = drag;
    drag = null;
    if (!moved) return;
    const dx = e.clientX - x;
    // The speed of the last 90 ms, px per ms: a finger that stopped before it let go has none.
    const recent = log.filter(([t]) => e.timeStamp - t < 90);
    const speed = recent.length > 1 ? (recent[recent.length - 1][1] - recent[0][1]) / Math.max(8, e.timeStamp - recent[0][0]) : 0;
    const flick = Math.abs(speed) > 0.11;
    // A finger that went one way and came back has changed its mind.
    const back = Math.abs(far) - Math.abs(dx) > 24 || Math.sign(far) !== Math.sign(dx);
    const goes = e.type === 'pointerup' && !(back && flick) && Math.sign(far) === Math.sign(dx) && (flick ? Math.sign(speed) === Math.sign(dx) : Math.abs(dx) > 90);
    const to = at - Math.sign(dx);
    if (goes && to >= cards.length) { glideTo(at, -speed * 1000); return move(1); }
    if (goes && to >= 0) return choose(to, { speed: -speed * 1000 });
    if (!wide.matches) glideTo(at, -speed * 1000);
  };
  for (const area of [band, dock]) {
    area.addEventListener('pointerdown', down);
    area.addEventListener('pointermove', slide);
    area.addEventListener('pointerup', up);
    area.addEventListener('pointercancel', up);
  }
  // The stage has its own click on a slip; in the ride the ride answers. The end of a swipe is not a click.
  rail.addEventListener('dragstart', (e) => { if (riding) e.preventDefault(); });
  rail.addEventListener('click', (e) => {
    if (!riding) return;
    const i = cards.indexOf((e.target as Element).closest<HTMLElement>('[data-card]')!);
    if (dragged || (i >= 0 && i !== at)) { e.preventDefault(); e.stopImmediatePropagation(); }
    if (!dragged && i >= 0 && i !== at) choose(i);
    dragged = false;
  }, true);

  // ----- The wheel: one gesture is one stop, however long the gesture runs on -----
  let sum = 0, last = 0, locked = 0, lastD = 0, stepped = false;
  frame.addEventListener('wheel', (e) => {
    // Over the map the wheel zooms the map; over the slips and the train it calls the next stop.
    if (!riding || e.ctrlKey || (e.target as Element).closest('.stage__live, .stage__sheet, .rpanel')) return;
    e.preventDefault();
    e.stopPropagation();
    const now = e.timeStamp;
    const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    const gap = now - last;
    // A trackpad's glide fades out; a turned wheel sends equal, large steps. Only the glide is ignored.
    const glide = gap < 160 && Math.abs(d) <= Math.abs(lastD) && !(d === lastD && Math.abs(d) >= 80);
    last = now;
    lastD = d;
    if (gap > 160) sum = 0;
    if (now < locked || (stepped && glide)) return;
    if (stepped) { stepped = false; sum = 0; }
    sum += d;
    if (Math.abs(sum) < 30) return;
    move(sum > 0 ? 1 : -1);
    sum = 0;
    stepped = true;
    locked = now + 320;
  }, { passive: false, capture: true });

  // ----- Into the ride, and out of it -----
  const hear = (yes: boolean) => {
    sound = yes;
    // A browser gives sound only after a press, so the train stays silent until the ride starts.
    if (riding) train.sound.set(yes);
    for (const b of el.querySelectorAll<HTMLElement>('[data-sound]')) {
      b.setAttribute('aria-pressed', String(yes));
      b.innerHTML = `${speaker(yes)}<span class="${b.closest('.hud') ? 'visually-hidden' : ''}">Train sounds</span>`;
    }
    const b = hud?.querySelector<HTMLElement>('[data-voice]');
    if (!b) return;
    b.setAttribute('aria-pressed', String(yes && voice));
    b.innerHTML = `${horn(yes && voice)}<span class="visually-hidden">Announcements</span>`;
  };
  /** The announcements have a button of their own; they are part of the sound, so without sound they are off too. */
  const announce = (yes: boolean) => {
    voice = yes;
    store('ride-voice', yes ? 'on' : 'off');
    train.sound.speak(yes);
    hear(yes || sound);
  };
  const board = (i: number) => {
    if (riding) return;
    riding = rode = true;
    const back = document.activeElement as HTMLElement | null;
    const y = window.scrollY;
    el.style.minHeight = `${el.offsetHeight}px`;
    document.documentElement.classList.add('is-riding');
    el.classList.add('is-riding');
    panel.hidden = true;
    fillScreen(store('ride-full') !== 'off');
    const help = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9a4 4 0 1 1 5.6 3.7c-1 .5-1.6 1.2-1.6 2.3M12 18v2.4" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>';
    hud = make(`<div class="hud">
      <div class="hud__track" aria-hidden="true">${cards.map((c) => `<i style="${c.getAttribute('style') ?? ''}"></i>`).join('')}</div>
      <p class="hud__at" aria-live="polite"></p>
      <span class="hud__btns"><button type="button" class="tbtn tbtn--quiet tbtn--icon" data-help aria-expanded="false" aria-label="Controls">${help}</button>${canFill ? `<button type="button" class="tbtn tbtn--quiet tbtn--icon" data-full aria-pressed="${filled()}" aria-label="Full screen">${corners(filled())}</button>` : ''}<button type="button" class="tbtn tbtn--quiet tbtn--icon" data-sky></button><button type="button" class="tbtn tbtn--quiet tbtn--icon" data-voice title="Announcements"></button><button type="button" class="tbtn tbtn--quiet tbtn--icon" data-sound></button><button type="button" class="tbtn tbtn--quiet" data-exit><span>Leave<span class="hud__more"> the ride</span></span></button></span></div>`);
    nav = make(`<div class="ridenav"><span class="ridenav__swipe">Swipe here for the next line</span><button type="button" class="tbtn tbtn--quiet" data-recentre></button><button type="button" class="tbtn tbtn--quiet" data-more aria-expanded="false">More info</button><button type="button" class="tbtn tbtn--quiet" data-prev>${arrow(true)} Back</button><button type="button" class="tbtn" data-next>Next line ${arrow()}</button></div>`, el.querySelector('.dock__top')!);
    end = make(`<div class="tend" hidden><h2>That is the whole network</h2><p>You saw every line that is running, being built or planned.</p><div><a class="tbtn" href="/#lines">Read every line's record</a><button type="button" class="tbtn tbtn--quiet" data-again>Ride again</button></div></div>`);
    const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>`;
    const zoomer = make(`<div class="zoomer" role="group" aria-label="Zoom"><button type="button" class="tbtn tbtn--quiet" data-in aria-label="Zoom in">${icon('M12 5v14M5 12h14')}</button><button type="button" class="tbtn tbtn--quiet" data-out aria-label="Zoom out">${icon('M5 12h14')}</button></div>`);
    const strip = make(`<p class="ridekeys" aria-hidden="true"><span><kbd>${arrow(true)}</kbd><kbd>${arrow()}</kbd> Lines</span><span><kbd>I</kbd> Info</span>${canFill ? '<span><kbd>F</kbd> Full screen</span>' : ''}<span><kbd>M</kbd> Sound</span><span><kbd>A</kbd> Voice</span><span><kbd>?</kbd> Controls</span></p>`, el.querySelector('.dock__top')!);
    strip.parentElement!.insertBefore(strip, nav);
    sheet = makeSheet();
    // On a phone the slip is one strip; its button opens the panel with the rest.
    const mores = cards.map((c) => make('<button type="button" class="tbtn tbtn--quiet slip__more" data-more aria-expanded="false">More info</button>', c));
    for (const b of mores) b.addEventListener('click', () => show('info'));
    const press = (root: HTMLElement, name: string, fn: () => void) => root.querySelector(`[data-${name}]`)!.addEventListener('click', fn);
    frame.setAttribute('role', 'dialog');
    frame.setAttribute('aria-modal', 'true');
    frame.setAttribute('aria-label', 'Ride the Mumbai Metro');
    frame.setAttribute('data-lenis-prevent', '');
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !el.classList.contains('has-station')) return sheet?.dataset.kind ? shut(true) : leave();
      const plain = !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat;
      const act: Record<string, () => void> = {
        i: () => show('info', true), '?': () => show('keys', true), m: () => hear(!sound), a: () => announce(!(sound && voice)), n: () => turn(), f: toggleScreen,
        '+': () => send('stage:zoom', 1), '=': () => send('stage:zoom', 1), '-': () => send('stage:zoom', -1),
        '0': () => send('stage:go', { id: cards[at].dataset.card || null }),
      };
      const todo = plain && act[e.key.toLowerCase()];
      if (todo) { e.preventDefault(); e.stopPropagation(); return todo(); }
      if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.repeat) { e.preventDefault(); e.stopPropagation(); return move(e.key === 'ArrowRight' ? 1 : -1, true); }
      if (e.key !== 'Tab') return;
      const f = [...frame.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)')].filter((n) => n.checkVisibility({ visibilityProperty: true }) && n.tabIndex >= 0);
      const [first, final] = [f[0], f[f.length - 1]];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); final.focus(); }
      else if (!e.shiftKey && document.activeElement === final) { e.preventDefault(); first.focus(); }
    };
    const leave = () => {
      if (!riding) return;
      riding = false;
      drag = null;
      cancelAnimationFrame(spring);
      hush(false);
      fillScreen(false);
      el.classList.remove('has-panel');
      document.removeEventListener('keydown', keys, true);
      document.documentElement.classList.remove('is-riding');
      el.classList.remove('is-riding');
      for (const a of ['role', 'aria-modal', 'aria-label', 'data-lenis-prevent']) frame.removeAttribute(a);
      el.style.minHeight = '';
      send('stage:free', false);
      train.sound.set(false);
      for (const part of [hud, nav, end, zoomer, strip, sheet, ...mores]) part?.remove();
      hud = nav = end = sheet = null;
      panel.hidden = false;
      label();
      window.scrollTo(0, y);
      fit();
      send('stage:fit');
      (back?.isConnected && back !== document.body ? back : go).focus({ preventScroll: true });
    };
    document.addEventListener('keydown', keys, true);
    press(hud, 'exit', leave);
    press(hud, 'sound', () => hear(!sound));
    press(hud, 'voice', () => announce(!(sound && voice)));
    hud.querySelector<HTMLElement>('[data-sky]')!.addEventListener('click', turn);
    sky();
    press(hud, 'help', () => show('keys'));
    if (canFill) press(hud, 'full', toggleScreen);
    press(nav, 'more', () => show('info'));
    press(nav, 'next', () => move(1));
    press(nav, 'prev', () => move(-1));
    press(nav, 'recentre', () => send('stage:go', { id: cards[at].dataset.card || null }));
    press(end, 'again', () => { end!.hidden = true; choose(0); });
    press(zoomer, 'in', () => send('stage:zoom', 1));
    press(zoomer, 'out', () => send('stage:zoom', -1));
    hear(sound);
    fit();
    send('stage:free', true);
    send('stage:fit');
    if (i === at) rail.scrollLeft = restOf(at);
    else choose(i, { instant: true });
    paint();
    nav.querySelector<HTMLElement>('[data-next]')!.focus({ preventScroll: true });
    // The first tip waits until the reader has seen where they are.
    wait = window.setTimeout(() => teach(), 900);
  };

  hear(sound);
  panel.querySelector('[data-sound]')!.addEventListener('click', () => hear(!sound));
  label();
  go.addEventListener('click', () => board(at));
  // The list under the map: get on at any line.
  document.querySelector('[data-ride-lines]')?.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('[data-stop]');
    if (!a || (e as MouseEvent).ctrlKey || (e as MouseEvent).metaKey || (e as MouseEvent).shiftKey) return;
    e.preventDefault();
    board(cards.findIndex((c) => c.dataset.card === a.dataset.stop));
  });

  // ----- The loader: the pictures, the map and the sound are ready before the start button shows -----
  const row = panel.querySelector<HTMLElement>('[data-ride-buttons]')!;
  const loader = panel.querySelector<HTMLElement>('[data-ride-load]')!;
  const bar = loader.querySelector<HTMLElement>('[data-load-bar]')!;
  const skip = loader.querySelector<HTMLButtonElement>('[data-load-skip]')!;
  /** How much of each part has come, 0 to 1, and its part of the line on the panel. */
  const parts = { train: 0, map: 0, sound: 0 };
  const WEIGHT = { train: 0.6, map: 0.35, sound: 0.05 };
  let loaded = false;
  const ready = () => {
    if (loaded) return;
    loaded = true;
    clearTimeout(slow);
    clearTimeout(cap);
    mapWatch.disconnect();
    const held = loader.contains(document.activeElement);
    row.classList.remove('is-loading');
    loader.remove();
    if (held) go.focus({ preventScroll: true });
  };
  const load = (part: keyof typeof parts, share: number) => {
    parts[part] = Math.max(parts[part], share);
    if (loaded) return;
    const all = Math.round(100 * (Object.keys(parts) as (keyof typeof parts)[]).reduce((sum, k) => sum + parts[k] * WEIGHT[k], 0));
    loader.querySelector('[data-load-share]')!.textContent = `${all}%`;
    loader.querySelector('[data-load-word]')!.textContent = parts.train < 1 ? 'Getting the train ready' : parts.map < 1 ? 'Drawing the map' : 'Switching on the sound';
    bar.setAttribute('aria-valuenow', String(all));
    bar.style.setProperty('--share', String(all / 100));
    if (all >= 100) window.setTimeout(ready, reduced ? 0 : 260);
    else if (parts.train === 1 && parts.map === 1 && share === 1 && part !== 'sound') {
      // The sound engine holds the page for a moment, so it is built while the reader still waits.
      window.setTimeout(() => { try { train.sound.ready(); } catch { /* a ride without sound */ } load('sound', 1); }, 60);
    }
  };
  const mapUp = () => { if (el.classList.contains('is-live')) load('map', 1); };
  const mapWatch = new MutationObserver(mapUp);
  mapWatch.observe(el, { attributes: true, attributeFilter: ['class'] });
  // A slow line, or a map that never comes: nobody has to wait for all of it.
  const slow = window.setTimeout(() => { skip.hidden = false; }, 6000);
  const cap = window.setTimeout(ready, 15000);
  skip.addEventListener('click', () => { ready(); board(at); });
  train.onLoad = (share) => load('train', share);
  mapUp();
  // Without the pictures the ride still works, only without its train.
  const first = at;
  train.load(stopOf(cards[at])).then(() => {
    band.classList.add('is-in');
    // The reader may be some stops along already.
    if (at !== first) train.go(stopOf(cards[at]));
  }, () => { band.remove(); el.classList.remove('has-train'); fit(); load('train', 1); });
}
