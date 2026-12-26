/** Measures the bounced light of a station (see lightfield.ts). Runs only on a developer's computer, from scripts/bake-light.mjs. */
import * as THREE from 'three';
import { fieldOf, HEAD, LAYERS, LIGHT, pack, type Field } from './lightfield';

const PX = 24, SIDE = 2048;
/** The whole station as one mesh with one plain shader: colour, own light, and the soft light of the pass before. */
export function melt(scene: THREE.Scene, lamp: number, f: Field): { near: THREE.Scene; far: THREE.Scene } {
  const pos: Float32Array[] = [], nor: Float32Array[] = [], col: Float32Array[] = [], out = new THREE.Scene(), m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3(), tone = new THREE.Color();
  scene.updateMatrixWorld(true);
  const seen = (o: THREE.Object3D | null): boolean => !o || (o.visible && seen(o.parent));
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || !seen(o)) return;
    const m = o.material as THREE.MeshStandardMaterial, g = o.geometry as THREE.BufferGeometry, p = g.attributes.position, nn = g.attributes.normal;
    if (m.transparent || (g as unknown as THREE.InstancedBufferGeometry).isInstancedBufferGeometry || !p || !nn) return;
    const c = g.attributes.color, surf = g.attributes.aSurf, idx = g.index, n = idx ? idx.count : p.count, basic = (m as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    for (let k = 0; k < (o instanceof THREE.InstancedMesh ? o.count : 1); k++) {
      m4.copy(o.matrixWorld); if (o instanceof THREE.InstancedMesh) { const i4 = new THREE.Matrix4(); o.getMatrixAt(k, i4); m4.multiply(i4); }
      n3.getNormalMatrix(m4);
      const a = new Float32Array(n * 3), b = new Float32Array(n * 3), d = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const j = idx ? idx.getX(i) : i;
        v.fromBufferAttribute(p, j).applyMatrix4(m4).toArray(a, i * 3); v.fromBufferAttribute(nn, j).applyMatrix3(n3).normalize().toArray(b, i * 3);
        tone.copy(m.color); if (m.map) tone.setScalar(0.45); if (c && m.vertexColors) { tone.r *= c.getX(j); tone.g *= c.getY(j); tone.b *= c.getZ(j); }
        const s = surf ? surf.getX(j) : 0; d.set([tone.r, tone.g, tone.b, basic ? 1 : s > 7.5 && s < 8.5 ? lamp : 0], i * 4);
      }
      pos.push(a); nor.push(b); col.push(d);
    }
  });
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: LIGHT,
    vertexShader: 'attribute vec4 tone; varying vec4 vTone; varying vec3 vLat, vNor; void main() { vTone = tone; vNor = normal; vLat = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec4 vTone; varying vec3 vNor;\n${HEAD}\nvoid main() { vec3 n = normalize(vNor); if (dot(cameraPosition - vLat, n) < 0.0) n = -n; gl_FragColor = vec4(vTone.a > 0.0 ? vTone.rgb * vTone.a : min(vTone.rgb, 0.85) * 0.31831 * softLight(vLat, n), 1.0); }` });
  // The station goes into cells of 8 m, so a look in one direction draws only that part. What stands far away goes into one picture all round.
  const far = new THREE.Scene(), cells = new Map<string, { p: number[]; n: number[]; t: number[] }>(), x1 = f.min[0] + f.n[0] * f.step + 8, z1 = f.min[1] + f.n[1] * f.step + 8;
  pos.forEach((a, k) => { for (let i = 0; i < a.length; i += 9) {
    const x = (a[i] + a[i + 3] + a[i + 6]) / 3, y = (a[i + 1] + a[i + 4] + a[i + 7]) / 3, z = (a[i + 2] + a[i + 5] + a[i + 8]) / 3;
    const key = x > f.min[0] - 8 && x < x1 && z > f.min[1] - 8 && z < z1 ? `${Math.floor(x / 8)} ${Math.floor(y / 8)} ${Math.floor(z / 8)}` : 'far';
    let c = cells.get(key); if (!c) cells.set(key, (c = { p: [], n: [], t: [] }));
    for (let q = 0; q < 9; q++) { c.p.push(a[i + q]); c.n.push(nor[k][i + q]); } for (let q = 0; q < 12; q++) c.t.push(col[k][(i / 3) * 4 + q]);
  } });
  for (const [key, c] of cells) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.n, 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(c.t, 4)); const mesh = new THREE.Mesh(g, mat); mesh.matrixAutoUpdate = false; (key === 'far' ? far : out).add(mesh); }
  console.log(`bake ${cells.size} cells, ${(cells.get('far')?.p.length ?? 0) / 9} far and ${pos.reduce((q, a) => q + a.length, 0) / 9} triangles`);
  return { near: out, far };
}

export async function bake(renderer: THREE.WebGLRenderer, scene: THREE.Scene, f: Field, passes: number, lamp: number, say: (s: string) => void): Promise<{ sh: Float32Array; bytes: Uint8Array; top: number }> {
  const [nx, nz] = f.n, N = nx * nz * f.storeys.length * LAYERS, per = Math.floor(SIDE / (PX * 6)) * Math.floor(SIDE / PX), cols = Math.floor(SIDE / (PX * 6));
  const rt = new THREE.WebGLRenderTarget(SIDE, SIDE, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  rt.scissorTest = true;
  const cam = new THREE.PerspectiveCamera(90, 1, 0.06, 400), px = new Uint16Array(SIDE * SIDE * 4), from = THREE.DataUtils.fromHalfFloat;
  const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((d) => new THREE.Vector3(...(d as [number, number, number]))), UPS = [0, 0, 1, 1, 0, 0].map((k) => (k ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)));
  const turns = DIR.map((d, i) => { const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), d, UPS[i]); return new THREE.Quaternion().setFromRotationMatrix(m); });
  // For each pixel of each side: its direction, and how much of the sphere it covers.
  const w = new Float32Array(6 * PX * PX * 4);
  for (let s = 0; s < 6; s++) for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
    const a = ((x + 0.5) / PX) * 2 - 1, b = ((y + 0.5) / PX) * 2 - 1, d = new THREE.Vector3(a, b, -1), l = d.length(), om = (4 / (PX * PX)) / (l * l * l);
    d.normalize().applyQuaternion(turns[s]); w.set([om, d.y, d.z, d.x], ((s * PX + y) * PX + x) * 4);
  }
  let sh = new Float32Array(N * 12);
  const { near: whole, far } = melt(scene, lamp, f), box = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), eyes = new THREE.CubeCamera(0.5, 700, box);
  eyes.position.set(f.min[0] + (nx * f.step) / 2, f.storeys.at(-1)![0], f.min[1] + (nz * f.step) / 2);
  whole.background = box.texture;
  const auto = renderer.autoClear; renderer.autoClear = true;
  LIGHT.uLon.value = 0;
  for (let pass = 0; pass < passes; pass++) {
    const out = new Float32Array(N * 12);
    renderer.setScissorTest(false); eyes.update(renderer, far);
    for (let at = 0; at < N; at += per) {
      const n = Math.min(per, N - at);
      for (let i = 0; i < n; i++) {
        const id = at + i, x = id % nx, z = Math.floor(id / nx) % nz, l = Math.floor(id / (nx * nz)), st = f.storeys[Math.floor(l / LAYERS)];
        cam.position.set(f.min[0] + x * f.step, st[0] + ((st[1] - st[0]) * ((l % LAYERS) + 0.5)) / LAYERS, f.min[1] + z * f.step);
        for (let s = 0; s < 6; s++) {
          const vx = (i % cols) * PX * 6 + s * PX, vy = Math.floor(i / cols) * PX;
          rt.viewport.set(vx, vy, PX, PX); rt.scissor.set(vx, vy, PX, PX);
          cam.quaternion.copy(turns[s]); cam.updateMatrixWorld();
          renderer.setRenderTarget(rt); renderer.render(whole, cam);
        }
      }
      renderer.setRenderTarget(null);
      renderer.readRenderTargetPixels(rt, 0, 0, SIDE, SIDE, px);
      for (let i = 0; i < n; i++) {
        const o = (at + i) * 12, bx = (i % cols) * PX * 6, by = Math.floor(i / cols) * PX;
        for (let s = 0; s < 6; s++) for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
          const k = ((s * PX + y) * PX + x) * 4, j = ((by + y) * SIDE + bx + s * PX + x) * 4;
          for (let c = 0; c < 3; c++) { const v = Math.min(40, from(px[j + c])) * w[k]; out[o + c * 4] += v * 0.282095; out[o + c * 4 + 1] += v * 0.488603 * w[k + 1]; out[o + c * 4 + 2] += v * 0.488603 * w[k + 2]; out[o + c * 4 + 3] += v * 0.488603 * w[k + 3]; }
        }
      }
      say(`pass ${pass + 1} of ${passes}: ${Math.round(((at + n) / N) * 100)} %`);
      await new Promise((r) => setTimeout(r));
    }
    // A point inside a wall or a pillar sees nothing: it takes the light of its neighbours.
    const lum = (i: number) => out[i * 12] + out[i * 12 + 4] + out[i * 12 + 8];
    sh = out.slice();
    for (let l = 0; l < f.storeys.length * LAYERS; l++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const i = x + nx * (z + nz * l), near: number[] = [];
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && x + a >= 0 && x + a < nx && z + b >= 0 && z + b < nz) near.push(i + a + b * nx);
      near.sort((p, q) => lum(p) - lum(q));
      if (lum(i) < 0.3 * lum(near[near.length >> 1])) { const up = near.slice(near.length >> 1); for (let k = 0; k < 12; k++) sh[i * 12 + k] = up.reduce((v, q) => v + out[q * 12 + k], 0) / up.length; }
    }
    const done = sh; fieldOf(f, (i) => done[i], (i) => done[i]).use(false);
  }
  renderer.autoClear = auto; rt.dispose();
  return { sh, ...pack(sh) };
}
