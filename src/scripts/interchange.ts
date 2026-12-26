/** The page around the 3D interchange views. The 3D module and its models load only when a view is near the reader. */
import type { Egg, IxApi, IxData } from './three/interchange';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function webgl() {
  try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

type Data = Omit<IxData, 'ways'> & { start: number; open: boolean; ways: { id: string; checked: boolean; label: string; colours: string[]; steps: (IxData['ways'][number]['steps'][number] & { text: string; unknown: string | null })[] }[] };

// Each hint shows once to each reader. A browser that keeps nothing just shows them again.
const seen = new Set<string>();
try { for (const k of (localStorage.getItem('ix-hints') ?? '').split(' ')) seen.add(k); } catch { /* private window */ }
const press = matchMedia('(hover: none), (pointer: coarse)').matches ? 'Tap' : 'Click';
const pageNight = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };

/** The first one is the pace at the start (owner's choice). Each tap goes to the next one. */
const PACES = [{ rate: 1.25, text: '1.25x', word: 'Normal pace' }, { rate: 2, text: '2x', word: 'Fast' }, { rate: 0.5, text: '0.5x', word: 'Very slow' }, { rate: 1, text: '1x', word: 'Slow' }];

function setUp(root: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...root.querySelectorAll<T>(s)];
  const data: Data = JSON.parse($('[data-ix-json]').textContent!);
  let api: IxApi | null = null, loading: Promise<void> | null = null;
  let way = data.start, step = -1, flat = true, busy = false, loud = false, note = 0, playing = false, held = false, arrived = false, next = 0, night = pageNight(), chosen = false, pace = 0;

  function paint() {
    const W = data.ways[way], n = W.steps.length, s = W.steps[step];
    $$('[data-way]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === way)));
    $$('[data-steps]').forEach((d, i) => {
      d.hidden = i !== way;
      d.querySelectorAll('[data-step]').forEach((b, k) => { b.setAttribute('aria-pressed', String(k === step)); b.closest('li')!.classList.toggle('is-on', k === step); });
    });
    $$('[data-flat]').forEach((d, i) => {
      d.hidden = i !== way || !flat;
      d.querySelectorAll('[data-flat-step]').forEach((g, k) => g.classList.toggle('is-on', k === step));
    });
    root.classList.toggle('is-3d', !flat);
    root.classList.toggle('is-walk', step >= 0);
    const going = playing && !held;
    root.classList.toggle('is-playing', going);
    root.classList.toggle('is-there', arrived && !playing && step < n - 1); // the next press is on the reader
    $('[data-play-word]').textContent = going ? 'Pause' : playing ? 'Go on' : 'Watch';
    const line = $('[data-line]');
    if (line.children.length !== n) line.replaceChildren(...W.steps.map(() => document.createElement('i')));
    [...line.children].forEach((b, i) => (b as HTMLElement).style.setProperty('--done', i < step || (i === step && (flat || arrived)) ? '1' : '0'));
    $$('[data-three]').forEach((e) => (e.hidden = flat));
    $('[data-do="flat"]').textContent = busy ? 'Loading 3D' : flat ? 'See it in 3D' : 'Flat drawing';
    // The sign: the change in the opening view, then the one thing to do now. From the crossing on, it wears the next line's colour.
    const sign = $('[data-sign]'), crossed = step >= Math.floor(n / 2);
    sign.style.setProperty('--from', `var(--${W.colours[step < 0 || !crossed ? 0 : 1]})`);
    sign.style.setProperty('--to', `var(--${W.colours[step < 0 || crossed ? 1 : 0]})`);
    for (const o of $$('[data-strip]')) if (o.children.length !== n) o.replaceChildren(...W.steps.map((_, i) => { const li = document.createElement('li'); li.textContent = String(i + 1); return li; }));
    // Behind the windows of the loader: the city, or a tunnel where the change starts under the ground.
    $('[data-loader]').toggleAttribute('data-tunnel', (data.levels.find((l) => l.id === W.steps[0].path[0][2])?.y ?? 0) < 0);
    for (const k of ['--from', '--to']) $('[data-loader]').style.setProperty(k, `var(--${W.colours[k === '--from' ? 0 : 1]})`);
    const title = $('[data-sign-title]'), said = s ? s.title : W.label;
    if (title.textContent !== said) {
      title.textContent = said;
      // The new words come up from the line's stripe, so the eye sees that the sign has changed.
      if (!reduced && !root.classList.contains('is-loading')) for (const e of [title, title.previousElementSibling!]) e.animate([{ opacity: 0, transform: 'translateY(35%)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
    $('[data-sign-arrow]').setAttribute('d', data.arrows[s?.go ?? 'across']);
    $('[data-sign-count]').textContent = s ? `${step + 1} of ${n}` : `${n} steps`;
    // Under the buttons on small screens, where the list of steps is far below.
    $('[data-now]').hidden = !s;
    $('[data-now-text]').textContent = s?.text ?? '';
    $('[data-now-unknown]').textContent = s?.unknown ? `Not known yet: ${s.unknown}.` : '';
    $<HTMLButtonElement>('[data-go="-1"]').hidden = step < 0;
    $('[data-go="1"]').textContent = step < 0 ? 'Step by step' : step === n - 1 ? 'See it all' : 'Next step';
  }
  function light(on: boolean) {
    night = on;
    $('[data-stage]').dataset.light = on ? 'night' : 'day';
    $('[data-stage]').toggleAttribute('data-eye', root.hasAttribute('data-close'));
    $('[data-do="light"]').setAttribute('aria-pressed', String(on));
  }
  function relight(on: boolean) {
    const c = $('[data-canvas]');
    if (!api) { light(on); return; }
    // A blink between day and night, so the reader never sees half of each.
    c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }).finished.then((a) => {
      light(on);
      api!.repaint();
      a.cancel();
      c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
    });
  }
  function toast(text: string, ms = 4200) {
    const p = $('[data-toast]');
    p.textContent = text;
    p.classList.add('is-on');
    clearTimeout(note);
    note = window.setTimeout(() => p.classList.remove('is-on'), ms);
  }
  function hint(key: string, text: string) {
    if (seen.has(key)) return false;
    seen.add(key);
    try { localStorage.setItem('ix-hints', [...seen].join(' ').trim()); } catch { /* private window */ }
    toast(text);
    return true;
  }
  /** The bar of this step fills with the walk. */
  function fill() {
    const bar = $('[data-line]').children[step] as HTMLElement | undefined;
    if (!bar || arrived || flat || !api) return;
    bar.style.setProperty('--done', api.progress().toFixed(3));
    requestAnimationFrame(fill);
  }
  /** The walker has come to the end of the step. */
  function arrive() {
    if (step < 0 || arrived) return;
    arrived = true;
    const W = data.ways[way], last = step === W.steps.length - 1;
    paint();
    if (last) {
      playing = held = false;
      paint();
      toast(data.open ? 'That is the whole change.' : 'That is the plan. The link is not open yet.', 5200);
    } else if (playing) wait();
    else if (!hint('next', `${press} "Next step" to walk on.`) && upright.matches) hint('turn', 'Turn your phone for a wider view.');
  }
  const upright = matchMedia('(max-width: 40rem) and (orientation: portrait) and (pointer: coarse)');
  /** The phone is turned in the middle of the walk: the picture comes to the top once, so it fits with the buttons. */
  upright.addEventListener('change', () => { const b = $('[data-stage]').getBoundingClientRect(); if (step >= 0 && !flat && b.bottom > 0 && b.top < innerHeight) requestAnimationFrame(() => (upright.matches ? $('[data-sign]') : $('[data-stage]')).scrollIntoView({ block: 'start', behavior: 'instant' })); });
  /** In the demo, each step stays long enough to read it. */
  function wait() {
    clearTimeout(next);
    if (held) return;
    next = window.setTimeout(() => pick(step + 1, true), Math.min(5200, 1500 + data.ways[way].steps[step].text.length * 22) / Math.max(1, PACES[pace].rate));
  }
  function play() {
    if (playing) {
      held = !held;
      api?.hold(held);
      paint();
      if (held) clearTimeout(next); else if (arrived) wait();
      $('[data-say]').textContent = held ? 'Paused.' : 'Playing.';
      return;
    }
    const last = data.ways[way].steps.length - 1;
    playing = true;
    if (step >= 0 && step < last && arrived) { pick(step + 1, true); return; }
    pick(step < 0 || step === last ? 0 : step, true);
  }
  function pick(i: number, demo = false) {
    const n = data.ways[way].steps.length;
    clearTimeout(next);
    if (!demo) playing = false;
    held = false;
    arrived = false;
    step = i >= n || i < 0 ? -1 : i;
    paint();
    api?.go(step);
    if (step >= 0 && api && !flat && !root.classList.contains('is-loading')) { requestAnimationFrame(fill); let late = false; late = !api.ready(() => { if ((step < 0 || !hint('look', 'This is you. Drag to look around.')) && late) $('[data-toast]').classList.remove('is-on'); }); if (late) toast('The station is almost ready.', 9000); }
    const s = data.ways[way].steps[step];
    $('[data-say]').textContent = s ? `Step ${step + 1} of ${n}. ${s.title}.` : `${data.ways[way].label}, all ${n} steps.`;
  }
  /** A small surprise in the picture: one line of words, then it goes. */
  const egg = (e: Egg) => toast(`${e.text} ${e.found} of ${e.of} found.`, 3600);
  /** At the security check and the gate: what the walker does now, for as long as it takes. */
  const ACTS = { drop: ['Put your bag on the belt.', 2600], frisk: ['Arms out for the guard.', 2900], pick: ['Take your bag back.', 2100], tap: ['Tap your ticket.', 1700] } as const;
  const doing = (a: keyof typeof ACTS) => toast(ACTS[a][0], ACTS[a][1] / Math.max(0.75, PACES[pace].rate));
  /** The loader covers the picture until the station can be drawn. `at` is how far it is, `ms` how long the train takes to get there. */
  let slow = 0;
  function loader(at: number, ms: number) {
    const l = $('[data-loader]');
    root.classList.add('is-loading');
    l.style.setProperty('--at', String(at));
    l.style.setProperty('--ms', `${ms}ms`);
  }
  /** The doors open. */
  function lift() { clearTimeout(slow); root.classList.remove('is-loading'); }
  /** The station opens at the first step. The walker sets off when the reader can see them. */
  function open(a: IxApi) {
    if (step < 0) step = 0;
    a.go(step);
    a.hold(true);
    paint();
    loader(0.94, 7000);
    a.ready(() => {
      loader(1, 180);
      setTimeout(() => {
        lift();
        new IntersectionObserver((en, io) => {
          if (!en.at(-1)!.isIntersecting) return;
          io.disconnect();
          if (!held) a.hold(false);
          requestAnimationFrame(fill);
          if (step >= 0) hint('look', 'This is you. Drag to look around.');
        }, { threshold: 0.5 }).observe($('[data-stage]'));
      }, 200);
    });
  }
  const load = () => { busy = true; paint(); loader(0.3, 1200); slow = window.setTimeout(() => { $('[data-loader-word]').textContent = 'The first time takes a little longer'; }, 7000); return (loading ??= import('./three/interchange')
    .then((m) => { loader(0.55, 1500); return m.mount($('[data-canvas]'), $('[data-labels]'), data, reduced, (i) => pick(i), egg, arrive, doing); })
    .then((a) => { api = a; a.pace(PACES[pace].rate); flat = busy = false; if (way) a.way(way); open(a); })
    .catch((e) => { console.error('The 3D view did not load', e); loading = null; busy = false; flat = true; lift(); paint(); toast('The 3D view did not load. Reload the page to try again.', 6000); })); };

  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    const { step: st, way: w, go, do: act } = b.dataset;
    if (st !== undefined) {
      pick(+st);
      // From the list on a small screen, bring the view back.
      const top = $('[data-sign]').getBoundingClientRect().top;
      if (b.closest('ol') && (top < 0 || top > innerHeight / 2)) $('[data-sign]').scrollIntoView({ behavior: 'instant', block: 'start' });
    }
    else if (w !== undefined) { if (+w === way) return; way = +w; api?.way(way); if (flat) { step = -1; playing = held = arrived = false; paint(); } else pick(0); }
    else if (go) pick(step + +go);
    else if (act === 'play') play();
    else if (act === 'pace') {
      pace = (pace + 1) % PACES.length;
      const p = PACES[pace];
      b.textContent = p.text;
      b.setAttribute('aria-label', `Pace: ${p.word.toLowerCase()}`);
      api?.pace(p.rate);
      toast(`${p.word}.`, 1600);
    }
    else if (act === 'light') { chosen = true; relight(!night); }
    else if (act === 'flat') { if (!api) load(); else { flat = !flat; playing = held = false; clearTimeout(next); paint(); } }
    else if (act === 'sound') { loud = !loud; api?.sound(loud); b.setAttribute('aria-pressed', String(loud)); }
    else if (act === 'reset') api?.reset();
    else if (act === 'in' || act === 'out') api?.zoom(act === 'in' ? 1 : -1);
    else if (act === 'left' || act === 'right') api?.turn(act === 'left' ? -1 : 1);
  });

  // The view follows the edition of the page until the reader picks day or night here.
  light(night);
  const follow = () => { if (!chosen && pageNight() !== night) relight(!night); };
  new MutationObserver(follow).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', follow);

  root.classList.add('is-ready');
  $('[data-nav]').hidden = false;
  paint();
  if (!webgl()) return;
  $('[data-tools]').hidden = false;
  // The flat drawing stays until the reader asks for the 3D view: with reduced motion, to save data, and on a phone with very little memory.
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (reduced || nav.connection?.saveData || (nav.deviceMemory ?? 8) <= 2) return;
  loader(0.06, 0);
  const watch = () => {
    const io = new IntersectionObserver((en) => {
      if (!en.some((x) => x.isIntersecting)) return;
      io.disconnect();
      if ('requestIdleCallback' in window) requestIdleCallback(() => load(), { timeout: 1500 }); else setTimeout(load, 300);
    }, { rootMargin: '300px' });
    io.observe($('[data-stage]'));
  };
  if (document.readyState === 'complete') watch(); else addEventListener('load', watch, { once: true });
}
document.querySelectorAll<HTMLElement>('[data-ix]').forEach(setUp);
