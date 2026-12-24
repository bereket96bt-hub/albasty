// Албасты: сары шашты түн жыны. Денесі де, қимылы да кодпен жасалған.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const gauss = (d, c, s) => Math.exp(-(d.distanceToSquared(c)) / (2 * s * s));

const clamp01 = x => Math.max(0, Math.min(1, x));
function paint(geo, f) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3), v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = f(v, i); c[i * 3] = q[0]; c[i * 3 + 1] = q[1]; c[i * 3 + 2] = q[2]; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

function headGeo() {
  const g = new THREE.SphereGeometry(1, 72, 56), p = g.attributes.position, d = V(0, 0, 0), n = V(0, 0, 0);
  const col = new Float32Array(p.count * 3);
  const eL = V(-0.36, 0.1, 0.92).normalize(), eR = V(0.36, 0.1, 0.92).normalize(), mo = V(0, -0.62, 0.78).normalize();
  for (let i = 0; i < p.count; i++) {
    n.fromBufferAttribute(p, i).normalize(); d.copy(n);
    let r = 1;
    const eye = gauss(d, eL, 0.17) + gauss(d, eR, 0.17);
    const mx = d.x / 0.24, my = (d.y - mo.y) / 0.3, mouth = d.z > 0 ? Math.exp(-((mx * mx + my * my) ** 1.6) * 1.3) : 0;
    r -= eye * 0.3; r -= mouth * 0.5; r += (Math.sin(d.x * 23 + d.y * 17) * Math.sin(d.y * 29 - d.z * 11)) * 0.008;
    r += gauss(d, V(-0.52, -0.12, 0.84).normalize(), 0.13) * 0.1 + gauss(d, V(0.52, -0.12, 0.84).normalize(), 0.13) * 0.1;
    r -= gauss(d, V(-0.55, -0.5, 0.67).normalize(), 0.17) * 0.17 + gauss(d, V(0.55, -0.5, 0.67).normalize(), 0.17) * 0.17;
    r += gauss(d, V(-0.3, 0.36, 0.88).normalize(), 0.12) * 0.09 + gauss(d, V(0.3, 0.36, 0.88).normalize(), 0.12) * 0.09;
    const nose = d.z > 0 ? Math.exp(-((d.x / 0.085) ** 2)) * Math.exp(-(((d.y + 0.1) / 0.17) ** 2)) : 0;
    r += nose * 0.13;
    r -= d.z > 0 ? Math.exp(-(((Math.abs(d.x) - 0.06) / 0.035) ** 2)) * Math.exp(-(((d.y + 0.24) / 0.05) ** 2)) * 0.12 : 0;
    const low = d.y < -0.15 ? 1 + (-d.y - 0.15) * 0.5 : 0.9;
    r -= gauss(d, V(-0.86, 0.38, 0.36).normalize(), 0.3) * 0.12 + gauss(d, V(0.86, 0.38, 0.36).normalize(), 0.3) * 0.12;
    p.setXYZ(i, d.x * r * 0.098 * (d.y < -0.2 ? 1 + (d.y + 0.2) * 0.3 : 1), d.y * r * 0.135 * low, d.z * r * 0.112);
    const scalp = clamp01((d.y - 0.52 - Math.max(0, d.z) * 0.16) * 6 + 0.4 - Math.max(0, d.z) * 0.6) + (d.z < 0 ? 0.8 : 0);
    const fold = Math.exp(-(((Math.abs(d.x) - 0.3 - (0.1 - d.y) * 0.1) / 0.05) ** 2)) * (d.z > 0 && d.y < -0.15 && d.y > -0.8 ? 0.45 : 0);
    const dark = Math.min(1, eye * 1.5 + mouth * 2.2 + scalp * 0.9 + fold), k = (1 - dark * 0.98) * 0.5, red = mouth > 0.06 && mouth < 0.4 ? 0.6 : 0;
    col[i * 3] = k * (1 + red * 0.2); col[i * 3 + 1] = k * (0.97 - red * 0.5); col[i * 3 + 2] = k * (0.93 - red * 0.5);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function limb(r0, r1, len, seg = 9) {
  const g = new THREE.CylinderGeometry(r0, r1, len, seg, 6); g.translate(0, -len / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = -p.getY(i) / len, k = 1 - Math.sin(t * Math.PI) * 0.16 + (t < 0.05 || t > 0.95 ? 0.18 : 0); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals();
  return paint(g, v => { const k = 0.44 + Math.sin(v.y * 40) * 0.05; return [k, k * 0.96, k * 0.9]; });
}

function hand(side) {
  const L = [], palm = new THREE.SphereGeometry(0.036, 10, 8); palm.scale(0.95, 1.5, 0.5); palm.translate(0, -0.045, 0);
  L.push(paint(palm, () => [0.42, 0.39, 0.36]));
  for (let i = 0; i < 5; i++) {
    const th = i === 4, x = th ? side * 0.036 : -0.026 + i * 0.0175, l1 = th ? 0.055 : 0.085 + (i === 1 || i === 2 ? 0.014 : 0), l2 = th ? 0.06 : 0.1;
    const spread = th ? side * 0.75 : (i - 1.5) * 0.1;
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.18, 0, spread)).setPosition(x, th ? -0.035 : -0.088, 0);
    const a = new THREE.CylinderGeometry(0.0082, 0.0066, l1, 6); a.translate(0, -l1 / 2, 0);
    const b = new THREE.CylinderGeometry(0.0068, 0.0018, l2, 6); b.translate(0, -l2 / 2, 0);
    b.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.6).setPosition(0, -l1, 0));
    const kn = new THREE.SphereGeometry(0.0095, 6, 5); kn.translate(0, -l1, 0);
    for (const q of [a, b, kn]) { q.applyMatrix4(m); L.push(paint(q, v => { const t = Math.min(1, Math.max(0, (-v.y - 0.12) / 0.14)); return [0.42 - t * 0.36, 0.39 - t * 0.35, 0.36 - t * 0.32]; })); }
  }
  return mergeGeometries(L.map(g => g.index ? g.toNonIndexed() : g));
}

function hairGeo() {
  const r = rng(909), pos = [], nor = [], uv = [], col = [], idx = [];
  const N = 1150, S = 13;
  for (let k = 0; k < N; k++) {
    // бас төбесінен шығатын нүкте; бет ортасы ашық қалады
    let th = r() * Math.PI * 2; const ph = 0.12 + Math.pow(r(), 0.7) * 1.25;
    const front = Math.cos(th) > 0.2;
    if (front && Math.abs(Math.sin(th)) < 0.62 && ph > 0.35 && k % 17) th += (Math.sin(th) >= 0 ? 1 : -1) * (0.5 + r() * 0.35);
    const dir = V(Math.sin(th) * Math.sin(ph), Math.cos(ph), Math.cos(th) * Math.sin(ph));
    const o = V(dir.x * 0.1, dir.y * 0.137, dir.z * 0.113);
    const len = (front ? 0.45 + r() * 0.5 : 0.65 + r() * 0.75), w = 0.0011 + r() * r() * 0.0042;
    const vel = V(dir.x * 0.017, dir.y * 0.012 - 0.018, dir.z * 0.017); vel.x += (r() - 0.5) * 0.014; vel.z += (r() - 0.5) * 0.01;
    const p = o.clone(), side = V(-dir.z, 0, dir.x); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    const tw = (r() - 0.5) * 2.6, wob = Math.floor(r() * 26) * 0.7 + r() * 0.5, sh = 0.25 + r() * r() * 0.9, b = pos.length / 3;
    for (let i = 0; i <= S; i++) {
      const t = i / S, s2 = side.clone().applyAxisAngle(V(0, 1, 0), tw * t), ww = w * (1 - t * 0.75);
      const q = p.clone(); q.x += Math.sin(wob + t * 6) * 0.026 * t; q.z += Math.cos(wob * 1.7 + t * 5) * 0.02 * t;
      for (const s of [-1, 1]) {
        pos.push(q.x + s2.x * ww * s, q.y, q.z + s2.z * ww * s);
        const n = dir.clone().setY(0.15).normalize(); nor.push(n.x, n.y, n.z); uv.push(k / N, t);
        const m = sh * (0.35 + Math.sin(Math.min(1, t * 1.6) * 2.2) * 0.65) * 0.27; col.push(0.62 * m, 0.43 * m, 0.17 * m);
      }
      vel.y -= 0.03; vel.x *= 0.66; vel.z *= 0.66;
      const st = vel.clone().setLength(len / S); p.add(st);
      // бас пен иықтан сырғып түссін
      const rad = Math.hypot(p.x, p.z), min = p.y > -0.1 ? 0.098 : p.y > -0.17 ? 0.08 : 0.098;
      if (rad < min) { const f = min / (rad || 1e-3); p.x *= f; p.z *= f; }
    }
    for (let i = 0; i < S; i++) { const a = b + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}

function dressGeo() {
  const pr = [[0.035, 1.5], [0.075, 1.475], [0.165, 1.44], [0.172, 1.36], [0.15, 1.2], [0.128, 1.05], [0.15, 0.92], [0.19, 0.7], [0.225, 0.45], [0.265, 0.2], [0.3, 0.02]];
  const g = new THREE.LatheGeometry(pr.reverse().map(p => new THREE.Vector2(p[0], p[1])), 44), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), low = Math.max(0, 1.1 - y);
    const k = 1 + Math.sin(a * 9 + y * 2) * 0.09 * low + Math.sin(a * 5 - y * 3) * 0.07 * low;
    p.setXYZ(i, x * k * (y > 1.2 ? 1.12 : 1), y, z * k * (y > 1 ? 0.72 : 0.85));
    u.setXY(i, a / 6.283 * 2, Math.max(0, Math.min(1, y / 1.5)));
  }
  g.computeVertexNormals();
  return g;
}

function sway(mat, uni, w) {
  mat.onBeforeCompile = s => {
    s.uniforms.uT = uni.t; s.uniforms.uA = uni.a;
    s.vertexShader = 'uniform float uT; uniform float uA;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float k_ = ${w};
      transformed.x += sin(uT*2.3 + position.y*5.0 + uv.x*17.0)*k_*uA;
      transformed.z += cos(uT*1.9 + position.y*4.0 + uv.x*23.0)*k_*uA;`);
  };
  return mat;
}

export class Albasty {
  constructor(M) {
    this.uni = { t: { value: 0 }, a: { value: 1 } };
    const skin = M.skin, dress = sway(M.dress.clone(), this.uni, 'max(0.0, 0.8 - uv.y)*0.06');
    const hair = sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55 }), this.uni, 'uv.y*uv.y*0.05');
    const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; };
    const root = this.root = new THREE.Group(), body = this.body = new THREE.Group(); root.add(body);
    this.dress = mesh(dressGeo(), dress); body.add(this.dress);
    // аяғы: өкшесі алдына қараған
    this.legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * 0.085, 0.78, 0); l.add(mesh(limb(0.045, 0.026, 0.74), skin)); const f = new THREE.SphereGeometry(0.045, 10, 8); f.scale(0.75, 0.5, 2.1); f.translate(0, -0.75, -0.06); l.add(mesh(paint(f, () => [0.3, 0.27, 0.25]), skin)); body.add(l); return l; });
    this.chest = new THREE.Group(); this.chest.position.y = 1.4; body.add(this.chest);
    this.arms = [-1, 1].map(s => {
      const sh = new THREE.Group(); sh.position.set(s * 0.172, 0.005, 0); sh.add(mesh(limb(0.029, 0.021, 0.42), skin));
      const sl = new THREE.CylinderGeometry(0.038, 0.05, 0.24, 14, 3, true); sl.translate(0, -0.1, 0); const su = sl.attributes.uv; for (let i = 0; i < su.count; i++) su.setY(i, su.getY(i) * 0.24); sh.add(mesh(sl, M.dress));
      const cap = new THREE.SphereGeometry(0.041, 12, 8); const cu = cap.attributes.uv; for (let i = 0; i < cu.count; i++) cu.setY(i, 0.95); sh.add(mesh(cap, M.dress));
      const el = new THREE.Group(); el.position.y = -0.42; el.add(mesh(limb(0.024, 0.016, 0.42), skin)); sh.add(el);
      const h = new THREE.Group(); h.position.y = -0.42; h.add(mesh(hand(-s), skin)); el.add(h);
      this.chest.add(sh); return { sh, el, h, s };
    });
    this.neck = new THREE.Group(); this.neck.position.y = 0.05; this.chest.add(this.neck);
    const nk = limb(0.03, 0.04, 0.17); nk.translate(0, 0.17, 0); this.neck.add(mesh(nk, skin));
    this.head = new THREE.Group(); this.head.position.set(0, 0.27, 0.02); this.neck.add(this.head);
    this.head.add(mesh(headGeo(), skin));
    const teeth = [];
    for (const [y, dir, n, z, w] of [[-0.071, -1, 8, 0.076, 0.021], [-0.139, 1, 7, 0.064, 0.017]]) for (let i = 0; i < n; i++) {
      const u = i / (n - 1) * 2 - 1, q = (i * 7) % 5; if (q === 3) continue;
      const t = new THREE.ConeGeometry(0.0021 + q * 0.0002, 0.009 + q * 0.0021, 5); if (dir < 0) t.rotateX(Math.PI); t.rotateZ((q - 2) * 0.09);
      t.translate(u * w, y + dir * 0.004 + (1 - u * u) * -dir * 0.005, z - u * u * 0.012); teeth.push(paint(t, () => [0.3, 0.23, 0.12]));
    }
    this.head.add(mesh(mergeGeometries(teeth), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 })));
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xb9b08c });
    this.eyes = [-1, 1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 10, 8), this.eyeMat); e.position.set(s * 0.032, 0.0125, 0.0745); this.head.add(e); return e; });
    this.head.add(mesh(hairGeo(), hair));
    root.traverse(o => { o.frustumCulled = false; });
    this.phase = 0; this.t = 0; this.twitch = 0; this.nextTw = 2; this.pose = 0; this.tilt = 0; this.tiltT = 0;
    root.visible = false;
  }

  // reach: 0 – жай жүріс, 1 – қолын созып қуу
  animate(dt, speed, reach, look = 0) {
    this.t += dt; this.uni.t.value = this.t;
    this.uni.a.value = 0.7 + Math.min(1.8, speed * 0.5);
    this.pose += (reach - this.pose) * Math.min(1, dt * 5);
    this.phase += dt * (speed * 2.7 + 0.25);
    if (this.t > this.nextTw) { this.twitch = 1; this.tiltT = (Math.random() - 0.5) * (1.1 + reach); this.nextTw = this.t + 0.5 + Math.random() * (reach > 0.5 ? 1 : 3.4); }
    this.twitch *= Math.exp(-dt * 7);
    this.tilt += (this.tiltT - this.tilt) * Math.min(1, dt * 16);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), k = Math.min(1, speed), p = this.pose, j = this.twitch;
    // секірмелі, «үзік» қимыл
    this.body.position.y = -0.03 + Math.abs(s) * 0.035 * k;
    this.body.rotation.set(0.1 + p * 0.27 + j * 0.05, s * 0.07 * k, c * 0.05 * k + j * 0.05);
    this.legs[0].rotation.x = s * 0.5 * k; this.legs[1].rotation.x = -s * 0.5 * k;
    this.chest.rotation.set(0.2 + p * 0.12, -s * 0.1 * k, j * 0.12);
    this.neck.rotation.set(0.22 + p * 0.1, look, 0);
    this.head.rotation.set(-0.42 - p * 0.42 + j * 0.2, 0, this.tilt * 0.6);
    this.head.scale.y = 1 + p * 0.1;
    for (const a of this.arms) {
      const w = a.s * s;
      a.sh.rotation.set(-w * 0.28 * k * (1 - p) - p * (1.62 + w * 0.17) - 0.12, 0, a.s * (0.07 + p * 0.14) + j * 0.1 * a.s);
      a.el.rotation.x = -0.16 - (1 - p) * 0.1 - p * (0.34 + Math.abs(c) * 0.25);
      a.h.rotation.x = p * 0.7 + j * 0.5; a.h.rotation.z = a.s * j * 0.3;
    }
  }
}
