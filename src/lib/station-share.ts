/**
 * The share picture of a station page: public/og/stations/<line>/<station>.jpg, captured by scripts/og-stations.mjs
 * from src/pages/og/station/[line]/[id].astro. A station without one falls back to its line's picture (Base.astro).
 */
// @ts-expect-error the project has no Node types
import { existsSync } from 'node:fs';
import { metroStation, type Line, type Station } from './data';

export const stationCardPath = (line: Line, s: Station) => `/og/stations/${line.id}/${s.id}.jpg`;

export function stationCardImage(line: Line, s: Station) {
  const src = stationCardPath(line, s);
  if (!existsSync(`public${src}`)) return undefined;
  return { src, width: 1200, height: 630, alt: `${metroStation(s.name, true)}, ${line.info.about.name}, on Mumbai Metro Tracker.` };
}
