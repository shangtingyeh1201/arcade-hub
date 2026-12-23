/**
 * 台北街頭 — 無畫面模擬測試：npm run test:street
 * 在 Node 直接執行城市模擬，檢查高度、碰撞、交通規則、行人、警察與任務。
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { matchEdge } from '../games/taipei-commute/map/graph.js';
import { findPath, makeRoute } from '../games/taipei-commute/map/pathfind.js';
import { joinCity } from '../games/taipei-street/city/net.js';
import { MAKES, spec, pickMake, gearLabel } from '../games/taipei-street/sim/makes.js';
import { dynamics } from '../games/taipei-street/sim/drive.js';
import { along, nearestOn } from '../games/taipei-commute/map/geom.js';
import { toXY } from '../games/taipei-commute/map/projection.js';
import { Roads, beside } from '../games/taipei-street/city/roads.js';
import { Blocks, cellOf, insidePoly } from '../games/taipei-street/city/blocks.js';
import { City } from '../games/taipei-street/sim/city.js';
import { makeRide, stepRide } from '../games/taipei-street/sim/cars.js';
import { feet } from '../games/taipei-street/city/piers.js';
import { CATEGORIES, assign } from '../games/taipei-street/city/shops.js';
import { ITEMS, stamina } from '../games/taipei-street/sim/fight.js';
import { velocity } from '../games/taipei-street/sim/shove.js';
import { severity } from '../games/taipei-street/sim/peds.js';
import { wound } from '../games/taipei-street/sim/damage.js';
import { routeDots } from '../games/taipei-street/view/chunks.js';
import { STARTS, DAY } from '../games/taipei-street/config.js';

const read = (n) => JSON.parse(fs.readFileSync(new URL(`../games/taipei-commute/data/${n}`, import.meta.url)));
const mine = (n) => JSON.parse(fs.readFileSync(new URL(`../games/taipei-street/data/${n}`, import.meta.url)));
const { graph, scenery, shops, metro: rails } = joinCity(
  { roads: read('taipei-roads.json'), scenery: read('taipei-scenery.json'), shops: mine('shops.json'), metro: mine('metro.json'), real: mine('real.json') },
  { roads: mine('south-roads.json'), scenery: mine('south-scenery.json'), shops: mine('south-shops.json') }
);
const roads = new Roads(graph);
const blocks = new Blocks(roads, scenery, shops, rails);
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

// 每個起點都站在人行道上，能走動且不會穿牆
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
// 上一局開走、撞凹的車，下一局要恢復原狀
{
  const a = make({ start: STARTS[0] });
  const n = a.still.length;
  const near = [...a.still];
  near[0].dents = [{ f: 1, l: 0, d: 0.3 }];
  near[0].x += 5;
  Object.assign(a.player, { x: near[1].x + near[1].hy * 1.2, y: near[1].y - near[1].hx * 1.2, z: near[1].z });
  a.interact();
  assert(a.player.car && a.still.length === n - 1);
  const b = make({ start: STARTS[0] });
  assert.equal(b.still.length, n);
  assert(!b.still[0].dents && Math.abs(b.still[0].x - near[0].x + 5) < 1e-9);
  ok('每一局的路邊車輛各自獨立');
}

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

// 真實店家：掛在正確路段與側邊、離實際座標不遠、不重複，沒有資料時也能玩
{
  assert(shops.meta.license.startsWith('ODbL') && shops.shops.length > 5000);
  assert(shops.shops.every(([n, c, x, y]) => n && CATEGORIES[c] && Number.isFinite(x + y)));
  for (const st of STARTS) {
    const [cx, cy] = cellOf(...toXY(st.lon, st.lat));
    const want = new Set();
    const got = [];
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const cell = blocks.force(cx + i, cy + j);
        for (const seg of cell.segs) for (const side of [1, -1]) for (const q of blocks.shopsBy.get(`${seg.id},${side}`) || []) want.add(q);
        for (const lot of cell.lots) {
          for (const q of (lot.signs || []).flat()) {
            if (!q) continue;
            got.push([q, Math.hypot(q.x - lot.x, q.y - lot.y)]);
            assert(lot.shop, '有招牌的房子應該是店面');
          }
        }
        for (const o of cell.osm) {
          for (const q of o.shops || []) want.add(q);
          for (const g of o.signs || []) {
            assert(g.t0 >= 0 && g.t1 <= 1 && o.poly[g.i]);
            for (const q of g.stack) if (q) got.push([q, 0]);
          }
        }
      }
    }
    assert.equal(new Set(got.map((g) => g[0])).size, got.length, '同一家店出現兩次');
    const d = got.map((g) => g[1]).sort((a, b) => a - b);
    assert(got.length / want.size > 0.75 && d[Math.floor(d.length / 2)] < 20, `${st.title} ${got.length}/${want.size} 中位 ${d[Math.floor(d.length / 2)]}`);
  }
  const slots = [0, 7, 14].map((s) => ({ s, stack: [], room: 1 }));
  const left = assign(slots, [{ s: 1 }, { s: 0 }, { s: 7 }, { s: 13 }, { s: 200 }, { s: 6, up: true }]);
  assert(slots.every((q) => q.stack[0]) && left === 1 && slots[0].stack[0].s === 0 && slots[1].stack[1], JSON.stringify(slots));
  const plain = new Blocks(roads, scenery).force(...cellOf(...toXY(STARTS[2].lon, STARTS[2].lat)));
  assert(plain.lots.length && plain.lots.every((l) => !l.signs));
  ok(`${shops.shops.length} 家真實店家，各起點附近都掛在對應路段的店面`);
}

// 撞到行人：跌倒後會站起來，並引來關注
{
  const c = make({ start: STARTS[1] });
  const q = c.people.list[0];
  const car = drive(c, graph.edges.find(straight), 20, 'car', 7);
  c.people.list = c.peds = [q];
  Object.assign(q, { x: car.x + car.hx * 2.3, y: car.y + car.hy * 2.3, idle: true, z: 0 });
  c.contact();
  assert(q.down > 0 && c.police.stars >= 1, `down ${q.down} heat ${c.police.heat}`);
  for (let i = 0; i < 8 * 30; i++) c.people.step(q, DT);
  assert(q.down <= 0);
  ok('撞到行人會跌倒再爬起來，並引來警方關注');
}

// 被撞的人爬起來會依個性反應，旁觀者會驚叫、逃跑、錄影或幫忙
{
  const c = make({ start: STARTS[1] });
  const [q, ...others] = c.people.list.slice(0, 8);
  const car = drive(c, graph.edges.find(straight), 20, 'car', 7);
  c.people.list = c.peds = [q, ...others];
  Object.assign(q, { x: car.x + car.hx * 2.3, y: car.y + car.hy * 2.3, idle: true, z: 0, trait: 'grumpy' });
  others.forEach((o, i) => Object.assign(o, { x: q.x + 4 + i, y: q.y + 3, z: 0, down: 0, act: null }));
  c.contact();
  car.v = 0;
  assert(q.grudge === 1 && q.limp > 0, '被撞的人沒有記仇或跛腳');
  assert(others.some((o) => o.act), '旁觀者沒有反應');
  const acts = new Set(others.map((o) => o.act));
  for (let i = 0; i < 8 * 30; i++) c.people.step(q, DT);
  assert.equal(q.act, 'angry', `暴躁的人應該追罵，實際 ${q.act}`);
  const shy = c.people.list[1];
  Object.assign(shy, { trait: 'shy', down: 0.01, act: null, mood: { anger: 0.3, fear: 0.9, joy: 0 } });
  c.people.step(shy, DT);
  assert.equal(shy.act, 'flee', `害羞的人應該逃跑，實際 ${shy.act}`);
  ok(`被撞的人會追罵或逃跑，旁觀者反應：${[...acts].filter(Boolean).join('、')}`);
}

// 傷勢依撞擊速度分級，死亡者不會爬起來，也不能交談
{
  assert.equal(severity(3, false, 0), 'trip');
  assert.equal(severity(7, false, 0), 'down');
  assert.equal(severity(10, false, 0), 'grave');
  assert.equal(severity(20, false, 0.99), 'dead');
  assert(![0, 0.5, 0.99].some((r) => severity(8, true, r) === 'dead'), '市區低速不該致命');
  const c = make({ start: STARTS[1] });
  const [q, w] = c.people.list;
  const car = drive(c, graph.edges.find(straight), 20, 'car', 20);
  c.people.list = c.peds = [q, w];
  Object.assign(q, { x: car.x + car.hx * 2.3, y: car.y + car.hy * 2.3, idle: true, z: 0 });
  Object.assign(w, { x: q.x + 4, y: q.y + 6, z: 0, down: 0, act: null });
  const from = [q.x, q.y];
  c.contact();
  assert(q.dead && offended('killPed') && !offended('hitPed') && c.stats.kills === 1 && c.police.stars >= 3, `stars ${c.police.stars}`);
  assert(w.act && w.mood.fear > 0.3, '目擊者沒有反應');
  let top = 0;
  for (let i = 0; i < 20 * 30; i++) {
    c.people.step(q, DT);
    top = Math.max(top, q.z);
  }
  const far = Math.hypot(q.x - from[0], q.y - from[1]);
  assert(q.down > 0 && !q.act && !q.say && q.z <= 0.13 && top > 0.5 && far > 3, `top ${top} far ${far} z ${q.z}`);
  car.v = 0;
  c.leave();
  Object.assign(c.player, { x: q.x - 1, y: q.y, z: q.z, h: 0 });
  c.peds = [q];
  assert.equal(c.talkable(), null);
  // 還在視線內不會消失，走遠且過了一段時間才移走
  c.people.list = [q];
  c.people.update(DT);
  assert(c.people.list.includes(q));
  for (let i = 0; i < 40 * 30; i++) c.people.step(q, DT);
  c.player.x += 60;
  c.people.update(DT);
  assert(!c.people.list.includes(q));
  ok(`傷勢依速度分級；時速 72 公里撞人致命，飛出 ${far.toFixed(1)} 公尺，${c.police.stars} 星通緝`);
}

// 擦撞：雙方車身都有凹痕，位置正確、數量有上限，下車再上車仍保留
{
  const c = make({ start: STARTS[1] });
  const car = drive(c, graph.edges.find(straight), 30, 'car', 12);
  const v = { ...makeRide('car', car.x + car.hx * 4.2, car.y + car.hy * 4.2, car.z, car.h, '#c00'), hitT: 0 };
  c.traffic.list = [v];
  c.contact();
  assert(car.dents?.length === 1 && v.dents?.length === 1, '沒有凹痕');
  const [a] = car.dents;
  const [b] = v.dents;
  assert(a.f > 1.9 && Math.abs(a.l) < 0.3 && Math.cos(a.a) < -0.9, `前車 ${JSON.stringify(a)}`);
  assert(b.f < -1.9 && Math.cos(b.a) > 0.9, `後車 ${JSON.stringify(b)}`);
  assert(v.sayT > 0 && v.say, '對方駕駛沒有反應');
  const hit = events.find(([k]) => k === 'crash')[1];
  assert(Number.isFinite(hit.at.x + hit.at.y + hit.at.z + hit.at.nx) && Math.hypot(hit.at.x - car.x, hit.at.y - car.y) < 3);
  for (let i = 0; i < 40; i++) wound(car, car.x + Math.cos(i) * 2, car.y + Math.sin(i * 2) * 2, 1, 0, 30);
  assert(car.dents.length <= 3 && car.dents.every((d) => d.d <= 0.5));
  c.traffic.list = [];
  const { dents, hp } = car;
  car.v = 0;
  c.leave();
  c.player.h = Math.atan2(car.y - c.player.y, car.x - c.player.x);
  c.interact();
  assert(c.player.car && c.player.car.dents === dents && c.player.car.hp === hp, '重新上車後損傷消失');
  ok('擦撞在雙方車身留下凹痕，下車再上車仍保留');
}

// 撞翻車流中的機車：騎士摔落、機車倒地並可扶起再騎
{
  const c = make({ start: STARTS[1] });
  const car = drive(c, graph.edges.find(straight), 30, 'car', 11);
  const v = { ...makeRide('scooter', car.x + car.hx * 2.9, car.y + car.hy * 2.9, car.z, car.h, '#0a0'), helmet: '#fff' };
  c.traffic.list = [v];
  c.contact();
  const q = c.people.list.find((o) => o.helmet);
  assert(q && q.down > 0 && !c.traffic.list.includes(v), '騎士沒有摔落');
  for (let i = 0; i < 8 * 30; i++) c.tumble(DT);
  const s = c.loose.find((o) => o.fallen);
  assert(s && c.still.includes(s) && s.dents.length);
  for (let i = 0; i < 25 * 30; i++) c.people.step(q, DT);
  assert(q.dead || (q.down <= 0 && Number.isFinite(q.x + q.y)));
  ok('撞翻機車：騎士摔落，機車倒在路上');
}

// 撞開車輛：追撞往前滑、側撞翻車、路邊停車被推走、成排機車連環倒，駕駛會下車
{
  const quiet = () => {
    const c = make({ start: STARTS[1] });
    const car = drive(c, graph.edges.find(straight), 30, 'car', 16);
    c.traffic.list = [];
    c.people.list = c.peds = [];
    c.pedMax = c.trafficMax = 0;
    for (const cell of c.near) cell.parked = [];
    c.listParked();
    return [c, car];
  };
  const settle = (c) => {
    for (let i = 0; i < 15 * 30 && c.sliding.length; i++) c.tumble(DT);
    assert(!c.sliding.length, '車一直停不下來');
  };
  const put = (c, car, kind, f, turn = 0) => {
    const v = makeRide(kind, car.x + car.hx * f, car.y + car.hy * f, car.z, car.h + turn, '#c00');
    v.id = 1;
    return v;
  };
  let [c, car] = quiet();
  let v = put(c, car, 'taxi', 4.3);
  c.traffic.list = [v];
  c.contact();
  assert(c.sliding.includes(v) && !c.traffic.list.length && car.v < 9, `追撞 ${car.v}`);
  const [x0, y0] = [v.x, v.y];
  settle(c);
  const far = Math.hypot(v.x - x0, v.y - y0);
  assert(far > 3 && far < 40 && !v.tip && c.loose.includes(v), `滑行 ${far}`);
  assert.equal(c.people.list.length, 1, '駕駛沒有下車');
  assert(['angry', 'stare'].includes(c.people.list[0].act));

  [c, car] = quiet();
  v = put(c, car, 'car', 3, Math.PI / 2);
  c.traffic.list = [v];
  c.contact();
  settle(c);
  assert(Math.abs(v.tip) > 1.5 && v.dead, `側撞沒有翻車 ${v.tip}`);
  Object.assign(c.player, { car: null, x: v.x + 2, y: v.y });
  assert.notEqual(c.reachable(), v, '翻倒的車不能開');

  [c, car] = quiet();
  v = Object.assign(put(c, car, 'car', 4.3), { static: true });
  c.near[0].parked = [v];
  c.listParked();
  car.v = 9;
  c.contact();
  assert(c.sliding.includes(v) && !c.near[0].parked.length);
  settle(c);
  assert.equal(c.people.list.length, 0, '停放的車裡不該有人');

  [c, car] = quiet();
  const row = Array.from({ length: 6 }, (_, i) => Object.assign(put(c, car, 'scooter', 2.5 + i * 0.78, Math.PI / 2), { static: true }));
  c.near[0].parked = [...row];
  c.listParked();
  c.contact();
  settle(c);
  assert(row.filter((q) => q.fallen).length >= 4, `只倒了 ${row.filter((q) => q.fallen).length} 台`);
  assert(c.still.every((q) => Number.isFinite(q.x + q.y + q.z + q.h)));
  ok(`追撞滑行 ${far.toFixed(0)} 公尺、側撞會翻車、成排機車倒了 ${row.filter((q) => q.fallen).length} 台，駕駛會下車理論`);
}

// 車道上的人：突然走出來會被車撞，依號誌過馬路的不會
{
  const lane = (legal) => {
    const c = make({ start: STARTS[1] });
    const [q] = c.people.list;
    c.pedMax = c.trafficMax = 0;
    const v = c.traffic.list.find((o) => o.edge && !o.conn && o.v > 5 && o.len > 3 && o.edge.len - o.s > 45);
    c.traffic.list = [v];
    c.people.list = c.peds = [q];
    v.v = 9;
    Object.assign(q, { x: v.x + v.hx * 14, y: v.y + v.hy * 14, z: v.z || 0, act: legal ? null : 'stare', actT: 99, idle: true, goal: legal ? { x: v.x + v.hx * 14, y: v.y + v.hy * 14, cross: 1, go: true, seg: q.seg } : null, down: 0, jump: 0 });
    c.traffic.list[0].id = 1;
    for (let i = 0; i < 90 && !(q.down > 0); i++) {
      if (legal) Object.assign(q.goal, { x: q.x + 5, y: q.y });
      const at = [q.x, q.y];
      c.people.step(q, DT);
      [q.x, q.y] = at;
      c.traffic.update(DT);
      c.runOver();
    }
    return { c, q, v };
  };
  const bad = lane(false);
  assert(bad.q.down > 0 && bad.q.by === 'car', '走上車道沒有被撞');
  assert(bad.v.hitT > 0 && bad.v.say && bad.c.police.stars === 0 && bad.c.stats.kills === 0, '不該算在玩家頭上');
  const good = lane(true);
  assert(!(good.q.down > 0), '依號誌過馬路的人被撞了');
  // 玩家自己站在車道上
  const { c, v } = lane(true);
  c.people.list = c.peds = [];
  Object.assign(v, { v: 10, hitT: 0 });
  Object.assign(c.player, { x: v.x + v.hx * 2.4, y: v.y + v.hy * 2.4, z: v.z || 0, vx: 0, vy: 0, hp: 100 });
  c.sync();
  c.contact();
  assert(c.player.hp < 60 && c.player.down > 0, `玩家沒有被撞倒 ${c.player.hp}`);
  const from = [c.player.x, c.player.y];
  for (let i = 0; i < 20; i++) c.walk(DT, { fwd: 1 });
  assert(Math.hypot(c.player.x - from[0], c.player.y - from[1]) > 1.5, '被撞後沒有飛出去');
  assert(!c.brawl.punch() && !c.reachable());
  for (let i = 0; i < 60; i++) c.walk(DT, {});
  assert(!(c.player.down > 0));
  ok('突然走上車道會被車撞，依號誌過馬路不會；玩家被撞會倒地再爬起來');
}

// 打架與丟東西
{
  const c = make({ start: STARTS[1] });
  const p = c.player;
  const q = c.people.list[0];
  c.people.list = c.peds = [q];
  c.traffic.list = [];
  c.pedMax = c.trafficMax = 0;
  const kinds = [];
  c.emit = (k) => kinds.push(k);
  const face = (d = 1.2) => {
    p.pitch = 0;
    Object.assign(q, { x: p.x + Math.cos(p.h) * d, y: p.y + Math.sin(p.h) * d, z: p.z, down: 0, stun: 0 });
  };
  const run = (sec, f = () => {}) => {
    for (let i = 0; i < sec * 30; i++) {
      c.brawl.update(DT);
      c.people.step(q, DT);
      f(i);
    }
  };
  Object.assign(q, { trait: 'tough', build: 'muscle', age: 'adult', tall: 1, act: null, goal: null, jump: 0 });
  face();
  assert(c.brawl.punch() && !c.brawl.punch(), '出拳要有間隔');
  run(0.3);
  assert(q.hp < stamina(q) && kinds.includes('smack') && c.police.heat > 0, '沒有打到');
  assert.equal(q.act, 'fight', '流氓應該還手');
  p.hp = 100;
  run(6);
  assert(p.hp < 100 && Math.hypot(q.x - p.x, q.y - p.y) < 2, `對方沒有打到玩家 ${p.hp}`);
  // 連打到昏倒；不會出人命，之後會自己爬起來
  let n = 0;
  for (; n < 30 && !(q.down > 0); n++) {
    p.hp = 100;
    face(1.1);
    c.brawl.cool = 0;
    c.brawl.punch();
    run(0.2);
  }
  assert(q.down > 0 && !q.dead && c.stats.ko === 1 && n >= 3, `${n} 拳`);
  run(20);
  assert(q.down <= 0 && !q.dead);
  // 膽小的人只會逃
  Object.assign(q, { trait: 'shy', build: 'avg', act: null, hp: undefined, limp: 0, mood: { anger: 0, fear: 0, joy: 0 } });
  p.h = 0;
  face();
  c.brawl.cool = 0;
  c.rng = () => 0.5;
  c.brawl.punch();
  run(0.3);
  assert.equal(q.act, 'flee');
  // 背對或太遠打不到
  const hp = q.hp;
  face(3);
  c.brawl.cool = 0;
  c.brawl.punch();
  c.brawl.update(0.2);
  assert.equal(q.hp, hp);
  // 丟東西：砸中 6 公尺外的人；沒砸中會落地並消失
  const open = c.near.flatMap((cell) => cell.segs).find((s) => s.rank >= 3 && !s.elev && s.length > 60) || graph.edges.find(straight).seg;
  const mid = beside(open, open.length / 2, 0);
  Object.assign(p, { x: mid.x, y: mid.y, z: 0, h: Math.atan2(mid.hy, mid.hx), vx: 0, vy: 0 });
  c.near.forEach((cell) => { cell.parked = []; });
  c.listParked();
  for (const item of ITEMS) {
    face(6);
    Object.assign(q, { hp: undefined, act: null, stun: 0, z: 0 });
    c.brawl.cool = 0;
    c.brawl.next = ITEMS.indexOf(item);
    c.brawl.toss();
    for (let i = 0; i < 30; i++) c.brawl.update(DT);
    assert(q.hp < stamina(q), `${item.name} 沒有砸中`);
  }
  Object.assign(q, { x: p.x + 80 });
  c.brawl.cool = 0;
  c.brawl.toss();
  for (let i = 0; i < 5 * 30; i++) c.brawl.update(DT);
  assert(c.brawl.items.length && c.brawl.items.every((o) => o.rest > 0 && Number.isFinite(o.x + o.y + o.z)), '東西沒有落地');
  for (let i = 0; i < 20 * 30; i++) c.brawl.update(DT);
  assert.equal(c.brawl.items.length, 0);
  // 砸車：駕駛停下來罵人
  const v = Object.assign(makeRide('taxi', p.x + Math.cos(p.h) * 7, p.y + Math.sin(p.h) * 7, 0, p.h, '#fc0'), { id: 1 });
  c.traffic.list = [v];
  c.brawl.toss();
  for (let i = 0; i < 40; i++) c.brawl.update(DT);
  assert(v.sayT > 0 && v.hitT > 0, '砸車沒有反應');
  assert(Math.hypot(...velocity(v)) === 0);
  ok(`打架：${n} 拳打昏、流氓會還手、膽小的會逃；${ITEMS.length} 種東西都砸得到人，也能砸車`);
}

// 跟路人對話：開場、聊天、問路設定導航、嗆人後對方追罵、撞過的人要求賠錢
{
  const c = make({ start: STARTS[1] });
  const p = c.player;
  const lines = [];
  c.emit = (k, d) => { if (k === 'talk') lines.push(d); };
  const q = c.people.list[0];
  c.people.list = c.peds = [q];
  const face = () => Object.assign(q, { x: p.x + Math.cos(p.h) * 1.5, y: p.y + Math.sin(p.h) * 1.5, z: p.z, idle: true, act: null, down: 0 });
  face();
  Object.assign(q, { trait: 'chatty', mood: { anger: 0, fear: 0, joy: 0 }, grudge: 0 });
  assert.equal(c.talkable(), q);
  c.talk();
  assert(c.chat && q.act === 'talk' && lines.at(-1).options.length >= 4, '對話沒有開始');
  c.answer('chat');
  assert(c.chat && q.mood.joy > 0, '聊天沒有讓對方開心');
  c.jobs.job = null;
  c.jobs.route(null);
  c.answer('ask');
  assert(c.jobs.gps, '問路沒有設定導航');
  c.answer('taunt');
  assert(!c.chat && ['angry', 'leave', 'flee'].includes(q.act), `嗆人後對話應結束，實際 ${q.act}`);
  // 開口時視線會轉向站在側邊的人，之後玩家可以自由轉頭
  face();
  Object.assign(q, { mood: { anger: 0, fear: 0, joy: 0 }, trait: 'friendly' });
  const h0 = p.h;
  Object.assign(q, { x: p.x + Math.cos(h0 + 1) * 1.5, y: p.y + Math.sin(h0 + 1) * 1.5 });
  p.pitch = 0.8;
  c.talk();
  for (let i = 0; i < 60; i++) c.watchTalk(1 / 60);
  assert(Math.cos(p.h - h0 - 1) > 0.999 && Math.abs(p.pitch) < 0.1, `對話時沒有轉向對方，差 ${p.h - h0 - 1}`);
  p.h = h0;
  c.watchTalk(1 / 60);
  assert.equal(p.h, h0, '轉向結束後應交還玩家控制');
  c.endTalk();
  p.pitch = 0;
  // 只是被嗆的人不會說被車撞的台詞；真的撞過才會
  const rant = (grudge, car) => {
    const said = new Set();
    p.car = car;
    for (let i = 0; i < 60; i++) {
      Object.assign(q, { grudge, x: p.x + 1.5, y: p.y, down: 0 });
      c.people.act(q, 'angry', 9, p);
      q.shout = 0;
      c.people.acting(q, 1 / 60);
      said.add(q.say);
    }
    p.car = null;
    return [...said].join();
  };
  assert(!/車|撞|報警/.test(rant(0, null)), `沒被撞卻說 ${rant(0, null)}`);
  assert(/車牌/.test(rant(1, null)) && !/下車/.test(rant(1, null)), '被撞過的台詞不對');
  assert(/下車/.test(rant(1, {})), '玩家在車上時應叫他下車');
  // 走遠會自動結束
  face();
  Object.assign(q, { mood: { anger: 0, fear: 0, joy: 0 }, trait: 'friendly' });
  c.talk();
  p.x += 6;
  c.watchTalk();
  assert(!c.chat, '走遠沒有結束對話');
  p.x -= 6;
  // 撞過他的人：要道歉或賠錢
  face();
  Object.assign(q, { grudge: 1, trait: 'grumpy', mood: { anger: 0.9, fear: 0, joy: 0 } });
  c.money = 1000;
  c.talk();
  assert(lines.at(-1).options.some((o) => o.id === 'pay'), '沒有賠錢選項');
  c.answer('pay');
  assert(c.money === 500 && q.grudge === 0 && !c.chat, `賠錢後 money ${c.money} grudge ${q.grudge}`);
  ok('可以跟路人聊天、問路、嗆聲，對話時會轉向對方，撞過的人會要求賠醫藥費');
}

// 分隔道路的兩向車道不重疊（永和路二段中心線只隔約 6 公尺）
{
  const segs = roads.all.filter((s) => s.name === '永和路二段' && s.oneway && s.length > 100);
  assert(segs.length > 1);
  for (const s of segs) {
    const m = along(s.pts, s.cum, s.length / 2);
    for (const o of segs) {
      const n = nearestOn(o.pts, o.cum, m.x, m.y);
      const q = along(o.pts, o.cum, n.s);
      if (o === s || n.d > 16 || n.s < 2 || n.s > o.length - 2 || q.hx * m.hx + q.hy * m.hy > -0.9) continue;
      assert(n.d + s.edges[0].lane0 + o.edges[0].lane0 > -0.3, `${s.name} 兩向車道重疊`);
      assert(s.edges[0].lanes >= 1);
    }
  }
  ok('分隔道路的兩向車道互不重疊');
}

// 路人不會走進建築物，車流不會長時間卡死
{
  let walls = 0;
  let frozen = 0;
  for (const st of [STARTS[1], STARTS[2], STARTS[4]]) {
    const c = make({ start: st, seed: 21 });
    const at = new Map();
    for (let t = 0; t < 130; t++) {
      run(c, 1);
      for (const q of c.peds) {
        at.set(q, q.z < 2 && inWall(q) ? (at.get(q) || 0) + 1 : 0);
        if (at.get(q) === 4) walls++;
      }
    }
    frozen += c.traffic.list.filter((v) => v.stuck > 100).length;
  }
  assert(walls <= 1, `${walls} 個路人走進建築物`);
  assert.equal(frozen, 0, `${frozen} 台車卡死`);
  ok('路人不走進建築物，車流沒有卡死');
}

// 按喇叭會嚇到前方的路人
{
  const c = make({ start: STARTS[2] });
  const p = c.player;
  const q = c.people.list[0];
  Object.assign(q, { x: p.x + Math.cos(p.h) * 6, y: p.y + Math.sin(p.h) * 6, act: null, down: 0, mood: { anger: 0, fear: 0, joy: 0 } });
  c.horn();
  assert(q.act === 'stare' && q.mood.anger + q.mood.fear > 0, '喇叭沒有反應');
  ok('按喇叭會嚇到前方的路人');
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
  ok('警車在每個起點都追得到玩家，躲開後會解除關注');
}

// 一星只是攔檢：靠邊停下開張罰單就放行，不會被抓走
{
  const c = make({ start: STARTS[1] });
  const car = drive(c, graph.edges.find(straight), 30, 'car', 0);
  c.earn(3000);
  c.police.heat = 25;
  c.police.add('patrol', car.x - car.hx * 9, car.y - car.hy * 9, car.h);
  run(c, 5, { brake: 0 });
  assert(events.some(([k]) => k === 'ticketed') && c.player.car && c.stats.busted === 0 && c.police.stars === 0, '沒有開單放行');
  ok('一星靠邊停車只會被開單，不會被逮捕');
}

// 沒有警察看到的小違規只開罰單；巡邏車看到就會追
{
  const c = make({ start: STARTS[1] });
  const car = drive(c, graph.edges.find(straight), 30, 'car', 5);
  c.police.cars = [];
  c.police.offend('red');
  assert(c.police.stars === 0 && events.at(-1)[1].camera, '沒人看到不該有星');
  const cop = c.police.add('patrol', car.x - car.hx * 15, car.y - car.hy * 15, car.h, { patrol: true, siren: false });
  cop.sees = true;
  c.police.offend('speeding');
  assert.equal(c.police.stars, 1);
  c.update(DT, {});
  assert(cop.siren && !cop.patrol, '巡邏車沒有開始追');
  ok('小違規要被巡邏車看到才會追捕，否則只收罰單');
}

// 看不到玩家時只搜索最後目擊位置
{
  const c = make({ start: STARTS[1] });
  drive(c, graph.edges.find(straight), 30, 'car', 0);
  c.police.spawn = () => {};
  c.police.heat = 60;
  c.police.update(DT);
  const seen = { ...c.police.last };
  c.player.car.x += 400;
  c.player.x += 400;
  c.police.hidden = 3;
  c.police.update(DT);
  assert(c.police.state === 'search' && c.police.last.x === seen.x, '不該知道玩家的新位置');
  ok('躲起來後警察只會在最後目擊的地方搜索');
}

// 三星以上會在前方設路障，四星加釘刺帶；壓過會爆胎，跑不快
{
  const c = make({ start: STARTS[1] });
  const e = graph.edges.filter((q) => straight(q) && q.len > 200 && q.hw > 7.5).sort((a, b) => b.len - a.len)[0];
  const car = drive(c, e, 15, 'car', 16);
  c.police.spawn = () => {};
  c.police.heat = 120;
  c.police.blockT = 0;
  c.police.spot();
  c.police.update(DT);
  const posts = c.police.cars.filter((q) => q.post);
  assert(posts.length >= 2 && c.police.strips.length === 1, `路障 ${posts.length}`);
  assert(posts.every((q) => Math.hypot(q.x - car.x, q.y - car.y) > 90 && roads.onRoad(q.x, q.y)), '路障位置不對');
  const strip = c.police.strips[0];
  Object.assign(car, { x: strip.x + strip.hy * strip.lat, y: strip.y - strip.hx * strip.lat });
  c.police.spikes();
  assert(car.flat && events.some(([k]) => k === 'burst'));
  assert(e.hw * 2 - posts.length * 5.2 > 2.5, '路障沒有留縫');
  ok(`三星以上會設路障（${posts.length} 台）與釘刺帶，壓過會爆胎`);
}

// 廠牌：每款車數值合理、性能有差異，街上與路邊都看得到不同廠牌
{
  assert(MAKES.every((m) => m.brand && m.name && spec({ kind: m.kind, make: m.id }).vmax > 15));
  const to100 = (id) => {
    const c = makeRide('car', 0, 0, 0, 0, '#fff', id);
    let t = 0;
    for (; c.v < 27.78 && t < 40; t += 1 / 60) dynamics(c, { gas: 1 }, 1 / 60, 1);
    return t;
  };
  const [slow, fast] = [to100('altis'), to100('huracan')];
  assert(slow > 8 && slow < 12 && fast < 4, `${slow} ${fast}`);
  const c = make({ start: STARTS[1] });
  const kinds = new Set([...c.traffic.list, ...c.still].filter((v) => v.kind !== 'bus' && v.kind !== 'truck').map((v) => v.make));
  assert(!kinds.has(undefined) && kinds.size > 10, `只有 ${kinds.size} 款`);
  assert.equal(pickMake('bus', 0.5), null);
  const car = grab(c, 'car');
  assert(car.make && events.find(([k]) => k === 'enter')[1].name.includes(spec(car).brand));
  ok(`${MAKES.length} 款車，附近看得到 ${kinds.size} 款；0–100：Altis ${slow.toFixed(1)} 秒、Huracán ${fast.toFixed(1)} 秒`);
}

// 賽車式動態：手煞車會甩尾且救得回來，過彎不超過抓地力，停車不會倒退，數值穩定
{
  for (const m of MAKES.filter((q) => q.kind !== 'scooter')) {
    const c = makeRide(m.kind, 0, 0, 0, 0, '#fff', m.id);
    c.v = 17;
    let slip = 0;
    for (let t = 0; t < 4; t += DT) {
      dynamics(c, t < 0.7 ? { steer: 1, hand: true } : { gas: 0.4 }, DT, 1);
      slip = Math.max(slip, Math.abs(c.slip));
      assert(Number.isFinite(c.x + c.y + c.v + c.w + c.yaw));
    }
    assert(slip > 0.3 && Math.abs(c.slip) < 0.08, `${m.id} 甩尾 ${slip} → ${c.slip}`);
    c.v = 25;
    for (let t = 0; t < 6; t += DT) dynamics(c, { brake: t < 5 ? 1 : 0 }, DT, 1);
    assert(c.v <= 0 && c.v >= -5.5);
    const b = makeRide(m.kind, 0, 0, 0, 0, '#fff', m.id);
    b.v = 20;
    for (let t = 0; t < 2; t += DT) {
      dynamics(b, { steer: 1, gas: 0.3 }, DT, 1);
      assert(t < 0.8 || Math.abs(b.yaw * b.v) < spec(b).grip * 1.25, `${m.id} 超過抓地力`);
    }
  }
  ok('四輪車會甩尾並救回，過彎受抓地力限制，數值穩定');
}

// 永和、中和和台北連在一起，能從市區開過橋
{
  const at = (s) => matchEdge(graph, ...toXY(s.lon, s.lat)).edge;
  for (const st of STARTS.slice(4)) {
    const path = findPath(graph, at(STARTS[2]), at(st));
    const route = path && makeRoute(path, 0, 1);
    assert(route && route.len > 3000 && route.len < 13000, `${st.title} 到不了`);
    assert(route.pts.every(([x, y]) => Number.isFinite(x + y)));
  }
  assert(graph.segs.some((s) => s.name === '永和路二段') && graph.segs.some((s) => s.name === '興南路一段') && graph.segs.some((s) => s.name === '中正橋'));
  assert.equal(new Set(shops.shops.map((s) => `${s[0]}|${s[2]},${s[3]}`)).size, shops.shops.length, '店家重複');
  ok('永和、中和與台北連成同一張地圖，可以過橋往返');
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
{ // 護欄：對向橋面緊貼時不能穿過去，匝道與同向車道相接處可以通過
  const c = make({ mode: 'free' });
  let tried = 0;
  let opened = 0;
  for (const seg of graph.segs) {
    if (!seg.elev || seg.length < 40) continue;
    const s = seg.length / 2;
    const z = roads.height(seg, s);
    if (z < 2) continue;
    for (const side of [1, -1]) {
      const wall = roads.fence(seg, s, side);
      if (wall === Infinity) {
        opened++;
        continue;
      }
      const a = beside(seg, s, side * (wall - 1.3));
      if (roads.surface(a.x, a.y, z).seg !== seg) continue;
      const v = makeRide('car', a.x, a.y, z, Math.atan2(a.hy, a.hx) - side * 0.5, '#fff', 'altis');
      v.v = 14;
      let out = 0;
      for (let i = 0; i < 12; i++) {
        stepRide(v, { gas: 1, steer: 0 }, DT, c);
        const g = v.ground;
        if (g.rail) out = Math.max(out, g.p.d + v.wid / 2 - roads.fence(g.seg, g.p.s, Math.sign(g.p.lat) || 1));
        assert(v.z > 1, `${seg.name} 的車衝出護欄掉下去了`);
      }
      assert(out < 0.05, `${seg.name} 的車身超出護欄 ${out.toFixed(2)} 公尺`);
      tried++;
    }
  }
  assert(tried > 100 && opened > 10, `護欄 ${tried} 處、相通 ${opened} 處`);
  // 中正橋兩個方向之間一定有護欄
  const bridge = graph.segs.filter((q) => q.name === '中正橋' && q.elev && q.oneway && q.length > 100);
  assert(bridge.length >= 2 && bridge.every((q) => roads.fence(q, q.length / 2, -1) < Infinity), '中正橋中央沒有護欄');
  ok(`橋上護欄擋得住車（${tried} 處），匝道相接的 ${opened} 處可以通過`);
}

{ // 違規後停在原地：警察要真的趕到，開完單平穩收隊
  let ticketed = 0;
  let gone = 0;
  const N = 12;
  for (let i = 0; i < N; i++) {
    const log = [];
    const c = make({ start: STARTS[i % STARTS.length], seed: 100 + i, mode: 'free', emit: (k) => log.push(k) });
    const p = c.player;
    const e = [...graph.grid.query(p.x, p.y, 500)].find((s) => s.rank >= 2 && s.rank <= 4 && !s.elev && s.len > 80).edges[0];
    const a = along(e.pts, e.cum, e.len / 2);
    const l = e.hw - 1.6;
    p.car = makeRide('car', a.x + a.hy * l, a.y - a.hx * l, 0, Math.atan2(a.hy, a.hx), '#fff', 'altis');
    Object.assign(p, { x: p.car.x, y: p.car.y, h: p.car.h });
    run(c, 1);
    c.police.calm();
    c.police.cool = {};
    c.police.offend('hitCar', 2);
    for (let t = 0; t < 60 && !log.includes('ticketed') && !log.includes('clear'); t++) run(c, 1);
    if (!log.includes('ticketed')) continue;
    ticketed++;
    const cop = [...c.police.cars].sort((m, n) => Math.hypot(m.x - p.x, m.y - p.y) - Math.hypot(n.x - p.x, n.y - p.y))[0];
    // 收隊的警車不鳴笛，被車流擋住時安靜等，不會在原地反覆前後抖動
    let turns = 0;
    let way = 0;
    for (let k = 0; k < 15 * 30; k++) {
      run(c, DT);
      const now = cop.v > 0.3 ? 1 : cop.v < -0.3 ? -1 : 0;
      if (now && now !== way) turns++;
      way = now || way;
    }
    if (!cop.siren && turns <= 6) gone++;
  }
  assert(ticketed >= N - 2, `停在原地只有 ${ticketed}/${N} 次等到警察`);
  assert(gone >= ticketed - 1, `開完單只有 ${gone}/${ticketed} 台平穩收隊`);
  ok(`停在原地會等到警察開單（${ticketed}/${N}），開完單警車平穩收隊（${gone}/${ticketed}）`);
}

{ // 導航箭頭靠外側車道，照著開就到得了上下車點
  const c = make({ mode: 'free' });
  const p = c.player;
  let n = 0;
  for (const spot of c.jobs.near(300, 1500, p.x, p.y).slice(0, 40)) {
    const from = matchEdge(graph, p.x, p.y, {}, 120);
    const path = findPath(graph, from.edge, spot.edge);
    if (!path) continue;
    const gps = makeRoute(path, from.s, spot.s);
    const [last] = routeDots(gps, gps.len - 0.1, 1, 5, roads);
    const d = Math.hypot(last.x - spot.x, last.y - spot.y);
    assert(d < 9, `${spot.name} 的導航終點離上下車點 ${d.toFixed(1)} 公尺`);
    n++;
  }
  assert(n > 10);
  ok(`照導航箭頭開到底就碰得到上下車點（${n} 處）`);
}

{ // 檔位文字：儀表板與畫面右下角相同
  const v = makeRide('car', 0, 0, 0, 0, '#fff', 'altis');
  assert.equal(gearLabel(v), 'N');
  assert.equal(gearLabel({ ...v, v: 5, gear: 2 }), '2');
  assert.equal(gearLabel({ ...v, v: -2 }), 'R');
  assert.equal(gearLabel({ ...v, make: 'model3' }), 'D');
  ok('停車時檔位顯示 N');
}

{ // 停著不動的玩家車與警車，後方車流會當成路邊停車換車道繞過
  const c = make({ mode: 'free' });
  const p = c.player;
  p.car = makeRide('car', p.x, p.y, 0, p.h, '#fff', 'altis');
  c.refresh();
  for (let i = 0; i < 30; i++) c.update(DT, {});
  assert.equal(c.playerBody.static, false, '剛停下就被當成違停');
  for (let i = 0; i < 90; i++) c.update(DT, {});
  assert.equal(c.playerBody.static, true, '停了三秒還沒被當成路邊停車');
  c.update(DT, { gas: 1 });
  for (let i = 0; i < 20; i++) c.update(DT, { gas: 1 });
  assert.equal(c.playerBody.static, false, '開走了還被當成違停');
  const cop = c.police.add('patrol', p.x + 60, p.y, 0, { patrol: true });
  cop.v = 0;
  c.traffic.update(DT);
  assert(c.traffic.cops.some((o) => o.static && Math.hypot(o.x - cop.x, o.y - cop.y) < 0.1), '車流看不到停著的警車');
  ok('停著的玩家車與警車，後方車流會繞過');
}

// ==================== 捷運 ====================
{ // 每站都進得去，橋墩不擋車道，軌道從高架道路上方跨過
  const { metro } = blocks;
  assert.equal(metro.served.length, metro.stations.length, `到不了：${metro.stations.filter((s) => !metro.served.includes(s)).map((s) => s.name)}`);
  assert(metro.stations.length > 50 && metro.stations.filter((s) => s.run).length >= 18);
  let piers = 0;
  for (const run of metro.runs) {
    for (const p of run.piers) {
      for (const f of feet(p)) {
        piers++;
        for (const s of roads.grid.query(f.x, f.y, 1)) {
          if (s.elev) continue;
          const n = nearestOn(s.pts, s.cum, f.x, f.y);
          assert(n.d >= s.hw || (n.d < 0.4 && s.edges.length === 2), `橋墩壓到 ${s.name} 的車道`);
        }
      }
    }
    run.pts.forEach(([x, y], i) => {
      for (const s of roads.grid.query(x, y, 6)) {
        if (!s.elev) continue;
        const n = nearestOn(s.pts, s.cum, x, y);
        const h = roads.height(s, n.s);
        if (h > 1.5 && run.z[i] > 4.2 && n.d < s.hw + run.gap[i] / 2) assert(run.z[i] - 2.25 - h > 4.5, `${s.name} 上方淨空不足`);
      }
    });
  }
  const lots = [...blocks.cells.values()].flatMap((c) => c.lots);
  assert(lots.every((l) => !metro.taken(l)), '房子蓋進捷運用地');
  ok(`${metro.stations.length} 座捷運站都有入口，${piers} 根橋墩都不擋車道`);
}

{ // 高架站：從每座沿街樓梯走到月台，亂跑亂跳也不會摔出去
  const c = make({ mode: 'free' });
  const p = c.player;
  const { metro } = blocks;
  const step = (q) => {
    for (let i = 0; i < 1500; i++) {
      if (Math.hypot(q.x - p.x, q.y - p.y) < 0.5) return true;
      p.h = Math.atan2(q.y - p.y, q.x - p.x);
      c.walk(DT, { fwd: 1 });
    }
    return false;
  };
  let n = 0;
  for (const st of metro.stations.filter((s) => s.run)) {
    for (const f of st.stairs) {
      Object.assign(p, { x: f.x, y: f.y, z: 0.13, vx: 0, vy: 0, vz: 0, car: null });
      c.refresh();
      p.ground = c.footing(p.x, p.y, p.z);
      const mid = f.side * (f.l + 1.2);
      const up = st.island ? 0 : f.side * (st.p1 - 0.9);
      const way = [metro.street(st, f.s + f.dir * 0.4, mid), metro.street(st, f.s - f.dir * 1.5, mid), metro.street(st, f.s - f.dir * 1.5, f.side * (st.half - 1.5))];
      for (const s of [f.s - f.dir * 1.5 > 2.5 ? 17 : 1.5]) way.push(metro.spot(st, s, f.side * (st.half - (st.island ? 1.5 : 3))));
      for (const s of [1.2, 4, 14.4, 17]) way.push(metro.spot(st, s, up));
      for (const q of way) assert(step(q), `${st.name}的樓梯走不通`);
      assert(Math.abs(p.z - st.top) < 0.1, `${st.name}沒走到月台`);
      n++;
    }
    for (let i = 0; i < 500; i++) {
      if (i % 25 === 0) p.h = c.rng() * 6.28;
      c.walk(DT, { fwd: 1, run: true, jump: i % 60 === 0 });
      assert(p.vz > -9, `從${st.name}摔下去`);
    }
  }
  ok(`${n} 座沿街樓梯都走得到月台，站內不會摔出去`);
}

{ // 實景車站：出口在實際位置附近、編號正確，可以從月台走到上方的穿堂
  const c = make({ mode: 'free' });
  const p = c.player;
  const { metro } = blocks;
  const st = metro.stations.find((s) => s.name === '忠孝復興');
  assert.deepEqual(st.gates.map((g) => g.no), [1, 2, 3, 4, 5]);
  assert(Math.hypot(st.x + 124, st.y + 1721) < 2 && st.hall > st.top, '月台位置或樓層不對');
  for (const g of st.gates) {
    const e = st.exits.find((q) => q.no === g.no);
    assert(Math.hypot(g.box.x - e.x, g.box.y - e.y) < 15, `${g.no} 號出口離實際位置太遠`);
    assert(!roads.onRoad(g.x, g.y), `${g.no} 號出口在馬路上`);
    Object.assign(p, { x: g.x, y: g.y, z: g.z, car: null });
    p.ground = c.footing(p.x, p.y, p.z);
    assert.equal(c.gate()?.gate?.no, g.no);
    assert(!blocks.resolve(g.x, g.y, 0.3), `${g.no} 號出口前面被擋住`);
  }
  for (const k of [1, -1]) {
    const l = k * (st.p1 - 0.9);
    const from = metro.spot(st, 18, l);
    Object.assign(p, { x: from.x, y: from.y, z: st.top, vx: 0, vy: 0, vz: 0 });
    p.ground = c.footing(p.x, p.y, p.z);
    for (const [s, q] of [[14.6, l], [1, l], [0, 0], [0, -l], [1, -l]]) {
      const to = metro.spot(st, s, q);
      for (let i = 0; i < 600 && Math.hypot(to.x - p.x, to.y - p.y) > 0.4; i++) {
        p.h = Math.atan2(to.y - p.y, to.x - p.x);
        c.walk(DT, { fwd: 1 });
      }
      assert(Math.hypot(to.x - p.x, to.y - p.y) <= 0.4, '穿堂走不通');
    }
    assert(Math.abs(p.z - st.hall) < 0.1, '沒走到穿堂');
  }
  const real = [...blocks.osmBy.values()].flat().filter((o) => o.real);
  assert(real.length > 700 && real.filter((o) => blocks.osmOk(o)).length / real.length > 0.98, '實景建物沒有蓋出來');
  // 照片對照：號誌桿立在路邊、不擋車道，屋頂廣告落在真實建物上
  const { mast, ads } = st;
  assert(!roads.onRoad(mast.x, mast.y), '橫臂號誌立在車道上');
  assert(ads.every((a) => real.some((o) => insidePoly(o.poly, a.x, a.y))), '屋頂廣告沒有對到建物');
  ok(`忠孝復興站 5 個出口都在實際位置附近，穿堂走得到，周邊有 ${real.length} 個真實建物量體`);
}

{ // 搭車：扣票價與時間；被警察追、錢不夠都不能搭
  const c = make({ mode: 'day' });
  const p = c.player;
  const { metro } = blocks;
  const from = metro.stations.find((s) => s.name === '市政府');
  const [g] = from.gates;
  const to = metro.stations.find((s) => s.name === '忠孝復興');
  Object.assign(p, { x: g.x, y: g.y, z: g.z, car: null });
  c.refresh();
  p.ground = c.footing(p.x, p.y, p.z);
  assert.equal(c.gate()?.st, from);
  c.money = 0;
  assert.equal(c.travel(to.id), false);
  assert(events.some(([k]) => k === 'no-fare'));
  c.money = 100;
  c.police.heat = 80;
  assert.equal(c.travel(to.id), false);
  assert(events.some(([k]) => k === 'no-entry'));
  c.police.heat = 0;
  const { clock } = c;
  const { cost } = c.fare(from, to);
  assert(c.travel(to.id));
  assert.equal(c.money, 100 - cost);
  assert(c.clock > clock);
  assert.equal(p.ground.deck?.st, to);
  assert(Math.abs(p.z - to.top) < 0.1);
  run(c, 2);
  assert(Math.abs(p.z - to.top) < 0.1, '出站後沒站在月台上');
  assert(c.traffic.list.length > 10 && c.peds.length > 10, '出站後街上沒人車');
  for (const st of metro.served) {
    const q = metro.exit(st, 0.5);
    Object.assign(p, q);
    p.ground = c.footing(q.x, q.y, q.z);
    assert(Math.abs(p.ground.z - q.z) < 0.2 && c.gate()?.st === st, `${st.name}出站位置不對`);
    assert(st.run || !roads.onRoad(q.x, q.y), `${st.name}出口在馬路上`);
  }
  ok('搭捷運會扣票價與時間，每一站都能平安出站');
}

{ // 列車：連續行駛、停在月台、同一軌不追撞
  const { trains, metro } = blocks;
  let stops = 0;
  for (const plan of trains.plans) {
    let last = null;
    for (let t = 0; t < plan.total; t += 0.5) {
      const h = trains.head(plan, t);
      if (last) assert(h.d >= last.d - 1e-6 && h.d - last.d < 10.5, '列車瞬移');
      last = h;
    }
    for (const leg of plan.legs.filter((l) => l.stop)) {
      const at = trains.head(plan, leg.t0 + leg.time + 5);
      assert.equal(at.v, 0);
      const { line } = plan.run;
      const mid = at.d - (line.cars * (line.len + 0.6)) / 2;
      const s = plan.dir > 0 ? mid : plan.run.len - mid;
      const st = plan.run.stops.find((q) => Math.abs(q.s - s) < 1);
      assert(st && line.cars * line.len < st.L * 2 + 2, '列車沒停在月台');
      stops++;
    }
    for (let t = 0; t + 80 < plan.total; t += 3) assert(trains.head(plan, t + 80).d - trains.head(plan, t).d > plan.run.line.cars * plan.run.line.len, '同一軌的列車追撞');
  }
  assert(stops >= 36);
  const st = metro.stations.find((q) => q.name === '忠孝復興');
  let seen = 0;
  for (let t = 0; t < 400; t += 2) seen += trains.near(t, st.x, st.y, 60).length > 0;
  assert(seen > 20);
  ok(`列車平順行駛，${stops} 次停靠都對準月台`);
}

console.log('🎉 台北街頭模擬測試全部通過');
