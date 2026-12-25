/** The models are stored with gzip inside, because the host does not compress model files. To pack one again:
 *  node -e "const z=require('zlib'),f=require('fs');f.writeFileSync('out.bin',z.gzipSync(f.readFileSync('in.glb'),{level:9}))" */
export async function unpack(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
