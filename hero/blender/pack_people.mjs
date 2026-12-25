/** Packs people.glb from interchange_people.py to about a third: node hero/blender/pack_people.mjs <in.glb> <out.bin>
 *  Out: a JSON head (its length first, 4 bytes), then for each mesh: int16 positions (1/10000 m), int8 normals, uint8 colour (sqrt)
 *  with limb and dye, uint16 faces. All inside gzip (src/scripts/three/packed.ts). Read by src/scripts/three/passengers.ts. */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const b = readFileSync(process.argv[2]);
const jl = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl);
const T = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const read = (i) => {
  const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = N[a.type], C = T[a.componentType], step = v.byteStride ?? n * C.BYTES_PER_ELEMENT, out = [];
  const max = a.normalized ? (C === Uint8Array ? 255 : 65535) : 1, at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  for (let k = 0; k < a.count; k++) { const p = at + k * step, one = new C(bin.buffer.slice(bin.byteOffset + p, bin.byteOffset + p + n * C.BYTES_PER_ELEMENT)); out.push([...one].map((x) => x / max)); }
  return out;
};
const head = [], parts = [];
let at = 0;
const push = (arr) => { const u = Buffer.from(arr.buffer), pad = (4 - (u.length % 4)) % 4; parts.push(u, Buffer.alloc(pad)); const o = at; at += u.length + pad; return o; };
for (const n of g.nodes) {
  const p = g.meshes[n.mesh].primitives[0], a = p.attributes;
  const P = read(a.POSITION), M = read(a.NORMAL), C = read(a.COLOR_0), U = read(a.TEXCOORD_0), F = read(p.indices).flat();
  const seen = new Map(), v = [], map = P.map((q, i) => {
    const row = [...q.map((x) => Math.round(x * 1e4)), ...M[i].map((x) => Math.round(x * 127)), ...C[i].slice(0, 3).map((x) => Math.round(Math.sqrt(x) * 255)), Math.round(U[i][0] * 5) * 16 + Math.round(U[i][1] * 4)];
    const k = row.join(); if (!seen.has(k)) { seen.set(k, v.length); v.push(row); } return seen.get(k);
  });
  head.push({ name: n.name, verts: v.length, faces: F.length,
    pos: push(Int16Array.from(v.flatMap((r) => r.slice(0, 3)))), nor: push(Int8Array.from(v.flatMap((r) => r.slice(3, 6)))), col: push(Uint8Array.from(v.flatMap((r) => r.slice(6, 10)))), idx: push(Uint16Array.from(F, (i) => map[i])) });
}
let j = Buffer.from(JSON.stringify(head)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
const len = Buffer.alloc(4); len.writeUInt32LE(j.length);
writeFileSync(process.argv[3], gzipSync(Buffer.concat([len, j, ...parts]), { level: 9 }));
console.log(head.map((h) => `${h.name} ${h.verts}`).join(', '), 4 + j.length + at, 'bytes');
