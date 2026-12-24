// 動力單元細部檢視：獨立的模型與畫布。支援拆解、剖面、曲軸連動，以及空氣、排氣、電能的路徑示意
import * as THREE from './lib/three-r188.js';
import { studio } from './look.js';
import { MODES, STROKE } from './engine-data.js';

const V3 = THREE.Vector3, rad = Math.PI / 180, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const ease = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
// 曲柄機構尺寸（mm）
const CR = 26.525, ROD = 120, CZ = 130, Q = Math.SQRT1_2, DECK = 168;

const MAT = { metal: [.36, .72], cast: [.6, .42], paint: [.5, .05], carbon: [.5, .1], rubber: [.85, 0] };
const mats = new Map();
const AO = m => { m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = ao;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAO; uniform float uAO;').replace('#include <aomap_fragment>', 'float oc = mix(1., .12 + .88 * vAO, uAO); reflectedLight.indirectDiffuse *= oc; reflectedLight.indirectSpecular *= oc; reflectedLight.directDiffuse *= mix(1., oc, .6); reflectedLight.directSpecular *= oc;');
  s.uniforms.uAO = uAO;
}; return m; };
const uAO = { value: 1 }, uT = { value: 0 };
function mat(c, t, hot) {
  const k = c + t + (hot ? 1 : 0); if (mats.has(k)) return mats.get(k);
  const [r, m] = MAT[t], M = AO(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  if (hot) { M.emissive.set('#8f78ff'); M.emissiveIntensity = .5; } mats.set(k, M); return M;
}
const RED = AO(new THREE.MeshStandardMaterial({ color: '#d2402f', roughness: .7, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
const DIM = new THREE.MeshBasicMaterial({ color: '#aab0e6', transparent: true, opacity: .035, depthWrite: false }), DIMR = DIM;
const LINE = new THREE.LineBasicMaterial({ color: '#0a0914' }), LINED = new THREE.LineBasicMaterial({ color: '#c3c8f5', transparent: true, opacity: .1, depthWrite: false });
const flowMat = (c, front) => new THREE.ShaderMaterial({ transparent: true, depthTest: front, depthWrite: false, uniforms: { t: uT, c: { value: new THREE.Color(c) }, L: { value: 1 }, a: { value: front ? 1 : .5 } },
  vertexShader: 'varying vec2 u; varying vec3 n; void main(){ u = uv; n = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float t, L, a; uniform vec3 c; varying vec2 u; varying vec3 n; void main(){ float w = abs(fract(u.y * 2.) - .5) * 2.; float d = fract(u.x * L / 64. - t * 1.6 + w * .22); float on = smoothstep(.0, .06, d) * (1. - smoothstep(.5, .58, d)); vec3 k = mix(c * .35, c * 1.25 + .12, on); gl_FragColor = vec4(k * (.72 + .28 * abs(normalize(n).z)), a); #include <colorspace_fragment>\n }`.replace(' #include', '\n#include') });

export class Engine {
  /** stage：放置畫布的容器；on：{ pick(id), hover(id), name(id) } */
  constructor(stage, on) {
    this.stage = stage; this.on = on; this.st = { sys: 'pu', part: null, mode: 'all', ex: 0, exT: 0, cut: false, run: false, lab: true, hover: null }; this.a = 0; this.parts = []; this.byId = {}; this.vis = false; this.thumbs = new Map();
    const c = this.canvas = el('canvas'); c.id = 'hdview'; c.tabIndex = 0; c.setAttribute('aria-label', '可拖曳旋轉的動力單元模型');
    this.wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.wires.id = 'hdwires'; this.wires.setAttribute('aria-hidden', 'true'); this.labels = el('div'); this.labels.id = 'hdlabels'; this.tools = el('div'); this.tools.id = 'hdtools'; this.cap = el('div'); this.cap.id = 'hdcap'; this.wait = el('div', '', '細部模型載入中'); this.wait.id = 'hdload'; this.wait.setAttribute('role', 'status');
    this.box = el('div'); this.box.id = 'hd'; this.box.hidden = true; this.box.append(c, this.wires, this.labels, this.tools, this.cap, this.wait); stage.append(this.box); this.ui();
  }
  async load() {
    return this.loading ||= (async () => {
      const [d, r] = await Promise.all([fetch('engine.json').then(r => r.json()), fetch('engine.bin')]); if (!r.ok) throw new Error('engine.bin ' + r.status);
      const rd = r.body.getReader(), buf = new Uint8Array(d.size); let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; buf.set(value, n); n += value.length; this.wait.textContent = `細部模型載入中　${(n / 1e6).toFixed(1)} / ${(d.size / 1e6).toFixed(1)} MB`; }
      this.init(d, buf.buffer); this.ready = true; this.wait.remove();
    })().catch(e => { this.loading = null; this.wait.textContent = '細部模型載入失敗，請重新整理頁面。'; throw e; });
  }
  init(d, buf) {
    const R = this.R = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: false }); R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    const S = this.scene = new THREE.Scene(); S.environment = studio(R); S.environmentRotation = new THREE.Euler(Math.PI / 2, 0, 0); S.environmentIntensity = .95;
    this.cam = new THREE.PerspectiveCamera(26, 1, 20, 20000); this.cam.up.set(0, 0, 1); this.key = new THREE.DirectionalLight(0xffffff, 1.9); S.add(this.key, this.key.target);
    const ctl = this.ctl = new THREE.OrbitControls(this.cam, this.canvas); ctl.enableDamping = !calm; ctl.dampingFactor = .1; ctl.minDistance = 160; ctl.maxDistance = 9000; ctl.zoomSpeed = .7;
    const geos = d.geos.map(g => {
      const q = new Uint16Array(buf, g.o, g.n * 3), p = new Float32Array(g.n * 3); for (let i = 0; i < p.length; i++) p[i] = g.lo[i % 3] + q[i] / 65535 * g.sc[i % 3];
      const pos = new THREE.BufferAttribute(p, 3), Ix = g.w ? Uint32Array : Uint16Array, G = new THREE.BufferGeometry(); G.setAttribute('position', pos); G.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, g.on, g.n * 3), 3, true)); G.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(buf, g.oa, g.n), 1, true)); G.setIndex(new THREE.BufferAttribute(new Ix(buf, g.oi, g.ni), 1));
      if (g.ns != null) { G.addGroup(0, g.ns, 0); G.addGroup(g.ns, g.ni - g.ns, 1); } G.computeBoundingBox(); G.computeBoundingSphere();
      const E = new THREE.BufferGeometry(); E.setAttribute('position', pos); E.setIndex(new THREE.BufferAttribute(new Ix(buf, g.oe, g.ne), 1)); E.boundingSphere = G.boundingSphere; E.boundingBox = G.boundingBox; return { G, E, red: g.ns != null };
    });
    this.items = [];
    d.parts.forEach((p, pi) => {
      const P = { id: p.id, g: p.g, e: new V3(...p.e), pair: p.pair, n: pi + 1, items: [] };
      for (const m of p.m) {
        const { G, E, red } = geos[m.g], o = new THREE.Group(), me = new THREE.Mesh(G), li = new THREE.LineSegments(E, LINE); o.matrixAutoUpdate = false; o.add(me, li); S.add(o);
        const base = new THREE.Matrix4(); if (m.M) base.set(...m.M, 0, 0, 0, 1);
        const it = { p: P, o, me, li, c: m.c, t: m.t, red, base, k: m.k, cut: m.cut || 0, s: m.s || 1 }; P.items.push(it); this.items.push(it);
      }
      P.idm = new THREE.MeshBasicMaterial(); P.idm.color.setRGB(0, 0, (pi + 1) / 255, THREE.LinearSRGBColorSpace); this.parts.push(P); this.byId[p.id] = P;
    });
    // 汽缸內氣體：依行程變色
    this.gas = []; const gg = new THREE.CylinderGeometry(39.4, 39.4, 1, 48).rotateX(Math.PI / 2).translate(0, 0, .5);
    for (const it of this.byId.pistons?.items || []) if (!this.gas.some(g => g.k.y === it.k.y && g.k.s === it.k.s)) { const m = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false })); m.matrixAutoUpdate = false; m.visible = false; S.add(m); this.gas.push({ m, k: it.k, f: STROKE.fire[(it.k.s > 0 ? 'R' : 'L') + (it.k.c + 1)] }); }
    // 路徑
    this.flows = {}; for (const [id, M] of Object.entries(MODES)) this.flows[id] = (M.flow || []).map(f => {
      const g = new THREE.Group(), cv = new THREE.CatmullRomCurve3(f.p.map(q => new V3(...q)), false, 'centripetal'), L = cv.getLength(), T = new THREE.TubeGeometry(cv, Math.max(16, L / 7 | 0), f.r || 7, 10);
      for (const fr of [false, true]) { const m = flowMat(f.c, fr); m.uniforms.L.value = L; const x = new THREE.Mesh(T, m); x.renderOrder = fr ? 12 : 11; g.add(x); } g.visible = false; S.add(g); return g; });
    this.rt = new THREE.WebGLRenderTarget(4, 4); this.ray = new THREE.Raycaster(); this.pointer(); this.pose(); this.paint();
    new ResizeObserver(() => { if (this.vis) { this.size(); this.frame(true); } }).observe(this.box);
  }
  // ---------- 姿態 ----------
  pose() {
    const a = this.a, m = new THREE.Matrix4(), T = new THREE.Matrix4(), k = ease(this.st.ex), off = new V3(), Y = new V3(0, 1, 0);
    for (const it of this.items) {
      const K = it.k; if (!K) m.copy(it.base);
      else if (K.t === 'spin') m.makeRotationY(a * K.f * rad).setPosition(...K.o);
      else if (K.t === 'lspin') m.copy(it.base).multiply(T.makeRotationY(a * K.f * rad));
      else if (K.t === 'valve') { const x = (((a - K.f) % 720) + 720) % 720, [lo, hi, h] = K.v === 'in' ? [340, 580, 11.5] : [130, 375, 10.5]; m.copy(it.base).multiply(T.makeTranslation(0, 0, x > lo && x < hi ? -h * Math.sin(Math.PI * (x - lo) / (hi - lo)) ** 2 : 0)); }
      else { const th = (K.th + a) * rad, h = this.rise(K), px = K.s * Q * h, pz = CZ + Q * h, cx = Math.sin(th) * CR, cz = CZ + Math.cos(th) * CR; if (K.t === 'piston') m.makeRotationY(K.s * Math.PI / 4).setPosition(px, K.y, pz); else m.makeRotationY(Math.atan2(px - cx, pz - cz)).setPosition(cx, K.y, cz); }
      const e = it.p.e; off.set(e.x * it.s, e.y, e.z).multiplyScalar(k); it.o.matrix.copy(m); it.o.matrix.elements[12] += off.x; it.o.matrix.elements[13] += off.y; it.o.matrix.elements[14] += off.z; it.o.matrixWorldNeedsUpdate = true;
    }
    for (const g of this.gas) {
      const x = (((a - g.f) % 720) + 720) % 720, i = Math.floor(x / 180), z0 = this.rise(g.k) + 20, c = STROKE.c[i]; g.i = i;
      g.m.matrix.makeRotationY(g.k.s * Math.PI / 4).setPosition(g.k.s * Q * z0, g.k.y, CZ + Q * z0).multiply(T.makeScale(1, 1, Math.max(3, DECK + 9 - z0))); g.m.matrixWorldNeedsUpdate = true; g.m.material.color.set(c); g.m.material.opacity = i === 0 ? .75 - x / 360 * .5 : i === 1 ? .35 : i === 2 ? .3 + (x - 360) / 600 : .4;
    }
    uAO.value = 1 - .8 * k;
  }
  rise(K) { const p = (K.th + this.a) * rad - K.s * Math.PI / 4; return CR * Math.cos(p) + Math.sqrt(ROD * ROD - (CR * Math.sin(p)) ** 2); }
  lit(p) { const s = this.st, M = MODES[s.mode]; if (s.part) return p.id === s.part; return M.on ? M.on.includes(p.id) : p.id === 'fuel' ? s.sys === 'ers' && !s.cut : s.sys === 'pu' || p.g === 'ers'; }
  shown(it) { return !it.cut || it.cut === (this.st.cut ? 2 : 1); }
  paint() {
    if (!this.R) return; const s = this.st, M = MODES[s.mode];
    for (const it of this.items) {
      const on = this.lit(it.p), v = this.shown(it), solo = s.part && s.solo; it.o.visible = v && (on || !solo && !(M.hide || (s.mode === 'all' && s.sys === 'pu' ? ['fuel'] : [])).includes(it.p.id)); it.on = on;
      it.me.material = on ? it.red ? [mat(it.c, it.t, s.hover === it.p.id && !s.part), RED] : mat(it.c, it.t, s.hover === it.p.id && !s.part) : it.red ? [DIM, DIMR] : DIM; it.li.material = on ? LINE : LINED; it.me.renderOrder = on ? 0 : 5; it.li.renderOrder = on ? 1 : 6;
    }
    for (const [id, l] of Object.entries(this.flows)) for (const g of l) g.visible = id === s.mode && !s.part && s.ex < .02;
    for (const g of this.gas) g.m.visible = s.cut && !s.part && s.ex < .02 && ['all', 'burn'].includes(s.mode) && s.sys === 'pu'; this.stale = true; this.kick();
  }
  // ---------- 鏡頭 ----------
  pts() {
    const o = [], v = new V3(), k = this.st.ex; this.st.ex = this.st.exT; this.pose();
    for (const it of this.items) { if (!this.shown(it) || !this.lit(it.p)) continue; const { min: a, max: b } = it.me.geometry.boundingBox; for (let i = 0; i < 8; i++) o.push(new V3(i & 1 ? a.x : b.x, i & 2 ? a.y : b.y, i & 4 ? a.z : b.z).applyMatrix4(it.o.matrix)); }
    this.st.ex = k; this.pose(); return o;
  }
  frame(keep) {
    if (!this.R) return; const P = this.pts(), M = MODES[this.st.mode], w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!P.length || !w) return;
    const v = this.st.sys === 'ers' && this.st.mode === 'all' ? [-1.05, -1.15, .8] : M.v, z = (keep ? this.cam.position.clone().sub(this.ctl.target) : new V3(...v)).normalize(), x = new V3(0, 0, 1).cross(z).normalize(), y = z.clone().cross(x), big = w > 620;
    const side = big && this.st.lab && !this.st.part ? Math.min(190, w * .17) : 16, top = big ? 66 : 60, bot = (this.cap.offsetHeight || 60) + 18, tv = Math.tan(this.cam.fov * rad / 2), aw = tv * (w - 2 * side) / h, ah = tv * Math.max(80, h - top - bot) / h; let x1 = -1e9, x2 = -1e9, y1 = -1e9, y2 = -1e9;
    for (const q of P) { const a = q.dot(x), b = q.dot(y), c = q.dot(z); x1 = Math.max(x1, a + aw * c); x2 = Math.max(x2, -a + aw * c); y1 = Math.max(y1, b + ah * c); y2 = Math.max(y2, -b + ah * c); }
    const mid = P.reduce((a, q) => a + q.dot(z), 0) / P.length; let D = Math.max((x1 + x2) / 2 / aw, (y1 + y2) / 2 / ah); if (this.st.part) D += (D - mid) * .35;
    const c = x.clone().multiplyScalar((x1 - x2) / 2).addScaledVector(y, (y1 - y2) / 2 + (D - mid) * tv * (top - bot) / h).addScaledVector(z, mid), to = c.clone().addScaledVector(z, D - mid);
    if (calm || !this.cam.position.lengthSq()) { this.cam.position.copy(to); this.ctl.target.copy(c); this.fly = null; } else this.fly = { t: 0, p0: this.cam.position.clone(), p1: to, c0: this.ctl.target.clone(), c1: c }; this.kick();
  }
  size() { const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return; this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.rt.setSize(Math.round(w / 2), Math.round(h / 2)); this.stale = true; }
  // ---------- 編號圖：同時用於點選與找出看得見的標註位置 ----------
  ids() {
    const { width: W, height: H } = this.rt, keep = []; for (const it of this.items) { keep.push(it.me.material); it.me.material = it.p.idm; it.li.visible = false; it.w = it.o.visible; if (!it.on) it.o.visible = false; }
    const g = this.gas.map(g => { const v = g.m.visible; g.m.visible = false; return v; }), f = Object.values(this.flows).flat().map(x => { const v = x.visible; x.visible = false; return v; }), E = this.scene.environment; this.R.setRenderTarget(this.rt); this.R.setClearColor(0, 0); this.R.clear(); this.R.render(this.scene, this.cam); this.R.setRenderTarget(null); this.scene.environment = E;
    this.items.forEach((it, i) => { it.me.material = keep[i]; it.li.visible = true; it.o.visible = it.w; }); this.gas.forEach((x, i) => x.m.visible = g[i]); Object.values(this.flows).flat().forEach((x, i) => x.visible = f[i]);
    const px = new Uint8Array(W * H * 4); this.R.readRenderTargetPixels(this.rt, 0, 0, W, H, px); this.px = { px, W, H }; this.stale = false;
  }
  at(e) { if (this.stale || !this.px) this.ids(); const r = this.canvas.getBoundingClientRect(), { px, W, H } = this.px, x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((1 - (e.clientY - r.top) / r.height) * H); if (x < 0 || y < 0 || x >= W || y >= H) return null; return this.parts[px[(y * W + x) * 4 + 2] - 1] || null; }
  anchors() {
    const s = this.st, w = this.canvas.clientWidth; for (const t of this.tags || []) { t.b.remove(); t.g.remove(); } this.tags = []; if (!s.lab || s.part || w <= 620) return;
    this.ids(); const { px, W, H } = this.px, C = this.parts.map(() => [0, 0, 0]); for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const i = px[(y * W + x) * 4 + 2]; if (i) { const c = C[i - 1]; c[0]++; c[1] += x; c[2] += y; } }
    const want = MODES[s.mode].tag || null; let L = this.parts.filter((p, i) => C[i][0] > (want ? 6 : 26) && (!want || s.ex > .5 || want.includes(p.id))).sort((a, b) => C[b.n - 1][0] - C[a.n - 1][0]).slice(0, Math.min(24, 2 * Math.floor((this.canvas.clientHeight - 210) / 40)));
    this.labels.hidden = false; const best = new Map(L.map(p => [p.n, [1e9, 0, 0]])), fill = (x, y, i) => { let k = 0; for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4], [8, 0], [-8, 0], [0, 8], [0, -8]]) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < W && Y < H && px[(Y * W + X) * 4 + 2] === i) k++; } return k; };
    for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) { const i = px[(y * W + x) * 4 + 2], b = best.get(i); if (!b) continue; const c = C[i - 1], d = Math.hypot(x - c[1] / c[0], y - c[2] / c[0]) - 14 * fill(x, y, i); if (d < b[0]) best.set(i, [d, x, y]); }
    for (const p of L) {
      const b = best.get(p.n); if (b[0] > 1e8) continue; this.ray.setFromCamera(new THREE.Vector2((b[1] + .5) / W * 2 - 1, (b[2] + .5) / H * 2 - 1), this.cam); const hit = this.ray.intersectObjects(p.items.filter(i => i.o.visible).map(i => i.me), false)[0]; if (!hit) continue; const it = p.items.find(i => i.me === hit.object);
      const B = el('button', '', this.on.name(p.id)); B.tabIndex = -1; B.onclick = () => this.on.pick(p.id); B.onmouseenter = () => { s.hover = p.id; this.tint(); }; B.onmouseleave = () => { s.hover = null; this.tint(); };
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = '<path/><circle r="7"/><circle r="2" class="d"/>'; this.labels.append(B); this.wires.append(g); const e = p.e; this.tags.push({ p, b: B, g, it, q: hit.point.sub(new V3(e.x * it.s, e.y, e.z).multiplyScalar(ease(s.ex))), w: B.offsetWidth });
    }
    this.layout(true);
  }
  tint() { for (const it of this.items) if (it.on) it.me.material = it.red ? [mat(it.c, it.t, this.st.hover === it.p.id), RED] : mat(it.c, it.t, this.st.hover === it.p.id); this.kick(); }
  layout(fresh) {
    const show = this.tags?.length && !this.fly && this.st.ex === this.st.exT; this.labels.hidden = !show; this.wires.style.display = show ? '' : 'none'; if (!show) return; const w = this.canvas.clientWidth, h = this.canvas.clientHeight, L = [], R = [], c = new V3(), k = ease(this.st.ex);
    for (const t of this.tags) { const e = t.p.e; c.copy(t.q).add(new V3(e.x * t.it.s, e.y, e.z).multiplyScalar(k)).project(this.cam); t.x = (c.x + 1) / 2 * w; t.y = (1 - c.y) / 2 * h; if (fresh) t.L = t.x < w / 2; (t.L ? L : R).push(t); }
    const top = 78, bot = h - (this.cap.offsetHeight || 60) - 30, cap = Math.max(3, Math.floor((bot - top) / 34)); if (fresh) for (const [a, b] of [[L, R], [R, L]]) while (a.length > cap || a.length > b.length + 3) { a.sort((p, q) => Math.abs(p.x - w / 2) - Math.abs(q.x - w / 2)); const t = a.shift(); t.L = !t.L; b.push(t); }
    for (const [col, left] of [[L, true], [R, false]]) {
      col.sort((a, b) => a.y - b.y); const gap = Math.min(52, (bot - top) / Math.max(1, col.length - 1)); let y = top - gap; for (const t of col) y = t.ly = Math.max(y + gap, t.y); let lim = bot; for (let i = col.length - 1; i >= 0; i--) { col[i].ly = Math.min(col[i].ly, lim); lim = col[i].ly - gap; }
      for (const t of col) { const lx = left ? 18 : w - 18 - t.w, ex = left ? lx + t.w + 6 : lx - 6, kx = left ? ex + 18 : ex - 18, dx = kx - t.x, dy = t.ly - t.y, n = Math.hypot(dx, dy) || 1; t.b.style.transform = `translate(${lx}px,${t.ly - 15}px)`; const [p, a, d] = t.g.children; p.setAttribute('d', `M${ex} ${t.ly}H${kx}L${t.x + dx / n * 7} ${t.y + dy / n * 7}`); for (const q of [a, d]) { q.setAttribute('cx', t.x); q.setAttribute('cy', t.y); } const on = this.st.hover === t.p.id; t.g.classList.toggle('on', on); t.b.classList.toggle('on', on); }
    }
  }
  // ---------- 繪製 ----------
  kick() { this.idle = 0; if (this.vis && !this.raf && !this.busy && this.R) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); } }
  tick(now) {
    this.raf = 0; if (!this.vis) return; this.busy = true; const dt = Math.min(.05, (now - this.last) / 1000), s = this.st; this.last = now; let go = false; const d = s.exT - s.ex;
    if (d) { const k = dt / 1.2; s.ex = calm || Math.abs(d) <= k ? s.exT : s.ex + Math.sign(d) * k; go = true; if (s.ex === s.exT) this.paint(); }
    if (s.run) { this.a = (this.a + dt * 110) % 7200; go = true; } if (d || s.run) this.pose();
    if (this.fly) { const f = this.fly; f.t = Math.min(1, f.t + dt / .9); const e = ease(f.t); this.ctl.target.lerpVectors(f.c0, f.c1, e); this.cam.position.lerpVectors(f.p0, f.p1, e); if (f.t === 1) this.fly = null; go = true; }
    const flow = !calm && !s.part && this.flows[s.mode].some(g => g.visible); if (flow) { uT.value += dt; go = true; }
    const p = this.cam.position.clone(), mv = this.ctl.update() && p.distanceToSquared(this.cam.position) > .02; if (mv || this.fly || d) { this.stale = true; this.dirty = true; } this.draw(); this.busy = false;
    if (this.dirty && !mv && !this.fly && !d) { this.dirty = false; clearTimeout(this.tm); this.tm = setTimeout(() => { this.anchors(); this.draw(); }, 120); }
    if (go || mv || this.idle++ < 3) this.raf = requestAnimationFrame(t => this.tick(t));
  }
  draw() { const c = this.cam, z = c.position.clone().sub(this.ctl.target), x = new V3(0, 0, 1).cross(z).normalize(); this.key.position.copy(c.position).addScaledVector(x, z.length() * .5).add(new V3(0, 0, z.length() * .8)); this.key.target.position.copy(this.ctl.target); this.R.render(this.scene, c); this.layout(); this.strokes(); }
  // ---------- 操作 ----------
  pointer() {
    const c = this.canvas; let down = null, hv = 0; c.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; this.fly = null; this.kick(); }); this.ctl.addEventListener('start', () => { this.fly = null; }); this.ctl.addEventListener('change', () => { if (!this.busy) { this.dirty = true; this.kick(); } });
    c.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch' || hv) return; hv = setTimeout(() => { hv = 0; if (!this.vis || this.fly) return; const p = this.at(e), n = p?.id || null; c.classList.toggle('hit', !!p); c.title = p ? this.on.name(p.id) : ''; if (n !== this.st.hover) { this.st.hover = n; this.tint(); } }, 60); });
    c.addEventListener('pointerleave', () => { if (this.st.hover) { this.st.hover = null; this.tint(); } });
    c.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const p = this.at(e); this.on.pick(p && p.id !== this.st.part ? p.id : null); });
  }
  ui() {
    const s = this.st, B = (n, f, k) => { const b = el('button', '', n); b.onclick = f; if (k) b.dataset.k = k; this.tools.append(b); return b; };
    this.bEx = B('拆解零件', () => this.explode(s.exT ? 0 : 1)); this.bCut = B('剖面', () => { s.cut = !s.cut; this.sync(); this.paint(); this.frame(true); this.dirty = true; }); this.bRun = B('運轉', () => { s.run = !s.run; if (s.run && s.exT) this.explode(0); this.sync(); this.kick(); }); this.bLab = B('標註', () => { s.lab = !s.lab; this.sync(); this.dirty = true; this.frame(true); }); B('重設視角', () => this.frame());
    this.bLab.className = 'lab'; const t = this.txt = el('div', 'tx'); this.sk = el('ul', 'sk'); this.chips = el('div', 'chips scroll'); this.chips.setAttribute('role', 'group'); this.chips.setAttribute('aria-label', '運作方式');
    for (const [id, M] of Object.entries(MODES)) { const b = el('button', '', M.n); b.dataset.id = id; b.onclick = () => this.mode(id); this.chips.append(b); } this.cap.append(t, this.sk, this.chips); this.sync();
  }
  explode(k) { this.st.exT = k; if (k) this.st.run = false; this.sync(); this.paint(); this.dirty = true; this.frame(true); }
  mode(id) { const s = this.st, M = MODES[id]; const had = s.part; s.part = null; s.mode = id; if (M.sys && M.sys !== s.sys) this.on.sys?.(M.sys); if (had) this.on.pick(null); s.cut = !!M.cut; s.run = !!M.run && !calm; s.exT = 0; this.sync(); this.paint(); this.dirty = true; this.frame(); }
  sync() {
    const s = this.st, M = MODES[s.mode], P = (b, v) => b.setAttribute('aria-pressed', !!v); this.bEx.textContent = s.exT ? '組合零件' : '拆解零件'; P(this.bCut, s.cut); P(this.bRun, s.run); P(this.bLab, s.lab); for (const b of this.chips.children) P(b, b.dataset.id === s.mode); this.box.classList.toggle('part', !!s.part);
    const on = [...this.chips.children].find(b => b.dataset.id === s.mode); if (on && this.chips.scrollWidth > this.chips.clientWidth) this.chips.scrollLeft = on.offsetLeft - 60;
    this.txt.textContent = ''; if (M.d && !s.part) { this.txt.append(el('b', '', M.t || M.n), el('p', '', M.d + ' ')); if (M.s && this.on.src) this.txt.lastChild.append(...M.s.map(k => this.on.src(k))); if (M.f) { const u = el('dl'); for (const [k, v] of M.f) { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); u.append(d); } this.txt.append(u); } }
    this.txt.hidden = !this.txt.children.length; this.sk.hidden = !(s.cut && s.sys === 'pu' && ['all', 'burn'].includes(s.mode) && !s.part && !s.exT); this.skv = '';
  }
  strokes() { if (this.sk.hidden) return; const v = this.gas.map(g => g.i).join(''); if (v === this.skv) return; this.skv = v; this.sk.textContent = ''; for (const g of [...this.gas].sort((a, b) => b.k.s - a.k.s || a.k.c - b.k.c)) { const l = el('li'), i = el('i'); i.style.background = STROKE.c[g.i]; l.append(i, `${g.k.s > 0 ? '右' : '左'} ${g.k.c + 1}　${STROKE.n[g.i]}`); this.sk.append(l); } }
  // ---------- 對外 ----------
  async show(sys, part) {
    const s = this.st, first = !this.vis || s.sys !== sys; this.vis = true; this.box.hidden = false; this.stage.classList.add('hd'); if (first) { s.sys = sys; const M = MODES[s.mode]; if (!M.sys || M.sys !== sys) { s.mode = 'all'; s.cut = sys === 'ers'; s.run = false; s.exT = s.ex = 0; } }
    s.part = part || null; s.hover = null; if (!part) s.solo = false; this.sync(); if (!this.ready) { await this.load(); if (!this.vis) return; } if (first || !this.sized) { this.size(); this.sized = true; } this.paint(); this.dirty = true; this.frame(!first); this.kick();
  }
  hide() { if (!this.vis) return; this.vis = false; this.box.hidden = true; this.stage.classList.remove('hd'); this.st.run = false; }
  /** 單一或多個零件的縮圖 */
  shot(key, ids, v, w = 360, h = 270) {
    const s = this.st, R = this.R, keep = { ...s }, pr = R.getPixelRatio(), z = R.getSize(new THREE.Vector2()), cp = this.cam.position.clone(), ct = this.ctl.target.clone(), asp = this.cam.aspect; const vis = this.items.map(i => [i.o.visible, i.me.material, i.li.material]); s.ex = 0; this.pose(); const P = [], one = ids.length === 1 && this.byId[ids[0]].pair;
    for (const it of this.items) { const on = ids.includes(it.p.id) && (it.cut || 0) !== 2 && !(one && it.s < 0); it.o.visible = on; if (!on) continue; it.me.material = it.red ? [mat(it.c, it.t), RED] : mat(it.c, it.t); it.li.material = LINE; const { min: a, max: b } = it.me.geometry.boundingBox; for (let i = 0; i < 8; i++) P.push(new V3(i & 1 ? a.x : b.x, i & 2 ? a.y : b.y, i & 4 ? a.z : b.z).applyMatrix4(it.o.matrix)); }
    const G = this.gas.map(g => { const x = g.m.visible; g.m.visible = false; return x; }), F = Object.values(this.flows).flat().map(g => { const x = g.visible; g.visible = false; return x; }), uo = uAO.value; uAO.value = ids.length > 1 ? 1 : .25;
    const Z = new V3(...v).normalize(), X = new V3(0, 0, 1).cross(Z).normalize(), Y = Z.clone().cross(X), t = Math.tan(this.cam.fov * rad / 2) * .93, ax = t * w / h; let x1 = -1e9, x2 = -1e9, y1 = -1e9, y2 = -1e9; for (const q of P) { const a = q.dot(X), b = q.dot(Y), c = q.dot(Z); x1 = Math.max(x1, a + ax * c); x2 = Math.max(x2, -a + ax * c); y1 = Math.max(y1, b + t * c); y2 = Math.max(y2, -b + t * c); }
    const D = Math.max((x1 + x2) / 2 / ax, (y1 + y2) / 2 / t), C = X.clone().multiplyScalar((x1 - x2) / 2).addScaledVector(Y, (y1 - y2) / 2); this.cam.position.copy(C).addScaledVector(Z, D); C.copy(this.cam.position).addScaledVector(Z, -900); this.cam.lookAt(C); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); this.key.position.copy(this.cam.position).addScaledVector(X, 500).addScaledVector(Y, 900); this.key.target.position.copy(C);
    R.setPixelRatio(1); R.setSize(w, h, false); R.render(this.scene, this.cam); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(this.canvas, 0, 0); const u = c.toDataURL('image/webp', .9); this.thumbs.set(key, u);
    R.setPixelRatio(pr); R.setSize(z.x, z.y, false); Object.assign(s, keep); this.items.forEach((it, i) => { [it.o.visible, it.me.material, it.li.material] = vis[i]; }); this.gas.forEach((g, i) => g.m.visible = G[i]); Object.values(this.flows).flat().forEach((g, i) => g.visible = F[i]); this.cam.aspect = asp; this.cam.updateProjectionMatrix(); this.cam.position.copy(cp); this.ctl.target.copy(ct); this.cam.lookAt(ct); this.pose(); uAO.value = uo; this.pose(); return u;
  }
}
