import { createGameLoop } from '../_shared/loop.js';
import { CAMERAS } from './config.js';
import { loadTrack, trackMeta } from './tracks/index.js';
import { readSave, writeSave, noteBest, bestKey, lapsFor } from './save.js';
import { Quality } from './race/quality.js';
import { RaceAudio } from './audio/audio.js';
import { CSS } from './components/style.js';
import { el, add, button } from './components/dom.js';
import { widen } from './components/stage.js';
import { Garage } from './components/garage.js';
import { TrackSelect } from './components/select.js';
import { Hud } from './components/hud.js';
import { TouchPad } from './components/touch.js';
import { resultPanel } from './components/result.js';

/**
 * 台灣疾速：環島競飆 — 用真實台灣道路當賽道的 3D 賽車。
 * 這裡只負責流程：載入 → 車庫 → 選賽道 → 比賽 → 成績。
 * 路形 © OpenStreetMap 貢獻者（ODbL）；車輛、場景、貼圖與音效全部由程式產生。
 */
const KEYS = [['W', '油門'], ['S', '煞車／倒車'], ['A D', '轉彎'], ['E', '甩尾'], ['Shift', '噴射']];
const HINTS = ['「1」出現之後再踩油門，起步最快', '甩尾會累積氮氣，出彎時再噴', '緊跟在前車後面會吃到尾流', '路肩的黃色箭頭越密，彎越急'];

export function createTaiwanRacerGame(context) {
  const { container, onScore, onScoreSubmit } = context;
  const save = readSave();
  const touch = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const audio = new RaceAudio();

  let dead = false;
  let mode = 'load'; // load → garage ⇄ select → race → result → sent
  let hubPaused = false;
  let booting = false;
  let gl = null;
  let kit = null; // 延遲載入的 3D 模組
  let room = null; // 車庫展示間
  let view = null; // 目前賽道的 3D 場景
  let viewKey = '';
  let race = null;
  let hud = null;
  let pad = null;
  let panel = null; // 目前蓋在畫面上的介面
  let ready = null;
  let quality = null;
  let seq = 0;
  let runs = 0;
  let after = 0;
  let result = null;
  const keys = { up: false, down: false, left: false, right: false, action: false, shift: false, hand: false };
  const finger = { steer: 0, gas: 0, brake: 0, nitro: false, hand: false };
  const input = { gas: 0, brake: 0, steer: 0, hand: false, nitro: false };

  const root = el('div', `tr${touch ? ' touch' : ''}`);
  let canvas = el('canvas', 'tr-view');
  const load = el('div', 'tr-load', null, { role: 'status' });
  const loadTitle = el('strong', '', '台灣疾速：環島競飆');
  const loadText = el('span', '', '正在打開車庫');
  const loadBar = el('i');
  const bar = add(el('div', 'bar'), loadBar);
  add(load, loadTitle, bar, loadText);
  add(root, el('style', '', CSS), canvas, load);
  add(container, root);
  const narrow = widen(container);

  // ==================== 載入 ====================
  const progress = (p, text) => {
    loadBar.style.setProperty('--p', p);
    if (text) loadText.textContent = text;
  };
  const breathe = () => new Promise((r) => { setTimeout(r, 16); });
  const curtain = (title, text) => {
    load.textContent = '';
    loadTitle.textContent = title;
    add(load, loadTitle, bar, loadText);
    progress(0, text);
    load.hidden = false;
  };

  function fail(err, retry) {
    console.error('[taiwan-racer]', err);
    if (dead) return;
    load.textContent = '';
    add(load, el('strong', '', '沒辦法開始比賽'), el('span', '', err.message || '載入失敗，請重新整理後再試。'), button('tr-go', '再試一次', retry));
    load.hidden = false;
  }

  async function boot() {
    if (booting) return;
    booting = true;
    curtain('台灣疾速：環島競飆', '正在打開車庫');
    try {
      const [THREE, { Showroom }, { RaceView }, { Race }, { disposeTextures }, { disposeCarParts }] = await Promise.all([
        import('../../vendor/three.module.min.js'), import('./components/showroom.js'), import('./race/view.js'),
        import('./race/race.js'), import('./world/textures.js'), import('./vehicles/view.js')
      ]);
      if (dead) return;
      kit = {
        THREE, Showroom, RaceView, Race,
        release() {
          disposeTextures();
          disposeCarParts();
        }
      };
      progress(0.4, '正在組裝車輛');
      await breathe();
      if (dead) return;
      tune();
      openRoom();
      progress(0.85);
      await breathe();
      if (dead) return;
      openGarage();
      loop.start();
      if (hubPaused) loop.pause();
    } catch (err) {
      fail(err, boot);
    } finally {
      booting = false;
    }
  }

  /** 依畫質設定決定精細度；換了等級，場景與展示間都要重做 */
  function tune() {
    const next = new Quality({ mode: save.quality, touch, dpr: window.devicePixelRatio });
    if (!gl || next.lite !== quality.lite) openCanvas(next.lite);
    quality = next;
  }

  /** 省電模式直接畫到螢幕，需要瀏覽器的反鋸齒；其他模式由後製處理，關掉才不會白做一次 */
  function openCanvas(lite) {
    if (gl) {
      closeScene();
      const fresh = el('canvas', 'tr-view');
      root.insertBefore(fresh, canvas);
      canvas.remove();
      canvas = fresh;
    }
    try {
      gl = new kit.THREE.WebGLRenderer({ canvas, antialias: lite, powerPreference: 'high-performance' });
    } catch {
      throw new Error('這個瀏覽器無法啟用 3D 繪圖，請更新瀏覽器或開啟硬體加速。');
    }
    gl.shadowMap.enabled = true;
    gl.debug.checkShaderErrors = false; // 檢查會讓瀏覽器停下來等編譯
    canvas.addEventListener('webglcontextrestored', relight); // 排在 three.js 自己的復原之後
    canvas.addEventListener('pointerdown', onDown);
  }

  /** 釋放目前畫布上的所有 3D 資源 */
  function closeScene() {
    closeView();
    room?.dispose();
    room = null;
    kit?.release();
    if (!gl) return;
    gl.dispose();
    gl.forceContextLoss();
    gl = null;
  }

  function openRoom() {
    room ??= new kit.Showroom(gl, { lite: quality.lite });
    room.set(save.setup);
    layout();
  }

  function closeView() {
    view?.dispose();
    view = null;
    viewKey = '';
  }

  // ==================== 畫面切換 ====================
  function clearPanel() {
    for (const p of [panel, hud?.el, pad?.el, ready]) p?.remove();
    panel = hud = pad = ready = null;
  }

  function openGarage() {
    seq++;
    clearPanel();
    audio.quiet();
    race = null;
    result = null;
    onScore(0);
    tune();
    openRoom();
    const garage = new Garage({
      setup: save.setup,
      onChange(setup) {
        save.setup = setup;
        writeSave(save);
        room.set(setup);
      },
      onLook: (name) => room.look(name),
      onNext: openSelect,
      onTick: tick
    });
    room.look('car');
    panel = garage.el;
    root.insertBefore(panel, load);
    mode = 'garage';
    load.hidden = true;
    layout();
    garage.next.focus?.({ preventScroll: true });
  }

  function openSelect() {
    tick('tab');
    clearPanel();
    const select = new TrackSelect({ save, load: loadTrack, onChange: () => writeSave(save), onBack: openGarage, onGo: () => prepare(true), onTick: tick });
    panel = select.el;
    root.insertBefore(panel, load);
    mode = 'select';
    select.go.focus?.({ preventScroll: true });
  }

  /** 準備場景與車輛，停在點火畫面 */
  async function prepare(fresh = false) {
    const my = ++seq;
    const stale = () => dead || my !== seq;
    const meta = trackMeta(save.track);
    const wet = save.wet ?? meta.wet;
    if (fresh) audio.start();
    mode = 'load';
    curtain(meta.title, '正在鋪設賽道');
    clearPanel();
    audio.quiet();
    await breathe();
    if (stale()) return;
    try {
      const track = await loadTrack(meta.id);
      if (stale()) return;
      tune();
      const key = `${meta.id}-${wet}-${quality.lite}-${quality.mode === 'high'}`;
      if (viewKey !== key) {
        closeView();
        const next = new kit.RaceView(gl, track, { lite: quality.lite, wet, detail: quality.mode === 'high' ? 1 : undefined });
        await next.build((p) => progress(0.05 + p * 0.8, p > 0.6 ? '正在種樹、架路燈' : '正在鋪設賽道'));
        if (stale()) {
          next.dispose();
          return;
        }
        view = next;
        viewKey = key;
      }
      progress(0.88, '對手正在就位');
      await breathe();
      if (stale()) return;
      const scene = view;
      race = new kit.Race({ track, setup: save.setup, level: save.level, wet, rubber: save.rubber, laps: lapsFor(save), seed: (Date.now() & 0xffffff) + runs++, emit: (type, e) => onEvent(type, e, scene) });
      result = null;
      view.enter(race);
      mode = 'race';
      layout();
      await view.warm();
      if (stale()) return;
      // 先把三種視角各畫一次，比賽中切換才不會頓
      for (const c of CAMERAS) {
        view.setMode(c.id);
        view.render(0.001, { gear: 'N' });
        await breathe();
        if (stale()) return;
      }
      view.setMode(save.camera);
      hud = new Hud({ race, touch, onCamera: nextCamera, onRespawn: () => race?.respawn(), onHome: openGarage, onBrake: (on) => { finger.brake = on ? 1 : 0; } });
      hud.setCamera(save.camera);
      root.insertBefore(hud.el, load);
      if (touch) {
        pad = new TouchPad(finger);
        root.insertBefore(pad.el, load);
      }
      audio.enter(race);
      openReady();
      release();
      onScore(0);
      load.hidden = true;
      if (!loop.isRunning()) loop.start();
      if (hubPaused) loop.pause();
    } catch (err) {
      if (!stale()) fail(err, () => prepare(true));
    }
  }

  function openReady() {
    root.classList.add('calm');
    ready = el('div', 'tr-ready');
    const go = button('tr-ignite', '', ignite, { 'aria-label': '發動引擎' });
    add(go, el('small', '', 'ENGINE'), el('strong', '', 'START'), el('span', '', '發動引擎'));
    const guide = touch ? null : add(el('div', 'tr-keys'), ...KEYS.map(([key, name]) => add(el('span'), el('kbd', '', key), el('b', '', name))));
    add(ready, el('p', '', HINTS[runs % HINTS.length]), guide, go, add(el('nav'), button('tr-back', '換車', openGarage), button('tr-back', '換賽道', openSelect)));
    root.insertBefore(ready, load);
    go.focus?.({ preventScroll: true });
  }

  function ignite() {
    if (!race || race.phase !== 'ready') return;
    audio.start();
    if (!audio.engine) audio.enter(race);
    ready.remove();
    ready = null;
    root.classList.remove('calm');
    release();
    race.ignite();
  }

  function finish(e) {
    result = e;
    after = 3.1;
    result.car = race.player.spec.car.name;
    result.record = noteBest(save, bestKey(race.track.id, race.laps), result);
    writeSave(save);
    onScore(result.score);
    release();
    hud.shout(e.place === 1 ? '冠軍！' : `第 ${e.place} 名`, 'word');
  }

  function openResult() {
    mode = 'result';
    clearPanel();
    // 對手可能在這幾秒內陸續衝線，成績單以最新的為準
    const rows = race.result().rows;
    const sheet = resultPanel({ race, result: { ...result, rows }, record: result.record, onSubmit: submit, onAgain: () => prepare(), onGarage: openGarage });
    panel = sheet.el;
    root.insertBefore(panel, load);
    sheet.submit.focus?.({ preventScroll: true });
  }

  function submit() {
    if (mode !== 'result') return;
    mode = 'sent';
    audio.quiet();
    loop.stop();
    onScoreSubmit(result.score, `${race.track.meta.title}${race.laps > 1 ? ` ${race.laps} 圈` : ''}｜${race.level.title}｜第 ${result.place} 名｜${Math.floor(result.time / 60)} 分 ${(result.time % 60).toFixed(2)} 秒`);
  }

  // ==================== 事件 ====================
  const tick = (name) => {
    audio.start();
    audio.play(name);
  };

  function onEvent(type, e, scene) {
    if (dead || scene !== view) return;
    scene.event(type, e);
    if (!hud) return;
    const p = race.player;
    switch (type) {
      case 'ignite':
        audio.play('ignite');
        break;
      case 'count':
        hud.shout(String(e));
        audio.play('count');
        break;
      case 'go':
        hud.shout('GO', 'go');
        setTimeout(() => { if (race?.phase === 'run') hud?.shout(''); }, 900);
        audio.play('go');
        if (e === 'perfect') {
          hud.say('完美起步！', 'good');
          audio.play('perfect');
        } else if (e === 'good') hud.say('起步不錯', 'good');
        else if (e === 'early') hud.say('太早踩油門，輪胎空轉', 'bad');
        break;
      case 'lap':
        if (e.car === p) {
          hud.say(e.lap === race.laps - 1 ? '最後一圈！' : `第 ${e.lap} 圈 ${e.time.toFixed(2)} 秒`, 'good', 2.6);
          audio.play('lap');
        }
        break;
      case 'wall':
        if (e.car === p) audio.play('wall', e.force);
        break;
      case 'bump':
        if (e.a === p || e.b === p) audio.play('bump', e.force);
        break;
      case 'finish':
        audio.play('finish');
        finish(e);
        break;
      default:
    }
  }

  function nextCamera() {
    if (mode !== 'race' || !race || race.phase === 'ready') return;
    save.camera = CAMERAS[(CAMERAS.findIndex((c) => c.id === save.camera) + 1) % CAMERAS.length].id;
    writeSave(save);
    view.setMode(save.camera);
    hud.setCamera(save.camera);
  }

  // ==================== 每格更新 ====================
  let gearWas = 1;
  let boostWas = false;
  function drive() {
    input.nitro = keys.action || keys.shift || finger.nitro;
    input.hand = keys.hand || finger.hand;
    // 觸控時一根拇指按不了兩個踏板，所以噴射與甩尾會自動帶油門
    input.gas = Math.max(keys.up ? 1 : 0, finger.gas, finger.nitro || finger.hand ? 1 : 0);
    input.brake = Math.max(keys.down ? 1 : 0, finger.brake);
    input.steer = finger.steer || (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  }

  function update(dt) {
    if (!race || (mode !== 'race' && mode !== 'result')) return;
    drive();
    const p = race.player;
    race.update(dt, input);
    if (p.gear !== gearWas) {
      if (p.gear > gearWas && race.phase === 'run' && p.gasOn > 0.5) audio.play('shift');
      gearWas = p.gear;
    }
    if (p.boosting !== boostWas) {
      audio.play(p.boosting ? 'boost' : 'vent');
      boostWas = p.boosting;
    }
    audio.lit = race.phase !== 'ready';
    audio.update(race, { tunnel: view.tunnel, inside: save.camera === 'cockpit', yaw: p.heading }, dt);
    hud?.update(dt);
    if (mode === 'race' && race.phase === 'done') {
      after -= dt;
      if (after <= 0) openResult();
    }
  }

  let last = 0;
  function render() {
    if (!gl || load.hidden === false) return;
    const now = performance.now();
    const real = (now - last) / 1000;
    last = now;
    const dt = Math.min(0.05, Math.max(0.001, real));
    if (mode === 'garage') room.render(dt);
    else if ((mode === 'race' || mode === 'result' || mode === 'sent') && race) {
      const p = race.player;
      view.render(dt, { gear: race.phase === 'ready' || race.phase === 'count' ? 'N' : p.reverse ? 'R' : String(p.gear) });
    } else return;
    if (quality.feel(real)) layout();
  }
  const loop = createGameLoop({ update, render, maxDt: 0.05 });

  /** 手機切走再回來或顯示卡重新啟動後，天空與反光要重畫 */
  function relight() {
    if (dead) return;
    room?.relight();
    view?.restore();
    if (!loop.isRunning() || loop.isPaused()) render();
  }

  function layout() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (!w || !h || !quality) return;
    const r = quality.ratio(w, h);
    if (mode === 'race' || mode === 'result' || mode === 'sent') view?.resize(w, h, r, quality.samples, quality.sparse);
    else if (room) {
      room.resize(w, h, r);
      // 展示間把車放在介面沒擋住的地方
      if (w > 760) room.frame(0, 0.06, 1 - (w > 1080 ? 352 : 312) / w, 1 - Math.min(0.32, 170 / h));
      else room.frame(0, 60 / h, 1, 1 - 400 / h);
    }
    if (loop.isPaused()) render();
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(layout) : null;
  observer?.observe(root);

  // ==================== 輸入 ====================
  function release() {
    for (const k of Object.keys(keys)) keys[k] = false;
    finger.brake = 0;
    pad?.release();
  }
  const onKey = (e) => {
    if (mode !== 'race' || hubPaused) return;
    const down = e.type === 'keydown';
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = down;
    else if (e.code === 'KeyE') keys.hand = down;
    else if (down && !e.repeat) {
      if (e.code === 'KeyC') nextCamera();
      else if (e.code === 'KeyR') race?.respawn();
    }
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', release);

  // 車庫：拖曳轉車
  let held = null;
  const onDown = (e) => {
    if (mode === 'garage' && !held) held = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onMove = (e) => {
    if (held?.id !== e.pointerId) return;
    if (mode === 'garage') room.drag(e.clientX - held.x, e.clientY - held.y);
    held.x = e.clientX;
    held.y = e.clientY;
  };
  const onUp = (e) => {
    if (held?.id === e.pointerId) held = null;
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  return {
    start() {
      hubPaused = false;
      if (!room) boot();
      else if (race || mode === 'sent') prepare(); // 重新開始：同一條路、同一台車再來一次
      else if (mode === 'load') prepare(); // 載入途中按重新開始
      else openGarage();
    },
    pause() {
      hubPaused = true;
      release();
      loop.pause();
      audio.stop();
    },
    resume() {
      hubPaused = false;
      last = performance.now();
      if (mode === 'race' || mode === 'result') audio.start();
      loop.resume();
    },
    /** 回到遊戲主頁（車庫） */
    home() {
      hubPaused = false;
      if (!room) return void boot();
      last = performance.now();
      openGarage();
      if (!loop.isRunning()) loop.start();
      else if (loop.isPaused()) loop.resume();
    },
    destroy() {
      dead = true;
      seq++;
      loop.stop();
      audio.destroy();
      observer?.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', release);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      closeScene();
      narrow();
      root.remove();
    },
    handleInput(action, pressed) {
      if (action === 'action' && (mode !== 'race' || race?.phase === 'ready')) {
        // 大廳會攔下 Enter 與空白鍵，選單裡替目前聚焦的按鈕補上點擊
        const a = /** @type {HTMLElement} */ (document.activeElement);
        if (pressed && a?.tagName === 'BUTTON' && root.contains(a)) a.click();
        return;
      }
      if (mode === 'race' && action in keys) keys[action] = pressed;
    }
  };
}
