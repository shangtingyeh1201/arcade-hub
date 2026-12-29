/**
 * 台灣疾速：環島競飆 — 無畫面自動測試：npm run test:racer
 * 不加參數時，把各組測試分給多個程序同時跑；也可以只跑一組，例如：
 *   node scripts/test-taiwan-racer.mjs tracks
 *   node scripts/test-taiwan-racer.mjs race:coast
 */
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const IDS = ['beiyi', 'coast', 'taipei', 'wuling'];
const root = new URL('../games/taiwan-racer/', import.meta.url);
const load = (path) => import(new URL(path, root));
const ok = (name) => console.log(`✅ ${name}`);
const finite = (list, name) => list.forEach((v, i) => assert(Number.isFinite(v), `${name}[${i}] = ${v}`));

const jsonOf = (id) => JSON.parse(fs.readFileSync(new URL(`tracks/data/${id}.json`, root), 'utf8'));
async function trackOf(id) {
  const { Track } = await load('tracks/spline.js');
  const { trackMeta } = await load('tracks/index.js');
  return new Track(jsonOf(id), trackMeta(id));
}

/** 只有外殼的畫布：讓貼圖與模型程式能在沒有畫面的環境執行 */
function fakeCanvas() {
  const paint = { addColorStop() {} };
  const ctx = (c) => new Proxy({}, {
    get: (o, k) => {
      if (k in o) return o[k];
      if (k === 'canvas') return c;
      if (k === 'measureText') return (t) => ({ width: String(t).length * 10 });
      if (k === 'getImageData' || k === 'createImageData') return (a, b, w, h) => ({ width: w ?? a, height: h ?? b, data: new Uint8ClampedArray((w ?? a) * (h ?? b) * 4) });
      if (String(k).startsWith('create')) return () => paint;
      return () => undefined;
    },
    set: (o, k, v) => ((o[k] = v), true)
  });
  globalThis.document ??= { createElement: () => { const c = { width: 1, height: 1, style: {}, addEventListener() {} }; c.getContext = () => ctx(c); return c; } };
}

// ───────────────────────── 1. 賽道與投影 ─────────────────────────
async function tracks() {
  const { makeProjection, metres } = await load('tracks/projection.js');
  const { TRACKS } = await load('tracks/index.js');
  const { TRACK_SOURCES } = await load('tracks/sources.js');
  assert.deepEqual(TRACKS.map((t) => t.id), IDS);
  assert.deepEqual(TRACK_SOURCES.map((t) => t.id), IDS);

  for (const id of IDS) {
    const json = jsonOf(id);
    const { geometry, properties: p } = json.features[0];
    const proj = makeProjection(p.origin, p.scale);
    let worst = 0;
    for (const [lon, lat, h] of geometry.coordinates) {
      assert(lon > 119.9 && lon < 122.1 && lat > 21.8 && lat < 25.4, `${id} 有座標不在台灣`);
      assert(h > -7 && h < 3400, `${id} 海拔不合理：${h}`);
      const xy = proj.toXY(lon, lat);
      finite(xy, id);
      const back = proj.toLonLat(...xy);
      assert(Math.abs(back[0] - lon) < 1e-9 && Math.abs(back[1] - lat) < 1e-9, `${id} 投影來回不一致`);
      const real = metres([lon, lat], [p.origin.lon, p.origin.lat]) * p.scale;
      if (real > 100) worst = Math.max(worst, Math.abs(Math.hypot(...xy) - real) / real);
    }
    assert(worst < 0.002, `${id} 投影誤差 ${(worst * 100).toFixed(3)}%`);
    assert.match(json.meta.source, /OpenStreetMap/);
    ok(`${id}：${geometry.coordinates.length} 個座標都在台灣，投影誤差最多 ${(worst * 100).toFixed(3)}%`);
  }

  for (const id of IDS) {
    const t = await trackOf(id);
    for (const key of ['x', 'y', 'z', 'tx', 'tz', 'k', 'half', 'bank', 'grade']) finite(t[key], `${id}.${key}`);
    const src = TRACK_SOURCES.find((q) => q.id === id);
    const last = t.closed ? t.n : t.n - 1;
    let gap = 0;
    let bend = 0;
    let slope = 0;
    for (let i = 0; i < last; i++) {
      const j = (i + 1) % t.n;
      gap = Math.max(gap, Math.abs(Math.hypot(t.x[j] - t.x[i], t.z[j] - t.z[i]) - t.step));
      bend = Math.max(bend, Math.acos(Math.min(1, t.tx[i] * t.tx[j] + t.tz[i] * t.tz[j])));
      slope = Math.max(slope, Math.abs(t.y[j] - t.y[i]) / t.step);
    }
    assert(gap < 0.12, `${id} 取樣間距不均：${gap}`);
    assert(bend < 0.26, `${id} 有折角：${bend}`); // 武嶺真實髮夾彎半徑約 9 公尺
    assert(slope < src.maxGrade * 1.25 + 0.01, `${id} 坡度 ${slope}`);
    const tight = 1 / Math.max(...t.k.map(Math.abs));
    assert(tight > 8, `${id} 最急彎半徑 ${tight}`);
    assert(t.length > 4500 && t.length < 9500, `${id} 長度 ${t.length}`);
    assert.equal(t.closed, id === 'taipei');
    // 賽道座標與世界座標互轉
    for (let s = 5; s < t.length - 5; s += 37) for (const f of [-0.95, 0, 0.9]) {
      const d = f * t.at(s, {}).half;
      const p = t.place(s, d);
      const q = t.locate(p.x, p.z, s);
      assert(Math.abs(t.delta(s, q.s)) < 0.6 && Math.abs(q.d - d) < 0.12, `${id} 座標轉換 s=${s} d=${d} → ${q.s} ${q.d}`);
    }
    if (t.closed) {
      const a = t.at(t.length - 0.001, {});
      const b = t.at(0, {});
      assert(Math.hypot(a.x - b.x, a.z - b.z) < 0.02 && Math.abs(a.y - b.y) < 0.02, '起終點位置有斷層');
      assert(a.tx * b.tx + a.tz * b.tz > 0.9999 && Math.abs(a.k - b.k) < 1e-3 && Math.abs(a.half - b.half) < 0.02, '起終點方向、曲率或路寬有斷層');
      assert.equal(Math.round(t.wrap(t.length + 5)), 5);
      assert(Math.abs(t.delta(t.length - 3, 4) - 7) < 1e-6);
    }
    ok(`${id}：${(t.length / 1000).toFixed(2)} 公里${t.closed ? '，封閉環線首尾相接' : ''}，最急彎半徑 ${tight.toFixed(0)} 公尺，最大坡度 ${(slope * 100).toFixed(1)}%`);
  }
}

// ───────────────────────── 1b. 道路要和真實台灣一樣 ─────────────────────────
async function roads() {
  const { makeProjection, metres } = await load('tracks/projection.js');
  const { Ground } = await load('world/ground.js');
  const { lineCodes, CENTRE, EDGE } = await load('world/road.js');
  const { planRails } = await load('world/rails.js');
  const { unpackTown } = await load('world/town.js');
  const near = (t, lon, lat) => {
    const [x, y] = makeProjection(t.origin, 1).toXY(lon, lat);
    return t.locate(x, -y);
  };
  for (const id of IDS) {
    const t = await trackOf(id);
    const p = jsonOf(id).features[0].properties;
    assert.equal(p.scale, 1, `${id} 必須是真實比例`);
    t.origin = p.origin;
    const m = t.marks;
    let worst = 0;
    let wide = 0;
    if (!t.closed) {
      // 路形與路寬逐點對照空照圖量測值
      const { line } = JSON.parse(fs.readFileSync(new URL(`./racer/survey/${id}.json`, import.meta.url), 'utf8'));
      for (let i = 6; i < line.length - 6; i += 9) {
        const [lon, lat, half] = line[i];
        const q = near(t, lon, lat);
        worst = Math.max(worst, Math.abs(q.d));
        wide = Math.max(wide, Math.abs(t.at(q.s, {}).half - half));
      }
      assert(worst < 0.6, `${id} 路形偏離 ${worst} 公尺`);
      assert(wide < 0.6, `${id} 路寬偏離 ${wide} 公尺`);
      // 里程牌之間的距離應該等於官方里程
      const gaps = m.km.slice(1).map(([k, s], i) => Math.abs(s - m.km[i][1]) / (Math.abs(k - m.km[i][0]) * 1000));
      assert(Math.max(...gaps) < 1.09 && Math.min(...gaps) > 0.87, `${id} 里程牌間距 ${gaps.map((g) => g.toFixed(2))}`);
      const all = Math.abs(m.km.at(-1)[1] - m.km[0][1]) / (Math.abs(m.km.at(-1)[0] - m.km[0][0]) * 1000);
      assert(Math.abs(all - 1) < 0.012, `${id} 總里程差 ${all}`);
    }
    // 標線、護欄與隧道都在賽道範圍內
    for (const key of ['zebra', 'stop', 'text', 'arrow', 'km']) for (const r of m[key] || []) {
      const s = key === 'km' ? r[1] : r[0];
      assert(s > -60 && s < t.length + 60, `${id} ${key} 位置 ${s}`);
    }
    for (const q of t.sections) assert(q.to > q.from && q.from >= -1 && q.to <= t.length + 1, `${id} ${q.name}`);
    const codes = lineCodes(t);
    for (let i = 0; i < t.n; i++) {
      assert(t.half[i] > 1.9 && t.half[i] < 8, `${id} 路寬 ${t.half[i] * 2}`);
      assert(Math.abs(t.mid[i]) < t.half[i] * 0.5, `${id} 分向線偏到路邊 s=${i * t.step}`);
      assert(Object.values(CENTRE).includes(codes.centre[i]) && Object.values(EDGE).includes(codes.left[i]) && Object.values(EDGE).includes(codes.right[i]));
    }
    const ground = new Ground(t);
    const plan = planRails(t, (s, side) => {
      const c = t.at(s, {});
      return ground.natural(c.x - c.tz * side * (c.half + 15), c.z + c.tx * side * (c.half + 15)) - c.y;
    });
    const kinds = new Set([...plan[1], ...plan[-1]]);
    assert(!kinds.has(undefined));
    for (const [side, a, b] of m.gap) assert.equal(plan[side][t.index((a + b) / 2)], 'gap', `${id} 路口沒有封起來`);
    // 樓房不能蓋在路上
    const { buildings, streets } = unpackTown(t);
    const out = {};
    for (const b of buildings) for (const [x, z] of b.ring) {
      const r = ground.roadNear(x, z, 32, out);
      assert(r.d > 0 || r.p.tunnel || r.p.y > b.h + 2, `${id} 樓房壓到路 ${x},${z}`);
    }
    for (const s of streets) finite(s.pts.flat(), `${id} 街道`);
    // 隧道裡不能有山擋住
    for (const q of t.sections.filter((k) => k.type === 'tunnel' || k.type === 'gallery')) {
      if (ground.flat) continue;
      for (let s = q.from + 6; s < q.to - 6; s += 8) {
        const c = t.at(s, {});
        const h = ground.height(c.x, c.z);
        assert(q.type === 'gallery' ? h <= c.y : h > c.y + 7.5, `${id} ${q.name} 地形擋住車道 s=${s}`);
      }
    }
    ok(`${id}：真實比例${t.closed ? '' : `，路形最多差 ${worst.toFixed(2)} 公尺、路寬最多差 ${(wide * 2).toFixed(2)} 公尺，里程與官方相符`}；標線、${kinds.size} 種護欄、${t.sections.length} 段橋隧、${buildings.length} 棟樓房位置正確`);
  }
  const coast = await trackOf('coast');
  assert.deepEqual(coast.sections.filter((q) => q.type !== 'bridge').map((q) => q.name), ['南雅明隧道', '鼻頭隧道', '龍洞隧道']);
  const wuling = await trackOf('wuling');
  assert(Math.abs(wuling.at(wuling.finish, {}).y - 3275) < 6, '武嶺終點海拔要接近 3,275 公尺');
  // 台北要照單行方向：市民高架往西、建國高架往南、信義路往東、基隆路往北
  const city = await trackOf('taipei');
  for (const [s, x, z] of [[700, -1, 0], [3000, 0, 1], [4700, 1, 0], [6900, 0, -1]]) {
    const c = city.at(s, {});
    assert(c.tx * x + c.tz * z > 0.8, `台北 ${s} 公尺處逆向`);
  }
  const tower = makeProjection(jsonOf('taipei').features[0].properties.origin, 1).toXY(121.56454, 25.03398);
  assert(Math.abs(metres([121.56454, 25.03398], [jsonOf('taipei').features[0].properties.origin.lon, jsonOf('taipei').features[0].properties.origin.lat]) - Math.hypot(...tower)) < 6);
  ok('三座隧道名稱、武嶺海拔、台北單行方向與 101 位置都對');
}

// ───────────────────────── 2. 車輛、改裝、存檔 ─────────────────────────
async function vehicles() {
  const S = await load('vehicles/specs.js');
  const { CARS, TYRES, RIMS, NITROS, LIVERIES, DEFAULT_SETUP, buildSpec, abilityBars, cleanSetup } = S;
  assert(CARS.length >= 4 && TYRES.length === 4 && RIMS.length === 4 && NITROS.length === 3 && LIVERIES.length >= 3);
  const spec = (o, wet) => buildSpec({ ...DEFAULT_SETUP, ...o }, { wet });

  for (const car of CARS) {
    const base = spec({ car: car.id });
    const semi = spec({ car: car.id, tyre: 'semi' });
    assert(semi.mu > base.mu && spec({ car: car.id, tyre: 'semi' }, true).mu < spec({ car: car.id }, true).mu, '半熱熔：乾地更黏、濕地更滑');
    const drift = spec({ car: car.id, tyre: 'drift' });
    assert(drift.rear < base.rear && drift.charge > base.charge * 1.3, '甩尾胎：後輪較滑、集氣更快');
    const rain = [false, true].map((w) => spec({ car: car.id, tyre: 'rain' }, w).mu);
    assert(rain[0] < base.mu && rain[1] > spec({ car: car.id }, true).mu, '雨胎：濕地最穩');
    assert(spec({ car: car.id, rim: 'mesh' }).agility > base.agility);
    const gold = spec({ car: car.id, rim: 'gold' });
    assert(gold.power > base.power && gold.launch > base.launch && gold.vmax < base.vmax);
    const aero = spec({ car: car.id, rim: 'aero' });
    assert(aero.vmax > base.vmax && aero.drag < base.drag && aero.agility < base.agility);
    const twin = spec({ car: car.id, nitro: 'twin' });
    assert(twin.nitro.thrust > base.nitro.thrust && twin.nitro.last < base.nitro.last);
    assert.equal(spec({ car: car.id, nitro: 'quad' }).nitro.bursts, 2);
    for (const v of [base, semi, drift, gold, aero, twin]) finite([v.mu, v.power, v.launch, v.drag, v.vmax, v.brake, v.agility], car.id);
  }
  assert.equal(new Set(CARS.map((c) => spec({ car: c.id }).vmax)).size, CARS.length);
  ok('4 台車 × 輪胎／輪框／噴射：抓地、極速、加速、轉向與推力都照配備改變');

  const bars = (o) => Object.values(abilityBars({ ...DEFAULT_SETUP, ...o })).map((v) => v.toFixed(3)).join();
  for (const [key, list] of [['car', CARS], ['tyre', TYRES], ['rim', RIMS], ['nitro', NITROS]]) {
    assert.equal(new Set(list.map((x) => bars({ [key]: x.id }))).size, list.length, `${key} 的能力條沒有變化`);
  }
  ok('四維能力條會隨每一種零件變動');

  // 用真正的物理跑：零件差異必須反映在實際成績
  const { createCar, stepCar } = await load('physics/car.js');
  const drive = (o, { until, nitro = 0, max = 60, wet = false } = {}) => {
    const c = createCar(spec(o, wet));
    c.nitro = nitro;
    let t = 0;
    while (t < max && c.u < until) {
      stepCar(c, { gas: 1, brake: 0, steer: 0, hand: false, nitro: nitro > 0 }, 1 / 120);
      t += 1 / 120;
    }
    return { t, u: c.u, c };
  };
  const zero = Object.fromEntries(CARS.map((c) => [c.id, drive({ car: c.id }, { until: 100 / 3.6 }).t]));
  for (const c of CARS) assert(Math.abs(zero[c.id] - c.t100) < 0.75, `${c.name} 0–100 ${zero[c.id]}`);
  assert(drive({ rim: 'gold' }, { until: 60 }).t < drive({}, { until: 60 }).t - 0.05, '金框沒有比較快');
  assert(drive({ nitro: 'twin' }, { until: 45, nitro: 1 }).t < drive({}, { until: 45, nitro: 1 }).t, '雙出噴射沒有比較猛');
  assert(drive({}, { until: 45, nitro: 1 }).t < drive({}, { until: 45 }).t - 0.2, '氮氣沒有推力');
  const top = (o) => drive(o, { until: 999, max: 70 }).u * 3.6;
  assert(top({ rim: 'aero' }) > top({}) + 5, '氣動框極速沒有提高');
  for (const c of CARS) assert(Math.abs(top({ car: c.id }) - c.vmax) < c.vmax * 0.04, `${c.name} 極速 ${top({ car: c.id })}`);
  ok(`實際跑出來的 0–100：${CARS.map((c) => `${c.name} ${zero[c.id].toFixed(1)} 秒`).join('、')}`);

  // 3D 裝配
  fakeCanvas();
  const { CarView } = await load('vehicles/view.js');
  const { CarMaterials } = await load('vehicles/materials.js');
  const mats = new CarMaterials();
  const see = (v) => {
    const face = v.wheels[0].spin.children[0].children;
    return { paint: v.paint.geometry, coat: v.paint.material, pipes: v.pipes.geometry, jets: v.jets.length, rim: face[0].geometry, rimMat: face[0].material, tyre: face[1].material };
  };
  let models = 0;
  for (const car of CARS) {
    const view = new CarView(mats, cleanSetup({ ...DEFAULT_SETUP, car: car.id }));
    assert.equal(view.wheels.length, 4);
    const before = see(view);
    view.group.traverse((o) => { if (o.isMesh) finite(o.geometry.attributes.position.array, `${car.id} 模型`); });
    const change = (o) => { view.set(cleanSetup({ ...DEFAULT_SETUP, car: car.id, ...o })); return see(view); };
    const seen = { rim: new Set(), tyre: new Set(), pipes: new Set(), coat: new Set() };
    for (const r of RIMS) { const n = change({ rim: r.id }); seen.rim.add(n.rim); assert.equal(n.paint, before.paint); }
    for (const t of TYRES) seen.tyre.add(change({ tyre: t.id }).tyre);
    for (const n of NITROS) { const w = change({ nitro: n.id }); seen.pipes.add(w.pipes); assert.equal(w.jets, n.pipes, '噴射口數量'); }
    for (const l of LIVERIES) l.colors.forEach((_, color) => seen.coat.add(change({ livery: l.id, color }).coat));
    assert.equal(seen.rim.size, 4);
    assert.equal(seen.tyre.size, 4);
    assert.equal(seen.pipes.size, 3);
    assert.equal(seen.coat.size, LIVERIES.reduce((n, l) => n + l.colors.length, 0));
    assert.deepEqual(see(new CarView(mats, cleanSetup({ ...DEFAULT_SETUP, car: car.id }))), before, '車庫與比賽的外觀必須相同');
    // 對手用的精簡版
    for (const d of [1, 0]) {
      const low = new CarView(mats, cleanSetup({ ...DEFAULT_SETUP, car: car.id, nitro: 'quad' }), d, true);
      low.group.traverse((o) => { if (o.isMesh) finite(o.geometry.attributes.position.array, `${car.id} 精簡模型`); });
      assert.equal(low.jets.length, 4);
    }
    models++;
  }
  assert.equal(models, 4);
  ok('4 台車的 3D 輪框、胎紋、排氣管與塗裝都會跟著換，車庫與比賽用同一份外觀');

  // 存檔
  const { cleanSave, noteBest, readSave, writeSave, bestKey, lapsFor } = await load('save.js');
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const data = readSave();
  assert.deepEqual(data.setup, DEFAULT_SETUP);
  Object.assign(data.setup, { car: 'proto', tyre: 'semi', rim: 'aero', nitro: 'quad', livery: 'stripe', color: 3 });
  assert.equal(noteBest(data, bestKey('taipei', 3), { time: 640, car: '白羽 LM', bestLap: 205 }), true);
  assert.equal(data.best.taipei, undefined, '1 圈和 3 圈的紀錄要分開');
  assert.equal(lapsFor({ ...data, track: 'taipei', laps: 3 }), 3);
  assert.equal(lapsFor({ ...data, track: 'coast', laps: 3 }), 1);
  assert.equal(noteBest(data, 'coast', { time: 130.5, car: '白羽 LM' }), true);
  assert.equal(noteBest(data, 'coast', { time: 140, car: '嵐 GT' }), false);
  writeSave(data);
  assert.deepEqual(readSave(), data);
  store.set('arcade_hub_taiwan_racer_v1', '{壞掉');
  assert.deepEqual(readSave(), cleanSave());
  const odd = cleanSave({ setup: { car: 'x', color: 99, livery: 'solid' }, track: 'y', best: { coast: { time: 'NaN' } } });
  assert.equal(odd.setup.car, 'gt');
  assert.equal(odd.setup.color, LIVERIES[0].colors.length - 1);
  assert.deepEqual(odd.best, {});
  assert.deepEqual(cleanSave({ best: { coast: { time: 99 } } }).best, {}, '舊路形的紀錄不能沿用');
  ok('改裝與最佳紀錄可存回讀出，壞掉的存檔會還原成預設');
}

// ───────────────────────── 3. 規則、碰撞、復位 ─────────────────────────
async function rules() {
  const { Race, scoreFor } = await load('race/race.js');
  const { LEVELS, STYLE_CAP } = await load('config.js');
  const { collide, keepOnTrack } = await load('physics/contact.js');
  const { createCar } = await load('physics/car.js');
  const { buildSpec, DEFAULT_SETUP } = await load('vehicles/specs.js');
  const city = await trackOf('taipei');
  const hill = await trackOf('beiyi');
  const start = (race, input = {}) => { race.ignite(); while (race.phase === 'count') race.update(1 / 60, input); };

  // 圈數與名次
  {
    const log = [];
    const r = new Race({ track: city, setup: {}, level: 'easy', laps: 3, emit: (k, d) => log.push([k, d]) });
    assert.equal(r.cars.length, 6);
    assert.equal(r.player.place, 6, '玩家從最後一位出發');
    start(r);
    const p = r.player;
    r.clock = 80;
    p.travel = city.length - 1;
    r.advance(p, 2, 1 / 60);
    assert.equal(p.lap, 1);
    r.advance(p, -3, 1 / 60);
    r.advance(p, 4, 1 / 60);
    assert.equal(p.lap, 1, '在線上來回不會重複算圈');
    assert.equal(log.filter(([k]) => k === 'lap').length, 1);
    r.rank();
    assert.equal(p.place, 1);
    r.clock = 150;
    p.travel = city.length * 2 - 1;
    r.advance(p, 2, 1 / 60);
    assert.equal(p.lap, 2);
    assert.equal(p.finished, null);
    r.clock = 231;
    p.travel = city.length * 3 - 1;
    r.advance(p, 2, 1 / 60);
    assert(Math.abs(p.finished - 231) < 0.02);
    assert.equal(r.phase, 'done');
    assert(Math.abs(p.best - 70) < 0.05, `單圈最佳 ${p.best}`);
    const res = r.result();
    assert.equal(res.place, 1);
    assert.equal(res.rows.length, 6);
    r.cars[0].finished = 200;
    r.rank();
    assert.equal(p.place, 2, '先完賽的人排在前面');
    const back = new Race({ track: city, setup: {} });
    assert.equal(back.laps, 1, '沒指定時跑預設圈數');
    start(back);
    back.player.travel = 5;
    back.advance(back.player, -20, 1 / 60);
    assert(back.player.travel < 0 && back.player.lap === 0 && back.player.wrong > 0, '倒著開不會加圈');
    ok('三圈制：圈數、單圈最佳、完賽、名次與逆向判定');
  }

  // 起步
  {
    const grade = (from) => {
      let got;
      const r = new Race({ track: hill, setup: {}, emit: (k, d) => { if (k === 'go') got = d; } });
      r.ignite();
      while (r.phase === 'count') r.update(1 / 60, { gas: r.timer >= from ? 1 : 0 });
      for (let i = 0; i < 90; i++) r.update(1 / 60, { gas: 1 });
      return { got, u: r.player.u };
    };
    const [perfect, good, early, none] = [2.7, 2.1, 0.5, 9].map(grade);
    assert.deepEqual([perfect.got, good.got, early.got, none.got], ['perfect', 'good', 'early', 'normal']);
    assert(perfect.u > good.u && good.u > none.u && early.u < none.u, '起步加速應該是 完美 > 不錯 > 普通 > 太早');
    ok('起步彈射：完美、不錯、普通、太早四種判定都有對應的加速');
  }

  // 車碰車
  {
    const make = (x, z, u, heading = 0) => createCar(buildSpec(DEFAULT_SETUP), { x, z, u, heading });
    const a = make(0, 0, 40);
    const b = make(0.2, -4, 10);
    const force = collide(a, b);
    assert(force > 10 && a.u < 40 && b.u > 10, '追撞：後車變慢、前車被推快');
    const c = make(0, 0, 30);
    const d = make(0, 0, 30);
    for (let i = 0; i < 40; i++) collide(c, d);
    assert(Math.hypot(c.x - d.x, c.z - d.z) > 1.8, '重疊的車必須分開');
    for (const k of [a, b, c, d]) finite([k.x, k.z, k.u, k.w, k.yaw], '碰撞');
    const e = make(0, 0, 60);
    const f = make(0.4, -40, 0);
    let near = 99;
    for (let i = 0; i < 240; i++) {
      for (const k of [e, f]) { k.x += (Math.sin(k.heading) * k.u + Math.cos(k.heading) * k.w) / 120; k.z += (-Math.cos(k.heading) * k.u + Math.sin(k.heading) * k.w) / 120; }
      collide(e, f);
      near = Math.min(near, Math.hypot(e.x - f.x, e.z - f.z));
    }
    assert(near > 1.2, `高速撞擊時穿過去了：${near}`);
    ok('車體碰撞：彈性推擠、速度損耗，時速 216 公里也不會穿過去');
  }

  // 護欄與復位
  for (const track of [city, hill]) {
    let worst = 9;
    for (const side of [1, -1]) for (let s = 90; s < track.length - 200; s += 330) {
      const r = new Race({ track, setup: { car: 'hyper' } });
      start(r);
      r.cars.forEach((c) => { if (c !== r.player) c.ghost = 1e9; });
      const p = r.player;
      r.put(p, s, 0);
      p.u = 70;
      p.heading += side * 0.9;
      for (let i = 0; i < 90; i++) {
        r.update(1 / 60, { gas: 1, steer: side });
        worst = Math.min(worst, r.clearance(p));
        finite([p.x, p.y, p.z, p.u, p.w, p.s, p.d], '撞護欄');
      }
      r.respawn();
      assert(Math.abs(p.d) < 3 && p.u === 7 && Math.abs(p.heading - p.roadHeading) < 1e-6 && p.ghost > 0, '復位後要在路中央、車頭朝前');
      const from = p.s;
      for (let i = 0; i < 60; i++) r.update(1 / 60, { gas: 1 });
      assert(track.delta(from, p.s) > 6, '復位後無法前進');
    }
    assert(worst > 0.3, `${track.id} 車子穿出護欄 ${worst}`);
  }
  {
    const p = createCar(buildSpec(DEFAULT_SETUP), {});
    const at = hill.place(1000, 60);
    Object.assign(p, { x: at.x, z: at.z, s: 20 });
    keepOnTrack(p, hill);
    assert(Math.abs(p.d) < p.roadHalf + 1.3, '離賽道很遠時也要抓回來');
  }
  ok('整條賽道以時速 252 公里撞護欄：不穿出、不卡死，按復位都能繼續跑');

  // 計分
  {
    const [easy, , hard] = LEVELS;
    const of = (o) => scoreFor({ time: 150, par: 150, level: easy, place: 1, style: 0, ...o });
    assert.equal(of({}), 11500);
    assert(of({ time: 140 }) > of({}) && of({ place: 2 }) < of({}) && of({ level: hard }) > of({}));
    assert.equal(of({ style: 9999 }) - of({}), STYLE_CAP);
    assert.equal(of({ time: null }), 0);
    ok('分數：越快、名次越前、難度越高分數越高，甩尾獎勵有上限');
  }
}

// ───────────────────────── 4. AI 跑完全程 ─────────────────────────
async function race(id) {
  const { Race } = await load('race/race.js');
  const track = await trackOf(id);
  const { wet } = track.meta;
  const wins = [];
  for (const level of ['easy', 'mid', 'hard']) {
    const r = new Race({ track, setup: { car: 'gt', tyre: wet ? 'rain' : 'semi' }, level, wet, seed: 7, autopilot: true });
    r.ignite();
    let passes = 0;
    let respawns = 0;
    let old = '';
    let near = 9;
    r.emit = (k) => { if (k === 'respawn') respawns++; };
    for (let i = 0; i < 60 * 400 && r.cars.some((c) => c.finished === null); i++) {
      r.update(1 / 60, {});
      const now = r.order.map((c) => c.id).join('');
      if (r.phase === 'run' && r.clock > 5 && now !== old) passes++;
      old = now;
      for (const c of r.cars) {
        near = Math.min(near, r.clearance(c));
        if (!Number.isFinite(c.x + c.y + c.z + c.u + c.w + c.heading + c.rpm)) assert.fail(`${id} ${level} ${c.name} 出現 NaN`);
      }
    }
    const times = r.cars.map((c) => c.finished);
    assert(times.every(Number.isFinite), `${id} ${level} 有車沒跑完：${times}`);
    assert(near > 0.3, `${id} ${level} 有車飛出賽道：${near}`);
    assert(respawns <= 2, `${id} ${level} 卡住 ${respawns} 次`);
    assert(passes >= 3, `${id} ${level} 全程沒有超車`);
    const spread = Math.max(...times) - Math.min(...times);
    assert(spread < 25, `${id} ${level} 首尾差 ${spread}`);
    wins.push(Math.min(...times));
    ok(`${id} ${level}：六台車全部完賽，冠軍 ${wins.at(-1).toFixed(1)} 秒，首尾差 ${spread.toFixed(1)} 秒，名次變動 ${passes} 次，復位 ${respawns} 次`);
  }
  assert(wins[0] > wins[1] && wins[1] > wins[2], `${id} 難度沒有拉開：${wins}`);
  const { par } = track.meta;
  assert(par > wins[2] && par < wins[0], `${id} 標準時間 ${par} 不在合理範圍`);

  // 玩家什麼都不會、只踩油門直衝，也不能壞掉
  const r = new Race({ track, setup: {}, level: 'easy', seed: 3 });
  r.ignite();
  for (let i = 0; i < 60 * 60; i++) r.update(1 / 60, { gas: 1, steer: Math.sin(i / 40), nitro: i % 300 < 60, hand: i % 500 < 40 });
  assert(r.clearance(r.player) > 0.3 && Number.isFinite(r.player.x + r.player.u));
  ok(`${id}：亂開一分鐘仍留在賽道內`);
}

// ───────────────────────── 路面上不可以有東西擋住 ─────────────────────────
/** 把地形三角形放進格子，沿整條路在車子與鏡頭會經過的高度查有沒有地面 */
async function clear(id) {
  fakeCanvas();
  const { Ground } = await load('world/ground.js');
  const { buildTiles, farGeometry } = await load('world/terrain.js');
  const track = await trackOf(id);
  const ground = new Ground(track);
  const list = [farGeometry(ground)];
  if (!ground.flat) await buildTiles(ground, (g) => list.push(g), async () => {}, false);
  const cell = 10;
  const cells = new Map();
  const key = (x, z) => Math.floor(x / cell) * 100003 + Math.floor(z / cell);
  for (let i = 0; i < track.n; i++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const k = key(track.x[i] + a * cell, track.z[i] + b * cell);
    if (!cells.has(k)) cells.set(k, []);
  }
  for (const g of list) {
    const p = g.attributes.position.array;
    finite(p, `${id} 地形`);
    const ix = g.index.array;
    for (let q = 0; q < ix.length; q += 3) {
      const t = [0, 1, 2].flatMap((k) => [p[ix[q + k] * 3], p[ix[q + k] * 3 + 1], p[ix[q + k] * 3 + 2]]);
      for (let i = Math.floor(Math.min(t[0], t[3], t[6]) / cell); i <= Math.floor(Math.max(t[0], t[3], t[6]) / cell); i++) {
        for (let j = Math.floor(Math.min(t[2], t[5], t[8]) / cell); j <= Math.floor(Math.max(t[2], t[5], t[8]) / cell); j++) cells.get(i * 100003 + j)?.push(t);
      }
    }
  }
  let spots = 0;
  for (let s = 0; s < track.length; s += 1) {
    const { half } = track.at(s, {});
    for (const f of [-1, -0.5, 0, 0.5, 1]) {
      const o = track.place(s, f * (half + 0.6), {});
      for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of cells.get(key(o.x, o.z)) || []) {
        const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(det) < 1e-6) continue;
        const u = ((bz - cz) * (o.x - cx) + (cx - bx) * (o.z - cz)) / det;
        const v = ((cz - az) * (o.x - cx) + (ax - cx) * (o.z - cz)) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const up = u * ay + v * by + (1 - u - v) * cy - o.y;
        assert(up < 0.2 || up > 4.6, `${id} ${s.toFixed(0)} 公尺處有地面擋在路上（高出路面 ${up.toFixed(1)} 公尺）`);
      }
      spots++;
    }
  }
  ok(`${id}：全程 ${spots} 個位置，路面上方 4.6 公尺內沒有地形擋住`);
}

// ───────────────────────── 甩尾手感 ─────────────────────────
async function drift() {
  const { CARS, TYRES, buildSpec, cleanSetup, DEFAULT_SETUP } = await load('vehicles/specs.js');
  const { createCar, stepCar } = await load('physics/car.js');
  const dt = 1 / 120;
  const angle = (c) => (Math.atan2(c.w, Math.max(0.5, c.u)) * 180) / Math.PI;
  let n = 0;
  for (const car of CARS) for (const tyre of TYRES) for (const kmh of [55, 90, 130]) for (const side of [1, -1]) for (const hold of [true, false]) {
    const c = createCar(buildSpec(cleanSetup({ ...DEFAULT_SETUP, car: car.id, tyre: tyre.id })), { u: kmh / 3.6, gear: 3 });
    const name = `${car.name} ${tyre.name} ${kmh} ${side > 0 ? '右' : '左'}${hold ? '按住' : '點一下'}`;
    const steady = [];
    for (let t = 0; t < 2; t += dt) {
      // 用鍵盤的人會點放方向鍵修正，不能因此跳出甩尾
      const tap = t > 1.2 && t < 1.35;
      stepCar(c, { gas: 1, steer: tap ? 0 : side, hand: hold || t < 0.3 }, dt);
      if (t > 0.6) {
        steady.push(-angle(c) * side);
        assert(c.yaw * side > 0.05, `${name}：甩尾中途停止轉彎`);
      }
    }
    const [lo, hi] = [Math.min(...steady), Math.max(...steady)];
    assert(lo > 11 && hi < 36, `${name}：角度 ${lo.toFixed(0)}～${hi.toFixed(0)} 度`);
    assert(hi - lo < 12, `${name}：角度忽大忽小 ${(hi - lo).toFixed(1)} 度`);
    assert(c.drifting && c.driftScore > 20, `${name}：沒有算成甩尾`);
    assert(c.u * 3.6 > kmh * 0.8, `${name}：掉速太多 ${(c.u * 3.6).toFixed(0)}`);
    let back = 0;
    for (let t = 0; t < 1.3; t += dt) {
      stepCar(c, { gas: 1, steer: 0 }, dt);
      back = Math.max(back, angle(c) * side);
    }
    assert(back < 2 && Math.abs(angle(c)) < 2 && Math.abs(c.yaw) < 0.1, `${name}：放開後沒有平順回正`);
    n++;
  }
  ok(`${n} 種車、輪胎、速度與方向：甩得起來、角度穩定、不停轉、放開平順回正`);
}

const groups = { tracks, roads, vehicles, rules, race, clear, drift };
const only = process.argv[2];
if (only) {
  const [name, arg] = only.split(':');
  await groups[name](arg);
} else {
  const me = fileURLToPath(import.meta.url);
  const jobs = ['tracks', 'roads', 'vehicles', 'rules', 'drift', ...IDS.map((id) => `clear:${id}`), ...IDS.map((id) => `race:${id}`)];
  const t0 = Date.now();
  const bad = await Promise.all(jobs.map((job) => new Promise((done) => {
    execFile(process.execPath, [me, job], { timeout: 120000 }, (err, out, fail) => {
      console.log(`── ${job}\n${out}${err ? `❌ ${job} 失敗\n${fail}` : ''}`);
      done(err ? 1 : 0);
    });
  })));
  const n = bad.reduce((a, b) => a + b, 0);
  console.log(n ? `❌ ${n} 組失敗` : `全部通過（${((Date.now() - t0) / 1000).toFixed(1)} 秒）`);
  process.exitCode = n ? 1 : 0;
}
