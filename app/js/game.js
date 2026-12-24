// «Албасты» – ойынның негізгі циклі: ойыншы, жарық, албастының ақылы, оқиғалар.
import * as THREE from 'three';
import { makeMaterials } from './textures.js';
import { World, ROOMS, roomAt } from './world.js';
import { Albasty } from './albasty.js';
import { Sound } from './audio.js';
import { NOTES, INTRO, S } from './text.js';

const $ = s => document.querySelector(s);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const DIFF = [
  { chase: 2.65, walk: 1.15, drain: 0.26, sense: 0.7, near: 0.45, bats: 8, grace: 18, start: 4.5 },
  { chase: 3.05, walk: 1.35, drain: 0.38, sense: 1, near: 0.6, bats: 6, grace: 11, start: 3.2 },
  { chase: 3.45, walk: 1.6, drain: 0.52, sense: 1.35, near: 0.78, bats: 4, grace: 6, start: 2.2 },
];
const SPOTS = { // адыраспан жататын орындар
  bed: [[5.45, 0.76, 5.75], [0.65, 0.6, 1.5], [3.4, 0.6, 1.9], [5.7, 0.81, 3.95]],
  kit: [[8.75, 0.77, 3.7], [6.5, 0.89, 4.75], [9.0, 0.89, 0.45]],
  liv: [[14.25, 0.37, 4.2], [16.55, 0.65, 5.7], [12.45, 1.23, 0.98]],
  child: [[21.4, 0.6, 1.8], [19.2, 0.67, 0.38], [21.5, 0.45, 5.85]],
  hall: [[21.3, 0.37, 8.62]],
  sto: [[0.4, 1.24, 12.0], [3.4, 0.81, 10.4], [3.33, 0.69, 11.5]],
  bath: [[7.55, 0.83, 15.4], [4.62, 0.49, 11.1], [5.2, 0.31, 15.5]],
  gran: [[14.35, 1.39, 15.45], [20.45, 0.77, 15.4], [13.55, 0.78, 10.85], [21.3, 0.6, 10.9]],
};
const BATS = [[5.2, 0.77, 6.2], [2.3, 0.03, 6.5], [9.55, 0.77, 3.6], [6.55, 0.89, 4.2], [16.55, 0.65, 6.3], [19.85, 0.67, 0.35], [18.2, 0.02, 6.6], [0.4, 0.69, 13.0], [2.2, 0.02, 15.6], [7.66, 0.88, 11.2], [19.85, 0.77, 15.5], [13.6, 0.78, 10.95], [21.4, 0.02, 15.4], [12.5, 0.73, 8.7], [8.35, 0.48, 14.5]];
const NOTE_AT = { n1: [12.58, 0.82, 11.0, 1.5], n2: [9.45, 0.77, 4.05, 0.3], n3: [5.45, 0.76, 6.15, 1.3], n4: [3.3, 0.37, 11.26, 0.2], n5: [19.0, 0.67, 0.42, 0.1], n6: [20.05, 0.77, 15.35, 3.0] };
const WAY = { bed: [[2.5, 5.8], [4.6, 3.6]], kit: [[7.8, 2.2], [9, 5.7]], liv: [[13.2, 6.2], [14.4, 1.8]], child: [[19.8, 5.6], [18.6, 1.8]], hall: [[2, 8], [11, 8], [20, 8]], sto: [[1.8, 10.6], [1.8, 14.2]], bath: [[6.3, 12], [6.3, 14.6]], ent: [[10.5, 11.6], [11.6, 14.4]], gran: [[15.4, 11.6], [19, 13.2], [16.6, 14.6]] };
const NEAR = { bed: ['kit', 'hall'], kit: ['bed', 'liv', 'hall'], liv: ['kit', 'child', 'hall'], child: ['liv', 'hall'], hall: ['bed', 'kit', 'liv', 'ent', 'gran', 'bath'], sto: ['bath', 'hall'], bath: ['sto', 'hall'], ent: ['hall', 'gran'], gran: ['ent', 'hall'] };

// ---------- баптау ----------
const opt = { sens: 100, vol: 80, bri: 100, q: 1, flash: false, d: 1 };
try { Object.assign(opt, JSON.parse(localStorage.getItem('albasty') || '{}')); } catch {}
const save = () => { try { localStorage.setItem('albasty', JSON.stringify(opt)); } catch {} };

// ---------- көрініс ----------
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x010102); scene.fog = new THREE.FogExp2(0x020203, 0.075);
const cam = new THREE.PerspectiveCamera(72, 1, 0.05, 40); cam.rotation.order = 'YXZ'; scene.add(cam);
const snd = new Sound();
await Promise.race([Promise.all(['400 20px Kurale', '500 40px Caveat', '400 17px "Alegreya Sans"'].map(f => document.fonts.load(f, 'Әқұ'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
const { M, X } = makeMaterials();
const world = new World(scene, M, X);
const alb = new Albasty(M); scene.add(alb.root);

const hemi = new THREE.HemisphereLight(0x5f7398, 0x2a1c12, 0.1); scene.add(hemi);
const torch = new THREE.SpotLight(0xffe9c4, 0, 19, 0.56, 0.75, 1.15);
torch.castShadow = true; torch.shadow.mapSize.set(1024, 1024); torch.shadow.camera.near = 0.12; torch.shadow.camera.far = 17; torch.shadow.bias = -0.0006; torch.shadow.normalBias = 0.018; torch.map = X.cookie;
scene.add(torch, torch.target);
const spill = new THREE.PointLight(0xffdcb0, 0, 5, 1.8); scene.add(spill);
const pool = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff9440, 0, 7.5, 1.8); scene.add(l); return l; });
const face = new THREE.PointLight(0xdfe6ff, 0, 3, 1.5); scene.add(face);

// қолдағы шам
const held = new THREE.Group(); cam.add(held);
{
  const add = (m, r0, r1, h, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 18), m); o.rotation.x = -Math.PI / 2; o.position.z = z; held.add(o); };
  const dk = new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 0.45 }), md = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 0.35 });
  add(dk, 0.017, 0.017, 0.15, 0); add(md, 0.018, 0.028, 0.035, -0.09); add(dk, 0.029, 0.029, 0.03, -0.122);
  held.lens = new THREE.Mesh(new THREE.CircleGeometry(0.025, 18), new THREE.MeshBasicMaterial({ color: 0xffeecc })); held.lens.position.z = -0.139; held.lens.rotation.y = Math.PI; held.add(held.lens);
  held.position.set(0.2, -0.19, -0.38); held.rotation.set(0.05, 0.12, 0);
}

// ауадағы шаң: тек шам сәулесінде көрінеді
const dust = (() => {
  const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, o: { value: V() }, d: { value: V() }, k: { value: 0 }, px: { value: 1 } },
    vertexShader: `uniform float t,px; uniform vec3 o,d; varying float a;
      void main(){ vec3 b=vec3(5.,2.6,5.); vec3 q=position*b+vec3(sin(t*.11+position.y*9.)*.4,-t*.018,cos(t*.09+position.x*9.)*.4);
      q=o+mod(q-o+b*.5,b)-b*.5; vec3 v=q-o; float l=length(v); float c=dot(v/l,d);
      a=smoothstep(.86,.97,c)*smoothstep(3.6,.6,l)*smoothstep(.15,.5,l); vec4 e=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*e; gl_PointSize=px*(.7+position.z)*3.2/max(.4,-e.z); }`,
    fragmentShader: `uniform float k; varying float a; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.9,.72)*a*k*smoothstep(.5,.1,r)*.32,1.); }`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); return m.uniforms;
})();

// ---------- соңғы өңдеу ----------
const rtOpt = { type: THREE.HalfFloatType };
let rt = new THREE.WebGLRenderTarget(4, 4, { ...rtOpt, samples: 4 });
const rb = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...rtOpt, depthBuffer: false }));
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
const vs = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const blurM = new THREE.ShaderMaterial({
  uniforms: { s: { value: null }, d: { value: new THREE.Vector2() }, th: { value: 0 } }, vertexShader: vs, depthTest: false,
  fragmentShader: `uniform sampler2D s; uniform vec2 d; uniform float th; varying vec2 v;
    vec3 f(vec2 p){ vec3 c=min(texture2D(s,p).rgb,vec3(12.)); return th>0.?c*smoothstep(th,th*2.4,max(c.r,max(c.g,c.b))):c; }
    void main(){ vec3 c=f(v)*.2; for(int i=1;i<5;i++){ float w=.4*exp(-float(i*i)*.16)/1.62; vec2 o=d*float(i)*1.4; c+=(f(v+o)+f(v-o))*w; } gl_FragColor=vec4(c,1.); }`,
});
const postM = new THREE.ShaderMaterial({
  uniforms: { s: { value: null }, b: { value: null }, t: { value: 0 }, ex: { value: 1 }, fear: { value: 0 }, res: { value: new THREE.Vector2() }, glitch: { value: 0 } },
  vertexShader: vs, depthTest: false,
  fragmentShader: `uniform sampler2D s,b; uniform float t,ex,fear,glitch; uniform vec2 res; varying vec2 v;
    float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){ vec2 p=v,c=v-.5; float r2=dot(c,c);
      p+=c*r2*(.03+fear*.05);
      p.x+=glitch*(h(vec2(floor(v.y*60.),floor(t*30.)))-.5)*.06;
      float ca=(.0012+fear*.004+glitch*.01)*(r2*4.+.15);
      vec3 k=vec3(texture2D(s,p+c*ca*4.).r,texture2D(s,p).g,texture2D(s,p-c*ca*4.).b);
      k+=texture2D(b,p).rgb*.55;
      k*=ex*(1.-smoothstep(.12,.62,r2)*(.72+fear*.22));
      k=aces(k*1.15); float l=dot(k,vec3(.3,.59,.11));
      k=mix(k,vec3(l)*vec3(1.02,1.,.95),.16+fear*.24);
      k=pow(k,vec3(1./2.2));
      float n=h(v*res+fract(t*7.13)*911.)-.5; k+=n*(.052+fear*.05)*(1.-l*.6);
      gl_FragColor=vec4(k,1.); }`,
});
let scale = 1, frameMs = 14, frameN = 0;
function resize() {
  const w = innerWidth, h = innerHeight, q = [0.7, 1, 1.6][opt.q], pr = Math.min(devicePixelRatio || 1, q) * (opt.q ? 1 : 0.85) * scale;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  const W = Math.max(2, w * pr | 0), Hh = Math.max(2, h * pr | 0);
  rt.setSize(W, Hh); for (const r of rb) r.setSize(W >> 2 || 1, Hh >> 2 || 1);
  cam.aspect = w / h; cam.updateProjectionMatrix(); postM.uniforms.res.value.set(W, Hh); dust.px.value = Hh / 700;
}
function setQuality() {
  const s = opt.q ? 4 : 0; if (rt.samples !== s) { rt.dispose(); rt = new THREE.WebGLRenderTarget(4, 4, { ...rtOpt, samples: s }); }
  const m = [512, 1024, 2048][opt.q]; if (torch.shadow.mapSize.x !== m) { torch.shadow.mapSize.set(m, m); torch.shadow.map?.dispose(); torch.shadow.map = null; }
  scale = 1; resize();
}
addEventListener('resize', resize);
function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
function draw() {
  renderer.setRenderTarget(rt); renderer.render(scene, cam);
  const u = blurM.uniforms; u.s.value = rt.texture; u.th.value = 0.9; u.d.value.set(1 / rb[0].width, 0); pass(blurM, rb[0]);
  u.s.value = rb[0].texture; u.th.value = 0; u.d.value.set(0, 1 / rb[0].height); pass(blurM, rb[1]);
  postM.uniforms.s.value = rt.texture; postM.uniforms.b.value = rb[1].texture; pass(postM, null);
}

// ---------- күй ----------
const G = { state: 'menu', t: 0, time: 0, herbs: 0, read: new Set(), phase: 0 };
const P = { p: V(10.5, 0, 14.6), yaw: 0, pitch: 0, h: 1.62, bob: 0, bobA: 0, stam: 1, tired: false, bat: 100, on: true, crouch: false, hide: null, vel: V(), burst: 0, stepD: 0, moving: 0 };
const A = { on: false, st: 'patrol', p: V(20, 0, 8), yaw: 0, path: null, pi: 0, repath: 0, wait: 0, see: 0, lastSeen: 99, target: V(), stun: 0, immune: 0, speed: 0, stuck: 0, far: 0, ghost: 0, step: 0, clear: false };
let items = [], dying = 0, flash = 0, nextBolt = 14, nextWhisper = 40, flick = 0, black = 1, blackT = 0, trauma = 0, heartT = 0, tick = 0, holdT = 0, seen = false, scrawlMesh = null;
const D = () => DIFF[opt.d];
const keys = new Set();

// ---------- заттар ----------
const itemGroup = new THREE.Group(); scene.add(itemGroup);
function herbMesh() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.3), M.herb); m.rotation.set(-Math.PI / 2 + 0.05, 0, 0); m.position.y = 0.012 + i * 0.022; m.rotation.z = (i - 1) * 0.16; m.castShadow = true; g.add(m); }
  const s = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 12), M.red); s.position.set(0, 0.03, 0.1); s.scale.set(1.2, 1.2, 1); g.add(s);
  return g;
}
function batMesh() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.06, 12), M.red); b.rotation.z = Math.PI / 2; b.position.set(0, 0.016, s * 0.019); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.02, 12), M.brass); c.rotation.z = Math.PI / 2; c.position.set(0.03, 0.016, s * 0.019); g.add(b, c); }
  return g;
}
function spawnItems() {
  itemGroup.clear(); items = [];
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const add = (kind, at, mesh, ry, id) => { mesh.position.set(at[0], at[1], at[2]); mesh.rotation.y = ry; itemGroup.add(mesh); items.push({ kind, mesh, id, p: V(at[0], at[1] + 0.04, at[2]) }); };
  const rooms = shuffle(Object.keys(SPOTS)).slice(0, 5), used = [];
  for (const r of rooms) { const s = pick(SPOTS[r]); used.push(s); add('herb', s, herbMesh(), rand(0, 6)); }
  let n = 0; for (const b of shuffle(BATS)) { if (n >= D().bats) break; if (used.some(u => Math.hypot(u[0] - b[0], u[2] - b[2]) < 0.35)) continue; add('bat', b, batMesh(), rand(0, 6)); n++; }
  for (const [id, a] of Object.entries(NOTE_AT)) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.21), M.paper); m.geometry.rotateX(-Math.PI / 2); add('note', [a[0], a[1] + 0.006, a[2]], m, a[3], id); }
}

// ---------- интерфейс ----------
const hud = { prompt: $('#prompt'), span: $('#prompt span'), hold: $('#hold'), bar: $('#hold i'), toast: $('#toast'), room: $('#room'), bats: [...document.querySelectorAll('#bat i')] };
$('#herbs').innerHTML = Array(5).fill('<svg viewBox="0 0 26 42"><g fill="none" stroke="#a89552" stroke-width="1.6" stroke-linecap="round"><path d="M13 40V22M13 34C9 26 6 20 4 10M13 34c4-8 7-14 9-24M13 30C11 20 10 14 9 5M13 30c2-10 3-16 4-25"/></g><g fill="#cdb668"><circle cx="4" cy="9" r="2.6"/><circle cx="22" cy="9" r="2.6"/><circle cx="9" cy="5" r="2.6"/><circle cx="17" cy="5" r="2.6"/><circle cx="13" cy="20" r="2.4"/></g><path d="M9 32h8" stroke="#c23a2b" stroke-width="3"/></svg>').join('');
let toastT = 0, roomT = 0, roomId = '';
const toast = (t, s = 2.6) => { hud.toast.textContent = t; hud.toast.style.opacity = 1; toastT = s; };
const goal = t => { $('#goal').textContent = t; };
function refreshGoal() {
  goal(G.phase === 3 ? S.goal3 : G.herbs >= 5 ? S.goal2 : G.read.has('n1') || G.herbs ? S.goal1(G.herbs) : S.goal0);
  document.querySelectorAll('#herbs svg').forEach((e, i) => e.classList.toggle('on', i < G.herbs));
}
const show = (id, v) => { $(id).hidden = !v; };
const mmss = t => `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, '0')}`;

// ---------- тінтуірді ұстау ----------
let everLocked = false, noLock = false, lockTry = 0;
const locked = () => document.pointerLockElement === canvas;
function lock() {
  if (noLock || locked()) return;
  try { const p = canvas.requestPointerLock(); p?.catch?.(lockFail); } catch { lockFail(); }
}
function lockFail() {
  if (locked()) return;
  clearTimeout(lockTry);
  if (everLocked) lockTry = setTimeout(() => { if (G.state === 'play' || G.state === 'story') lock(); }, 900);
  else noLock = true; // бұл терезеде ұстауға болмайды: жебе пернелері мен сүйреу жұмыс істейді
}
document.addEventListener('pointerlockerror', lockFail);
document.addEventListener('pointerlockchange', () => { if (locked()) { everLocked = true; clearTimeout(lockTry); } else if (G.state === 'play') pause(); });

// ---------- ойын барысы ----------
function reset() {
  Object.assign(G, { time: 0, herbs: 0, phase: 0, read: new Set() });
  Object.assign(P, { yaw: 0, pitch: 0, h: 1.62, stam: 1, tired: false, bat: 100, on: true, crouch: false, hide: null, burst: 0 }); P.p.set(10.55, 0, 14.7); P.vel.set(0, 0, 0);
  Object.assign(A, { on: false, st: 'patrol', path: null, see: 0, lastSeen: 99, stun: 0, immune: 0, wait: 0, far: 0, ghost: 0, grace: 0 });
  alb.root.visible = false; alb.root.position.y = 0; dying = 0; holdT = 0; face.intensity = 0; seen = false; nextWhisper = 45; nextBolt = 12; roomId = '';
  for (const d of world.doors) { d.target = d.open = d.front ? 0 : [1, 5, 8].includes(world.doors.indexOf(d)) ? 1 : 0; d.locked = d.front; if (d.bar) d.bar.position.y = 1.12; world.poseDoor(d); }
  for (const c of world.candles) { c.on = true; }
  for (const p of world.portraits) { p.mt.map = X.portraits[p.i][0]; }
  world.stove.lit = false; world.stove.flame.visible = false; world.tv.on = false; world.cradle.target = 0; snd.tvOff(); snd.stopFire();
  if (scrawlMesh) scrawlMesh.visible = false;
  spawnItems(); refreshGoal(); toastT = 0; hud.toast.style.opacity = 0; trauma = 0; flick = 0; fearV = 0;
}
let storyTimers = [];
function begin() {
  snd.start(); snd.mute(false); lock(); reset();
  G.state = 'story'; show('#menu', false); show('#end', false); show('#story', true); show('#hud', false); black = blackT = 1; $('#black').style.opacity = 1;
  const p = $('#story p'); p.textContent = ''; p.style.opacity = 0; storyTimers.forEach(clearTimeout); storyTimers = [];
  INTRO.forEach((t, i) => { storyTimers.push(setTimeout(() => { p.textContent = t; p.style.opacity = 1; if (i === 2) snd.slam({ x: 10.5, y: 1, z: 16 }); }, 300 + i * 4000), setTimeout(() => { p.style.opacity = 0; }, 3100 + i * 4000)); });
  storyTimers.push(setTimeout(enter, 300 + INTRO.length * 4000));
}
function enter() {
  if (G.state !== 'story') return; storyTimers.forEach(clearTimeout);
  show('#story', false); show('#hud', true); G.state = 'play'; blackT = 0; snd.click(); lock();
  if (!locked() && everLocked) pause();
}
function pause() { if (G.state !== 'play') return; G.state = 'pause'; keys.clear(); snd.mute(true); show('#pause', true); $('#resume').focus(); }
function resume() { show('#pause', false); G.state = 'play'; snd.start(); snd.mute(false); lock(); }
function toMenu() { G.state = 'menu'; reset(); for (const s of ['#pause', '#end', '#hud', '#slats', '#note']) show(s, false); show('#menu', true); blackT = 0; snd.mute(false); snd.tension(0); if (locked()) document.exitPointerLock(); menuT = 0; }
function openNote(it) { G.state = 'note'; const n = NOTES[it.id]; $('#note h2').textContent = n.h; $('#note div').textContent = n.t; show('#note', true); snd.paper(); G.read.add(it.id); refreshGoal(); keys.clear(); }
function closeNote() { if (G.state !== 'note') return; show('#note', false); G.state = 'play'; snd.paper(); lock(); if (!locked() && everLocked) lockFail(); }

function finish(win) {
  G.state = 'end'; keys.clear(); show('#hud', false); show('#slats', false); snd.tension(0); snd.stopFire(); snd.tvOff(); A.on = false;
  $('#end h2').textContent = win ? S.win : S.lose; $('#endText').textContent = win ? S.winText : pick(S.tips); $('#endStat').textContent = S.stat(G.herbs, G.read.size, mmss(G.time));
  show('#end', true); if (locked()) document.exitPointerLock(); $('#again').focus();
}

// ---------- әрекет ----------
const look = V();
function candidates() {
  if (P.hide) return [{ label: S.leave, p: null, use: leaveHide }];
  const L = [];
  for (const it of items) L.push({ p: it.p, r: 1.75, w: 0.12, c: it.kind === 'note' ? 0.86 : 0.84, label: { herb: S.herb, bat: S.bat, note: S.read }[it.kind], use: () => take(it) });
  for (const d of world.doors) {
    const p = V(d.x, 1.05, d.z);
    if (d.front) L.push(G.phase === 3 ? { p, r: 1.7, w: 0.2, c: 0.6, label: S.bar, hold: 2.6, use: () => win(d) } : { p, r: 1.7, w: 0, c: 0.8, label: S.front, use: () => { snd.thud(d, 0.4); toast(S.locked); } });
    else L.push({ p, r: 1.75, w: 0, c: 0.72, label: d.target ? S.close : S.open, use: () => toggle(d) });
  }
  for (const h of world.hides) L.push({ p: V(h.x, 1.15, h.z), r: 1.6, w: 0.02, c: 0.8, label: S.hide, use: () => enterHide(h) });
  if (world.tv.on) L.push({ p: world.tv.pos, r: 1.8, w: 0.1, c: 0.8, label: S.tv, use: () => { world.tv.on = false; snd.tvOff(); snd.click(); } });
  if (G.phase < 3) L.push({ p: V(12.0, 0.7, 1.35), r: 2, w: 0.05, c: 0.74, label: S.burn, use: burn });
  return L;
}
function focus() {
  let best = null, bs = -9; const c = candidates(); if (c[0]?.p === null) return c[0];
  for (const k of c) {
    const v = k.p.clone().sub(cam.position), d = v.length(); if (d > k.r + 0.35) continue;
    const dot = v.dot(look) / d; if (dot < k.c) continue;
    const s = dot + k.w - d * 0.06; if (s > bs) { bs = s; best = k; }
  }
  return best;
}
function take(it) {
  if (it.kind === 'note') { openNote(it); return; }
  if (it.kind === 'bat') { if (P.bat > 96) { toast(S.full); return; } P.bat = Math.min(100, P.bat + 50); snd.battery(); toast(S.gotBat); }
  if (it.kind === 'herb') { G.herbs++; snd.herb(); toast(S.gotHerb(G.herbs)); refreshGoal(); onHerb(G.herbs); }
  itemGroup.remove(it.mesh); items.splice(items.indexOf(it), 1);
}
function toggle(d) {
  if (d.target && Math.hypot(P.p.x - d.x, P.p.z - d.z) < 0.55) { const s = d.axis === 'x' ? 'z' : 'x'; P.p[s] += Math.sign(P.p[s] - d[s] || 1) * 0.35; world.collide(P.p, 0.25); }
  d.target = d.target ? 0 : 1; d.speed = 2.4; snd.creak(d, 0.17, 0.7); if (!d.target) setTimeout(() => snd.thud(d, 0.35), 330); noise(d.x, d.z, 4.5);
}
function enterHide(h) {
  P.hide = h; P.yaw = h.yaw; P.pitch = 0; P.on = false; P.vel.set(0, 0, 0); show('#slats', true); snd.creak(h.out, 0.12, 0.4);
  h.caught = A.on && A.st === 'chase' && A.lastSeen < 1.1;
}
function leaveHide() { const h = P.hide; P.p.copy(h.out).setY(0); P.hide = null; show('#slats', false); snd.creak(h.out, 0.12, 0.4); world.collide(P.p, 0.25); }
function burn() {
  if (G.herbs < 5) { toast(S.need(G.herbs)); return; }
  G.phase = 3; world.stove.lit = true; world.stove.flame.visible = true; snd.fire(); snd.sting(0.7); refreshGoal(); toast(S.burnt, 4); trauma = 0.6; flash = opt.flash ? 0.2 : 0.8;
  const d = world.doors.find(q => q.front); d.locked = false;
  for (const c of world.candles) c.on = true;
  A.on = true; A.st = 'wake'; A.wait = D().start; const far = [[20.6, 8], [2, 8]].sort((a, b) => Math.hypot(b[0] - 10.5, b[1] - 13) - Math.hypot(a[0] - 10.5, a[1] - 13))[0]; A.p.set(far[0], 0, far[1]); A.path = null; alb.root.visible = true;
  setTimeout(() => snd.scream(A.p, 1.4, 2.2), 900);
}
function win(d) { d.target = 1; d.speed = 1.6; d.bar.position.y = 0.06; snd.slam(d); snd.creak(d, 0.3, 1.2); G.state = 'won'; A.on = false; alb.root.visible = false; blackT = 1; snd.tension(0); setTimeout(() => finish(true), 1900); }

// ---------- оқиғалар ----------
function wake() { if (A.on) return; A.on = true; A.st = 'patrol'; A.grace = D().grace; relocate(8); alb.root.visible = true; }
function onHerb(n) {
  noise(P.p.x, P.p.z, 3);
  if (n === 1) { setTimeout(() => { const d = world.doors.filter(q => !q.front && q.target && Math.hypot(q.x - P.p.x, q.z - P.p.z) > 2.5).sort((a, b) => Math.hypot(a.x - P.p.x, a.z - P.p.z) - Math.hypot(b.x - P.p.x, b.z - P.p.z))[0]; if (d) { d.target = 0; d.speed = 7; setTimeout(() => snd.slam(d), 130); trauma = 0.35; } for (const c of world.candles) if (c.pos.z < 9) c.on = false; wake(); }, 1600); }
  if (n === 2) setTimeout(() => { if (G.state === 'menu') return; world.tv.on = true; snd.tvOn(world.tv.pos); world.scarePortraits(); }, 3500);
  if (n === 3) { world.cradle.target = 1; if (!scrawlMesh) { scrawlMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.58), new THREE.MeshStandardMaterial({ map: X.scrawl(S.scrawl), transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 })); scrawlMesh.position.set(10.65, 1.6, 7.126); scene.add(scrawlMesh); } scrawlMesh.visible = true; setTimeout(() => snd.whisper(behind(1.2)), 1500); }
  if (n === 4) { flick = 3.2; for (const c of world.candles) c.on = false; for (let i = 0; i < 6; i++) setTimeout(() => { if (G.state === 'play') snd.step(false, false, behind(2.6 - i * 0.3), 'fWood'); }, 1200 + i * 520); }
  if (n === 5) { snd.sting(0.5); noise(P.p.x, P.p.z, 30); }
}
const behind = d => V(P.p.x + Math.sin(P.yaw) * d, 1.4, P.p.z + Math.cos(P.yaw) * d);
function apparition() {
  // бірінші рет: дәліздің түбінде тұрып, жоғалады
  if (seen || A.on || G.time < 14 || roomAt(P.p.x, P.p.z)?.id !== 'hall') return;
  const x = P.p.x > 11 ? 1.3 : 20.7, dx = x - P.p.x, d = Math.abs(dx); if (d < 7 || Math.sign(dx) * look.x < 0.9) return;
  seen = true; A.ghost = 1.7; A.p.set(x, 0, 8); A.yaw = Math.atan2(-dx, 0); alb.root.position.copy(A.p); alb.root.rotation.y = Math.atan2(P.p.x - x, 0); alb.root.visible = true; snd.sting(0.45); if (!P.on && P.bat > 0) P.on = true;
}

// ---------- албастының ақылы ----------
function noise(x, z, r) { if (!A.on || ['chase', 'flee', 'wake'].includes(A.st) || A.grace > 0) return; const p = world.path(A.p.x, A.p.z, x, z); if (p && p.len < r * D().sense * 1.35) { A.st = 'hunt'; A.target.set(x + rand(-0.6, 0.6), 0, z + rand(-0.6, 0.6)); A.path = null; A.wait = 0; } }
function relocate(min) {
  const L = Object.values(WAY).flat().filter(([x, z]) => Math.hypot(x - P.p.x, z - P.p.z) > min && !world.los(x, z, P.p.x, P.p.z)); if (!L.length) return false;
  const [x, z] = pick(L); A.p.set(x, 0, z); A.path = null; return true;
}
function patrolGoal() {
  const here = roomAt(P.p.x, P.p.z)?.id || 'hall', near = Math.random() < D().near + G.herbs * 0.05;
  const r = near ? pick([...NEAR[here], here]) : pick(Object.keys(WAY)); const [x, z] = pick(WAY[r]); A.target.set(x, 0, z); A.path = null;
}
function perceive(dt) {
  const dx = P.p.x - A.p.x, dz = P.p.z - A.p.z, d = Math.hypot(dx, dz);
  A.clear = world.los(A.p.x, A.p.z, P.p.x, P.p.z);
  let v = 0;
  if (!P.hide && A.clear) {
    const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - A.yaw), Math.cos(Math.atan2(dx, dz) - A.yaw)));
    const range = (P.on ? 10 : P.crouch ? 2.6 : 4.6) * (A.st === 'chase' ? 1.7 : 1) * D().sense ** 0.5;
    if (d < range && (ang < 1.15 || A.st === 'chase' || d < 1.3)) v = (1.15 - d / range) * 1.9 * D().sense;
  }
  A.see = clamp(A.see + (v > 0 ? v : -0.4) * dt, 0, 1); A.lastSeen = v > 0 ? 0 : A.lastSeen + dt;
  return d;
}
function follow(dt, sp) {
  A.repath -= dt;
  if (!A.path || A.repath <= 0) { A.path = world.path(A.p.x, A.p.z, A.target.x, A.target.z); A.pi = 1; A.repath = A.st === 'chase' ? 0.3 : 1.5; }
  if (!A.path) return true;
  let q = A.path[A.pi]; if (!q) return true;
  for (const d of world.doors) if (!d.front && !d.col.off && Math.hypot(d.x - A.p.x, d.z - A.p.z) < 0.95) {
    // есік жолдың үстінде тұр ма
    const vx = q[0] - A.p.x, vz = q[1] - A.p.z, t = clamp(((d.x - A.p.x) * vx + (d.z - A.p.z) * vz) / (vx * vx + vz * vz || 1), 0, 1);
    if (Math.hypot(A.p.x + vx * t - d.x, A.p.z + vz * t - d.z) > 0.5) continue;
    if (!d.target) { d.target = 1; d.speed = A.st === 'chase' ? 2.6 : 0.8; if (A.st === 'chase') snd.slam(d); else snd.creak(d, 0.32, 1.5); }
    A.speed = 0; return false;
  }
  let dx = q[0] - A.p.x, dz = q[1] - A.p.z, l = Math.hypot(dx, dz), m = sp * dt;
  while (l <= m) { A.p.x = q[0]; A.p.z = q[1]; m -= l; A.pi++; q = A.path[A.pi]; if (!q) { A.speed = 0; return true; } dx = q[0] - A.p.x; dz = q[1] - A.p.z; l = Math.hypot(dx, dz); }
  A.p.x += dx / l * m; A.p.z += dz / l * m; A.speed = sp;
  turn(Math.atan2(dx, dz), dt, A.st === 'chase' ? 9 : 4);
  return false;
}
const turn = (y, dt, k) => { A.yaw += Math.atan2(Math.sin(y - A.yaw), Math.cos(y - A.yaw)) * Math.min(1, dt * k); };

function think(dt) {
  if (A.ghost > 0) { A.ghost -= dt; alb.animate(dt, 0, 0); if (A.ghost < 0.45) flick = Math.max(flick, 0.5); if (A.ghost <= 0) alb.root.visible = false; return 99; }
  if (!A.on) { if (G.time > 100) wake(); return 99; }
  A.grace = Math.max(0, A.grace - dt); A.immune = Math.max(0, A.immune - dt);
  const d = perceive(dt), face2 = Math.atan2(P.p.x - A.p.x, P.p.z - A.p.z); A.speed = 0;
  // қатты жарық
  if (P.burst > 0.4 && A.clear && d < 7.5 && A.st !== 'flee' && A.immune <= 0 && look.x * (A.p.x - P.p.x) / d + look.z * (A.p.z - P.p.z) / d > 0.93) {
    A.stun += dt * (1.35 - d * 0.07);
    if (A.stun > 0.95) { A.stun = 0; A.st = 'flee'; A.wait = 6.5; A.immune = [5, 8, 12][opt.d]; A.see = 0; A.path = null; snd.scream(A.p, 0.9, 1.4); trauma = 0.4; const L = Object.values(WAY).flat().sort((a, b) => Math.hypot(b[0] - P.p.x, b[1] - P.p.z) - Math.hypot(a[0] - P.p.x, a[1] - P.p.z)); A.target.set(...[pick(L.slice(0, 5))].map(q => [q[0], 0, q[1]])[0]); }
  } else A.stun = Math.max(0, A.stun - dt * 0.7);
  if (A.st !== 'chase' && A.st !== 'flee' && A.st !== 'wake' && A.see >= 1 && A.grace <= 0) { A.st = 'chase'; A.path = null; snd.scream(A.p, 0.75, 1.1); snd.sting(0.8); trauma = 0.5; }
  const slow = A.stun > 0 ? 0.35 : 1;
  switch (A.st) {
    case 'wake': turn(face2, dt, 3); A.wait -= dt; if (A.wait <= 0) { A.st = 'chase'; A.lastSeen = 0; } break;
    case 'patrol':
      if (A.wait > 0) { A.wait -= dt; A.yaw += Math.sin(G.time * 0.8) * dt * 0.8; if (A.wait <= 0) patrolGoal(); }
      else if (follow(dt, D().walk * slow)) A.wait = rand(1.2, 4);
      A.far = d > 9 && !A.clear ? A.far + dt : 0; if (A.far > 26 - G.herbs * 3) { A.far = 0; relocate(6.5); }
      break;
    case 'hunt': if (A.wait > 0) { A.wait -= dt; A.yaw += Math.sin(G.time * 1.7) * dt * 1.8; if (A.wait <= 0) { A.st = 'patrol'; patrolGoal(); } } else if (follow(dt, D().walk * 1.55 * slow)) A.wait = 3.4; break;
    case 'chase': {
      if (P.hide) { const h = P.hide; A.target.copy(h.out); if (!h.caught) { A.st = 'hunt'; A.target.set(h.out.x + rand(-1, 1), 0, h.out.z + rand(-1, 1)); A.path = null; A.see = 0; break; } if (follow(dt, D().chase * slow) || Math.hypot(h.out.x - A.p.x, h.out.z - A.p.z) < 0.6) { leaveHide(); die(); } break; }
      if (A.lastSeen < 1.2 || G.phase === 3) A.target.set(P.p.x, 0, P.p.z);
      const v = D().chase + G.herbs * 0.05; const end = follow(dt, v * slow);
      if (A.lastSeen > (G.phase === 3 ? 99 : 4.2) || (end && A.lastSeen > 1.4 && G.phase !== 3)) { A.st = 'hunt'; A.see = 0.3; A.wait = 3.5; }
      break;
    }
    case 'flee': A.wait -= dt; if (follow(dt, 4.6) || A.wait <= 0) { A.st = G.phase === 3 ? 'chase' : 'patrol'; A.wait = G.phase === 3 ? 0 : 3; } break;
  }
  if (d < 0.82 && A.clear && !P.hide && A.st !== 'flee' && A.st !== 'wake' && A.grace <= 0) die();
  alb.root.position.set(A.p.x, 0, A.p.z); alb.root.rotation.y = A.yaw;
  alb.animate(dt, A.speed, A.st === 'chase' ? 1 : A.st === 'flee' ? 0.4 : 0, A.see > 0.25 && A.st !== 'chase' ? clamp(Math.atan2(Math.sin(face2 - A.yaw), Math.cos(face2 - A.yaw)), -1.1, 1.1) : 0);
  A.step += A.speed * dt; if (A.step > (A.st === 'chase' ? 1.05 : 0.7)) { A.step = 0; snd.step(false, false, V(A.p.x, 0.1, A.p.z), roomAt(A.p.x, A.p.z)?.floor); }
  return d;
}
function die() {
  if (dying || G.state !== 'play') return; G.state = 'dying'; dying = 0.0001; P.hide = null; show('#slats', false); show('#hud', false); alb.root.visible = true; alb.pose = 1; snd.scream(null, 1.5, 1.7); snd.sting(1.3); snd.tension(1);
}

// ---------- ойыншы ----------
function movePlayer(dt) {
  const kd = c => keys.has(c); const lk = 1.9 * dt * opt.sens / 100;
  if (kd('ArrowLeft')) P.yaw += lk; if (kd('ArrowRight')) P.yaw -= lk; if (kd('ArrowUp')) P.pitch += lk * 0.7; if (kd('ArrowDown')) P.pitch -= lk * 0.7;
  P.pitch = clamp(P.pitch, -1.45, 1.45);
  if (P.hide) { P.yaw = P.hide.yaw + clamp(Math.atan2(Math.sin(P.yaw - P.hide.yaw), Math.cos(P.yaw - P.hide.yaw)), -0.75, 0.75); P.pitch = clamp(P.pitch, -0.5, 0.4); P.moving = 0; P.stam = Math.min(1, P.stam + dt * 0.16); return; }
  let f = (kd('KeyW') ? 1 : 0) - (kd('KeyS') ? 1 : 0), s = (kd('KeyD') ? 1 : 0) - (kd('KeyA') ? 1 : 0); const l = Math.hypot(f, s) || 1; f /= l; s /= l;
  const mv = f || s, want = (kd('ShiftLeft') || kd('ShiftRight')) && f > 0 && !P.crouch, run = want && !P.tired;
  P.stam = clamp(P.stam + dt * (run && mv ? -0.2 : 0.13), 0, 1); if (P.stam <= 0) P.tired = true; if (P.stam > 0.35) P.tired = false;
  const sp = mv ? (P.crouch ? 1.1 : run ? 3.7 : P.tired && want ? 1.8 : 2.1) : 0, sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), k = Math.min(1, dt * 9);
  P.vel.x = lerp(P.vel.x, (-sn * f + cs * s) * sp, k); P.vel.z = lerp(P.vel.z, (-cs * f - sn * s) * sp, k);
  const ox = P.p.x, oz = P.p.z, n = Math.ceil(P.vel.length() * dt / 0.1) || 1;
  for (let i = 0; i < n; i++) { P.p.x += P.vel.x * dt / n; P.p.z += P.vel.z * dt / n; world.collide(P.p, 0.25); }
  const m = Math.hypot(P.p.x - ox, P.p.z - oz); P.moving = m / Math.max(dt, 1e-4); P.stepD += m;
  P.bob += m * (run ? 4.1 : 4.7); P.bobA = lerp(P.bobA, clamp(P.moving / 2.4, 0, 1.4), dt * 8);
  if (P.stepD > (P.crouch ? 0.62 : run ? 1.05 : 0.72)) { P.stepD = 0; snd.step(run, P.crouch, null, roomAt(P.p.x, P.p.z)?.floor); if (!P.crouch) noise(P.p.x, P.p.z, run ? 9.5 : 3.1); }
  if (G.phase === 3 && P.p.z > 15.9) finish(true);
}
function camera(dt) {
  P.h = lerp(P.h, P.crouch ? 0.98 : 1.62, Math.min(1, dt * 8)); trauma = Math.max(0, trauma - dt * 0.9);
  const sh = trauma * trauma * 0.05, br = Math.sin(G.t * 1.4) * 0.006, e = P.hide ? P.hide.eye : null;
  cam.position.set((e ? e.x : P.p.x + Math.cos(P.yaw) * Math.cos(P.bob * 0.5) * 0.018 * P.bobA) + rand(-sh, sh), (e ? e.y : P.h + Math.sin(P.bob) * 0.028 * P.bobA) + br + rand(-sh, sh), (e ? e.z : P.p.z - Math.sin(P.yaw) * Math.cos(P.bob * 0.5) * 0.018 * P.bobA) + rand(-sh, sh));
  cam.rotation.set(P.pitch, P.yaw, Math.cos(P.bob * 0.5) * 0.005 * P.bobA + rand(-sh, sh) * 0.7); cam.updateMatrixWorld(); cam.getWorldDirection(look);
}
const aim = V(0, 0, -1), tmp = V();
function lights(dt, dist) {
  const u = dust, on = P.on && !P.hide && G.state !== 'menu';
  const burst = on && keys.has('Space') && P.bat > 1 && G.state === 'play'; P.burst = lerp(P.burst, burst ? 1 : 0, Math.min(1, dt * 9));
  if (on && G.state === 'play') { const b = P.bat; P.bat = Math.max(0, P.bat - dt * (D().drain + P.burst * 13)); if (b > 0 && P.bat <= 0) toast(S.dead); }
  flick = Math.max(0, flick - dt);
  const near = dist < 6 && A.on ? (6 - dist) / 6 : 0; let k = 1;
  if (flick > 0) k = Math.random() < 0.55 ? 0.04 : 0.8; else if (near && Math.random() < near * 0.22) k = 0.25 + Math.random() * 0.5;
  if (opt.flash) k = flick > 0 ? 0.3 : 1 - near * 0.3;
  const low = P.bat < 14 ? 0.35 + P.bat / 14 * 0.65 : 1, dead = P.bat <= 0; const I = on ? (dead ? 3.5 : (30 + P.burst * 95) * low) * k : 0;
  torch.intensity = lerp(torch.intensity, I, Math.min(1, dt * 26)); torch.angle = 0.56 - P.burst * 0.2; torch.color.setHex(dead || P.bat < 14 ? 0xffb765 : P.burst > 0.3 ? 0xfff6e6 : 0xffe9c4);
  spill.intensity = torch.intensity * 0.017; spill.position.copy(cam.position);
  aim.lerp(look, Math.min(1, dt * 13)).normalize();
  tmp.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw)); torch.position.copy(cam.position).addScaledVector(tmp, 0.17).addScaledVector(look, 0.12); torch.position.y -= 0.13; torch.target.position.copy(cam.position).addScaledVector(aim, 7); torch.target.updateMatrixWorld();
  held.visible = G.state !== 'menu' && !P.hide && G.state !== 'dying'; held.lens.visible = torch.intensity > 1; held.position.y = -0.19 + Math.sin(P.bob) * 0.006 * P.bobA; held.position.x = 0.2 + Math.cos(P.bob * 0.5) * 0.006 * P.bobA;
  u.t.value = G.t; u.o.value.copy(torch.position); u.d.value.copy(aim); u.k.value = clamp(torch.intensity / 30, 0, 2);
  // майшамдар мен пеш
  const L = world.candles.filter(c => c.on).map(c => ({ p: c.pos, i: c.base * (0.86 + Math.sin(G.t * 11 + c.pos.x * 9) * 0.08 + Math.random() * 0.09), c: 0xff9440 }));
  for (const c of world.candles) { c.sprite.visible = c.on; if (c.on) { c.sprite.scale.set(0.045, 0.085 + Math.sin(G.t * 9 + c.pos.x) * 0.009, 1); } }
  if (world.stove.lit) { L.push({ p: world.stove.pos, i: 13 * (0.8 + Math.random() * 0.25), c: 0xff6a26 }); world.stove.flame.scale.set(0.5 + Math.random() * 0.05, 0.5 + Math.random() * 0.12, 1); }
  if (world.tv.on) { L.push({ p: world.tv.pos, i: 2.6 * (opt.flash ? 1 : 0.6 + Math.random() * 0.7), c: 0xa9c3ff }); }
  world.tv.mesh.material.color.setHex(world.tv.on ? 0xd5e2ff : 0x050607); if (world.tv.on) X.tv.offset.set(Math.random(), Math.random());
  L.sort((a, b) => a.p.distanceToSquared(cam.position) - b.p.distanceToSquared(cam.position));
  pool.forEach((l, i) => { const s = L[i]; if (s) { l.position.copy(s.p); l.intensity = s.i; l.color.setHex(s.c); } else l.intensity = 0; });
  // найзағай
  nextBolt -= dt; if (nextBolt <= 0) { nextBolt = rand(20, 52); flash = 1; const a = rand(0.4, 1); setTimeout(() => snd.thunder(a), rand(300, 1500)); }
  flash = Math.max(0, flash - dt * 1.9); const fl = flash > 0 ? (opt.flash ? flash * 0.25 : flash * (Math.sin(flash * 26) * 0.35 + 0.65)) : 0;
  eyeAd = lerp(eyeAd, P.hide ? 1.15 : P.on || G.state !== 'play' ? 0 : 0.4, Math.min(1, dt * 1.6)); hemi.intensity = 0.24 + eyeAd + fl * 1.5; M.window.emissiveIntensity = 0.55 + fl * 7; for (const p of world.patches) p.material.opacity = 0.15 + fl * 0.75;
  world.cradle.amp = lerp(world.cradle.amp, world.cradle.target, dt * 0.6); world.cradle.g.rotation.z = Math.sin(G.t * 2.1) * 0.2 * world.cradle.amp;
}

// ---------- негізгі цикл ----------
let eyeAd = 0, last = performance.now(), menuT = 0, fearV = 0, cur = null;
function step(dt) {
  G.t += dt; world.update(dt);
  let dist = 99;
  if (G.state === 'menu') {
    menuT += dt; P.p.set(8.9, 0, 8.1); cam.position.set(8.4 + Math.sin(G.t * 0.13) * 0.12, 1.42 + Math.sin(G.t * 0.6) * 0.012, 8.12); cam.rotation.set(-0.015 + Math.sin(G.t * 0.21) * 0.01, -Math.PI / 2 + 0.2 + Math.sin(G.t * 0.17) * 0.03, 0); cam.updateMatrixWorld(); cam.getWorldDirection(look); aim.copy(look);
    alb.root.visible = true; alb.root.position.set(12.9, 0, 7.72); alb.root.rotation.y = -Math.PI / 2 + 0.05; alb.animate(dt, 0, 0); if (nextBolt > 11) nextBolt = 11;
    face.position.set(11.7, 1.75, 7.45); face.color.setHex(0x9fb4d8); face.intensity = 0.95;
  } else if (G.state === 'play') {
    G.time += dt; movePlayer(dt); camera(dt); apparition(); dist = think(dt);
    // шкафта отырғанда оның сұлбасы көрініп тұрсын
    face.intensity = P.hide && A.on ? 0.5 : 0; if (P.hide) { face.color.setHex(0x8fa6cf); face.position.set(A.p.x + Math.sin(A.yaw) * 0.8, 1.8, A.p.z + Math.cos(A.yaw) * 0.8); }
    if (G.state === 'play') hints(dt);
  } else if (G.state === 'dying') {
    dying += dt; const k = clamp(dying / 0.16, 0, 1); trauma = 1.1; P.pitch = lerp(P.pitch, 0.02, dt * 14); camera(dt);
    alb.animate(dt, 2.4, 1); alb.root.rotation.y = P.yaw; alb.root.position.set(0, 0, 0); alb.root.updateMatrixWorld(true); const h = alb.head.getWorldPosition(V()); const z = lerp(1.1, 0.33, k) - dying * 0.03;
    alb.root.position.set(cam.position.x + look.x * z - h.x, cam.position.y - 0.0 - h.y + 0.02, cam.position.z + look.z * z - h.z); alb.head.rotation.z = Math.sin(dying * 43) * 0.16; alb.head.rotation.x += 0.12;
    face.color.setHex(0xdfe6ff); face.position.copy(cam.position).addScaledVector(look, 0.06); face.position.y -= 0.16; face.intensity = opt.flash ? 0.5 : 0.42 + Math.random() * 0.3;
    if (dying > 1.35) { blackT = 1; black = 1; } if (dying > 2.3) finish(false);
  } else if (G.state === 'won') camera(dt);
  lights(dt, dist);
  if (G.state === 'dying') torch.intensity *= 0.12;
  // дыбыс пен үрей
  const chase = A.on && (A.st === 'chase' || A.st === 'wake'), fear = G.state === 'dying' ? 1 : G.state !== 'play' ? 0 : chase ? clamp(1.15 - dist / 13, 0.45, 1) : clamp(0.75 - dist / 9, 0, 0.7);
  fearV = lerp(fearV, fear, dt * 2.4); snd.tension(fearV); snd.listen(cam.position, look.x, look.z);
  snd.updateVoice(A.on ? A.p : null, chase ? 'chase' : 'calm', A.clear, G.state === 'play' && A.on && A.st !== 'flee');
  heartT -= dt; if (fearV > 0.22 && G.state === 'play' && heartT <= 0) { snd.heart(clamp(fearV * 1.2, 0.2, 1)); heartT = lerp(1.05, 0.42, fearV); }
  tick -= dt; if (tick <= 0) { tick = 1; if (G.state !== 'end') snd.tick({ x: 7.6, y: 1.7, z: 8.7 }); }
  if (G.state === 'play') { nextWhisper -= dt; if (nextWhisper <= 0) { nextWhisper = rand(32, 75); pick([() => snd.whisper(behind(1)), () => snd.creak(behind(4), 0.25, 1.4), () => snd.thud(behind(6), 0.6)])(); } }
  $('#hurt').style.opacity = G.state === 'play' ? fearV * 0.55 : 0;
  black = clamp(black + Math.sign(blackT - black) * dt * 1.1, 0, 1); if (Math.abs(black - blackT) < 0.02) black = blackT; $('#black').style.opacity = black;
  const p = postM.uniforms; p.t.value = G.t; p.ex.value = opt.bri / 100 * 1.25; p.fear.value = fearV; p.glitch.value = G.state === 'dying' ? (opt.flash ? 0 : Math.random() < 0.3 ? 0.16 : 0.02) : flick > 0 && !opt.flash ? 0.12 : 0;
}
function hints(dt) {
  cur = focus(); hud.prompt.hidden = !cur; if (cur) hud.span.textContent = cur.label;
  if (cur?.hold && (keys.has('KeyE') || mouseDown)) { holdT += dt; hud.hold.hidden = false; hud.bar.style.width = `${holdT / cur.hold * 100}%`; if (Math.random() < dt * 5) snd.creak({ x: 10.5, y: 1, z: 16 }, 0.2, 0.3); if (holdT >= cur.hold) { hud.hold.hidden = true; cur.use(); } }
  else { holdT = 0; hud.hold.hidden = true; }
  toastT -= dt; if (toastT < 0) hud.toast.style.opacity = 0;
  const r = roomAt(P.p.x, P.p.z); if (r && r.id !== roomId) { roomId = r.id; hud.room.textContent = r.name; hud.room.style.opacity = 0.8; roomT = 1.9; } roomT -= dt; if (roomT < 0) hud.room.style.opacity = 0;
  hud.bats.forEach((e, i) => e.classList.toggle('on', P.bat > i * 20 + 0.5)); $('#bat').classList.toggle('low', P.bat < 21);
  $('#sta').style.opacity = P.stam < 0.99 ? 1 : 0; $('#sta i').style.width = `${P.stam * 100}%`;
}
function loop(now) {
  requestAnimationFrame(loop);
  const raw = now - last; last = now; if (document.hidden) return;
  const dt = Math.min(0.05, raw / 1000);
  if (G.state !== 'pause' && G.state !== 'note') step(dt);
  draw();
  // баяу Mac-та кескінді өзі азайтады
  if (raw < 200) { frameMs = lerp(frameMs, raw, 0.04); if (++frameN > 110) { frameN = 0; if (frameMs > 23 && scale > 0.55) { scale *= 0.85; resize(); } else if (frameMs < 12 && scale < 1) { scale = Math.min(1, scale * 1.1); resize(); } } }
}

// ---------- енгізу ----------
let mouseDown = false;
function act() { if (G.state === 'story') enter(); else if (G.state === 'note') closeNote(); else if (G.state === 'play') { const c = focus(); if (c && !c.hold) c.use(); } }
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) return;
  const c = e.code, live = ['play', 'note', 'story'].includes(G.state);
  if (live && (['Space', 'Tab'].includes(c) || c.startsWith('Arrow'))) e.preventDefault();
  if (e.repeat) return;
  if (c === 'Escape') { const s = ['#help', '#set'].find(q => !$(q).hidden); if (s) show(s, false); else if (G.state === 'note') closeNote(); else if (G.state === 'play') pause(); return; }
  if (!live) return;
  keys.add(c);
  if (c === 'KeyE') act();
  if (G.state === 'story' && (c === 'Enter' || c === 'Space')) enter();
  if (G.state !== 'play') return;
  if (c === 'KeyF' && !P.hide) { P.on = !P.on; snd.click(); }
  if (c === 'KeyC' && !P.hide) P.crouch = !P.crouch;
});
addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Meta') keys.clear(); });
addEventListener('blur', () => { keys.clear(); mouseDown = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
let drag = false;
addEventListener('mousemove', e => { if (G.state !== 'play' || !(locked() || (noLock && drag))) return; const k = 0.0021 * opt.sens / 100, mx = clamp(e.movementX, -160, 160), my = clamp(e.movementY, -160, 160); P.yaw -= mx * k; P.pitch = clamp(P.pitch - my * k, -1.45, 1.45); });
addEventListener('mousedown', e => { drag = true; if (e.target.closest('button,input,select,label')) return; if (G.state === 'play' && !noLock && !locked()) { lock(); return; } if (['play', 'story', 'note'].includes(G.state) && e.button === 0) { mouseDown = true; act(); } });
addEventListener('mouseup', () => { drag = mouseDown = false; });
addEventListener('contextmenu', e => { if (G.state !== 'menu') e.preventDefault(); });

$('#play').onclick = begin; $('#again').onclick = begin; $('#resume').onclick = resume; $('#quit').onclick = toMenu; $('#toMenu').onclick = toMenu;
$('#openHelp').onclick = $('#pHelp').onclick = () => { show('#help', true); $('#help button').focus(); }; $('#openSet').onclick = $('#pSet').onclick = () => { show('#set', true); $('#sSens').focus(); };
document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => { b.closest('.sheet').hidden = true; }; });
const bind = (id, k, f) => { const e = $(id); e.value = opt[k]; e.oninput = () => { opt[k] = +e.value; save(); f?.(); }; };
bind('#sSens', 'sens'); bind('#sVol', 'vol', () => { snd.start(); snd.setVol(opt.vol / 100); }); bind('#sBri', 'bri'); bind('#sQ', 'q', setQuality);
$('#sFlash').checked = opt.flash; $('#sFlash').onchange = e => { opt.flash = e.target.checked; save(); };
$('#sFull').onchange = e => { (e.target.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { e.target.checked = !!document.fullscreenElement; }); };
document.addEventListener('fullscreenchange', () => { $('#sFull').checked = !!document.fullscreenElement; });
document.querySelectorAll('[name=d]').forEach(r => { r.checked = +r.value === opt.d; r.onchange = () => { opt.d = +r.value; save(); }; });
snd.vol = opt.vol / 100;

// ---------- Mac қосымшасы ----------
function icon() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.beginPath(); g.roundRect(0, 0, 256, 256, 56); g.clip();
  const b = g.createRadialGradient(128, 120, 10, 128, 128, 170); b.addColorStop(0, '#5a1512'); b.addColorStop(1, '#0b0505'); g.fillStyle = b; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#c9c0a8'; g.beginPath(); g.moveTo(128, 40); g.bezierCurveTo(186, 40, 190, 118, 166, 168); g.bezierCurveTo(152, 214, 104, 214, 90, 168); g.bezierCurveTo(66, 118, 70, 40, 128, 40); g.fill();
  g.fillStyle = '#0a0504'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 24, 112, 15, 18, s * 0.2, 0, 7); g.fill(); } g.beginPath(); g.ellipse(128, 172, 13, 25, 0, 0, 7); g.fill();
  g.fillStyle = '#f2ead0'; for (const s of [-1, 1]) { g.beginPath(); g.arc(128 + s * 23, 114, 3.6, 0, 7); g.fill(); }
  g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, k = (i * 37 % 46) / 46; g.strokeStyle = ['#6e5524', '#94763a', '#3f2f14', '#b3924c'][i % 4]; g.lineWidth = 4 + k * 4; g.beginPath(); g.moveTo(128 + s * k * 10, 30 + k * 8); g.bezierCurveTo(128 + s * (50 + k * 40), 40, 128 + s * (34 + k * 62), 150, 128 + s * (38 + k * 72), 262); g.stroke(); }
  return c.toDataURL('image/png');
}
(async () => {
  if (location.protocol === 'app:') { show('#exit', true); $('#exit').onclick = () => window.close(); return; } // бөлек орнатылған нұсқа
  const desk = await window.claude?.use?.('desktop').catch(() => null); const b = $('#install');
  if (desk?.app) { desk.app.dock.setIcon(icon()).catch(() => {}); desk.window?.setOptions({ width: 1280, height: 800, minWidth: 760, minHeight: 480, backgroundColor: '#050403' }).catch(() => {}); return; }
  const paintBtn = s => { b.hidden = s !== 'available' && !(s === 'installed' && desk.install.open); b.textContent = s === 'installed' ? 'Қосымшаны ашу' : 'Mac-қа орнату'; $('#insNote').hidden = s === 'available' || s === 'installed'; b.dataset.s = s; };
  const s = await desk?.install?.state().catch(() => 'unavailable') ?? 'unavailable'; paintBtn(s);
  b.onclick = () => (b.dataset.s === 'installed' ? desk.install.open() : desk.install.request()).then(r => { if (r === 'installed') paintBtn(r); }).catch(console.error);
})();

if (location.hash === '#test') window.__t = { snd, scene, face, G, P, A, D, world, alb, items: () => items, cam, step, draw, begin, enter, keys, opt, torch, THREE, die, burn, take, focus, wake, SPOTS, BATS, NOTE_AT, WAY, set: o => { if ('flick' in o) flick = o.flick; if ('black' in o) black = blackT = o.black; if ('bolt' in o) nextBolt = o.bolt; } };
setQuality(); reset(); blackT = 0; black = 1;
requestAnimationFrame(t => { last = t; loop(t); const l = $('#load'); l.style.opacity = 0; setTimeout(() => l.remove(), 900); });
