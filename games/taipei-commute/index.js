import { createGameLoop } from '../_shared/loop.js';
import { ROUTES, DIFFICULTIES, LENGTHS, WEATHERS, SCORE } from './config.js';
import { toXY, toLonLat } from './map/projection.js';
import { buildGraph, matchEdge } from './map/graph.js';
import { routeVia, tailRoute, findPath, makeRoute } from './map/pathfind.js';
import { loadSnapshot, loadScenery, fetchArea, mergeSnapshots, inSnapshot } from './map/loader.js';
import { bounds } from './map/geom.js';
import { World } from './sim/world.js';
import { Renderer } from './view/renderer.js';
import { Minimap } from './view/minimap.js';
import { Hud, el, add, hhmm } from './view/hud.js';
import { Picker } from './view/picker.js';
import { CSS } from './view/style.js';
import { CommuteAudio } from './audio.js';

/**
 * 台北通勤機車 — 在 OpenStreetMap 真實台北路網上，趕在 09:00 前打卡。
 * 路網資料 © OpenStreetMap contributors（ODbL）。
 */
const PREFS = 'arcade_hub_taipei_commute_v1';
const CUSTOM = 'custom';
const MAX_SPAN = 9000; // 自選路線單邊最多 9 公里，避免下載範圍過大

const readPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem(PREFS)) || {};
  } catch {
    return {};
  }
};
const known = (list, id, fallback) => (list.some((x) => x.id === id) ? id : fallback);

export function createTaipeiCommuteGame(context) {
  const { container, onScore, onScoreSubmit } = context;
  const saved = readPrefs();
  const pick = {
    route: known(ROUTES, saved.route, ROUTES[0].id),
    diff: known(DIFFICULTIES, saved.diff, 'normal'),
    length: known(LENGTHS, saved.length, 'sprint'),
    weather: known(WEATHERS, saved.weather, 'sunny'),
    from: null,
    to: null
  };

  let dead = false;
  let net = null; // 目前使用的路網 { snap, graph, live }
  let world = null;
  let mode = 'menu';
  let dataNote = '';
  let busy = null;
  let scoreTimer = 0;
  let snapCam = true;
  let hubPaused = false; // 下載道路的途中也可能被暫停
  const input = { up: false, down: false, left: false, right: false };
  const audio = new CommuteAudio();

  // ==================== 版面 ====================
  const root = el('div', 'tc-root');
  const style = el('style', '', CSS);
  const canvas = el('canvas', 'tc-main', null, { 'aria-label': '台北街道騎乘畫面' });
  add(root, style, canvas);
  const ctx = canvas.getContext('2d');
  const renderer = new Renderer(ctx);
  const hud = new Hud(root);
  const minimap = new Minimap(hud.mapCanvas);
  hud.mapBtn.addEventListener('click', () => minimap.toggle());

  const touch = buildTouch();
  const menu = buildMenu();
  const result = el('div', 'tc-panel tc-result', null, { role: 'dialog', 'aria-label': '打卡結算' });
  const loading = el('div', 'tc-panel tc-load', '正在攤開台北地圖…');
  add(root, touch, menu.node, result, loading);
  container.appendChild(root);

  function show(next) {
    mode = next;
    hud.root.hidden = next !== 'ride';
    touch.hidden = next !== 'ride';
    menu.node.hidden = next !== 'menu';
    result.hidden = next !== 'result';
    loading.hidden = next !== 'load';
  }

  function layout() {
    const w = root.clientWidth || 360;
    const h = root.clientHeight || 480;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    renderer.resize(w, h, dpr);
    const coarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
    root.className = `tc-root${coarse || w < 620 ? ' touch' : ''}`;
    touch.hidden = mode !== 'ride' || !(coarse || w < 620);
    minimap.resize(hud.mapBtn.clientWidth - 6 || 170, dpr);
    const m = menu.map.getBoundingClientRect();
    if (m.width > 10) menu.picker.resize(menu.map.clientWidth, menu.map.clientHeight, dpr);
    if (world && mode === 'ride' && loop.isPaused()) renderer.draw(world, 0, true);
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(layout);
  observer?.observe(root);

  // ==================== 觸控鍵 ====================
  function buildTouch() {
    const box = el('div', 'tc-touch');
    const button = (label, cls, aria, down, up) => {
      const b = el('button', cls, label, { type: 'button', 'aria-label': aria });
      const ids = new Set();
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        ids.add(e.pointerId);
        try { b.setPointerCapture(e.pointerId); } catch { /* 合成事件沒有指標可鎖定 */ }
        b.className = `${cls} on`;
        if (ids.size === 1) down();
      });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        b.addEventListener(t, (e) => {
          if (!ids.delete(e.pointerId) || ids.size) return;
          b.className = cls;
          up?.();
        });
      }
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      return b;
    };
    const hold = (label, cls, aria, key) => button(label, cls, aria, () => { input[key] = true; }, () => { input[key] = false; });
    const aux = add(el('div', 'tc-aux'),
      button('◀ 燈', '', '左方向燈', () => world?.setBlink(-1)),
      button('喇叭', '', '按喇叭', () => world?.horn()),
      button('重置', '', '重置回道路中心', () => world?.reset()),
      button('燈 ▶', '', '右方向燈', () => world?.setBlink(1)));
    return add(box, aux,
      add(el('div'), hold('◀', '', '左轉', 'left'), hold('▶', '', '右轉', 'right')),
      el('div'),
      add(el('div'), hold('煞車', 'brake', '煞車', 'down'), hold('油門', 'gas', '油門', 'up')));
  }

  // ==================== 選單 ====================
  function buildMenu() {
    const node = el('div', 'tc-panel tc-menu');
    const left = el('div', 'tc-pick');
    const map = el('canvas', '', null, { 'aria-label': '台北路網圖' });
    const tip = el('p');
    const zoom = el('div', 'tc-zoom');
    const zin = el('button', '', '+', { type: 'button', 'aria-label': '放大地圖' });
    const zout = el('button', '', '−', { type: 'button', 'aria-label': '縮小地圖' });
    add(zoom, zin, zout);
    add(left, map, tip, zoom, el('small', '', '© OpenStreetMap contributors'));

    const form = el('div', 'tc-form');
    const scroll = el('div', 'tc-scroll');
    const list = el('div', 'tc-routes', null, { role: 'radiogroup', 'aria-label': '通勤路線' });
    const cards = [...ROUTES, { id: CUSTOM, title: '自選起終點', tag: '', note: '在地圖上點起點，再點終點。', color: '#17181a' }].map((r) => {
      const b = el('button', 'tc-route', null, { type: 'button', role: 'radio' });
      const bar = el('i');
      bar.style.background = r.color;
      const info = el('u');
      const note = el('span', '', r.note);
      add(b, bar, el('b', '', r.title), info, note);
      b.addEventListener('click', () => select('route', r.id));
      add(list, b);
      return { id: r.id, r, b, info, note };
    });
    add(scroll, el('h2', '', '今天從哪裡趕上班？'), list);

    const segs = [['diff', '難度', DIFFICULTIES], ['length', '路程', LENGTHS], ['weather', '天氣', WEATHERS]].map(([key, label, items]) => {
      const row = el('div', 'tc-opt');
      const seg = el('div', 'tc-seg', null, { role: 'radiogroup', 'aria-label': label });
      const buttons = items.map((it) => {
        const b = el('button', '', it.title, { type: 'button', role: 'radio' });
        b.addEventListener('click', () => select(key, it.id));
        add(seg, b);
        return { id: it.id, b };
      });
      add(scroll, add(row, el('span', '', label), seg));
      return { key, buttons };
    });

    const data = el('div', 'tc-data');
    const note = el('span');
    const update = el('button', '', '更新路網', { type: 'button' });
    update.addEventListener('click', refreshRoads);
    add(scroll, add(data, note, update));

    const go = el('div', 'tc-go');
    const error = el('p', '', '', { role: 'alert' });
    const start = el('button', 'tc-btn', '發動機車，出發', { type: 'button' });
    start.addEventListener('click', depart);
    add(go, error, start);
    add(form, scroll, go);
    add(node, left, form);

    const picker = new Picker(map, { onPick: pickPoint });
    zin.addEventListener('click', () => picker.zoom(1.5));
    zout.addEventListener('click', () => picker.zoom(1 / 1.5));
    return { node, map, tip, cards, segs, note, update, error, start, picker };
  }

  function select(key, id) {
    pick[key] = id;
    menu.error.textContent = '';
    refreshMenu(key === 'route' || key === 'length');
  }

  function planned() {
    if (!net) return null;
    if (pick.route === CUSTOM) {
      if (!pick.from || !pick.to) return null;
      return customRoute(net.graph); // 自選路線一律騎完全程
    }
    const conf = ROUTES.find((r) => r.id === pick.route);
    net.routes ||= new Map();
    if (!net.routes.has(conf.id)) net.routes.set(conf.id, routeVia(net.graph, conf.via));
    const route = net.routes.get(conf.id);
    return route && tailRoute(route, LENGTHS.find((l) => l.id === pick.length).meters);
  }

  /** 自選路線：起終點都試兩個方向，取最短 */
  function customRoute(graph) {
    const a = toXY(pick.from.lon, pick.from.lat);
    const b = toXY(pick.to.lon, pick.to.lat);
    const s = matchEdge(graph, ...a, {}, 220);
    const t = matchEdge(graph, ...b, {}, 220);
    if (!s || !t) return null;
    const both = (m) => [m, m.edge.rev && { edge: m.edge.rev, s: m.edge.len - m.s }].filter(Boolean);
    let best = null;
    for (const p of both(s)) {
      for (const q of both(t)) {
        if (p.edge === q.edge && p.s > q.s) continue;
        const path = findPath(graph, p.edge, q.edge);
        const r = path && makeRoute(path, p.s, q.s);
        if (r && (!best || r.len < best.len)) best = r;
      }
    }
    return best;
  }

  function refreshMenu(redraw = true) {
    for (const c of menu.cards) c.b.setAttribute('aria-checked', String(c.id === pick.route));
    for (const s of menu.segs) for (const b of s.buttons) b.b.setAttribute('aria-checked', String(b.id === pick[s.key]));
    for (const b of menu.segs[1].buttons) b.b.disabled = pick.route === CUSTOM;
    const date = (net?.snap.meta.osmTimestamp || '').slice(0, 10);
    menu.note.textContent = dataNote || (net ? `路網：內建快照 ${date}` : '路網載入中');
    menu.update.disabled = Boolean(busy) || !net;
    menu.start.disabled = !net || Boolean(busy);
    if (!redraw || !net) return;

    const custom = pick.route === CUSTOM;
    const route = planned();
    const conf = ROUTES.find((r) => r.id === pick.route);
    menu.planned = route;
    for (const c of menu.cards) {
      if (c.id === CUSTOM) c.info.textContent = custom && route ? `${(route.len / 1000).toFixed(1)} 公里` : '';
      else c.info.textContent = c.id === pick.route && route ? `${(route.len / 1000).toFixed(1)} 公里` : c.r.tag;
    }
    const marks = [];
    if (custom) {
      if (pick.from) marks.push({ ...pick.from, label: '起點' });
      if (pick.to) marks.push({ ...pick.to, label: '終點' });
      menu.tip.textContent = !pick.from ? '點一下地圖，選起點' : !pick.to ? '再點一下，選終點' : route ? '再點地圖可重選起點' : '這裡超出內建路網，出發時會即時下載';
    } else if (route) {
      const [a, b] = [route.pts[0], route.pts[route.pts.length - 1]].map(([x, y]) => toLonLat(x, y));
      marks.push({ lon: a[0], lat: a[1], label: pick.length === 'full' ? conf.from : route.path[0].name }, { lon: b[0], lat: b[1], label: conf.to });
      menu.tip.textContent = pick.length === 'full' ? '全程路線' : '衝刺段：終點前 3 公里';
    }
    menu.picker.show(route, marks, custom ? '#1268ff' : conf.color);
  }

  function pickPoint(lon, lat) {
    if (pick.route !== CUSTOM) return;
    menu.error.textContent = '';
    if (!pick.from || pick.to) {
      pick.from = { lon, lat };
      pick.to = null;
    } else pick.to = { lon, lat };
    refreshMenu();
  }

  function useNet(next) {
    net = next;
    renderer.setGraph(net.graph);
    minimap.setGraph(net.graph);
    menu.picker.setGraph(net.graph);
    if (renderer.scenery) renderer.setScenery(renderer.scenery);
  }

  async function withLive(bbox, label) {
    busy = new AbortController();
    menu.start.textContent = label;
    refreshMenu(false);
    try {
      const live = await fetchArea(bbox, { signal: busy.signal });
      if (dead) return false;
      const snap = mergeSnapshots(net.snap, live);
      useNet({ snap, graph: buildGraph(snap), live: true });
      return true;
    } finally {
      busy = null;
      menu.start.textContent = '發動機車，出發';
    }
  }

  const areaOf = (pts, pad) => {
    const b = bounds(pts, pad);
    const [w, s] = toLonLat(b[0], b[1]);
    const [e, n] = toLonLat(b[2], b[3]);
    return [s, w, n, e];
  };

  /** 以 Overpass 更新目前路線附近的道路。失敗時照舊使用內建快照 */
  async function refreshRoads() {
    const route = menu.planned;
    if (!net || busy || !route) return;
    dataNote = '正在向 OpenStreetMap 下載…';
    try {
      if (!(await withLive(areaOf(route.pts, 150), '正在更新路網…'))) return;
      dataNote = `路網：已更新到 ${(net.snap.meta.osmTimestamp || '').slice(0, 10)}`;
    } catch (err) {
      dataNote = `更新失敗（${err.message}），繼續使用內建快照`;
    }
    if (!dead) refreshMenu();
  }

  async function depart() {
    if (!net || busy || mode !== 'menu') return;
    audio.start();
    menu.error.textContent = '';
    let route = menu.planned;
    if (pick.route === CUSTOM) {
      const fail = (text) => {
        menu.error.textContent = text;
        refreshMenu();
      };
      if (!pick.from || !pick.to) {
        menu.error.textContent = '請先在地圖上點選起點和終點。';
        return;
      }
      const ends = [pick.from, pick.to].map((p) => toXY(p.lon, p.lat));
      if (Math.abs(ends[0][0] - ends[1][0]) > MAX_SPAN || Math.abs(ends[0][1] - ends[1][1]) > MAX_SPAN) {
        menu.error.textContent = '起點和終點太遠了，請選 9 公里以內。';
        return;
      }
      const outside = !inSnapshot(pick.from.lon, pick.from.lat) || !inSnapshot(pick.to.lon, pick.to.lat);
      if (!route && outside) {
        try {
          if (!(await withLive(areaOf(ends, 500), '正在下載這一區的道路…'))) return;
          route = planned();
        } catch (err) {
          if (!dead) fail(`下載失敗（${err.message}）。請改選地圖上亮黃色範圍內的點。`);
          return;
        }
      }
      if (!route) {
        fail('這兩點之間找不到機車能走的路，請換個位置。');
        return;
      }
      if (route.len < 500) {
        fail('路線太短了，請選 500 公尺以上的距離。');
        return;
      }
    }
    if (!route) return;
    try {
      const { from, to, ...keep } = pick;
      localStorage.setItem(PREFS, JSON.stringify(keep));
    } catch { /* 無痕模式不保存偏好 */ }
    ride(route);
  }

  // ==================== 騎乘 ====================
  function ride(route) {
    const conf = ROUTES.find((r) => r.id === pick.route) || {};
    release();
    hud.reset();
    snapCam = true;
    renderer.particles = [];
    renderer.flash = 0;
    world = new World({
      graph: net.graph, route, conf,
      diff: DIFFICULTIES.find((d) => d.id === pick.diff),
      length: pick.route === CUSTOM ? LENGTHS.find((l) => l.id === (route.len > 4000 ? 'full' : 'sprint')) : LENGTHS.find((l) => l.id === pick.length),
      weather: pick.weather,
      seed: (Math.random() * 1e9) | 0,
      emit: onEvent
    });
    show('ride');
    layout();
    hud.toast(`${hhmm(world.clock)} 出發，09:00 前打卡`, '', 3);
    loop.start();
    if (hubPaused) loop.pause();
  }

  function onEvent(kind, d) {
    switch (kind) {
      case 'crash':
        audio.play('crash');
        hud.toast(`${d.what}，安全 −${SCORE.crash}`, 'bad');
        renderer.cam.shake = Math.min(1, 0.3 + d.force * 0.08);
        renderer.flash = 1;
        renderer.burst(world, 18, ['#ffd21f', '#ff5a1f', '#fff']);
        break;
      case 'ticket':
        audio.play('ticket');
        hud.toast(`罰單：${d.label}，守法 −${d.points}`, 'bad', 2.6);
        break;
      case 'squeeze':
        audio.play('squeeze');
        hud.toast(`鑽縫成功 ×${d}`, 'good', 1.2);
        break;
      case 'hooked':
        audio.play('ok');
        hud.toast('已進待轉區，等橫向綠燈', 'info', 2.6);
        break;
      case 'hookdone':
        audio.play('ok');
        hud.toast('兩段式左轉完成', 'good');
        break;
      case 'horn':
        audio.play('horn');
        break;
      case 'reroute':
        audio.play('turn');
        hud.toast('已重新規劃路線', 'info');
        break;
      case 'reset':
        hud.toast('已回到道路中心');
        snapCam = true;
        break;
      case 'weather':
        hud.toast(d ? '下雨了，煞車距離變長' : '雨停了', 'info', 2.6);
        break;
      default:
    }
  }

  function update(dt) {
    if (!world) return;
    world.update(dt, input);
    const light = hud.update(world, dt);
    if (hud.turnCue) {
      hud.turnCue = null;
      audio.play('turn');
    }
    audio.update(world, dt, light);
    scoreTimer -= dt;
    if (scoreTimer <= 0) {
      scoreTimer = 0.2;
      onScore(world.score());
    }
    if (world.state !== 'riding') finish();
  }

  function render() {
    if (!world) return;
    renderer.draw(world, loop.isRunning() ? 1 / 60 : 0, snapCam);
    snapCam = false;
    minimap.draw(world, 1 / 60);
  }
  const loop = createGameLoop({ update, render });
  // 暫停或打卡結算時畫面不會自己更新：顯示卡重新啟動把它清空後，補畫一次
  canvas.addEventListener('contextrestored', () => {
    if (loop.isRunning() && !loop.isPaused()) return;
    minimap.timer = 0;
    render();
  });

  function finish() {
    loop.stop();
    release();
    renderer.draw(world, 0);
    audio.play(world.state === 'arrived' ? 'punch' : 'fail');
    audio.quiet();
    showResult(world.result);
  }

  // ==================== 結算 ====================
  function showResult(r) {
    onScore(r.score);
    result.innerHTML = '';
    const ok = r.kind === 'arrived';
    const card = el('div', 'tc-timecard');
    const head = el('div', 'tc-stamp');
    const onTime = ok && r.late <= 0;
    head.style.setProperty('--c', onTime ? 'var(--green)' : 'var(--red)');
    const title = { arrived: onTime ? '準時打卡' : `遲到 ${r.late} 分鐘`, crash: '擦撞 5 次，今天先請假', giveup: '超過 09:30，來不及了' }[r.kind];
    const text = add(el('div', '', title), el('small', '', `騎了 ${(r.distance / 1000).toFixed(1)} 公里，鑽縫 ${r.squeezes} 次，急煞 ${r.hardBrakes} 次`));
    add(head, el('b', '', ok ? hhmm(r.clock) : '--:--'), text);

    const bars = el('div', 'tc-bars');
    for (const [name, v, max] of [['準時', r.parts.onTime, SCORE.onTime], ['安全', r.parts.safety, SCORE.safety], ['守法', r.parts.law, SCORE.law], ['順暢', r.parts.smooth, SCORE.smooth]]) {
      const bar = el('i');
      bar.style.setProperty('--p', `${(v / max) * 100}%`);
      add(bars, add(el('div'), el('em', '', name), bar, el('span', '', `${v} / ${max}`)));
    }
    add(bars, add(el('p', 'tc-total'), el('span', '', `總分（倍率 ×${r.mult.toFixed(2)}）`), el('b', '', r.score.toLocaleString())));

    const tix = add(el('div', 'tc-tix'), el('h3', '', `罰單 ${r.tickets.length} 張，擦撞 ${r.crashes} 次`));
    if (r.tickets.length) {
      const ul = el('ul');
      for (const t of r.tickets) add(ul, add(el('li'), el('span', '', hhmm(t.clock)), el('span', '', `${t.road}：${t.label}`), el('b', '', `−${t.points}`)));
      add(tix, ul);
    } else add(tix, el('p', '', '一張罰單都沒有，模範騎士。'));

    const acts = el('div', 'tc-acts');
    const submit = el('button', 'tc-btn', '登錄成績', { type: 'button' });
    const again = el('button', 'tc-btn alt', '重選路線', { type: 'button' });
    submit.addEventListener('click', submitScore);
    again.addEventListener('click', openMenu);
    add(acts, submit, again);
    add(result, add(card, head, bars, tix, acts));
    show('result');
    submit.focus?.();
  }

  function submitScore() {
    if (mode !== 'result') return;
    mode = 'done';
    const r = world.result;
    const conf = ROUTES.find((x) => x.id === pick.route);
    const name = conf ? conf.title : '自選路線';
    const diff = DIFFICULTIES.find((d) => d.id === pick.diff).title;
    const when = r.kind === 'arrived' ? `${hhmm(r.clock)} 打卡` : '未打卡';
    onScoreSubmit(r.score, `${name}（${diff}）｜${when}｜罰單 ${r.tickets.length}｜擦撞 ${r.crashes}`);
  }

  function openMenu() {
    loop.stop();
    audio.stop();
    world = null;
    release();
    onScore(0);
    show(net ? 'menu' : 'load');
    layout();
    refreshMenu();
  }

  // ==================== 輸入 ====================
  function release() {
    input.up = input.down = input.left = input.right = false;
  }
  const riding = () => mode === 'ride' && loop.isRunning() && !loop.isPaused();
  const onKey = (e) => {
    if (!riding() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyQ') world.setBlink(-1);
    else if (e.code === 'KeyE') world.setBlink(1);
    else if (e.code === 'KeyR') world.reset();
    else if (e.code === 'KeyM') minimap.toggle();
  };
  window.addEventListener('keydown', onKey);

  function menuInput(action) {
    // 大廳會攔截 Enter 與空白鍵的預設行為，這裡替目前聚焦的按鈕補上點擊
    if (action === 'action') {
      const a = document.activeElement;
      if (a && a.tagName === 'BUTTON' && root.contains(a)) a.click();
      else if (mode === 'menu') depart();
      else submitScore();
      return;
    }
    if (mode !== 'menu' || (action !== 'up' && action !== 'down')) return;
    const i = menu.cards.findIndex((c) => c.id === pick.route);
    const n = menu.cards.length;
    select('route', menu.cards[(i + (action === 'down' ? 1 : n - 1)) % n].id);
  }

  // ==================== 資料載入 ====================
  function boot() {
    loading.textContent = '正在攤開台北地圖…';
    loadSnapshot().then((base) => {
      if (dead) return;
      if (!net) useNet(base);
      if (mode === 'load') openMenu();
    }).catch(() => {
      if (dead) return;
      loading.textContent = '';
      const again = el('button', 'tc-btn', '路網載入失敗，再試一次', { type: 'button' });
      again.addEventListener('click', boot);
      add(loading, again);
    });
    loadScenery().then((s) => {
      if (!dead) renderer.setScenery(s);
    }).catch(() => { /* 沒有建物與河面仍可正常遊玩 */ });
  }

  show('load');
  boot();

  return {
    start() {
      hubPaused = false;
      openMenu();
    },
    pause() {
      hubPaused = true;
      release();
      loop.pause();
      audio.stop();
    },
    resume() {
      hubPaused = false;
      if (mode !== 'ride') return;
      audio.start();
      loop.resume();
    },
    destroy() {
      dead = true;
      busy?.abort();
      loop.stop();
      audio.destroy();
      observer?.disconnect();
      window.removeEventListener('keydown', onKey);
      root.remove();
    },
    handleInput(action, pressed) {
      if (mode === 'menu' || mode === 'result') {
        if (pressed) menuInput(action);
        return;
      }
      if (mode !== 'ride') return;
      if (action === 'action') {
        if (pressed && riding()) world.horn();
      } else if (action in input) input[action] = pressed;
    }
  };
}
