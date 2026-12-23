// 網站的研究範圍固定為 2026 年賽季，所有資料來源只讀取該年度，不隨新賽季更新。
// 瀏覽器直接讀取：Jolpica（賽曆）、Frankfurter（匯率）、Wikimedia Commons（照片）。
// data/fia-2026.json、data/openf1-2026.json 由 crawler/ 讀取 FIA 文件與 OpenF1 後產生。
const SEASON = 2026, RATE_DAY = '2026-12-04'; // 匯率採賽季最後一站當週的數值
const HOUR = 36e5, DAY = 24 * HOUR;
const JOLPICA = 'https://api.jolpi.ca/ergast/f1/', FX = 'https://api.frankfurter.dev/v2/rate/', COMMONS = 'https://commons.wikimedia.org/w/api.php';
const DOC = 'https://www.fia.com/documents/championships/fia-formula-one-world-championship-14';
const QUOTA = 'https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_b_sporting_-_iss_09_-_2026-10-01.pdf';

// ---------- 讀取：先用未過期的快取，連線失敗時改用舊快取 ----------
const mem = new Map();
function load(url, ttl) {
  const hit = mem.get(url); if (hit && Date.now() - hit.t < ttl) return hit.p;
  const p = read(url, ttl); mem.set(url, { t: Date.now(), p }); p.catch(() => mem.delete(url)); return p;
}
async function read(url, ttl) {
  const key = 'f1:' + url; let old = null; try { old = JSON.parse(localStorage.getItem(key)); } catch {}
  if (old && Date.now() - old.t < ttl) return old.d;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(r.status + ' ' + url);
    const d = await r.json(); try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch {} return d;
  } catch (e) { if (old) return old.d; throw e; }
}
const fia = () => load(`data/fia-${SEASON}.json`, HOUR);

// ---------- 元件 ----------
function el(t, c, x) { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
const add = (p, ...c) => { p.append(...c.filter(x => x != null)); return p; };
const link = (x, u) => { const a = el('a', '', x); a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; };
const num = (n, d = 0) => n.toLocaleString('zh-TW', { maximumFractionDigits: d });
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const stats = l => add(el('div', 'ls'), ...l.filter(Boolean).map(([b, s]) => add(el('div'), el('b', '', b), el('span', '', s))));
const from = (...l) => add(el('p', 'lsrc'), '資料來源：', ...l.flatMap((a, i) => i ? ['、', a] : [a]));
/** 橫條圖。rows：[名稱, 數值, 提示, 顏色] */
function bars(rows, unit) {
  const max = Math.max(1, ...rows.map(r => r[1])), u = el('ul', 'bars');
  for (const [n, v, tip, c] of rows) { const i = el('i'); i.style.width = v / max * 100 + '%'; i.hidden = !v; if (c) i.style.background = c; const li = add(el('li'), el('span', '', n), add(el('div'), i, el('b', '', num(v)))); li.title = `${n}：${num(v)} ${unit}${tip ? '，' + tip : ''}`; u.append(li); }
  return u;
}
function table(head, rows, cls) {
  const t = el('table', cls), h = el('tr'); for (const x of head) { const c = el('th', '', x); c.scope = 'col'; h.append(c); }
  const b = el('tbody'); for (const r of rows) { const tr = el('tr'); r.forEach((x, i) => { const c = x instanceof Node ? x : el(i ? 'td' : 'th', '', x); if (!i) c.scope = 'row'; tr.append(c); }); b.append(tr); }
  return add(el('div', 'tw'), add(t, add(el('thead'), h), b));
}
const more = (label, t) => add(el('details'), el('summary', '', label), t);
/** 一個即時區塊：先顯示讀取中，完成後填入；失敗時可重試 */
function section(title, fill) {
  const s = add(el('section', 'live'), el('h3', '', title)), body = el('div', 'lb'); s.append(body);
  const run = async () => {
    body.setAttribute('aria-busy', 'true'); body.replaceChildren(el('p', 'wait', '資料讀取中'));
    try { body.replaceChildren(...(await fill()).filter(x => x != null)); }
    catch (e) { console.info(e); const b = el('button', '', '重新讀取'); b.onclick = run; body.replaceChildren(add(el('p', 'wait'), '目前無法取得資料。'), b); }
    body.removeAttribute('aria-busy');
  };
  run(); return s;
}

// ---------- 賽曆與物流 ----------
const GP = { Australian: '澳洲', Chinese: '中國', Japanese: '日本', Bahrain: '巴林', 'Saudi Arabian': '沙烏地阿拉伯', Miami: '邁阿密', Canadian: '加拿大', Monaco: '摩納哥', 'Barcelona-Catalunya': '巴塞隆納', Barcelona: '巴塞隆納', Spanish: '西班牙', Austrian: '奧地利', British: '英國', Belgian: '比利時', Hungarian: '匈牙利', Dutch: '荷蘭', Italian: '義大利', Azerbaijan: '亞塞拜然', Singapore: '新加坡', 'United States': '美國', 'Mexico City': '墨西哥', Mexican: '墨西哥', Brazilian: '巴西', 'São Paulo': '聖保羅', 'Las Vegas': '拉斯維加斯', Qatar: '卡達', 'Abu Dhabi': '阿布達比', Portuguese: '葡萄牙', Turkish: '土耳其', 'Emilia Romagna': '艾米利亞-羅馬涅' };
const PLACE = { Malaysia: '馬來西亞' };
export const gp = n => { const [k, at] = n.split(/ Grand Prix(?: in )?/); return (GP[k] || k) + '站' + (at ? `（${PLACE[at] || at}）` : ''); };
function km(a, b) {
  const R = Math.PI / 180, [la, lo, lb, lp] = [a.lat, a.long, b.lat, b.long].map(x => x * R);
  return 12742 * Math.asin(Math.sqrt(Math.sin((lb - la) / 2) ** 2 + Math.cos(la) * Math.cos(lb) * Math.sin((lp - lo) / 2) ** 2));
}
async function logistics() {
  const l = (await load(`${JOLPICA}${SEASON}/races.json?limit=40`, 30 * DAY)).MRData.RaceTable.Races; if (!l.length) throw new Error('賽曆為空');
  const legs = l.slice(1).map((r, k) => ({ a: l[k], b: r, km: km(l[k].Circuit.Location, r.Circuit.Location), gap: Math.round((new Date(r.date) - new Date(l[k].date)) / DAY) })), tight = legs.filter(g => g.gap <= 8), far = legs.reduce((a, g) => g.km > a.km ? g : a, legs[0]);
  const c = el('div', 'legs'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${SEASON} 年各站與前一站的直線距離，最長為${gp(far.a.raceName)}至${gp(far.b.raceName)}，${num(far.km)} 公里`);
  for (const g of legs) { const b = el('i', g.gap <= 8 ? 'hot' : ''); b.style.height = Math.max(2, g.km / far.km * 100) + '%'; const w = add(el('div'), b); w.title = `${gp(g.a.raceName)}至${gp(g.b.raceName)}：${num(g.km)} km，間隔 ${g.gap} 天`; c.append(w); }
  return [el('p', '', `連續週末表示設備須於一週內完成拆卸、運送與組裝。全季最長的一段為${gp(far.a.raceName)}至${gp(far.b.raceName)}，約 ${num(far.km)} km。`),
    stats([[l.length + ' 站', '全季實際舉行的分站數'], [num(legs.reduce((a, g) => a + g.km, 0)) + ' km', '相鄰兩站的直線距離合計'], [tight.length + ' 段', '兩站位於連續週末']]), c,
    add(el('div', 'axis'), el('span', '', gp(l[0].raceName)), el('span', '', gp(l.at(-1).raceName))), add(el('ul', 'lk'), add(el('li'), el('i'), '間隔兩週以上'), add(el('li'), el('i', 'hot'), '連續週末')),
    more('檢視各段距離', table(['路段', '距離', '間隔'], legs.map(g => [`${gp(g.a.raceName)}至${gp(g.b.raceName)}`, num(g.km) + ' km', g.gap + ' 天']))),
    el('p', 'note', '距離為兩座賽道之間的直線距離，未計入實際航線、陸路里程與返回車隊工廠的路程。'), from(link('Jolpica F1', 'https://github.com/jolpica/jolpica-f1'))];
}

// ---------- FIA 文件：升級零件 ----------
const count = (d, f) => { const m = {}; for (const e of d.events) for (const [t, l] of Object.entries(e.teams)) { m[t] ??= 0; m[t] += l.filter(f).length; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
async function upgrades(sys, names, go) {
  const d = await fia(), all = sys === 'all', f = all ? () => true : x => x[1] === sys, T = count(d, f), sum = T.reduce((a, t) => a + t[1], 0), out = [];
  out.push(el('p', '', `車隊須於各站賽前向 FIA 說明新增或修改的零件。${d.season} 年 ${d.events.length} 站共提出 ${num(sum)} 項${all ? '' : '與本系統相關的'}升級。`));
  if (!sum) return [...out, from(link('FIA 文件', DOC))];
  if (all) {
    const m = {}; for (const e of d.events) for (const l of Object.values(e.teams)) for (const [, s] of l) if (names[s]) m[s] = (m[s] || 0) + 1;
    const b = bars(Object.entries(m).sort((a, b) => b[1] - a[1]).map(([s, n]) => [names[s], n]), '項'); out.push(el('h4', '', '依系統'), b, el('h4', '', '依車隊'));
  }
  out.push(bars(all ? T : T.filter(t => t[1]), '項'));
  const ev = d.events.map(e => [gp(e.event), Object.values(e.teams).flat().filter(f).length, Object.entries(e.teams).map(([t, l]) => [t, l.filter(f)]).filter(x => x[1].length).map(([t, l]) => `${t}（${l.map(x => x[0]).join('、')}）`).join('；') || '無']).reverse();
  out.push(more('檢視各站紀錄', table(['分站', '數量', '車隊與零件'], ev, 'long')), el('p', 'note', '零件名稱依車隊提交的英文原文呈現，系統歸屬由本站依名稱判斷。'), from(link(`FIA ${d.season} 年各站 Car Presentation Submissions`, DOC)));
  return out;
}

// ---------- FIA 文件：動力單元配額 ----------
const PU = { pu: [['ICE', '引擎', 4], ['TC', '渦輪', 4], ['EXH', '排氣', 4]], ers: [['MGU-K', 'MGU-K', 3], ['ES', '電池', 3], ['PU-CE', '控制電子', 3]] };
async function units(sys) {
  const { pu, season } = await fia(), E = PU[sys]; if (!pu) throw new Error('尚無動力單元資料');
  const over = pu.rows.filter(r => E.some(([k, , q]) => r.use[k] > q)), top = pu.rows.flatMap(r => E.map(([k, n, q]) => ({ r, n, q, v: r.use[k] }))).reduce((a, x) => x.v > a.v ? x : a);
  const cell = (r, [k, , q]) => { const x = r.use[k] - q, c = el('td', x > 0 ? 'o' + Math.min(x, 3) : '', r.use[k]); if (c.className) c.title = `超過配額 ${x} 具`; return c; };
  const who = r => { const c = add(el('th', '', r.driver), el('span', '', r.team)); c.scope = 'row'; return c; };
  return [el('p', '', `截至 ${season} 年${gp(pu.event)}，${pu.rows.length} 位車手中有 ${over.length} 位至少一項超過配額。用量最高的是 ${top.r.team} 車手 ${top.r.driver} 的${top.n}，共使用 ${top.v} 具，配額為 ${top.q} 具。`),
    table(['車手與車隊', ...E.map(([, n, q]) => `${n}\n配額 ${q}`)], [...pu.rows].sort((a, b) => Math.max(...E.map(([k, , q]) => b.use[k] - q)) - Math.max(...E.map(([k, , q]) => a.use[k] - q))).map(r => [who(r), ...E.map(e => cell(r, e))]), 'pu'),
    add(el('ul', 'lk'), ...['超過 1 具', '超過 2 具', '超過 3 具以上'].map((x, i) => add(el('li'), el('i', 'o' + (i + 1)), x))), from(link(`FIA ${gp(pu.event)}技術代表報告`, pu.url.replace('api.fia.com', 'www.fia.com')), link('FIA 運動規則 B8.2（配額）', QUOTA))];
}

// ---------- 輪胎與進站 ----------
const COMP = { SOFT: ['軟胎', '#d6293e'], MEDIUM: ['中性胎', '#d9a400'], HARD: ['硬胎', 'light-dark(#8b8794,#d5d2dc)'], INTERMEDIATE: ['半雨胎', '#2f9e52'], WET: ['全雨胎', '#2f74d0'] };
async function tyres() {
  const { races } = await load(`data/openf1-${SEASON}.json`, HOUR), sum = {}, stops = races.flatMap(r => r.stops);
  for (const r of races) for (const [k, t] of Object.entries(r.tyres)) sum[k] = t.map((x, i) => x + (sum[k]?.[i] || 0));
  const all = Object.values(sum), sets = all.reduce((a, t) => a + t[0], 0), laps = all.reduce((a, t) => a + t[1], 0), most = races.map(r => [r, Object.values(r.tyres).reduce((a, t) => a + t[0], 0)]).sort((a, b) => b[1] - a[1]);
  const at = r => gp(r.event) + (r.location === 'Kuala Lumpur' ? '（馬來西亞）' : ''), got = Object.entries(COMP).filter(([k]) => sum[k]), rows = got.map(([k, [n, c]]) => [n, sum[k][0], `平均使用 ${num(sum[k][1] / sum[k][0], 1)} 圈`, c]);
  return [el('p', '', `${SEASON} 年 ${races.length} 場正賽共使用約 ${num(sets)} 套輪胎。各站的需求差異明顯，用量最多的${at(most[0][0])}為 ${most[0][1]} 套，最少的${at(most.at(-1)[0])}為 ${most.at(-1)[1]} 套。`),
    stats([[num(sets / races.length) + ' 套', '每場正賽的平均用量'], [num(laps / sets, 1) + ' 圈', '每套輪胎的平均使用圈數'], [median(stops).toFixed(1) + ' 秒', `${num(stops.length)} 次進站的停車時間中位數`]]), el('h4', '', '各配方的使用套數'), bars(rows, '套'),
    more('檢視各配方的平均使用圈數', table(['配方', '套數', '使用情形'], rows.map(r => [r[0], num(r[1]), r[2]]))),
    more('檢視各站用量', table(['分站', ...got.map(([, [n]]) => n), '停車中位數'], races.map(r => [at(r), ...got.map(([k]) => r.tyres[k]?.[0] || 0), r.stops.length ? median(r.stops).toFixed(1) + ' 秒' : '無資料']), 'long')),
    el('p', 'note', '僅計正賽。紅旗後以同一套輪胎重新出發者，合併為一套計算。'), from(link('OpenF1', 'https://openf1.org/'))];
}

/** 各系統顯示的即時區塊 */
export function live(sys, names) {
  const L = [];
  if (sys === 'all') L.push(section('2026 年各站之間的運輸距離', logistics));
  if (sys === 'pu' || sys === 'ers') L.push(section('2026 年各車手的動力單元用量', () => units(sys)));
  if (sys === 'wheel_f' || sys === 'wheel_r') L.push(section('2026 年正賽的輪胎用量', tyres));
  if (sys !== 'ers') L.push(section(sys === 'all' ? '2026 年各隊的升級零件' : '2026 年的升級紀錄', () => upgrades(sys, names)));
  return L;
}

// ---------- 匯率：在外幣金額後補上新臺幣 ----------
const CUR = { 英鎊: 'gbp', 美元: 'usd', 歐元: 'eur' };
export function money(text, node) {
  const m = text.match(/([\d,.]+)(?: 至 ([\d,.]+))? 萬(英鎊|美元|歐元)/); if (!m) return;
  load(`${FX}${CUR[m[3]]}/twd?date=${RATE_DAY}`, 365 * DAY).then(j => {
    const f = x => { const v = parseFloat(x.replace(/,/g, '')) * j.rate; return v >= 1e4 ? [num(v / 1e4, 1), '億'] : [num(Math.round(v / 10) * 10), '萬']; }, a = f(m[1]), b = m[2] && f(m[2]);
    const x = b ? (a[1] === b[1] ? `${a[0]} 至 ${b[0]} ${b[1]}` : `${a.join(' ')}至 ${b.join(' ')}`) : a.join(' ');
    const s = el('span', 'twd', `依 ${j.date} 匯率約合新臺幣 ${x}元`); s.title = '匯率來源：Frankfurter（frankfurter.dev）'; node.append(s);
  }).catch(e => console.info(e));
}

// ---------- 照片：Wikimedia Commons ----------
const plain = h => new DOMParser().parseFromString(h || '', 'text/html').body.textContent.trim();
/** 依檔名取得縮圖、作者與授權。files 一次查完，避免逐張請求 */
export async function commons(files, file) {
  const j = await load(`${COMMONS}?${new URLSearchParams({ action: 'query', titles: [...new Set(files)].sort().map(f => 'File:' + f).join('|'), prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: 960, iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl', format: 'json', formatversion: 2, origin: '*' })}`, 7 * DAY);
  const i = j.query.pages.find(p => p.title === 'File:' + file)?.imageinfo?.[0]; if (!i) throw new Error('找不到照片：' + file);
  const m = i.extmetadata; return { src: i.thumburl, w: i.thumbwidth, h: i.thumbheight, page: i.descriptionurl, by: plain(m.Artist?.value) || '作者未標示', lic: m.LicenseShortName?.value === 'Public domain' ? '公眾領域' : m.LicenseShortName?.value || '' };
}
