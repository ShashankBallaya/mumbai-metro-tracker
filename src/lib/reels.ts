/** Our Instagram reels, self-hosted. Data: src/data/reels.json; files: public/reels/. */
import reelsJson from '../data/reels.json';
import { lines, type LineId } from './data';

export type Reel = (typeof reelsJson.reels)[number];

export const reelProfile = reelsJson._meta.profile;
export const reelHandle = reelsJson._meta.handle;
export const reels: Reel[] = reelsJson.reels;

export const reelsOf = (line: LineId): Reel[] => reels.filter((r) => r.line === line);
export const reelVideo = (r: Reel) => `/reels/${r.id}.mp4`;
export const reelPoster = (r: Reel) => `/reels/${r.id}.webp`;
export const reelRing = (r: Reel) => `/reels/${r.id}-ring.webp`;
export const reelLink = (r: Reel) => r.instagram || reelProfile;
/** 65 -> "1:05" */
export const reelLength = (r: Reel) => `${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')}`;
export const reelLineOf = (r: Reel) => lines.find((l) => l.id === r.line)!;

/** schema.org VideoObject for one reel; `site` ends in a slash. */
export const reelSchema = (r: Reel, site: string) => ({
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: r.title,
  description: r.description,
  thumbnailUrl: `${site}${reelPoster(r).slice(1)}`,
  contentUrl: `${site}${reelVideo(r).slice(1)}`,
  // Google wants a full date-time with a timezone; we keep the day only, so the start of that day in IST.
  uploadDate: `${r.added}T00:00:00+05:30`,
  duration: `PT${r.seconds}S`,
  inLanguage: 'hi',
});
