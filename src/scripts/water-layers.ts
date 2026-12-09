/**
 * The Water Metro on a map (owner's choice B, /lab/water-metro/, 2026-12-09), shared by the hub's map
 * (network-stage.ts) and /water-metro/ (water-map.ts):
 *   - each route a pale line in a soft blue glow, under the metro lines;
 *   - terminals on the shore, a larger ring where routes meet, names from zoom 10;
 *   - one boat per route, sailing end to end and back, easing into each end terminal (not a service);
 *   - the creeks' channel lines drawn as water, so routes through the mangroves (Thane creek) read as water.
 * Routes and terminals: src/data/water-metro.geojson (scripts/build-water-metro.py, traced by trace-water-metro.mjs).
 */
import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl';
import waterRaw from '../data/water-metro.geojson?raw';

export const WATER = JSON.parse(waterRaw) as GeoJSON.FeatureCollection;
export const WATER_SEA = { dark: { line: '#d9f4ff', glow: '#2f8fd6', foam: '#ffffff' }, light: { line: '#0d4d78', glow: '#3d9bd4', foam: '#ffffff' } };

type WaterRoute = { n: number; name: string; coords: number[][]; cum: number[]; len: number };
export const WATER_ROUTES: WaterRoute[] = WATER.features
  .filter((f) => f.properties!.kind === 'route')
  .map((f) => {
    const coords = (f.geometry as GeoJSON.LineString).coordinates;
    const cum = [0];
    for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + Math.hypot((coords[i][0] - coords[i - 1][0]) * 0.945, coords[i][1] - coords[i - 1][1]) * 111.2);
    return { n: f.properties!.route, name: f.properties!.name, coords, cum, len: cum[cum.length - 1] };
  });
export const WATER_NAMES = new Map(WATER.features.filter((f) => f.properties!.kind === 'terminal').map((f) => [f.properties!.id as string, f.properties!.name as string]));

/** The boats at time ms: one per route; a longer route takes a little longer. */
export const boatsAt = (ms: number): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: WATER_ROUTES.map((r, k) => {
    const period = 14000 + r.len * 850;
    const ph = ((ms + k * 3700) % (2 * period)) / period;
    const u = ph < 1 ? ph : 2 - ph;
    const d = (0.5 - 0.5 * Math.cos(Math.PI * u)) * r.len;
    let i = 1;
    while (i < r.cum.length - 1 && r.cum[i] < d) i++;
    const t = (d - r.cum[i - 1]) / (r.cum[i] - r.cum[i - 1] || 1);
    const [a, b] = [r.coords[i - 1], r.coords[i]];
    return { type: 'Feature', properties: { route: r.n }, geometry: { type: 'Point', coordinates: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] } } as GeoJSON.Feature;
  }),
});

const width = (a: number, b: number): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], 9, a, 14, b];
const isKind = (k: string): ExpressionSpecification => ['==', ['get', 'kind'], k];
const terminalSize = (z9: [number, number], z14: [number, number]): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], 9, ['case', ['get', 'interchange'], z9[0], z9[1]], 14, ['case', ['get', 'interchange'], z14[0], z14[1]]];

/** The creeks' channel lines, drawn as water (OpenMapTiles "waterway"), from the vector source `omt`. */
export const waterwayLayer = (water: string): LayerSpecification => ({ id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', filter: ['in', ['get', 'class'], ['literal', ['river', 'canal']]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': water, 'line-width': width(1.2, 6) } });

/** The layers, split so the routes go under the metro and the terminals, boats and names over it.
 *  Sources: `wm` (WATER) and `boats` (boatsAt). */
export function waterLayers(dark: boolean, bg: string) {
  const sea = dark ? WATER_SEA.dark : WATER_SEA.light;
  const under: LayerSpecification[] = [
    { id: 'wm-glow', type: 'line', source: 'wm', filter: isKind('route'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': sea.glow, 'line-width': width(7, 16), 'line-blur': width(5, 10), 'line-opacity': dark ? 0.45 : 0.3 } },
    { id: 'wm-route', type: 'line', source: 'wm', filter: isKind('route'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': sea.line, 'line-width': width(1.6, 3.4), 'line-opacity': 0.95 } },
  ];
  const over: LayerSpecification[] = [
    { id: 'wm-terminal-halo', type: 'circle', source: 'wm', filter: isKind('terminal'), paint: { 'circle-radius': terminalSize([7, 5.5], [13, 10]), 'circle-color': sea.glow, 'circle-opacity': 0.18, 'circle-blur': 0.6 } },
    { id: 'wm-terminal', type: 'circle', source: 'wm', filter: isKind('terminal'), paint: { 'circle-radius': terminalSize([3.6, 2.8], [7, 5.5]), 'circle-color': bg, 'circle-stroke-color': sea.line, 'circle-stroke-width': ['case', ['get', 'interchange'], 2.4, 1.8] } },
    { id: 'wm-wake', type: 'circle', source: 'boats', paint: { 'circle-radius': width(5, 10), 'circle-color': sea.foam, 'circle-opacity': 0.25, 'circle-blur': 0.8 } },
    { id: 'wm-boat', type: 'circle', source: 'boats', paint: { 'circle-radius': width(2.4, 4.6), 'circle-color': sea.foam, 'circle-stroke-color': sea.line, 'circle-stroke-width': 1.6 } },
  ];
  const names: LayerSpecification = { id: 'wm-name', type: 'symbol', source: 'wm', minzoom: 10.2, filter: isKind('terminal'), layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Italic'], 'text-size': 11.5, 'text-offset': [0.95, 0], 'text-anchor': 'left', 'text-optional': true }, paint: { 'text-color': sea.line, 'text-halo-color': bg, 'text-halo-width': 1.8 } };
  return { under, over, names };
}
