/**
 * /api/views: the page view count on the hub and in the footer (src/components/ViewCount.astro).
 *   POST  one page was opened: add one and return the total
 *   GET   return the total
 *
 * The count is one small file in the private bucket (stats/views.json). No cookie, address or page is stored.
 * Two readers at the same moment: the write goes through only if the file has not changed since it was read,
 * and is tried again. If it still fails, that view is not counted and the reader sees the last total.
 *
 * Cost: each write is an R2 Class A operation (1 million a month are free). Past FULL views in a day, one view in
 * TEN is written and counts for ten, so the daily limit on Pages Functions (100,000) keeps writes under the free amount.
 */
const KEY = 'stats/views.json';
const FULL = 15000;
const TEN = 10;
const TRIES = 4;
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python/i;

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const today = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

async function read(bucket) {
  const obj = await bucket.get(KEY);
  if (!obj) return { etag: null, data: { views: 0, since: today(), day: today(), day_views: 0 } };
  return { etag: obj.etag, data: await obj.json() };
}

export async function onRequest({ request, env }) {
  const bucket = env.SUBMISSIONS;
  if (!bucket) return json({ error: 'not-set-up' }, 503);
  if (request.method !== 'GET' && request.method !== 'POST') return json({ error: 'method' }, 405);

  // Only the site's own pages, opened by a person's browser, add to the count.
  const own = request.headers.get('origin') === new URL(request.url).origin;
  const counts = request.method === 'POST' && own && !BOT.test(request.headers.get('user-agent') ?? 'bot');

  let { etag, data } = await read(bucket);
  if (!counts) return json({ views: data.views });

  for (let k = 0; k < TRIES; k++) {
    const day = today();
    const dayViews = data.day === day ? data.day_views : 0;
    const step = dayViews >= FULL ? TEN : 1;
    if (step > 1 && Math.random() >= 1 / step) return json({ views: data.views });
    const next = { views: data.views + step, since: data.since, day, day_views: dayViews + step };
    const onlyIf = etag ? { etagMatches: etag } : undefined; // the very first view creates the file
    const saved = await bucket.put(KEY, JSON.stringify(next), { onlyIf, httpMetadata: { contentType: 'application/json' } }).catch(() => null);
    if (saved) return json({ views: next.views });
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 160 * (k + 1)));
    ({ etag, data } = await read(bucket));
  }
  return json({ views: data.views });
}
