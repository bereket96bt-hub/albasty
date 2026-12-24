// Әженің үйі: бөлмелер, жиһаз, есіктер, соқтығысу және жол іздеу.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './textures.js';

export const H = 2.7;
const T = 0.12; // қабырғаның жарты қалыңдығы

export const ROOMS = [
  { id: 'bed', name: 'Жатын бөлме', x0: 0, x1: 6, z0: 0, z1: 7, wall: 'wBed', floor: 'fWood' },
  { id: 'kit', name: 'Ас үй', x0: 6, x1: 11, z0: 0, z1: 7, wall: 'wKit', floor: 'fTile' },
  { id: 'liv', name: 'Төр бөлме', x0: 11, x1: 17, z0: 0, z1: 7, wall: 'wLiv', floor: 'fWood' },
  { id: 'child', name: 'Бала бөлмесі', x0: 17, x1: 22, z0: 0, z1: 7, wall: 'wChild', floor: 'fWood' },
  { id: 'hall', name: 'Дәліз', x0: 0, x1: 22, z0: 7, z1: 9, wall: 'wHall', floor: 'fWood' },
  { id: 'sto', name: 'Қойма', x0: 0, x1: 4, z0: 9, z1: 16, wall: 'wSto', floor: 'fEarth' },
  { id: 'bath', name: 'Жуынатын бөлме', x0: 4, x1: 8, z0: 9, z1: 16, wall: 'wBath', floor: 'fTile' },
  { id: 'ent', name: 'Ауыз үй', x0: 8, x1: 13, z0: 9, z1: 16, wall: 'wHall', floor: 'fWood' },
  { id: 'gran', name: 'Әженің бөлмесі', x0: 13, x1: 22, z0: 9, z1: 16, wall: 'wGran', floor: 'fWood' },
];
export const roomAt = (x, z) => ROOMS.find(r => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1);

// axis 'x': қабырға x бойымен, c = z. axis 'z': керісінше.
const D = (a, b, o = {}) => ({ a, b, t: 'door', ...o });
const N = (a, b) => ({ a, b, t: 'win' });
const WALLS = [
  { axis: 'x', c: 0, a: 0, b: 22, ops: [N(2.3, 3.7), N(7.7, 9.1), N(13.3, 14.5), N(15.2, 16.4), N(18.8, 20.2)] },
  { axis: 'x', c: 16, a: 0, b: 22, ops: [{ a: 10, b: 11.1, t: 'front' }, N(15, 16.3), N(18.4, 19.7)] },
  { axis: 'z', c: 0, a: 0, b: 16, ops: [N(7.5, 8.5)] },
  { axis: 'z', c: 22, a: 0, b: 16, ops: [N(7.5, 8.5), N(3, 4.3)] },
  { axis: 'x', c: 7, a: 0, b: 22, ops: [D(4.2, 5.2, { s: -1 }), D(8, 9, { s: -1, open: 1 }), D(13.5, 14.6, { s: -1 }), D(18.6, 19.6, { s: -1 })] },
  { axis: 'x', c: 9, a: 0, b: 22, ops: [D(1.4, 2.4, { s: 1 }), D(5.4, 6.4, { s: 1, open: 1 }), { a: 9.6, b: 11.4, t: 'arch' }, D(16, 17, { s: 1 })] },
  { axis: 'z', c: 6, a: 0, b: 7, ops: [D(1.4, 2.4, { s: -1 })] },
  { axis: 'z', c: 11, a: 0, b: 7, ops: [D(4.6, 5.6, { s: 1, open: 1 })] },
  { axis: 'z', c: 17, a: 0, b: 7, ops: [D(1.2, 2.2, { s: 1 })] },
  { axis: 'z', c: 4, a: 9, b: 16, ops: [D(13.6, 14.6, { s: 1 })] },
  { axis: 'z', c: 8, a: 9, b: 16, ops: [] },
  { axis: 'z', c: 13, a: 9, b: 16, ops: [D(12.4, 13.4, { s: 1 })] },
];

export class World {
  constructor(scene, mats, X) {
    this.scene = scene; this.M = mats; this.X = X;
    this.col = []; this.doors = []; this.hides = []; this.portraits = [];
    this.candles = []; this.parts = {}; this.r = rng(99);
    this.build();
    this.flush();
    this.buildNav();
  }

  // ---- геометрия жинау ----
  put(mat, geo, m) {
    if (geo.index) geo = geo.toNonIndexed();
    if (m) geo.applyMatrix4(m);
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    const w = this.M[mat].userData.world;
    if (w) {
      const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
        if (ny > 0.7) u.setXY(i, p.getX(i) / w, p.getZ(i) / w);
        else if (nx > 0.7) u.setXY(i, p.getZ(i) / w, p.getY(i) / w);
        else u.setXY(i, p.getX(i) / w, p.getY(i) / w);
      }
    }
    (this.parts[mat] ||= []).push(geo);
  }

  flush(target = this.scene, store = this.parts) {
    for (const [k, list] of Object.entries(store)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), this.M[k]);
      mesh.castShadow = k !== 'window'; mesh.receiveShadow = true;
      target.add(mesh);
    }
    this.parts = {};
  }

  boxGeo(mat, w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d), t = this.M[mat].userData.tile || 0;
    if (t) {
      const u = g.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let i = 0; i < 24; i++) { const q = s[i >> 2]; u.setXY(i, u.getX(i) * q[0] / t, u.getY(i) * q[1] / t); }
    }
    return g;
  }

  // Жергілікті координаттағы жиһаз құрастырушы: y – төменгі беті
  local(x, z, ry = 0) {
    const base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z), W = this;
    const place = (mat, g, px, py, pz, r = [0, 0, 0]) => {
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(px, py, pz);
      W.put(mat, g, base.clone().multiply(m));
    };
    const L = {
      base,
      box: (mat, w, h, d, px, py, pz, r) => place(mat, W.boxGeo(mat, w, h, d), px, py + h / 2, pz, r),
      cyl: (mat, r0, r1, h, px, py, pz, seg = 12, r) => place(mat, new THREE.CylinderGeometry(r1, r0, h, seg), px, py + h / 2, pz, r),
      ball: (mat, rr, px, py, pz, s = [1, 1, 1]) => { const g = new THREE.SphereGeometry(rr, 14, 10); g.scale(...s); place(mat, g, px, py, pz); },
      plane: (mat, w, h, px, py, pz, r) => place(mat, new THREE.PlaneGeometry(w, h), px, py, pz, r),
      geo: (mat, g, px, py, pz, r) => place(mat, g, px, py, pz, r),
      solid: (w, d, h = 1, px = 0, pz = 0) => {
        const c = new THREE.Vector3(px, 0, pz).applyMatrix4(base), sw = Math.abs(Math.sin(ry)) > 0.7;
        const a = (sw ? d : w) / 2, b = (sw ? w : d) / 2;
        W.col.push({ x0: c.x - a, x1: c.x + a, z0: c.z - b, z1: c.z + b, h, opaque: h > 1.5 });
      },
      at: (px, py, pz) => new THREE.Vector3(px, py, pz).applyMatrix4(base),
    };
    return L;
  }

  // ---- құрылыс ----
  build() {
    for (const r of ROOMS) {
      const w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
      this.put(r.floor, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(cx, 0, cz));
      this.put('ceil', new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2).translate(cx, H, cz));
    }
    // төбе бөренелері
    for (const r of ROOMS) if (r.id !== 'hall') {
      const L = this.local((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
      for (const k of [-0.25, 0.25]) L.box('wood', 0.16, 0.14, r.z1 - r.z0 - 0.2, (r.x1 - r.x0) * k, H - 0.14, 0);
    }
    for (const w of WALLS) this.wall(w);
    this.furnish();
  }

  wall({ axis, c, a, b, ops }) {
    const cuts = new Set([a, b]);
    for (const o of ops) { cuts.add(o.a); cuts.add(o.b); }
    for (const r of ROOMS) for (const v of axis === 'x' ? [r.x0, r.x1] : [r.z0, r.z1]) if (v > a && v < b) cuts.add(v);
    const s = [...cuts].sort((p, q) => p - q);
    for (let i = 0; i < s.length - 1; i++) {
      const p = s[i], q = s[i + 1], mid = (p + q) / 2, o = ops.find(k => mid > k.a && mid < k.b);
      const piece = (y0, y1) => this.piece(axis, c, p, q, y0, y1);
      if (!o) { piece(0, H); this.solidWall(axis, c, p, q); continue; }
      if (o.t === 'win') { piece(0, 0.85); piece(2.1, H); this.solidWall(axis, c, p, q); this.window(axis, c, o); }
      else if (o.t === 'arch') piece(2.25, H);
      else { piece(2.06, H); this.door(axis, c, o); }
    }
  }

  solidWall(axis, c, p, q) {
    this.col.push(axis === 'x'
      ? { x0: p, x1: q, z0: c - T, z1: c + T, h: H, opaque: true, wall: true }
      : { x0: c - T, x1: c + T, z0: p, z1: q, h: H, opaque: true, wall: true });
  }

  piece(axis, c, p, q, y0, y1) {
    const len = q - p, mid = (p + q) / 2, hy = y1 - y0, my = (y0 + y1) / 2;
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(len, hy);
      let room;
      if (axis === 'x') { if (s < 0) g.rotateY(Math.PI); g.translate(mid, my, c + s * T); room = roomAt(mid, c + s * 0.3); }
      else { g.rotateY(s * Math.PI / 2); g.translate(c + s * T, my, mid); room = roomAt(c + s * 0.3, mid); }
      if (room) {
        this.put(room.wall, g);
        if (y0 === 0) { // плинтус
          const L = this.local(0, 0);
          if (axis === 'x') L.box('trimD', len, 0.1, 0.025, mid, 0, c + s * (T + 0.012));
          else L.box('trimD', 0.025, 0.1, len, c + s * (T + 0.012), 0, mid);
        }
      }
    }
    const L = this.local(0, 0), e = 0.002;
    if (axis === 'x') L.box('trim', len, hy - e, T * 2 - e, mid, y0 + e / 2, c); else L.box('trim', T * 2 - e, hy - e, len, c, y0 + e / 2, mid);
  }

  window(axis, c, o) {
    const w = o.b - o.a, mid = (o.a + o.b) / 2, inside = c === 0 ? 1 : -1;
    const ry = axis === 'x' ? (inside > 0 ? 0 : Math.PI) : (inside > 0 ? Math.PI / 2 : -Math.PI / 2);
    const L = axis === 'x' ? this.local(mid, c, ry) : this.local(c, mid, ry);
    L.plane('window', w, 1.25, 0, 1.475, -0.03);
    for (const x of [-w / 2 + 0.03, 0, w / 2 - 0.03]) L.box('trim', 0.06, 1.25, 0.07, x, 0.85, 0);
    for (const y of [0.85, 1.62, 2.04]) L.box('trim', w, 0.06, 0.07, 0, y, 0);
    L.box('trim', w + 0.24, 0.05, 0.3, 0, 0.82, 0.08);
    // пердесі
    L.cyl('wood', 0.015, 0.015, w + 0.6, -(w + 0.6) / 2, 2.24, 0.2, 6, [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(0.44, 1.75, 14, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 44) * 0.035);
      g.computeVertexNormals();
      L.geo('curtain', g, s * (w / 2 + 0.08), 1.36, 0.2);
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.05, 2.1), new THREE.MeshBasicMaterial({ map: this.X.patch, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.position.copy(L.at(0, 0.012, 1.5)); m.rotation.set(-Math.PI / 2, 0, ry);
    m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, ry + Math.PI, 0);
    m.renderOrder = 2;
    this.scene.add(m); (this.patches ||= []).push(m);
  }

  door(axis, c, o) {
    const w = o.b - o.a, front = o.t === 'front', mid = (o.a + o.b) / 2;
    const L = axis === 'x' ? this.local(mid, c) : this.local(c, mid, Math.PI / 2);
    for (const s of [-1, 1]) L.box('trim', 0.07, 2.06, T * 2 + 0.06, s * (w / 2 - 0.01), 0, 0);
    L.box('trim', w + 0.1, 0.07, T * 2 + 0.06, 0, 2.02, 0);
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) L.box('trim', 0.1, 2.12, 0.03, k * (w / 2 + 0.05), 0, s * (T + 0.014));
      L.box('trim', w + 0.2, 0.1, 0.03, 0, 2.06, s * (T + 0.014));
    }
    // есік жақтауы
    const keep = this.parts; this.parts = {};
    const lw = w - 0.12, K = this.local(0, 0), mt = front ? 'wood' : 'woodL';
    K.box(mt, lw, 2, 0.045, lw / 2, 0.01, 0);
    for (const s of [-1, 1]) {
      if (front) {
        for (let i = 0; i < 6; i++) K.box('wood', lw / 6 - 0.012, 1.98, 0.014, (i + 0.5) * lw / 6, 0.02, s * 0.028);
        for (const y of [0.35, 1.55]) K.box('iron', lw * 0.86, 0.07, 0.01, lw * 0.46, y, s * 0.04);
      } else for (const [y, h] of [[0.16, 0.62], [0.94, 0.9]]) {
        K.box('trimD', lw - 0.26, h, 0.008, lw / 2, y, s * 0.024);
        K.box(mt, lw - 0.36, h - 0.1, 0.02, lw / 2, y + 0.05, s * 0.024);
      }
      K.cyl('brass', 0.012, 0.012, 0.06, lw - 0.07, 0.97, s * 0.05, 8, [Math.PI / 2, 0, 0]);
      K.box('brass', 0.12, 0.022, 0.018, lw - 0.11, 0.99, s * 0.08);
    }
    const g = new THREE.Group(); this.flush(g); this.parts = keep;
    let bar = null;
    if (front) {
      bar = new THREE.Mesh(this.boxGeo('iron', w + 0.16, 0.07, 0.05), this.M.iron);
      bar.position.set(mid, 1.12, c - 0.17); bar.castShadow = true; this.scene.add(bar);
    }
    if (axis === 'x') g.position.set(o.a + 0.06, 0, c); else { g.position.set(c, 0, o.b - 0.06); }
    const baseRy = axis === 'x' ? 0 : Math.PI / 2;
    // s бағытына қарай ашылады
    const sign = axis === 'x' ? -(o.s ?? -1) : -(o.s ?? 1);
    this.scene.add(g);
    const cl = axis === 'x' ? { x0: o.a, x1: o.b, z0: c - 0.05, z1: c + 0.05 } : { x0: c - 0.05, x1: c + 0.05, z0: o.a, z1: o.b };
    Object.assign(cl, { h: 2, opaque: true, door: true, off: false });
    this.col.push(cl);
    const d = {
      g, bar, front, axis, col: cl, baseRy, sign, locked: front,
      x: axis === 'x' ? mid : c, z: axis === 'x' ? c : mid,
      open: o.open ? 1 : 0, target: o.open ? 1 : 0, speed: 2.2,
    };
    this.doors.push(d); this.poseDoor(d);
  }
  poseDoor(d) {
    const t = d.open * d.open * (3 - 2 * d.open);
    d.g.rotation.y = d.baseRy + d.sign * t * 1.75;
    d.col.off = d.open > 0.45;
  }
  update(dt) {
    for (const d of this.doors) if (d.open !== d.target) {
      const s = Math.sign(d.target - d.open);
      d.open = THREE.MathUtils.clamp(d.open + s * dt * d.speed, 0, 1);
      if ((s > 0 && d.open >= d.target) || (s < 0 && d.open <= d.target)) d.open = d.target;
      this.poseDoor(d);
    }
  }

  // ---- жиһаз ----
  wardrobe(x, z, ry) {
    const L = this.local(x, z, ry);
    L.box('wood', 1.2, 0.08, 0.62, 0, 0, 0); L.box('wood', 1.24, 0.06, 0.66, 0, 1.96, 0);
    L.box('wood', 0.04, 1.9, 0.6, -0.58, 0.07, 0); L.box('wood', 0.04, 1.9, 0.6, 0.58, 0.07, 0);
    L.box('wood', 1.16, 1.9, 0.03, 0, 0.07, -0.285);
    for (const s of [-1, 1]) {
      L.box('wood', 0.565, 1.86, 0.035, s * 0.29, 0.09, 0.285);
      L.box('woodL', 0.4, 0.66, 0.02, s * 0.29, 0.2, 0.302);
      for (let i = 0; i < 9; i++) L.box('woodL', 0.4, 0.05, 0.02, s * 0.29, 1.05 + i * 0.09, 0.305, [0.5, 0, 0]);
      L.cyl('brass', 0.016, 0.016, 0.03, s * 0.05, 0.95, 0.32, 8, [Math.PI / 2, 0, 0]);
    }
    L.solid(1.22, 0.64, 2);
    const eye = L.at(0, 1.5, 0.34), out = L.at(0, 0, 0.75), f = L.at(0, 0, 1).sub(L.at(0, 0, 0));
    this.hides.push({ eye, out, yaw: Math.atan2(-f.x, -f.z), x: L.at(0, 0, 0.35).x, z: L.at(0, 0, 0.35).z });
  }

  bed(x, z, ry, q = 'quilt') {
    const L = this.local(x, z, ry);
    for (const e of [-1, 1]) {
      const h = e < 0 ? 1.05 : 0.8;
      for (const s of [-1, 1]) { L.cyl('iron', 0.022, 0.022, h, s * 0.44, 0, e * 0.98, 8); L.ball('brass', 0.035, s * 0.44, h + 0.02, e * 0.98); }
      for (const y of [0.42, h - 0.06]) L.cyl('iron', 0.014, 0.014, 0.88, 0, y - 0.44, e * 0.98, 6, [0, 0, Math.PI / 2]);
      for (let i = -3; i <= 3; i++) L.cyl('iron', 0.008, 0.008, h - 0.5, i * 0.12, 0.42, e * 0.98, 5);
    }
    L.box('iron', 0.88, 0.04, 1.94, 0, 0.36, 0);
    L.box('cloth', 0.86, 0.14, 1.9, 0, 0.4, 0);
    L.box(q, 0.92, 0.09, 1.35, 0, 0.5, 0.27); L.box(q, 0.02, 0.26, 1.35, 0.455, 0.3, 0.27); L.box(q, 0.02, 0.2, 1.35, -0.455, 0.36, 0.27);
    L.ball('cloth', 0.3, 0, 0.6, -0.68, [1.15, 0.36, 0.7]);
    L.solid(0.94, 2.02, 0.6);
  }

  table(x, z, ry, w = 1.1, d = 0.7, cloth) {
    const L = this.local(x, z, ry);
    L.box('woodL', w, 0.045, d, 0, 0.71, 0); L.box('wood', w - 0.1, 0.09, d - 0.1, 0, 0.62, 0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) L.box('wood', 0.055, 0.7, 0.055, a * (w / 2 - 0.07), 0, b * (d / 2 - 0.07));
    if (cloth) { L.box(cloth, w + 0.04, 0.008, d + 0.04, 0, 0.756, 0); L.box(cloth, w + 0.04, 0.2, 0.008, 0, 0.56, d / 2 + 0.02); }
    L.solid(w, d, 0.8);
    return L;
  }

  chair(x, z, ry, fallen) {
    const L = this.local(x, z, ry), r = fallen ? 1 : 0;
    const P = (m, w, h, d, px, py, pz) => r ? L.box(m, w, d, h, px, -pz + 0.2 - d / 2, py + h / 2 - 0.45) : L.box(m, w, h, d, px, py, pz);
    P('wood', 0.4, 0.035, 0.4, 0, 0.44, 0);
    for (const a of [-1, 1]) { P('wood', 0.035, 0.44, 0.035, a * 0.17, 0, 0.17); P('wood', 0.035, 0.92, 0.035, a * 0.17, 0, -0.18); }
    for (const y of [0.6, 0.72, 0.84]) P('wood', 0.33, 0.05, 0.02, 0, y, -0.18);
    if (r) L.solid(0.42, 0.85, 0.4); else L.solid(0.4, 0.4, 0.9);
  }

  candle(x, y, z, on = true) {
    const L = this.local(x, z);
    L.cyl('porcelain', 0.055, 0.075, 0.014, 0, y, 0, 14);
    L.cyl('trim', 0.02, 0.018, 0.12, 0, y + 0.012, 0, 10);
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.X.flame, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.scale.set(0.045, 0.09, 1); m.position.set(x, y + 0.175, z); m.visible = on;
    this.scene.add(m);
    this.candles.push({ pos: new THREE.Vector3(x, y + 0.24, z), sprite: m, on, base: 1.5 });
  }

  photo(x, y, z, ry, i) {
    const L = this.local(x, z, ry);
    L.box('wood', 0.36, 0.46, 0.03, 0, y, 0.01);
    const mt = new THREE.MeshStandardMaterial({ map: this.X.portraits[i][0], roughness: 0.35 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.39), mt);
    m.position.copy(L.at(0, y + 0.23, 0.028)); m.rotation.y = ry; m.receiveShadow = true;
    this.scene.add(m); this.portraits.push({ mt, i });
  }
  scarePortraits() { for (const p of this.portraits) { p.mt.map = this.X.portraits[p.i][1]; p.mt.needsUpdate = true; } }

  carpetWall(mat, x, y, z, ry, w, h) { this.local(x, z, ry).plane(mat, w, h, 0, y + h / 2, 0.018); }
  rug(mat, x, z, ry, w, d) { this.local(x, z, ry).box(mat, w, 0.012, d, 0, 0, 0); }

  furnish() {
    const P = Math.PI, r = this.r;
    // -- Жатын бөлме
    this.bed(0.65, 1.25, 0); this.bed(3.4, 1.35, 0, 'quilt2');
    this.carpetWall('carpet', 0.12, 0.85, 1.6, P / 2, 2.3, 1.45);
    this.wardrobe(0.46, 4.9, P / 2);
    this.table(5.45, 5.9, -P / 2, 1.0, 0.6);
    this.chair(4.75, 5.9, -P / 2 + 0.3);
    this.rug('syrmak2', 2.3, 4.4, 0.05, 2.4, 1.6);
    this.photo(0.13, 1.45, 3.6, P / 2, 0);
    { const L = this.local(5.7, 3.7, -P / 2); L.box('wood', 0.9, 0.8, 0.45, 0, 0, 0); for (const y of [0.08, 0.32, 0.56]) { L.box('woodL', 0.8, 0.2, 0.02, 0, y, 0.23); L.ball('brass', 0.02, 0, y + 0.1, 0.25); } L.box('wood', 0.6, 0.8, 0.03, 0, 0.8, -0.2); L.plane('window', 0.52, 0.72, 0, 1.2, -0.18); L.solid(0.92, 0.47, 0.85); }
    // -- Ас үй
    { const L = this.local(6.55, 3.6, P / 2); L.box('enamel', 0.6, 0.86, 0.6, 0, 0, 0); L.box('iron', 0.5, 0.34, 0.01, 0, 0.3, 0.303); L.cyl('iron', 0.012, 0.012, 0.44, 0, 0.45, 0.33, 6, [0, 0, P / 2]); for (const a of [-1, 1]) for (const b of [-1, 1]) L.cyl('iron', 0.09, 0.09, 0.02, a * 0.14, 0.86, b * 0.14); for (let i = 0; i < 4; i++) L.cyl('soot', 0.02, 0.02, 0.03, -0.2 + i * 0.13, 0.75, 0.31, 8, [P / 2, 0, 0]); L.cyl('iron', 0.13, 0.15, 0.2, -0.14, 0.88, -0.14, 16); L.ball('enamel', 0.12, 0.14, 0.99, 0.14); L.solid(0.62, 0.62, 0.9); }
    { const L = this.local(6.55, 4.5, P / 2); L.box('trim', 1.0, 0.84, 0.55, 0, 0, 0); L.box('woodL', 1.04, 0.04, 0.6, 0, 0.84, 0); for (const s of [-1, 1]) { L.box('trimD', 0.44, 0.66, 0.015, s * 0.24, 0.1, 0.28); L.ball('brass', 0.018, s * 0.05, 0.5, 0.3); } L.solid(1.04, 0.6, 0.9); L.cyl('glassJar', 0.05, 0.05, 0.15, 0.3, 0.88, -0.1); L.cyl('glassJar', 0.06, 0.06, 0.19, 0.12, 0.88, -0.14); }
    { const L = this.local(10.5, 1.0, -P / 2); L.box('enamel', 0.68, 1.45, 0.64, 0, 0.06, 0); L.box('enamel', 0.66, 1.41, 0.04, 0, 0.08, 0.34); L.box('iron', 0.03, 0.26, 0.05, -0.27, 0.95, 0.38); L.box('brass', 0.16, 0.05, 0.01, 0.14, 1.32, 0.365); L.solid(0.7, 0.74, 1.4); }
    { const L = this.local(8.4, 0.42, 0); L.box('trim', 1.7, 0.84, 0.55, 0, 0, 0); L.box('enamel', 1.74, 0.04, 0.6, 0, 0.84, 0); L.box('soot', 0.46, 0.012, 0.34, 0.2, 0.875, 0.02); L.cyl('iron', 0.012, 0.012, 0.26, 0.2, 0.88, -0.2, 8); L.cyl('iron', 0.012, 0.012, 0.18, 0.2, 1.05, -0.12, 8, [P / 2, 0, 0]); for (let i = 0; i < 4; i++) L.box('trimD', 0.38, 0.66, 0.015, -0.62 + i * 0.41, 0.1, 0.28); L.solid(1.74, 0.6, 0.9); for (let i = 0; i < 4; i++) L.cyl('porcelain', 0.1, 0.13, 0.015, -0.45, 0.88 + i * 0.018, 0, 16); }
    { const L = this.table(9.2, 3.8, 0, 1.2, 0.8, 'carpet2'); L.cyl('porcelain', 0.03, 0.06, 0.06, -0.3, 0.765, 0.1, 14); L.cyl('porcelain', 0.03, 0.06, 0.06, 0.1, 0.765, -0.2, 14); L.ball('brass', 0.12, 0.35, 0.93, 0, [1, 1.3, 1]); L.cyl('brass', 0.08, 0.04, 0.08, 0.35, 0.765, 0, 14); L.cyl('brass', 0.03, 0.05, 0.08, 0.35, 1.07, 0, 14); }
    this.chair(9.2, 4.6, P); this.chair(8.25, 3.8, P / 2); this.chair(10.2, 4.35, 0.4, true);
    this.candle(9.0, 0.765, 3.75);
    { const L = this.local(6.32, 2.55, P / 2); L.box('trim', 0.8, 0.6, 0.3, 0, 1.45, 0); L.box('trimD', 0.36, 0.52, 0.015, -0.19, 1.49, 0.155); }
    // -- Төр бөлме
    this.pesh(12.0, 0.72);
    { const L = this.local(14, 4, 0); L.cyl('wood', 0.62, 0.62, 0.05, 0, 0.3, 0, 28); for (let i = 0; i < 4; i++) L.cyl('wood', 0.03, 0.035, 0.3, Math.cos(i * 1.57 + 0.78) * 0.4, 0, Math.sin(i * 1.57 + 0.78) * 0.4, 8); L.cyl('red', 0.58, 0.58, 0.006, 0, 0.35, 0, 28); for (let i = 0; i < 5; i++) { L.cyl('porcelain', 0.025, 0.055, 0.05, Math.cos(i * 1.25) * 0.38, 0.356, Math.sin(i * 1.25) * 0.38, 14); } L.cyl('porcelain', 0.1, 0.15, 0.05, 0, 0.356, 0, 18); L.solid(1.15, 1.15, 0.4); }
    this.rug('syrmak', 14, 4, 0, 3.6, 2.7);
    { const L = this.local(14, 4, 0); L.box('quilt', 1.7, 0.05, 0.62, 0, 0.012, -1.0); L.box('quilt2', 0.62, 0.05, 1.5, 1.05, 0.012, 0.1); L.box('quilt', 0.62, 0.05, 1.5, -1.05, 0.012, 0.1); L.ball('quilt2', 0.2, 1.05, 0.14, -0.5, [1, 0.5, 1.4]); }
    this.carpetWall('carpet', 16.88, 0.75, 4.4, -P / 2, 2.7, 1.65);
    this.sandyq(16.55, 5.95, -P / 2);
    { const L = this.local(13.0, 0.12, 0); const s = new THREE.Shape(); s.moveTo(0, 0.42); s.bezierCurveTo(-0.05, 0.3, -0.14, 0.2, -0.13, 0.08); s.bezierCurveTo(-0.11, -0.04, 0.11, -0.04, 0.13, 0.08); s.bezierCurveTo(0.14, 0.2, 0.05, 0.3, 0, 0.42); L.geo('woodL', new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }), 0, 1.05, 0.02, [0, 0, 0.12]); L.box('wood', 0.03, 0.62, 0.025, -0.08, 1.42, 0.05, [0, 0, 0.12]); L.box('wood', 0.05, 0.12, 0.03, -0.125, 2.0, 0.05, [0, 0, 0.12]); }
    { // теледидар
      const L = this.local(16.45, 0.62, -P / 4); L.box('wood', 0.9, 0.5, 0.45, 0, 0, 0); L.box('wood', 0.78, 0.56, 0.42, 0, 0.5, 0); L.box('soot', 0.56, 0.44, 0.02, -0.08, 0.56, 0.205); L.cyl('iron', 0.025, 0.025, 0.03, 0.31, 0.9, 0.22, 10, [P / 2, 0, 0]); L.cyl('iron', 0.006, 0.004, 0.55, -0.1, 1.05, 0, 5, [0, 0, 0.5]); L.cyl('iron', 0.006, 0.004, 0.55, 0.1, 1.05, 0, 5, [0, 0, -0.5]);
      this.col.push({ x0: 16.0, x1: 16.9, z0: 0.12, z1: 1.05, h: 1, opaque: false });
      this.X.tv.repeat.set(1, 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.38), new THREE.MeshBasicMaterial({ map: this.X.tv, color: 0x000000 }));
      m.position.copy(L.at(-0.08, 0.78, 0.219)); m.rotation.y = -P / 4; this.scene.add(m);
      this.tv = { mesh: m, on: false, pos: L.at(-0.08, 0.85, 0.7) };
    }
    this.photo(15, 1.5, 6.87, P, 1);
    // -- Бала бөлмесі
    this.bed(21.4, 1.3, 0, 'quilt2');
    this.wardrobe(17.46, 5.0, P / 2);
    this.rug('syrmak2', 19.6, 3.9, 0.1, 2.2, 1.5);
    this.besik(19.5, 3.6);
    { const L = this.local(21.5, 6.1, -P / 2); L.box('woodL', 0.9, 0.4, 0.5, 0, 0, 0); L.box('red', 0.92, 0.04, 0.52, 0, 0.4, 0); L.solid(0.92, 0.52, 0.5); L.ball('red', 0.11, 0.3, 0.55, 0.05); L.box('woodL', 0.1, 0.1, 0.1, -0.2, 0.44, 0.1, [0, 0.4, 0]); L.box('quilt', 0.1, 0.1, 0.1, -0.05, 0.44, -0.08, [0, 1, 0]); }
    { const L = this.local(17.9, 3.0, 0.7); L.ball('sack', 0.1, 0, 0.12, 0, [1, 1.15, 0.85]); L.ball('sack', 0.085, 0, 0.29, 0); L.ball('sack', 0.03, -0.065, 0.36, 0); L.ball('sack', 0.03, 0.065, 0.36, 0); for (const s of [-1, 1]) { L.ball('sack', 0.045, s * 0.08, 0.05, 0.1, [1, 1, 1.6]); L.ball('sack', 0.035, s * 0.12, 0.17, 0.02, [1, 1.7, 1]); L.ball('soot', 0.012, s * 0.03, 0.31, 0.08); } }
    { const L = this.local(19.5, 0.35, 0); L.box('woodL', 1.3, 0.04, 0.42, 0, 0.62, 0); for (const s of [-1, 1]) L.box('wood', 0.04, 0.62, 0.4, s * 0.6, 0, 0); L.solid(1.3, 0.44, 0.7); }
    // -- Дәліз
    this.rug('carpet2', 5.2, 8, 0, 4.6, 0.95); this.rug('carpet', 14.6, 8, 0, 4.6, 0.95);
    this.photo(3.2, 1.4, 7.13, 0, 1); this.photo(6.9, 1.4, 7.13, 0, 2); this.photo(12.2, 1.4, 7.13, 0, 3); this.photo(16.3, 1.4, 7.13, 0, 0);
    { const L = this.local(12.35, 8.7, P); L.box('wood', 0.7, 0.72, 0.3, 0, 0, 0); L.box('woodL', 0.58, 0.56, 0.02, 0, 0.08, 0.155); L.solid(0.72, 0.32, 0.75); }
    this.candle(12.2, 0.72, 8.7);
    { const L = this.local(7.6, 8.87, P); L.box('wood', 0.42, 1.0, 0.16, 0, 1.0, 0.08); L.plane('clock', 0.32, 0.32, 0, 1.76, 0.165); L.cyl('brass', 0.05, 0.05, 0.012, 0, 1.25, 0.165, 14, [P / 2, 0, 0]); L.box('brass', 0.01, 0.28, 0.01, 0, 1.28, 0.165); }
    { const L = this.local(21.3, 8.65, P); L.box('sack', 0.5, 0.36, 0.4, 0, 0, 0); L.solid(0.5, 0.4, 0.4); }
    // -- Қойма
    this.wardrobe(0.46, 15.0, P / 2);
    { const L = this.local(0.35, 12.3, P / 2); for (const y of [0.1, 0.65, 1.2, 1.75]) L.box('woodL', 2.2, 0.035, 0.42, 0, y, 0); for (const s of [-1, 1]) for (const d of [-0.18, 0.18]) L.box('wood', 0.05, 1.95, 0.05, s * 1.08, 0, d); for (const y of [0.14, 0.69, 1.24]) for (let i = 0; i < 8; i++) if (r() > 0.35) { const h = 0.14 + r() * 0.12; L.cyl('glassJar', 0.05, 0.05, h, -0.95 + i * 0.27, y, (r() - 0.5) * 0.16); L.cyl('trim', 0.052, 0.052, 0.012, -0.95 + i * 0.27, y + h, 0, 10); } L.solid(2.25, 0.46, 1.95); }
    { const L = this.local(3.2, 15.2, 0); L.ball('sack', 0.34, 0, 0.3, 0, [1, 1.05, 0.85]); L.ball('sack', 0.32, -0.62, 0.27, 0.1, [1.1, 0.95, 0.9]); L.ball('sack', 0.3, -0.3, 0.66, 0, [1.25, 0.6, 0.9]); L.solid(1.3, 0.8, 0.9, -0.3, 0); }
    { const L = this.local(3.4, 10.4, 0); L.cyl('wood', 0.26, 0.26, 0.8, 0, 0, 0, 16); L.cyl('iron', 0.275, 0.275, 0.04, 0, 0.18, 0, 16); L.cyl('iron', 0.275, 0.275, 0.04, 0, 0.58, 0, 16); L.solid(0.54, 0.54, 0.85); }
    { const L = this.local(3.3, 11.5, 0); L.box('woodL', 0.6, 0.36, 0.5, 0, 0, 0); L.box('woodL', 0.5, 0.32, 0.45, 0.04, 0.36, 0, [0, 0.3, 0]); L.solid(0.62, 0.55, 0.7); L.cyl('wood', 0.015, 0.015, 1.4, 0.45, 0, 0.5, 6, [-0.2, 0, 0.1]); L.box('iron', 0.2, 0.24, 0.02, 0.36, 0.02, 0.66, [-0.2, 0, 0.1]); }
    // -- Жуынатын бөлме
    { const L = this.local(4.62, 11.4, P / 2); L.box('enamel', 1.6, 0.5, 0.06, 0, 0.1, 0.33); L.box('enamel', 1.6, 0.5, 0.06, 0, 0.1, -0.33); for (const s of [-1, 1]) L.box('enamel', 0.06, 0.5, 0.7, s * 0.8, 0.1, 0); L.box('soot', 1.55, 0.02, 0.62, 0, 0.46, 0); L.box('iron', 1.5, 0.1, 0.6, 0, 0, 0); L.solid(1.68, 0.74, 0.65); const g = new THREE.PlaneGeometry(0.9, 1.7, 20, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 30) * 0.04); g.computeVertexNormals(); L.geo('cloth', g, 0.42, 1.25, 0.42); L.cyl('iron', 0.012, 0.012, 1.8, 0, 1.2, 0.42, 6, [0, 0, P / 2]); }
    { const L = this.local(7.66, 11.0, -P / 2); L.box('enamel', 0.55, 0.16, 0.42, 0, 0.7, 0); L.box('soot', 0.42, 0.01, 0.3, 0, 0.855, 0.02); L.cyl('enamel', 0.09, 0.07, 0.7, 0, 0, -0.04, 12); L.cyl('iron', 0.012, 0.012, 0.2, 0, 0.86, -0.14, 8); L.box('iron', 0.55, 0.75, 0.02, 0, 1.2, -0.2); L.plane('window', 0.49, 0.69, 0, 1.575, -0.187); L.solid(0.56, 0.46, 0.9); }
    { const L = this.local(7.55, 15.4, -P / 2); L.box('enamel', 0.62, 0.82, 0.6, 0, 0, 0); L.cyl('iron', 0.19, 0.19, 0.02, 0, 0.44, 0.3, 20, [P / 2, 0, 0]); L.cyl('soot', 0.15, 0.15, 0.025, 0, 0.44, 0.305, 20, [P / 2, 0, 0]); L.solid(0.64, 0.62, 0.85); }
    { const L = this.local(5.2, 15.55, 0); L.cyl('iron', 0.24, 0.3, 0.32, 0, 0, 0, 18); L.cyl('soot', 0.28, 0.28, 0.01, 0, 0.29, 0, 18); L.solid(0.6, 0.55, 0.4); }
    // -- Ауыз үй
    { const L = this.local(8.3, 14.0, P / 2); L.box('wood', 1.7, 0.16, 0.04, 0, 1.62, -0.15); for (let i = 0; i < 6; i++) L.cyl('brass', 0.01, 0.01, 0.09, -0.7 + i * 0.28, 1.68, -0.1, 6, [P / 2, 0, 0]); const coat = (x, m, w, h) => { L.box(m, w, h, 0.13, x, 1.66 - h, -0.05); L.box(m, 0.1, h * 0.72, 0.1, x - w / 2 - 0.03, 1.6 - h * 0.74, -0.05, [0, 0, -0.08]); L.box(m, 0.1, h * 0.72, 0.1, x + w / 2 + 0.03, 1.6 - h * 0.74, -0.05, [0, 0, 0.08]); }; coat(-0.55, 'coat', 0.4, 1.05); coat(0.28, 'sack', 0.42, 0.9); L.ball('coat', 0.14, -0.55, 1.78, -0.04, [1, 0.7, 1]); L.box('woodL', 1.6, 0.05, 0.34, 0, 0.42, 0.04); for (const s of [-1, 1]) L.box('wood', 0.06, 0.42, 0.3, s * 0.7, 0, 0.04); L.solid(1.7, 0.45, 0.6); for (const x of [-0.4, -0.26, 0.2, 0.36]) { L.box('coat', 0.09, 0.07, 0.24, x, 0, 0.36); L.box('coat', 0.09, 0.2, 0.1, x, 0.05, 0.28); } }
    { const L = this.local(12.6, 11.2, -P / 2); L.box('wood', 0.9, 0.78, 0.4, 0, 0, 0); L.box('woodL', 0.96, 0.03, 0.44, 0, 0.78, 0); for (const s of [-1, 1]) L.box('woodL', 0.38, 0.6, 0.02, s * 0.21, 0.09, 0.205); L.solid(0.96, 0.44, 0.82); }
    this.candle(12.62, 0.81, 11.5);
    this.rug('syrmak', 10.5, 14.2, P / 2, 2.0, 1.35);
    this.carpetWall('carpet2', 12.88, 0.8, 14.7, -P / 2, 1.9, 1.2);
    // -- Әженің бөлмесі
    this.bed(21.3, 10.5, 0); this.carpetWall('carpet', 21.88, 0.85, 10.8, -P / 2, 2.3, 1.45);
    this.wardrobe(18.9, 9.46, 0);
    this.sandyq(14.6, 15.5, P, true);
    this.rug('syrmak', 17.6, 12.6, 0, 3.4, 2.5);
    { const L = this.table(20.2, 15.45, P, 1.0, 0.5); L.box('soot', 0.4, 0.05, 0.16, 0, 0.76, 0); L.box('soot', 0.1, 0.2, 0.1, -0.15, 0.8, 0); L.box('soot', 0.4, 0.09, 0.1, 0, 0.98, 0); L.cyl('iron', 0.07, 0.07, 0.03, 0.23, 0.98, 0, 14, [0, 0, P / 2]); L.box('iron', 0.5, 0.02, 0.3, 0, 0.12, 0); }
    this.chair(20.0, 14.7, 0.2);
    { const L = this.table(13.55, 10.6, P / 2, 1.1, 0.55, 'cloth'); L.box('wood', 0.2, 0.26, 0.02, -0.3, 0.77, -0.1, [-0.15, 0, 0]); }
    this.candle(13.55, 0.77, 10.4);
    this.photo(13.13, 1.4, 11.5, P / 2, 2); this.photo(17.6, 1.45, 15.87, P, 0);
    this.chair(17.4, 12.4, 2.4);
  }

  pesh(x, z) {
    const L = this.local(x, z);
    L.box('lime', 1.5, 1.15, 1.1, 0, 0, 0); L.box('lime', 1.56, 0.07, 1.16, 0, 1.15, 0);
    L.box('lime', 0.95, H - 1.22, 0.62, -0.2, 1.22, -0.2);
    L.box('iron', 0.62, 0.5, 0.03, 0, 0.3, 0.55); L.box('soot', 0.46, 0.36, 0.05, 0, 0.36, 0.55); L.box('iron', 0.5, 0.14, 0.03, 0, 0.1, 0.55);
    L.box('iron', 0.7, 0.03, 0.5, 0, 0.0, 0.8);
    L.cyl('iron', 0.17, 0.17, 0.015, 0.45, 1.22, 0.25, 20);
    for (let i = 0; i < 5; i++) L.cyl('woodL', 0.045, 0.05, 0.42, 0.95 + (i % 3) * 0.1, 0.05 + (i > 2 ? 0.09 : 0) - 0.21 + 0.21, 0.3, 8, [P2, 0, 0]);
    L.solid(1.56, 1.16, 2.4);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.X.flame, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    f.scale.set(0.5, 0.55, 1); f.position.copy(L.at(0, 0.58, 0.62)); f.visible = false; this.scene.add(f);
    this.stove = { x, z: z + 0.6, pos: L.at(0, 0.7, 1.0), flame: f, lit: false };
  }

  sandyq(x, z, ry, pile) {
    const L = this.local(x, z, ry);
    L.box('red', 1.2, 0.52, 0.56, 0, 0.06, 0); L.box('wood', 1.24, 0.06, 0.6, 0, 0.58, 0); L.box('wood', 1.24, 0.06, 0.6, 0, 0, 0);
    for (const k of [-0.45, 0, 0.45]) L.box('brass', 0.06, 0.52, 0.01, k, 0.06, 0.285);
    for (const y of [0.12, 0.48]) L.box('brass', 1.2, 0.035, 0.01, 0, y, 0.285);
    L.box('iron', 0.12, 0.14, 0.03, 0, 0.42, 0.29);
    if (pile) for (let i = 0; i < 7; i++) L.box(i % 2 ? 'quilt' : 'quilt2', 1.08 - i * 0.02, 0.1, 0.5, (i % 3 - 1) * 0.02, 0.64 + i * 0.105, 0);
    L.solid(1.26, 0.62, pile ? 1.4 : 0.7);
  }

  besik(x, z) {
    const keep = this.parts; this.parts = {};
    const K = this.local(0, 0);
    for (const s of [-1, 1]) {
      const g = new THREE.TorusGeometry(0.34, 0.022, 6, 14, Math.PI); g.rotateZ(Math.PI);
      K.geo('red', g, 0, 0.36, s * 0.4);
      for (const k of [-1, 1]) K.cyl('red', 0.022, 0.022, 0.5, k * 0.27, 0.12, s * 0.4, 8);
      const a = new THREE.TorusGeometry(0.27, 0.02, 6, 14, Math.PI); K.geo('red', a, 0, 0.62, s * 0.4);
    }
    K.cyl('red', 0.022, 0.022, 0.95, 0, 0.42, 0, 8, [Math.PI / 2, 0, 0]);
    for (const k of [-1, 1]) K.cyl('red', 0.018, 0.018, 0.82, k * 0.27, -0.03, 0, 8, [Math.PI / 2, 0, 0]);
    K.box('woodL', 0.5, 0.03, 0.8, 0, 0.3, 0); K.ball('quilt', 0.24, 0, 0.4, 0, [0.9, 0.45, 1.5]);
    const g = new THREE.CylinderGeometry(0.29, 0.29, 0.42, 16, 1, true, -Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2 * 0);
    K.geo('quilt2', g, 0, 0.62, -0.2);
    const o = new THREE.Group(); this.flush(o); this.parts = keep;
    o.position.set(x, 0, z); o.rotation.y = 0.5; this.scene.add(o);
    this.M.quilt2.side = THREE.DoubleSide;
    this.col.push({ x0: x - 0.42, x1: x + 0.42, z0: z - 0.45, z1: z + 0.45, h: 0.9, opaque: false });
    this.cradle = { g: o, amp: 0, target: 0, x, z };
  }

  // ---- соқтығысу ----
  collide(p, r) {
    for (let k = 0; k < 2; k++) for (const c of this.col) {
      if (c.off) continue;
      const nx = Math.max(c.x0, Math.min(p.x, c.x1)), nz = Math.max(c.z0, Math.min(p.z, c.z1));
      const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), m = (r - d) / d; p.x += dx * m; p.z += dz * m; }
      else {
        const o = [p.x - c.x0 + r, c.x1 - p.x + r, p.z - c.z0 + r, c.z1 - p.z + r], i = o.indexOf(Math.min(...o));
        if (i === 0) p.x -= o[0]; else if (i === 1) p.x += o[1]; else if (i === 2) p.z -= o[2]; else p.z += o[3];
      }
    }
  }

  // Екі нүкте арасы көріне ме
  los(ax, az, bx, bz, doors = true) {
    const dx = bx - ax, dz = bz - az;
    for (const c of this.col) {
      if (!c.opaque || c.off || (c.door && !doors)) continue;
      let t0 = 0, t1 = 1, hit = true;
      for (const [o, d, lo, hi] of [[ax, dx, c.x0, c.x1], [az, dz, c.z0, c.z1]]) {
        if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { hit = false; break; } continue; }
        let a = (lo - o) / d, b = (hi - o) / d; if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { hit = false; break; }
      }
      if (hit && t1 > 0.001 && t0 < 0.985) return false;
    }
    return true;
  }

  // ---- жол іздеу (A*) ----
  buildNav() {
    const S = this.S = 0.25, W = this.W = 88, N = this.N = 64, R = 0.24;
    this.grid = new Uint8Array(W * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) {
      const x = (i + 0.5) * S, z = (j + 0.5) * S;
      this.grid[j * W + i] = this.col.some(c => !c.door && x > c.x0 - R && x < c.x1 + R && z > c.z0 - R && z < c.z1 + R) ? 0 : 1;
    }
    for (const d of this.doors) if (d.front) for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) if ((j + 0.5) * S > 15.75) this.grid[j * W + i] = 0;
    // бастан қол жетпейтін ұяшықтарды өшіру
    const seen = new Uint8Array(W * N), st = [this.cell(10.5, 13)]; seen[st[0]] = 1;
    while (st.length) { const k = st.pop(), i = k % W; for (const n of [k - 1, k + 1, k - W, k + W]) { if (n < 0 || n >= W * N || seen[n] || !this.grid[n] || Math.abs((n % W) - i) > 1) continue; seen[n] = 1; st.push(n); } }
    this.grid = seen;
    this.gs = new Float32Array(W * N); this.from = new Int32Array(W * N); this.mark = new Int32Array(W * N); this.stamp = 0;
  }
  cell(x, z) { return Math.max(0, Math.min(63, z / 0.25 | 0)) * 88 + Math.max(0, Math.min(87, x / 0.25 | 0)); }
  free(x, z) {
    const c = this.cell(x, z); if (this.grid[c]) return c;
    let best = -1, bd = 1e9; const ci = c % this.W, cj = c / this.W | 0;
    for (let r = 1; r < 14 && best < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const a = ci + i, b = cj + j; if (a < 0 || b < 0 || a >= this.W || b >= this.N) continue;
      if (this.grid[b * this.W + a] && i * i + j * j < bd) { bd = i * i + j * j; best = b * this.W + a; }
    }
    return best;
  }
  path(ax, az, bx, bz) {
    const s = this.free(ax, az), e = this.free(bx, bz), W = this.W; if (s < 0 || e < 0) return null;
    const ei = e % W, ej = e / W | 0, st = ++this.stamp, heap = [], F = new Map();
    const h = k => { const a = Math.abs(k % W - ei), b = Math.abs((k / W | 0) - ej); return Math.max(a, b) + 0.414 * Math.min(a, b); };
    const push = (k, f) => { F.set(k, f); heap.push(k); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (F.get(heap[p]) <= F.get(heap[i])) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i, a = 2 * i + 1; if (a < heap.length && F.get(heap[a]) < F.get(heap[m])) m = a; a++; if (a < heap.length && F.get(heap[a]) < F.get(heap[m])) m = a; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    const done = new Set();
    this.gs[s] = 0; this.mark[s] = st; this.from[s] = -1; push(s, h(s));
    while (heap.length) {
      const k = pop(); if (k === e) break; if (done.has(k)) continue; done.add(k);
      const i = k % W;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const n = k + dx + dz * W; if (n < 0 || n >= this.grid.length || !this.grid[n] || Math.abs(n % W - i) > 1) continue;
        if (dx && dz && (!this.grid[k + dx] || !this.grid[k + dz * W])) continue;
        const g = this.gs[k] + (dx && dz ? 1.414 : 1);
        if (this.mark[n] === st && g >= this.gs[n]) continue;
        this.mark[n] = st; this.gs[n] = g; this.from[n] = k; push(n, g + h(n));
      }
    }
    if (this.mark[e] !== st) return null;
    const raw = []; for (let k = e; k >= 0; k = this.from[k]) raw.push([(k % W + 0.5) * 0.25, ((k / W | 0) + 0.5) * 0.25]);
    raw.reverse();
    const out = [raw[0]]; let i = 0;
    while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 40); while (j > i + 1 && !this.straight(raw[i], raw[j])) j--; out.push(raw[j]); i = j; }
    out.len = this.gs[e] * 0.25;
    return out;
  }
  straight(a, b) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1);
    for (let i = 1; i < n; i++) if (!this.grid[this.cell(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)]) return false;
    return true;
  }
}
const P2 = Math.PI / 2;
