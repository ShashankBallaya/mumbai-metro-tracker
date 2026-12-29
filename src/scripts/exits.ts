/** /experiments/exits/: the station switch, and one sign for both questions: an exit number on the map, or a place from the list. */
import type { Exit, Station } from '../lib/exits';
type X = Exit & { ll: [number, number] | null };
const all: (Omit<Station, 'exits'> & { exits: X[] })[] = JSON.parse(document.querySelector('#exits-data')!.textContent!);
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const press = (list: Iterable<Element>, on: (e: HTMLElement) => boolean) => { for (const e of list) e.setAttribute('aria-pressed', String(on(e as HTMLElement))); };
const end = (e: Exit) => `Going to Cuffe Parade: ${e.end === 'cuffe' ? 'front' : 'back'} of the train. Going to Aarey JVLR: ${e.end === 'cuffe' ? 'back' : 'front'}.`;
const gmap = (e: X) => (e.ll ? `<a href="https://www.google.com/maps/search/?api=1&query=${e.ll.join(',')}" target="_blank" rel="noopener">See this spot in Google Maps</a>` : '');
const sections = [...document.querySelectorAll<HTMLElement>('[data-station]')];

function show(id: string) {
  if (!all.some((s) => s.id === id)) return;
  sections.forEach((s) => (s.hidden = s.dataset.station !== id));
  press(document.querySelectorAll('[data-st]'), (b) => b.dataset.st === id);
}
document.querySelectorAll<HTMLElement>('[data-st]').forEach((b) => b.addEventListener('click', () => { show(b.dataset.st!); history.replaceState(null, '', `#${b.dataset.st}`); }));
show(location.hash.slice(1) || all[0].id);

for (const root of sections) {
  const s = all.find((x) => x.id === root.dataset.station)!;
  const light = (ids: string[]) => {
    root.toggleAttribute('data-chosen', ids.length > 0);
    root.querySelectorAll<HTMLElement | SVGElement>('[data-x]').forEach((g) => g.classList.toggle('is-on', ids.includes(g.dataset.x!)));
  };
  const join = root.querySelector<HTMLElement>('[data-join]')!;
  const nums = root.querySelectorAll<HTMLElement>('[data-pick]'), spots = root.querySelectorAll<HTMLElement>('[data-place]');
  const map = root.querySelector<HTMLElement>('.xm')!, empty = join.innerHTML;
  let shown = '';
  const choose = (hit: X[], place: string | null, by: MouseEvent) => {
    // A key press gets its answer at once; a tap or a click gets a short motion.
    const key = by.detail === 0, before = map.getBoundingClientRect().top;
    const ids = hit.map((e) => e.id).join();
    root.toggleAttribute('data-still', key);
    // The same exit for another place: the number stays, only the words change.
    join.classList.toggle('is-same', ids !== '' && ids === shown);
    shown = ids;
    press(spots, (p) => p.dataset.place === place);
    press(nums, (p) => hit.some((e) => e.id === p.dataset.pick));
    light(hit.map((e) => e.id));
    join.classList.toggle('is-set', hit.length > 0);
    if (!hit.length) { join.classList.remove('is-two'); join.innerHTML = empty; return settle(before, key); }
    const two = hit.length > 1;
    const where = hit.map((e) => (two ? `${e.id}: ` : '') + (e.side ?? `We do not know the exact place yet. Follow the ${e.id} signs in the station`) + '.').join(' ');
    const train = hit.every((e) => e.end === hit[0].end) ? end(hit[0]) : 'One is near the front of the train, the other near the back.';
    const notes = hit.filter((e) => e.note && (!place || e.noteFor === place)).map((e) => e.note!);
    const lift = hit.filter((e) => e.lift).map((e) => e.id).join(' and ');
    const maps = hit.filter((e) => e.ll).map((e) => gmap(e).replace('See this spot', two ? e.id : 'See this spot'));
    join.classList.toggle('is-two', two);
    join.innerHTML = `<p class="exj__code">${hit.map((e) => `<b class="plate plate--big">${e.id}</b>`).join('<i>or</i>')}</p><p class="exj__to">${esc(place ?? hit[0].to.join(', '))}</p><div>${[[where, ...notes].join(' '), train, ...(lift ? [`Lift at ${lift} on the open map, not checked yet.`] : [])].map((t) => `<p>${esc(t)}</p>`).join('')}${maps.join(' ')}</div>`;
    settle(before, key);
  };
  /** After the sign changed its height: keep the map still under the finger, or bring the sign back into view. */
  const settle = (before: number, key: boolean) => {
    const top = join.getBoundingClientRect().top;
    if (top < 0) return join.scrollIntoView({ behavior: key || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    // The sign may grow upwards only as far as the top of the screen.
    const moved = Math.min(map.getBoundingClientRect().top - before, top - 8);
    if (moved) scrollBy({ top: moved, behavior: 'instant' });
  };
  let last = '';
  const go = (key: string, hit: X[], place: string | null, by: MouseEvent) => { const off = last === key; last = off ? '' : key; choose(off ? [] : hit, off ? null : place, by); };
  nums.forEach((b) => b.addEventListener('click', (by) => go(b.dataset.pick!, s.exits.filter((e) => e.id === b.dataset.pick), null, by)));
  spots.forEach((b) => b.addEventListener('click', (by) => go(`to ${b.dataset.place}`, s.exits.filter((e) => e.to.includes(b.dataset.place!)), b.dataset.place!, by)));
  // With a mouse, a place or a number in the list points at its exit on the map before the click.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const point = (ids: string[]) => root.querySelectorAll<HTMLElement>('.xk').forEach((k) => k.classList.toggle('is-near', ids.includes(k.dataset.pick!)));
    root.querySelectorAll<HTMLElement>('.exj__ask button').forEach((b) => {
      b.addEventListener('mouseenter', () => point(s.exits.filter((e) => e.id === b.dataset.pick || e.to.includes(b.dataset.place ?? '')).map((e) => e.id)));
      b.addEventListener('mouseleave', () => point([]));
    });
  }
}
