import { createGameLoop } from '../_shared/loop.js';
import { loadScenery } from '../taipei-commute/map/loader.js';
import { clamp, wrap, lerp } from '../taipei-commute/map/geom.js';
import { STARTS, MODES, WEATHERS, QUALITIES, DAY } from './config.js';
import { Roads } from './city/roads.js';
import { Blocks } from './city/blocks.js';
import { loadCity } from './city/net.js';
import { City } from './sim/city.js';
import { CityMap } from './view/map.js';
import { Hud, el, add, cash } from './view/hud.js';
import { CSS } from './view/style.js';
import { StreetAudio } from './audio.js';

/**
 * 台北街頭 — 第一人稱自由城市。走路、騎車、開車、接任務，違規會引來警察。
 * 路網與部分建物資料 © OpenStreetMap contributors（ODbL），其餘街景為程式生成。
 */
const PREFS = 'arcade_hub_taipei_street_v1';
const PITCH = 1.25;

const readPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem(PREFS)) || {};
  } catch {
    return {};
  }
};
const known = (list, id) => (list.some((x) => x.id === id) ? id : list[0].id);

export function createTaipeiStreetGame(context) {
  const { container, onScore, onScoreSubmit } = context;
  const saved = readPrefs();
  const pick = { start: known(STARTS, saved.start), mode: known(MODES, saved.mode), weather: known(WEATHERS, saved.weather), quality: known(QUALITIES, saved.quality) };
  const touch = Boolean(window.matchMedia?.('(pointer: coarse)').matches);

  let dead = false;
  let mode = 'load'; // load → menu → play ⇄ map → result
  let net = null;
  let scene = null;
  let city = null;
  let hud = null;
  let map = null;
  let orbit = 0;
  let idle = 0;
  let big = null;
  let hubPaused = false; // 載入途中也可能被暫停
  let booting = false;
  let enterSeq = 0;
  let loading = Promise.resolve(); // 場景一次只載入一個
  const audio = new StreetAudio();
  const keys = { up: false, down: false, left: false, right: false, run: false, hand: false, jump: false };
  const stick = { x: 0, y: 0 };
  const pad = { gas: 0, brake: 0 };

  const root = el('div', `ts${touch ? ' touch' : ''}`);
  const style = el('style', '', CSS);
  const canvas = el('canvas', 'ts-view');
  const load = add(el('div', 'ts-load', null, { role: 'status' }));
  const loadText = el('span', '', '正在載入台北路網');
  const loadBar = el('i');
  const panel = el('div', 'ts-panel');
  const tools = el('div', 'ts-tools');
  const padBox = el('div', 'ts-pad');
  add(load, loadText, loadBar);
  add(root, style, canvas, panel, padBox, tools, load);
  add(container, root);

  const progress = (text, p) => {
    loadText.textContent = text;
    loadBar.style.setProperty('--p', p);
  };
  /** 更新進度後讓出一格，畫面才來得及顯示 */
  const stage = (text, p) => {
    progress(text, p);
    return new Promise((r) => { setTimeout(r, 20); });
  };
  const show = (name) => {
    mode = name;
    root.classList?.toggle('play', name === 'play');
    load.hidden = name !== 'load';
    panel.hidden = name !== 'menu' && name !== 'result';
    padBox.hidden = name !== 'play' || !touch;
    tools.hidden = name !== 'play';
    if (hud) hud.el.hidden = name !== 'play';
  };
  show('load');

  // ==================== 載入 ====================
  async function boot() {
    if (booting) return; // 載入途中按重新開始時沿用同一次載入，避免疊出多套介面
    booting = true;
    try {
      const [{ graph, scenery, shops, metro }, { Scene }] = await Promise.all([loadCity(loadScenery), import('./view/scene.js')]);
      if (dead) return;
      await stage('正在安排店家', 0.3);
      if (dead) return;
      const roads = new Roads(graph);
      net = { graph, roads, blocks: new Blocks(roads, scenery, shops, metro) };
      map = new CityMap(roads, net.blocks);
      await stage('正在準備車輛', 0.45);
      if (dead) return;
      try {
        scene = new Scene(canvas, { ...net, lite: touch, hq: !touch && pick.quality === 'high' });
      } catch {
        throw new Error('這個瀏覽器無法啟用 WebGL，請更新瀏覽器或開啟硬體加速。');
      }
      canvas.addEventListener('webglcontextrestored', relight); // 要排在 three.js 自己的復原之後
      hud = new Hud(root, map, touch);
      root.insertBefore(hud.el, panel);
      if (touch) add(hud.mapBox, mapKey);
      layout();
      await enter('menu');
    } catch (err) {
      if (!dead) fail(err);
    } finally {
      booting = false;
    }
  }

  function fail(err) {
    console.error('[taipei-street]', err);
    load.textContent = '';
    const b = el('button', 'ts-opt', '再試一次', { type: 'button' });
    b.addEventListener('click', () => {
      load.textContent = '';
      add(load, loadText, loadBar);
      // 畫面已經建好就只重開這一局；重跑 boot 會疊出第二套場景與介面
      if (scene && hud) enter('menu').catch((e) => { if (!dead) fail(e); });
      else boot();
    });
    add(load, el('span', '', err.message || '載入失敗'), b);
    show('load');
  }

  /** 建立城市並把周圍街景準備好，再切換到選單或遊戲 */
  function enter(next) {
    const seq = ++enterSeq;
    // 載入途中又按重新開始：等前一次收尾再載入，同一塊街景才不會蓋兩次
    loading = loading.catch(() => {}).then(() => prepare(next, seq));
    return loading;
  }

  async function prepare(next, seq) {
    const stale = () => dead || seq !== enterSeq; // 又重新開始了，這一次作廢
    if (stale()) return;
    show('load');
    await stage('正在蓋房子', 0.55);
    if (stale()) return;
    scene.quality(!touch && pick.quality === 'high');
    city = new City({
      ...net,
      start: STARTS.find((s) => s.id === pick.start),
      mode: next === 'menu' ? 'free' : pick.mode,
      weather: pick.weather,
      seed: (Date.now() & 0xffffff) + 1,
      emit: next === 'menu' ? () => {} : onEvent,
      lite: touch,
      clock: next === 'menu' ? 16.4 * 60 : pick.mode === 'day' ? DAY.start : 15 * 60
    });
    await scene.preload(city, (p) => progress('正在蓋房子', 0.55 + p * 0.3));
    if (stale()) return;
    if (!scene.warmed) await stage('正在點亮街燈', 0.9);
    if (stale()) return;
    await scene.warm(city);
    if (stale()) return;
    hud.clear();
    orbit = 0;
    release();
    if (next === 'menu') openMenu();
    else {
      show('play');
      hud.toast(city.mode === 'day' ? '22:00 前盡量賺錢！' : '隨意逛逛吧', 'big', 2.4);
      if (!touch && !hubPaused) lock();
    }
    loop.start();
    if (hubPaused) loop.pause();
  }

  // ==================== 選單 ====================
  function group(title, list, key) {
    const box = el('div', 'ts-opts');
    const buttons = list.map((o) => {
      const b = add(el('button', 'ts-opt', null, { type: 'button' }), el('strong', '', o.title));
      if (o.note) add(b, el('small', '', o.note));
      const sync = () => b.setAttribute('aria-pressed', String(pick[key] === o.id));
      b.addEventListener('click', () => {
        pick[key] = o.id;
        for (const f of buttons) f();
        if (key === 'quality' && scene) scene.tired = false; // 親手選的畫質再試一次，不受先前自動降級影響
        try {
          localStorage.setItem(PREFS, JSON.stringify(pick));
        } catch { /* 無痕模式不儲存 */ }
      });
      add(box, b);
      sync();
      return sync;
    });
    return add(el('section'), el('h2', '', title), box);
  }

  function openMenu() {
    onScore(0);
    panel.textContent = '';
    const go = el('button', 'ts-go', '上街', { type: 'button' });
    go.addEventListener('click', () => {
      go.disabled = true;
      audio.start();
      enter('play').catch((err) => { if (!dead) fail(err); });
    });
    const tips = touch
      ? [['左搖桿', '走路、轉向'], ['滑動右側', '轉頭看'], ['上車', '靠近停好的車'], ['交談', '走近路人按下'], ['揮拳、丟', '打架、丟東西'], ['手煞', '過彎甩尾'], ['捷運站', '走到入口搭車'], ['光柱', '走進去接任務']]
      : [['WASD', '走路、駕駛'], ['滑鼠', '轉頭看'], ['F', '上下車'], ['E', '跟路人說話、搭捷運'], ['Q、左鍵', '揮拳'], ['G、右鍵', '丟東西'], ['Shift', '跑步'], ['空白鍵', '跳、手煞車甩尾'], ['H', '喇叭'], ['M', '大地圖'], ['光柱', '走進去接任務']];
    const help = el('div', 'ts-keys');
    for (const [k, v] of tips) add(help, el('b', '', k), el('span', '', v));
    add(panel, add(
      el('div', 'ts-menu'),
      add(el('header'), el('h1', '', '台北街頭'), el('p', '', '路邊停的車都能開走，街上的光柱都是工作。從轎車、休旅到超跑都有，能過橋開到永和、中和，也能走進捷運站搭車。守規矩慢慢賺，或是試試警察追不追得上你。')),
      group('從哪裡開始', STARTS, 'start'), group('玩法', MODES, 'mode'), group('天氣', WEATHERS, 'weather'), ...(touch ? [] : [group('畫質', QUALITIES, 'quality')]),
      go, help, el('footer', '', '道路、店家與部分建物 © OpenStreetMap contributors，其餘街景為程式生成。店家與捷運出入口的位置為近似值，與各品牌及捷運公司無合作關係。')
    ));
    show('menu');
    go.focus?.({ preventScroll: true });
  }

  function finish() {
    release();
    audio.quiet();
    unlock();
    if (city.mode !== 'day') {
      enter('menu').catch((err) => { if (!dead) fail(err); });
      return;
    }
    panel.textContent = '';
    const s = city.stats;
    const rows = [['完成任務', `${s.jobs} 件`], ['開車騎車', `${(s.driven / 1000).toFixed(1)} 公里`], ['走路', `${Math.round(s.walked)} 公尺`], ['違規', `${s.tickets} 次`], ['被警察攔下', `${s.busted} 次`]];
    const dl = el('dl');
    for (const [k, v] of rows) add(dl, el('dt', '', k), el('dd', '', v));
    const submit = el('button', 'ts-go', '登錄成績', { type: 'button' });
    submit.addEventListener('click', submitScore);
    add(panel, add(el('div', 'ts-result'), el('h1', '', '今天賺到'), el('div', 'sum', cash(city.money)), dl, submit));
    show('result');
    submit.focus?.({ preventScroll: true });
  }

  function submitScore() {
    if (mode !== 'result') return;
    mode = 'done';
    loop.stop();
    const s = city.stats;
    onScoreSubmit(Math.round(city.money), `任務 ${s.jobs} 件｜違規 ${s.tickets} 次｜被攔 ${s.busted} 次`);
  }

  // ==================== 大地圖 ====================
  function openMap() {
    if (mode !== 'play') return;
    unlock();
    release();
    audio.quiet();
    const box = el('div', 'ts-big');
    const c = el('canvas');
    const view = { x: city.player.x, y: city.player.y, scale: 0.5 };
    const draw = () => {
      const r = Math.min(2, window.devicePixelRatio || 1);
      const w = root.clientWidth;
      const h = root.clientHeight;
      c.width = w * r;
      c.height = h * r;
      map.draw(c.getContext('2d'), w, h, view, city, { big: true });
    };
    const zoom = (k) => {
      view.scale = clamp(view.scale * k, 0.06, 1.6);
      draw();
    };
    const nav = el('nav');
    const btn = (text, f) => {
      const b = el('button', '', text, { type: 'button' });
      b.addEventListener('click', f);
      add(nav, b);
    };
    btn('放大', () => zoom(1.6));
    btn('縮小', () => zoom(1 / 1.6));
    if (!city.jobs.job) {
      btn('取消導航', () => {
        city.jobs.route(null);
        draw();
      });
    }
    btn(city.mode === 'day' ? '提早收工' : '結束閒逛', () => {
      closeMap();
      finish();
    });
    btn('回到街上', closeMap);
    c.addEventListener('contextrestored', draw); // 顯示卡重新啟動會清空地圖
    let drag = null;
    c.addEventListener('pointerdown', (e) => {
      capture(c, e.pointerId);
      drag = { x: e.clientX, y: e.clientY, moved: 0 };
    });
    c.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY, moved: drag.moved + Math.abs(dx) + Math.abs(dy) };
      if (drag.moved < 6) return;
      view.x -= dx / view.scale;
      view.y += dy / view.scale;
      draw();
    });
    c.addEventListener('pointerup', (e) => {
      const tap = drag && drag.moved < 6;
      drag = null;
      if (!tap || city.jobs.job) return;
      const r = c.getBoundingClientRect();
      city.jobs.route({ x: view.x + (e.clientX - r.left - r.width / 2) / view.scale, y: view.y - (e.clientY - r.top - r.height / 2) / view.scale });
      draw();
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2);
    }, { passive: false });
    add(box, c, el('p', '', city.jobs.job ? '任務進行中，導航會帶你到目的地' : '點一下地圖設定導航，拖曳可移動'), nav);
    add(root, box);
    big = { box, draw };
    show('map');
    draw();
  }

  function closeMap() {
    big?.box.remove();
    big = null;
    show('play');
  }

  // ==================== 捷運 ====================
  function openMetro(from) {
    if (city.police.stars) {
      onEvent('no-entry');
      return;
    }
    unlock();
    release();
    audio.quiet();
    const { metro } = net.blocks;
    const box = el('div', 'ts-metro', null, { role: 'dialog', 'aria-label': '搭捷運' });
    const codes = (st) => add(el('span', 'codes'), ...st.lines.map((l) => el('i', '', l.code, { style: `--c:${l.color}` })));
    const close = el('button', 'x', '不搭了', { type: 'button' });
    close.addEventListener('click', closeMap);
    const list = el('div', 'list');
    const cheapest = Math.min(...metro.served.filter((s) => s !== from).map((s) => city.fare(from, s).cost));
    if (city.money < cheapest) add(list, el('p', 'poor', `身上有 ${cash(city.money)}，最便宜的車資要 ${cash(cheapest)}。先去街上的光柱接任務賺錢。`));
    for (const line of metro.lines) {
      const stops = metro.served.filter((s) => s.lines.some((l) => l.id === line.id)).sort((a, b) => order(a, line.id) - order(b, line.id));
      if (stops.length < 2) continue;
      const grid = el('div', 'stops');
      for (const st of stops) {
        const { cost, sec } = city.fare(from, st);
        const b = add(el('button', '', null, { type: 'button' }), el('strong', '', st.name), el('small', '', st === from ? '你在這裡' : `${cash(cost)}　${sec} 秒`));
        b.disabled = st === from || city.money < cost;
        b.addEventListener('click', () => ride(st).catch((err) => { if (!dead) fail(err); }));
        add(grid, b);
      }
      add(list, add(el('section', '', null, { style: `--c:${line.color}` }), el('h2', '', line.name), grid));
    }
    add(box, add(el('header'), add(el('div'), el('strong', '', from.title), codes(from)), close), list);
    add(root, box);
    big = { box, draw() {} };
    show('map');
    close.focus?.({ preventScroll: true });
  }
  const order = (st, id) => Number(st.lines.find((l) => l.id === id).code.replace(/\D/g, ''));

  /** 搭到指定車站：先把那一帶的街景準備好再出站 */
  async function ride(st) {
    closeMap();
    if (!city.travel(st.id)) return;
    const seq = enterSeq;
    show('load');
    await stage(`列車開往${st.name}`, 0.1);
    if (dead || seq !== enterSeq) return;
    const arrive = scene.preload(city, (p) => progress(`列車開往${st.name}`, 0.1 + p * 0.9));
    loading = loading.catch(() => {}).then(() => arrive);
    await arrive;
    if (dead || seq !== enterSeq) return;
    show('play');
  }

  // ==================== 事件 ====================
  function onEvent(kind, d) {
    switch (kind) {
      case 'offense':
        hud.toast(`${d.camera ? '科技執法拍到' : ''}${d.label}${d.fine ? `，罰 ${cash(d.fine)}` : ''}`, 'bad');
        audio.play(d.up ? 'star' : 'ticket');
        break;
      case 'radio':
        hud.toast(`警方：${d.text}`, 'cop', 3.2);
        audio.play('radio');
        break;
      case 'ticketed':
        hud.toast(d.cost ? `開單 ${cash(d.cost)}，下次注意` : '警察口頭勸導後放行', 'good', 3.2);
        audio.play('ticket');
        break;
      case 'metro':
        hud.toast(`${d.to.title}到了`, 'big', 2.6);
        hud.toast(`車資 ${cash(d.cost)}，花了 ${d.sec} 秒`, '', 3);
        audio.play('gate');
        break;
      case 'no-entry':
        hud.toast('警察在找你，先甩掉再進站', 'bad');
        break;
      case 'no-fare':
        hud.toast(`車資要 ${cash(d.cost)}，錢不夠`, 'bad');
        break;
      case 'burst':
        hud.toast('壓到釘刺帶，爆胎了！', 'bad big', 3);
        audio.play('burst');
        scene.shake = 1.2;
        break;
      case 'clear':
        hud.toast('甩掉警察了', 'good');
        audio.play('ok');
        break;
      case 'job':
        hud.toast(`${d.conf.title}　酬勞 ${cash(d.reward)}`, 'big', 3);
        hud.toast(d.conf.brief, '', 4);
        audio.play('ok');
        break;
      case 'need-car':
        hud.toast('載客需要四輪車，去開一台過來');
        break;
      case 'job-done':
        hud.toast(`完成！＋${cash(d.total)}`, 'good big', 3.2);
        if (d.tip) hud.toast(d.cut ? `提早送達獎金 ${cash(d.tip)}，碰撞扣 ${cash(d.cut)}` : `含提早送達獎金 ${cash(d.tip)}`, '', 3.2);
        audio.play('cash');
        break;
      case 'job-fail':
        hud.toast(`任務失敗：${d.why}`, 'bad', 3);
        audio.play('fail');
        break;
      case 'crash':
        audio.play('crash', d.force);
        scene.wreckage.crash(d);
        scene.shake = Math.min(1.4, 0.35 + d.force * 0.07);
        break;
      case 'bump':
        audio.play('bump');
        if (d.at) scene.wreckage.thud(d.at);
        scene.shake = Math.min(1, 0.3 + d.force * 0.06);
        break;
      case 'wreck': { // 別台車在撞：越遠越小聲
        const d2 = Math.hypot(d.at.x - city.player.x, d.at.y - city.player.y);
        if (d2 > 90) break;
        audio.play('crash', d.force / (1 + d2 / 14));
        scene.wreckage.crash(d);
        break;
      }
      case 'thud':
        if (Math.hypot(d.at.x - city.player.x, d.at.y - city.player.y) > 60) break;
        audio.play('bump');
        scene.wreckage.thud(d.at);
        break;
      case 'swing':
        audio.play('swing');
        break;
      case 'smack':
        audio.play('smack', d.heavy ? 14 : 5);
        if (d.at) scene.wreckage.pop(d.at, d.heavy);
        scene.shake = Math.max(scene.shake, d.me ? 0.7 : d.heavy ? 0.5 : 0.25);
        break;
      case 'clunk':
        audio.play('clunk');
        scene.wreckage.pop(d.at, false);
        break;
      case 'broken':
        hud.toast('車子拋錨了', 'bad');
        break;
      case 'hurt':
        hud.red = Math.min(1, 0.3 + d.n / 50);
        scene.shake = Math.max(scene.shake, 0.8);
        break;
      case 'hospital':
        hud.clear();
        hud.toast('你在醫院醒來', 'bad big', 3.5);
        if (d.cost) hud.toast(`醫藥費 ${cash(d.cost)}`, '', 3.5);
        break;
      case 'busted':
        hud.clear();
        hud.toast('被警察攔下了', 'bad big', 3.5);
        if (d.cost) hud.toast(`罰款 ${cash(d.cost)}，車輛拖吊`, '', 3.5);
        audio.play('fail');
        break;
      case 'enter':
      case 'exit':
        audio.play('door');
        if (kind === 'enter') hud.toast(d.name, '', 2);
        syncPad();
        break;
      case 'fall':
        syncPad();
        break;
      case 'too-fast':
        hud.toast('先停下來再下車');
        break;
      case 'horn':
        audio.play('horn');
        break;
      case 'talk':
        unlock();
        hud.showTalk(d, (id) => city.answer(id));
        if (d.end) audio.play('ok');
        break;
      case 'talk-end':
        hud.hideTalk();
        break;
      case 'route':
        hud.toast('已設定導航，照綠線走');
        break;
      case 'over':
        audio.play('punch');
        break;
      default:
    }
  }

  // ==================== 每格更新 ====================
  function controls() {
    const x = clamp((keys.right ? 1 : 0) - (keys.left ? 1 : 0) + stick.x, -1, 1);
    const y = clamp((keys.up ? 1 : 0) - (keys.down ? 1 : 0) + stick.y, -1, 1);
    const jump = keys.jump;
    keys.jump = false;
    return {
      fwd: y,
      side: x,
      run: keys.run || Math.hypot(stick.x, stick.y) > 0.92,
      jump,
      gas: Math.max(pad.gas, keys.up ? 1 : 0),
      brake: Math.max(pad.brake, keys.down ? 1 : 0),
      steer: -x,
      hand: keys.hand
    };
  }

  function update(dt) {
    if (mode === 'menu') {
      orbit += dt;
      city.update(dt, {});
      return;
    }
    if (mode !== 'play') return;
    const p = city.player;
    // 開車時一段時間沒轉頭，視線自動回到前方
    idle += dt;
    if (p.car && idle > 1.2) {
      const k = Math.min(1, dt * 3.2 * Math.min(1, Math.abs(p.car.v) / 3));
      p.h = wrap(p.h + wrap(p.car.h - (p.car.kind === 'scooter' ? 0 : p.car.slip * 0.4) - p.h) * k); // 甩尾時看向車子實際前進的方向
      p.pitch = lerp(p.pitch, 0, k);
    }
    city.update(dt, controls());
    if (city.over) {
      finish();
      return;
    }
    onScore(Math.round(city.money));
    audio.update(city, dt);
    hud.update(city, scene, dt);
    if (touch) fitPad();
  }

  let last = 0;
  function render() {
    if (mode === 'map' || mode === 'load' || !city) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    scene.adapt(dt);
    scene.render(city, dt, mode === 'menu' ? { orbit } : null);
  }
  const loop = createGameLoop({ update, render, maxDt: 0.05 });
  // 手機切走再回來或顯示卡重新啟動後，環境反光要重做，不然整條街會變暗
  function relight() {
    if (dead) return;
    scene.relight();
    if (!loop.isRunning() || loop.isPaused()) render();
  }

  function layout() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (!w || !h) return;
    scene?.resize(w, h);
    big?.draw();
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(layout) : null;
  observer?.observe(root);

  // ==================== 輸入 ====================
  function release() {
    for (const k of Object.keys(keys)) keys[k] = false;
    stick.x = stick.y = pad.gas = pad.brake = 0;
  }
  const lock = () => {
    try {
      canvas.requestPointerLock?.()?.catch?.(() => {});
    } catch { /* 不支援時改用拖曳轉頭 */ }
  };
  const unlock = () => {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };
  function turn(dx, dy, k) {
    if (mode !== 'play') return;
    const p = city.player;
    idle = 0;
    p.h = wrap(p.h - dx * k);
    if (p.car) p.h = wrap(p.car.h + clamp(wrap(p.h - p.car.h), -2.5, 2.5));
    p.pitch = clamp(p.pitch - dy * k, -PITCH, PITCH);
  }

  let held = null;
  const onMove = (e) => {
    if (document.pointerLockElement === canvas) turn(e.movementX, e.movementY, 0.0023);
    else if (held?.id === e.pointerId) {
      turn(e.clientX - held.x, e.clientY - held.y, touch ? 0.0062 : 0.004);
      held.x = e.clientX;
      held.y = e.clientY;
    }
  };
  const onDown = (e) => {
    if (mode !== 'play' || held) return;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (e.pointerType === 'mouse' && document.pointerLockElement !== canvas) lock();
  };
  const capture = (node, id) => {
    try {
      node.setPointerCapture?.(id);
    } catch { /* 指標已放開 */ }
  };
  const onUp = (e) => { if (held?.id === e.pointerId) held = null; };
  // 游標鎖定後：左鍵揮拳、右鍵丟東西
  const onButton = (e) => {
    if (mode !== 'play' || document.pointerLockElement !== canvas) return;
    if (e.button === 0) city.brawl.punch();
    else if (e.button === 2) city.brawl.toss();
  };
  canvas.addEventListener('mousedown', onButton);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  const onKey = (e) => {
    const down = e.type === 'keydown';
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.run = down && mode === 'play';
    if (!down || e.repeat) return;
    if (mode === 'map' && e.code === 'KeyM') closeMap();
    else if (mode === 'play') {
      if (e.code === 'KeyF') city.interact();
      else if (e.code === 'KeyE') talkKey();
      else if (e.code === 'KeyH') city.horn();
      else if (e.code === 'KeyQ') city.brawl.punch();
      else if (e.code === 'KeyG') city.brawl.toss();
      else if (e.code === 'KeyM') openMap();
      else if (city.chat && /^Digit[1-9]$/.test(e.code)) {
        const id = hud.pickNth(Number(e.code.slice(5)) - 1);
        if (id) city.answer(id);
      }
    }
  };
  function talkKey() {
    if (!city || mode !== 'play') return;
    if (city.chat) {
      city.endTalk('leave');
      return;
    }
    const gate = !city.reachable() && city.gate();
    if (gate) openMetro(gate.st);
    else city.talk(container.clientHeight > container.clientWidth ? 0.42 : 0.05); // 直向時對話框較高，鏡頭要壓得更低
  }
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', release);

  // 觸控：左側搖桿，右側按鈕
  const knob = el('i');
  const stickBox = add(el('div', 'ts-stick', null, { 'aria-label': '搖桿' }), knob);
  let stickId = null;
  const moveStick = (e) => {
    if (e.pointerId !== stickId) return;
    const r = stickBox.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2 - 14);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2 - 14);
    const L = Math.max(1, Math.hypot(x, y));
    x /= L;
    y /= L;
    stick.x = Math.abs(x) < 0.12 ? 0 : x;
    stick.y = Math.abs(y) < 0.12 ? 0 : -y;
    knob.style.transform = `translate(${x * r.width * 0.3}px,${y * r.width * 0.3}px)`;
  };
  stickBox.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId;
    capture(stickBox, stickId);
    moveStick(e);
  });
  stickBox.addEventListener('pointermove', moveStick);
  for (const k of ['pointerup', 'pointercancel']) {
    stickBox.addEventListener(k, (e) => {
      if (e.pointerId !== stickId) return;
      stickId = null;
      stick.x = stick.y = 0;
      knob.style.transform = '';
    });
  }
  add(padBox, stickBox);
  const padKey = (cls, text, press, up) => {
    const b = el('button', cls, text, { type: 'button' });
    b.addEventListener('pointerdown', (e) => {
      capture(b, e.pointerId);
      b.classList.add('on');
      press();
    });
    for (const k of ['pointerup', 'pointercancel']) {
      b.addEventListener(k, () => {
        b.classList.remove('on');
        up?.();
      });
    }
    add(padBox, b);
    return b;
  };
  const gas = padKey('p-a', '油門', () => { pad.gas = 1; }, () => { pad.gas = 0; });
  const brake = padKey('p-b', '煞車', () => { pad.brake = 1; }, () => { pad.brake = 0; });
  const jump = padKey('p-b', '跳', () => { keys.jump = true; });
  const enterKey = padKey('p-c', '上車', () => city?.interact());
  const horn = padKey('p-d', '喇叭', () => city?.horn());
  const talkPad = padKey('p-e', '交談', talkKey);
  const punchPad = padKey('p-a', '揮拳', () => city?.brawl.punch());
  const tossPad = padKey('p-f', '丟', () => city?.brawl.toss());
  const drift = padKey('p-h', '手煞', () => { keys.hand = true; }, () => { keys.hand = false; });
  let padMode = '';
  function syncPad() {
    padMode = '';
    pad.gas = pad.brake = 0;
    keys.hand = false;
    fitPad();
  }
  /** 只留用得到的按鈕：上車、交談走近才出現，對話時全部收起 */
  function fitPad() {
    const next = city?.chat ? 'chat' : city?.player.car ? 'drive' : hud?.near ? 'enter' : hud?.gate ? 'metro' : hud?.talkable ? 'talk' : 'walk';
    if (next === padMode) return;
    padMode = next;
    const on = { drive: [gas, brake, horn, enterKey, drift], enter: [jump, punchPad, tossPad, enterKey], talk: [jump, punchPad, tossPad, talkPad], metro: [jump, punchPad, tossPad, talkPad], walk: [jump, punchPad, tossPad], chat: [] }[next];
    for (const b of [gas, brake, jump, enterKey, horn, talkPad, punchPad, tossPad, drift]) {
      b.hidden = !on.includes(b);
      if (b.hidden) b.classList?.remove('on');
    }
    stickBox.hidden = next === 'chat';
    enterKey.textContent = next === 'drive' ? '下車' : '上車';
    talkPad.textContent = next === 'metro' ? '捷運' : '交談';
  }
  syncPad();
  const mapKey = add(el('button', '', '', { type: 'button', 'aria-label': '開大地圖' }), el('span', '', touch ? '地圖' : '地圖 M'));
  mapKey.addEventListener('click', openMap);
  if (!touch) add(tools, mapKey); // 觸控版改成點小地圖

  return {
    start() {
      root.classList?.remove('paused');
      hubPaused = false;
      if (!scene || !hud) boot();
      else enter('menu').catch(fail);
    },
    pause() {
      hubPaused = true;
      root.classList?.add('paused');
      release();
      unlock();
      loop.pause();
      audio.stop();
    },
    resume() {
      hubPaused = false;
      root.classList?.remove('paused');
      if (mode === 'play' || mode === 'map') audio.start();
      loop.resume();
    },
    destroy() {
      dead = true;
      unlock();
      loop.stop();
      audio.destroy();
      observer?.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', release);
      scene?.destroy();
      root.remove();
    },
    handleInput(action, pressed) {
      if (mode === 'menu' || mode === 'result') {
        // 大廳會攔截 Enter 與空白鍵，這裡替目前聚焦的按鈕補上點擊
        const a = document.activeElement;
        if (action === 'action' && pressed && a?.tagName === 'BUTTON' && root.contains(a)) a.click();
        return;
      }
      if (mode !== 'play') return;
      if (action === 'action') {
        if (city.player.car) keys.hand = pressed;
        else {
          keys.hand = false;
          if (pressed) keys.jump = true;
        }
      } else if (action in keys) keys[action] = pressed;
    }
  };
}
