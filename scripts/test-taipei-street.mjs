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
import { CATEGORIES, assign } from '../games/taipei-street/city/shops.js';
import { severity } from '../games/taipei-street/sim/peds.js';
import { wound } from '../games/taipei-street/sim/damage.js';
import { STARTS, DAY } from '../games/taipei-street/config.js';

const read = (n) => JSON.parse(fs.readFileSync(new URL(`../games/taipei-commute/data/${n}`, import.meta.url)));
const graph = buildGraph(read('taipei-roads.json'));
const roads = new Roads(graph);
const shops = JSON.parse(fs.readFileSync(new URL('../games/taipei-street/data/shops.json', import.meta.url)));
const blocks = new Blocks(roads, read('taipei-scenery.json'), shops);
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
  const plain = new Blocks(roads, read('taipei-scenery.json')).force(...cellOf(...toXY(STARTS[1].lon, STARTS[1].lat)));
  assert(plain.lots.length && plain.lots.every((l) => !l.signs));
  ok(`${shops.shops.length} 家真實店家，四個起點附近都掛在對應路段的店面`);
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
  const s = c.loose.find((o) => o.fallen);
  assert(s && c.still.includes(s) && s.dents.length);
  for (let i = 0; i < 25 * 30; i++) c.people.step(q, DT);
  assert(q.dead || (q.down <= 0 && Number.isFinite(q.x + q.y)));
  ok('撞翻機車：騎士摔落，機車倒在路上');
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
