// Барлық текстура осы жерде кодпен салынады: сырттан сурет жүктелмейді.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

function tex(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Ұсақ түйіршік
function grain(g, w, h, amt, r) {
  const d = g.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const n = (r() - 0.5) * amt;
    p[i] += n; p[i + 1] += n; p[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
}

// Дақтар
function stains(g, w, h, n, col, r, max = 0.25, amax = 0.12) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = (0.03 + r() * max) * w, a = r() * amax;
    for (const dx of [-w, 0, w]) {
      const k = g.createRadialGradient(x + dx, y, 0, x + dx, y, s);
      k.addColorStop(0, `rgba(${col},${a})`);
      k.addColorStop(0.7, `rgba(${col},${a * 0.6})`);
      k.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = k;
      g.fillRect(x + dx - s, y - s, s * 2, s * 2);
    }
  }
}

// Су аққан ізі
function drips(g, w, h, n, col, r) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, len = h * (0.15 + r() * 0.5), y = r() * h * 0.25, wd = 2 + r() * 9;
    const k = g.createLinearGradient(0, y, 0, y + len);
    const a = 0.05 + r() * 0.16;
    k.addColorStop(0, `rgba(${col},${a})`);
    k.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = k;
    g.fillRect(x, y, wd, len);
  }
}

function cracks(g, w, h, n, r, col = 'rgba(20,14,10,.55)') {
  g.strokeStyle = col;
  for (let i = 0; i < n; i++) {
    let x = r() * w, y = r() * h, a = r() * 6.28;
    g.lineWidth = 0.6 + r() * 1.4;
    g.beginPath(); g.moveTo(x, y);
    const s = 8 + r() * 22;
    for (let j = 0; j < s; j++) {
      a += (r() - 0.5) * 0.9;
      x += Math.cos(a) * 7; y += Math.sin(a) * 7;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

// Қабырғаның едені мен төбесіндегі кір
function wallGrime(g, w, h, r, k = 1) {
  let q = g.createLinearGradient(0, h, 0, h * 0.68);
  q.addColorStop(0, `rgba(12,8,5,${0.75 * k})`);
  q.addColorStop(0.25, `rgba(14,10,6,${0.32 * k})`);
  q.addColorStop(1, 'rgba(14,10,6,0)');
  g.fillStyle = q; g.fillRect(0, 0, w, h);
  q = g.createLinearGradient(0, 0, 0, h * 0.2);
  q.addColorStop(0, `rgba(10,8,6,${0.6 * k})`);
  q.addColorStop(1, 'rgba(10,8,6,0)');
  g.fillStyle = q; g.fillRect(0, 0, w, h);
  drips(g, w, h, 26, '40,26,12', r);
  stains(g, w, h, 16, '38,26,14', r, 0.2, 0.22);
}

// Қошқар мүйіз: қосарланған шиыршық
export function horn(g, x, y, s, rot = 0) {
  g.save();
  g.translate(x, y); g.rotate(rot);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = s * 0.17;
  g.beginPath(); g.moveTo(0, s * 0.75); g.lineTo(0, -s * 0.1); g.stroke();
  for (const f of [-1, 1]) {
    g.beginPath(); g.moveTo(0, s * 0.05);
    for (let i = 0; i <= 34; i++) {
      const t = i / 34, a = -Math.PI * 0.95 + t * Math.PI * 1.95;
      const rr = s * (0.46 - t * 0.29);
      g.lineTo(f * (s * 0.44 + Math.cos(a) * rr), -s * 0.12 + Math.sin(a) * rr);
    }
    g.stroke();
  }
  g.restore();
}

function rhomb(g, x, y, a, b) {
  g.beginPath();
  g.moveTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.lineTo(x - a, y); g.closePath();
}

function wallpaper(base, a, b, seed, motif) {
  const w = 768, h = 768, r = rng(seed), [c, g] = cv(w, h);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const n = 8, s = w / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = a; g.globalAlpha = 0.35;
    g.fillRect(i * s, 0, s * 0.5, h);
    g.globalAlpha = 0.6;
    g.fillRect(i * s + s * 0.53, 0, 2, h); g.fillRect(i * s + s * 0.96, 0, 2, h);
  }
  g.globalAlpha = 0.55; g.strokeStyle = b; g.fillStyle = b;
  for (let i = 0; i < n; i++) for (let j = 0; j < 9; j++) {
    const x = i * s + s * 0.25, y = j * (h / 8) + (i % 2) * (h / 16);
    if (motif === 'horn') horn(g, x, y, s * 0.27);
    else {
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.ellipse(x + Math.cos(k * 1.257) * 9, y + Math.sin(k * 1.257) * 9, 8, 4.5, k * 1.257, 0, 7);
        g.fill();
      }
      g.fillRect(x - 1, y + 12, 2, 24);
    }
  }
  g.globalAlpha = 1;
  // жыртылған жерлер
  for (let i = 0; i < 5; i++) {
    const x = r() * w, y = r() * h * 0.8;
    g.fillStyle = '#6d6252';
    g.beginPath(); g.moveTo(x, y);
    const len = 60 + r() * 130, wd = 14 + r() * 34;
    for (let k = 0; k <= 8; k++) g.lineTo(x + wd * (0.6 + r() * 0.5), y + (k / 8) * len);
    for (let k = 8; k >= 0; k--) g.lineTo(x - wd * r() * 0.4, y + (k / 8) * len);
    g.fill();
  }
  wallGrime(g, w, h, r);
  grain(g, w, h, 22, r);
  return tex(c);
}

function paintedWall(low, up, seed, line = '#4a2018') {
  const w = 768, h = 768, r = rng(seed), [c, g] = cv(w, h), m = h * 0.46;
  g.fillStyle = up; g.fillRect(0, 0, w, m);
  g.fillStyle = low; g.fillRect(0, m, w, h - m);
  g.fillStyle = line; g.fillRect(0, m - 5, w, 9);
  // қабыршақтанған бояу
  for (let i = 0; i < 26; i++) {
    const x = r() * w, y = r() * h, s = 6 + r() * 34;
    g.fillStyle = r() > 0.5 ? '#8b8069' : '#5b4c3a';
    g.beginPath();
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * 6.28, q = s * (0.5 + r() * 0.6);
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 1.3);
    }
    g.fill();
  }
  cracks(g, w, h, 9, r);
  wallGrime(g, w, h, r);
  grain(g, w, h, 20, r);
  return tex(c);
}

function clayWall(seed) {
  const w = 512, h = 512, r = rng(seed), [c, g] = cv(w, h);
  g.fillStyle = '#6f573d'; g.fillRect(0, 0, w, h);
  stains(g, w, h, 40, '110,88,60', r, 0.2, 0.4);
  g.strokeStyle = 'rgba(170,140,88,.5)';
  for (let i = 0; i < 420; i++) {
    const x = r() * w, y = r() * h, a = r() * 6.28, l = 5 + r() * 15;
    g.lineWidth = 0.6 + r();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  cracks(g, w, h, 16, r);
  wallGrime(g, w, h, r);
  grain(g, w, h, 34, r);
  return tex(c);
}

function tiles(a, b, n, seed, wall) {
  const w = 512, h = 512, r = rng(seed), [c, g] = cv(w, h), s = w / n;
  g.fillStyle = '#2c2a25'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (r() < 0.025) continue;
    g.fillStyle = (i + j) % 2 && b ? b : a;
    g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
    g.fillStyle = `rgba(20,16,10,${r() * 0.28})`;
    g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
  }
  cracks(g, w, h, 12, r);
  if (wall) wallGrime(g, w, h, r); else stains(g, w, h, 26, '30,20,10', r, 0.24, 0.3);
  grain(g, w, h, 18, r);
  return tex(c);
}

function planks(col, seed, { n = 6, worn = 1 } = {}) {
  const w = 768, h = 768, r = rng(seed), [c, g] = cv(w, h), [c2, g2] = cv(w, h), s = w / n;
  g2.fillStyle = '#999'; g2.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = col; g.fillRect(i * s, 0, s, h);
    g.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '255,210,160'},${r() * 0.13})`;
    g.fillRect(i * s, 0, s, h);
    for (let k = 0; k < 46; k++) {
      const x = i * s + r() * s, wob = r() * 6;
      g.strokeStyle = `rgba(20,8,4,${0.05 + r() * 0.18})`;
      g.lineWidth = 0.6 + r() * 1.6;
      g.beginPath();
      for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y / 90 + wob) * 3, y);
      g.stroke();
    }
    g.fillStyle = '#070403'; g.fillRect(i * s - 2, 0, 4, h);
    g2.fillStyle = '#111'; g2.fillRect(i * s - 3, 0, 6, h);
    const y = r() * h;
    g.fillStyle = '#070403'; g.fillRect(i * s, y, s, 3);
    g2.fillStyle = '#111'; g2.fillRect(i * s, y, s, 4);
    g.fillStyle = '#1c1714';
    for (const q of [0.2, 0.8]) { g.beginPath(); g.arc(i * s + s * q, y + 12, 3, 0, 7); g.fill(); }
  }
  if (worn) {
    stains(g, w, h, 22, '120,96,70', r, 0.2, 0.28);
    stains(g, w, h, 30, '10,6,4', r, 0.22, 0.4);
  }
  grain(g, w, h, 20, r); grain(g2, w, h, 30, r);
  return [tex(c), tex(c2, { srgb: false })];
}

function woodGrain(col, seed) {
  const w = 256, h = 512, r = rng(seed), [c, g] = cv(w, h);
  g.fillStyle = col; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 130; k++) {
    const x = r() * w, a = r() * 9;
    g.strokeStyle = `rgba(${r() > 0.75 ? '200,150,95' : '12,6,3'},${0.04 + r() * 0.2})`;
    g.lineWidth = 0.5 + r() * 2;
    g.beginPath();
    for (let y = 0; y <= h; y += 20) g.lineTo(x + Math.sin(y / 70 + a) * 5, y);
    g.stroke();
  }
  stains(g, w, h, 14, '8,5,3', r, 0.4, 0.35);
  grain(g, w, h, 18, r);
  return tex(c);
}

function plain(col, seed, { dirt = '20,14,8', n = 18, a = 0.3, gr = 24, w = 256, crack = 0 } = {}) {
  const r = rng(seed), [c, g] = cv(w, w);
  g.fillStyle = col; g.fillRect(0, 0, w, w);
  stains(g, w, w, n, dirt, r, 0.35, a);
  if (crack) cracks(g, w, w, crack, r);
  grain(g, w, w, gr, r);
  return tex(c);
}

// Қабырғаға ілінетін қызыл кілем
function carpet(seed, bg, dark, cream, acc) {
  const w = 1024, h = 640, r = rng(seed), [c, g] = cv(w, h);
  g.fillStyle = dark; g.fillRect(0, 0, w, h);
  g.fillStyle = cream; g.fillRect(16, 16, w - 32, h - 32);
  g.fillStyle = bg; g.fillRect(24, 24, w - 48, h - 48);
  g.strokeStyle = cream;
  for (let x = 64; x < w - 40; x += 64) { horn(g, x, 58, 21, 0); horn(g, x, h - 58, 21, Math.PI); }
  for (let y = 122; y < h - 100; y += 64) { horn(g, 58, y, 21, -Math.PI / 2); horn(g, w - 58, y, 21, Math.PI / 2); }
  g.fillStyle = dark; g.fillRect(96, 96, w - 192, h - 192);
  g.fillStyle = acc; g.fillRect(104, 104, w - 208, h - 208);
  g.fillStyle = bg; g.fillRect(114, 114, w - 228, h - 228);
  const cx = w / 2, cy = h / 2;
  for (const [a, b, f] of [[372, 196, dark], [350, 182, cream], [334, 172, bg], [236, 126, dark], [216, 114, acc], [198, 104, bg], [84, 46, cream], [66, 36, dark]]) {
    g.fillStyle = f; rhomb(g, cx, cy, a, b); g.fill();
  }
  g.strokeStyle = cream;
  horn(g, cx, cy - 74, 34, 0); horn(g, cx, cy + 74, 34, Math.PI);
  horn(g, cx - 140, cy, 40, -Math.PI / 2); horn(g, cx + 140, cy, 40, Math.PI / 2);
  g.strokeStyle = acc;
  horn(g, cx - 270, cy, 38, -Math.PI / 2); horn(g, cx + 270, cy, 38, Math.PI / 2);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    g.strokeStyle = cream; horn(g, cx + sx * 326, cy + sy * 130, 46, Math.atan2(sy, sx) + Math.PI / 2);
    g.fillStyle = acc; rhomb(g, cx + sx * 236, cy + sy * 168, 22, 22); g.fill();
  }
  g.globalAlpha = 0.16; g.fillStyle = '#000';
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.5);
  g.globalAlpha = 1;
  stains(g, w, h, 24, '10,5,3', r, 0.2, 0.4);
  grain(g, w, h, 34, r);
  return tex(c, { repeat: false });
}

// Сырмақ: екі түсті қошқар мүйіз
function syrmak(seed, a, b) {
  const w = 768, h = 512, r = rng(seed), [c, g] = cv(w, h);
  g.fillStyle = a; g.fillRect(0, 0, w, h);
  g.fillStyle = b; g.fillRect(14, 14, w - 28, h - 28);
  g.fillStyle = a; g.fillRect(54, 54, w - 108, h - 108);
  g.strokeStyle = a;
  for (let x = 40; x < w; x += 46) { horn(g, x, 34, 14); horn(g, x, h - 34, 14, Math.PI); }
  g.strokeStyle = b;
  const s = 108;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const x = 60 + s * 0.5 + i * s, y = 60 + s * 0.45 + j * 98;
    for (let k = 0; k < 4; k++) horn(g, x + Math.sin(k * 1.571) * 22, y - Math.cos(k * 1.571) * 22, 25, k * 1.571);
  }
  stains(g, w, h, 24, '12,8,5', r, 0.22, 0.4);
  grain(g, w, h, 44, r);
  return tex(c, { repeat: false });
}

// Құрақ көрпе
function quilt(seed, cols) {
  const n = 8, s = 64, w = n * s, r = rng(seed), [c, g] = cv(w, w);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const p = cols[Math.floor(r() * cols.length)], q = cols[Math.floor(r() * cols.length)];
    g.fillStyle = p; g.fillRect(i * s, j * s, s, s);
    g.fillStyle = q; g.beginPath();
    if ((i + j) % 2) { g.moveTo(i * s, j * s); g.lineTo(i * s + s, j * s); g.lineTo(i * s, j * s + s); }
    else { g.moveTo(i * s + s, j * s); g.lineTo(i * s + s, j * s + s); g.lineTo(i * s, j * s); }
    g.fill();
  }
  g.strokeStyle = 'rgba(0,0,0,.35)';
  for (let i = 0; i <= n; i++) { g.strokeRect(i * s, 0, 0.5, w); g.strokeRect(0, i * s, w, 0.5); }
  stains(g, w, w, 26, '14,8,5', r, 0.25, 0.4);
  grain(g, w, w, 30, r);
  return tex(c);
}

// Терезе: айлы түн, далада жалғыз ағаш
function nightWindow() {
  const w = 256, h = 256, r = rng(77), [c, g] = cv(w, h);
  const k = g.createLinearGradient(0, 0, 0, h);
  k.addColorStop(0, '#1b2c46'); k.addColorStop(0.7, '#40597a'); k.addColorStop(0.72, '#0b1119'); k.addColorStop(1, '#06090d');
  g.fillStyle = k; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#070b11';
  const br = (x, y, a, l, d) => {
    if (!d) return;
    const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l;
    g.lineWidth = d * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke();
    br(X, Y, a - 0.3 - r() * 0.4, l * 0.76, d - 1); br(X, Y, a + 0.3 + r() * 0.4, l * 0.76, d - 1);
  };
  br(170, 195, -1.6, 38, 6);
  g.strokeStyle = 'rgba(150,180,215,.2)'; g.lineWidth = 1;
  for (let i = 0; i < 80; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y + 12); g.stroke(); }
  stains(g, w, h, 12, '10,12,14', r, 0.3, 0.5);
  return tex(c, { repeat: false });
}

// Еденге түскен терезе жарығы
function lightPatch() {
  const [c, g] = cv(128, 256);
  g.filter = 'blur(5px)';
  for (const x of [14, 68]) for (const [y, a] of [[10, 0.85], [96, 0.55], [178, 0.25]]) {
    g.fillStyle = `rgba(120,160,215,${a})`; g.fillRect(x, y, 46, 74);
  }
  return tex(c, { repeat: false });
}

// Портрет: көзі өзгеретін ескі фото
function portrait(seed, kind, scary) {
  const w = 192, h = 256, r = rng(seed), [c, g] = cv(w, h);
  const k = g.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.42, 170);
  k.addColorStop(0, '#a08f70'); k.addColorStop(1, '#2d2416');
  g.fillStyle = k; g.fillRect(0, 0, w, h);
  g.fillStyle = '#241c13';
  g.beginPath(); g.ellipse(w / 2, h * 1.0, 78, 88, 0, 0, 7); g.fill();
  if (kind === 'apa') { // кимешек
    g.fillStyle = '#d9cdb0'; g.beginPath(); g.ellipse(w / 2, h * 0.43, 54, 68, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(44, 120); g.lineTo(148, 120); g.lineTo(166, 226); g.lineTo(26, 226); g.fill();
  } else { // бөрік
    g.fillStyle = '#2b1f12'; g.beginPath(); g.ellipse(w / 2, h * 0.27, 50, 26, 0, 0, 7); g.fill();
    g.fillStyle = '#4b3a22'; g.beginPath(); g.ellipse(w / 2, h * 0.19, 34, 30, 0, 0, 7); g.fill();
  }
  g.fillStyle = '#b8a17c'; g.beginPath(); g.ellipse(w / 2, h * 0.43, 36, 46, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(50,34,18,.4)'; g.beginPath(); g.ellipse(w / 2 + 16, h * 0.45, 20, 40, 0, 0, 7); g.fill();
  g.fillStyle = '#1b120a';
  if (scary) {
    for (const s of [-1, 1]) {
      g.beginPath(); g.ellipse(w / 2 + s * 14, h * 0.41, 9, 11, 0, 0, 7); g.fill();
      g.fillRect(w / 2 + s * 14 - 1.5, h * 0.41, 3, 46);
    }
    g.beginPath(); g.ellipse(w / 2, h * 0.54, 10, 17, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(20,10,6,.85)'; g.lineWidth = 2;
    for (let i = 0; i < 20; i++) { g.beginPath(); g.moveTo(50 + r() * 90, 60 + r() * 20); g.lineTo(50 + r() * 90, 130 + r() * 50); g.stroke(); }
  } else {
    for (const s of [-1, 1]) { g.fillRect(w / 2 + s * 14 - 7, h * 0.4, 14, 3); g.fillRect(w / 2 + s * 14 - 9, h * 0.365, 17, 2); }
    g.fillRect(w / 2 - 9, h * 0.525, 18, 2.5); g.fillRect(w / 2 + 2, h * 0.43, 2, 16);
  }
  stains(g, w, h, 16, '40,28,12', r, 0.3, 0.4);
  grain(g, w, h, 30, r);
  return tex(c, { repeat: false });
}

function scrawl(text) {
  const w = 1024, h = 256, r = rng(5), [c, g] = cv(w, h);
  g.fillStyle = '#3a0705'; g.textAlign = 'center';
  g.font = '500 170px Caveat, cursive';
  let x = w / 2 - g.measureText(text).width / 2;
  g.textAlign = 'left';
  for (const ch of text) {
    g.save(); g.translate(x, 170 + (r() - 0.5) * 22); g.rotate((r() - 0.5) * 0.18);
    g.fillText(ch, 0, 0); g.fillText(ch, 2, 1); g.restore();
    const wd = g.measureText(ch).width;
    if (ch !== ' ' && r() > 0.35) {
      const q = g.createLinearGradient(0, 160, 0, 256);
      q.addColorStop(0, '#3a0705'); q.addColorStop(1, 'rgba(58,7,5,0)');
      g.save(); g.fillStyle = q; g.fillRect(x + wd * r(), 150, 2 + r() * 4, 40 + r() * 66); g.restore();
    }
    x += wd;
  }
  return tex(c, { repeat: false });
}

function paperTex() {
  const w = 128, h = 176, r = rng(8), [c, g] = cv(w, h);
  g.fillStyle = '#cdbd97'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(30,24,60,.7)';
  for (let y = 22; y < h - 12; y += 12) {
    g.beginPath(); g.moveTo(12, y);
    for (let x = 12; x < w - 14 - r() * 30; x += 4) g.lineTo(x, y + (r() - 0.5) * 5);
    g.stroke();
  }
  stains(g, w, h, 10, '80,50,20', r, 0.4, 0.4);
  return tex(c, { repeat: false });
}

function herb() {
  const w = 128, h = 256, r = rng(31), [c, g] = cv(w, h);
  for (let i = 0; i < 70; i++) {
    const x0 = 64 + (r() - 0.5) * 16, x1 = 64 + (r() - 0.5) * 112, y1 = 10 + r() * 90;
    g.strokeStyle = r() > 0.5 ? '#7d7a44' : '#59592f'; g.lineWidth = 1 + r() * 1.6;
    g.beginPath(); g.moveTo(x0, 250); g.quadraticCurveTo(x0, 150, x1, y1); g.stroke();
    g.fillStyle = r() > 0.35 ? '#a58f4c' : '#7c5f33';
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x1 + (r() - 0.5) * 13, y1 + r() * 24, 2 + r() * 3.4, 0, 7); g.fill(); }
  }
  return tex(c, { repeat: false });
}

function skinTex() {
  const w = 512, r = rng(404), [c, g] = cv(w, w);
  g.fillStyle = '#9a9684'; g.fillRect(0, 0, w, w);
  stains(g, w, w, 60, '60,58,52', r, 0.15, 0.35);
  stains(g, w, w, 34, '74,38,36', r, 0.1, 0.28);
  g.strokeStyle = 'rgba(44,48,66,.42)';
  for (let i = 0; i < 46; i++) {
    let x = r() * w, y = r() * w, a = r() * 6.28; g.lineWidth = 0.7 + r() * 1.5;
    g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 18; j++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
    g.stroke();
  }
  grain(g, w, w, 26, r);
  return tex(c);
}

function dressTex() {
  const w = 512, h = 1024, r = rng(405), [c, g] = cv(w, h);
  g.fillStyle = '#8d8776'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(20,16,12,${r() * 0.16})`; g.fillRect(r() * w, 0, 2 + r() * 16, h); }
  stains(g, w, h, 40, '40,26,16', r, 0.3, 0.4);
  stains(g, w, h, 16, '52,10,8', r, 0.2, 0.5);
  const k = g.createLinearGradient(0, h, 0, h * 0.45);
  k.addColorStop(0, 'rgba(12,9,7,.96)'); k.addColorStop(1, 'rgba(12,9,7,0)');
  g.fillStyle = k; g.fillRect(0, 0, w, h);
  grain(g, w, h, 28, r);
  // жыртық етек
  g.globalCompositeOperation = 'destination-out';
  for (let x = 0; x < w;) {
    const wd = 6 + r() * 26, d = 20 + r() * r() * 270;
    g.beginPath(); g.moveTo(x, h + 2); g.lineTo(x + wd * 0.5, h - d); g.lineTo(x + wd, h + 2); g.fill();
    x += wd * (0.8 + r() * 0.7);
  }
  for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(r() * w, h * (0.35 + r() * 0.6), 3 + r() * 10, 10 + r() * 40, r() - 0.5, 0, 7); g.fill(); }
  return tex(c);
}

function torchCookie() {
  const w = 256, [c, g] = cv(w, w), m = w / 2;
  g.fillStyle = '#000'; g.fillRect(0, 0, w, w);
  const k = g.createRadialGradient(m, m, 0, m, m, m);
  for (const [p, v] of [[0, 255], [0.22, 235], [0.3, 150], [0.42, 128], [0.6, 112], [0.72, 134], [0.8, 60], [0.93, 14], [1, 0]]) k.addColorStop(p, `rgb(${v},${v * 0.97 | 0},${v * 0.9 | 0})`);
  g.fillStyle = k; g.fillRect(0, 0, w, w);
  return tex(c, { repeat: false });
}

function flameTex() {
  const [c, g] = cv(64, 128);
  const k = g.createRadialGradient(32, 82, 2, 32, 74, 44);
  k.addColorStop(0, 'rgba(255,240,190,1)'); k.addColorStop(0.3, 'rgba(255,170,60,.9)'); k.addColorStop(1, 'rgba(255,70,10,0)');
  g.fillStyle = k; g.beginPath(); g.moveTo(32, 4); g.bezierCurveTo(60, 60, 58, 116, 32, 120); g.bezierCurveTo(6, 116, 4, 60, 32, 4); g.fill();
  return tex(c, { repeat: false });
}

function clockTex() {
  const [c, g] = cv(128, 128);
  g.fillStyle = '#c9bc9c'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.fillStyle = '#1a130c'; g.font = '700 14px "Alegreya Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) g.fillText(i, 64 + Math.sin(i * Math.PI / 6) * 48, 64 - Math.cos(i * Math.PI / 6) * 48);
  g.strokeStyle = '#1a130c'; g.lineCap = 'round';
  for (const [a, l, w] of [[2.78 * Math.PI / 6, 26, 5], [47 * Math.PI / 30, 40, 3]]) {
    g.lineWidth = w; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.sin(a) * l, 64 - Math.cos(a) * l); g.stroke();
  }
  return tex(c, { repeat: false });
}

function staticTex() {
  const [c, g] = cv(128, 128), d = g.createImageData(128, 128), r = rng(2);
  for (let i = 0; i < d.data.length; i += 4) { const v = r() * 235; d.data[i] = v * 0.86; d.data[i + 1] = v * 0.94; d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  const t = tex(c); t.magFilter = THREE.NearestFilter; return t;
}

export function makeMaterials() {
  const S = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0, ...o });
  const W = (map, o = {}) => { const m = S(map, { bumpMap: map, bumpScale: 1.2, ...o }); m.userData.world = 2.7; return m; };
  const [fl, flb] = planks('#5a2a18', 11);
  const [cl, clb] = planks('#8a8271', 12, { n: 5 });
  const F = (map, b, size, o = {}) => { const m = S(map, { bumpMap: b, bumpScale: 1.6, ...o }); m.userData.world = size; return m; };
  const T = (m, t) => { m.userData.tile = t; return m; };
  const wood = woodGrain('#3d2415', 21), woodL = woodGrain('#6e4b2c', 22);
  const M = {
    wBed: W(wallpaper('#7d6c46', '#94815a', '#4e3a20', 1, 'horn')),
    wLiv: W(wallpaper('#5c2f2a', '#73423a', '#a98a58', 2, 'horn')),
    wChild: W(wallpaper('#51666b', '#6b8084', '#c0b28e', 3, 'flower')),
    wGran: W(wallpaper('#6b6a4a', '#7e7c5a', '#8a4438', 4, 'flower')),
    wHall: W(paintedWall('#2f5450', '#a39a82', 5), { roughness: 0.6 }),
    wKit: W(paintedWall('#3f5f77', '#a89c7c', 6), { roughness: 0.6 }),
    wSto: W(clayWall(7)),
    wBath: W(tiles('#8fa394', null, 12, 8, true), { roughness: 0.42 }),
    fWood: F(fl, flb, 1.5, { roughness: 0.62 }),
    fTile: F(tiles('#8c8069', '#4e3b33', 6, 9), null, 1.6, { roughness: 0.45 }),
    fEarth: F(plain('#43321f', 10, { w: 512, crack: 14, gr: 46 }), null, 2),
    ceil: F(cl, clb, 2.4),
    trim: T(S(plain('#938a76', 13, { crack: 6 }), { roughness: 0.7 }), 1),
    trimD: T(S(plain('#4a2a1c', 14, { crack: 3 }), { roughness: 0.6 }), 1),
    wood: T(S(wood, { roughness: 0.55 }), 0.8),
    woodL: T(S(woodL, { roughness: 0.6 }), 0.8),
    iron: T(S(plain('#2a2724', 15, { dirt: '92,44,18', n: 26 }), { roughness: 0.5, metalness: 0.6 }), 0.5),
    brass: T(S(plain('#86683a', 16), { roughness: 0.4, metalness: 0.7 }), 0.5),
    enamel: T(S(plain('#aeaa9c', 17, { dirt: '84,50,24', n: 14 }), { roughness: 0.32 }), 1),
    lime: T(S(plain('#a49c89', 18, { w: 512, crack: 10, a: 0.35 }), { roughness: 0.95 }), 1.4),
    soot: T(S(plain('#0c0a09', 19)), 1),
    quilt: T(S(quilt(41, ['#7a1f1e', '#2f4a5c', '#9a7a3a', '#3f5136', '#8a8168', '#4a2338'])), 1),
    quilt2: T(S(quilt(42, ['#5c1c34', '#8f5a2c', '#24383f', '#a08f6a', '#6b2a1c'])), 1),
    cloth: T(S(plain('#8d8672', 43, { a: 0.4 }), { side: THREE.DoubleSide }), 1),
    curtain: T(S(plain('#4b3a34', 44, { a: 0.4 }), { side: THREE.DoubleSide }), 1),
    coat: T(S(plain('#1f1b1a', 45)), 1),
    sack: T(S(plain('#7b6743', 46, { gr: 60 })), 0.6),
    glassJar: T(S(plain('#4c5a45', 47), { roughness: 0.12, transparent: true, opacity: 0.72 }), 1),
    porcelain: T(S(plain('#bdb49c', 48, { n: 6 }), { roughness: 0.25 }), 1),
    carpet: S(carpet(51, '#5e1213', '#141722', '#b39a68', '#8f4a1f')),
    carpet2: S(carpet(52, '#20303f', '#160f0d', '#a8916a', '#7c2420')),
    syrmak: S(syrmak(53, '#1f1a1a', '#8c2a20')),
    syrmak2: S(syrmak(54, '#8b8066', '#33302c')),
    window: new THREE.MeshStandardMaterial({ map: nightWindow(), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.1 }),
    herb: S(herb(), { alphaTest: 0.35, side: THREE.DoubleSide, emissive: 0x6d5420, emissiveIntensity: 0.25 }),
    paper: S(paperTex(), { side: THREE.DoubleSide, emissive: 0x3a3020, emissiveIntensity: 0.35 }),
    clock: S(clockTex()),
    skin: S(skinTex(), { roughness: 0.48, vertexColors: true }),
    dress: S(dressTex(), { alphaTest: 0.5, side: THREE.DoubleSide }),
    red: T(S(plain('#7a1712', 61), { roughness: 0.4 }), 1),
  };
  M.window.emissiveMap = M.window.map;
  return {
    M,
    X: {
      patch: lightPatch(), cookie: torchCookie(), flame: flameTex(), tv: staticTex(),
      portraits: [['apa', 71], ['ata', 72], ['apa', 73], ['ata', 74]].map(([k, s]) => [portrait(s, k, false), portrait(s, k, true)]),
      scrawl: t => scrawl(t),
    },
  };
}
