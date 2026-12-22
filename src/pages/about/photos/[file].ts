// Small WebP copies of the photos on /about/, made at build time from public/photos (src/lib/about-photos.ts).
// sharp drops all metadata, so a copy carries no camera data or place.
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { smallCopies } from '../../../lib/about-photos';

export const getStaticPaths = () => smallCopies().map(({ file, src, width }) => ({ params: { file }, props: { src, width } }));

export const GET: APIRoute = async ({ props }) => {
  const image = await sharp(`public${props.src}`).resize({ width: props.width, withoutEnlargement: true }).webp({ quality: 74 }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp' } });
};
