// 即時資料。瀏覽器直接讀取：Jolpica（賽曆）、OpenF1（輪胎與進站）、Open-Meteo（天氣）、Frankfurter（匯率）、Wikimedia Commons（照片）。
// data/fia.json 由 crawler/fia.py 每日讀取 FIA 文件後產生。
const HOUR = 36e5, DAY = 24 * HOUR;
const JOLPICA = 'https://api.jolpi.ca/ergast/f1/', OPENF1 = 'https://api.openf1.org/v1/', METEO = 'https://api.open-meteo.com/v1/forecast', FX = 'https://api.frankfurter.dev/v2/rate/', COMMONS = 'https://commons.wikimedia.org/w/api.php';
const DOC = 'https://www.fia.com/documents/championships/fia-formula-one-world-championship-14';
const QUOTA = 'https://www.formula1.com/en/latest/article/how-many-power-unit-components-has-each-driver-used-in-2026-so-far.6DLZYWn0uEpsB0409mFRTF';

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
const fia = () => load('data/fia.json', HOUR);

// ---------- 元件 ----------
function el(t, c, x) { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
const add = (p, ...c) => { p.append(...c.filter(x => x != null)); return p; };
const link = (x, u) => { const a = el('a', '', x); a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; };
const num = (n, d = 0) => n.toLocaleString('zh-TW', { maximumFractionDigits: d });
const day = d => { const [, m, n] = d.split('-').map(Number); return `${m} 月 ${n} 日`; }; // 以賽曆日期為準，不換算時區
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
const when = r => new Date(`${r.date}T${r.time || '12:00:00Z'}`);
function km(a, b) {
  const R = Math.PI / 180, [la, lo, lb, lp] = [a.lat, a.long, b.lat, b.long].map(x => x * R);
  return 12742 * Math.asin(Math.sqrt(Math.sin((lb - la) / 2) ** 2 + Math.cos(la) * Math.cos(lb) * Math.sin((lp - lo) / 2) ** 2));
}
/** Jolpica 尚未收錄的賽季，改用 OpenF1 的賽曆，再以賽道資料補上經緯度 */
async function upcoming(y, now) {
  const [m, c] = await Promise.all([load(`${OPENF1}meetings?year=${y}`, 12 * HOUR), load(`${JOLPICA}circuits.json?limit=100`, 7 * DAY)]);
  const low = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), pool = [...now.map(r => r.Circuit), ...c.MRData.CircuitTable.Circuits];
  const find = x => pool.find(k => [x.location, x.circuit_short_name].map(low).some(n => low(k.Location.locality) === n || low(k.circuitName).includes(n)));
  const l = m.filter(x => / Grand Prix$/.test(x.meeting_name) && !x.is_cancelled).map(x => ({ season: String(y), raceName: x.meeting_name, date: x.date_end.slice(0, 10), time: x.date_end.slice(11, 19) + 'Z', Circuit: find(x), from: 'OpenF1' })).sort((a, b) => a.date.localeCompare(b.date));
  if (l.some(r => !r.Circuit)) throw new Error('賽道經緯度不完整'); return l;
}
async function calendar() {
  const races = async y => (await load(`${JOLPICA}${y}/races.json?limit=40`, 12 * HOUR)).MRData.RaceTable.Races;
  const y = new Date().getFullYear(), future = r => when(r) > Date.now() - 3 * HOUR;
  let l = await races(y);
  if (!l.some(future)) { let n = await races(y + 1).catch(() => []); if (!n.length) n = await upcoming(y + 1, l).catch(() => []); if (n.length) l = n; }
  return { l, i: l.findIndex(future) };
}
async function weather(r) {
  const L = r.Circuit.Location, d = (when(r) - Date.now()) / DAY, q = `${METEO}?latitude=${L.lat}&longitude=${L.long}&timezone=auto&`;
  if (d < 14) { const j = (await load(`${q}daily=temperature_2m_max,precipitation_probability_max&start_date=${r.date}&end_date=${r.date}`, 3 * HOUR)).daily; return [`${Math.round(j.temperature_2m_max[0])} °C`, `正賽日最高氣溫預報，降雨機率 ${j.precipitation_probability_max[0]}%`]; }
  const j = (await load(`${q}current=temperature_2m`, HOUR)).current; return [`${Math.round(j.temperature_2m)} °C`, `${L.locality} 目前氣溫`];
}
async function logistics() {
  const { l, i } = await calendar(); if (!l.length) throw new Error('賽曆為空');
  const legs = l.slice(1).map((r, k) => ({ a: l[k], b: r, km: km(l[k].Circuit.Location, r.Circuit.Location), gap: Math.round((new Date(r.date) - new Date(l[k].date)) / DAY) })), tight = legs.filter(g => g.gap <= 8), far = legs.reduce((a, g) => g.km > a.km ? g : a, legs[0]);
  const out = [];
  if (i >= 0) {
    const r = l[i], w = await weather(r).catch(() => null), n = Math.ceil((when(r) - Date.now()) / DAY);
    out.push(add(el('p'), `下一站為 ${r.season} 年${gp(r.raceName)}，於 ${day(r.date)}在 ${r.Circuit.circuitName} 舉行。`), stats([[n > 0 ? num(n) + ' 天' : '比賽日', '距離正賽'], i ? [num(legs[i - 1].km) + ' km', `與前一站${gp(l[i - 1].raceName)}的直線距離`] : null, w]));
  } else out.push(el('p', '', `${l[0].season} 年賽季已結束，下一季賽曆尚未提供。`));
  const max = far.km, c = el('div', 'legs'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${l[0].season} 年各站與前一站的直線距離，最長為${gp(far.a.raceName)}至${gp(far.b.raceName)}，${num(far.km)} 公里`);
  for (const g of legs) { const b = el('i', g.gap <= 8 ? 'hot' : ''); b.style.height = Math.max(2, g.km / max * 100) + '%'; const w = add(el('div'), b); w.title = `${gp(g.a.raceName)}至${gp(g.b.raceName)}：${num(g.km)} km，間隔 ${g.gap} 天`; c.append(w); }
  out.push(el('h4', '', `${l[0].season} 年各站之間的運輸距離`), el('p', '', `全季 ${l.length} 站，相鄰兩站的直線距離合計約 ${num(legs.reduce((a, g) => a + g.km, 0))} km。其中 ${tight.length} 段為連續週末，設備須於一週內完成拆卸、運送與組裝。最長的一段為${gp(far.a.raceName)}至${gp(far.b.raceName)}，約 ${num(far.km)} km。`), c,
    add(el('div', 'axis'), el('span', '', gp(l[0].raceName)), el('span', '', gp(l.at(-1).raceName))), add(el('ul', 'lk'), add(el('li'), el('i'), '間隔兩週以上'), add(el('li'), el('i', 'hot'), '連續週末')),
    more('檢視各段距離', table(['路段', '距離', '間隔'], legs.map(g => [`${gp(g.a.raceName)}至${gp(g.b.raceName)}`, num(g.km) + ' km', g.gap + ' 天']))),
    el('p', 'note', '距離為兩座賽道之間的直線距離，未計入實際航線、陸路里程與返回車隊工廠的路程。'), from(link('Jolpica F1', 'https://github.com/jolpica/jolpica-f1'), ...(l[0].from ? [link('OpenF1', 'https://openf1.org/')] : []), link('Open-Meteo', 'https://open-meteo.com/')));
  return out;
}

// ---------- FIA 文件：升級零件 ----------
const count = (d, f) => { const m = {}; for (const e of d.events) for (const [t, l] of Object.entries(e.teams)) { m[t] ??= 0; m[t] += l.filter(f).length; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
async function upgrades(sys, names, go) {
  const d = await fia(), all = sys === 'all', f = all ? () => true : x => x[1] === sys, T = count(d, f), sum = T.reduce((a, t) => a + t[1], 0), last = d.events.at(-1), out = [];
  out.push(el('p', '', `車隊須於各站賽前向 FIA 說明新增或修改的零件。截至 ${d.season} 年${gp(last.event)}，共提出 ${num(sum)} 項${all ? '' : '與本系統相關的'}升級。`));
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
  // 配額為 2026 年的數值，其他年度僅顯示用量
  const quota = season === 2026;
  const cell = (r, [k, , q]) => { const x = r.use[k] - q, c = el('td', quota && x > 0 ? 'o' + Math.min(x, 3) : '', r.use[k]); if (c.className) c.title = `超過配額 ${x} 具`; return c; };
  const who = r => { const c = add(el('th', '', r.driver), el('span', '', r.team)); c.scope = 'row'; return c; };
  return [el('p', '', `截至 ${season} 年${gp(pu.event)}，` + (quota ? `${pu.rows.length} 位車手中有 ${over.length} 位至少一項超過配額。` : '') + `用量最高的是 ${top.r.team} 車手 ${top.r.driver} 的${top.n}，共使用 ${top.v} 具${quota ? `，配額為 ${top.q} 具` : ''}。`),
    table(['車手與車隊', ...E.map(([, n, q]) => quota ? `${n}\n配額 ${q}` : n)], [...pu.rows].sort((a, b) => Math.max(...E.map(([k, , q]) => b.use[k] - q)) - Math.max(...E.map(([k, , q]) => a.use[k] - q))).map(r => [who(r), ...E.map(e => cell(r, e))]), 'pu'),
    quota ? add(el('ul', 'lk'), ...['超過 1 具', '超過 2 具', '超過 3 具以上'].map((x, i) => add(el('li'), el('i', 'o' + (i + 1)), x))) : null, from(link(`FIA ${gp(pu.event)}技術代表報告`, pu.url.replace('api.fia.com', 'www.fia.com')), quota ? link('Formula1.com（配額）', QUOTA) : null)];
}

// ---------- 輪胎與進站 ----------
const COMP = { SOFT: ['軟胎', '#d6293e'], MEDIUM: ['中性胎', '#d9a400'], HARD: ['硬胎', 'light-dark(#8b8794,#d5d2dc)'], INTERMEDIATE: ['半雨胎', '#2f9e52'], WET: ['全雨胎', '#2f74d0'] };
async function tyres() {
  const list = async y => (await load(`${OPENF1}sessions?year=${y}&session_name=Race`, 6 * HOUR)).filter(s => !s.is_cancelled && new Date(s.date_end) < Date.now() - 6 * HOUR), y = new Date().getFullYear();
  const past = await list(y).catch(() => []), s = (past.length ? past : await list(y - 1)).sort((a, b) => new Date(a.date_end) - new Date(b.date_end)).at(-1);
  const st = (await load(`${OPENF1}stints?session_key=${s.session_key}`, 30 * DAY)).filter(x => x.compound && x.lap_end >= x.lap_start), pit = await load(`${OPENF1}pit?session_key=${s.session_key}`, 30 * DAY).catch(() => []), meet = await load(`${OPENF1}meetings?meeting_key=${s.meeting_key}`, 30 * DAY).catch(() => []);
  if (!st.length) throw new Error('尚無輪胎資料');
  const laps = x => x.lap_end - x.lap_start + 1, fresh = st.filter(x => x.tyre_age_at_start === 0).length, stop = pit.map(p => p.stop_duration).filter(x => x > 1 && x < 60);
  const rows = Object.entries(COMP).map(([k, [n, c]]) => { const l = st.filter(x => x.compound === k); return l.length && [n, l.length, `平均使用 ${num(l.reduce((a, x) => a + laps(x), 0) / l.length, 1)} 圈`, c]; }).filter(Boolean);
  return [el('p', '', `最近一場正賽為 ${s.year} 年${meet[0] ? gp(meet[0].meeting_name) : ' ' + s.circuit_short_name}。全場共使用 ${st.length} 套輪胎，其中 ${fresh} 套為全新輪胎。`),
    stats([[num(st.reduce((a, x) => a + laps(x), 0) / st.length, 1) + ' 圈', '每套輪胎的平均使用圈數'], stop.length ? [median(stop).toFixed(1) + ' 秒', `${stop.length} 次進站的停車時間中位數`] : null]), el('h4', '', '各配方的使用套數'), bars(rows, '套'),
    more('檢視各配方資料', table(['配方', '套數', '使用情形'], rows.map(r => [r[0], r[1], r[2]]))), from(link('OpenF1', 'https://openf1.org/'))];
}

/** 各系統顯示的即時區塊 */
export function live(sys, names) {
  const L = [];
  if (sys === 'all') L.push(section('下一站與運輸距離', logistics));
  if (sys === 'pu' || sys === 'ers') L.push(section('各車手的動力單元用量', () => units(sys)));
  if (sys === 'wheel_f' || sys === 'wheel_r') L.push(section('最近一場正賽的輪胎用量', tyres));
  if (sys !== 'ers') L.push(section(sys === 'all' ? '各隊本季的升級零件' : '本系統的升級紀錄', () => upgrades(sys, names)));
  return L;
}

// ---------- 匯率：在外幣金額後補上新臺幣 ----------
const CUR = { 英鎊: 'gbp', 美元: 'usd', 歐元: 'eur' };
export function money(text, node) {
  const m = text.match(/([\d,.]+)(?: 至 ([\d,.]+))? 萬(英鎊|美元|歐元)/); if (!m) return;
  load(`${FX}${CUR[m[3]]}/twd`, 12 * HOUR).then(j => {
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
