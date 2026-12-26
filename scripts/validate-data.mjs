// Checks the hand-edited data files before a build.
//   - every object that has a "status" also has "source_url" and "last_verified"
//   - status is one of the four grades (tender_status etc. are separate fields)
//   - last_verified is a YYYY-MM-DD date
//   - no em dashes anywhere (house style)
//   - every line in lines.json has a folder with project.json, stations.json and its alignment file,
//     and every line folder is listed in lines.json, or in RESEARCH (data only, no pages yet)
//   - project.json stages: a known state, and every {event:<id>} names an event in that line's timeline.json
//   - stations.json plan_2017: each entry names a current or dropped station, or has a note
//   - project.json stages: every section has a service block (opening mode), each fact null or in its shape
//   - interchanges-3d.json: known connector, levels and stations; every fact has its three parts; no "Board" step where the link is not open
//   - photos.json watch_points: kind, open or cleared, two stations of the line, photo files that exist
// Run: npm run validate
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../src/data/', import.meta.url));
const GRADES = new Set(['verified', 'reported', 'unverified', 'conflicting']);
const errors = [];

function walk(node, path, file) {
  if (Array.isArray(node)) return node.forEach((v, i) => walk(v, `${path}[${i}]`, file));
  if (node && typeof node === 'object') {
    // A watch point's status is open or cleared, not a grade; it has its own checks below.
    const watchPoint = /\.watch_points\[\d+\]$/.test(path);
    if ('status' in node && typeof node.status === 'string' && !watchPoint) {
      if (!GRADES.has(node.status)) errors.push(`${file} ${path}: status "${node.status}" is not a grade`);
      if (!('source_url' in node)) errors.push(`${file} ${path}: missing source_url`);
      if (!('last_verified' in node) && !path.includes('.location') && !path.includes('.context') && !path.includes('.interchanges') && !path.includes('.construction_status') && !path.includes('.details_reported')) {
        errors.push(`${file} ${path}: missing last_verified`);
      }
    }
    if ('last_verified' in node && !/^\d{4}-\d{2}-\d{2}$/.test(node.last_verified)) {
      errors.push(`${file} ${path}: last_verified "${node.last_verified}" is not YYYY-MM-DD`);
    }
    for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`, file);
  }
}

for (const entry of readdirSync(DIR, { recursive: true })) {
  const name = String(entry).replaceAll('\\', '/');
  if (!/\.(json|geojson)$/.test(name)) continue;
  const text = readFileSync(join(DIR, name), 'utf8');
  if (text.includes('—')) errors.push(`${name}: contains an em dash`);
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    errors.push(`${name}: invalid JSON (${e.message})`);
    continue;
  }
  if (name.endsWith('.json')) walk(data, '$', name);
}

// Line folders under research: checked like the others, but not in lines.json, so no page builds them yet.
const RESEARCH = [];
const listed = JSON.parse(readFileSync(join(DIR, 'lines.json'), 'utf8')).lines;
const lines = [...listed, ...RESEARCH.map((id) => ({ id }))];
const ids = new Set(lines.map((l) => l.id));
for (const line of listed) {
  for (const need of ['project.json', 'stations.json', line.alignment].filter(Boolean)) {
    if (!existsSync(join(DIR, 'lines', line.id, need))) errors.push(`lines.json: ${line.id} has no lines/${line.id}/${need}`);
  }
}
const STATES = new Set(['done', 'now', 'started', 'next']);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const num = (v) => typeof v === 'number' && v > 0;
const SERVICE = {
  opening: (v) => /^\d{4}-\d{2}-\d{2}$/.test(v.date),
  hours: (v) => HHMM.test(v.first) && HHMM.test(v.last),
  frequency: (v) => num(v.peak_min) && (v.off_peak_min === null || num(v.off_peak_min)),
  fares: (v) => num(v.min_inr) && num(v.max_inr) && v.min_inr <= v.max_inr,
};
const SERVICE_SHAPE = {
  opening: 'date YYYY-MM-DD',
  hours: 'first and last as HH:MM',
  frequency: 'peak_min a number, off_peak_min a number or null',
  fares: 'min_inr and max_inr numbers, min not above max',
};
for (const line of lines) {
  const read = (f) => (existsSync(join(DIR, 'lines', line.id, f)) ? JSON.parse(readFileSync(join(DIR, 'lines', line.id, f), 'utf8')) : null);
  const sections = read('project.json')?.stages?.sections ?? [];
  const events = new Set((read('timeline.json')?.events ?? []).map((e) => e.id));
  sections.forEach((sec, i) =>
    sec.stages.forEach((st, j) => {
      const at = `lines/${line.id}/project.json stages.sections[${i}].stages[${j}]`;
      if (!STATES.has(st.state)) errors.push(`${at}: state "${st.state}" is not one of ${[...STATES].join(', ')}`);
      for (const [, ev] of st.note.matchAll(/\{event:([^}]+)\}/g)) if (!events.has(ev)) errors.push(`${at}: no timeline event "${ev}"`);
    }),
  );
  // Opening mode: every section has all four service facts, each null or in its shape.
  sections.forEach((sec, i) => {
    const at = `lines/${line.id}/project.json stages.sections[${i}].service`;
    const sv = sec.service;
    if (!sv) return errors.push(`${at}: missing (opening, hours, frequency, fares, each null until sourced)`);
    for (const k of Object.keys(SERVICE)) if (!(k in sv)) errors.push(`${at}: missing "${k}" (null until sourced)`);
    for (const [k, v] of Object.entries(sv)) {
      if (!(k in SERVICE)) errors.push(`${at}: unknown fact "${k}"`);
      else if (v !== null && !SERVICE[k](v)) errors.push(`${at}.${k}: not in its shape (${SERVICE_SHAPE[k]})`);
    }
  });
}
// An earlier plan's stations point at stations of the current plan, or at dropped ones.
for (const line of lines) {
  const f = join(DIR, 'lines', line.id, 'stations.json');
  const st = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
  if (!st?.plan_2017) continue;
  const now = new Set([...st.stations, ...(st.spur_stations ?? [])].map((s) => s.id));
  const dropped = new Set((st.dropped_stations ?? []).map((s) => s.id));
  st.plan_2017.stations.forEach((e, i) => {
    const at = `lines/${line.id}/stations.json plan_2017.stations[${i}]`;
    if (e.now && !now.has(e.now)) errors.push(`${at}: no station "${e.now}"`);
    if (e.dropped && !dropped.has(e.dropped)) errors.push(`${at}: no dropped station "${e.dropped}"`);
    if ([e.now, e.dropped, e.note].filter(Boolean).length !== 1) errors.push(`${at}: give one of now, dropped or note`);
  });
}
// Watch points (photos.json watch_points, see src/lib/watch.ts): places between stations that can hold up a line.
const WATCH_KINDS = new Set(['crossing', 'demolition', 'power-lines', 'land', 'utilities', 'court', 'other']);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
for (const line of lines) {
  const dir = join(DIR, 'lines', line.id);
  const photos = existsSync(join(dir, 'photos.json')) ? JSON.parse(readFileSync(join(dir, 'photos.json'), 'utf8')) : null;
  const st = existsSync(join(dir, 'stations.json')) ? JSON.parse(readFileSync(join(dir, 'stations.json'), 'utf8')) : null;
  // outside_stations: stations of a line this one joins (D N Nagar on Line 2A), allowed in a watch point's between.
  const stationIds = new Set([...(st?.stations ?? []), ...(st?.spur_stations ?? []), ...(st?.outside_stations ?? [])].map((s) => s.id));
  const seen = new Set();
  (photos?.watch_points ?? []).forEach((w, i) => {
    const at = `lines/${line.id}/photos.json watch_points[${i}]`;
    if (!/^[a-z0-9-]{1,40}$/.test(w.id ?? '')) errors.push(`${at}: id "${w.id}" is not lower-case words with hyphens`);
    if (seen.has(w.id)) errors.push(`${at}: id "${w.id}" is used twice`);
    seen.add(w.id);
    if (!w.title || w.title.length < 4) errors.push(`${at}: title too short`);
    if (!WATCH_KINDS.has(w.kind)) errors.push(`${at}: kind "${w.kind}" is not one of ${[...WATCH_KINDS].join(', ')}`);
    if (!['open', 'cleared'].includes(w.status)) errors.push(`${at}: status "${w.status}" is not open or cleared`);
    if (w.status === 'cleared' && !DAY.test(w.cleared ?? '')) errors.push(`${at}: a cleared watch point needs cleared as YYYY-MM-DD`);
    if (!DAY.test(w.added ?? '')) errors.push(`${at}: added is not YYYY-MM-DD`);
    if (typeof w.lat !== 'number' || typeof w.lng !== 'number') errors.push(`${at}: lat and lng must be numbers`);
    if (!Array.isArray(w.between) || w.between.length !== 2 || w.between.some((s) => !stationIds.has(s))) errors.push(`${at}: between must name two stations of the line`);
    if (!Array.isArray(w.sources) || w.sources.some((u) => !/^https:\/\//.test(u) || /wikipedia\.org/i.test(u))) errors.push(`${at}: sources must be https links, never Wikipedia`);
    if (!Array.isArray(w.photos) || w.photos.length === 0) errors.push(`${at}: needs at least one photo`);
    (w.photos ?? []).forEach((p, j) => {
      if (!p.src?.startsWith('/photos/') || !existsSync(fileURLToPath(new URL(`../public${p.src}`, import.meta.url)))) errors.push(`${at}.photos[${j}]: no file public${p.src}`);
      if (!DAY.test(p.date ?? '') || !p.alt || !p.credit) errors.push(`${at}.photos[${j}]: needs date, alt and credit`);
    });
  });
}
for (const dir of readdirSync(join(DIR, 'lines'))) {
  if (!ids.has(dir)) errors.push(`lines/${dir}: folder not listed in lines.json`);
}

// ---------- How to change lines (the 3D views) ----------
{
  const read = (n) => JSON.parse(readFileSync(join(DIR, n), 'utf8'));
  const connectors = new Map(read('connectors.json').connectors.map((c) => [c.id, c]));
  const LAYOUTS = new Set(['one-station', 'stacked', 'two-stations', 'footbridge', 'elevated-underground']);
  const LINKS = new Set(['stairs', 'escalator', 'lift', 'concourse', 'footbridge', 'subway', 'street']);
  const GO = new Set(['off', 'down', 'across', 'up', 'board']);
  const used = new Set();
  const css = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf8');
  const link = (u) => /^https:\/\//.test(u ?? '') && !/wikipedia\.org/i.test(u);
  for (const x of read('interchanges-3d.json').interchanges) {
    const at = `interchanges-3d.json ${x.id}`;
    const bad = (m) => errors.push(`${at}: ${m}`);
    if (used.has(x.id)) bad('id used twice');
    used.add(x.id);
    const c = connectors.get(x.connector);
    if (!c) { bad(`connector "${x.connector}" is not in connectors.json`); continue; }
    if (!LAYOUTS.has(x.layout)) bad(`layout "${x.layout}" is not known`);
    if (typeof x.layout_checked !== 'boolean') bad('layout_checked must be true or false');
    if (!x.place || !x.intro || !x.layout_note) bad('needs place, intro and layout_note');
    for (const s of x.stations) {
      if (!ids.has(s.line) || !read(`lines/${s.line}/stations.json`).stations.some((k) => k.id === s.id)) bad(`no station ${s.line}/${s.id}`);
    }
    if (x.lines.length !== 2) bad('needs two lines');
    for (const l of x.lines) {
      if (!['open', 'building', 'planned'].includes(l.state)) bad(`line state "${l.state}" is not known`);
      for (const v of [`--${l.colour}:`, `--on-${l.colour}:`]) if (!css.includes(v)) bad(`${v} is not in tokens.css`);
    }
    const fact = (n, v) => {
      if (!v || !['value', 'status', 'source_url'].every((k) => k in v)) return bad(`${n} needs value, status and source_url (null when not known)`);
      if (v.value === null ? v.status !== null || v.source_url !== null : !GRADES.has(v.status) || !link(v.source_url)) bad(`${n}: a value needs a grade and a source (never Wikipedia); a null value has neither`);
    };
    for (const k of ['new_ticket', 'floors', 'step_free', 'paid_area']) fact(`facts.${k}`, x.facts[k]);
    x.links.forEach((l, i) => { if (!LINKS.has(l.type)) bad(`links[${i}]: type "${l.type}" is not known`); fact(`links[${i}].length_m`, l.length_m); });
    const levels = new Set(x.levels.map((l) => l.id));
    if (levels.size !== x.levels.length || x.levels.some((l) => typeof l.y !== 'number' || !Number.isInteger(l.sheet))) bad('levels need their own id, y and sheet');
    if (x.ways.length !== 2) bad('needs both directions');
    for (const w of x.ways) {
      w.steps.forEach((s, i) => {
        const n = `${w.id} step ${i + 1}`;
        if (!GO.has(s.go) || !s.title || !s.tag || !s.text) bad(`${n}: needs go, title, tag and text`);
        if (!link(s.source_url)) bad(`${n}: needs a source that is not Wikipedia`);
        if (c.work_status !== 'open' && (s.go === 'board' || /\bboard\b/i.test(s.title))) bad(`${n}: "Board" on a link that is not open (${c.work_status})`);
        if (s.path.length < 2 || s.path.some((p) => !levels.has(p[2]))) bad(`${n}: the path needs two points or more, on known levels`);
        const last = w.steps[i - 1]?.path.at(-1);
        if (last && String(last) !== String(s.path[0])) bad(`${n}: the path does not start where the last step ends`);
      });
    }
    // `built` is a fact, not a look: the view says "Not open yet" and leaves out the passengers from it.
    for (const b of x.scene.buildings) {
      if (!x.lines[b.line]) { bad('a building names no line'); continue; }
      if (b.built !== (x.lines[b.line].state === 'open')) bad(`the ${x.lines[b.line].name} building says built: ${b.built}, but the line is ${x.lines[b.line].state}`);
      for (const p of [...b.platforms, ...b.tracks, ...b.floors, ...b.gates, ...b.roofs, ...b.numbers, ...b.signs, ...(b.checks ?? []), ...(b.rails ?? []), ...(b.checks ?? []).flatMap((k) => (k.tail ?? []).map((p) => ({ level: p[2] })))]) if (!levels.has(p.level)) bad(`scene: level "${p.level}" is not known`);
      for (const k of b.gates) if (Array.isArray(k.x) === Array.isArray(k.z)) bad('scene: a gate line runs along x or along z, so one of the two is a range');
      for (const k of b.checks ?? []) if (!b.built || Math.abs(k.side) !== 1 || Math.hypot(...k.dir) !== 1 || !(k.gate > 4.8)) bad('scene: a security check needs an open station, a dir of length 1, a side of 1 or -1, and its gate more than 4.8 m on');
      for (const p of b.stairs) if (!levels.has(p.from) || !levels.has(p.to)) bad('scene: stairs between levels that do not exist');
    }
    for (const l of x.scene.links) if (l.built !== (c.work_status === 'open')) bad(`a link says built: ${l.built}, but connectors.json says ${c.work_status}`);
  }
}

if (errors.length) {
  console.error(`Data check failed (${errors.length}):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log('Data check passed.');
