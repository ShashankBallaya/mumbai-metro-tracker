/**
 * The photos on /about/: one per person, chosen by eye below, or their newest when nobody chose yet.
 * Small copies are made at build time by src/pages/about/photos/[file].ts, so the wall stays light.
 */
import { contributors, getLine, lineBase, lines, type Contributor, type LineId, type StationPhoto } from './data';

export interface AboutPhoto extends StationPhoto {
  /** The page that shows this photo. */
  page: string;
}
export interface WallPerson extends Contributor {
  ids: LineId[];
  pic: AboutPhoto;
}

/** Credit to photo file name, without the folder and ".jpg". */
const PICK: Record<string, string> = {
  'Arindam Mahapatra': 'shunya-bridge-bkc-2026-11-25-b', InfraUnfiltered: 'dahisar-east-aerial-2026-01-24-a',
  'Pratham Kushwaha': 'bhandup-2026-06-28-b', KP: 'ilfs-2026-11-11-c', Crio: 'amar-mahal-junction-2026-12-07-a',
  'Sahil P': 'eeh-siddharth-colony-2026-12-09-a', 'KV Subramanian': 'iit-powai-2026-09-30-a',
  'Vidyasagar Jagadeesan': 'mithi-bridge-kurla-2026-12-05-a', 'Me Mumbaikar': 'iit-powai-2026-11-28-b',
  'Tyrone Dsouza': 'bandra-metro-2026-11-30-a', 'Nikhil Chaudhari': 'kanjurmarg-rob-2026-11-18-a',
  'Swarup Bodke': 'wagle-circle-2026-11-15-a', 'Amey Kulkarni': 'rto-thane-2026-12-21-c', hrishii: 'prem-nagar-2026-11-28-a',
  'Kalpesh Patel': 'shunya-bridge-bkc-2026-10-31-a', Preshit: 'airport-colony-2026-12-14-b',
  'Sampath Iyengar': 'swami-samarth-nagar-2026-12-21-b', 'Suyog Vyawahare': 'airport-colony-2026-12-09-a',
  'Varad Rane': 'wagle-circle-2026-11-14-b', M_suhas: 'manpada-2026-11-17-a', 'Mainak B': 'ilfs-2026-12-09-a',
  'Mohit Joshi': 'kapurbawdi-2026-11-09-a', Sagar: 'juhu-circle-2026-11-07-a',
};

/** Plain descriptions for photos whose own alt text is the reader's message with the photo. */
const ALT: Record<string, string> = {
  'iit-powai-2026-09-30-a': 'Work on a staircase beside the tall IIT Powai boundary wall on JVLR, with auto-rickshaws waiting in front',
  'kanjurmarg-rob-2026-11-18-a': 'A rail over bridge at Kanjurmarg seen from beside the tracks, near the Line 6 crossing',
  'wagle-circle-2026-11-15-a': 'Blue site barricades of the Thane Ring Metro along the road near Wagle Circle',
  'prem-nagar-2026-11-28-a': 'Prem Nagar station on Line 2B behind green netting, with its steel roof frame up and a machine at work below',
  'shunya-bridge-bkc-2026-10-31-a': 'The curved concrete pylon of the Shunya bridge at BKC, Line 2B, in front of a tower under construction',
  'manpada-2026-11-17-a': 'New piers in green netting behind the site fence at Manpada station, Line 12',
};

/** Four more of Arindam's photos, beside the thank-you. */
export const ARINDAM_MORE = ['ilfs-2026-11-25-a', 'kurla-rail-crossing-2026-11-30-b', 'vikhroli-eeh-2026-12-05-a', 'income-tax-office-2026-11-25-a'];

const all: AboutPhoto[] = lines.flatMap((l) => {
  const line = getLine(l.id as LineId);
  const base = lineBase(l.id as LineId);
  return [
    ...Object.entries(line.stationPhotos).flatMap(([id, photos]) => (photos as StationPhoto[]).map((p) => ({ ...p, page: `${base}stations/${id}/` }))),
    ...line.watchPoints.flatMap((w) => (w.photos as StationPhoto[]).map((p) => ({ ...p, page: base }))),
  ];
});

const nameOf = (p: StationPhoto) => p.src.replace(/^\/photos\//, '').replace(/\.\w+$/, '');

export function photoByName(name: string): AboutPhoto {
  const p = all.find((x) => nameOf(x) === name);
  if (!p) throw new Error(`about-photos.ts names a photo that no line shows: ${name}`);
  return ALT[name] ? { ...p, alt: ALT[name] } : p;
}

/** Everyone with a photo on the site, most photos first, each with the photo the wall shows. */
export const wallPeople = (): WallPerson[] =>
  contributors().map((c) => {
    const newest = all.filter((p) => p.credit === c.credit).sort((a, b) => b.date.localeCompare(a.date))[0];
    const pic = PICK[c.credit] ? photoByName(PICK[c.credit]) : newest;
    return { ...c, pic, ids: lines.filter((l) => c.lines.includes(l.label)).map((l) => l.id as LineId) };
  });

export const SIZES = [640, 1280] as const;
/** The address of a small copy. */
export const smallCopy = (p: StationPhoto, width: (typeof SIZES)[number]) => `/about/photos/${nameOf(p)}-${width}.webp`;

/** Every small copy the page asks for: file name, source photo and width. */
export const smallCopies = () => {
  const people = wallPeople();
  const lead = people.find((p) => p.handle === 'Maha7Arindam')!.pic;
  return [
    ...[...people.map((p) => p.pic), ...ARINDAM_MORE.map(photoByName)].map((p) => ({ p, width: 640 as const })),
    { p: lead, width: 1280 as const },
    // The lead photo of /mumbai-metro-2026/.
    ...([640, 1280] as const).map((width) => ({ p: getLine('line-9').stationPhotos['kashigaon'][0], width })),
  ].map(({ p, width }) => ({ file: smallCopy(p, width).split('/').at(-1)!, src: p.src, width }));
};
