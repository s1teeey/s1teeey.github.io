// 各系統細部模型的設定、示範與零件文字。路徑座標單位為 mm（X 寬、Y 向後、Z 向上）
import { MODES as ENG } from './engine-data.js';
import CF_ from './hd/cool-flow.js';
import FF from './hd/front-flow.js';
import RF from './hd/rear-flow.js';
const AIR = '#4aa8ff', FAST = '#c04bff', HOT = '#ff7a2b', EL = '#ffd23d', ME = '#c9f24b', H2O = '#3d8bff', OIL = '#e0a02c', CDA = '#8fd8ff';
const n = (n, en, w, y, m, f = [], s = 0) => ({ n, en, w, y, m, f, ...(s ? { s: 1 } : {}) });
const F6 = p => ['upper', 'lower', 'push', p === 'f' ? 'track' : 'toe', 'upright'].map(i => p + '_' + i), IN = p => ['rocker', 'torsion', 'heave', 'damper', 'arb'].map(i => p + '_' + i);

const SF = [...F6('f'), ...IN('f'), 'rack', 'f_tether'], SR = [...F6('r'), ...IN('r'), 'r_tether'], CF = ['_tub', '_f_tyre'], CR = ['_case', '_r_tyre'], no = (a, b) => a.filter(x => !b.includes(x));
const SUSP = {
  all: { n: '總覽', v: [1, -1.35, .95] },
  front: { n: '前懸吊', v: [.6, -1.15, .85], on: SF, tag: SF, hide: [...SR, ...CR],
    t: '前懸吊的組成', d: '每個車輪以六支連桿定位。推桿將車輪的上下運動傳至車內搖臂，彈簧與避震器皆設置於單體殼內，不暴露於氣流中。', f: [['每輪連桿數', '6 支'], ['彈簧形式', '車內扭力桿']], s: ['FIA', 'MCL'] },
  rear: { n: '後懸吊', v: [.75, -1.1, .95], on: SR, tag: SR, hide: [...SF, ...CF],
    t: '後懸吊的組成', d: '後懸吊固定於變速箱殼，規則禁止任何連桿連接至動力單元。採用推桿配置，可將車尾下方的空間保留給擴散器。', f: [['每輪連桿數', '6 支'], ['形式', '推桿式']], s: ['FIA', 'MCL'] },
  bump: { n: '兩輪同時上下', track: 'bump', run: true, per: 2.4, fit: ['f_push', ...IN('f')], v: [.25, -1.2, .75], on: ['f_push', 'f_rocker', 'f_heave', 'f_damper', 'f_torsion', 'f_upright', 'f_upper', 'f_lower', 'f_arb'], tag: ['f_push', 'f_rocker', 'f_heave', 'f_damper', 'f_torsion', 'f_upright'], hide: [...SR, ...CR, 'f_tether', 'rack', 'f_track', '_tub'],
    t: '同步彈簧支撐下壓力', d: '車速提高時，下壓力將車身壓向地面，左右車輪相對車身同時上移。推桿推動搖臂，壓縮中央的同步彈簧。防傾桿隨之轉動，但不產生扭轉。' },
  roll: { n: '車身側傾', track: 'roll', run: true, per: 2.6, fit: ['f_push', ...IN('f')], v: [.25, -1.2, .75], on: ['f_push', 'f_rocker', 'f_arb', 'f_damper', 'f_torsion', 'f_upright', 'f_upper', 'f_lower', 'f_heave'], tag: ['f_push', 'f_rocker', 'f_arb', 'f_damper', 'f_torsion', 'f_upright'], hide: [...SR, ...CR, 'f_tether', 'rack', 'f_track', '_tub'],
    t: '防傾桿抵抗側傾', d: '過彎時外側車輪上移，內側車輪下移，兩側搖臂同向旋轉，防傾桿受到扭轉。中央的同步彈簧僅左右平移，長度幾乎不變。' },
  steer: { n: '轉向', track: 'steer', run: true, cut: true, per: 3.4, v: [.2, -1.25, .95], on: ['rack', 'f_track', 'f_upright', 'f_upper', 'f_lower'], tag: ['rack', 'f_track', 'f_upright', 'f_upper', 'f_lower'], hide: [...SR, ...CR, ...IN('f'), 'f_push', 'f_tether', '_tub'],
    t: '齒條推動兩側車輪', d: '轉向柱帶動小齒輪，使齒條橫向移動，再經轉向拉桿使立柱繞上下球接頭的連線轉動。', f: [['前輪轉角', '至少 +23° 與 −21°']], s: ['FIA'] },
};
const W = l => p => l.split(' ').map(i => p + '_' + i), WB = W('hub disc caliper piston pads'), WA = W('hub retain disc caliper piston pads duct shield rim cover nut tyre');
const wheels = p => { const f = p === 'f', y = f ? 0 : 3400, z = f ? 352.5 : 355, x = f ? 690 : 612; return {
  all: { n: '總覽', v: f ? [1.05, -1.1, .5] : [1.05, -1.1, .5], cut: true, spin: false, tag: WA(p) },
  brake: { n: f ? '煞車作動' : '煞車與回收', track: 'brake', run: true, cut: true, per: 2.2, v: f ? [.95, .9, .55] : [.95, -1.05, .55], on: WB(p), tag: WB(p), hide: W('retain duct shield rim cover nut tyre')(p),
    t: f ? '活塞推動來令片夾緊碟盤' : '卡鉗與 MGU-K 共同減速', d: f ? '踩下踏板後，煞車油推動左右兩側的活塞，將來令片壓向旋轉中的碟盤。車輛的動能因此轉為熱能，再由導風罩引入的空氣帶走。' : 'MGU-K 發電時會產生減速力。後煞車控制系統依回收量調整卡鉗油壓，使兩者的總和符合車手的踏板需求。',
    f: f ? [['碟盤直徑', '325 至 345 mm'], ['碟盤厚度上限', '34 mm']] : [['碟盤直徑', '260 至 280 mm'], ['MGU-K 最大功率', '350 kW']], s: f ? ['FIA'] : ['FIA', 'F1'] },
  air: { n: '冷卻氣流', run: true, cut: true, v: [.75, -1.25, .5], on: W('duct shield disc caliper hub pads')(p), tag: W('duct shield disc caliper')(p), hide: W('rim cover nut tyre retain')(p),
    t: '空氣由導風罩進入碟盤', d: '空氣自進氣口流入，由碟盤中心向外通過徑向通風孔，再自外筒的開口排出。規則禁止以液體冷卻煞車。', f: [['通風孔直徑下限', '2.5 mm']], s: ['FIA'],
    flow: [[0, 52, 60], [1, 0, 78], [2, -46, 66], [3, 64, -40], [4, -60, -52], [5, 10, -80]].flatMap(([i, a, b]) => { const r = Math.hypot(a, b), u = f ? 160 : 134, s = q => [a / r * q, b / r * q], zi = f ? 372 - 352.5 : 380 - 355; return [{ c: AIR, c2: HOT, r: 4.5, p: [[x + (f ? -8 : -26) + (i % 2 ? 9 : -9), y - 330, z + zi - 30 + i * 11], [x + (f ? -6 : -20) + (i % 2 ? 9 : -9), y - 200, z + zi - 30 + i * 11], [x + 34, y - 95 * (a > -20 ? 1 : .8), z + b * .9], [x + 58, y + a * .75, z + b * .75], [x + 66, y + a, z + b], [x + 66, y + s(u * .7)[0], z + s(u * .7)[1]], [x + 66, y + s(u + 6)[0], z + s(u + 6)[1]], [x + 76, y + s(u + 22)[0] + 20, z + s(u + 22)[1]], [x + 96, y + s(188)[0] + 60, z + s(188)[1] + 10]] }]; }) },
  stop: { n: '換胎', track: 'stop', run: true, cut: false, spin: false, per: 5.2, v: [1.15, -.95, .4], on: WA(p), tag: W('nut rim tyre hub retain caliper disc')(p), fit: W('duct tyre')(p), pad: 1.3,
    t: '一顆螺帽固定車輪', d: '鬆開螺帽後，輪圈與輪胎整組更換。輪軸前端的防脫機構於螺帽鬆脫時將其擋住，並使人員能辨識未鎖妥的螺帽。', f: [['螺帽外徑上限', '105 mm'], ['防脫機構承受拉力', '20 kN']], s: ['FIA'] },
}; };
const GT = ['primary', 'secondary', 'gears', 'dogs', 'forks', 'barrel', 'bevel', 'finaldrive', 'diff', 'driveshaft', 'clutch', 'clutchshaft'], GC = ['gearcase', 'hydraulic', 'gearoil', 'rearimpact', 'rainlight', 'shiftact', 'diffact', 'clutchact', 'clutchsensor', '_rw_pylon', '_tyre'];
const TRANS = {
  all: { n: '總覽', v: [1.25, -.85, .6], cut: true },
  outside: { n: '外觀', v: [1.2, .95, .55], cut: false, tag: ['gearcase', 'rearimpact', 'rainlight', 'driveshaft', 'hydraulic', 'clutch', 'clutchshaft', 'clutchact'],
    t: '變速箱殼即為車尾的骨架', d: '後懸吊、後翼與後撞擊結構皆固定於變速箱殼，負荷再經前端的固定螺栓傳至引擎。殼體於後輪軸前方收窄，為擴散器上方的氣流保留空間。', f: [['材質', '碳纖維主殼']], s: ['MER'] },
  drive: { n: '動力傳遞', cut: true, run: true, v: [1.15, -.75, .7], on: GT, hide: no(GC, ['_tyre']), tag: no(GT, ['forks', 'barrel']), t: '以四檔為例', d: '引擎動力經離合器進入主軸。八組齒輪恆時咬合，僅有接合器鎖住的那一組傳遞動力。之後由錐齒輪轉向 90 度，經末端傳動與差速器送至兩側傳動軸。', f: [['前進檔', '8 檔'], ['主軸與副軸間距', '90 至 110 mm']], s: ['FIA'],
    flow: [{ c: ME, r: 6, p: [[0, 2600, 130], [0, 2800, 130], [0, 2990, 130], [0, 3029, 134], [0, 3034, 180], [0, 3040, 228], [0, 3100, 230], [0, 3200, 230], [6, 3240, 230], [22, 3258, 230], [10, 3264, 230], [-24, 3264, 232], [-28, 3290, 250], [-26, 3340, 286], [-14, 3362, 304], [0, 3365, 305]] }, ...[1, -1].map(q => ({ c: ME, r: 6, p: [[0, 3365, 305], [q * 60, 3365, 305], [q * 112, 3365, 305], [q * 360, 3383, 330], [q * 604, 3400, 355], [q * 660, 3400, 355]] }))] },
  shift: { n: '換檔', track: 'shift', run: true, cut: true, spin: false, per: 4.4, v: [1.2, -.6, .75], on: ['gears', 'dogs', 'forks', 'barrel', 'secondary'], hide: [...GC, 'driveshaft', 'clutch', 'clutchshaft', 'diff', 'finaldrive', 'bevel', 'gbearings'], tag: ['gears', 'dogs', 'forks', 'barrel', 'secondary'],
    t: '換檔時僅移動接合器', d: '換檔鼓轉動，凸輪槽推動撥叉，使接合器橫移並卡入齒輪側面的凸爪。無縫換檔會先接合下一檔位，再鬆開目前檔位，因此動力幾乎不中斷。', f: [['升檔時間上限', '200 ms'], ['降檔時間上限', '300 ms']], s: ['FIA'] },
  diff: { n: '差速器', run: true, cut: true, v: [1.1, -1, .6], on: ['diff', 'finaldrive', 'driveshaft', 'diffact'], hide: no(GC, ['diffact']).concat('primary', 'secondary', 'gears', 'dogs', 'forks', 'barrel', 'clutch', 'clutchshaft', 'gbearings'), fit: ['diff', 'finaldrive', 'diffact'], tag: ['diff', 'finaldrive', 'diffact', 'driveshaft'],
    t: '過彎時外側車輪轉得較快', d: '行星齒輪允許左右輸出軸以不同轉速轉動，摩擦片則依油壓限制轉速差。規則禁止將扭矩由較慢的車輪轉移至較快的車輪。', f: [['形式', '行星齒輪式限滑差速器'], ['末端齒輪齒頂直徑', '至少 205 mm']], s: ['MCL', 'FIA'] },
  crush: { n: '後方撞擊', track: 'crush', run: true, cut: false, spin: false, per: 3.4, v: [1.2, .8, .45], on: ['rearimpact', 'rainlight', 'gearcase'], tag: ['rearimpact', 'rainlight', 'gearcase'], hide: [...no(GC, ['rearimpact', 'rainlight', 'gearcase']), ...GT, 'gbearings'],
    t: '後撞擊結構逐段潰縮', d: '撞擊時由尾端開始壓碎，以材料的破壞吸收能量，降低傳至單體殼的減速度。動畫僅示意長度變化，實際潰縮時碳纖維將碎裂。', f: [['側向靜態測試', '40 kN'], ['周圍最小厚度', '1.6 mm']], s: ['FIA'] },
};
const PC = ['waterpipe', 'chargepipe', 'oilpipe', 'erspipe', 'coolduct', 'swirlpot'], CO = ['radiator', 'intercooler', 'oilcooler', 'erscooler'], CX = i => no([...CO, ...PC], i);
const cairs = [[430, 0], [500, 40], [570, 10]].flatMap(([x, d]) => [
  [[x + 10, 980, 548], [x + 5, 1180, 535], [x, 1330, 500], [x - 5, 1430 + d, 460 - d * .3], [x - 6, 1500 + d, 500], [x - 14, 1590 + d, 580], [x - 50, 1900, 612], [x * .72, 2250, 590], [x * .5, 2700, 480], [x * .34, 3080, 400], [x * .3, 3300, 380]]]);
const COOL = {
  all: { n: '總覽', v: [1.15, -1.1, .85], tag: [...CO, ...PC] },
  air: { n: '冷卻氣流', run: true, v: [1.15, -1, .7], on: ['coolduct', 'radiator', 'intercooler', 'oilcooler'], hide: ['swirlpot', 'erspipe'], tag: ['coolduct', 'radiator', 'intercooler', 'oilcooler'],
    t: '空氣穿過鰭片帶走熱量', d: '空氣自側箱進氣口進入，經導風管減速後穿過水箱，再由車尾開口排出。水箱傾斜配置，使通風面積大於進氣口面積。開口越大，散熱越充足，空氣阻力也越高。', f: [['芯體材質', '鋁合金'], ['製造限制', '不得採用積層製造']], s: ['FIA'],
    flow: cairs.map(p => ({ c: AIR, c2: HOT, r: 7, mir: true, p })) },
  water: { n: '冷卻水', run: true, v: [1.05, -1.15, .8], on: ['radiator', 'waterpipe', 'swirlpot'], hide: CX(['radiator', 'waterpipe', 'swirlpot']), tag: ['radiator', 'waterpipe', 'swirlpot'],
    t: '引擎與水箱之間的循環', d: '水泵將冷卻水送入引擎，吸收汽缸頭與缸體的熱量。高溫的水流經左右水箱的扁管降溫，再返回水泵。', f: [['扁管壁厚下限', '0.18 mm'], ['扁管內部截面積下限', '10 mm²']], s: ['FIA'],
    flow: [...CF_.water, ...CF_.waterL].map(p => ({ c: HOT, c2: H2O, r: 8, p })) },
  charge: { n: '增壓空氣', run: true, v: [1, -1.1, 1], on: ['intercooler', 'chargepipe'], hide: CX(['intercooler', 'chargepipe']), tag: ['intercooler', 'chargepipe'],
    t: '降溫後再送入引擎', d: '空氣經壓縮後溫度大幅升高、密度降低。本圖的配置使空氣依序通過右側與左側中冷器，再進入引擎上方的進氣歧管。',
    flow: [{ c: HOT, c2: '#d98a7a', r: 11, p: CF_.c1 }, { c: '#d98a7a', c2: '#9d8fd0', r: 11, p: CF_.c2 }, { c: '#8f9be0', c2: AIR, r: 11, p: CF_.c3 }] },
  oil: { n: '機油', run: true, v: [1.1, -.9, .75], on: ['oilcooler', 'oilpipe'], hide: CX(['oilcooler', 'oilpipe']), tag: ['oilcooler', 'oilpipe'], pad: 1.25,
    t: '機油兼具潤滑與散熱', d: '機油流經軸承與活塞底部後溫度升高，由油泵送至油冷器降溫，再回到機油箱。', flow: [{ c: HOT, c2: OIL, r: 7, p: CF_.oil }] },
  ers: { n: '電能系統', run: true, v: [-1, -1.1, .9], on: ['erscooler', 'erspipe'], hide: CX(['erscooler', 'erspipe']), tag: ['erscooler', 'erspipe'],
    t: '低溫的獨立迴路', d: '電池與控制電子的工作溫度低於引擎，因此使用獨立的冷卻液與散熱器。放電與回收的功率越高，此迴路須帶走的熱量越多。', f: [['MGU-K 最大功率', '350 kW']], s: ['F1'], flow: [{ c: HOT, c2: H2O, r: 7, p: CF_.ers }] },
  core: { n: '芯體構造', cut: true, v: [-.35, -.55, 1], box: [372, 1540, 410, 560, 1690, 490], on: ['radiator'], hide: CX(['radiator']).concat('_engine', '_pod'), tag: ['radiator'],
    t: '扁管與波浪鰭片', d: '冷卻水在扁管內流動，空氣自扁管之間的鰭片穿過。鰭片大幅增加與空氣接觸的面積，但間距過密會提高風阻，也較容易遭輪胎碎屑堵塞。', f: [['內部鰭片厚度下限', '0.06 mm']], s: ['FIA'] },
};
// 翼面氣流：下方加速（壓力低）以紫色表示，上方較慢以藍色表示
const wingFlow = (l, r = 5) => l.map(([d, p]) => ({ c: AIR, c2: d < 0 ? FAST : AIR, r: d < 0 ? r + 1 : r, mir: true, p }));
const FN = ['nose', 'nose_frame', 'nose_mount', 'pitot'], FW = ['fw_main', 'fw_rib', 'fw_flap1', 'fw_flap2', 'fw_hanger', 'fw_link', 'fw_act', 'fw_pylon', 'fw_endplate', 'fw_foot'];
const FRONT = {
  all: { n: '總覽', hide: ['fw_rib'], v: [1, -1.25, .75], tag: [...no(FW, ['fw_rib', 'fw_hanger']), 'nose', 'pitot'] },
  aero: { n: '主動空力', track: 'aero', run: true, per: 3.6, cut: true, v: [1, -.85, .8], on: ['fw_flap1', 'fw_flap2', 'fw_hanger', 'fw_link', 'fw_act'], tag: ['fw_flap1', 'fw_flap2', 'fw_link', 'fw_act'], hide: ['nose_frame', 'nose_mount', 'pitot', '_tub'], dim: ['nose', 'fw_main', 'fw_pylon'], box: [-250, -1150, 120, 690, -640, 420],
    t: '致動器同步轉動兩側襟翼', d: '直線時致動器帶動曲柄，使襟翼繞前緣附近的轉軸放平，降低阻力；進彎前再回到原位。規則要求系統故障時須自動回到過彎姿態。', f: [['切換時間上限', '400 ms'], ['致動器數量上限', '2 具']], s: ['FIA'] },
  corner: { n: '過彎氣流', track: 'none', run: true, v: [1.2, -.55, .35], on: ['fw_main', 'fw_flap1', 'fw_flap2'], tag: ['fw_main', 'fw_flap1', 'fw_flap2'], hide: ['fw_endplate', 'fw_foot', 'nose_frame', 'nose_mount', 'pitot', 'fw_act', '_tub', '_f_tyre'], dim: ['nose', 'fw_pylon'],
    t: '翼面將空氣向上導引', d: '空氣流經翼面下方時速度較快、壓力較低，將車頭向下吸。翼片之間的縫隙引入高能量空氣，使氣流能沿著大角度的襟翼流動而不剝離。', flow: wingFlow(FF.corner) },
  straight: { n: '直線氣流', track: 'flat', run: true, v: [1.2, -.55, .35], on: ['fw_main', 'fw_flap1', 'fw_flap2'], tag: ['fw_main', 'fw_flap1', 'fw_flap2'], hide: ['fw_endplate', 'fw_foot', 'nose_frame', 'nose_mount', 'pitot', 'fw_act', '_tub', '_f_tyre'], dim: ['nose', 'fw_pylon'],
    t: '襟翼放平以降低阻力', d: '襟翼放平後，空氣向上偏折的程度減少，下壓力與阻力同時下降。前後翼須同步切換，以維持前後軸的平衡。', flow: wingFlow(FF.straight) },
  inside: { n: '翼面內部', cut: true, v: [.75, -.9, 1.1], on: ['fw_main', 'fw_rib', 'fw_flap1', 'fw_flap2'], tag: ['fw_main', 'fw_rib', 'fw_flap1', 'fw_flap2'], hide: [...FN, 'fw_act', 'fw_link', '_tub', '_f_tyre', 'fw_foot'], box: [140, -1130, 90, 620, -700, 330],
    t: '蒙皮、翼樑與翼肋', d: '碳纖維蒙皮決定外形，彎曲負荷主要由內部的翼樑承受，翼肋則維持翼型。規則另以負重測試限制前翼的變形量，避免車隊藉由彈性變形取得空力優勢。' },
  crush: { n: '正面撞擊', track: 'crush', run: true, cut: true, per: 3.6, v: [1.2, -.75, .5], on: FN, tag: ['nose', 'nose_frame', 'nose_mount'], hide: [...FW, '_f_tyre'],
    t: '鼻錐由前端逐段潰縮', d: '撞擊時碳纖維由尖端開始碎裂，以材料的破壞吸收能量。後方的單體殼須保持完整。動畫僅示意長度變化。', f: [['側推測試', '92 kN，30 秒']], s: ['PF1'] },
};
const RW = ['rw_main', 'rw_rib', 'rw_flap1', 'rw_flap2', 'rw_hanger', 'rw_sep', 'rw_pivot', 'rw_link', 'rw_act', 'rw_fairing', 'rw_endplate', 'rw_pylon'], RC = ['_case', '_tailpipe', '_rearimpact', '_tyre'], RX = i => no(RW, i);
const REAR = {
  all: { n: '總覽', hide: ['rw_rib'], v: [1, -1.1, .5], tag: ['rw_main', 'rw_flap1', 'rw_flap2', 'rw_hanger', 'rw_sep', 'rw_fairing', 'rw_endplate', 'rw_pylon', 'rw_pivot'] },
  aero: { n: '主動空力', track: 'aero', run: true, per: 3.6, v: [1, -.95, .42], on: ['rw_flap1', 'rw_flap2', 'rw_main', 'rw_hanger', 'rw_sep', 'rw_pivot', 'rw_link', 'rw_act'], tag: ['rw_flap1', 'rw_flap2', 'rw_main', 'rw_pivot', 'rw_sep'], dim: ['rw_endplate'], hide: ['_tyre', 'rw_rib', '_case'], fit: ['rw_flap1', 'rw_flap2', 'rw_main'],
    t: '襟翼前緣抬起，讓空氣直接通過', d: '兩片襟翼繞後段的轉軸轉動，與主翼面之間形成開口，阻力隨之下降。所有車手於指定直線區域皆可使用，不再限於與前車差距一秒以內的車手。', f: [['切換時間上限', '400 ms'], ['致動器數量', '1 具']], s: ['FIA'] },
  act: { n: '致動機構', track: 'aero', run: true, cut: true, per: 3.6, v: [1.1, -.35, .4], on: ['rw_link', 'rw_act'], tag: ['rw_link', 'rw_act', 'rw_flap1', 'rw_main'], dim: ['rw_hanger'], hide: ['rw_endplate', 'rw_pylon', 'rw_sep', 'rw_pivot', 'rw_rib', 'rw_fairing', 'rw_hanger', ...RC], box: [-40, 3620, 750, 60, 3930, 900],
    t: '單一致動器驅動整組襟翼', d: '致動器帶動曲柄，再由連桿頂起襟翼前緣。位置感測器確認襟翼到位後回報標準電子控制器。規則要求系統故障時須回到過彎姿態。', f: [['致動器數量', '1 具'], ['切換時間上限', '400 ms']], s: ['FIA'] },
  corner: { n: '過彎氣流', track: 'none', run: true, v: [1.15, .75, .3], on: ['rw_main', 'rw_flap1', 'rw_flap2'], tag: ['rw_main', 'rw_flap1', 'rw_flap2'], dim: ['rw_pylon'], hide: ['rw_endplate', 'rw_rib', 'rw_link', 'rw_act', 'rw_fairing', ...RC],
    t: '三片翼面共同向上導引空氣', d: '空氣被向上偏折，車尾因此受到向下的作用力。翼面角度越大，下壓力越高，尾流與阻力也越大。', flow: wingFlow(RF.corner) },
  straight: { n: '直線氣流', track: 'flat', run: true, v: [1.15, .75, .3], on: ['rw_main', 'rw_flap1', 'rw_flap2'], tag: ['rw_main', 'rw_flap1', 'rw_flap2'], dim: ['rw_pylon'], hide: ['rw_endplate', 'rw_rib', 'rw_link', 'rw_act', 'rw_fairing', ...RC],
    t: '空氣由開口直接通過', d: '襟翼接近水平時，空氣的偏折量大幅減少，直線速度因此提高。駕駛踩下煞車前須先恢復過彎姿態，否則後輪抓地力不足。', flow: wingFlow(RF.straight) },
  inside: { n: '翼面內部', cut: true, v: [.8, -.75, 1.1], on: ['rw_main', 'rw_rib', 'rw_flap1', 'rw_flap2'], tag: ['rw_main', 'rw_rib', 'rw_flap1', 'rw_flap2'], hide: ['rw_endplate', 'rw_fairing', 'rw_pylon', 'rw_act', 'rw_link', ...RC], box: [60, 3590, 740, 520, 4000, 930],
    t: '蒙皮、翼樑與翼肋', d: '碳纖維蒙皮決定外形，彎曲負荷主要由內部的翼樑承受，再經支架傳至變速箱。後緣較薄，以泡棉芯支撐。' },
};
const FL = ['floor', 'floor_core', 'floor_bibstay', 'floorboard', 'floor_stay', 'diffuser', 'floor_fence', 'winglet', 'floor_ir', 'plank', 'skid'], FX = i => no(FL, i), FC = ['_tub', '_pod', '_tyres', '_ground'];
const under = [[250, 110], [370, 190], [490, 265], [610, 330]].flatMap(([a, b]) => [
  { c: AIR, c2: FAST, r: 8, mir: true, p: [[a * .9, 350, 90], [a * .95, 800, 118], [a, 1100, 112], [a, 1320, 76], [a, 1560, 58], [a, 2100, 56], [a * .98, 2700, 58]] },
  { c: FAST, c2: AIR, r: 8, mir: true, p: [[a * .98, 2700, 58], [(a + b) / 2 + 20, 2960, 66], [b, 3250, 98], [b, 3700, 176], [b, 4050, 250], [b, 4450, 320]] }]);
const helix = Array.from({ length: 74 }, (_, i) => { const t = i / 73, y = 1150 + t * 1900, a = t * Math.PI * 2 * 8, r = 14 + 16 * t; return [768 - t * 62 + r * Math.cos(a), y, 74 + r * Math.sin(a)]; });
const FLOOR = {
  all: { n: '總覽', hide: ['floor_core'], v: [1.05, -1.15, .75], tag: no(FL, ['floor_core']) },
  below: { n: '車底', v: [.85, -.75, -1], on: FL, tag: ['floor', 'plank', 'skid', 'diffuser', 'floor_fence', 'floor_bibstay', 'floorboard'], hide: ['_ground', '_tub'],
    t: '車底由中央船形與兩側通道組成', d: '中央的木板為全車最低處。兩側底板較木板上緣高出約 50 mm，與地面形成通道，至後輪之間再向上擴張為擴散器。外形依 FIA 規則的參考體積建立。' },
  effect: { n: '地面效應', run: true, v: [1.15, -.7, .28], on: ['floor', 'diffuser', 'floor_fence', 'plank'], tag: ['floor', 'diffuser', 'floor_fence', 'plank'], hide: ['floor_core', 'floor_stay', 'floor_bibstay', 'floorboard', 'floor_ir', 'winglet', 'skid', '_pod'],
    t: '空氣在底板下方加速，將車身向下吸', d: '空氣進入底板與地面之間的狹窄通道後速度提高、壓力下降（紫色），至擴散器後通道擴大，再逐漸恢復壓力。底板上方的壓力較高，兩者的差距即為下壓力。', flow: under },
  seal: { n: '邊緣密封', run: true, v: [1.2, -.65, .5], on: ['floor', 'floorboard'], tag: ['floor', 'floorboard', 'floor_ir'], hide: ['floor_core', 'floor_stay', 'floor_bibstay', 'floor_fence', 'winglet', 'plank', 'skid'],
    t: '導流板與邊緣渦流阻擋外側空氣', d: '前輪後方的紊亂氣流（橘色）若進入車底，低壓即會減弱。導流板將其整理後導向車尾，底板邊緣則產生旋轉的渦流，如同空氣形成的裙襬。',
    flow: [{ c: FAST, c2: '#ff8ad8', r: 5, mir: true, p: helix }, ...[[905, 210], [925, 330], [895, 440]].map(([x, z]) => ({ c: HOT, c2: AIR, r: 8, mir: true, p: [[x, 420, z], [x + 4, 700, z], [x - 26, 900, z * .96], [x - 92, 1120, z * .86], [x - 158, 1360, z * .72], [x - 190, 1650, z * .6 + 20], [x - 210, 2300, z * .5 + 40], [x - 330, 2900, z * .5 + 60], [x - 440, 3400, z * .55 + 90]] }))] },
  core: { n: '夾層構造', cut: true, v: [.55, -.8, 1], box: [440, 1500, 60, 740, 2190, 130], on: ['floor', 'floor_core'], tag: ['floor', 'floor_core'], hide: FX(['floor', 'floor_core']).concat(FC),
    t: '兩層碳纖維夾住蜂巢芯', d: '底板須以極薄的厚度承受下壓力。將兩層蒙皮分開，中間以重量極輕的蜂巢填充，可在幾乎不增加重量的情況下大幅提高抗彎能力。' },
  wear: { n: '木板與滑塊', v: [.4, -.55, -1], box: [-160, 420, 30, 160, 1420, 40], on: ['plank', 'skid', 'floor_bibstay'], tag: ['plank', 'skid', 'floor_bibstay'], hide: ['floor_core', 'floor_stay', 'floor_ir', 'winglet', 'floor_fence', '_ground', '_tub', '_pod', '_tyres', 'floorboard', 'diffuser'], dim: ['floor'],
    t: '以木板厚度檢查離地高度', d: '賽後於三個量測孔的周圍檢查厚度，低於下限即取消成績。最前方的量測孔必須設置金屬滑塊，每組滑塊分為三片，與木板下緣齊平。', f: [['新品厚度', '10 ± 0.2 mm'], ['磨耗下限', '8 mm'], ['量測孔直徑', '34 mm']], s: ['FIA'] },
};
const CP = ['tub', 'halo', 'rollhoop', 'headrest', 'seat', 'belts', 'hans', 'driver', 'wheel', 'column', 'pedals', 'mastercyl', 'extinguisher', 'sideimpact'], CPX = i => no(CP, i);
const CELL = {
  all: { n: '總覽', v: [1.1, -1.05, .8], tag: no(CP, ['seat', 'mastercyl', 'column', 'pedals', 'extinguisher']) },
  sit: { n: '駕駛姿勢', cut: true, spin: false, v: [1.2, -.35, .32], on: CP, tag: ['driver', 'seat', 'belts', 'hans', 'headrest', 'wheel', 'column', 'pedals', 'mastercyl', 'extinguisher'], hide: ['sideimpact', '_pod'],
    t: '近似仰臥的駕駛姿勢', d: '車手的雙腳高度接近臀部，可降低車輛重心，並使車頭保持低矮。規則要求車手須能於 7 秒內拆下方向盤並離開座艙。', f: [['離開座艙時限', '7 秒']], s: ['FIA'] },
  safety: { n: '保護結構', v: [1.05, -1, .75], on: ['halo', 'rollhoop', 'headrest', 'hans', 'belts', 'sideimpact', 'extinguisher'], tag: ['halo', 'rollhoop', 'headrest', 'hans', 'belts', 'sideimpact', 'extinguisher'], dim: ['tub'], hide: ['wheel', 'column', 'pedals', 'mastercyl', 'driver', 'seat', '_pod'],
    t: '以不同零件分別處理各種撞擊', d: 'Halo 阻擋外來物，防滾架承受翻車負荷，側撞結構吸收側向能量。安全帶、頭頸保護裝置與頭枕則限制車手的身體與頭部移動。', f: [['防滾架靜態測試', '172 kN'], ['側撞結構', '每側 2 組']], s: ['FIA'] },
  steer: { n: '轉向', track: 'steer', run: true, cut: true, per: 3.4, v: [.9, .75, .55], on: ['wheel', 'column'], tag: ['wheel', 'column'], dim: ['tub', 'pedals'], hide: ['driver', 'seat', 'belts', 'hans', 'headrest', 'halo', 'rollhoop', 'extinguisher', 'mastercyl', 'sideimpact', '_pod', '_nose'],
    t: '方向盤經萬向接頭帶動轉向機', d: '轉向柱於踏板上方轉折，將旋轉傳至前方的齒條。中段設有潰縮套管，撞擊時可縮短，避免方向盤頂向車手。' },
  brake: { n: '踩下煞車', track: 'brake', run: true, cut: true, per: 2.4, v: [-1.1, .7, .55], on: ['pedals', 'mastercyl'], tag: ['pedals', 'mastercyl'], hide: CPX(['pedals', 'mastercyl']).concat('_nose', '_pod'),
    t: '一個踏板推動前後兩套油壓', d: '踏板經平衡桿同時推動兩支總泵，分別供應前輪與後輪煞車。調整平衡桿即可改變前後煞車力的比例；任一迴路失效時，另一迴路仍可作用。' },
  wheelface: { n: '方向盤介面', spin: false, v: [.25, 1, .5], on: ['wheel'], tag: ['wheel'], hide: CPX(['wheel']).concat('_nose', '_pod'),
    t: '所有設定集中於方向盤', d: '後方金屬撥片負責升降檔，黃色撥片為離合器。旋鈕用於切換能量管理、差速器與煞車平衡，上方燈號提示換檔時機。各隊的按鍵配置不同，本圖為示意。' },
  side: { n: '側面撞擊', track: 'side', run: true, cut: false, per: 3.2, v: [.95, -1, .5], on: ['sideimpact', 'tub'], tag: ['sideimpact', 'tub'], hide: ['wheel', 'column', 'pedals', 'mastercyl', 'driver', 'seat', 'belts', 'hans', 'extinguisher', '_nose', 'headrest'],
    t: '側撞結構先行潰縮', d: '每側設有上下兩組吸能管，構造與尺寸由 FIA 統一規定。撞擊時由外端開始碎裂，單體殼須保持完整。', f: [['每側數量', '2 組']], s: ['FIA'] },
  layer: { n: '夾層殼體', cut: true, v: [1.3, -.75, .5], on: ['tub'], tag: ['tub'], hide: CPX(['tub']).concat('_nose', '_pod'),
    t: '碳纖維與蜂巢芯的夾層', d: '外皮與內皮承受拉力與壓力，蜂巢芯維持兩者的距離。規則指定各區域使用經認證的層疊方式，以抵抗尖銳物體穿入。' },
};
const BD = ['sidepod', 'cover', 'louvre', 'fin', 'tcam', 'mirror', 'sidelight', 'airduct', 'heatshield'], BC = ['_inner', '_tub', '_floor'], BX = i => no(BD, i);
const BODY = {
  all: { n: '總覽', v: [1.1, -1.05, .75], tag: no(BD, ['airduct', 'heatshield']) },
  outer: { n: '外部氣流', run: true, v: [1.2, -.85, .6], on: ['sidepod', 'cover', 'fin', 'louvre'], tag: ['sidepod', 'cover', 'fin'], hide: ['airduct', 'heatshield', '_inner'],
    t: '將較乾淨的空氣送往車尾', d: '側箱上緣向後下斜，下緣向內收窄，使上下兩股氣流加速流向擴散器與後翼。車尾越窄，氣流越不易剝離。',
    flow: [...[[600, 648], [500, 676]].map(([x, z]) => ({ c: AIR, c2: FAST, r: 8, mir: true, p: [[x + 10, 560, z + 6], [x, 1120, z + 2], [x - 10, 1500, z - 8], [x - 60, 2000, z - 40], [x - 180, 2600, z - 130], [x - 270, 3150, z - 190], [x - 300, 3700, z - 160]] })), ...[[212, 0], [300, 30]].map(([z, d]) => ({ c: AIR, c2: FAST, r: 8, mir: true, p: [[790, 700, z + 20], [752, 1160, z + 20], [690 + d, 1420, z], [560 + d, 1700, z * .85], [470 + d, 2000, z * .72], [390 + d, 2500, z * .6], [320 + d * .5, 3000, z * .6], [300, 3500, z * .7 + 40]] }))] },
  inner: { n: '內部氣流', cut: true, run: true, v: [1.2, -.6, .7], on: ['sidepod', 'cover', 'louvre', 'airduct', 'heatshield'], tag: ['sidepod', 'cover', 'louvre', 'airduct', 'heatshield'], hide: ['fin', 'tcam', 'mirror', 'sidelight', '_floor'],
    t: '進氣口分別供應散熱器與引擎', d: '側箱進氣口的空氣穿過散熱器後，由上方百葉與車尾排出。車頂進氣口的空氣則經進氣道送入渦輪增壓器的壓縮機。',
    flow: [{ c: AIR, r: 10, p: [[0, 1480, 936], [0, 1838, 930], [0, 1900, 926], [0, 2050, 908], [0, 2220, 864], [0, 2380, 782], [0, 2500, 680], [0, 2580, 570], [0, 2628, 470]] }, ...[450, 540].map(x => ({ c: AIR, c2: HOT, r: 8, mir: true, p: [[x, 860, 540], [x, 1150, 532], [x, 1400, 468], [x, 1580, 520], [x - 10, 1850, 560], [500, 2080, 568], [505, 2200, 625], [480, 2420, 668], [420, 2800, 640], [360, 3200, 600]] })), { c: AIR, c2: HOT, r: 8, mir: true, p: [[500, 860, 520], [500, 1150, 512], [495, 1380, 450], [480, 1600, 500], [430, 1950, 480], [330, 2350, 420], [230, 2750, 350], [130, 3150, 300], [90, 3400, 290], [80, 3800, 330]] }] },
  louvre: { n: '散熱百葉', v: [.85, -.55, 1], box: [330, 1880, 480, 640, 2480, 640], on: ['sidepod', 'louvre', 'cover'], tag: ['sidepod', 'louvre', 'cover'], hide: ['_inner', 'airduct', 'heatshield', '_tub', '_floor'],
    t: '依賽道氣溫更換面板', d: '百葉面板為獨立零件。氣溫較高時改用開口較大的面板，以提高散熱量；氣溫較低時則縮小開口，以降低阻力。因此同一位置須備有多種規格。' },
  mirror: { n: '後視鏡', cut: false, v: [1, .55, .35], box: [440, 1060, 640, 690, 1230, 800], on: ['mirror', 'sidelight'], tag: ['mirror', 'sidelight'], hide: BX(['mirror', 'sidelight']).concat('_inner', '_floor'),
    t: '鏡面尺寸由規則規定', d: '反射面須為寬 200 mm、高 50 mm。2026 年起，鏡殼內另設有側面警示燈，車輛橫停於賽道時可提醒其他車手。', f: [['反射面寬度', '200 mm'], ['反射面高度', '50 mm']], s: ['FIA'] },
};
export const PACKS = [
  { file: 'engine', sys: ['pu', 'ers'], modes: ENG, strokes: true },
  { file: 'hd/susp', sys: ['susp'], modes: SUSP, track: 'bump', per: 2.6, run: '動作' },
  { file: 'hd/wheel_f', sys: ['wheel_f'], modes: wheels('f'), track: 'brake', per: 2.2, run: '轉動' },
  { file: 'hd/wheel_r', sys: ['wheel_r'], modes: wheels('r'), track: 'brake', per: 2.2, run: '轉動' },
  { file: 'hd/trans', sys: ['trans'], modes: TRANS, run: '運轉' },
  { file: 'hd/cool', sys: ['cool'], modes: COOL, run: '流動' },
  { file: 'hd/front', sys: ['front'], modes: FRONT, run: '動作' },
  { file: 'hd/rear', sys: ['rear'], modes: REAR, run: '動作' },
  { file: 'hd/floor', sys: ['floor'], modes: FLOOR, run: '流動' },
  { file: 'hd/cell', sys: ['cell'], modes: CELL, run: '動作' },
  { file: 'hd/body', sys: ['body'], modes: BODY, run: '流動' },
];
const inb = (p, z) => ({
  [p + '_rocker']: n(z + '搖臂', (p === 'f' ? 'Front' : 'Rear') + ' rocker', '將推桿的推力轉為旋轉，再分別帶動彈簧、避震器與防傾桿。', '各接點與轉軸的距離決定槓桿比，因此可在不更動外部懸吊的情況下，改變車輪感受到的彈簧硬度。', '鈦合金或鋼', [['每輪搖臂數', '1 個', 'FIA']], 1),
  [p + '_torsion']: n(z + '扭力桿', (p === 'f' ? 'Front' : 'Rear') + ' torsion bar', '以金屬桿的扭轉變形作為彈簧，支撐車身重量。', '功能與螺旋彈簧相同，但外形細長，可收納於搖臂的轉軸內，節省車內空間。', '彈簧鋼', p === 'f' ? [['彈簧形式', '車內扭力桿', 'MCL']] : [], 1),
  [p + '_heave']: n(z + '同步彈簧與避震器', (p === 'f' ? 'Front' : 'Rear') + ' heave spring & damper', '連接左右搖臂，僅在兩側車輪同時上下時作用。', '車速越高，下壓力越大，車身越貼近地面。此元件負責維持底板高度，且不影響單側車輪壓過路緣時的反應。', '彈簧鋼與鋁合金', [], 1),
  [p + '_damper']: n(z + '單輪避震器', (p === 'f' ? 'Front' : 'Rear') + ' corner damper', '將彈簧往復的能量轉為熱能，使車輪迅速停止晃動。', '內部活塞推動油液通過小孔與薄墊片，阻力隨速度增加。墊片的組合決定阻尼特性，為調校的重點。', '鋁合金與鋼', [], 1),
  [p + '_arb']: n(z + '防傾桿', (p === 'f' ? 'Front' : 'Rear') + ' anti-roll bar', '左右車輪高度不同時產生扭轉，抵抗車身側傾。', '兩輪同步上下時不作用。前後防傾桿的軟硬比例影響轉向特性，為現場最常調整的項目之一。', '彈簧鋼', [], 1),
});
const whl = (p, z, e) => ({
  [p + '_retain']: n(z + '輪防脫機構', e + ' wheel nut retention', '螺帽鬆脫時將其擋住，避免車輪脫離車身。', '採二段式設計：裝上螺帽時爪片內縮，通過後彈出卡住。換胎人員可由爪片位置判斷螺帽是否鎖妥。', '合金鋼', [['承受拉力', '20 kN', 'FIA'], ['承受扭矩', '300 Nm', 'FIA']]),
  [p + '_piston']: n(z + '卡鉗活塞', e + ' caliper pistons', '承受煞車油壓，將來令片推向碟盤。', '各活塞直徑不同，沿旋轉方向遞增，使來令片前後磨耗一致。活塞側壁開有通風孔，減少熱量傳入煞車油。', '鈦合金', [['活塞數量', '最多 4 對', 'FIA']]),
  [p + '_pads']: n(z + '來令片', e + ' brake pads', '與碟盤直接摩擦，產生煞車力。', '材質與碟盤相同，須達到工作溫度才能提供足夠的摩擦力。磨耗時表面會氧化變薄，因此冷卻量同時影響制動力與壽命。', '碳碳複合材料', [['每輪數量', '1 至 2 對', 'FIA']]),
  [p + '_shield']: n(z + '煞車隔熱筒', e + ' brake drum inner shroud', '隔開碟盤與輪圈，控制傳入輪胎的熱量。', '碟盤的熱量會經輪圈加熱輪胎。隔熱筒的開口大小決定熱量流向，為調整胎溫的手段之一。', '碳纖維複合材料', [], 1),
  [p + '_cover']: n(z + '輪圈外蓋', e + ' wheel disc', '覆蓋輪圈外側，使空氣沿車輪外側平順流過。', '規則要求外蓋為連續的旋轉對稱形狀，以減少車輪向外排出的亂流，讓後車更容易跟車。', '碳纖維複合材料或塑膠', [['形狀', '360 度連續', 'FIA']]),
});
export const T2 = {
  louvre: n('散熱百葉面板', 'Cooling louvre panel', '使散熱器後方的熱空氣由側箱上方排出。', '每片葉片向後傾斜，利用外部氣流將熱空氣抽出。車隊依各站氣溫選用不同開口的面板。', '碳纖維複合材料', [], 1),
  sidelight: n('側面警示燈', 'Lateral safety light', '車輛停於賽道或失去動力時，提醒側向來車。', '由 FIA 指定供應商統一供應，設置於兩側後視鏡的外殼內。', 'LED 燈具', [['數量', '左右各 1 個', 'FIA']], 1),
  airduct: n('車頂進氣道', 'Engine air intake duct', '將車頂進氣口的空氣送至渦輪增壓器的壓縮機。', '進氣口設於防滾架周圍，可取得較不受前輪干擾的空氣。內部設有濾網，防止碎屑損壞壓縮機葉輪。', '碳纖維複合材料', [], 1),
  heatshield: n('隔熱層', 'Heat shield', '阻擋排氣管與渦輪的輻射熱，保護碳纖維外殼。', '樹脂於高溫下會軟化並失去強度，因此高溫區域的外殼內側須貼覆反射隔熱材料。', '反射隔熱材料', [], 1),
  hans: n('頭頸保護裝置', 'Frontal head restraint (HANS)', '以繫帶連接頭盔與肩部支架，撞擊時限制頭部前甩。', '安全帶僅固定軀幹，頭部仍會因慣性前移。此裝置將負荷分散至肩部，降低頸椎受力。', '碳纖維複合材料', [], 1),
  mastercyl: n('煞車總泵與平衡桿', 'Master cylinders & balance bar', '將踏板的推力轉為煞車油壓。', '前後迴路各自獨立。後輪煞車另由電子控制系統調整油壓，以配合 MGU-K 的回收量。', '鋁合金', [], 1),
  extinguisher: n('滅火系統', 'Fire extinguisher', '火災時向座艙內噴灑滅火劑。', '車手可由座艙內啟動，場邊人員亦可由車外觸發。規則要求氣瓶須設置於單體殼內。', '複合材料或鋁合金氣瓶', [], 1),
  floor_core: n('底板蜂巢芯', 'Floor honeycomb core', '分隔上下兩層碳纖維蒙皮，提高底板的抗彎能力。', '材料離中心越遠，抵抗彎曲的效果越好。蜂巢芯以極輕的重量維持兩層蒙皮的距離。', '蜂巢芯材', [], 1),
  floor_bibstay: n('底板前緣支撐', 'Bib stay', '連接底板前端與單體殼，限制底板前端撞擊路面時的位移。', '規則僅允許設置單一元件，且特性不得隨時間、速度或溫度改變，因此不得使用油壓阻尼。車隊曾藉由此處的彈性降低車高，故規則另訂負重測試。', '鈦合金與彈簧鋼', [['數量上限', '1 個', 'FIA']], 1),
  floor_stay: n('底板拉桿', 'Floor stays', '自車身拉住底板外緣，避免高速時底板變形。', '底板外緣承受很大的向下拉力。變形會改變與地面的距離，影響下壓力，也可能引發車身上下跳動。', '鋼或高強度纖維', [['每側數量上限', '3 支', 'FIA'], ['直徑上限', '5 mm', 'FIA']], 1),
  floor_fence: n('底板導流鰭片', 'Floor fences', '於擴散器內引導氣流，並產生渦流延後剝離。', '2026 年規則將尺寸限制於長 450 mm、寬 40 mm、高 200 mm 的範圍內，數量較前一代減少。', '碳纖維複合材料', [['尺寸範圍', '450 × 40 × 200 mm', 'FIA']], 1),
  floor_ir: n('輪胎溫度感測器', 'Tyre IR sensor', '以紅外線量測後輪表面溫度。', '車隊依胎溫判斷輪胎的工作狀態，作為調整煞車冷卻與駕駛方式的依據。', '複合材料外殼與感測元件', [], 1),
  rw_rib: n('後翼內部骨架', 'Rear wing spars & ribs', '承受翼面的彎曲負荷，並維持翼型。', '後翼的負荷由翼樑集中至中央，再經支架傳至變速箱殼。', '碳纖維複合材料與結構泡棉', [], 1),
  rw_hanger: n('襟翼吊架', 'Flap hangers', '固定兩片襟翼的相對位置，使其同步轉動。', '規則允許最多四個吊架，且彼此間距不得小於 140 mm。', '鈦合金或碳纖維', [['數量上限', '4 個', 'FIA'], ['最小間距', '140 mm', 'FIA']], 1),
  rw_sep: n('後翼分隔器', 'Rear wing separators', '襟翼關閉時支撐襟翼，維持與主翼面之間的縫隙。', '高速時襟翼承受很大的壓力。分隔器提供固定的接觸面，避免翼面彎曲使縫隙縮小。', '碳纖維複合材料或金屬', [['數量', '3 至 5 對', 'FIA'], ['最小間距', '200 mm', 'FIA']], 1),
  rw_pivot: n('襟翼轉軸與支架', 'Flap pivots & brackets', '承受襟翼的負荷，並作為轉動中心。', '規則要求轉軸位於襟翼的後半段，並與車寬方向平行，因此襟翼打開時前緣向上抬起。', '鈦合金與鋼', [['旋轉支架數量上限', '3 個', 'FIA']], 1),
  rw_link: n('後翼曲柄與連桿', 'Flap crank & link', '將致動器的直線運動放大並轉向，頂起襟翼前緣。', '藉由曲柄的臂長比例，可用較短的致動器行程取得足夠的襟翼轉角。', '鈦合金與鋼', [], 1),
  rw_fairing: n('致動器整流罩', 'Actuator fairing', '包覆致動器與曲柄，減少其對後翼氣流的干擾。', '規則限定後翼僅能設置一個整流罩，且須位於指定範圍內。', '碳纖維複合材料', [['數量', '1 個', 'FIA']], 1),
  fw_rib: n('前翼內部骨架', 'Front wing spars & ribs', '承受翼面的彎曲負荷，並維持翼型。', '下壓力由蒙皮傳至翼樑，再經支架進入鼻錐。後緣厚度不足以設置翼肋，因此以泡棉芯支撐。', '碳纖維複合材料與結構泡棉', [], 1),
  fw_hanger: n('襟翼吊架', 'Flap hangers', '連接兩片襟翼，維持兩者之間的縫隙寬度。', '縫隙過寬或過窄都會影響氣流。規則允許最多八個吊架，且彼此間距不得小於 150 mm。', '鈦合金或碳纖維', [['數量上限', '8 個', 'FIA'], ['最小間距', '150 mm', 'FIA']], 1),
  fw_link: n('襟翼轉軸與曲柄', 'Flap shaft & crank', '將致動器的直線運動轉為襟翼的旋轉。', '規則要求轉軸位於襟翼前緣後方 25 mm 以內。左右兩側由同一橫桿帶動，確保動作一致。', '鋼與鈦合金', [['轉軸與襟翼前緣距離', '25 mm 以內', 'FIA']], 1),
  nose_frame: n('鼻錐內部隔板', 'Nose bulkheads', '維持鼻錐外殼的形狀，使撞擊時由前往後穩定潰縮。', '若外殼整體側向彎折，吸收的能量將大幅減少。隔板與漸增的外殼厚度可引導潰縮順序。', '碳纖維複合材料', [], 1),
  nose_mount: n('鼻錐快拆接頭', 'Nose quick-release fixings', '將鼻錐固定於單體殼前端。', '前翼受損時，車隊於進站期間更換整組鼻錐與前翼，因此接頭須可快速鎖定與鬆開。', '鈦合金與鋁合金', [], 1),
  pitot: n('皮托管', 'Pitot tube', '量測迎面氣流的壓力，用於計算空速。', '設置於鼻錐上方，以避開翼面與車輪造成的亂流。空速與輪速的差異可用來推算風速。', '不鏽鋼', [], 1),
  erscooler: n('電能系統散熱器', 'ERS cooler', '冷卻 MGU-K、控制電子與電池。', '電能系統的工作溫度低於引擎，因此使用獨立的冷卻迴路與散熱器。各隊配置位置不同，本圖設於引擎蓋下方。', '鋁合金', [['MGU-K 最大功率', '350 kW', 'F1']], 1),
  swirlpot: n('氣液分離罐', 'Swirl pot & header tank', '分離冷卻水中的氣泡，並提供受熱膨脹所需的空間。', '冷卻水沿切線方向進入罐內旋轉，較重的水靠向外側，氣泡則集中於中央並由頂部排出。氣泡會降低散熱效率，也可能損壞水泵。', '鋁合金', [], 1),
  oilpipe: n('機油管', 'Oil lines', '於引擎、油冷器與機油箱之間輸送機油。', '規則禁止含有冷卻液或機油的管路通過座艙，因此全部配置於單體殼後方。', '鋁合金與編織軟管', [['座艙內', '不得通過', 'FIA']], 1),
  erspipe: n('電能系統冷卻管', 'ERS coolant lines', '連接電池、控制電子、MGU-K 與專用散熱器。', '與引擎冷卻水分開，避免高溫的引擎冷卻水加熱電子元件。', '鋁合金或複合材料', [], 1),
  coolduct: n('側箱導風管', 'Sidepod cooling duct', '將側箱進氣口的空氣完整導向水箱正面。', '管道截面向後逐漸擴大，使空氣減速並提高壓力，再均勻通過鰭片。若周圍密封不良，空氣會繞過水箱，降低散熱量。', '碳纖維複合材料', [], 1),
  ...whl('f', '前', 'Front'), ...whl('r', '後', 'Rear'),
  ...inb('f', '前'), ...inb('r', '後'),
  rack: n('動力輔助轉向機', 'Power-assisted steering rack', '將轉向柱的旋轉轉為齒條的橫向移動，推動左右轉向拉桿。', '以油壓輔助，不得採用電子控制或電力驅動。轉向比固定，使車手可由方向盤感受前輪的抓地力。', '鋁合金與鋼', [['前輪轉角', '至少 +23° 與 −21°', 'FIA']], 1),
...Object.fromEntries([['f', '前', 'Front'], ['r', '後', 'Rear']].map(([p, z, e]) => [p + '_tether', n(z + '輪繫繩', e + ' wheel tethers', '懸吊斷裂時將車輪拉住，避免車輪脫離並飛向車手或觀眾。', '每個車輪設有三條，各自使用獨立的固定點，其中一條失效時不影響其餘兩條。', '高強度纖維', [['每輪數量', '3 條', 'FIA'], ['合計吸收能量', '至少 15 kJ', 'FIA']], 1)])),

  primary: n('主軸', 'Primary (lay) shaft', '接受引擎動力，並帶動八組齒輪。', '規則規定主軸須與曲軸同一中心線，且轉速相同。八個主動齒輪皆固定於軸上，與主軸同步旋轉。', '合金鋼', [['與副軸間距', '90 至 110 mm', 'FIA']]),
  secondary: n('副軸', 'Secondary (main) shaft', '承接目前檔位的齒輪動力，並由末端的錐齒輪輸出。', '規則規定副軸須位於主軸上方。八個從動齒輪於副軸上自由轉動，須由接合器鎖定後才傳遞動力。', '合金鋼', [['與中心面距離', '30 mm 以內', 'FIA']]),
  dogs: n('犬齒接合器', 'Dog rings', '於兩個齒輪之間橫向移動，將其中一個鎖定於副軸。', '以凸爪直接卡合，不使用一般轎車的同步器，因此換檔時間短，但接合瞬間的衝擊較大。', '合金鋼', [['升檔時間上限', '200 ms', 'FIA']]),
  forks: n('換檔撥叉', 'Selector forks', '夾住接合器外緣的凹槽，帶動其橫移。', '撥叉沿導桿滑動，位置由換檔鼓的凸輪槽決定。', '合金鋼', [], 1),
  barrel: n('換檔鼓', 'Gear-change barrel', '以旋轉角度決定目前接合的檔位。', '四道凸輪槽分別控制四支撥叉，使檔位只能依序切換，並避免同時鎖定不相容的兩組齒輪。', '合金鋼', [['位置', '軸心須高於副軸', 'FIA']], 1),
  shiftact: n('換檔致動器', 'Shift actuator', '以油壓轉動換檔鼓。', '車手撥動方向盤後方的撥片後，由標準電子控制器送出訊號。規則禁止自動換檔。', '鋁合金與鋼', [], 1),
  gbearings: n('變速箱軸承', 'Gearbox bearings', '支撐主軸、副軸、橫軸與差速器。', '齒輪受力時會互相推開。軸承與殼體的剛性越高，齒面接觸越均勻，磨耗越低。', '軸承鋼', [], 1),
  bevel: n('錐齒輪與橫軸', 'Bevel gear & cross shaft', '將動力由縱向轉為橫向。', '引擎與變速箱軸線沿車長方向，車輪軸線則沿車寬方向，因此須以錐齒輪轉向 90 度。', '合金鋼', [], 1),
  finaldrive: n('末端傳動齒輪', 'Final drive gear', '最後一次減速，並將扭矩傳入差速器。', '直徑最大的齒輪。規則規定其最小直徑與位置，以限制各隊縮小變速箱的程度。', '合金鋼', [['齒頂直徑下限', '205 mm', 'FIA']]),
  diffact: n('差速器致動器', 'Differential actuator', '以油壓壓緊摩擦片，調整左右輪的鎖定程度。', '車手可由方向盤選擇入彎、彎中與出彎的設定。', '鋁合金', [], 1),
  clutchshaft: n('離合器軸', 'Clutch shaft', '連接離合器與變速箱主軸。', '兩端以花鍵結合，使引擎與變速箱可分開拆卸。', '合金鋼', [], 1),
  clutchsensor: n('離合器軸扭矩感測器', 'Clutch shaft torque sensor', '量測傳入變速箱的扭矩。', '各隊須使用 FIA 指定的感測器，用於檢查離合器與扭矩控制是否符合規則。', '特殊鋼與電子元件', [], 1),
  clutchact: n('離合器致動器', 'Clutch actuator', '以油壓分離或接合離合器片。', '離合器的接合程度須由車手以撥片直接控制，不得由系統自動調整。', '鋁合金與鋼', [['回復時間上限', '50 ms', 'FIA']], 1),
  gearoil: n('變速箱機油泵', 'Gearbox oil pumps', '供應潤滑油至齒面與軸承，並抽回殼底的機油。', '機油若積存於殼底，會增加齒輪攪動的阻力，因此採用乾式油底殼與多段回油泵。', '鋁合金與鋼', [], 1),
  hydraulic: n('液壓閥組', 'Hydraulic manifold & servo valves', '將高壓油分配至換檔、離合器與差速器致動器。', '多個伺服閥集中於同一油路板，可縮短管路並便於整組更換。', '鋁合金', [], 1),
}, P2 = {
  column: { n: '轉向柱', en: 'Steering column', w: '將方向盤的旋轉傳至車頭的轉向機。', y: '中段的潰縮套管於撞擊時縮短，避免方向盤頂向車手。規則另以撞擊測試檢驗其性能。', f: [] },
  tub: { f: [['油箱側面測試', '110 kN（原 50 kN）', 'PF1'], ['座艙底部測試', '75 kN（原 30 kN）', 'PF1']] },
  floor: { y: '底板由中央船形與兩側較高的通道組成。邊緣的密封效果為設計重點，外側空氣滲入後，車底的低壓會隨之減弱。' },
  floorboard: { w: '位於前輪後方的直立導流板，用於處理前輪產生的亂流。', y: '規則要求導流板將氣流向內導引，與過去向外排出的做法相反，目的為減少影響後車的亂流。每側最多分為三片。', f: [['每側片數上限', '3 片', 'FIA']] },
  skid: { w: '圍繞量測孔的金屬塊，用於減緩木板的磨耗。', y: '最前方的量測孔必須設置，每組分為三片並與木板下緣齊平。車底接觸地面時的火花主要來自此零件。', f: [['每組片數', '3 片', 'FIA'], ['固定螺栓', '至少 M6', 'FIA']] },
  sideimpact: { w: '自單體殼兩側伸出的管狀吸能件，每側上下各一。', f: [['每側數量', '2 組', 'FIA'], ['車輪撞擊側面測試', '100 kN（原 40 kN）', 'PF1']] },
  mirror: { f: [['反射面', '寬 200 mm、高 50 mm', 'FIA']] },
  pedals: { y: '離合器僅於起步與停車時使用，因此改由方向盤後方的撥片操作。煞車踏板須承受車手的全力踩踏，結構較油門踏板厚實。' },
  fw_act: { m: '鋁合金與鋼', f: [['切換時間上限', '400 ms', 'FIA'], ['數量上限', '2 具', 'FIA']] }, rw_act: { m: '鋁合金與鋼', f: [['切換時間上限', '400 ms', 'FIA'], ['數量', '1 具', 'FIA']] },
  radiator: { f: [['扁管壁厚下限', '0.18 mm', 'FIA'], ['扁管內部截面積下限', '10 mm²', 'FIA']] },
  gears: { n: '副軸齒輪', en: 'Forward gears', w: '八個前進檔的從動齒輪，與主軸上的主動齒輪恆時咬合。', y: '各隊於賽季前申報八組齒比，2026 年僅可更改一次。每組齒輪須以鋼製成，寬度與重量均有下限。', f: [['檔位', '前進 8 檔，倒退 1 檔', 'MER'], ['每組重量下限', '600 g', 'FIA'], ['齒寬下限', '12 mm', 'FIA']] },
  driveshaft: { y: '兩端設有三球銷接頭，使車輪上下移動時仍能傳遞動力。', m: '鋼，中空', f: [['材質限制', '鋼', 'FIA']] },
  f_caliper: { n: '前卡鉗', en: 'Front caliper', w: '跨在碟盤兩側的油壓夾鉗，活塞與來令片皆安裝於其中。', m: '鋁合金', f: [['每輪數量', '1 具', 'FIA'], ['固定點', '最多 3 處', 'FIA']] }, r_caliper: { n: '後卡鉗', en: 'Rear caliper', m: '鋁合金', f: [['每輪數量', '1 具', 'FIA'], ['固定點', '最多 3 處', 'FIA']] },
  f_disc: { f: [['直徑', '325 至 345 mm', 'FIA'], ['厚度上限', '34 mm', 'FIA']] }, r_disc: { f: [['直徑', '260 至 280 mm', 'FIA'], ['厚度上限', '34 mm', 'FIA']] },
  f_push: { y: '推桿使彈簧與避震器得以設置於車內，減少暴露於氣流中的零件。車輪向上時，推桿受壓；若改為由上往下的配置並承受拉力，則稱為拉桿。' },
};
/** 舊零件代碼對應的細部零件 */
export const ALIAS = { f_inboard: 'f_rocker', r_inboard: 'r_rocker' };
