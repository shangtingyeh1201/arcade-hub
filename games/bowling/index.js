import { createGameLoop } from '../_shared/loop.js';
import { createLabels } from '../_shared/label.js';
import { sfx } from '../_shared/sfx.js';
import { createFilm } from './film.js';
import { aimFor, BALL_R, COM, createAlley, LANE, SPOTS, START } from './physics.js';
import { createSheet } from './score.js';

/**
 * 3D 保齡球 (Bowling)
 * - 按住左右移動球，往上滑就丟出去；滑的時候帶一點弧度，球就會轉彎
 * - 物理在 physics.js、先算後播在 film.js、記分在 score.js、3D 畫面在 alley.js
 * - 標準 10 格，滿分 300
 */
export function createBowlingGame(context) {
  const { container, onScore, onGameOver } = context;

  const FONT = '900 %px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
  const EDGE = LANE.half - BALL_R + 0.03; // 球最多可以放多旁邊
  const FRONT = LANE.head - 0.34; // 掃瓶機放下來的位置
  const HOMING = 0.8; // 手指歪一點，球只會歪八成
  const TURN = 26; // 最大側旋
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
  const ease = (k) => {
    const v = clamp(k, 0, 1);
    return v * v * (3 - 2 * v);
  };

  // ==================== 版面 ====================
  // 下面一層是 3D，上面一層是記分板和文字
  const boxW = container.clientWidth || 360;
  const boxH = container.clientHeight || 640;
  const aspect = clamp(boxW / boxH, 0.46, 1.5);
  const W = Math.round(Math.max(360, 640 * aspect));
  const H = Math.round(W / aspect);
  const shown = Math.min(boxW / W, boxH / H) || 1;
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const scale = clamp(shown * dpr, 1.5, 3);

  const root = document.createElement('div');
  root.style.position = 'relative';
  const stage = document.createElement('canvas');
  const hud = document.createElement('canvas');
  for (const c of [stage, hud]) {
    c.style.position = 'absolute';
    c.style.left = '0';
    c.style.top = '0';
    c.style.width = '100%';
    c.style.height = '100%';
    c.style.boxSizing = 'border-box';
    root.appendChild(c);
  }
  hud.style.background = 'transparent';
  hud.style.boxShadow = 'none';
  hud.style.touchAction = 'none';
  hud.style.cursor = 'grab';
  // 遊戲館會照畫布的長寬比例調整大小，3D 還沒準備好也要先給正確的比例
  stage.width = hud.width = Math.round(W * scale);
  stage.height = hud.height = Math.round(H * scale);
  const ctx = hud.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const label = createLabels(ctx, scale, '#1b0836');
  container.appendChild(root);

  function fit() {
    const w = container.clientWidth || boxW;
    const h = container.clientHeight || boxH;
    const k = Math.min(w / W, h / H);
    root.style.width = `${Math.floor(W * k)}px`;
    root.style.height = `${Math.floor(H * k)}px`;
  }
  fit();
  let watcher = null;
  if (typeof ResizeObserver !== 'undefined') {
    watcher = new ResizeObserver(fit);
    watcher.observe(container);
  }
  window.addEventListener('resize', fit);

  // ==================== 狀態 ====================
  const alley = createAlley();
  const film = createFilm(alley);
  const pose = new Float32Array(77);
  let view = null;
  let dead = false;
  let failed = '';
  let sheet = createSheet();
  let phase = 'load'; // load → ready 瞄準 → roll 球在滾 → sweep 收瓶 → end
  let clock = 0;
  let playT = 0;
  let hitT = -1;
  let ballX = 0;
  let spinKey = 0; // 鍵盤選的轉彎
  let grab = null;
  let charge = null; // 鍵盤集氣
  let held = { left: false, right: false, up: false, down: false };
  let usingKeys = false;
  let result = null;
  let gone = []; // 這一球打倒的瓶，收走之前還要畫
  let fresh = true;
  let banner = null;
  let streak = 0;
  let strikes = 0;
  let spares = 0;
  let split = false;
  let throws = 0;
  let speed = 0;
  let fastest = 0;
  let hurry = false;
  let rollT = 0;
  let noise = 0;
  let dirty = true;
  let trail = [];
  let cheer = 0;
  let ratio = Math.min(dpr, 2) * shown;
  let slow = 0;
  let frames = 0;
  let last = 0;
  let warm = 3; // 先偷偷丟幾球熱身，第一球才不會卡
  let practice = null;
  const words = [['全倒！', 58, '#ffe066'], ['10 支一次倒光', 19, '#ffffff'], ['補中！', 54, '#8dfcff'], ['剩下的全收走', 19, '#ffffff'], ...[9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => [`${n} 支`, 46, '#ffffff']), ['洗溝…', 46, '#ffb3a7']];
  const eye = { x: 0, y: 2.15, z: -5.4, ly: 0, lz: 5.4 };

  const home = () => ({ x: ballX * 0.35, y: 2.15, z: -5.4, ly: 0, lz: 5.3 });

  function resetGame() {
    sheet = createSheet();
    alley.rack();
    fresh = true;
    phase = view ? 'ready' : 'load';
    clock = 0;
    ballX = 0;
    spinKey = 0;
    grab = null;
    charge = null;
    held = { left: false, right: false, up: false, down: false };
    usingKeys = false;
    result = null;
    gone = [];
    banner = null;
    streak = strikes = spares = throws = 0;
    split = false;
    speed = fastest = 0;
    cheer = 0;
    trail = [];
    dirty = true;
    Object.assign(eye, home());
    view?.skin(false);
    view?.party(0, 0);
    onScore(0);
  }

  async function boot() {
    try {
      const [THREE, { createView }] = await Promise.all([import('../../vendor/three.module.min.js'), import('./alley.js')]);
      if (dead) return;
      const v = createView(THREE, stage, W / H);
      v.resize(W, H, ratio);
      v.camera(eye.x, eye.y, eye.z, [eye.ly, eye.lz]);
      try {
        await v.prepare();
      } catch {
        // 準備失敗沒關係，第一格再準備
      }
      if (dead) {
        v.destroy();
        return;
      }
      // 掃瓶機、彩燈和火紅色的球先畫過一次，第一次出現才不會頓
      v.machine(0.13, FRONT, 0.42);
      v.party(1, 0);
      v.skin(true);
      v.camera(0, 1.75, 11.1, [0.12, 18.6]);
      v.render();
      v.party(0, 0);
      v.skin(false);
      view = v;
      if (phase === 'load') phase = 'ready';
      dirty = true;
    } catch (err) {
      if (dead) return;
      failed = '這個瀏覽器無法顯示 3D，請更新瀏覽器再試';
      dirty = true;
      console.error('[bowling]', err);
    }
  }

  // ==================== 丟球 ====================
  /** target 是想打到的位置（瓶子那邊的左右），hook 正的往左彎 */
  function throwBall(target, v, hook) {
    if (phase !== 'ready') return;
    speed = clamp(v, 5, 10.8);
    fastest = Math.max(fastest, speed);
    alley.roll(ballX, aimFor(ballX, target, speed, hook), speed, hook);
    film.start();
    film.work(4);
    phase = 'roll';
    clock = 0;
    playT = 0;
    hitT = -1;
    rollT = 0;
    noise = 0;
    grab = null;
    charge = null;
    throws++;
    hurry = false;
    banner = null;
    dirty = true;
    sfx.drum();
  }

  /** 剩下的瓶子中間隔開、第一支又倒了，就是技術球 */
  function isSplit() {
    const up = alley.pins.filter((p) => p.on);
    if (up.length < 2 || alley.pins[0].on) return false;
    const seen = new Set([up[0].id]);
    const line = [up[0]];
    while (line.length) {
      const a = line.pop();
      for (const b of up) {
        if (seen.has(b.id)) continue;
        const [x, z] = [SPOTS[a.id][0] - SPOTS[b.id][0], SPOTS[a.id][1] - SPOTS[b.id][1]];
        if (Math.hypot(x, z) < 0.33 || Math.abs(x) < 0.01) {
          seen.add(b.id);
          line.push(b);
        }
      }
    }
    return seen.size < up.length;
  }

  function judge() {
    film.at(film.length(), pose);
    const before = alley.pins.map((p) => p.on);
    const n = alley.sweep();
    gone = [];
    alley.pins.forEach((p, i) => {
      if (before[i] && !p.on) gone.push({ i, at: Array.from(pose.slice(7 + i * 7, 14 + i * 7)) });
    });
    result = sheet.add(n);
    onScore(sheet.total());
    const wasSplit = split;
    split = false;
    if (result.kind === 'strike') {
      streak++;
      strikes++;
      const words = ['全倒！', '連兩次全倒！', '火雞！連三次全倒', `連 ${streak} 次全倒！`];
      banner = { str: words[Math.min(3, streak - 1)], sub: streak === 1 ? '10 支一次倒光' : '球館都沸騰了', color: '#ffe066', size: streak === 1 ? 58 : 36, t: 0 };
      cheer = 1;
      sfx.win();
      sfx.cheer();
    } else {
      streak = 0;
      if (result.kind === 'spare') {
        spares++;
        banner = { str: '補中！', sub: wasSplit ? '技術球也救得回來，神！' : '剩下的全收走', color: '#8dfcff', size: 54, t: 0 };
        cheer = 0.6;
        sfx.powerup();
        if (wasSplit) sfx.cheer();
      } else {
        split = result.ball === 1 && !result.fresh && isSplit();
        const washed = alley.ball.gutter && !n;
        banner = split ? { str: `${n} 支`, sub: '技術球！中間空一個大洞', color: '#ffb3d9', size: 46, t: 0 } : { str: n ? `${n} 支` : washed ? '洗溝…' : '沒打到', sub: '', color: n ? '#ffffff' : '#ffb3a7', size: 46, t: 0 };
        if (!n) sfx.hurt();
        else sfx.blip();
      }
    }
    view?.skin(streak >= 2);
    fresh = result.fresh;
    if (fresh && !result.over) alley.rack();
    phase = 'sweep';
    clock = 0;
    dirty = true;
  }

  function finish() {
    loop.stop();
    onGameOver(sheet.total(), `全倒 ${strikes} 次 · 補中 ${spares} 次 · 最快時速 ${Math.round(fastest * 3.6)} 公里`);
  }

  // ==================== 每一格 ====================
  /** 趁玩家還在看說明，先把物理算熱 */
  function warmUp() {
    if (!warm) {
      // 常用的大字也先描好，一次一句
      if (words.length && frames % 4 === 0) {
        const [str, size, color] = words.shift();
        label(str, -999, 0, size, color);
      }
      return;
    }
    if (!practice) {
      const a = createAlley();
      const x = 0.03 * warm;
      a.roll(x, aimFor(x, x, 8, 0), 8, 0);
      practice = createFilm(a);
      practice.start();
    }
    practice.work(3);
    if (practice.ready()) {
      practice = null;
      warm--;
    }
  }

  function update(dt) {
    watchSpeed();
    clock += dt;
    if (banner) {
      banner.t += dt;
      dirty = true;
      if (banner.t > 2) banner = null;
    }
    if (cheer) cheer = Math.max(0, cheer - dt / 1.9);
    if (phase === 'ready') {
      warmUp();
      if (held.left !== held.right) {
        ballX = clamp(ballX + (held.right ? 1 : -1) * dt * 0.45, -EDGE, EDGE);
        dirty = true;
      }
      if (held.up !== held.down) {
        spinKey = clamp(spinKey + (held.up ? 1 : -1) * dt * 34, -TURN, TURN);
        dirty = true;
      }
      if (charge) charge.t += dt;
      if (usingKeys || grab || throws < 2) dirty = true;
    } else if (phase === 'roll') rolling(dt);
    else if (phase === 'sweep') {
      if (hurry) clock += dt * 1.6;
      if (clock >= (result.over ? 2.2 : span())) {
        gone = [];
        if (result.over) {
          finish();
          return;
        }
        phase = 'ready';
        clock = 0;
        dirty = true;
      }
    }
    moveEye(dt);
  }

  function rolling(dt) {
    film.work(playT > film.length() - 0.4 ? 14 : 5);
    if (hitT < 0 && alley.hitTime() >= 0) hitT = alley.hitTime();
    // 撞到的那一刻放慢，看清楚瓶子怎麼飛
    let rate = 1;
    if (hitT > 0 && playT > hitT - 0.04) rate = mix(0.38, 1, (playT - hitT - 0.12) / 0.5);
    playT = Math.min(playT + dt * rate, film.length());
    let n = 0;
    for (const e of film.hear(playT)) {
      if (e.type === 'gutter') sfx.knock(0.5, 0.35);
      else if (e.type === 'pit') sfx.rumble(0.35, 0.12);
      else if (n++ < 3) sfx.knock(clamp(e.v / 6, 0.12, 1), e.type === 'ball' ? 0.75 : 1.15);
    }
    noise -= dt;
    if (noise <= 0 && pose[2] < LANE.deck) {
      noise = 0.17;
      sfx.rumble(0.3, 0.035 + speed * 0.004);
    }
    film.at(playT, pose);
    if (streak >= 2 && pose[2] < LANE.deck) {
      trail.push({ x: pose[0], z: pose[2], t: 0 });
      if (trail.length > 26) trail.shift();
    }
    if (film.ready() && playT >= film.length() - 1e-4) {
      rollT += dt;
      if (rollT > 0.12) judge();
    }
  }

  const span = () => (gone.length || fresh ? 1.95 : 0.9);

  function moveEye(dt) {
    let to = home();
    let k = 5;
    if (phase === 'roll') {
      const f = ease((pose[2] - 1) / 11);
      to = { x: mix(ballX * 0.35, pose[0] * 0.25, f), y: mix(2.15, 1.75, f), z: Math.min(pose[2] - 5, 11.1), ly: mix(0, 0.12, f), lz: mix(5.3, 18.6, f) };
      k = 7;
    } else if (phase === 'sweep' && (clock < 0.75 || result.over)) to = { x: 0, y: 1.75, z: 11.1, ly: 0.12, lz: 18.6 };
    else if (phase === 'sweep') k = 4.2;
    const m = 1 - Math.exp(-dt * k);
    for (const n of ['x', 'y', 'z', 'ly', 'lz']) eye[n] += (to[n] - eye[n]) * m;
  }

  /** 太慢的裝置就把 3D 畫粗一點 */
  function watchSpeed() {
    const now = performance.now();
    const ms = now - last;
    last = now;
    if (!view || ms > 200) return;
    slow = slow * 0.96 + ms * 0.04;
    if (++frames > 90 && slow > 21 && ratio > 1) {
      ratio = Math.max(1, ratio * 0.8);
      view.resize(W, H, ratio);
      frames = 0;
      slow = 16;
    }
  }

  // ==================== 3D ====================
  function stageScene() {
    const stand = (p, lift = 0) => view.pin(p.id, true, p.x, p.y + lift, p.z, ...p.q);
    let ballOn = true;
    if (phase === 'roll') {
      view.ball(true, ...pose.slice(0, 7));
      alley.pins.forEach((p, i) => {
        const o = 7 + i * 7;
        view.pin(i, p.on, pose[o], pose[o + 1], pose[o + 2], pose[o + 3], pose[o + 4], pose[o + 5], pose[o + 6]);
      });
      view.machine(1.4, FRONT, 1.6);
      return;
    }
    if (phase === 'sweep') {
      // 放瓶機把站著的夾起來 → 掃瓶桿往後推 → 再把瓶子放回去
      const t = clock;
      const quick = !gone.length && !fresh;
      const push = ease((t - 0.7) / 0.5) - ease((t - 1.22) / 0.25);
      const barZ = mix(FRONT, LANE.pit - 0.3, push);
      const barY = quick ? 1.4 : mix(1.4, 0.13, ease(t / 0.28)) + mix(0, 1.27, ease((t - 1.72) / 0.22));
      const up = ease((t - 0.48) / 0.3) * 1.2;
      const down = ease((t - 1.3) / 0.42);
      const show = !result.over;
      const carry = quick ? 0 : mix(up, 0, down);
      const lift = quick ? 1.6 : t < 0.48 ? mix(1.6, 0.42, ease((t - 0.1) / 0.36)) : 0.42 + carry + ease((t - 1.75) / 0.2) * 1.18;
      view.machine(barY, barZ, lift);
      const old = new Set(gone.map((g) => g.i));
      alley.pins.forEach((p) => {
        if (fresh) {
          if (t > 1.22 && show) stand(p, 1.2 * (1 - down));
          else view.pin(p.id, false);
        } else if (!old.has(p.id)) {
          if (p.on) stand(p, carry);
          else view.pin(p.id, false);
        }
      });
      if (t < 1.25 || !show) {
        for (const g of gone) {
          let [x, y, z, w, a, b, c] = g.at;
          if (push > 0 && z < barZ + 0.09) z = barZ + 0.09;
          if (z > LANE.deck) y = Math.min(y, mix(y, -0.17, (z - LANE.deck) / 0.2));
          view.pin(g.i, true, x, y, z, w, a, b, c);
        }
      } else if (!fresh) for (const g of gone) view.pin(g.i, false);
      // 球從後面滾回來
      const r = ease((t - span() + 0.55) / 0.5);
      ballOn = r > 0 && show;
      if (ballOn) roll(ballX, mix(-3.4, START, r));
      else view.ball(false);
      return;
    }
    view.machine(1.4, FRONT, 1.6);
    alley.pins.forEach((p) => (p.on ? stand(p) : view.pin(p.id, false)));
    roll(ballX, START);
  }

  /** 還沒丟的球：左右移動時會跟著滾，指孔朝上 */
  function roll(x, z) {
    const a = (z - START) / BALL_R / 2 - 0.35;
    const b = -x / BALL_R / 2;
    view.ball(true, x, BALL_R, z, Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a) * Math.sin(b));
  }

  function guideLine() {
    if (phase !== 'ready' || (grab && grab.flick)) return null;
    if (!usingKeys) return [[ballX, 0.1], [ballX, 9]];
    // 鍵盤玩家看得到球會怎麼走
    const { target, hook } = keyShot();
    const v = 8;
    const a = aimFor(ballX, target, v, hook);
    const list = [];
    for (let k = 0; k <= 12; k++) {
      const f = k / 12;
      const side = Math.tan(a) * (LANE.head - START) * f;
      const bend = target - ballX - Math.tan(a) * (LANE.head - START);
      list.push([ballX + side + bend * Math.max(0, (f - 0.55) / 0.45) ** 2, mix(0.1, LANE.head - 0.3, f)]);
    }
    return list;
  }

  const keyShot = () => ({ target: ballX * 0.9 + (charge ? Math.sin(charge.t * 4.3) * 0.34 : 0), power: charge ? 0.5 - 0.5 * Math.cos(charge.t * 3.1) : 0, hook: Math.abs(spinKey) < 2 ? 0 : spinKey });

  // ==================== 記分板和文字 ====================
  function rounded(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
  function write(str, x, y, size, color, align = 'center') {
    ctx.font = FONT.replace('%', size);
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function drawSheet() {
    const w = Math.min(W - 12, 520);
    const x0 = (W - w) / 2;
    const u = w / 10.7;
    const rows = sheet.rows();
    ctx.fillStyle = 'rgba(10,5,30,.82)';
    rounded(x0 - 2, 6, w + 4, 56, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,90,180,.75)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const bw = i === 9 ? u * 1.7 : u;
      const x = x0 + i * u;
      const now = i === sheet.frame() && !sheet.isOver();
      if (now) {
        ctx.fillStyle = 'rgba(255,224,102,.22)';
        ctx.fillRect(x, 7, bw, 54);
      }
      if (i) {
        ctx.fillStyle = 'rgba(255,255,255,.2)';
        ctx.fillRect(x, 9, 1, 50);
      }
      write(String(i + 1), x + bw / 2, 17, 9, now ? '#ffe066' : '#a99bd6');
      const r = rows[i];
      if (!r) continue;
      const slots = i === 9 ? 3 : 2;
      r.marks.forEach((m, k) => {
        if (!m) return;
        const c = m === 'X' ? '#ffe066' : m === '/' ? '#8dfcff' : m === '-' ? '#9a90bd' : '#ffffff';
        write(m, x + ((k + 0.5) * bw) / slots, 34, 14, c);
      });
      if (r.marks.length && (r.ready || i === sheet.frame() - (rows.at(-1).marks.length ? 0 : 1))) write(String(r.total), x + bw / 2, 53, 14, r.ready ? '#ffffff' : '#8f86b3');
    }
  }

  /** 右上角的小圖：還有哪幾支站著 */
  function drawLeft() {
    const x = W - 44;
    const y = 74;
    ctx.fillStyle = 'rgba(10,5,30,.7)';
    rounded(x - 34, y - 4, 70, 56, 8);
    ctx.fill();
    alley.pins.forEach((p) => {
      const [sx, sz] = SPOTS[p.id];
      ctx.beginPath();
      ctx.arc(x + 1 + sx * 48, y + 40 - (sz - LANE.head) * 40, p.on ? 4.6 : 3, 0, 7);
      ctx.fillStyle = p.on ? '#ffffff' : 'rgba(255,255,255,.2)';
      ctx.fill();
    });
  }

  function drawHand() {
    // 前兩球示範怎麼滑
    const [bx, by] = spot(ballX, BALL_R, START);
    const t = (clock % 1.9) / 1.9;
    const up = ease((t - 0.2) / 0.4);
    const a = t < 0.12 ? t / 0.12 : t > 0.62 ? 1 - (t - 0.62) / 0.2 : 1;
    if (a <= 0) return;
    const y = by - up * H * 0.3;
    ctx.globalAlpha = clamp(a, 0, 1) * 0.9;
    const g = ctx.createLinearGradient(0, by, 0, y);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,.75)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, y - 0.1);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, y, 13, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#ff3fa4';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function spot(x, y, z) {
    const [a, b] = view ? view.where(x, y, z) : [0.5, 0.85];
    return [a * W, b * H];
  }

  function bar(str, y, size = 16) {
    ctx.font = FONT.replace('%', size);
    const w = (ctx.measureText(str)?.width || str.length * size) + 26;
    ctx.fillStyle = 'rgba(10,5,30,.72)';
    rounded(W / 2 - w / 2, y - size - 5, w, size + 16, 12);
    ctx.fill();
    write(str, W / 2, y, size, '#ffffff');
  }

  function drawHud() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';
    if (!view) {
      ctx.fillStyle = '#0c0720';
      ctx.fillRect(0, 0, W, H);
      write(failed || '正在開球館的燈…', W / 2, H / 2, failed ? 15 : 19, '#ffd9f0');
      return;
    }
    drawSheet();
    if (phase === 'ready' && sheet.ball() && !fresh) drawLeft();
    if (phase === 'ready') {
      if (grab?.flick) drawSwipe();
      else if (!usingKeys && throws < 2 && !grab) drawHand();
      if (usingKeys) drawKeys();
      else if (throws < 2) bar(throws ? '滑的時候帶點弧度，球會轉彎' : '按住往上滑，把球丟出去', 92);
      else if (throws < 4) bar('按住左右拖，可以移動球', 92);
    }
    if (phase === 'roll' && playT < 1.4) bar(`時速 ${Math.round(speed * 3.6)} 公里`, H - 22, 15);
    if (banner) {
      const t = banner.t;
      const pop = t < 0.16 ? 0.4 + (t / 0.16) * 0.75 : t < 0.26 ? 1.15 - ((t - 0.16) / 0.1) * 0.15 : 1;
      ctx.globalAlpha = clamp((2 - t) / 0.35, 0, 1);
      const y = H * 0.36;
      label(banner.str, W / 2, y, banner.size, banner.color, pop);
      if (banner.sub && t > 0.2) label(banner.sub, W / 2, y + 34, 19, '#ffffff');
      ctx.globalAlpha = 1;
    }
  }

  function drawSwipe() {
    const p = grab.path.slice(-26);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [w, c] of [[16, 'rgba(255,63,164,.35)'], [7, 'rgba(255,255,255,.85)']]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      p.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.stroke();
    }
  }

  function drawKeys() {
    const s = keyShot();
    const w = 220;
    const x = W / 2 - w / 2;
    const y = H - 34;
    ctx.fillStyle = 'rgba(10,5,30,.72)';
    rounded(x - 10, y - 26, w + 20, 52, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.2)';
    ctx.fillRect(x, y + 6, w, 10);
    ctx.fillStyle = s.power > 0.85 ? '#ff5a6e' : '#5fe08a';
    ctx.fillRect(x, y + 6, w * s.power, 10);
    const bend = Math.round((Math.abs(s.hook) / TURN) * 5);
    write(bend ? `${s.hook > 0 ? '往左彎' : '往右彎'} ${bend}` : '直球', x, y - 4, 14, '#ffe066', 'left');
    write(charge ? '放開丟球' : '按住空白鍵集氣', x + w, y - 4, 13, '#ffffff', 'right');
  }

  function render() {
    if (view) {
      stageScene();
      view.guide(guideLine(), usingKeys ? 1 : 0.7);
      view.party(cheer, clock);
      view.camera(eye.x, eye.y, eye.z, [eye.ly, eye.lz]);
      view.render();
    }
    if (dirty || phase === 'roll') {
      drawHud();
      dirty = false;
    }
  }

  // ==================== 操作 ====================
  function point(e) {
    const r = hud.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, t: e.timeStamp || performance.now() };
  }

  function onDown(e) {
    e.preventDefault?.();
    if (phase === 'sweep') {
      hurry = true; // 點一下就快轉收瓶
      return;
    }
    if (phase !== 'ready' || grab || (e.button ?? 0) > 0) return;
    usingKeys = false;
    charge = null;
    const p = point(e);
    grab = { id: e.pointerId, path: [p], x: p.x, from: ballX, flick: false, low: 0 };
    sfx.knock(0.1, 0.5); // 拿起球；順便先把聲音準備好，丟出去那一刻才不會頓
    hud.setPointerCapture?.(e.pointerId);
    hud.style.cursor = 'grabbing';
    dirty = true;
  }

  function onMove(e) {
    if (!grab || e.pointerId !== grab.id) return;
    const list = e.getCoalescedEvents?.() ?? [];
    for (const q of list.length ? list : [e]) {
      const p = point(q);
      grab.path.push(p);
      const path = grab.path;
      // 手指最低的那一點，就是開始往上滑的地方
      if (p.y >= path[grab.low].y - 1) grab.low = path.length - 1;
      const start = path[grab.low];
      grab.flick = start.y - p.y > 22 && start.y - p.y > Math.abs(p.x - start.x) * 0.8;
      if (!grab.flick) {
        const near = spot(0, 0, START);
        const one = spot(1, 0, START)[0] - near[0];
        ballX = clamp(grab.from + (p.x - grab.x) / one, -EDGE, EDGE);
      }
    }
    if (grab.path.length > 260) {
      grab.path.splice(0, 130);
      grab.low = Math.max(0, grab.low - 130);
    }
    dirty = true;
  }

  function onUp(e) {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab;
    grab = null;
    hud.style.cursor = 'grab';
    dirty = true;
    if (e.type === 'pointercancel' || !g.flick) return;
    const swipe = g.path.slice(g.low);
    const a = swipe[0];
    const b = swipe.at(-1);
    const up = a.y - b.y;
    // 最後一小段有多快；停住才放開就不算丟
    const now = e.timeStamp || performance.now();
    const late = swipe.filter((p) => now - p.t < 150);
    const from = late[0] ?? b;
    const fast = late.length > 1 ? Math.max(0, from.y - b.y) / Math.max(12, now - from.t) : 0;
    const whole = up / Math.max(30, b.t - a.t);
    const pace = (Math.max(fast, whole * 0.85) * 640) / H;
    if (up < 46) return;
    if (pace < 0.22) {
      banner = { str: '再快一點！', sub: '往上滑快一點，球才丟得出去', color: '#ffffff', size: 36, t: 0 };
      return;
    }
    throwBall(toward(a, b), 4.6 + pace * 2.5, curve(swipe, a, b));
  }

  /** 手指滑的方向，對到瓶子那一排是哪裡 */
  function toward(a, b) {
    const [bx, by] = spot(ballX, 0, START);
    const [x0, y0] = spot(0, 0.1, LANE.head);
    const one = spot(1, 0.1, LANE.head)[0] - x0;
    const x = bx + ((b.x - a.x) / (a.y - b.y)) * (by - y0) * HOMING;
    // 球本來就放在旁邊時，直直往上滑就是直直往前
    const straight = bx + (x0 + ballX * one - bx);
    return clamp((x - bx + straight - x0) / one, -0.9, 0.9);
  }

  /** 手指畫的弧度：往右鼓出去，球就會往左彎回來 */
  function curve(path, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    let sum = 0;
    let n = 0;
    for (const p of path) {
      sum += ((p.x - a.x) * -dy + (p.y - a.y) * dx) / len;
      n++;
    }
    const bulge = (sum / Math.max(1, n)) * 1.5 * (1 / len);
    return Math.sign(bulge) * clamp((Math.abs(bulge) - 0.03) / 0.11, 0, 1) * TURN;
  }

  hud.addEventListener('pointerdown', onDown);
  hud.addEventListener('pointermove', onMove);
  hud.addEventListener('pointerup', onUp);
  hud.addEventListener('pointercancel', onUp);

  function handleInput(action, pressed) {
    if (action in held) {
      held[action] = pressed;
      if (pressed && phase === 'ready') {
        usingKeys = true;
        dirty = true;
      }
      return;
    }
    if (action !== 'action') return;
    if (pressed && phase === 'sweep') hurry = true;
    if (phase !== 'ready') return;
    if (pressed && !charge) {
      usingKeys = true;
      charge = { t: 0 };
    } else if (!pressed && charge) {
      const s = keyShot();
      throwBall(s.target, 5.4 + s.power * 4.6, s.hook);
    }
    dirty = true;
  }

  const loop = createGameLoop({ update, render });
  boot();

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      loop.pause();
    },
    resume() {
      dirty = true;
      loop.resume();
    },
    destroy() {
      dead = true;
      loop.stop();
      watcher?.disconnect();
      window.removeEventListener('resize', fit);
      view?.destroy();
      view = null;
      root.remove();
    },
    handleInput
  };
}
