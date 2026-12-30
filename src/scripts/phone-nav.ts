/** The phone nav (PhoneNav.astro): the sheets, the section being read, and the strip's late entrance. */
import { afterPaint } from './after-paint';

const phone = matchMedia('(max-width: 47.99rem)');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- Sheets ----------
for (const opener of document.querySelectorAll<HTMLButtonElement>('[data-sheet-open]')) {
  const sheet = document.getElementById(opener.dataset.sheetOpen!) as HTMLDialogElement | null;
  if (!sheet) continue;

  opener.addEventListener('click', (event) => {
    // Opened from a keyboard (detail 0), the sheet is simply there.
    sheet.classList.toggle('is-instant', event.detail === 0);
    sheet.style.transform = '';
    sheet.showModal();
    sheet.scrollTop = 0;
  });
  sheet.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') sheet.classList.add('is-instant');
  });
  // The backdrop, Close and every link close it. A link's own jump then runs on an unlocked page.
  sheet.addEventListener('click', (event) => {
    const el = event.target as Element;
    if (el === sheet || el.closest('[data-sheet-close], a')) sheet.close();
  });

  // Pull the head of the sheet down to put it away: far enough, or a quick flick.
  const grip = sheet.querySelector<HTMLElement>('[data-sheet-grip]')!;
  let from: { id: number; y: number } | null = null;
  // The last tenth of a second of the pull: a flick counts however long the finger rested before it.
  let trail: { y: number; t: number }[] = [];
  const pulled = (y: number) => {
    const d = y - from!.y;
    return d > 0 ? d : d / 8; // past the top it gives a little, then resists
  };
  grip.addEventListener('pointerdown', (event) => {
    if (from || !event.isPrimary || (event.target as Element).closest('button')) return;
    from = { id: event.pointerId, y: event.clientY };
    trail = [{ y: event.clientY, t: event.timeStamp }];
    grip.setPointerCapture(event.pointerId);
    sheet.classList.add('is-held');
  });
  grip.addEventListener('pointermove', (event) => {
    if (from?.id !== event.pointerId) return;
    trail = [...trail.filter((s) => event.timeStamp - s.t < 100), { y: event.clientY, t: event.timeStamp }];
    sheet.style.transform = `translateY(${Math.max(-6, pulled(event.clientY))}px)`;
  });
  const release = (event: PointerEvent) => {
    if (from?.id !== event.pointerId) return;
    const d = pulled(event.clientY);
    const recent = trail.filter((s) => event.timeStamp - s.t < 100);
    const speed = recent.length ? (event.clientY - recent[0].y) / Math.max(1, event.timeStamp - recent[0].t) : 0;
    from = null;
    sheet.classList.remove('is-held', 'is-instant');
    // Read a style so the move back, or away, starts from where the finger left it.
    void sheet.offsetHeight;
    sheet.style.transform = '';
    if (event.type === 'pointerup' && (d > sheet.offsetHeight * 0.3 || (d > 24 && speed > 0.3))) sheet.close();
  };
  grip.addEventListener('pointerup', release);
  grip.addEventListener('pointercancel', release);
}
// A sheet left open while the screen widens (a tablet turned on its side) would have no bar to belong to.
phone.addEventListener('change', () => {
  if (!phone.matches) document.querySelectorAll<HTMLDialogElement>('.sheet[open]').forEach((s) => s.close());
});

// ---------- The strip ----------
const place = document.querySelector<HTMLElement>('[data-place]');
const mark = document.querySelector<HTMLElement>('[data-place-mark]');
if (place?.classList.contains('place--late') && mark) {
  new IntersectionObserver(([entry]) => place.classList.toggle('is-in', !entry.isIntersecting && entry.boundingClientRect.top < 0)).observe(mark);
}

const now = document.querySelector<HTMLElement>('[data-place-now]');
const fill = document.querySelector<HTMLElement>('[data-place-fill]');
const byScript = fill && !CSS.supports('animation-timeline: scroll()');
const links = [...document.querySelectorAll<HTMLAnchorElement>('#sheet-menu a[href^="#"]')];
const sections = links.flatMap((link) => {
  const el = document.getElementById(link.hash.slice(1));
  return el ? [{ link, el, label: link.textContent!.trim() }] : [];
});
const tabs = [...document.querySelectorAll<HTMLElement>('[data-tab]')];
// A page with no sections of its own (a station, About) says its own name.
const own = document.querySelector('.crumbs [aria-current]') ?? document.querySelector('h1');
const resting = now?.dataset.resting ?? (sections.length ? '' : own?.textContent?.trim().replace(/\s+/g, ' ') ?? '');

let current: string | undefined;
const read = () => {
  if (!phone.matches || !now) return;
  // The last section whose top has passed the upper third of the screen.
  let best = -Infinity;
  let at: (typeof sections)[number] | undefined;
  for (const s of sections) {
    const top = s.el.getBoundingClientRect().top;
    if (top <= innerHeight / 3 && top > best) [best, at] = [top, s];
  }
  if (byScript) {
    const share = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    fill.style.clipPath = `inset(0 ${(100 - Math.min(1, share) * 100).toFixed(2)}% 0 0)`;
  }
  const label = at?.label ?? resting;
  if (label === current) return;
  current = label;
  now.textContent = label;
  for (const s of sections) {
    if (s === at) s.link.setAttribute('aria-current', 'true');
    else s.link.removeAttribute('aria-current');
  }
  if (location.pathname === '/') for (const t of tabs) t.classList.toggle('is-on', t.dataset.tab === at?.link.hash);
};
let queued = false;
const queue = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    read();
  });
};
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue, { passive: true });
afterPaint(read);

// ---------- Landing on a section ----------
// The browser jumps by itself, but the sections it skipped only had estimated heights. Aim again until the target
// holds still, and stop at once when the reader takes over.
const aimAt = (target: Element) => {
  let still = 0;
  let tries = 0;
  let theirs = false;
  const stop = () => (theirs = true);
  for (const t of ['touchstart', 'wheel', 'keydown'] as const) addEventListener(t, stop, { passive: true, once: true });
  const aim = () => {
    if (theirs) return;
    const y = scrollY;
    target.scrollIntoView({ behavior: 'instant', block: 'start' });
    still = Math.abs(scrollY - y) <= 1 ? still + 1 : 0;
    if (still < 4 && ++tries < 60) requestAnimationFrame(aim);
  };
  requestAnimationFrame(aim);
};

// A page opened on a section (/#line-13). Going back or reloading keeps the reader's own place.
const visit = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
if (phone.matches && location.hash && visit?.type === 'navigate') {
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target) afterPaint(() => aimAt(target));
}

// Reduced motion has no Lenis (motion.ts), so in-page links need the same care.
if (reduce.matches) {
  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('.sheet a[href^="#"], .tabs a[href^="#"]');
    const target = link && document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    history.replaceState(null, '', link.hash);
    aimAt(target);
  });
}
