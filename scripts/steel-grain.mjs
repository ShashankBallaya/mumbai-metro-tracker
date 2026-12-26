// Makes src/assets/interchange/steel.webp: brushed steel, 256 x 256, repeats without a seam. The grain runs from left to right.
import sharp from 'sharp';
const N = 256, px = new Float32Array(N * N);
let seed = 12; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const row = Array.from({ length: N }, () => (rnd() - 0.5) * 26);
for (let k = 0; k < 5200; k++) { // one scratch: a thin line that fades at both ends
  const y = Math.floor(rnd() * N), x = Math.floor(rnd() * N), len = 24 + rnd() * 170, a = (rnd() - 0.5) * 34;
  for (let i = 0; i < len; i++) px[y * N + ((x + i) % N)] += a * Math.sin((Math.PI * i) / len);
}
const out = Buffer.alloc(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[y * N + x] = Math.max(0, Math.min(255, Math.round(128 + row[y] * 0.6 + px[y * N + x] * 0.55)));
const f = await sharp(out, { raw: { width: N, height: N, channels: 1 } }).webp({ quality: 42 }).toFile(new URL('../src/assets/interchange/steel.webp', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
console.log('steel.webp', f.size, 'bytes');
