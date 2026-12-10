// The sitemap, built from the data so every station page is listed. lastmod is the day the facts
// were last checked, not the build date, so search engines only see a change when facts change.
import type { APIRoute } from 'astro';
import { getLine, lines, lineBase, lastReviewed as siteReviewed } from '../lib/data';
import { hasStatusPage } from '../lib/answers';
import { PRESS } from '../lib/press';
import water from '../data/water-metro.json';
import { AS_OF_ISO, files, lineMaps } from '../lib/route-map';

export const GET: APIRoute = ({ site }) => {
  const url = (path: string) => new URL(path, site).toString();
  const pages: { loc: string; lastmod: string; priority: string; image?: string }[] = [
    { loc: url('/'), lastmod: siteReviewed, priority: '1.0' },
    ...lines.flatMap(({ id }) => {
      const line = getLine(id);
      const base = lineBase(id);
      return [
        { loc: url(base), lastmod: line.lastReviewed, priority: '1.0' },
        ...(hasStatusPage(line) ? [{ loc: url(`${base}status/`), lastmod: line.lastReviewed, priority: '0.9' }] : []),
        { loc: url(`${base}stations/`), lastmod: line.lastReviewed, priority: '0.8' },
        ...[...line.stations, ...line.spurStations].map((s) => ({ loc: url(`${base}stations/${s.id}/`), lastmod: s.last_verified, priority: '0.7' })),
      ];
    }),
    { loc: url('/water-metro/'), lastmod: water._meta.last_verified, priority: '0.8' },
    // The route maps, each with its picture, so image search finds the map with its page.
    { loc: url('/maps/'), lastmod: AS_OF_ISO, priority: '0.9', image: url(files('network').post) },
    ...lineMaps.map((l) => ({ loc: url(`/maps/${l.id}/`), lastmod: AS_OF_ISO, priority: '0.8', image: url(files(l.id).post) })),
    ...PRESS.map((p) => ({ loc: url(`/press/${p.slug}/`), lastmod: p.date, priority: '0.5' })),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map((p) => `  <url><loc>${p.loc}</loc><lastmod>${p.lastmod}</lastmod><priority>${p.priority}</priority>${p.image ? `<image:image><image:loc>${p.image}</image:loc></image:image>` : ''}</url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
