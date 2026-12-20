/**
 * 台北通勤機車：路網、規則與整局模擬測試（不需瀏覽器、不連網）
 *   npm run test:taipei                    測試正式快照
 *   npm run test:taipei -- --roads FILE    測試另一份路網
 *   npm run test:taipei -- --only 文字     只跑名稱含該文字的項目
 *   npm run test:taipei -- --verbose       列出事件
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ROUTES, DIFFICULTIES, LENGTHS } from '../games/taipei-commute/config.js';
import { toXY, toLonLat } from '../games/taipei-commute/map/projection.js';
import { buildGraph, isBanned } from '../games/taipei-commute/map/graph.js';
import { routeVia, tailRoute, findPath, canTurn } from '../games/taipei-commute/map/pathfind.js';
import { World } from '../games/taipei-commute/sim/world.js';
import { Autopilot } from '../games/taipei-commute/sim/autopilot.js';
import { overlap } from '../games/taipei-commute/sim/collision.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const custom = process.argv.indexOf('--roads');
const roadsFile = custom > 0 ? process.argv[custom + 1] : path.join(root, 'games/taipei-commute/data/taipei-roads.json');
const snap = JSON.parse(fs.readFileSync(roadsFile, 'utf8'));
const verbose = process.argv.includes('--verbose');
const onlyAt = process.argv.indexOf('--only');
const only = onlyAt > 0 ? process.argv[onlyAt + 1] : '';
const DT = 1 / 60;
const IDLE = { up: false, down: false, left: false, right: false };
let passed = 0;
const test = (name, fn) => {
  if (only && !name.includes(only)) return;
  const note = fn();
  passed++;
  console.log(`✅ ${name}${note ? `：${note}` : ''}`);
};

const [lon, lat] = toLonLat(...toXY(121.5637, 25.0375));
test('座標投影可逆', () => {
  assert.ok(Math.abs(lon - 121.5637) < 1e-9 && Math.abs(lat - 25.0375) < 1e-9);
  // 與大圓距離比較
  const rad = Math.PI / 180;
  const a = [121.517, 25.0478];
  const b = [121.5637, 25.0375];
  const h = Math.sin(((b[1] - a[1]) * rad) / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(((b[0] - a[0]) * rad) / 2) ** 2;
  const great = 2 * 6378137 * Math.asin(Math.sqrt(h));
  const p = toXY(...a);
  const q = toXY(...b);
  const flat = Math.hypot(p[0] - q[0], p[1] - q[1]);
  assert.ok(Math.abs(flat / great - 1) < 0.0005);
  return `誤差 ${(Math.abs(flat / great - 1) * 100).toFixed(3)}%`;
});

const graph = buildGraph(snap);
const routes = ROUTES.map((r) => ({ conf: r, route: routeVia(graph, r.via) }));

test('高架與匝道禁行，機慢車道可走', () => {
  assert.ok(isBanned({ name: '市民大道高架道路', highway: 'trunk' }));
  assert.ok(isBanned({ name: '建國南路入口匝道', highway: 'trunk_link' }));
  assert.ok(!isBanned({ name: '忠孝橋機慢車專用道', highway: 'unclassified' }));
  assert.ok(graph.segs.every((s) => !/高架|匝道/.test(s.name)));
});

for (const { conf, route } of routes) {
  test(`路線「${conf.title}」`, () => {
    assert.ok(route, '找不到路徑');
    for (let i = 1; i < route.path.length; i++) {
      assert.equal(route.path[i - 1].to, route.path[i].from, '路徑不連續');
      assert.ok(canTurn(graph, route.path[i - 1], route.path[i]) , '經過禁轉');
    }
    assert.ok(route.turns.every((t) => t.kind !== 'uturn'), '不應有迴轉');
    const names = [...new Set(route.path.map((e) => e.name).filter(Boolean))];
    return `${(route.len / 1000).toFixed(2)} 公里，${names.join('、')}`;
  });
}

test('反方向也找得到路', () => {
  const r = routes[0].route;
  assert.ok(findPath(graph, r.path[r.path.length - 1], r.path[0]));
});

test('矩形碰撞', () => {
  const car = { x: 0, y: 0, hx: 1, hy: 0, len: 4, wid: 2 };
  assert.ok(overlap({ x: 2.5, y: 0, hx: 0, hy: 1, len: 2, wid: 1.2 }, car));
  assert.equal(overlap({ x: 0, y: 1.6, hx: 1, hy: 0, len: 2, wid: 0.7 }, car), null);
});

const make = (i, opt = {}) => {
  const log = [];
  const w = new World({
    graph, route: tailRoute(routes[i].route, opt.meters ?? 3000), conf: routes[i].conf, diff: DIFFICULTIES[1], length: LENGTHS[0],
    seed: opt.seed ?? 7, weather: opt.weather ?? 'sunny', trafficScale: opt.traffic ?? 1, emit: (k, d) => log.push([k, d])
  });
  return { w, log, count: (k, f = () => true) => log.filter((l) => l[0] === k && f(l[1])).length };
};

/** 把玩家放到指定進場口前 back 公尺 */
const placeBefore = (w, stop, back, v) => {
  const lat = stop.edge.hw - 2.2;
  w.player.place(stop.edge, Math.max(0.5, stop.s - back), lat);
  w.player.match();
  w.player.v = v;
};

test('闖紅燈會開單，綠燈不會', () => {
  for (const want of ['r', 'g']) {
    const { w, count } = make(0, { traffic: 0 });
    const stop = w.route.spans.map((s) => s.e.stop).find((s) => s && s.edge.len > 40);
    while (!(w.signals.state(stop).color === want && w.signals.state(stop).left > 5)) w.signals.update(0.1);
    placeBefore(w, stop, 12, 9);
    for (let i = 0; i < 150; i++) w.update(DT, { ...IDLE, up: true });
    assert.equal(count('ticket', (t) => t.type === 'red'), want === 'r' ? 1 : 0, `燈號 ${want}`);
  }
});

test('單行道逆向會開單', () => {
  const { w, count } = make(0, { traffic: 0 });
  const e = w.route.spans.map((s) => s.e).find((x) => x.seg.oneway && x.len > 90 && !x.from.cluster);
  w.player.place(e, e.len * 0.8, 0);
  w.player.h += Math.PI;
  w.player.v = 6;
  for (let i = 0; i < 150; i++) w.update(DT, { ...IDLE, up: true });
  assert.ok(count('ticket', (t) => t.type === 'wrongWay') >= 1);
});

test('撞上違停車會記擦撞並停在車外', () => {
  const { w, count } = make(2, { traffic: 0 });
  const p = w.player;
  const o = { id: 1, static: true, kind: 'car', len: 4.4, wid: 1.8, v: 0, x: p.x + Math.cos(p.h) * 16, y: p.y + Math.sin(p.h) * 16, hx: Math.cos(p.h), hy: Math.sin(p.h) };
  w.parkedAll = [o];
  p.v = 10;
  for (let i = 0; i < 180; i++) w.update(DT, { ...IDLE, up: true });
  assert.equal(count('crash'), 1);
  assert.equal(overlap(w.playerBody, o), null);
});

test('雨天煞車距離拉長', () => {
  const stopDist = (weather) => {
    const { w } = make(0, { traffic: 0, weather });
    w.puddles = [];
    const stop = w.route.spans.map((s) => s.e).find((e) => e.len > 120);
    w.player.place(stop, 10, stop.hw - 2.2);
    w.player.v = 14;
    const a = [w.player.x, w.player.y];
    while (w.player.v > 0.05) w.update(DT, { ...IDLE, down: true });
    return Math.hypot(w.player.x - a[0], w.player.y - a[1]);
  };
  const dry = stopDist('sunny');
  const wet = stopDist('rain');
  assert.ok(wet > dry * 1.3 && wet < dry * 1.6);
  return `${dry.toFixed(1)} → ${wet.toFixed(1)} 公尺`;
});

test('兩段式左轉：直接左轉開單，待轉後再走不開單', () => {
  const { w } = make(0, { traffic: 0 });
  const stop = graph.clusters.flatMap((c) => c.approaches).find((a) => a.hook && a.edge.len > 60 && a.edge.from.main);
  const run = (parked) => {
    const r = make(0, { traffic: 0 });
    r.w.rules.cross = { stop, h: stop.heading, parked };
    const c = stop.cluster;
    Object.assign(r.w.player, { x: c.x - Math.sin(stop.heading) * (c.r + 9), y: c.y + Math.cos(stop.heading) * (c.r + 9), h: stop.heading + Math.PI / 2 });
    r.w.rules.hookTurn(r.w.player);
    return r.count('ticket', (t) => t.type === 'leftTurn');
  };
  assert.ok(w && stop);
  assert.equal(run(false), 1);
  assert.equal(run(true), 0);
});

test('亂騎 90 秒也不會離開路面', () => {
  let worst = -Infinity;
  for (let seed = 1; seed <= 6; seed++) {
    const { w } = make(seed % 3, { traffic: 0.6, seed });
    let input = { ...IDLE };
    for (let i = 0; i < 90 * 60 && w.state === 'riding'; i++) {
      w.crashes = 0;
      if (i % 24 === 0) {
        const r = w.rng();
        input = { up: w.rng() < 0.85, down: w.rng() < 0.08, left: r < 0.3, right: r > 0.7 };
      }
      w.update(DT, input);
      worst = Math.max(worst, w.player.surface(w.player.x, w.player.y).val);
    }
  }
  assert.ok(worst < 0.3, `最遠超出 ${worst.toFixed(2)} 公尺`);
  return `最遠超出 ${Math.max(0, worst).toFixed(2)} 公尺`;
});

for (const [i, { conf }] of routes.entries()) {
  for (const length of LENGTHS) {
    test(`自動騎士騎完「${conf.title}」${length.title}`, () => {
      const log = [];
      const w = new World({
        graph, route: tailRoute(routes[i].route, length.meters), conf, diff: DIFFICULTIES[1], length, seed: 21 + i,
        weather: i === 1 ? 'auto' : 'sunny', emit: (k, d) => log.push([k, d, w0()])
      });
      function w0() { return Math.round(w?.progress ?? 0); }
      const bot = new Autopilot(w);
      let worst = -Infinity;
      let still = 0;
      let maxStill = 0;
      const t0 = performance.now();
      let steps = 0;
      while (w.state === 'riding' && steps < 60 * 60 * 45) {
        w.crashes = Math.min(w.crashes, 3); // 測可達性，不因擦撞中止
        w.update(DT, bot.input(DT));
        worst = Math.max(worst, w.player.surface(w.player.x, w.player.y).val);
        still = w.player.v < 0.2 ? still + DT : 0;
        maxStill = Math.max(maxStill, still);
        steps++;
      }
      const ms = (performance.now() - t0) / steps;
      const crashes = log.filter((l) => l[0] === 'crash').length;
      if (verbose) for (const l of log) if (/crash|ticket|reset|reroute|hook/.test(l[0])) console.log('   ', l[2], l[0], l[1]?.what || l[1]?.label || '', l[1]?.road || '');
      assert.equal(w.state, 'arrived', `停在 ${Math.round(w.progress)}/${Math.round(w.route.len)} 公尺，狀態 ${w.state}`);
      assert.ok(worst < 0.3, `超出路面 ${worst.toFixed(2)} 公尺`);
      const c = w.clock;
      return `${Math.floor(w.time / 60)} 分 ${Math.round(w.time % 60)} 秒抵達，打卡 ${String(Math.floor(c / 60)).padStart(2, '0')}:${String(Math.floor(c % 60)).padStart(2, '0')}，擦撞 ${crashes}，罰單 ${w.rules.tickets.length}，重置 ${bot.resets || 0}，最久停等 ${maxStill.toFixed(0)} 秒，得分 ${w.result.score}，每步 ${ms.toFixed(2)} ms`;
    });
  }
}
console.log(`\n全部 ${passed} 項通過`);
