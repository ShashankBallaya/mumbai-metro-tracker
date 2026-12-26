// The sitemap, built from the data so every station page is listed. lastmod is the day the facts
// were last checked or the date of the newest ground photo the page shows, whichever is later, not
// the build date: search engines (and IndexNow on deploy) see a change when facts or photos change.
import type { APIRoute } from 'astro';
import { getLine, lines, lineBase, lastReviewed as siteReviewed } from '../lib/data';
import { hasStatusPage } from '../lib/answers';
import { PRESS } from '../lib/press';
import water from '../data/water-metro.json';
import year from '../data/year-2026.json';
import { AS_OF_ISO, files, lineMaps } from '../lib/route-map';

/** The day every station page got its new layout, the short answers and the route map: a real change to each page. */
const STATION_PAGES_REDONE = '2026-12-22';

/** The latest of some ISO dates (YYYY-MM-DD sorts as text). */
const latest = (...dates: (string | undefined)[]) => dates.filter((d): d is string => !!d).sort().at(-1)!;

export const GET: APIRoute = ({ site }) => {
  const url = (path: string) => new URL(path, site).toString();
  const pages: { loc: string; lastmod: string; priority: string; image?: string }[] = [
    { loc: url('/'), lastmod: siteReviewed, priority: '1.0' },
    ...lines.flatMap(({ id }) => {
      const line = getLine(id);
      const base = lineBase(id);
      // A station page shows its own photos; the line page shows them all, with the watch-point photos.
      const photoDate = (stationId: string) => latest(...(line.stationPhotos[stationId] ?? []).map((p) => p.date));
      const lineDate = latest(
        line.lastReviewed,
        ...Object.keys(line.stationPhotos).map(photoDate),
        ...line.watchPoints.flatMap((w) => w.photos.map((p) => p.date)),
      );
      return [
        { loc: url(base), lastmod: lineDate, priority: '1.0' },
        ...(hasStatusPage(line) ? [{ loc: url(`${base}status/`), lastmod: line.lastReviewed, priority: '0.9' }] : []),
        { loc: url(`${base}stations/`), lastmod: line.lastReviewed, priority: '0.8' },
        ...[...line.stations, ...line.spurStations].map((s) => ({ loc: url(`${base}stations/${s.id}/`), lastmod: latest(s.last_verified, photoDate(s.id), STATION_PAGES_REDONE), priority: '0.7', image: line.stationPhotos[s.id]?.[0] && url(line.stationPhotos[s.id][0].src) })),
      ];
    }),
    { loc: url('/water-metro/'), lastmod: water._meta.last_verified, priority: '0.8' },
    { loc: url('/ride/'), lastmod: '2026-12-24', priority: '0.8' },
    { loc: url('/marol-naka/'), lastmod: '2026-12-26', priority: '0.8', image: url('/og/marol-naka-3d.jpg') },
    { loc: url('/mumbai-metro-2026/'), lastmod: year._meta.as_of, priority: '0.9', image: url('/og/mumbai-metro-2026.png') },
    // The route maps, each with its picture, so image search finds the map with its page.
    { loc: url('/maps/'), lastmod: AS_OF_ISO, priority: '0.9', image: url(files('network').post) },
    ...lineMaps.map((l) => ({ loc: url(`/maps/${l.id}/`), lastmod: AS_OF_ISO, priority: '0.8', image: url(files(l.id).post) })),
    { loc: url('/about/'), lastmod: '2026-12-22', priority: '0.6' },
    ...PRESS.map((p) => ({ loc: url(`/press/${p.slug}/`), lastmod: p.date, priority: '0.5' })),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map((p) => `  <url><loc>${p.loc}</loc><lastmod>${p.lastmod}</lastmod><priority>${p.priority}</priority>${p.image ? `<image:image><image:loc>${p.image}</image:loc></image:image>` : ''}</url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
