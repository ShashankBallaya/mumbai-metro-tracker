/**
 * /water-metro/: the map. The Water Metro as on the hub (water-layers.ts), over the hub's basemap, with the metro
 * network faint underneath for orientation. Route buttons on the page ([data-route]) fly to a route and light it;
 * a tap on a terminal shows its name and routes. Boats stop under reduced motion and when the map is off screen.
 */
import * as maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, GeoJSONSource, StyleSpecification } from 'maplibre-gl';
import mapCssUrl from 'maplibre-gl/dist/maplibre-gl.css?url';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import geometryRaw from '../data/network-geometry.geojson?raw';
import { MAP_TILES, MAP_GLYPHS } from '../config';
import { WATER, WATER_ROUTES, boatsAt, waterLayers, waterwayLayer } from './water-layers';

maplibregl.setWorkerUrl(workerUrl);

const el = document.querySelector<HTMLElement>('[data-water-map]');
if (el) boot(el);

function boot(el: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const net = JSON.parse(geometryRaw) as GeoJSON.FeatureCollection;
  const isDark = () => {
    const t = document.documentElement.dataset.theme;
    return t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  };
  const palette = () =>
    isDark()
      ? { bg: '#121d31', land: '#16223a', water: '#0b1424', road: '#24314c', label: '#978f82', metro: '#4a5878' }
      : { bg: '#e5ddcf', land: '#ded5c5', water: '#c3cfd0', road: '#d0c6b4', label: '#5f584f', metro: '#a69e91' };
  const b = new maplibregl.LngLatBounds();
  for (const r of WATER_ROUTES) for (const c of r.coords) b.extend(c as [number, number]);
  let lit: number | null = null;

  function style(): StyleSpecification {
    const { bg, land, water, road, label, metro } = palette();
    const dark = isDark();
    const wm = waterLayers(dark, bg);
    const width = (a: number, z: number): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], 9, a, 14, z];
    return {
      version: 8,
      glyphs: MAP_GLYPHS,
      transition: { duration: 250, delay: 0 },
      sources: {
        omt: { type: 'vector', url: MAP_TILES, attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>' },
        net: { type: 'geojson', data: net },
        wm: { type: 'geojson', data: WATER },
        boats: { type: 'geojson', data: boatsAt(0) },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': bg } },
        { id: 'landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse', paint: { 'fill-color': land } },
        { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': water } },
        waterwayLayer(water),
        { id: 'road', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]], paint: { 'line-color': road, 'line-width': width(0.6, 3) } },
        // The metro, faint: where the water meets the lines.
        { id: 'metro', type: 'line', source: 'net', filter: ['!=', ['geometry-type'], 'Point'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': metro, 'line-width': width(1, 2.5), 'line-opacity': 0.7 } },
        ...wm.under,
        // The chosen route, brighter and wider.
        { id: 'wm-lit', type: 'line', source: 'wm', filter: ['==', ['get', 'route'], lit ?? -1], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': dark ? '#ffffff' : '#0d4d78', 'line-width': width(3.5, 7) } },
        ...wm.over,
        wm.names,
        { id: 'place', type: 'symbol', source: 'omt', 'source-layer': 'place', filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]], layout: { 'text-field': ['get', 'name:latin'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-transform': 'uppercase', 'text-letter-spacing': 0.08 }, paint: { 'text-color': label, 'text-halo-color': bg, 'text-halo-width': 2 } },
      ],
    };
  }

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = mapCssUrl;
  document.head.appendChild(link);
  const map = new maplibregl.Map({ container: el, style: style(), bounds: b, fitBoundsOptions: { padding: 24 }, attributionControl: { compact: true }, cooperativeGestures: true, maxZoom: 15 });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  // The open credit covers the map's foot on a phone; it stays one tap away, as on the hub.
  map.once('load', () => el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));

  // Boats, only while the map is on screen.
  let frame = 0;
  let inView = false;
  let last = 0;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (now - last < 40) return;
    last = now;
    (map.getSource('boats') as GeoJSONSource | undefined)?.setData(boatsAt(now));
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (!reduced && inView && !document.hidden) frame = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; run(); }).observe(el);
  document.addEventListener('visibilitychange', run);

  // A terminal: its name and routes.
  const pop = new maplibregl.Popup({ closeButton: false, offset: 10, className: 'wm-pop' });
  map.on('click', 'wm-terminal', (e) => {
    const f = e.features?.[0];
    if (!f) return;
    const p = f.properties as { name: string; routes: string };
    const routes = (JSON.parse(p.routes) as number[]).map((n) => `Route ${n}`).join(', ');
    pop.setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]).setHTML(`<b>${p.name}</b><br>${routes}`).addTo(map);
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') pop.remove(); });
  map.on('mouseenter', 'wm-terminal', () => (map.getCanvas().style.cursor = 'pointer'));
  map.on('mouseleave', 'wm-terminal', () => (map.getCanvas().style.cursor = ''));

  // Route buttons: fly to the route and light it; again to let go.
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-route]')];
  for (const btn of buttons) {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.route);
      lit = lit === n ? null : n;
      for (const o of buttons) o.setAttribute('aria-pressed', String(Number(o.dataset.route) === lit));
      map.setFilter('wm-lit', ['==', ['get', 'route'], lit ?? -1]);
      const r = WATER_ROUTES.find((x) => x.n === lit);
      const rb = new maplibregl.LngLatBounds();
      for (const c of r ? r.coords : WATER_ROUTES.flatMap((x) => x.coords)) rb.extend(c as [number, number]);
      // A strong ease-out: the camera answers at once and settles on the route.
      map.fitBounds(rb, { padding: 48, maxZoom: 12.5, duration: reduced ? 0 : 700, easing: (t) => 1 - Math.pow(1 - t, 4) });
      el.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    });
  }

  const restyle = () => map.setStyle(style());
  new MutationObserver(restyle).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', restyle);
}
