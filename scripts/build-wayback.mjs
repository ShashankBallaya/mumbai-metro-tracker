// Builds src/data/lines/<line>/beforeafter.json: for each spot along the line, the Esri World Imagery Wayback
// release that shows the last imagery captured before construction began, and the latest release,
// each with its real capture date and provider from Esri's imagery metadata.
// Run: node scripts/build-wayback.mjs <line-id>   (default line-12; needs network; re-run to pick up newer imagery).
// The monthly job (.github/workflows/imagery.yml) runs it for every line in LINES; add new lines there too.
import { readFileSync, writeFileSync } from 'node:fs';

const CONFIG = 'https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json';
const ZOOM = 18;

/**
 * Per line: when construction began (imagery captured before it counts as "before"), the newest release
 * worth searching for that imagery, and the spots. Dates come from each line's timeline.json.
 */
const LINES = {
  'line-12': {
    beforeLimit: 20240303, // foundation stone, 3 Mar 2024
    rule: 'Latest imagery captured before 3 Mar 2024 (foundation stone).',
    began: 'March 2024',
    searchFrom: '2024-06-30',
    // Stations where the viaduct runs along the road, plus the bend near Manpada.
    spots: [
      { id: 'apmc-kalyan', station: 'apmc-kalyan', title: 'APMC Kalyan' },
      { id: 'dombivli-midc', station: 'dombivli-midc', title: 'Dombivli MIDC' },
      { id: 'golavli', station: 'golavli', title: 'Golavli' },
      { id: 'sonarpada', station: 'sonarpada', title: 'Sonarpada, Manpada Circle' },
    ],
  },
  'line-5': {
    beforeLimit: 20200107, // Phase 1 civil contract (CA-28) awarded, 7 Jan 2020
    rule: 'Latest imagery captured before 7 Jan 2020 (Phase 1 civil contract awarded).',
    began: 'January 2020',
    searchFrom: '2020-06-30',
    // Phase 1, built: every station from Kapurbawdi to Dhamankar Naka (owner's request, 2026-10-12).
    spots: [
      { id: 'kapurbawdi', station: 'kapurbawdi', title: 'Kapurbawdi' },
      { id: 'balkum-naka', station: 'balkum-naka', title: 'Balkum Naka' },
      { id: 'kasheli', station: 'kasheli', title: 'Kasheli' },
      { id: 'kalher', station: 'kalher', title: 'Kalher' },
      { id: 'purna', station: 'purna', title: 'Purna' },
      { id: 'anjurphata', station: 'anjurphata', title: 'Anjurphata' },
      { id: 'dhamankar-naka', station: 'dhamankar-naka', title: 'Dhamankar Naka' },
    ],
  },
  'line-2b': {
    beforeLimit: 20171220, // first civil contract (western section) awarded, 20 Dec 2017
    rule: 'Latest imagery captured before 20 Dec 2017 (first civil contract awarded).',
    began: 'December 2017',
    searchFrom: '2018-06-30',
    // Every station, Mandale to ESIC Nagar (owner's request, 2026-11-25).
    spots: [
      { id: 'mandale', station: 'mandale', title: 'Mandale' },
      { id: 'mankhurd', station: 'mankhurd', title: 'Mankhurd' },
      { id: 'bsnl-metro', station: 'bsnl-metro', title: 'BSNL Metro' },
      { id: 'shivaji-chowk', station: 'shivaji-chowk', title: 'Shivaji Chowk' },
      { id: 'diamond-garden', station: 'diamond-garden', title: 'Diamond Garden' },
      { id: 'chembur', station: 'chembur', title: 'Chembur' },
      { id: 'eeh', station: 'eeh', title: 'EEH' },
      { id: 'kurla-east', station: 'kurla-east', title: 'Kurla (E)' },
      { id: 'sg-barve-marg', station: 'sg-barve-marg', title: 'SG Barve Marg' },
      { id: 'mtnl-metro', station: 'mtnl-metro', title: 'MTNL Metro' },
      { id: 'ilfs', station: 'ilfs', title: 'ILFS' },
      { id: 'income-tax-office', station: 'income-tax-office', title: 'Income Tax Office' },
      { id: 'bandra-metro', station: 'bandra-metro', title: 'Bandra Metro' },
      { id: 'saraswat-nagar', station: 'saraswat-nagar', title: 'Saraswat Nagar' },
      { id: 'khira-nagar', station: 'khira-nagar', title: 'Khira Nagar' },
      { id: 'nanavati-hospital', station: 'nanavati-hospital', title: 'Nanavati Hospital' },
      { id: 'indira-nagar', station: 'indira-nagar', title: 'Indira Nagar' },
      { id: 'prem-nagar', station: 'prem-nagar', title: 'Prem Nagar' },
      { id: 'esic-nagar', station: 'esic-nagar', title: 'ESIC Nagar' },
    ],
  },
  'line-4': {
    beforeLimit: 20180303, // five civil contracts awarded, 3 Mar 2018
    rule: 'Latest imagery captured before 3 Mar 2018 (civil contracts awarded).',
    began: 'March 2018',
    searchFrom: '2018-09-30',
    // Every station, Bhakti Park Metro to Gaimukh (owner's request, 2026-11-30). The last two are Line 4A
    // (contract September 2019), so the limit holds for them too.
    spots: [
      { id: 'bhakti-park', station: 'bhakti-park', title: 'Bhakti Park Metro' },
      { id: 'wadala-tt', station: 'wadala-tt', title: 'Wadala TT' },
      { id: 'anik-nagar-bus-depot', station: 'anik-nagar-bus-depot', title: 'Anik Nagar Bus Depot' },
      { id: 'siddharth-colony', station: 'siddharth-colony', title: 'Siddharth Colony' },
      { id: 'garodia-nagar', station: 'garodia-nagar', title: 'Garodia Nagar' },
      { id: 'pant-nagar', station: 'pant-nagar', title: 'Pant Nagar' },
      { id: 'laxmi-nagar', station: 'laxmi-nagar', title: 'Laxmi Nagar' },
      { id: 'shreyas-cinema', station: 'shreyas-cinema', title: 'Shreyas Cinema' },
      { id: 'godrej-company', station: 'godrej-company', title: 'Godrej Company' },
      { id: 'vikhroli', station: 'vikhroli', title: 'Vikhroli Metro' },
      { id: 'surya-nagar', station: 'surya-nagar', title: 'Surya Nagar' },
      { id: 'gandhi-nagar', station: 'gandhi-nagar', title: 'Gandhi Nagar' },
      { id: 'naval-housing', station: 'naval-housing', title: 'Naval Housing' },
      { id: 'bhandup-mahapalika', station: 'bhandup-mahapalika', title: 'Bhandup Mahapalika' },
      { id: 'bhandup', station: 'bhandup', title: 'Bhandup Metro' },
      { id: 'shangrila', station: 'shangrila', title: 'Shangrila' },
      { id: 'sonapur', station: 'sonapur', title: 'Sonapur' },
      { id: 'mulund-fire-station', station: 'mulund-fire-station', title: 'Mulund Fire Station' },
      { id: 'mulund-naka', station: 'mulund-naka', title: 'Mulund Naka' },
      { id: 'teen-haath-naka', station: 'teen-haath-naka', title: 'Thane Teen Haath Naka' },
      { id: 'rto-thane', station: 'rto-thane', title: 'RTO Thane' },
      { id: 'mahapalika-marg', station: 'mahapalika-marg', title: 'Mahapalika Marg' },
      { id: 'cadbury-junction', station: 'cadbury-junction', title: 'Cadbury Junction' },
      { id: 'majiwada', station: 'majiwada', title: 'Majiwada' },
      { id: 'kapurbawdi', station: 'kapurbawdi', title: 'Kapurbawdi' },
      { id: 'manpada', station: 'manpada', title: 'Manpada' },
      { id: 'tikujiniwadi', station: 'tikujiniwadi', title: 'Tikuji-Ni-Wadi' },
      { id: 'dongripada', station: 'dongripada', title: 'Dongari Pada' },
      { id: 'vijay-garden', station: 'vijay-garden', title: 'Vijay Garden' },
      { id: 'kasarvadavali', station: 'kasarvadavali', title: 'Kasarvadavali' },
      { id: 'gowniwada', station: 'gowniwada', title: 'Gowniwada' },
      { id: 'gaimukh', station: 'gaimukh', title: 'Gaimukh' },
    ],
  },
  'line-6': {
    beforeLimit: 20180801, // first civil package awarded, August 2018
    rule: 'Latest imagery captured before 1 Aug 2018 (first civil package awarded).',
    began: 'August 2018',
    searchFrom: '2019-02-28',
    // Every station, Swami Samarth Nagar to Vikhroli (EEH) (owner's request, 2026-11-30).
    spots: [
      { id: 'swami-samarth-nagar', station: 'swami-samarth-nagar', title: 'Swami Samarth Nagar' },
      { id: 'adarsh-nagar', station: 'adarsh-nagar', title: 'Adarsh Nagar' },
      { id: 'jogeshwari-west', station: 'jogeshwari-west', title: 'Jogeshwari (W)' },
      { id: 'jvlr', station: 'jvlr', title: 'JVLR' },
      { id: 'shyam-nagar', station: 'shyam-nagar', title: 'Shyam Nagar' },
      { id: 'mahakali-caves', station: 'mahakali-caves', title: 'Mahakali Caves' },
      { id: 'seepz-village', station: 'seepz-village', title: 'SEEPZ Village' },
      { id: 'saki-vihar-road', station: 'saki-vihar-road', title: 'Saki Vihar Road' },
      { id: 'rambaug', station: 'rambaug', title: 'Rambaug' },
      { id: 'powai-lake', station: 'powai-lake', title: 'Powai Lake' },
      { id: 'iit-powai', station: 'iit-powai', title: 'IIT Powai' },
      { id: 'kanjur-marg-west', station: 'kanjur-marg-west', title: 'Kanjur Marg (W)' },
      { id: 'vikhroli-eeh', station: 'vikhroli-eeh', title: 'Vikhroli (EEH)' },
    ],
  },
  'line-9': {
    beforeLimit: 20190913, // civil contract to J Kumar Infraprojects, 13 Sep 2019
    rule: 'Latest imagery captured before 13 Sep 2019 (civil contract awarded).',
    began: 'September 2019',
    searchFrom: '2020-03-31',
    // Every station, Dahisar (E) to Subhash Chandra Bose Stadium.
    spots: [
      { id: 'dahisar-east', station: 'dahisar-east', title: 'Dahisar (E)' },
      { id: 'pandurang-wadi', station: 'pandurang-wadi', title: 'Pandurang Wadi' },
      { id: 'miragaon', station: 'miragaon', title: 'Miragaon' },
      { id: 'kashigaon', station: 'kashigaon', title: 'Kashigaon' },
      { id: 'sai-baba-nagar', station: 'sai-baba-nagar', title: 'Sai Baba Nagar' },
      { id: 'meditiya-nagar', station: 'meditiya-nagar', title: 'Meditiya Nagar' },
      { id: 'shahid-bhagat-singh-garden', station: 'shahid-bhagat-singh-garden', title: 'Shahid Bhagat Singh Garden' },
      { id: 'subhash-chandra-bose-stadium', station: 'subhash-chandra-bose-stadium', title: 'Subhash Chandra Bose Stadium' },
    ],
  },
  'line-7a': {
    beforeLimit: 20190901, // civil contract CA-48 to J Kumar, September 2019
    rule: 'Latest imagery captured before 1 Sep 2019 (civil contract CA-48 awarded).',
    began: 'September 2019',
    searchFrom: '2020-03-31',
    // Airport Colony only, where the viaduct runs along the highway. CSIA is left out: its "before"
    // imagery (Oct 2018) already shows the Line 3 station dig beside it, which reads as 7A work.
    spots: [
      { id: 'airport-colony', station: 'airport-colony', title: 'Airport Colony' },
    ],
  },
};
const LINE = process.argv[2] ?? 'line-12';
const cfg = LINES[LINE];
if (!cfg) throw new Error(`No before-and-after spots for ${LINE}`);
const BEFORE_LIMIT = cfg.beforeLimit;
const SPOTS = cfg.spots;
const stations = JSON.parse(readFileSync(new URL(`../src/data/lines/${LINE}/stations.json`, import.meta.url), 'utf8')).stations;
const LABEL = JSON.parse(readFileSync(new URL('../src/data/lines.json', import.meta.url), 'utf8')).lines.find((l) => l.id === LINE)?.label ?? LINE;

const get = async (url, tries = 4) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'mumbai-metro-tracker build script' } });
  // Esri's metadata server gives a 502 now and then: wait and ask again.
  if (r.status >= 500 && tries > 1) {
    await new Promise((done) => setTimeout(done, 3000));
    return get(url, tries - 1);
  }
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};

const releases = Object.entries(await get(CONFIG))
  .map(([id, v]) => ({ id, date: v.itemTitle.match(/\d{4}-\d{2}-\d{2}/)[0], tile: v.itemURL, meta: v.metadataLayerUrl }))
  .sort((a, b) => b.date.localeCompare(a.date));

async function captureAt(rel, lng, lat) {
  // Layer 4 is the 30 cm metadata layer, which covers these zoom levels.
  for (const layer of [4, 3, 5]) {
    const q = new URLSearchParams({
      geometry: `${lng},${lat}`, geometryType: 'esriGeometryPoint', inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects', outFields: 'SRC_DATE,NICE_DESC,SRC_RES', returnGeometry: 'false', f: 'json',
    });
    const r = await get(`${rel.meta}/${layer}/query?${q}`);
    const a = r.features?.[0]?.attributes;
    if (a) return { date: String(a.SRC_DATE), provider: a.NICE_DESC, resolution_m: a.SRC_RES };
  }
  return null;
}
const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;

const out = {
  _meta: {
    description: `Before and after satellite imagery for spots along ${LABEL}, from Esri World Imagery Wayback. Generated by scripts/build-wayback.mjs; do not edit by hand.`,
    zoom: ZOOM,
    before_rule: cfg.rule,
    began: cfg.began,
    last_reviewed: new Date().toISOString().slice(0, 10),
  },
  spots: [],
};

for (const spot of SPOTS) {
  const s = stations.find((x) => x.id === spot.station);
  const { lat, lng } = s.location;
  const after = releases[0];
  const afterCap = await captureAt(after, lng, lat);
  let before = null;
  let beforeCap = null;
  let lastDate = null;
  for (const rel of releases) {
    if (rel.date > cfg.searchFrom) continue;
    const cap = await captureAt(rel, lng, lat);
    if (!cap || cap.date === lastDate) continue; // same imagery as a newer release; keep walking back
    lastDate = cap.date;
    if (Number(cap.date) < BEFORE_LIMIT) {
      before = rel;
      beforeCap = cap;
      break;
    }
  }
  if (!before) throw new Error(`No pre-construction imagery found for ${spot.id}`);
  out.spots.push({
    id: spot.id,
    title: spot.title,
    station_id: spot.station,
    lat,
    lng,
    location_status: s.location.status,
    before: { release_id: before.id, release_date: before.date, tile_url: before.tile, captured: iso(beforeCap.date), provider: beforeCap.provider, resolution_m: beforeCap.resolution_m },
    after: { release_id: after.id, release_date: after.date, tile_url: after.tile, captured: iso(afterCap.date), provider: afterCap.provider, resolution_m: afterCap.resolution_m },
    status: 'verified',
    source_url: 'https://livingatlas.arcgis.com/wayback/',
    last_verified: out._meta.last_reviewed,
  });
  console.log(spot.id, iso(beforeCap.date), '->', iso(afterCap.date));
}

writeFileSync(new URL(`../src/data/lines/${LINE}/beforeafter.json`, import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log(`Wrote src/data/lines/${LINE}/beforeafter.json`);
