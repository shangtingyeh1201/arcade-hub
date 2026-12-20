/**
 * 台北街頭 — 無畫面模擬測試：npm run test:street
 * 在 Node 直接執行城市模擬，檢查高度、碰撞、交通規則、行人、警察與任務。
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { buildGraph } from '../games/taipei-commute/map/graph.js';
import { along } from '../games/taipei-commute/map/geom.js';
import { toXY } from '../games/taipei-commute/map/projection.js';
import { Roads } from '../games/taipei-street/city/roads.js';
import { Blocks, cellOf, insidePoly } from '../games/taipei-street/city/blocks.js';
import { City } from '../games/taipei-street/sim/city.js';
import { makeRide } from '../games/taipei-street/sim/cars.js';
import { STARTS, DAY } from '../games/taipei-street/config.js';

const read = (n) => JSON.parse(fs.readFileSync(new URL(`../games/taipei-commute/data/${n}`, import.meta.url)));
const graph = buildGraph(read('taipei-roads.json'));
const roads = new Roads(graph);
const blocks = new Blocks(roads, read('taipei-scenery.json'));
const DT = 1 / 30;
let events = [];
const make = (o = {}) => {
  const log = [];
  events = log;
  return new City({ graph, roads, blocks, start: STARTS[0], seed: 7, emit: (k, d) => log.push([k, d]), ...o });
};
const run = (c, sec, input = {}) => {
  for (let t = 0; t < sec && !c.over; t += DT) c.update(DT, typeof input === 'function' ? input(c) : input);
};
const offended = (id) => events.some(([k, d]) => k === 'offense' && d.id === id);
const inWall = (p) => [...blocks.solids.query(p.x, p.y, 0)].some((o) => o.poly && insidePoly(o.poly, p.x, p.y));
const ok = (name) => console.log(`✅ ${name}`);

// 高架坡度連續
{
  let steep = 0;
  for (const s of roads.all.filter((q) => q.elev)) {
    for (let d = 1; d < s.length; d++) steep = Math.max(steep, Math.abs(roads.height(s, d) - roads.height(s, d - 1)));
  }
  assert(steep < 0.09, `坡度 ${steep}`);
  ok(`高架坡度連續（每公尺最多 ${steep.toFixed(3)}）`);
}

// 生成的建物不可壓到車道
{
  for (const st of STARTS) {
    const [cx, cy] = cellOf(...toXY(st.lon, st.lat));
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) blocks.force(cx + i, cy + j);
  }
  const lots = [...blocks.cells.values()].flatMap((c) => c.lots);
  const k = [-0.45, 0, 0.45];
  const bad = lots.filter((l) => k.some((i) => k.some((j) => roads.onRoad(l.x + l.hx * l.len * i + l.hy * l.wid * j, l.y + l.hy * l.len * i - l.hx * l.wid * j))));
  assert.equal(bad.length, 0);
  assert(lots.length > 1500);
  ok(`${lots.length} 棟生成建物都沒有壓到車道`);
}

// 四個起點都站在人行道上，能走動且不會穿牆
for (const st of STARTS) {
  const c = make({ start: st });
  const p = c.player;
  assert(!roads.onRoad(p.x, p.y), `${st.title} 起點在車道上`);
  const from = [p.x, p.y];
  let inside = 0;
  let far = 0;
  for (let i = 0; i < 40 * 30; i++) {
    if (i % 45 === 0) p.h += (c.rng() - 0.5) * 2;
    p.hp = 100;
    c.update(DT, { fwd: 1, run: true });
    far = Math.max(far, Math.hypot(p.x - from[0], p.y - from[1]));
    if (inWall(p)) inside++;
  }
  assert.equal(inside, 0, `${st.title} 穿牆 ${inside}`);
  assert(far > 15, `${st.title} 只走了 ${far}`);
  assert(c.traffic.list.length > 20, `${st.title} 車流 ${c.traffic.list.length}`);
  assert(c.peds.length > 20, `${st.title} 行人 ${c.peds.length}`);
  ok(`${st.title}：走動 ${far.toFixed(0)} m、車 ${c.traffic.list.length}、行人 ${c.peds.length}、接案點 ${c.jobs.offers.length}`);
}

// 行人會持續移動，也會過馬路；車流不會卡死
{
  const c = make({ start: STARTS[1] });
  const at = new Map(c.peds.map((q) => [q, [q.x, q.y]]));
  let cross = 0;
  run(c, 60, (w) => {
    cross += w.peds.filter((q) => q.onRoad).length;
    return {};
  });
  const left = [...at].filter(([q]) => c.peds.includes(q) && !q.idle);
  const still = left.filter(([q, a]) => Math.hypot(q.x - a[0], q.y - a[1]) < 3);
  assert(still.length <= left.length * 0.25, `${still.length}/${left.length} 行人不動`);
  assert(cross > 0, '沒有行人過馬路');
  const avg = c.traffic.list.reduce((a, v) => a + v.v, 0) / c.traffic.list.length;
  assert(avg > 1, `車流均速 ${avg}`);
  ok(`行人持續移動（${left.length - still.length}/${left.length}），車流均速 ${(avg * 3.6).toFixed(0)} km/h`);
}

/** 走到最近一台指定車種旁邊並上車 */
const grab = (c, kind) => {
  const p = c.player;
  const dist = (q) => Math.hypot(q.x - p.x, q.y - p.y);
  const v = [...blocks.cells.values()].flatMap((q) => q.parked).filter((q) => q.kind === kind).sort((a, b) => dist(a) - dist(b))[0];
  const l = v.wid / 2 + 0.6;
  Object.assign(p, { x: v.x + v.hy * l, y: v.y - v.hx * l, z: v.z });
  c.refresh();
  c.interact();
  return p.car;
};
for (const kind of ['scooter', 'car']) {
  const c = make({ start: STARTS[1] });
  assert(grab(c, kind), `${kind} 上車失敗`);
  run(c, 0.3);
  c.interact();
  assert.equal(c.player.car, null);
  assert(c.reachable(), '下車後應能再上車');
  ok(`${kind === 'car' ? '轎車' : '機車'}可以上車與下車`);
}

/** 清空車流，把玩家放到指定邊上開車 */
const drive = (c, e, s, kind = 'car', v = 0) => {
  const t = along(e.pts, e.cum, s);
  const lat = e.lane0 + 1.6;
  const car = makeRide(kind, t.x + t.hy * lat, t.y - t.hx * lat, roads.edgeHeight(e, s), Math.atan2(t.hy, t.hx), '#fff');
  car.v = v;
  Object.assign(c.player, { x: car.x, y: car.y, z: car.z, h: car.h, car });
  c.refresh();
  c.traffic.list = [];
  c.people.list = [];
  c.trafficMax = c.pedMax = 0;
  c.still = [];
  return car;
};
const straight = (e) => {
  if (e.len < 120 || e.seg.elev || e.seg.tunnel || !e.from.main || !e.to.main || e.seg.rank < 3) return false;
  const a = along(e.pts, e.cum, 5);
  const b = along(e.pts, e.cum, e.len - 5);
  return a.hx * b.hx + a.hy * b.hy > 0.9995;
};

// 闖紅燈會罰，綠燈不會
for (const color of ['r', 'g']) {
  const e = graph.edges.find((q) => q.stop && q.lanes > 1 && straight(q));
  const c = make();
  while (c.signals.state(e.stop).color !== color || c.signals.state(e.stop).left < 6) c.signals.update(0.25);
  drive(c, e, e.stop.s - 20, 'car', 10);
  run(c, 2.6, { gas: 0.4 });
  assert.equal(offended('red'), color === 'r', `${color} 燈判定錯誤`);
}
ok('闖紅燈會被舉發，綠燈通過不會');

// 逆向
{
  const e = graph.edges.find((q) => q.seg.oneway && straight(q));
  const c = make();
  const car = drive(c, e, e.len - 8, 'car', 10);
  car.h += Math.PI;
  run(c, 4, { gas: 0.3 });
  assert(offended('wrongWay'));
  ok('單行道逆向會被舉發');
}

// 高架：護欄擋得住，機車會被舉發
{
  const seg = graph.deco.filter((d) => d.elev && d.rank >= 4).sort((a, b) => b.length - a.length)[0];
  const c = make();
  const s = seg.length / 2;
  const p = along(seg.pts, seg.cum, s);
  const car = makeRide('scooter', p.x, p.y, roads.height(seg, s), Math.atan2(p.hy, p.hx) + 0.35, '#fff');
  car.v = 9;
  Object.assign(c.player, { x: car.x, y: car.y, z: car.z, h: car.h, car });
  run(c, 3, { gas: 0.3 });
  assert(c.player.z > 3, `掉下高架 z=${c.player.z}`);
  assert(offended('viaduct'));
  ok(`${seg.name || '高架'}：護欄有效，機車上高架會被舉發`);
}

// 橫衝直撞不會穿牆
{
  const c = make({ start: STARTS[1] });
  const car = grab(c, 'car');
  let inside = 0;
  for (let i = 0; i < 60 * 30; i++) {
    car.hp = c.player.hp = 100;
    c.police.heat = 0;
    c.update(DT, { gas: 1, steer: Math.sin(i / 40) });
    assert(c.player.car === car);
    assert(Number.isFinite(car.x + car.y + car.z + car.v));
    if (inWall(car)) inside++;
  }
  assert.equal(inside, 0, `車輛穿牆 ${inside}`);
  ok('橫衝直撞一分鐘沒有穿牆或數值異常');
}

// 撞到行人：跌倒後會站起來，並引來關注
{
  const c = make({ start: STARTS[1] });
  const q = c.people.list[0];
  const car = drive(c, graph.edges.find(straight), 20, 'car', 12);
  c.people.list = c.peds = [q];
  Object.assign(q, { x: car.x + car.hx * 2.3, y: car.y + car.hy * 2.3, idle: true, z: 0 });
  c.contact();
  assert(q.down > 0 && c.police.stars >= 1, `down ${q.down} heat ${c.police.heat}`);
  for (let i = 0; i < 8 * 30; i++) c.people.step(q, DT);
  assert(q.down <= 0);
  ok('撞到行人會跌倒再爬起來，並引來警方關注');
}

// 警車會追上並開單；躲開一段時間會解除
for (const st of STARTS) {
  const c = make({ start: st });
  c.earn(5000);
  c.police.heat = 80;
  run(c, 90, (w) => {
    w.police.heat ||= 0;
    if (!w.stats.busted) w.police.heat = Math.max(w.police.heat, 45);
    return {};
  });
  const left = c.police.cars.map((q) => Math.hypot(q.x - c.player.x, q.y - c.player.y).toFixed(0));
  assert(c.stats.busted >= 1, `${st.title}：警車沒追到，距離 ${left}`);
  assert(c.money < 5000);
}
{
  const c = make();
  c.police.heat = 30;
  c.police.spawn = () => {};
  run(c, 20);
  assert.equal(c.police.stars, 0);
  ok('警車在四個起點都追得到玩家，躲開後會解除關注');
}

// 每種任務都能接單、領錢、逾時
{
  const c = make();
  const p = c.player;
  for (const type of ['commute', 'food', 'fare', 'walk']) {
    const o = c.jobs.offers.find((q) => q.type === type);
    assert(o, `缺少 ${type}`);
    assert(o.reward > 0 && o.limit > 20 && o.len > 50);
    Object.assign(p, { x: o.x, y: o.y, z: 0, car: null });
    if (o.conf.car) {
      c.jobs.update(DT);
      assert.equal(c.jobs.job, null, '步行不能接載客');
      p.car = makeRide('car', o.x, o.y, 0, 0, '#fff');
    }
    c.jobs.offers = [o, ...c.jobs.offers.filter((q) => q !== o)];
    c.jobs.update(DT);
    assert.equal(c.jobs.job?.type, type);
    assert(c.jobs.gps, `${type} 沒有導航路線`);
    const before = c.money;
    Object.assign(p, { x: o.to.x, y: o.to.y });
    c.jobs.timer = 99;
    c.jobs.update(DT);
    assert.equal(c.jobs.job, null);
    assert(c.money > before);
    c.jobs.timer = 99;
  }
  p.car = null;
  c.jobs.offers = [];
  c.jobs.refill();
  const o = c.jobs.offers.find((q) => !q.conf.car);
  Object.assign(p, { x: o.x, y: o.y });
  c.jobs.update(DT);
  c.jobs.update(o.limit + 1);
  assert(events.some(([k]) => k === 'job-fail'));
  ok('四種任務都能接單、領錢與逾時失敗');
}

// 一整天會準時結束
{
  const c = make({ start: STARTS[3], lite: true });
  const t = performance.now();
  run(c, DAY.seconds + 5, (w) => ({ fwd: Math.sin(w.time / 9) > 0 ? 1 : 0 }));
  assert(c.over && events.some(([k]) => k === 'over'));
  ok(`完整一天 ${Math.round(c.time)} 秒後結束（模擬耗時 ${((performance.now() - t) / 1000).toFixed(1)} 秒）`);
}
console.log('🎉 台北街頭模擬測試全部通過');
