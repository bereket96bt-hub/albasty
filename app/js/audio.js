// Барлық дыбыс Web Audio арқылы синтезделеді.
export class Sound {
  constructor() { this.ctx = null; this.vol = 0.8; }

  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C();
    this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    this.master.connect(comp).connect(c.destination);
    // бөлме жаңғырығы
    const n = c.sampleRate * 2.4 | 0, ir = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.4); }
    this.rev = c.createConvolver(); this.rev.buffer = ir;
    const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg).connect(this.master);
    const m = c.sampleRate * 3, b = this.noise = c.createBuffer(1, m, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < m; i++) d[i] = Math.random() * 2 - 1;
    this.ambience();
    this.voice();
  }
  setVol(v) { this.vol = v; if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  mute(on) { if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : this.vol, this.ctx.currentTime, 0.12); }

  src(loop) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = !!loop; return s; }
  filt(type, f, q = 1) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  gain(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  osc(type, f) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  // орналасқан дыбыс шығысы
  out(pos, wet = 0.4, ttl = 8) {
    const c = this.ctx, g = this.gain(1), w = this.gain(wet); let e = g;
    if (pos) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.refDistance = 1.6; p.rolloffFactor = 1.3; p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1.2; p.positionZ.value = pos.z; g.connect(p); e = p; }
    e.connect(this.master); e.connect(w).connect(this.rev);
    setTimeout(() => { e.disconnect(); w.disconnect(); }, ttl * 1000);
    return g;
  }
  listen(cam, fx, fz) {
    if (!this.ctx) return; const l = this.ctx.listener, t = this.ctx.currentTime;
    if (l.positionX) { for (const [k, v] of [['positionX', cam.x], ['positionY', cam.y], ['positionZ', cam.z], ['forwardX', fx], ['forwardY', 0], ['forwardZ', fz]]) l[k].setTargetAtTime(v, t, 0.03); }
    else { l.setPosition(cam.x, cam.y, cam.z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  }

  ambience() {
    const c = this.ctx, w = this.src(true), f = this.filt('bandpass', 320, 0.7), g = this.gain(0.1), lf = this.osc('sine', 0.09), lg = this.gain(190), l2 = this.osc('sine', 0.13), g2 = this.gain(0.05);
    lf.connect(lg).connect(f.frequency); l2.connect(g2).connect(g.gain); w.connect(f).connect(g).connect(this.master); w.start(); lf.start(); l2.start();
    this.drone = this.gain(0.1); const df = this.filt('lowpass', 190, 2); this.droneF = df;
    for (const [t, q] of [['sawtooth', 41.2], ['sawtooth', 43.7], ['sine', 61.7], ['triangle', 82.9]]) { const o = this.osc(t, q), k = this.gain(0.32); o.connect(k).connect(df); o.start(); }
    df.connect(this.drone).connect(this.master);
    // шиеленіс қабаты
    this.tens = this.gain(0); const tf = this.filt('bandpass', 900, 3);
    for (const q of [311, 329.6, 349.2, 466]) { const o = this.osc('sawtooth', q), k = this.gain(0.07), v = this.osc('sine', 4 + Math.random() * 3), vg = this.gain(5); v.connect(vg).connect(o.frequency); o.connect(k).connect(tf); o.start(); v.start(); }
    tf.connect(this.tens).connect(this.master); this.tens.connect(this.rev);
  }
  tension(v) { if (!this.ctx) return; const t = this.ctx.currentTime; this.tens.gain.setTargetAtTime(v * v * 0.55, t, 0.5); this.drone.gain.setTargetAtTime(0.09 + v * 0.17, t, 0.6); this.droneF.frequency.setTargetAtTime(170 + v * 420, t, 0.6); }

  // Албастының ыңылы мен демі – соңынан еріп жүретін дауыс
  voice() {
    const c = this.ctx, p = this.vp = c.createPanner(); p.panningModel = 'HRTF'; p.refDistance = 1.5; p.rolloffFactor = 1.15;
    this.vLP = this.filt('lowpass', 3000); this.vG = this.gain(0); this.vLP.connect(this.vG).connect(p); p.connect(this.master); const w = this.gain(0.8); p.connect(w).connect(this.rev);
    this.hum = this.gain(0); const f1 = this.filt('bandpass', 480, 4), f2 = this.filt('bandpass', 1050, 7), fg = this.gain(0.4);
    this.hO = [this.osc('sawtooth', 220), this.osc('triangle', 221.5)]; const vb = this.osc('sine', 5.1), vg = this.gain(4); vb.connect(vg); vb.start();
    for (const o of this.hO) { vg.connect(o.frequency); o.connect(f1); o.connect(f2); o.start(); }
    f1.connect(this.hum); f2.connect(fg).connect(this.hum); this.hum.connect(this.vLP);
    this.br = this.gain(0); const n = this.src(true), nf = this.filt('bandpass', 720, 1.4), am = this.gain(0.5), lf = this.osc('sine', 0.55), lg = this.gain(0.5); this.brL = lf;
    lf.connect(lg).connect(am.gain); n.connect(nf).connect(am).connect(this.br).connect(this.vLP); n.start(); lf.start();
    const gr = this.osc('sawtooth', 52), gm = this.osc('square', 23), gg = this.gain(26), gf = this.filt('lowpass', 420), gv = this.gain(0.35); gm.connect(gg).connect(gr.frequency); gr.connect(gf).connect(gv).connect(this.br); gr.start(); gm.start();
    this.nextNote = 0; this.ni = 0;
  }
  // бесік жыры әуені (минорлы пентатоника)
  updateVoice(pos, mode, clear, on) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    if (pos) { this.vp.positionX.setTargetAtTime(pos.x, t, 0.05); this.vp.positionY.setTargetAtTime(1.6, t, 0.05); this.vp.positionZ.setTargetAtTime(pos.z, t, 0.05); }
    this.vG.gain.setTargetAtTime(on ? 1 : 0, t, 0.35); this.vLP.frequency.setTargetAtTime(clear ? 3600 : 650, t, 0.25);
    this.br.gain.setTargetAtTime(mode === 'chase' ? 1.5 : 0.5, t, 0.3); this.brL.frequency.setTargetAtTime(mode === 'chase' ? 2.6 : 0.55, t, 0.2);
    if (mode === 'chase') { this.hum.gain.setTargetAtTime(0, t, 0.1); this.nextNote = t + 1.5; return; }
    if (t >= this.nextNote) {
      const mel = [[0, 1.2], [3, .6], [5, 1.2], [3, .6], [0, 1.2], [-2, .6], [0, 2.4], [null, 1.4], [5, 1.2], [7, .6], [5, 1.2], [3, .6], [0, 1.2], [3, .6], [-2, 2.4], [null, 2.6]];
      const [s, d] = mel[this.ni++ % mel.length];
      if (s === null) this.hum.gain.setTargetAtTime(0, t, 0.2);
      else { const f = 207 * Math.pow(2, s / 12); for (const o of this.hO) o.frequency.setTargetAtTime(f * (0.995 + Math.random() * 0.01), t, 0.07); this.hum.gain.setTargetAtTime(0.75, t, 0.12); this.hum.gain.setTargetAtTime(0.3, t + d * 0.6, 0.2); }
      this.nextNote = t + d * 0.62;
    }
  }

  burst({ f = 400, type = 'lowpass', q = 1, a = 0.3, d = 0.12, at = 0, att = 0.004, pos, wet, f2 }) {
    if (!this.ctx) return; const t = this.ctx.currentTime + at, s = this.src(), b = this.filt(type, f, q), g = this.gain(0);
    if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + att); g.gain.exponentialRampToValueAtTime(a * 0.04, t + d * 0.85); g.gain.linearRampToValueAtTime(0, t + d);
    s.connect(b).connect(g).connect(this.out(pos, wet, at + d + 3)); s.start(t, Math.random() * 2); s.stop(t + d + 0.05);
  }
  tone({ f = 100, f2, type = 'sine', a = 0.3, d = 0.3, at = 0, att = 0.005, pos, wet, lp }) {
    if (!this.ctx) return; const t = this.ctx.currentTime + at, o = this.osc(type, f), g = this.gain(0);
    if (f2) { o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + att); g.gain.exponentialRampToValueAtTime(a * 0.04, t + d * 0.85); g.gain.linearRampToValueAtTime(0, t + d);
    let e = o; if (lp) { e = this.filt('lowpass', lp); o.connect(e); }
    e.connect(g).connect(this.out(pos, wet, at + d + 3)); o.start(t); o.stop(t + d + 0.05);
  }

  step(run, crouch, pos, floor) {
    const a = pos ? 1.9 : crouch ? 0.14 : run ? 0.95 : 0.55, hard = floor === 'fTile';
    this.burst({ f: (hard ? 900 : 260) + Math.random() * 90, a, d: 0.11, pos, wet: 0.25 });
    this.tone({ f: 88 + Math.random() * 14, f2: 46, a: a * 0.9, d: 0.09, pos, wet: 0.1 });
    if (floor === 'fWood' && Math.random() < 0.13) this.creak(pos, 0.08 + a * 0.12, 0.35);
  }
  creak(pos, a = 0.2, d = 1.1) {
    a *= 2;
    if (!this.ctx) return; const t = this.ctx.currentTime, o = this.osc('sawtooth', 38), f = this.filt('bandpass', 620, 9), f2 = this.filt('bandpass', 1240, 12), g = this.gain(0);
    const st = 14; for (let i = 0; i <= st; i++) { o.frequency.linearRampToValueAtTime(26 + Math.random() * 46 + i * 1.5, t + d * i / st); f.frequency.linearRampToValueAtTime(480 + Math.random() * 420, t + d * i / st); }
    g.gain.linearRampToValueAtTime(a * 2.4, t + d * 0.15); g.gain.linearRampToValueAtTime(a * 1.4, t + d * 0.8); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(f).connect(g); o.connect(f2).connect(g); g.connect(this.out(pos, 0.5, d + 3)); o.start(t); o.stop(t + d + 0.05);
  }
  thud(pos, a = 0.8) { this.tone({ f: 105, f2: 32, a: a * 1.2, d: 0.4, pos, wet: 0.7 }); this.burst({ f: 700, a: a * 1.6, d: 0.2, pos, wet: 0.7 }); }
  slam(pos) { this.thud(pos, 1.3); this.burst({ f: 1900, a: 1.4, d: 0.09, pos, wet: 0.8 }); this.burst({ f: 500, a: 0.3, d: 0.5, at: 0.09, pos, wet: 0.8 }); }
  click() { this.burst({ f: 2600, type: 'highpass', a: 0.4, d: 0.03, wet: 0.05 }); this.tone({ f: 1500, f2: 700, a: 0.14, d: 0.03, wet: 0.05 }); }
  paper() { for (let i = 0; i < 4; i++) this.burst({ f: 2600 + Math.random() * 1800, type: 'bandpass', q: 0.8, a: 0.42, d: 0.1, at: i * 0.055, wet: 0.1 }); }
  herb() { for (let i = 0; i < 6; i++) this.burst({ f: 3800 + Math.random() * 2200, type: 'bandpass', q: 1.4, a: 0.3, d: 0.08, at: i * 0.05, wet: 0.2 }); [523, 622, 784].forEach((f, i) => this.tone({ f, a: 0.06, d: 1.5, at: 0.08 + i * 0.1, att: 0.03, wet: 0.8 })); }
  battery() { this.click(); this.burst({ f: 1700, type: 'bandpass', q: 3, a: 0.5, d: 0.05, at: 0.13, wet: 0.05 }); }
  heart(a) { this.tone({ f: 62, f2: 36, a: 0.75 * a, d: 0.17, wet: 0.03 }); this.tone({ f: 54, f2: 32, a: 0.55 * a, d: 0.2, at: 0.19, wet: 0.03 }); }
  tick(pos) { this.burst({ f: 3400, type: 'bandpass', q: 5, a: 1.6, d: 0.03, pos, wet: 0.3 }); }
  thunder(a = 1) { this.burst({ f: 260, f2: 60, a: 2.6 * a, d: 4.4, att: 0.07, wet: 0.7 }); this.burst({ f: 900, f2: 120, a: 1 * a, d: 1.2, att: 0.02, wet: 0.7 }); this.burst({ f: 130, a: 3 * a, d: 3.4, at: 0.7, att: 0.5, wet: 0.6 }); }
  whisper(pos) { const n = 6 + Math.random() * 5 | 0; let t = 0; for (let i = 0; i < n; i++) { const d = 0.07 + Math.random() * 0.17; this.burst({ f: 1500 + Math.random() * 3200, type: 'bandpass', q: 2.4, a: 0.7, d, at: t, att: 0.03, pos, wet: 0.7 }); t += d * 0.8 + Math.random() * 0.05; } }
  sting(a = 1) { for (const f of [92, 97.5, 185, 196, 277, 294, 554, 587, 1174, 1245]) this.tone({ f, f2: f * (0.94 + Math.random() * 0.05), type: 'sawtooth', a: 0.13 * a, d: 2.4, att: 0.012, wet: 0.8, lp: 3200 }); this.thud(null, 0.7 * a); }
  scream(pos, a = 1, d = 1.5) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, g = this.gain(0), sh = c.createWaveShaper(), cu = new Float32Array(257); for (let i = 0; i < 257; i++) cu[i] = Math.tanh((i / 128 - 1) * 5); sh.curve = cu;
    for (const [k, v] of [[1, 0.5], [1.493, 0.35], [2.02, 0.3], [0.502, 0.35]]) { const o = this.osc('sawtooth', 500 * k), m = this.gain(v); o.frequency.setValueAtTime(420 * k, t); o.frequency.linearRampToValueAtTime(1130 * k, t + 0.14); o.frequency.linearRampToValueAtTime(930 * k, t + d * 0.55); o.frequency.exponentialRampToValueAtTime(280 * k, t + d); const r = this.osc('square', 31 + Math.random() * 22), rg = this.gain(120 * k); r.connect(rg).connect(o.frequency); r.start(t); r.stop(t + d); o.connect(m).connect(sh); o.start(t); o.stop(t + d + 0.05); }
    const n = this.src(), nf = this.filt('bandpass', 2600, 0.8), ng = this.gain(0.8); n.connect(nf).connect(ng).connect(sh); n.start(t); n.stop(t + d);
    const f = this.filt('peaking', 1900, 1.2); f.gain.value = 9; const hp = this.filt('highpass', 260); sh.connect(f).connect(hp).connect(g);
    g.gain.linearRampToValueAtTime(0.33 * a, t + 0.03); g.gain.setValueAtTime(0.33 * a, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(this.out(pos, 0.6, d + 3));
  }
  fire() { if (!this.ctx) return; const s = this.src(true), f = this.filt('lowpass', 520), g = this.gain(0), t = this.ctx.currentTime; g.gain.linearRampToValueAtTime(0.38, t + 1.5); s.connect(f).connect(g).connect(this.master); s.start(); this.fireG = g; this.fireS = s; }
  stopFire() { if (this.fireS) { try { this.fireS.stop(); } catch {} this.fireS = null; } }
  tvOn(pos) { this.tvOff(); if (!this.ctx) return; const s = this.src(true), f = this.filt('highpass', 1300), g = this.gain(0.2), o = this.out(pos, 0.25, 1e6); s.connect(f).connect(g).connect(o); s.start(); this.tvS = s; this.tvG = g; }
  tvOff() { if (this.tvS) { try { this.tvS.stop(); } catch {} this.tvG.disconnect(); this.tvS = null; } }
}
