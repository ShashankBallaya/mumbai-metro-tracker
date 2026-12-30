/**
 * Motion for the whole page, orchestrated in one place.
 *   - Lenis smooth scroll, driven by GSAP's ticker so ScrollTrigger stays in sync.
 *   - Headline reveal (SplitText), counters and progress bars on first view.
 *   - The route ride and the timeline scrub (wide screens only).
 * With prefers-reduced-motion nothing here runs: every section is already fully
 * readable in its base state, so the page stays complete.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let lenisRef: Lenis | null = null;

if (!reduceMotion) {
  gsap.registerPlugin(ScrollTrigger, SplitText);

  // ---------- Smooth scroll ----------
  const lenis = new Lenis({ lerp: 0.12 });
  lenisRef = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // ---------- Headline reveal ----------
  // Not on phones: this script arrives there after the first paint, and a headline the reader already sees never hides.
  if (!window.matchMedia('(max-width: 47.99rem)').matches) document.fonts.ready.then(() => {
    document.querySelectorAll<HTMLElement>('[data-split]').forEach((el) => {
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit: (self) =>
          // Quick enough that the headline is readable in under a second; the lines still cascade.
          gsap.from(self.lines, { yPercent: 105, duration: 0.9, ease: 'expo.out', stagger: 0.07, delay: 0.05 }),
      });
    });
  });

  // Everything below the first screen is set up later, so building the scroll animations
  // never delays the first paint. Wide screens: when the browser is idle. Phones: on the
  // reader's first touch, scroll or key, as the 3D hero does; on a slow phone the setup is
  // one long task, and until a reader moves the page already shows every final value.
  let rideTrigger: ScrollTrigger | null = null;
  const whenIdle = (fn: () => void) =>
    'requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 200);
  const onFirstMove = (fn: () => void) => {
    const events = ['scroll', 'wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    const go = () => {
      events.forEach((t) => window.removeEventListener(t, go));
      fn();
    };
    events.forEach((t) => window.addEventListener(t, go, { passive: true, once: true }));
  };
  const later = window.matchMedia('(max-width: 63.99rem)').matches ? onFirstMove : whenIdle;
  later(() => {
    // ---------- Counters: the final value is already in the DOM; we count up to it ----------
    const countUp = (el: HTMLElement, delay = 0) => {
      const end = Number(el.dataset.count);
      const decimals = Number(el.dataset.decimals ?? 0);
      const state = { v: 0 };
      const fmt = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
      gsap.to(state, {
        v: end,
        duration: 1.2,
        delay,
        ease: 'expo.out',
        onUpdate: () => (el.textContent = fmt(state.v)),
        onComplete: () => (el.textContent = fmt(end)),
      });
    };
    // A progress row's figure moves with its bar (below); every other counter runs on its own.
    const rowOf = (el: Element) => el.closest('.work');
    document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
      if (rowOf(el)?.querySelector('[data-grow]')) return;
      ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => countUp(el) });
    });

    // ---------- Progress bars grow from the left on first view ----------
    // The rows of one table cascade, 45 ms apart, so a long table reads top to bottom instead of
    // every bar starting in the same frame. Each row's figure counts up with its bar.
    gsap.utils.toArray<HTMLElement>('[data-grow]').forEach((bar) => {
      const row = rowOf(bar);
      const delay = row ? [...row.parentElement!.children].indexOf(row) * 0.045 : 0;
      const figure = row?.querySelector<HTMLElement>('[data-count]');
      gsap.from(bar, {
        scaleX: 0,
        duration: 1.2,
        delay,
        ease: 'expo.out',
        scrollTrigger: { trigger: bar, start: 'top 90%', once: true, onEnter: () => figure && countUp(figure, delay) },
      });
    });

    // ---------- Keep scroll positions true when lazy parts change the page height ----------
    // (the map, the 3D scenes and fonts load after first paint and can push later sections down)
    let refreshTimer = 0;
    let lastHeight = document.documentElement.scrollHeight;
    new ResizeObserver(() => {
      const h = document.documentElement.scrollHeight;
      if (Math.abs(h - lastHeight) < 2) return;
      lastHeight = h;
      clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    }).observe(document.body);

    // ---------- The station fly-around: pinned on every screen size ----------
    setUpStation();

    // ---------- Wide screens: the ride and the timeline scrub ----------
    const mm = gsap.matchMedia();

    mm.add('(min-width: 64rem)', () => {
      rideTrigger = setUpRide();
      const tl = setUpTimeline();
      return () => {
        rideTrigger?.kill();
        rideTrigger = null;
        tl?.scrollTrigger?.kill();
        tl?.kill();
        document.querySelector('[data-ride]')?.classList.remove('is-riding');
        document.querySelector('[data-timeline]')?.classList.remove('is-scrubbing');
      };
    });

  });

  // ---------- In-page links go through Lenis (and into the ride when it is pinned) ----------
  document.addEventListener('click', (event) => {
    // A link a page script already handled (the hub's fact box index) is not a jump.
    if (event.defaultPrevented) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute('href')!.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    event.preventDefault();
    // A link pressed from the keyboard (detail 0) jumps at once: no motion on keyboard actions.
    const instant = event.detail === 0;
    // Lenis adds the page's scroll-padding (the phone's place strip) and the target's own scroll-margin to the
    // offset, so the check must too.
    const rest =
      8 +
      (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) +
      (parseFloat(getComputedStyle(target).scrollMarginTop) || 0);

    const stationIndex = target.dataset.rideStation;
    if (rideTrigger && stationIndex !== undefined) {
      const y = rideTrigger.start + (Number(stationIndex) / rideSegments()) * (rideTrigger.end - rideTrigger.start);
      lenis.scrollTo(y + 1, { immediate: instant });
    } else if (instant) {
      lenis.scrollTo(target, { offset: -8, immediate: true });
      requestAnimationFrame(() => {
        if (Math.abs(target.getBoundingClientRect().top - rest) > 2) lenis.scrollTo(target, { offset: -8, immediate: true });
      });
    } else {
      // Sections passed on the way lay out as they come near (content-visibility) and
      // pins can resize, so the target may move during the scroll. Check on arrival and
      // settle, a few times at most: the hub's register has 25 records to lay out on the way.
      const land = (tries: number) =>
        lenis.scrollTo(target, {
          offset: -8,
          duration: tries === 5 ? undefined : 0.3,
          onComplete: () => {
            if (tries > 0 && Math.abs(target.getBoundingClientRect().top - rest) > 2) land(tries - 1);
          },
        });
      land(5);
    }
    history.replaceState(null, '', `#${id}`);
    if (target === document.getElementById('main') || id === 'main') target.focus?.();
  });
}

/** Stretches of the ride between stops: one per station gap, and on a ring one more, back to the first station. */
function rideSegments(): number {
  const count = document.querySelectorAll('[data-ride-station]').length;
  return count - 1 + (document.querySelector('[data-ride-ring]') ? 1 : 0);
}

/** Pins the route and moves the train along the station positions as the reader scrolls. */
function setUpRide(): ScrollTrigger | null {
  const section = document.querySelector<HTMLElement>('[data-ride]');
  const stage = section?.querySelector<HTMLElement>('[data-ride-stage]');
  const train = section?.querySelector<HTMLElement>('[data-ride-train]');
  if (!section || !stage || !train) return null;

  const stations = [...section.querySelectorAll<HTMLElement>('[data-ride-station]')];
  const ticks = [...section.querySelectorAll<HTMLElement>('[data-ride-tick]')];
  const xs = stations.map((s) => parseFloat(getComputedStyle(s).getPropertyValue('--x')));
  const ys = stations.map((s) => parseFloat(getComputedStyle(s).getPropertyValue('--y')));
  // A ring (the Thane ring) is drawn opened out: the ride's last stop is its first station again, at the
  // right-hand end, so the train closes the loop and the pinned panel comes back to the first station.
  const ring = section.querySelector<HTMLElement>('[data-ride-ring]');
  if (ring) {
    xs.push(parseFloat(getComputedStyle(ring).getPropertyValue('--x')));
    ys.push(parseFloat(getComputedStyle(ring).getPropertyValue('--y')));
  }
  const stops = xs.length;
  // The line's height at x (both in % of the track), so the train rides the 45-degree bend instead of
  // cutting the corner between two stations on either side of it (Line 7A).
  const bend = train.dataset.bend ? (JSON.parse(train.dataset.bend) as { x: number; run: number; top: number; drop: number }) : null;
  const onLine = (x: number) => (bend ? bend.top + Math.max(0, Math.min((x - bend.x) / bend.run, 1)) * bend.drop : null);
  section.classList.add('is-riding');
  train.style.left = `${xs[0]}%`;
  train.style.top = `${ys[0]}%`;

  let current = -1;
  const setCurrent = (i: number) => {
    if (i === current) return;
    current = i;
    const home = i === stations.length ? 0 : i;
    stations.forEach((s, j) => s.classList.toggle('is-current', j === home));
    ticks.forEach((t, j) => {
      t.classList.toggle('is-current', j === i);
      t.classList.toggle('is-passed', j < i);
    });
    ring?.classList.toggle('is-current', i === stations.length);
    section.classList.toggle('is-home', i === stations.length);
  };
  setCurrent(0);

  // 0.55 screens of scroll per station, but never more than 10 screens for the whole ride,
  // so a dense line (Line 4, 32 stations) does not hold the reader for 17 screens.
  const perStation = Math.min(0.55, 10 / Math.max(stops - 1, 1));
  const trigger = ScrollTrigger.create({
    trigger: stage,
    start: 'top top',
    end: () => `+=${window.innerHeight * perStation * (stops - 1)}`,
    pin: true,
    refreshPriority: 3,
    scrub: true,
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      const f = self.progress * (stops - 1);
      const a = Math.floor(f);
      const b = Math.min(a + 1, stops - 1);
      const t = f - a;
      const x = xs[a] + (xs[b] - xs[a]) * t;
      train.style.left = `${x}%`;
      train.style.top = `${onLine(x) ?? ys[a] + (ys[b] - ys[a]) * t}%`;
      setCurrent(Math.round(f));
    },
  });

  // Keyboard users tabbing into a station's links ride to that station.
  const onFocus = (event: FocusEvent) => {
    const station = (event.target as Element).closest<HTMLElement>('[data-ride-station]');
    if (!station) return;
    const i = Number(station.dataset.rideStation);
    const y = trigger.start + (i / (stops - 1)) * (trigger.end - trigger.start);
    lenisRef?.scrollTo(y + 1, { immediate: true });
    setCurrent(i);
  };
  section.addEventListener('focusin', onFocus);
  const kill = trigger.kill.bind(trigger);
  trigger.kill = (...args) => {
    section.removeEventListener('focusin', onFocus);
    return kill(...args);
  };
  return trigger;
}

/** Pins the station stage; scroll becomes camera progress (for station.ts) and the current caption. */
function setUpStation() {
  const section = document.querySelector<HTMLElement>('[data-stm]');
  const stage = section?.querySelector<HTMLElement>('[data-stm-stage]');
  if (!section || !stage) return;
  const captions = [...section.querySelectorAll<HTMLElement>('[data-stm-caption]')];
  section.classList.add('is-flying');
  let current = 0;
  ScrollTrigger.create({
    trigger: stage,
    start: 'top top',
    end: () => `+=${window.innerHeight * 3}`,
    pin: true,
    scrub: true,
    invalidateOnRefresh: true,
    // Pins are measured in page order: ride (3), station (2), timeline (1).
    refreshPriority: 2,
    onUpdate: (self) => {
      window.dispatchEvent(new CustomEvent('station-progress', { detail: self.progress }));
      const i = Math.min(captions.length - 1, Math.floor(self.progress * captions.length));
      if (i !== current) {
        captions[current].classList.remove('is-current');
        captions[i].classList.add('is-current');
        current = i;
      }
    },
  });
}

/** Pins the timeline and slides the strip sideways as the reader scrolls. */
function setUpTimeline(): gsap.core.Tween | null {
  const section = document.querySelector<HTMLElement>('[data-timeline]');
  const strip = section?.querySelector<HTMLElement>('[data-timeline-strip]');
  if (!section || !strip) return null;
  section.classList.add('is-scrubbing');

  const distance = () => Math.max(0, strip.scrollWidth - window.innerWidth);
  return gsap.to(strip, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: () => `+=${distance()}`,
      pin: true,
      scrub: 0.6,
      refreshPriority: 1,
      invalidateOnRefresh: true,
    },
  });
}
