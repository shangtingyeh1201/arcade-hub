import { fitCanvasToContainer } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createPlainInk } from './ink.js';
import { createServe, MOUTH, R0, V0 } from './sim.js';
import { createView, FLAVORS } from './view.js';

/**
 * 擠冰淇淋大師 (Soft-Serve)
 * - 機器固定不動，手指就是拿著甜筒的手：按住畫圈，霜淇淋一圈圈疊上去，放開就停
 * - 物理在 sim.js（流量、重量、重心、晃動、倒塌），3D 畫面在 view.js
 * - 一局 3 支，分數 = 高度（公釐）× 漂亮（0～100），取最好的一支
 */
export function createSoftServeGame(context) {
  const { container, onScore, onGameOver } = context;

  const TRIES = 3;
  const REACH = 30; // 手指移動幾點 = 甜筒移動 1 公分
  const STEP = 1 / 120;
  const WAIT = 3; // 放開後幾秒自動完成
  const PARTS = [
    ['round', '圓潤'],
    ['even', '整齊'],
    ['straight', '挺直'],
    ['shape', '收尖']
  ];
  const TUNE = [523, 587, 659, 784, 880, 1047, 1175, 1319];

  // 手機畫面比較長，就把畫面也拉長，塔才放得下
  const WIDTH = 360;
  const boxW = container.clientWidth || 360;
  const boxH = container.clientHeight || 560;
  const HEIGHT = Math.round(Math.max(540, Math.min(720, (WIDTH * boxH) / boxW)));
  const NOZZLE_Y = HEIGHT > 600 ? 136 : 118;

  // 冰淇淋和文字畫在同一張畫布；不支援 WebGL 的裝置改用平面畫法
  let scene = document.createElement('canvas');
  const view = createView(scene, WIDTH, HEIGHT);
  if (!view) scene = document.createElement('canvas');
  const ctx = view ? null : scene.getContext('2d');
  const ui = view ? view.ink : createPlainInk(ctx, WIDTH, HEIGHT);
  const { pill, dot, half, line, ring, text, outlined } = ui;
  scene.style.touchAction = 'none';
  const shown = Math.min(boxW, (boxH / HEIGHT) * WIDTH) / WIDTH;
  const dots = shown * ((typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  let detail = Math.min(2.2, Math.max(1.5, dots));
  sizeScene();
  container.appendChild(scene);

  const fit = () => fitCanvasToContainer(scene, container);
  fit();
  let watcher = null;
  if (typeof ResizeObserver !== 'undefined') {
    watcher = new ResizeObserver(fit);
    watcher.observe(container);
  }
  window.addEventListener('resize', fit);

  function sizeScene() {
    scene.width = Math.round(WIDTH * detail);
    scene.height = Math.round(HEIGHT * detail);
  }

  let serve = createServe();
  let phase = 'ready'; // ready 選口味 → squeeze 擠 → finish 收尾 → result 看成品
  let phaseT = 0;
  let round = 1;
  let flavor = 0;
  let results = [];
  let best = 0;
  let result = null;
  let hand = null;
  let starting = 0;
  let idle = 0;
  let spare = 0;
  let clock = 0;
  let hum = 0;
  let coach = { str: '', t: 0, bad: false };
  let pacer = 0;
  let spin = 0;
  let keySide = 1; // 鍵盤目前往哪邊繞
  let shakeX = 0;
  let shakeZ = 0;
  let trail = [];
  let drops = [];
  let bits = [];
  let tuned = 0;
  let frames = 0;
  let frameTime = 0;
  let lastFrame = 0;
  let slowMean = 0;
  let fine = 0;
  let aimX = 0;
  let aimZ = 0;
  const keys = { left: 0, right: 0, up: 0, down: 0, action: 0 };
  const cam = { at: [0, -6, 0], far: 40, up: 0.3, turn: 0, fov: 0.49 };
  const look = { flavor: 0, cam, glow: 0, lift: 0, drops };
  const spot = { x: 0, y: 0, z: 0 };

  // 選口味的時候，一格準備一個等一下會用到的字
  const digits = '0123456789.,';
  const chores = [
    ['倒掉了…', 20, '900'],
    ['最高', 13, '900', true],
    ['倒了！', 54, '900', true],
    ...['職人等級！', '好漂亮！', '很不錯喔', '有點歪，也很可愛', '再轉穩一點'].map((t) => [t, 20, '900']),
    ...['看最後成績', '擠第 2 支', '擠第 3 支'].map((t) => [t, 18, '900']),
    ...['高度', '漂亮', '公分', '分'].map((t) => [t, 14]),
    ...PARTS.map((p) => [p[1], 13]),
    ['本局最高', 14, '900'],
    ['完成這支', 21, '900'],
    ['再按住就能繼續擠', 16, '900', true],
    ...['快歪倒了！放開，或往另一邊補', '快擠完了，圈慢慢縮小收尖', '轉快一點，不然會擠成一坨', '慢一點，會被拉細', '滴出去了！'].map((t) => [t, 16, '900']),
    [digits, 29, '900'],
    [digits, 18, '900'],
    [digits, 14],
    [digits, 13],
    ['公分', 14, '900', true],
    [digits, 34, '900', true]
  ];

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const near = (dt, tau) => 1 - Math.exp(-dt / tau);

  function newCone() {
    serve = createServe();
    phase = 'ready';
    phaseT = 0;
    result = null;
    hand = null;
    starting = 0;
    idle = 0;
    spare = 0;
    trail = [];
    drops = look.drops = [];
    bits = [];
    aimX = 0;
    aimZ = 0;
    coach = { str: '', t: 0, bad: false };
  }

  function resetGame() {
    round = 1;
    results = [];
    best = 0;
    newCone();
    look.lift = 0;
    look.glow = 0;
    cam.turn = 0;
    steer(1, true);
    onScore(0);
  }

  function finish() {
    if (phase !== 'squeeze') return;
    hand = null;
    serve.release();
    phase = 'finish';
    phaseT = 0;
  }

  function showResult() {
    serve.freeze();
    result = serve.judge();
    result.toppled = serve.toppled;
    results.push(result);
    const record = result.score > best;
    best = Math.max(best, result.score);
    result.record = record && results.length > 1;
    onScore(best);
    phase = 'result';
    phaseT = 0;
    if (!result.toppled && result.beauty >= 80) {
      sfx.win();
      for (let i = 0; i < 46; i++) {
        bits.push({ x: 180 + (Math.random() - 0.5) * 120, y: 210, vx: (Math.random() - 0.5) * 330, vy: -120 - Math.random() * 300, a: Math.random() * 6, c: ['#ff6b81', '#ffd23f', '#5fd38d', '#6fc3ff', '#c79bff'][i % 5], life: 2.4 });
      }
    } else if (!result.toppled) sfx.powerup();
  }

  function next() {
    if (phase !== 'result' || phaseT < 0.9) return;
    if (phaseT < 2.2) {
      phaseT = 2.2; // 先把分數跑完
      return;
    }
    if (round < TRIES) {
      round++;
      sfx.blip();
      newCone();
      return;
    }
    loop.stop();
    const top = results.reduce((a, b) => (b.score > a.score ? b : a));
    onGameOver(top.score, `最好的一支：高 ${top.height.toFixed(1)} 公分 · 漂亮 ${top.beauty} 分`);
  }

  // ==================== 手 ====================
  function grab(x, y, id) {
    const first = phase === 'ready';
    if (first) {
      // 手指一按下就在圈的下緣，順著圈走就好
      aimX = 0;
      aimZ = 1.8;
      phase = 'squeeze';
      phaseT = 0;
      starting = 0.17;
      spin = Math.PI / 2;
      pacer = spin;
    } else if (!serve.empty) serve.press();
    hand = { id, x: x - aimX * REACH, y: y - aimZ * REACH };
    serve.aim(aimX, aimZ);
    idle = 0;
  }

  function drag(x, y) {
    aimX = (x - hand.x) / REACH;
    aimZ = (y - hand.y) / REACH;
    const d = Math.hypot(aimX, aimZ);
    if (d > 3.2) {
      aimX *= 3.2 / d;
      aimZ *= 3.2 / d;
    }
    serve.aim(aimX, aimZ);
    trail.push({ x, y, t: clock });
    if (trail.length > 46) trail.shift();
  }

  function letGo() {
    hand = null;
    starting = 0;
    serve.release();
    idle = 0;
  }

  /** 這一刻建議的圈有多大：從甜筒口開始，慢慢縮小，最後收尖 */
  function guide() {
    const used = 1 - serve.left;
    const r = 1.85 - 1.25 * used ** 1.15;
    return used > 0.92 ? r * Math.max(0.3, 1 - (used - 0.92) * 8) : r;
  }

  function say(str, bad = false) {
    if (coach.str === str) {
      coach.t = 0.7;
      return;
    }
    if (coach.t > 0 && !bad) return;
    coach = { str, t: 0.9, bad };
  }

  function update(dt) {
    if (dt <= 0) return;
    clock += dt;
    phaseT += dt;
    purr(dt);
    tune();
    if (phase === 'ready' && chores.length) ui.warm(...chores.pop());

    if (phase === 'squeeze') {
      if (keys.left || keys.right || keys.up || keys.down) {
        // 鍵盤：輪流按上下左右，甜筒就沿著建議的圈繞過去
        const r = guide();
        const x = keys.right - keys.left;
        const z = keys.down - keys.up;
        if (x || z) {
          const from = Math.atan2(aimZ, aimX);
          let turn = Math.atan2(z, x) - from;
          turn -= 6.28318530718 * Math.round(turn / 6.28318530718);
          if (Math.abs(turn) > 2.7) turn = Math.abs(turn) * keySide; // 正對面：順著原本的方向繞
          else if (Math.abs(turn) > 0.05) keySide = Math.sign(turn);
          const most = (1.3 * V0 * dt) / Math.max(0.5, r);
          const to = from + clamp(turn * near(dt, 0.09), -most, most);
          const size = Math.hypot(aimX, aimZ);
          const reach = size + (r - size) * near(dt, 0.15);
          aimX = Math.cos(to) * reach;
          aimZ = Math.sin(to) * reach;
          // 手會有一點點抖，和用手指的人比才公平
          shakeX += (Math.random() - 0.5) * 0.62 * Math.sqrt(dt) - shakeX * dt * 1.2;
          shakeZ += (Math.random() - 0.5) * 0.62 * Math.sqrt(dt) - shakeZ * dt * 1.2;
          serve.aim(aimX + shakeX, aimZ + shakeZ);
        }
      }
      if (starting > 0 && (starting -= dt) <= 0) serve.press();
      const height = serve.height;
      if (serve.empty && !serve.toppled) finish();
      else if (!hand && !keys.action && starting <= 0) {
        idle += dt;
        if (height > 1.6 && idle > WAIT) finish();
      }
      if (serve.pouring) advise(dt);
    } else if (phase === 'finish') {
      if (phaseT > (serve.toppled ? 1.5 : 0.45)) showResult();
    } else if (phase === 'result') {
      if (round === TRIES && phaseT > 12) next();
    }

    spare = Math.min(0.05, spare + dt);
    while (spare >= STEP) {
      spare -= STEP;
      serve.step(STEP);
    }
    hear();

    coach.t = Math.max(0, coach.t - dt);
    for (const d of drops) {
      d.vy -= 700 * dt;
      d.y += d.vy * dt;
    }
    drops = look.drops = drops.filter((d) => d.y > -60);
    for (const b of bits) {
      b.vy += 520 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += 6 * dt;
      b.life -= dt;
    }
    bits = bits.filter((b) => b.life > 0);
    const over = phase === 'result' ? 1 : 0;
    look.lift += (over - look.lift) * near(dt, over ? 0.3 : 0.12);
    look.glow += (over - look.glow) * near(dt, 0.4);
    look.flavor = flavor;
    steer(dt);
  }

  function advise(dt) {
    const finger = Math.atan2(aimZ, aimX);
    let turn = finger - spin;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    spin = finger;
    const way = turn < -0.001 ? -1 : 1;
    // 小圓點用剛好的速度帶著手指轉
    pacer += (way * V0 * dt) / Math.max(0.5, guide());
    let lead = pacer - finger;
    while (lead > Math.PI) lead -= Math.PI * 2;
    while (lead < -Math.PI) lead += Math.PI * 2;
    pacer = finger + way * clamp(lead * way, 0.35, 1.5);

    if (serve.lean > 0.17) say('快歪倒了！放開，或往另一邊補', true);
    else if (serve.time < 1.2) return;
    else if (serve.left < 0.16) say('快擠完了，圈慢慢縮小收尖');
    else if (serve.pace < (guide() > 1 ? 0.5 : 0.15)) say('轉快一點，不然會擠成一坨'); // 塔頂繞小圈本來就慢
    else if (serve.pace > 1.75) say('慢一點，會被拉細');
  }

  function hear() {
    for (const e of serve.events) {
      if (e === 'turn') sfx.note(TUNE[Math.floor(serve.turns) % TUNE.length], 0.14, 0.05);
      else if (e === 'break') sfx.hit();
      else if (e === 'drip') {
        sfx.tick();
        const n = Math.max(0, serve.count - 4);
        serve.place(serve.node.x[n], serve.node.y[n], serve.node.z[n], spot);
        drops.push({ x: serve.cone.x + spot.x, y: serve.cone.y + spot.y, z: serve.cone.z + spot.z, r: 0.8, vy: 0 });
        say('滴出去了！', true);
      } else if (e === 'topple') {
        hand = null;
        phase = 'finish';
        phaseT = 0;
        coach.t = 0;
        sfx.hurt();
        sfx.explode();
      }
    }
    serve.events.length = 0;
  }

  /** 機器運轉的低鳴 */
  function purr(dt) {
    hum -= dt;
    if (hum > 0 || !serve.pouring) return;
    hum = 0.1;
    sfx.note(196 + Math.random() * 6, 0.13, 0.016);
  }

  /** 手機跑不動時畫粗一點；如果沒有比較快（例如省電模式本來就只有一半速度），就改回來 */
  function tune() {
    const now = performance.now();
    const took = Math.min(200, now - (lastFrame || now));
    lastFrame = now;
    if (tuned > 1 || phase !== 'squeeze') return;
    frames++;
    frameTime += took;
    if (frames < 100) return;
    const mean = frameTime / frames;
    frames = frameTime = 0;
    if (!tuned && mean > 24 && detail > 1.4) {
      tuned = 1;
      slowMean = mean;
      fine = detail;
      detail = 1.4;
      sizeScene();
    } else if (tuned) {
      tuned = 2;
      if (mean > slowMean * 0.85) {
        detail = fine;
        sizeScene();
      }
    }
  }

  /** 鏡頭：擠的時候看著出口，塔變高就慢慢拉遠；完成後繞著成品轉 */
  function steer(dt, snap = false) {
    const show = phase === 'result';
    const h = Math.max(show ? 6 : 0, show ? result.height : serve.height);
    const top = show ? 34 : NOZZLE_Y;
    const room = HEIGHT - top - (show ? 178 : 60);
    const scale = show ? Math.min(20, room / (h + 3)) : clamp(room / (h + 5.5), 14, 27);
    const up = show ? 0.2 : 0.3;
    const far = HEIGHT / 2 / Math.tan(cam.fov / 2) / scale;
    const drop = (HEIGHT / 2 - top) / scale / Math.cos(up);
    const y = show ? serve.cone.y + h - drop : -drop;
    const k = snap ? 1 : near(dt, show ? 0.28 : 0.35);
    cam.at[0] += ((show ? serve.cone.x : 0) - cam.at[0]) * k;
    cam.at[1] += (y - cam.at[1]) * k;
    cam.at[2] += ((show ? serve.cone.z : 0) - cam.at[2]) * k;
    cam.far += (far - cam.far) * k;
    cam.up += (up - cam.up) * k;
    if (show) cam.turn += dt * 0.75 * Math.min(1, phaseT);
    else {
      cam.turn %= Math.PI * 2;
      if (cam.turn > Math.PI) cam.turn -= Math.PI * 2;
      cam.turn -= cam.turn * k;
    }
  }

  // ==================== 文字與手勢 ====================
  function onScreen(x, y, z) {
    if (view) {
      const p = view.project(x, y, z);
      return { x: p.x * WIDTH, y: p.y * HEIGHT };
    }
    const s = HEIGHT / 2 / Math.tan(cam.fov / 2) / cam.far;
    return { x: 180 + (x - cam.at[0]) * s, y: HEIGHT / 2 - (y - cam.at[1]) * s + (z - cam.at[2]) * s * 0.28 };
  }

  /** 左邊的尺，跟著甜筒口往下走 */
  function ruler() {
    const base = serve.cone.y;
    const high = Math.max(5, Math.ceil((serve.height + 3) / 5) * 5);
    const faint = 'rgba(255,255,255,0.55)';
    const roof = NOZZLE_Y - 42;
    line(16, Math.max(roof + 2, onScreen(0, base + high, 0).y), 16, Math.min(HEIGHT + 10, onScreen(0, base, 0).y), 2, faint);
    for (let c = 0; c <= high; c++) {
      const y = onScreen(0, base + c, 0).y;
      if (y > HEIGHT || y < roof) continue;
      const big = c % 5 === 0;
      line(17, y, big ? 30 : 23, y, 2, faint);
      if (big) text(String(c), 36, y + 5, 14, 'rgba(255,255,255,0.9)');
    }
    const record = results.reduce((m, r) => Math.max(m, r.height), 0);
    if (record > 1) {
      const y = onScreen(0, base + record, 0).y;
      if (y > roof && y < HEIGHT) {
        for (let i = 0; i < 6; i++) line(18 + i * 10, y, 22 + i * 10, y, 2.5, '#ffd23f');
        outlined('最高', 58, y - 7, 13, '#ffd23f');
      }
    }
  }

  /** 手指要走的圈：虛線是建議的大小，小圓點是剛好的速度 */
  function pad() {
    const demo = phase === 'ready';
    const show = demo || hand;
    if (!show) return;
    const r = guide() * REACH;
    let x = 180;
    let y = HEIGHT - 162;
    let fx;
    let fy;
    if (demo) {
      const a = Math.PI / 2 + clock * 3.4;
      fx = x + Math.cos(a) * r;
      fy = y + Math.sin(a) * r;
      trail = [];
      for (let i = 24; i > 0; i--) trail.push({ x: x + Math.cos(a - i * 0.11) * r, y: y + Math.sin(a - i * 0.11) * r, t: clock - i * 0.016 });
    } else {
      serve.place(0, Math.max(0, serve.height - 1.6), 0, spot);
      x = hand.x - spot.x * REACH;
      y = hand.y - spot.z * REACH;
      fx = hand.x + aimX * REACH;
      fy = hand.y + aimZ * REACH;
    }
    ring(x, y, r, 24, 'rgba(9,40,50,0.28)');
    ring(x, y, r, 2.5, 'rgba(255,255,255,0.8)', Math.max(6, Math.round(r / 2)));
    const color = FLAVORS[flavor].dot;
    for (let i = 1; i < trail.length; i++) {
      const age = clock - trail[i].t;
      if (age > 0.7) continue;
      ui.alpha = (1 - age / 0.7) * 0.8;
      line(trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y, 9 * (1 - age / 0.9), color);
    }
    ui.alpha = 1;
    if (!demo && round === 1 && serve.pouring) {
      dot(x + Math.cos(pacer) * r, y + Math.sin(pacer) * r, 8, '#ffd23f');
      dot(x + Math.cos(pacer) * r, y + Math.sin(pacer) * r, 4, '#ffffff');
    }
    dot(fx, fy, 15, 'rgba(255,255,255,0.3)');
    dot(fx, fy, 9, '#ffffff');
    if (demo) {
      outlined('按住這裡，慢慢畫圈圈', 180, y - r - 26, 21, '#ffffff');
      outlined('圈越畫越小，放開就收尖', 180, y - r - 4 + 2 * r + 34, 15, '#d8f3f0');
    }
  }

  const chipX = (i) => 40 + i * 56;
  const chipY = HEIGHT - 34;

  function chips() {
    FLAVORS.forEach((f, i) => {
      const x = chipX(i);
      if (i === flavor) dot(x, chipY - 6, 20, '#ffffff');
      dot(x, chipY - 6, 16, f.dot);
      if (f.dot2) half(x, chipY - 6, 16, f.dot2);
      outlined(f.name, x, chipY + 27, 13, i === flavor ? '#ffffff' : '#bfe0df');
    });
  }

  const doneButton = { x: 100, y: HEIGHT - 84, w: 160, h: 52 };

  function hud() {
    pill(10, 10, 118, 30, 'rgba(10,38,47,0.78)');
    text(`第 ${round} 支`, 22, 31, 15, '#ffffff');
    text(`共 ${TRIES} 支`, 117, 30, 13, '#a9d4d4', 'right');
    pill(214, 10, 136, 30, 'rgba(10,38,47,0.78)');
    text('份量', 226, 30, 13, '#a9d4d4');
    pill(258, 20, 82, 10, 'rgba(255,255,255,0.2)');
    if (serve.left > 0.02) pill(258, 20, Math.max(10, 82 * serve.left), 10, serve.left < 0.16 ? '#ff8a70' : FLAVORS[flavor].dot);

    if (phase !== 'ready') {
      const h = serve.height.toFixed(1);
      outlined(h, 304, NOZZLE_Y + 46, 34, '#ffffff', 'center');
      outlined('公分', 304, NOZZLE_Y + 66, 14, '#d8f3f0', 'center');
    }
    if (coach.t > 0 && phase === 'squeeze') {
      ui.alpha = Math.min(1, coach.t * 4);
      const w = ui.width(coach.str, 16, '900') + 30;
      pill(180 - w / 2, 48, w, 32, coach.bad ? '#e5484d' : 'rgba(10,38,47,0.9)');
      text(coach.str, 180, 70, 16, '#ffffff', 'center', '900');
      ui.alpha = 1;
    }
    if (phase === 'squeeze' && !hand && !serve.pouring && !keys.action && starting <= 0) {
      const { x, y, w, h } = doneButton;
      if (serve.height > 1.6) {
        outlined('再按住就能繼續擠', 180, y - 14, 16, '#ffffff');
        pill(x, y + 4, w, h, '#9c5a00', 18);
        pill(x, y, w, h, '#ffc53d', 18);
        pill(x, y, Math.max(36, w * Math.min(1, idle / WAIT)), h, 'rgba(255,255,255,0.42)', 18);
        text('完成這支', 180, y + 34, 21, '#4a2a00', 'center', '900');
      } else outlined('按住，繼續畫圈圈', 180, y + 20, 18, '#ffffff');
    }
    if (phase === 'finish' && serve.toppled) outlined('倒了！', 180, HEIGHT - 84, 54, '#ff8f80');
  }

  function card() {
    const t = phaseT;
    const y = HEIGHT - 170;
    const rise = 1 - (1 - Math.min(1, t / 0.4)) ** 3;
    const k = clamp((t - 1.2) / 0.8, 0, 1);
    const e = k * (2 - k);
    ui.down = (1 - rise) * 200;
    pill(12, y, 336, 160, 'rgba(8,32,40,0.9)', 20);
    const title = result.toppled ? '倒掉了…' : result.beauty >= 90 ? '職人等級！' : result.beauty >= 78 ? '好漂亮！' : result.beauty >= 60 ? '很不錯喔' : result.beauty >= 40 ? '有點歪，也很可愛' : '再轉穩一點';
    text(title, 28, y + 31, 20, result.toppled ? '#ff9a8d' : '#ffd23f', 'left', '900');
    text(Math.round(result.score * e).toLocaleString('en-US'), 332, y + 34, 29, '#ffd23f', 'right', '900');
    if (result.record) {
      pill(254, y - 21, 82, 26, '#e5484d');
      text('本局最高', 295, y - 3, 14, '#ffffff', 'center', '900');
    }
    for (const [name, value, unit, x] of [
      ['高度', (result.height * e).toFixed(1), '公分', 28],
      ['漂亮', String(Math.round(result.beauty * e)), '分', 190]
    ]) {
      text(name, x, y + 58, 14, '#a9d4d4');
      text(value, x + 34, y + 59, 18, '#ffffff', 'left', '900');
      const w = [...value].reduce((sum, c) => sum + ui.width(c, 18, '900'), 0);
      text(unit, x + 39 + w, y + 58, 14, '#ffffff');
    }
    PARTS.forEach(([key, name], i) => {
      const p = clamp((t - 0.45 - i * 0.18) / 0.45, 0, 1);
      const v = result[key] * p * (2 - p);
      const x = i % 2 ? 190 : 28;
      const by = y + (i < 2 ? 83 : 103);
      text(name, x, by, 13, '#cfe8e6');
      pill(x + 34, by - 10, 74, 10, 'rgba(255,255,255,0.14)');
      if (v > 4) pill(x + 34, by - 10, Math.max(10, 0.74 * v), 10, result[key] >= 80 ? '#5fd38d' : result[key] >= 50 ? '#ffd23f' : '#ff8a70');
      text(String(Math.round(v)), x + 140, by, 13, '#ffffff', 'right');
    });
    const on = t > 2.2;
    pill(28, y + 114, 304, 36, on ? '#ffc53d' : 'rgba(255,255,255,0.12)', 13);
    text(round < TRIES ? `擠第 ${round + 1} 支` : '看最後成績', 180, y + 139, 18, on ? '#4a2a00' : 'rgba(255,255,255,0.4)', 'center', '900');
    ui.down = 0;
  }

  /** 沒有 WebGL 的裝置：用一顆顆圓球畫出大概的樣子 */
  function flat() {
    const f = FLAVORS[flavor];
    const css = (c, k) => `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join(',')})`;
    ctx.fillStyle = '#2f7f8c';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const { cone, node } = serve;
    const s = HEIGHT / 2 / Math.tan(cam.fov / 2) / cam.far;
    const a = onScreen(cone.x - MOUTH, cone.y, cone.z);
    const b = onScreen(cone.x + MOUTH, cone.y, cone.z);
    const c = onScreen(cone.x, cone.y - 11, cone.z);
    ctx.fillStyle = '#d99a4a';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.fill();
    const list = [];
    for (let i = 0; i < serve.count; i += 2) {
      const p = serve.place(node.x[i], node.y[i], node.z[i], {});
      list.push({ q: onScreen(cone.x + p.x, cone.y + p.y, cone.z + p.z), z: p.y + p.z * 0.6, r: node.r[i] * s });
    }
    list.sort((m, n) => m.z - n.z);
    for (const { q, r } of list) {
      dot(q.x, q.y, r, css(f.sa, 1));
      dot(q.x - r * 0.12, q.y - r * 0.18, r * 0.82, css(f.a, 1));
    }
    if (look.lift < 0.5) {
      const n = onScreen(0, 0, 0);
      ctx.fillStyle = '#aeb9c2';
      ctx.fillRect(n.x - 34, 0, 68, n.y);
      if (serve.pouring) {
        ctx.fillStyle = css(f.a, 1);
        ctx.fillRect(n.x - R0 * s * 0.8, n.y, R0 * s * 1.6, 1.6 * s);
      }
    }
  }

  let lastDt = 1 / 60;
  function render() {
    look.cam = cam;
    if (view) view.render(serve, look, lastDt);
    ui.begin();
    if (!view) flat();
    if (phase !== 'result') {
      if (phase !== 'ready') ruler();
      pad();
      hud();
      if (phase === 'ready') chips();
    } else card();
    for (const b of bits) {
      ui.alpha = Math.min(1, b.life);
      const x = Math.cos(b.a) * 3;
      const y = Math.sin(b.a) * 3;
      line(b.x - x, b.y - y, b.x + x, b.y + y, 5, b.c);
    }
    ui.end();
  }

  const loop = createGameLoop({
    update(dt) {
      lastDt = dt || lastDt;
      update(dt);
    },
    render
  });
  const live = () => loop.isRunning() && !loop.isPaused();

  function local(e) {
    const r = scene.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * WIDTH, y: ((e.clientY - r.top) / r.height) * HEIGHT };
  }

  const onPointerDown = (e) => {
    if (!live()) return;
    e.preventDefault();
    if (hand) return;
    const p = local(e);
    if (phase === 'result') {
      next();
      return;
    }
    if (phase === 'ready' && p.y > chipY - 32) {
      const i = Math.round((p.x - chipX(0)) / 56);
      if (FLAVORS[i]) {
        flavor = i;
        sfx.blip();
      }
      return;
    }
    const b = doneButton;
    if (phase === 'squeeze' && serve.height > 1.6 && p.x > b.x && p.x < b.x + b.w && p.y > b.y - 4 && p.y < b.y + b.h + 8) {
      finish();
      return;
    }
    if (phase === 'ready' || phase === 'squeeze') grab(p.x, p.y, e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!hand || e.pointerId !== hand.id || !live()) return;
    const p = local(e);
    drag(p.x, p.y);
  };
  const onPointerUp = (e) => {
    if (hand && e.pointerId === hand.id) letGo();
  };
  scene.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  return {
    start() {
      for (const k of Object.keys(keys)) keys[k] = 0;
      resetGame();
      loop.start();
    },
    pause() {
      if (hand || keys.action) letGo();
      for (const k of Object.keys(keys)) keys[k] = 0;
      loop.pause();
    },
    resume() {
      lastFrame = 0;
      loop.resume();
    },
    destroy() {
      loop.stop();
      watcher?.disconnect();
      window.removeEventListener('resize', fit);
      scene.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      view?.destroy();
      scene.remove();
    },
    handleInput(action, isDown) {
      if (!live() || !(action in keys)) return;
      keys[action] = isDown ? 1 : 0;
      if (action !== 'action') return;
      if (isDown) {
        if (phase === 'result') next();
        else if (!hand && phase === 'ready') {
          grab(180, HEIGHT - 162 + 54, 'key');
          hand = null;
        } else if (!hand && phase === 'squeeze') serve.press();
      } else if (!hand && phase === 'squeeze') letGo();
    }
  };
}
