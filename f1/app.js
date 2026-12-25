import * as THREE from './lib/three-r188.js';
import { dress, studio, decals, U } from './look.js';
import { SYS, T, SRC } from './data.js';
import { SSRC, KIND, GROUP, K, KN, SC, IDEA, BIG, FLOW, CASE, PHOTOS } from './supply.js';
import { Engine } from './engine.js';
import { HT, HP, DUP } from './engine-data.js';
import { PACKS, T2, P2, ALIAS } from './hd-data.js';
import { live as liveBlocks, money, commons } from './live.js';
Object.assign(SRC, SSRC); Object.assign(T, HT, T2); for (const [k, v] of [...Object.entries(HP), ...Object.entries(P2)]) Object.assign(T[k], v);

const $ = i => document.getElementById(i), V3 = THREE.Vector3;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sysOf = Object.fromEntries(SYS.map(s => [s.id, s])), sysName = Object.fromEntries(SYS.slice(1).map(s => [s.id, s.n]));
const REAR = new Set(['r']);            // ax:'r' 的懸吊零件跟著車尾一起移動
const st = { sys: 'all', part: null, solo: false, ex: 0, exT: 0, aero: 0, aeroT: 0, shell: false, ghost: true, hover: null, cls: false };

// ---------- 場景 ----------
const canvas = $('view');
const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 50, 60000);
cam.up.set(0, 0, 1);
scene.environment = studio(R);
scene.environmentRotation = new THREE.Euler(Math.PI / 2, 0, 0); scene.environmentIntensity = 1;
const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = 3; sun.shadow.radius = 5;
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), new THREE.ShadowMaterial({ opacity: .2 })); ground.receiveShadow = true; scene.add(ground);
const contact = new THREE.Mesh(new THREE.PlaneGeometry(3000, 6200), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, alphaMap: new THREE.TextureLoader().load('ground.png', () => kick()), depthWrite: false, toneMapped: false })); contact.position.set(0, 1400, 0); scene.add(contact);
const ctl = new THREE.OrbitControls(cam, canvas); ctl.enableDamping = !calm; ctl.dampingFactor = .09; ctl.maxDistance = 26000; ctl.minDistance = 300; ctl.zoomSpeed = .7;

// ---------- 材質 ----------
const MAT = {
  paint: { roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .06 }, livery: { roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .05 }, helmet: { roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .04 }, carbon: { roughness: .5, metalness: 0, clearcoat: .45, clearcoatRoughness: .22 },
  metal: { roughness: .32, metalness: .92 }, cast: { roughness: .58, metalness: .6 }, rubber: { roughness: .85, metalness: 0 }, tyre: { roughness: .8, metalness: 0 }, cloth: { roughness: .95, metalness: 0 },
  chrome: { roughness: .05, metalness: 1 }, wood: { roughness: .75, metalness: 0 }, glow: { roughness: .4, metalness: 0 }, screen: { roughness: .3, metalness: 0 },
};
const mats = {};
function mat(c, t, hot) {
  const k = c + t + (hot ? 1 : 0);
  if (!mats[k]) { mats[k] = dress(new THREE.MeshPhysicalMaterial({ color: c, ...MAT[t] }), t); if (t === 'glow' || t === 'screen') { mats[k].emissive.set(c); mats[k].emissiveIntensity = t === 'glow' ? .9 : .35; } if (hot) { mats[k].emissive.set('#8f78ff'); mats[k].emissiveIntensity = .45; } }
  return mats[k];
}
const clsM = {}; const clsOf = id => { const g = K[id] ? KIND[K[id]][2] : 'none', h = st.hover === id; return clsM[g + h] ||= dress(new THREE.MeshStandardMaterial({ color: g === 'none' ? '#8d879c' : GROUP[g][1], roughness: .45, metalness: .05, emissive: h ? '#ffffff' : '#000000', emissiveIntensity: .22 }), 'plain'); };
const ghostM = new THREE.MeshBasicMaterial({ color: '#8f88a3', transparent: true, opacity: .05, depthWrite: false });
const dimM = new THREE.MeshStandardMaterial({ color: '#a9a3ba', transparent: true, opacity: .16, depthWrite: false, roughness: .8 });

// ---------- 載入 ----------
const parts = [], byId = {}, meshes = [];
// 各系統的檢視使用細部模型（選取時才下載），整車檢視仍用原本的零件
const HDS = new Set(PACKS.flatMap(p => p.sys)); let hdDefs = []; const hdBy = {};
const hd = new Engine($('stage'), { pick: id => pick(id), name: id => T[id].n, sys: g => setSys(g, 1, true), src: k => src(k), cls: v => { st.cls = v; }, tint: id => GROUP[K[id] ? KIND[K[id]][2] : '']?.[1] || '#8d879c', legend: Object.values(GROUP).map(g => [g[2], g[1]]) }, PACKS);
const of = g => HDS.has(g) ? hdDefs.filter(p => p.g === g) : parts.filter(p => p.g === g), find1 = id => hdBy[ALIAS[id] || id] || (HDS.has(byId[id]?.g) ? null : byId[id]);
const everything = () => SYS.slice(1).flatMap(s => of(s.id)).filter(p => !DUP.has(p.id));
const need = new THREE.Vector2();
async function bytes(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const rd = r.body.getReader(), ch = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; $('pct').textContent = (n / 1e6).toFixed(1) + ' / 7.2 MB'; $('bar').style.width = Math.min(100, n / 71542) + '%'; }
  const list = JSON.parse(await new Blob(ch).text()).map(t => Uint8Array.from(atob(t), c => c.charCodeAt(0)));
  const o = new Uint8Array(list.reduce((a, c) => a + c.length, 0)); let k = 0; for (const c of list) { o.set(c, k); k += c.length; } return o.buffer;
}
function geo(buf, d) {
  const g = new THREE.BufferGeometry(), q = new Uint16Array(buf, d.o, d.n * 3), p = new Float32Array(d.n * 3);
  for (let i = 0; i < q.length; i++) p[i] = d.lo[i % 3] + q[i] / 65535 * d.sc[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, d.on, d.n * 3), 3, true));
  g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(buf, d.oa, d.n), 1, true));
  g.setIndex(new THREE.BufferAttribute(d.w ? new Uint32Array(buf, d.oi, d.ni) : new Uint16Array(buf, d.oi, d.ni), 1));
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
function build(def, buf) {
  const p = { ...def, sides: [] }; p.e = new V3(...def.e);
  for (const side of def.pair ? [1, -1] : [1]) {
    const root = new THREE.Group(), move = new THREE.Group(), src = side < 0 && def.ml ? def.ml : def.m;
    if (side < 0 && !def.ml) root.scale.x = -1;
    root.add(move); scene.add(root);
    const box = new THREE.Box3();
    for (const d of src) {
      const key = d.o; const g = geoCache[key] || (geoCache[key] = geo(buf, d)); box.union(g.boundingBox);
      const m = new THREE.Mesh(g, mat(d.c, d.t)); m.userData = { p, c: d.c, t: d.t }; m.castShadow = m.receiveShadow = true;
      if (p.piv) { const o = new V3(...p.piv.o), piv = new THREE.Group(); piv.position.copy(o); m.position.copy(o).negate(); piv.add(m); move.add(piv); piv.userData.flap = true; } else move.add(m);
      meshes.push(m);
    }
    const c = anchor(src.map(d => geoCache[d.o]), box.getCenter(new V3())); if (side < 0 && !def.ml) c.x *= -1;
    p.sides.push({ side, root, move, box, c, own: side < 0 && !!def.ml });
  }
  return p;
}
const geoCache = {};
// 標籤線要指在零件表面上：取離中心最近的頂點
function anchor(gs, c) {
  let best = 1e18; const o = c.clone();
  for (const g of gs) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) { const d = (a[i] - c.x) ** 2 + (a[i + 1] - c.y) ** 2 + (a[i + 2] - c.z) ** 2; if (d < best) { best = d; o.set(a[i], a[i + 1], a[i + 2]); } } }
  return o;
}

// ---------- 拆解位置 ----------
const ease = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
function off(p, s, out) {            // 真實座標中的位移
  const S = sysOf[p.g], k = ease(st.ex); out.set(0, 0, 0);
  if (st.sys === 'all') {
    const g = S.g, sx = p.pair ? s.side : Math.sign(Math.round(s.c.x / 60)) || 0;
    out.set(g[0] + (S.x || 0) * sx, g[1] + (p.ax && REAR.has(p.ax) ? 1050 : 0), g[2]).multiplyScalar(k);
    out.x += p.e.x * (p.pair ? s.side : 1) * k * .3; out.y += p.e.y * k * .35; out.z += p.e.z * k * .35;
  } else if (p.g === st.sys) out.set(p.e.x * (p.pair ? s.side : 1), p.e.y, p.e.z).multiplyScalar(k );
  return out;
}
const tmp = new V3(), ax = new V3();
function place() {
  let low = 0;
  for (const p of parts) for (const s of p.sides) {
    off(p, s, tmp); low = Math.min(low, tmp.z);
    s.off = tmp.clone(); s.move.position.set(s.root.scale.x < 0 ? -tmp.x : tmp.x, tmp.y, tmp.z);
    if (p.piv) s.move.children.forEach(c => c.setRotationFromAxisAngle(ax.set(...p.piv.a), p.piv.d * Math.PI / 180 * ease(st.aero)));
  }
  ground.position.z = low - 4; U.uAO.value = st.sys === 'all' ? 1 - ease(st.ex) : 0; contact.material.opacity = .8 * U.uAO.value; contact.visible = U.uAO.value > .01; contact.position.z = 1;
}
const OUTER = new Set(['body', 'floor', 'front', 'rear']), OUTER_ID = new Set(['tub', 'halo', 'f_tyre', 'r_tyre', 'f_rim', 'r_rim']);
const isSys = p => st.sys === 'all' || p.g === st.sys;
// 車輪系統只拆右側那一顆，左側留作輪廓
const live = (p, s) => isSys(p) && !(st.sys.startsWith('wheel') && s.side < 0);
function paint() {
  const hide = st.shell && st.sys === 'all';
  for (const p of parts) for (const s of p.sides) {
    const on = live(p, s), sel = st.part === p.id;
    s.move.traverse(m => {
      if (!m.isMesh) return; const u = m.userData; let M = mat(u.c, u.t, st.hover === p.id && !sel), vis = true, sh = true;
      if (!on) { M = ghostM; vis = st.ghost && !st.solo && (OUTER.has(p.g) || OUTER_ID.has(p.id)); sh = false; }
      else if (st.part && !sel) { M = dimM; vis = !st.solo; sh = false; }
      else if (st.cls && !hide) M = clsOf(p.id);
      else if (hide && (p.g === 'body' || p.id === 'tub' || p.id === 'nose')) { M = dimM; sh = false; }
      m.material = M; m.visible = vis; m.castShadow = sh; m.receiveShadow = sh; m.renderOrder = M === ghostM ? 2 : M === dimM ? 1 : 0;
    });
  }
  kick();
}

// ---------- 鏡頭 ----------
let fly = null;
function corners(k) {
  const keep = st.ex, out = [], o = new V3(); st.ex = k;
  for (const p of parts) for (const s of p.sides) {
    if (!live(p, s) || (st.part && (p.id !== st.part || s.side < 0))) continue;
    off(p, s, o); const f = s.root.scale.x, { min: a, max: b } = s.box;
    for (let i = 0; i < 8; i++) out.push(new V3((i & 1 ? a.x : b.x) * f, i & 2 ? a.y : b.y, i & 4 ? a.z : b.z).add(o));
  }
  st.ex = keep; return out;
}
// 算出剛好把目前零件放進畫面的鏡頭位置
function frame(k = st.exT, keepDir = false) {
  const P = corners(k); if (!P.length) return;
  const z = (keepDir ? cam.position.clone().sub(ctl.target) : new V3(...sysOf[st.sys].v)).normalize(), x = new V3(0, 0, 1).cross(z).normalize(), y = z.clone().cross(x);
  const w = canvas.clientWidth, h = canvas.clientHeight, side = labelled() ? (st.sys === 'all' ? 112 : 128) : 14, top = wide() ? 66 : 58, bot = (wide() ? 26 : 14) + (st.cls ? 40 : 0), tv = Math.tan(cam.fov * Math.PI / 360);
  const aw = tv * (w - 2 * side) / h, ah = tv * (h - top - bot) / h; let x1 = -1e9, x2 = -1e9, y1 = -1e9, y2 = -1e9, zm = -1e9;
  for (const q of P) { const a = q.dot(x), b = q.dot(y), c = q.dot(z); x1 = Math.max(x1, a + aw * c); x2 = Math.max(x2, -a + aw * c); y1 = Math.max(y1, b + ah * c); y2 = Math.max(y2, -b + ah * c); zm = Math.max(zm, c); }
  let D = Math.max((x1 + x2) / 2 / aw, (y1 + y2) / 2 / ah); const mid = P.reduce((a, q) => a + q.dot(z), 0) / P.length;
  if (st.part) D += (D - mid) * .45; D = Math.max(D, zm + 260);
  const c = x.clone().multiplyScalar((x1 - x2) / 2).addScaledVector(y, (y1 - y2) / 2 + (D - mid) * tv * (top - bot) / h).addScaledVector(z, mid), to = c.clone().addScaledVector(z, D - mid);
  if (calm || !cam.position.lengthSq()) { cam.position.copy(to); ctl.target.copy(c); fly = null; } else fly = { t: 0, p0: cam.position.clone(), p1: to, c0: ctl.target.clone(), c1: c };
  kick();
}

// ---------- 標籤 ----------
const wide = () => $('stage').clientWidth > 620;
const labelled = () => wide() && !st.part;
let tags = [];
function makeTags() {
  $('labels').textContent = ''; $('wires').textContent = ''; tags = [];
  const list = st.sys === 'all' ? SYS.slice(1).map(s => ({ id: s.id, n: s.n, go: () => setSys(s.id), ps: parts.filter(p => p.g === s.id) })) : parts.filter(p => p.g === st.sys).map(p => ({ id: p.id, n: T[p.id].n, go: () => pick(p.id), ps: [p] }));
  for (const t of list) {
    const b = document.createElement('button'); b.textContent = t.n; b.tabIndex = -1; b.onclick = t.go;
    b.onmouseenter = () => { if (st.sys !== 'all') { st.hover = t.id; paint(); } }; b.onmouseleave = () => { st.hover = null; paint(); };
    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'path'), dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); dot.setAttribute('r', 2.5);
    $('labels').append(b); $('wires').append(ln, dot); tags.push({ ...t, b, ln, dot });
  }
}
function layoutTags() {
  const show = labelled() && !$('load'), w = canvas.clientWidth, h = canvas.clientHeight; $('labels').hidden = !show; $('wires').style.display = show ? '' : 'none'; if (!show) return;
  const L = [], Rr = [];
  for (const t of tags) {
    const c = new V3(); let n = 0;
    if (st.sys === 'all') { for (const p of t.ps) { const s = p.sides[0]; if (p.pair || t.ps.every(q => !q.pair)) { c.add(s.c).add(s.off); n++; } } if (!n) for (const p of t.ps) { c.add(p.sides[0].c).add(p.sides[0].off); n++; } c.divideScalar(n); }
    else { const s = t.ps[0].sides[0]; c.copy(s.c).add(s.off); }
    c.project(cam); t.x = (c.x + 1) / 2 * w; t.y = (1 - c.y) / 2 * h; t.w ||= t.b.offsetWidth; (t.x < w / 2 ? L : Rr).push(t);
  }
  const cap = Math.max(4, Math.floor((h - 90) / 30));
  for (const [a, b] of [[L, Rr], [Rr, L]]) while (a.length > cap || a.length > b.length + 5) { a.sort((p, q) => Math.abs(p.x - w / 2) - Math.abs(q.x - w / 2)); b.push(a.shift()); }
  for (const [col, left] of [[L, true], [Rr, false]]) {
    col.sort((a, b) => a.y - b.y); const top = 74, bot = h - 34, gap = Math.min(38, (bot - top) / Math.max(1, col.length - 1)); let y = top - gap;
    col.forEach(t => { y = t.ly = Math.max(y + gap, t.y); }); let lim = bot; for (let i = col.length - 1; i >= 0; i--) { col[i].ly = Math.min(col[i].ly, lim); lim = col[i].ly - gap; }
    for (const t of col) {
      const lx = left ? 14 : w - 14 - t.w, ex = left ? lx + t.w : lx, k = left ? ex + 16 : ex - 16;
      t.b.style.transform = `translate(${lx}px,${t.ly - 14}px)`; t.ln.setAttribute('d', `M${ex} ${t.ly}H${k}L${t.x} ${t.y}`); t.dot.setAttribute('cx', t.x); t.dot.setAttribute('cy', t.y);
      const on = st.hover === t.id; t.b.classList.toggle('on', on); t.ln.classList.toggle('on', on);
    }
  }
}

// ---------- 零件縮圖：用同一個模型即時算出來 ----------
const thumbs = new Map(), wait = [];
function shot(key, list, v, w = 360, h = 270) {
  const keep = [], tc = new THREE.PerspectiveCamera(24, w / h, 10, 60000), pts = []; tc.up.set(0, 0, 1);
  for (const m of meshes) { keep.push([m, m.visible, m.material]); m.visible = false; }
  const mv0 = []; for (const p of parts) for (const s of p.sides) { mv0.push([s.move, s.move.position.clone()]); s.move.position.set(0, 0, 0); if (key.startsWith('sys-wheel')) s.move.position.copy(p.e).multiplyScalar(.55); }
  for (const p of list) for (const s of p.sides) { if (s.side < 0 && (list.length === 1 || key.startsWith('sys-wheel'))) continue; s.move.traverse(m => { if (m.isMesh) { m.visible = true; m.material = mat(m.userData.c, m.userData.t); } }); for (let i = 0; i < 8; i++) pts.push(new V3((i & 1 ? s.box.min.x : s.box.max.x) * s.root.scale.x, i & 2 ? s.box.min.y : s.box.max.y, i & 4 ? s.box.min.z : s.box.max.z).add(s.move.position)); }
  const z = new V3(...v).normalize(), x = new V3(0, 0, 1).cross(z).normalize(), y = z.clone().cross(x), t = Math.tan(Math.PI / 15) * .92, ax = t * w / h; let x1 = -1e9, x2 = -1e9, y1 = -1e9, y2 = -1e9;
  for (const q of pts) { const a = q.dot(x), b = q.dot(y), c = q.dot(z); x1 = Math.max(x1, a + ax * c); x2 = Math.max(x2, -a + ax * c); y1 = Math.max(y1, b + t * c); y2 = Math.max(y2, -b + t * c); }
  const D = Math.max((x1 + x2) / 2 / ax, (y1 + y2) / 2 / t); tc.position.copy(x.clone().multiplyScalar((x1 - x2) / 2).addScaledVector(y, (y1 - y2) / 2).addScaledVector(z, D)); tc.lookAt(tc.position.clone().sub(z)); tc.updateMatrixWorld();
  const pr = R.getPixelRatio(), sz = R.getSize(new THREE.Vector2()), sh = sun.castShadow; const ao = U.uAO.value; U.uAO.value = key === 'sys-all' ? 1 : 0; contact.visible = false; ground.visible = false; sun.castShadow = false; sun.position.copy(tc.position).addScaledVector(x, 2000).addScaledVector(y, 4000); sun.target.position.copy(tc.position).addScaledVector(z, -D);
  R.setPixelRatio(1); R.setSize(w, h, false); R.render(scene, tc);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0); thumbs.set(key, c.toDataURL('image/webp', .9));
  R.setPixelRatio(pr); R.setSize(sz.x, sz.y, false); ground.visible = true; sun.castShadow = sh; U.uAO.value = ao; contact.visible = ao > .01;
  for (const [m, vi, ma] of keep) { m.visible = vi; m.material = ma; } for (const [m, q] of mv0) m.position.copy(q);
}
let working = 0; const later = [];
function thumb(key, list, v) {
  const im = el('img'); im.alt = ''; im.width = 360; im.height = 270;
  if (thumbs.has(key)) im.src = thumbs.get(key); else { wait.push([key, list, v, im]); if (!working) working = setTimeout(work, 60); }
  return im;
}
function work() {
  working = 0; if (fly || st.ex !== st.exT || hd.fly || hd.st.ex !== hd.st.exT) { working = setTimeout(work, 120); return; }
  let redraw = false; const t0 = performance.now(); while (wait.length && performance.now() - t0 < 24) { const [k, l, v, im] = wait.shift(); if (!im.isConnected) continue; if (!thumbs.has(k)) { if (HDS.has(l[0]?.g) && !/^sys-[a-z_]+$/.test(k)) { if (!hd.ready || !hd.pk.cfg.sys.includes(l[0].g)) { later.push([k, l, v, im]); continue; } thumbs.set(k, hd.shot(k, l.map(p => p.id), v)); redraw = true; } else shot(k, l, v); } im.src = thumbs.get(k); } if (redraw && hd.vis) hd.draw();
  if (!hd.vis) draw(); if (wait.length) working = setTimeout(work, 30);
}

// ---------- 說明區 ----------
function el(t, c, x) { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
const src = k => { const a = el('a', 'src', '來源'); a.href = SRC[k][1]; a.target = '_blank'; a.rel = 'noopener'; a.title = SRC[k][0]; a.setAttribute('aria-label', '來源：' + SRC[k][0]); return a; };
const add = (p, ...c) => { p.append(...c.filter(Boolean)); return p; };
const block = (h, ...c) => add(el('section', 'blk'), el('h3', '', h), ...c);
function mark(f) { if (!f.m) return null; const m = el('i', 'mark'); m.style.cssText = `left:${f.m[0]}%;top:${f.m[1]}%;width:${f.m[2] * 2}%`; return m; }
function photo(id) {
  const f = PHOTOS[id]; if (!f) return null;
  if (f.c) return remote(f);
  const g = el('figure', 'photo'), w = el('div', 'pw'), im = el('img'); im.src = f.f; im.alt = f.cap; im.width = f.w; im.height = f.h; const m = mark(f);
  const c = el('figcaption', '', f.cap + ' '), a = el('a', '', `${f.by}，${f.lic}`); a.href = f.url; a.target = '_blank'; a.rel = 'noopener'; c.append(a); return add(g, add(w, im, m), c);
}
/** Wikimedia Commons 的照片：圖檔、作者與授權由 API 取得，無法讀取時不顯示 */
function remote(f) {
  const g = el('figure', 'photo'), w = el('div', 'pw'), im = el('img'), c = el('figcaption', '', f.cap + ' '); im.alt = f.cap; im.width = f.w; im.height = f.h; add(g, add(w, im, mark(f)), c);
  const drop = () => { g.parentNode?.classList.add('solo'); g.remove(); }; im.onerror = drop;
  commons(Object.values(PHOTOS).flatMap(p => p.c || []), f.c).then(m => { im.width = m.w; im.height = m.h; im.src = m.src; const a = el('a', '', [m.by, m.lic].filter(Boolean).join('，')); a.href = m.page; a.target = '_blank'; a.rel = 'noopener'; c.append(a, '，Wikimedia Commons'); }).catch(e => { console.info(e); drop(); });
  return g;
}
function partView(I) {
  const id = st.part, d = T[id], p = find1(id), k = K[id], list = of(st.sys), i = list.indexOf(p);
  const back = el('button', 'back', '返回' + sysOf[st.sys].n); back.onclick = () => pick(null);
  const hero = add(el('div', 'hero'), add(el('div', 'ht'), back, el('h2', '', d.n), el('p', 'en', d.en), d.s ? el('span', 'tag', '位置示意') : null), thumb(id, [p], sysOf[st.sys].v));
  const big = BIG[id] || (d.f[0] && [d.f[0][1], d.f[0][0], d.f[0][2]]);
  const nums = el('div', 'nums'); if (big) nums.append(add(el('div', 'big'), el('b', '', big[0]), add(el('span', '', big[1] + ' '), src(big[2])))); for (const [k, v, s] of d.f) if (!big || v !== big[0]) nums.append(add(el('div'), el('b', '', v), add(el('span', '', k + ' '), src(s))));
  const body = el('div', 'body');
  body.append(block('功能', el('p', '', d.w)), block('設計理念', el('p', '', d.y)));
  body.append(block('材質', el('p', '', d.m)));
  I.append(hero, add(el('div', 'cols' + (PHOTOS[id] ? '' : ' solo')), photo(id), body)); if (nums.children.length) I.append(nums);
  if (k) {
    const s = add(el('section', 'scm'), el('h3', '', '供應鏈')), Q = KIND[k]; s.append(add(el('div', 'kind'), el('b', '', k), add(el('p', '', Q[0] + '：' + Q[1] + (KN[id] || '') + ' '), src('FIA'))));
    if (SC[id]) { const t = el('dl'); for (const [h, v, r] of SC[id]) t.append(add(el('div'), el('dt', '', h), add(el('dd', '', v + ' '), src(r)))); for (const d of t.querySelectorAll('dd')) money(d.firstChild.data, d); s.append(t); }
    if (IDEA[id]) s.append(add(el('div', 'idea'), el('b', '', IDEA[id][0]), el('p', '', IDEA[id][1]))); I.append(s);
  }
  const A = el('div', 'act'), so = el('button', '', '僅顯示此零件'), nx = el('button', 'go', '下一個：' + T[list[(i + 1) % list.length].id].n); so.setAttribute('aria-pressed', st.solo); so.onclick = () => { st.solo = !st.solo; so.setAttribute('aria-pressed', st.solo); if (hd.vis) { hd.st.solo = st.solo; hd.paint(); } else paint(); }; nx.onclick = () => pick(list[(i + 1) % list.length].id); I.append(add(A, so, nx));
}
function card(key, n, sub, list, v, go, id) {
  const b = add(el('button', 'card'), thumb(key, list, v), el('b', '', n), el('span', '', sub)); b.onclick = go;
  if (id) { const h = x => () => { if (hd.vis) { hd.st.hover = x; if (hd.ready) hd.tint(); } else { st.hover = x; paint(); } }; b.onmouseenter = h(id); b.onmouseleave = h(null); } return b;
}
function extras(L) {
  const whole = st.sys === 'all', ps = (whole ? everything() : of(st.sys)).filter(p => K[p.id]);
  const s = add(el('section', 'kinds'), el('h3', '', 'FIA 如何將零件進行分類？'), add(el('p', '', whole ? '分類決定各零件可自行製造、向其他車隊採購，或僅能使用指定供應商。以下依本模型的零件統計。 ' : '分類決定各零件可自行製造、向其他車隊採購，或僅能使用指定供應商。 '), src('FIA')));
  if (whole) {
    const bar = el('div', 'share'), key = el('ul', 'key');
    for (const [g, [n, c]] of Object.entries(GROUP)) { const q = ps.filter(p => KIND[K[p.id]][2] === g).length, i = el('i'); i.style.cssText = `flex:${q};background:${c}`; bar.append(i); const li = el('li'), d = el('i'); d.style.background = c; key.append(add(li, d, el('b', '', q), el('span', '', n))); }
    s.append(bar, key);
  }
  const kd = el('div', 'kg');
  for (const [c, [n, t, g]] of Object.entries(KIND)) {
    const q = ps.filter(p => K[p.id] === c); if (!q.length) continue;
    const d = add(el('div'), el('b', '', c), el('h4', '', n), el('p', '', t)); d.style.borderTop = '6px solid ' + GROUP[g][1];
    if (whole) d.append(el('p', 'eg', q.length + ' 種零件')); else { const l = el('div', 'eg'); for (const p of q) { const b = el('button', '', T[p.id].n); b.onclick = () => pick(p.id); l.append(b); } d.append(l); } kd.append(d);
  }
  L.append(add(s, kd));
  if (PHOTOS[st.sys]) L.append(add(el('div', 'cols solo'), photo(st.sys)));
  L.append(...liveBlocks(st.sys, sysName));
  const f = FLOW[st.sys]; if (f) { const o = el('ol'); for (const [a, b, r] of f[1]) o.append(add(el('li'), el('b', '', a), add(el('p', '', b + ' '), src(r)))); L.append(add(el('section', 'trip'), el('h3', '', f[0]), o)); }
  for (const c of [CASE[st.sys] || []].flat()) L.append(add(el('section', 'case'), el('span', 'kick', '案例'), el('h3', '', c.t), ...c.p.map((x, i) => add(el('p', '', x + ' '), ...(i ? c.s.slice(1) : c.s.slice(0, 1)).map(src)))));
}
function panel() {
  const I = $('info'), L = $('plist'), S = sysOf[st.sys]; I.textContent = L.textContent = ''; wait.length = 0; $('panel').dataset.view = st.part ? 'part' : st.sys === 'all' ? 'all' : 'sys';
  if (st.part) { partView(I); return; }
  I.append(add(el('div', 'hero'), add(el('div', 'ht'), el(st.sys === 'all' ? 'h1' : 'h2', '', st.sys === 'all' ? '拆解 2026 年 F1 賽車' : S.n), el('p', '', S.d), st.sys === 'all' ? el('span', 'tag', '研究範圍：2026 年賽季') : null), thumb('sys-' + st.sys + (HDS.has(st.sys) ? '-hd' : ''), st.sys === 'all' ? parts : of(st.sys).filter(p => !(PACKS.find(k => k.sys.includes(st.sys) && !k.strokes)?.modes.all.hide || []).includes(p.id)), S.v)));
  const g = el('div', 'cards'); L.append(g);
  if (st.sys === 'all') for (const s of SYS.slice(1)) { const l = parts.filter(p => p.g === s.id); g.append(card('sys-' + s.id, s.n, of(s.id).length + ' 種零件', l, s.v, () => setSys(s.id))); }
  else for (const p of of(st.sys)) g.append(card(p.id, T[p.id].n, T[p.id].en, [p], S.v, () => pick(p.id), p.id));
  extras(L);
}
function ui() {
  for (const b of $('rail').children) b.setAttribute('aria-current', b.dataset.id === st.sys);
  $('play').textContent = st.exT > .5 ? '組合零件' : st.sys === 'all' ? '拆解整車' : '拆解零件';
  $('aero').hidden = !['all', 'front', 'rear'].includes(st.sys); $('aero').setAttribute('aria-pressed', !!st.aeroT); $('cls').setAttribute('aria-pressed', st.cls); $('legend').hidden = !st.cls; $('shell').hidden = st.sys !== 'all'; $('shell').setAttribute('aria-pressed', st.shell); $('ghost').hidden = st.sys === 'all'; $('ghost').setAttribute('aria-pressed', st.ghost);
}
function hash(h, part) { if (part && sysOf[h]) h = 'part-' + h; try { if (location.hash.slice(1) !== h) history.replaceState(null, '', '#' + h); } catch {} }
function setSys(id, ex = id === 'all' ? 0 : 1, kept) {
  st.sys = id; st.part = null; st.solo = false; st.hover = null; st.exT = ex; if (id !== 'all') { st.ex = calm ? ex : 0; }
  if (HDS.has(id)) { st.ex = ex; fly = null; if (kept) hd.st.sys = id; else hd.show(id).then(woke, console.error); panel(); ui(); hash(id); } else { hd.hide(); makeTags(); panel(); ui(); paint(); place(); frame(ex); hash(id.replace('_', '-')); }
  const c = $('rail').querySelector('[aria-current=true]'); if (c) $('rail').scrollTo({ left: c.offsetLeft - $('rail').offsetLeft - 80, behavior: calm ? 'auto' : 'smooth' }); $('panel').scrollTop = 0;
}
function woke() { if (later.length) { wait.push(...later.splice(0)); if (!working) working = setTimeout(work, 60); } }
function pick(id) {
  if (id && find1(id).g !== st.sys) setSys(find1(id).g);
  st.part = id; st.hover = null; if (!id) st.solo = false; panel(); if (hd.vis) hd.show(st.sys, id).then(woke, console.error); else { paint(); frame(st.exT, true); } $('panel').scrollTop = 0; hash((id || st.sys).replace('_', '-'), !!id);
}
function route() { const r = location.hash.slice(1).replace('-', '_'), h = r.replace('part_', ''); if (sysOf[r]) setSys(r); else if (find1(h)) pick(find1(h).id); else setSys('all'); }

// ---------- 繪製：有變化才畫 ----------
const was = new V3(); let raf = 0, last = 0, idle = 0, inTick = false, frames = 0;
function kick() { idle = 0; if (!raf && !inTick && !hd.vis) { last = performance.now(); raf = requestAnimationFrame(tick); } }
function tick(now) {
  raf = 0; inTick = true; const dt = Math.min(.05, (now - last) / 1000); last = now; let busy = false;
  for (const k of ['ex', 'aero']) { const d = st[k + 'T'] - st[k]; if (d) { const s = dt / (k === 'ex' ? 1.1 : .4); st[k] = calm || Math.abs(d) <= s ? st[k + 'T'] : st[k] + Math.sign(d) * s; busy = true; place(); } }
  if (fly) { fly.t = Math.min(1, fly.t + dt / .9); const e = ease(fly.t); ctl.target.lerpVectors(fly.c0, fly.c1, e); cam.position.lerpVectors(fly.p0, fly.p1, e); if (fly.t === 1) fly = null; busy = true; }
  was.copy(cam.position); const moved = ctl.update() && was.distanceToSquared(cam.position) > .25; draw(); inTick = false; if (busy || moved || idle++ < 3) raf = requestAnimationFrame(tick);
}
function draw() {
  frames++;
  const t = ctl.target, z = ground.position.z; sun.position.set(t.x + 2600, t.y - 2200, z + 7000); sun.target.position.set(t.x, t.y, z);
  const c = sun.shadow.camera; if (c.right !== 4800) { c.left = c.bottom = -4800; c.right = c.top = 4800; c.near = 500; c.far = 14000; c.updateProjectionMatrix(); }
  R.render(scene, cam); layoutTags();
}
function size() { const w = $('stage').clientWidth, h = $('stage').clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }

// ---------- 操作 ----------
const ray = new THREE.Raycaster(), mv = new THREE.Vector2(); let down = null, hov = 0;
function hit(e) {
  const r = canvas.getBoundingClientRect(); mv.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(mv, cam);
  const ok = meshes.filter(m => m.visible && m.material !== ghostM && !(st.sys === 'all' && m.material === dimM)); const h = ray.intersectObjects(ok, false)[0]; return h ? h.object.userData.p : null;
}
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; fly = null; kick(); });
canvas.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch' || hov) return; hov = setTimeout(() => { hov = 0; const p = hit(e), n = p ? p.id : null; canvas.classList.toggle('hit', !!p); if (st.sys === 'all') { canvas.title = p ? sysOf[p.g].n : ''; } else canvas.title = p ? T[p.id].n : ''; if (n !== st.hover) { st.hover = n; paint(); } }, 50); });
canvas.addEventListener('pointerleave', () => { clearTimeout(hov); hov = 0; if (st.hover) { st.hover = null; paint(); } });
canvas.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const p = hit(e); if (!p) { if (st.part) pick(null); } else if (st.sys === 'all') setSys(p.g); else pick(p.id === st.part ? null : p.id); });
ctl.addEventListener('change', () => { if (!raf && !inTick) kick(); }); ctl.addEventListener('start', () => { fly = null; });
$('play').onclick = () => { st.exT = st.exT > .5 ? 0 : 1; ui(); frame(st.exT, true); };
$('aero').onclick = () => { st.aeroT = st.aeroT ? 0 : 1; ui(); kick(); };
$('shell').onclick = () => { st.shell = !st.shell; ui(); paint(); };
$('cls').onclick = () => { st.cls = !st.cls; ui(); paint(); frame(st.exT, true); };
for (const [, c, n] of Object.values(GROUP)) { const i = el('i'); i.style.background = c; $('legend').append(add(el('li'), i, n)); }
$('ghost').onclick = () => { st.ghost = !st.ghost; ui(); paint(); };
$('home').onclick = () => frame(st.exT);
$('openAbout').onclick = () => $('dlgAbout').showModal();
$('openList').onclick = () => { $('dlgList').showModal(); find(); };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });
function find() {
  const q = $('q').value.trim().toLowerCase(), o = $('res'); o.textContent = '';
  for (const p of everything()) { const d = T[p.id], s = sysOf[p.g].n; if (q && !(d.n + d.en + s + d.w + d.m).toLowerCase().includes(q)) continue; const b = el('button', '', d.n); b.append(el('small', '', s + '　' + d.en)); b.onclick = () => { $('dlgList').close(); pick(p.id); }; o.append(b); }
  if (!o.children.length) o.append(el('p', '', '查無符合的零件，請更換關鍵字。'));
}
$('q').addEventListener('input', find);
addEventListener('keydown', e => { if (e.target.closest?.('#hdcap,#hdtools') || document.querySelector('dialog[open]') || e.target.matches?.('input')) return; const i = SYS.findIndex(s => s.id === st.sys); if (e.key === 'ArrowRight') setSys(SYS[(i + 1) % SYS.length].id); else if (e.key === 'ArrowLeft') setSys(SYS[(i + SYS.length - 1) % SYS.length].id); else if (e.key === 'Escape') st.part ? pick(null) : setSys('all'); });
addEventListener('hashchange', () => { if (parts.length) route(); });
for (const s of SYS) { const b = el('button', '', s.n); b.dataset.id = s.id; b.onclick = () => setSys(s.id); $('rail').append(b); }
for (const [n, u] of Object.values(SRC)) { const li = el('li'), a = el('a', '', n); a.href = u; a.target = '_blank'; a.rel = 'noopener'; li.append(a); $('srcs').append(li); }

try {
  const [defs, buf, hp] = await Promise.all([fetch('parts.json').then(r => r.json()), bytes('mesh.json'), Promise.all(['engine-parts.json', 'hd/parts.json'].map(f => fetch(f).then(r => r.json())))]); hdDefs = hp.flat(); for (const p of hdDefs) hdBy[p.id] = p;
  for (const d of defs) { const p = build(d, buf); parts.push(p); byId[p.id] = p; }
  await decals(); size(); $('load').remove(); route(); cam.position.copy(fly ? fly.p1 : cam.position); if (fly) { ctl.target.copy(fly.c1); fly = null; } kick();
  const ro = new ResizeObserver(() => { size(); if (!hd.vis) frame(st.exT, true); }); ro.observe($('stage'));
} catch (e) { $('load').replaceChildren(el('p', '', '模型沒有載入成功，請重新整理頁面。'), el('p', '', String(e.message || e))); }
window.car = { hd, get frames() { return frames; }, st, setSys, pick, draw, place, cam, ctl };
