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
  const empty = join.innerHTML;
  const choose = (hit: X[], place: string | null) => {
    press(spots, (p) => p.dataset.place === place);
    press(nums, (p) => hit.some((e) => e.id === p.dataset.pick));
    light(hit.map((e) => e.id));
    join.classList.toggle('is-set', hit.length > 0);
    if (!hit.length) { join.innerHTML = empty; return; }
    const two = hit.length > 1;
    const where = hit.map((e) => (two ? `${e.id}: ` : '') + (e.side ?? `We do not know the exact place yet. Follow the ${e.id} signs in the station`) + '.').join(' ');
    const train = hit.every((e) => e.end === hit[0].end) ? end(hit[0]) : 'One is near the front of the train, the other near the back.';
    const notes = hit.filter((e) => e.note && (!place || e.noteFor === place)).map((e) => e.note!);
    const lift = hit.filter((e) => e.lift).map((e) => e.id).join(' and ');
    const maps = hit.filter((e) => e.ll).map((e) => gmap(e).replace('See this spot', two ? e.id : 'See this spot'));
    join.classList.toggle('is-two', two);
    join.innerHTML = `<p class="exj__code">${hit.map((e) => `<b class="plate plate--big">${e.id}</b>`).join('<i>or</i>')}</p><p class="exj__to">${esc(place ?? hit[0].to.join(', '))}</p><div>${[[where, ...notes].join(' '), train, ...(lift ? [`Lift at ${lift} on the open map, not checked yet.`] : [])].map((t) => `<p>${esc(t)}</p>`).join('')}${maps.join(' ')}</div>`;
    // The list is below the map on a phone: bring the sign and the map back into view.
    if (join.getBoundingClientRect().top < 0) join.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  let last = '';
  const go = (key: string, hit: X[], place: string | null) => { const off = last === key; last = off ? '' : key; choose(off ? [] : hit, off ? null : place); };
  nums.forEach((b) => b.addEventListener('click', () => go(b.dataset.pick!, s.exits.filter((e) => e.id === b.dataset.pick), null)));
  spots.forEach((b) => b.addEventListener('click', () => go(`to ${b.dataset.place}`, s.exits.filter((e) => e.to.includes(b.dataset.place!)), b.dataset.place!)));
}
