// 外觀：塗裝、碳纖維、輪胎字樣、攝影棚打光。圖案依零件在車上的座標（mm）計算，因此拆開後仍留在原本的位置
import * as THREE from './lib/three-r188.js';
const lin = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
export const U = { uAO: { value: 1 }, uSide: { value: null }, uTop: { value: null }, uTyre: { value: null } };
const FONT = 'italic 700 PXpx Saira, "Arial Narrow", sans-serif', f = px => FONT.replace('PX', px);
// 側面貼圖：y -1200 至 4100、z 0 至 1060；上排為右側、下排為左側
function sideTex() {
  const W = 4096, s = W / 5300, H = Math.round(1060 * s), c = document.createElement('canvas'); c.width = W; c.height = H * 2; const g = c.getContext('2d');
  for (const L of [0, 1]) {
    const t = (txt, y, z, px, a = 1, al = 'center') => { g.save(); g.translate((L ? 4100 - y : y + 1200) * s, H * L + (1060 - z) * s); g.globalAlpha = a; g.font = f(px * s); g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(txt, 0, 0); g.restore(); };
    t('26', 2930, 838, 150); t('TEARDOWN', 1560, 512, 96); t('2026', 3790, 850, 78); t('2026', -720, 175, 62); t('26', -330, 420, 120);
  }
  const x = new THREE.CanvasTexture(c); x.anisotropy = 8; return x;
}
// 上方貼圖：x -700 至 700、y -1200 至 4100
function topTex() {
  const s = .8, c = document.createElement('canvas'); c.width = 1120; c.height = 4240; const g = c.getContext('2d');
  const t = (txt, x, y, px, sy = 1) => { g.save(); g.translate((x + 700) * s, (4100 - y) * s); g.scale(1, sy); g.font = f(px * s); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(txt, 0, 0); g.restore(); };
  t('26', 0, -690, 132, 1.5); t('TEARDOWN 2026', 0, 3944, 74, .8);
  const x = new THREE.CanvasTexture(c); x.anisotropy = 8; return x;
}
function tyreTex() {
  const W = 2048, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  // 紅色通道＝黃色標線，綠色通道＝白字
  g.fillStyle = '#f00'; for (const o of [0, .5]) { g.fillRect((o + .17) * W, 44, .24 * W, 34); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; for (const o of [0, .5]) { g.fillStyle = '#f00'; g.font = '700 74px Saira, sans-serif'; g.save(); g.translate((o + .085) * W, 62); g.scale(.95, 1); g.fillText('MEDIUM', 0, 0); g.restore(); g.fillStyle = '#0f0'; g.font = '700 40px Saira, sans-serif'; g.fillText('18 INCH', (o + .455) * W, 62); }
  const x = new THREE.CanvasTexture(c); x.wrapS = THREE.RepeatWrapping; x.anisotropy = 8; return x;
}
export function decals() {
  const set = () => { for (const [k, m] of [['uSide', sideTex], ['uTop', topTex], ['uTyre', tyreTex]]) { U[k].value?.dispose(); U[k].value = m(); } };
  set(); return Promise.race([new Promise(r => setTimeout(r, 2500)), Promise.all([document.fonts.load('italic 700 60px Saira', 'TEARDOWN26'), document.fonts.load('700 60px Saira', 'MEDIUM')]).then(set).catch(() => {})]);
}
const HEAD = `varying float vAO; varying vec3 vP; varying vec3 vQ; varying float vFl; uniform float uAO; uniform sampler2D uSide, uTop, uTyre;
float edge(float d){ float w = max(fwidth(d), .6); return smoothstep(-w, w, d); }
float weave(){ vec3 a = abs(vQ); vec2 u = (a.x > a.y && a.x > a.z ? vP.yz : a.y > a.z ? vP.xz : vP.xy) / 7.; float k = clamp(1.6 - 2.4 * max(fwidth(u.x), fwidth(u.y)), 0., 1.);
  vec2 i = floor(u), q = fract(u) - .5; float w = step(2., mod(i.x + i.y, 4.)); float s = w > .5 ? q.x : q.y; return mix(1., (w > .5 ? 1.45 : .62) * (1. - 1.1 * s * s), k); }`;
const LIVERY = `
  { vec3 A = ${lin('#4a22b8')}, A2 = ${lin('#2a1273')}, K = ${lin('#0e0e12')}, L = ${lin('#c9f24b')}, W = ${lin('#f4f3f8')};
    float x = abs(vP.x), y = vP.y, z = vP.z; vec3 n = normalize(vQ);
    // 主要分界：車鼻低、座艙升高，再由側箱斜切至車尾
    float b = 188. + 212. * smoothstep(-1150., 900., y) + 16. * smoothstep(900., 1500., y) + max(0., y - 1780.) * .42 * smoothstep(1780., 1900., y);
    float d = z - b;
    float wing = step(3500., y);
    float so = 0.; vec3 c = mix(K, mix(A2, A, smoothstep(-20., 260., d)), edge(d)); float metal = edge(d);
    float ln = edge(d) * edge(13. - d); c = mix(c, L, ln * (1. - wing)); metal *= 1. - ln; so = ln * (1. - wing);
    if (wing > .5 || y < -480. && x > 140.) { float e = z - (wing > .5 ? 700. - (y - 3780.) * .5 : 150. + (y + 1000.) * .2); c = mix(K, A, edge(e)); metal = edge(e); float q = edge(e) * edge(9. - e); c = mix(c, L, q); metal *= 1. - q; so = q; }
    float sg = sign(n.x * vFl); float m = 0.;
    if (abs(n.x) > .45) { vec2 uv = vec2(sg > 0. ? (y + 1200.) / 5300. : (4100. - y) / 5300., (z / 1060. + (sg > 0. ? 1. : 0.)) * .5); m = texture2D(uSide, uv).a; }
    else if (n.z > .3 || n.y < -.3 && n.z > .1) m = texture2D(uTop, vec2((vP.x * vFl + 700.) / 1400., (y + 1200.) / 5300.)).a;
    c = mix(c, W, m); metal *= 1. - m;
    diffuseColor.rgb = c * mix(weave(), 1., clamp(max(metal, max(so, m)), 0., 1.)); vMet = metal * .55; }`;
const KIND = {
  livery: ['float vMet = 0.;' + LIVERY, 'metalnessFactor = vMet; roughnessFactor = mix(.36, .3, vMet);'],
  carbon: ['diffuseColor.rgb *= .42 * weave();', ''],
  helmet: [`{ float z = vP.z - (vP.y - 1535.) * .25; vec3 W = ${lin('#f4f3f8')}, A = ${lin('#4a22b8')}, L = ${lin('#c9f24b')}, K = ${lin('#0e0e12')}; vec3 c = mix(K, A, edge(z - 668.)); c = mix(c, L, edge(z - 778.)); c = mix(c, W, edge(z - 790.)); c = mix(c, A, edge(24. - abs(vP.x)) * edge(z - 800.)); diffuseColor.rgb = c; }`, ''],
  tyre: [`vec2 tc = vP.yz - (vP.y < 1700. ? vec2(0., 352.5) : vec2(3400., 355.)); float tr = length(tc), ta = atan(tc.y, tc.x) / -6.2831853 * vFl; float wl = step(.4, vQ.x);
    { vec2 uv = vec2(ta, clamp((tr - 262.) / 66., 0., 1.)); vec4 t = texture2D(uTyre, uv, -1.); float in_ = step(262., tr) * step(tr, 328.) * wl; diffuseColor.rgb = mix(diffuseColor.rgb, ${lin('#e9b41c')}, t.r * in_); diffuseColor.rgb = mix(diffuseColor.rgb, ${lin('#e8e8ea')}, t.g * in_);
      diffuseColor.rgb *= mix(1., .82, wl * smoothstep(.35, .5, abs(fract(tr / 11.) - .5)) * step(328., tr) * step(tr, 346.)); if (tr > 340.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.034), .6); }`, 'if (tr > 340.) roughnessFactor = .96; else roughnessFactor = .62;'],
};
export function dress(m, kind) {
  const [c, r] = KIND[kind] || ['', ''];
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAO; varying vec3 vP; varying vec3 vQ; varying float vFl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = ao; vP = position; vQ = normal; vFl = sign(determinant(mat3(modelMatrix)));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <color_fragment>', '#include <color_fragment>\n' + c).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + r)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>' + (kind === 'livery' ? '\n{ float g = smoothstep(0., .4, vMet); material.clearcoat *= mix(.32, 1., g); material.clearcoatRoughness = mix(.2, .07, g); }' : ''))
      .replace('#include <aomap_fragment>', `float oc = mix(1., vAO, uAO); float os = clamp(oc * 1.25, 0., 1.); reflectedLight.indirectDiffuse *= oc; reflectedLight.indirectSpecular *= os * os; reflectedLight.directDiffuse *= mix(1., oc, .55); reflectedLight.directSpecular *= os;
      #ifdef USE_CLEARCOAT
      clearcoatSpecularIndirect *= os * os;
      #endif`);
  };
  m.customProgramCacheKey = () => 'dress-' + (KIND[kind] ? kind : 'plain'); return m;
}
// 攝影棚：長條燈箱沿著車身方向排列，讓曲面出現連續的反光
export function studio(R) {
  const s = new THREE.Scene(), box = (w, h, d, x, y, z, i, c = '#ffffff') => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); return m; };
  const room = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 p; void main(){ float h = p.y; vec3 c = h > 0. ? mix(vec3(.30,.31,.35), vec3(.10,.10,.13), smoothstep(0., .7, h)) : mix(vec3(.30,.30,.33), vec3(.16,.155,.17), smoothstep(0., -.5, h)); gl_FragColor = vec4(c, 1.); }' })); s.add(room);
  box(2.2, .2, 26, 0, 13, 0, 3.4); box(.9, .2, 26, -6.5, 12, 0, 6); box(.9, .2, 26, 6.5, 12, 0, 6);
  box(.2, 2.2, 22, -17, 5.5, 0, 3.2, '#f3f0ff'); box(.2, 2.2, 22, 17, 5.5, 0, 3.2, '#fff8ee'); box(12, 3, .2, 0, 6, 19, 1.5); box(12, 3, .2, 0, 6, -19, 1.5);
  const t = new THREE.PMREMGenerator(R).fromScene(s, .012).texture; return t;
}
