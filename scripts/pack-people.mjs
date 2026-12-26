// Packs the people from Blender (hero/blender/interchange_people.py) for the site: node scripts/pack-people.mjs in.glb src/assets/interchange/people.bin
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const [from, to] = process.argv.slice(2), b = readFileSync(from), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = 28 + n;
const TYPE = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const read = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], [T, top] = TYPE[a.componentType], k = SIZE[a.type], step = v.byteStride ?? k * T.BYTES_PER_ELEMENT, out = new Float64Array(a.count * k), at = bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  for (let e = 0; e < a.count; e++) { const s = new T(b.buffer.slice(b.byteOffset + at + e * step, b.byteOffset + at + e * step + k * T.BYTES_PER_ELEMENT)); for (let c = 0; c < k; c++) out[e * k + c] = a.normalized ? s[c] / top : s[c]; }
  return out; };
const head = [], parts = []; let off = 0;
const push = (a) => { const buf = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (buf.length % 4)) % 4, o = off; parts.push(buf, Buffer.alloc(pad)); off += buf.length + pad; return o; };
for (const node of j.nodes) {
  if (node.mesh === undefined) continue;
  const p = j.meshes[node.mesh].primitives[0], pos = read(p.attributes.POSITION), nor = read(p.attributes.NORMAL), col = read(p.attributes.COLOR_0), uv = read(p.attributes.TEXCOORD_0), idx = read(p.indices), verts = pos.length / 3, w = col.length / verts;
  if (verts > 65535) throw new Error(`${node.name}: too many corners, ${verts}`);
  const c = new Uint8Array(verts * 4);
  for (let i = 0; i < verts; i++) { for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.round(255 * Math.sqrt(Math.max(0, Math.min(1, col[i * w + k])))); c[i * 4 + 3] = (Math.round(uv[i * 2] * 5) << 4) | Math.round(uv[i * 2 + 1] * 4); }
  head.push({ name: node.name, verts, faces: idx.length, pos: push(Int16Array.from(pos, (v) => Math.round(v * 1e4))), nor: push(Int8Array.from(nor, (v) => Math.round(v * 127))), col: push(c), idx: push(Uint16Array.from(idx)) });
}
let text = JSON.stringify(head); while (Buffer.byteLength(text) % 4) text += ' ';
const len = Buffer.alloc(4); len.writeUInt32LE(Buffer.byteLength(text));
const out = gzipSync(Buffer.concat([len, Buffer.from(text), ...parts]), { level: 9 });
writeFileSync(to, out);
console.log(head.map((h) => `${h.name} ${h.faces / 3}`).join(', '), '|', Math.round(out.length / 1024), 'KB');
