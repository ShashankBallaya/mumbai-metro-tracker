/** Monsoon rain around the camera. It falls only outside: a roof, a deck and a station hall keep it off. */
import * as THREE from 'three';

export interface Rain { group: THREE.Group; update(t: number, cam: THREE.Vector3): void }
/** `dry` are boxes on the plan (x0, z0, x1, z1) with the height of their roof. */
export function rain(dry: { box: THREE.Vector4; top: number }[], night: boolean, count: number): Rain {
  const n = Math.min(12, dry.length), R = 34, H = 26, group = new THREE.Group(), base = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) base.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(base, 4)); g.instanceCount = count;
  const u = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uDry: { value: dry.slice(0, n).map((d) => d.box) }, uTop: { value: dry.slice(0, n).map((d) => d.top) }, uC: { value: new THREE.Color(night ? '#8d97ad' : '#eef3f6') }, uA: { value: night ? 0.16 : 0.24 } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `
attribute vec4 seed; uniform float uT; uniform vec3 uCam; uniform vec4 uDry[${n}]; uniform float uTop[${n}]; varying vec2 vS; varying float vF;
void main() {
  float R = ${R}.0, H = ${H}.0, v = 9.0 + 2.5 * seed.w; vec2 wind = vec2(1.3, 0.5);
  vec3 p; p.y = uCam.y - 12.0 + mod(seed.y * H - uT * v - uCam.y + 12.0, H); float fall = (uCam.y - p.y);
  vec2 c = seed.xz * R * 2.0 + wind * (uT + fall / v) * 0.6; p.xz = uCam.xz - R + mod(c - uCam.xz + R, R * 2.0);
  bool under = false; for (int i = 0; i < ${n}; i++) if (p.x > uDry[i].x && p.x < uDry[i].z && p.z > uDry[i].y && p.z < uDry[i].w && p.y < uTop[i]) under = true;
  float d = distance(p, uCam); vec3 dir = normalize(vec3(-wind.x * 0.6, v, -wind.y * 0.6)), side = normalize(cross(dir, p - uCam));
  float len = 0.42 + 0.25 * seed.w, wide = max(0.0035, d * 0.0011);
  vS = position.xy; vF = under || d < 1.6 ? 0.0 : (0.0035 / wide) * 1.6 * (1.0 - smoothstep(R * 0.7, R, length(p.xz - uCam.xz)));
  gl_Position = vF <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p + side * position.x * wide + dir * position.y * len, 1.0);
}`, fragmentShader: `uniform vec3 uC; uniform float uA; varying vec2 vS; varying float vF; void main() { float a = (1.0 - abs(vS.x)) * smoothstep(0.0, 0.3, vS.y) * smoothstep(1.0, 0.6, vS.y); gl_FragColor = vec4(uC, a * uA * vF * 2.4); }` });
  const drops = new THREE.Mesh(g, m); drops.frustumCulled = false; drops.renderOrder = 6; group.add(drops);
  // Peepal leaves that the wind takes along: they turn and rock on the way down.
  const L = 26, l = new THREE.InstancedBufferGeometry(), s = new THREE.Shape();
  s.moveTo(0, -0.05).bezierCurveTo(0.055, -0.05, 0.055, 0.01, 0.018, 0.035).quadraticCurveTo(0.006, 0.05, 0.002, 0.085).lineTo(-0.002, 0.085).quadraticCurveTo(-0.006, 0.05, -0.018, 0.035).bezierCurveTo(-0.055, 0.01, -0.055, -0.05, 0, -0.05);
  const flat = new THREE.ShapeGeometry(s, 8); l.setAttribute('position', flat.attributes.position); l.setIndex(flat.index); l.instanceCount = L;
  l.setAttribute('seed', new THREE.InstancedBufferAttribute(base.slice(0, L * 4), 4));
  const leaves = new THREE.Mesh(l, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...u, uL: { value: night ? 0.16 : 0.75 } }, vertexShader: `
attribute vec4 seed; uniform float uT; uniform vec3 uCam; uniform vec4 uDry[${n}]; uniform float uTop[${n}]; varying vec2 vS; varying float vC;
void main() {
  float R = 15.0, H = 14.0, v = 0.75 + 0.5 * seed.w, a = uT * (1.4 + 1.6 * seed.x) + seed.z * 40.0; vec3 p; p.y = uCam.y - 7.0 + mod(seed.y * H - uT * v - uCam.y + 7.0, H);
  vec2 c = seed.xz * R * 2.0 + vec2(1.5, 0.6) * uT + vec2(sin(a), cos(a * 0.7)) * 0.55; p.xz = uCam.xz - R + mod(c - uCam.xz + R, R * 2.0);
  bool under = distance(p, uCam) < 3.2; for (int i = 0; i < ${n}; i++) if (p.x > uDry[i].x && p.x < uDry[i].z && p.z > uDry[i].y && p.z < uDry[i].w && p.y < uTop[i]) under = true;
  vec3 q = position * (0.65 + 0.45 * seed.w); q.z += q.x * q.x * 9.0; float k = 1.1 * sin(a) + 1.2, s1 = sin(k), c1 = cos(k), s2 = sin(a * 0.6), c2 = cos(a * 0.6);
  q = vec3(q.x, q.y * c1 - q.z * s1, q.y * s1 + q.z * c1); q = vec3(q.x * c2 + q.z * s2, q.y, q.z * c2 - q.x * s2);
  vS = position.xy; vC = fract(seed.w * 7.3); gl_Position = under ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p + q, 1.0);
}`, fragmentShader: `uniform float uL; varying vec2 vS; varying float vC; void main() { vec3 c = mix(vec3(0.09, 0.15, 0.03), vec3(0.36, 0.22, 0.035), vC); float r = min(smoothstep(0.0006, 0.002, abs(vS.x)), 0.6 + 0.4 * smoothstep(0.0, 0.25, abs(fract((vS.y - abs(vS.x) * 0.8) * 70.0) - 0.5))); gl_FragColor = vec4(c * uL * (0.65 + 0.35 * r), 1.0); }` }));
  leaves.frustumCulled = false; group.add(leaves);
  return { group, update(t, cam) { u.uT.value = t; u.uCam.value.copy(cam); } };
}
