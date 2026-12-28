import { createRetroCanvas } from '../_shared/canvas.js';
import { createLabels } from '../_shared/label.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';
import { drawCat, drawGoods, drawHook, drawMine, drawMiner, drawMole, drawShop, LOOKS, write } from './art.js';

/**
 * 九份黃金礦工 (Gold Miner)
 * - 鉤子左右擺，點一下就往那個方向射出去；越重拉越慢，金塊、鑽石最值錢
 * - 時間內賺到目標就能往下一層挖，中間可以逛雜貨店買炸藥和補品；沒達到目標就結束
 * - 分數是全部賺到的錢，買東西花掉的不會扣分
 */
export function createGoldMinerGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 640;
  const PX = 180;
  const PY = 121; // 繩子從這裡出來
  const REST = 24;
  const SHOOT = 430;
  const TIME = 45;
  // 半徑、價錢、重量、名字
  const KINDS = {
    g1: { r: 10, cash: 60, w: 0.5, name: '小金塊' },
    g2: { r: 17, cash: 150, w: 1.5, name: '金塊' },
    g3: { r: 28, cash: 420, w: 4.2, name: '大金塊' },
    s1: { r: 14, cash: 12, w: 2, name: '石頭' },
    s2: { r: 24, cash: 25, w: 5, name: '大石頭' },
    gem: { r: 10, cash: 500, w: 0.3, name: '鑽石' },
    bag: { r: 14, cash: 0, w: 1, name: '摸彩袋' },
    taro: { r: 14, cash: 0, w: 0.7, name: '芋圓' },
    tnt: { r: 15, cash: 0, w: 0.2, name: '炸藥桶' },
    mole: { r: 11, cash: 8, w: 0.6, name: '地鼠' },
    rich: { r: 11, cash: 510, w: 0.6, name: '鑽石地鼠' }
  };
  const GOODS = [
    { id: 'bomb', name: '炸藥', text: '拉到不要的可以炸掉', cost: 60 },
    { id: 'power', name: '力氣飲料', text: '下一層拉得快很多', cost: 150 },
    { id: 'time', name: '芋圓', text: '下一層多 10 秒', cost: 160 },
    { id: 'aim', name: '紅外線筆', text: '下一層看得到路線', cost: 70 },
    { id: 'stone', name: '石頭收藏書', text: '下一層石頭貴五倍', cost: 80 },
    { id: 'shine', name: '擦鑽石布', text: '下一層鑽石貴一半', cost: 170 }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const scale = canvas.width / WIDTH;
  canvas.style.webkitTapHighlightColor = 'transparent';
  const label = createLabels(ctx, scale, '#33190a');
  const mine = createSheet(WIDTH, HEIGHT, scale, (g) => drawMine(g, WIDTH, HEIGHT));
  let store = null;
  const pics = {};
  for (const [id, draw] of Object.entries(LOOKS)) {
    const r = KINDS[id].r;
    pics[id] = createSheet(r * 3.6, r * 3.6, scale, (g, w) => {
      g.translate(w / 2, w / 2);
      draw(g, r);
    });
  }
  const moles = [false, true].map((gem) =>
    [0, 1, 2, 3].map((f) =>
      createSheet(48, 34, scale, (g, w, h) => {
        g.translate(w / 2 - 3, h / 2);
        drawMole(g, 11, f / 2, gem);
      })
    )
  );
  const goodsPics = {};

  let phase = 'intro'; // intro 目標 → play → done 收工 → shop → 下一層；fail 沒達到 → end
  let phaseT = 0;
  let clock = 0;
  let level = 1;
  let goal = 0;
  let earned = 0; // 這一層賺的
  let shown = 0;
  let score = 0;
  let wallet = 0;
  let left = TIME;
  let items = [];
  let bombs = 0;
  let own = {}; // 這一層有效的補品
  let next = {}; // 在店裡買好、下一層才用的
  let hook = null;
  let bits = [];
  let notes = [];
  let blasts = [];
  let shake = 0;
  let crank = 0;
  let glad = 0;
  let shelf = [];
  let pick = 0;
  let usingKeys = false;
  let shots = 0;
  let best = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const note = (str, x, y, color, size = 20, life = 1.2) => notes.push({ str, x: clamp(x, 70, WIDTH - 70), y, color, size, life, t: 0 });
  const goalOf = (n) => Math.round((320 + 190 * (n - 1) + 26 * (n - 1) ** 2) / 10) * 10;
  const worth = (it) => Math.round(KINDS[it.kind].cash * (own.stone && it.kind[0] === 's' ? 5 : 1) * (own.shine && it.kind === 'gem' ? 1.5 : 1)) + (own.shine && it.kind === 'rich' ? 250 : 0);

  // ==================== 每一層的寶物 ====================
  function bury(kind, y0, y1) {
    const k = KINDS[kind];
    for (let i = 0; i < 90; i++) {
      const x = rand(k.r + 8, WIDTH - k.r - 8);
      const y = rand(y0, Math.min(y1, HEIGHT - k.r - 8));
      // 太靠旁邊又太淺的地方鉤子射不到
      if (Math.abs(Math.atan2(x - PX, y - PY)) > 1.14) continue;
      if (items.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + k.r + 7)) continue;
      items.push({ kind, x, y, r: k.r, a: ['tnt', 'taro', 'bag', 'gem', 'mole', 'rich'].includes(kind) ? 0 : rand(-0.6, 0.6), dir: Math.random() < 0.5 ? -1 : 1, y0: y, x0: x, v: rand(26, 44) + level * 2 });
      return;
    }
  }

  function setLevel(n) {
    level = n;
    goal = goalOf(n);
    earned = shown = 0;
    own = next;
    next = {};
    left = TIME + (own.time ? 10 : 0);
    items = [];
    const many = (kind, count, y0, y1) => {
      for (let i = 0; i < count; i++) bury(kind, y0, y1);
    };
    many('g3', Math.min(3, 1 + Math.floor(n / 3)), 380, 620);
    many('s2', Math.min(5, 1 + Math.floor(n / 2)), 260, 600);
    if (n > 1) many('gem', Math.min(4, Math.ceil(n / 2)), 430, 625);
    many('g2', 3 + Math.min(2, Math.floor(n / 4)), 230, 560);
    if (n > 2) many('tnt', Math.min(3, Math.floor(n / 3) + (Math.random() < 0.5 ? 1 : 0)), 300, 560);
    many('bag', n === 1 ? 1 : 1 + (Math.random() < 0.5 ? 1 : 0), 300, 600);
    if (n > 1) many('taro', Math.random() < 0.7 ? 1 : 0, 340, 600);
    if (n > 1) many(n > 3 && Math.random() < 0.6 ? 'rich' : 'mole', 1, 250, 560);
    if (n > 4) many('rich', 1, 320, 600);
    many('s1', Math.min(6, 2 + Math.floor(n / 2)), 200, 560);
    many('g1', Math.max(3, 6 - Math.floor(n / 3)), 190, 520);
    hook = { state: 'swing', a: 0, t: rand(0, 6), len: REST, got: null, power: 0 };
    bits = [];
    notes = [];
    blasts = [];
    phase = 'intro';
    phaseT = 0;
  }

  function resetGame() {
    clock = 0;
    score = wallet = bombs = shots = best = 0;
    next = {};
    usingKeys = false;
    setLevel(1);
    onScore(0);
  }

  // ==================== 鉤子 ====================
  const tip = () => ({ x: PX + Math.sin(hook.a) * hook.len, y: PY + Math.cos(hook.a) * hook.len });

  function fire() {
    if (phase !== 'play' || hook.state !== 'swing') return;
    hook.state = 'out';
    shots++;
    sfx.laser();
  }

  function boom(x, y, r) {
    blasts.push({ x, y, r, t: 0 });
    shake = 0.35;
    for (let i = 0; i < 18; i++) bits.push({ x, y, vx: rand(-190, 190), vy: rand(-210, 60), t: 0, life: rand(0.4, 0.8), r: rand(2, 5), c: ['#ffcf4a', '#ff7a2e', '#6b4128', '#fff3b0'][i % 4] });
    sfx.explode();
    sfx.boom(0.6);
  }

  function useBomb() {
    if (phase !== 'play' || !bombs || !hook.got || hook.state !== 'back') return;
    const p = tip();
    bombs--;
    boom(p.x, p.y + 6, 34);
    hook.got = null;
  }

  function grab(it) {
    hook.state = 'back';
    items.splice(items.indexOf(it), 1);
    if (it.kind === 'tnt') {
      // 炸藥桶：旁邊的東西一起炸光，再引爆附近的桶子
      const line = [it];
      while (line.length) {
        const b = line.pop();
        boom(b.x, b.y, 74);
        for (const o of [...items]) {
          if (Math.hypot(o.x - b.x, o.y - b.y) > 74 + o.r * 0.4) continue;
          items.splice(items.indexOf(o), 1);
          if (o.kind === 'tnt') line.push(o);
        }
      }
      note('轟！', it.x, it.y - 20, '#ffcf4a', 32);
      return;
    }
    hook.got = it;
    const w = KINDS[it.kind].w;
    if (it.kind === 'gem' || it.kind === 'rich') sfx.powerup();
    else if (w > 3) sfx.drum();
    else sfx.knock(0.6, it.kind[0] === 's' ? 0.5 : 1.3);
  }

  function collect(it) {
    let cash = worth(it);
    let str = '';
    if (it.kind === 'bag') {
      const r = Math.random();
      if (r < 0.2) {
        bombs++;
        str = '炸藥 1 個！';
      } else if (r < 0.36) {
        left += 6;
        str = '多 6 秒！';
      } else if (r < 0.46 && !own.power) {
        own.power = true;
        str = '力氣變大了！';
      } else cash = Math.round(rand(3, 10 + level * 3)) * 10;
    } else if (it.kind === 'taro') {
      left += 8;
      str = '吃碗芋圓，多 8 秒！';
    }
    if (cash) {
      earned += cash;
      score += cash;
      wallet += cash;
      best = Math.max(best, cash);
      onScore(score);
      note(`+${cash}`, PX + 74, 92, cash >= 400 ? '#8ef0ff' : '#ffe066', cash >= 400 ? 30 : 23, 1.3);
      if (cash >= 150) for (let i = 0; i < 12; i++) bits.push({ x: PX, y: PY, vx: rand(-120, 120), vy: rand(-190, -60), t: 0, life: rand(0.5, 0.9), r: rand(2, 3.6), c: '#ffd43b' });
      const before = earned - cash;
      if (before < goal && earned >= goal) {
        note('達到目標了！', PX, 250, '#a5f3a0', 30, 1.6);
        sfx.win();
      }
    }
    if (str) note(str, PX, 176, '#ffffff', 21, 1.4);
    if (cash >= 100 || str) {
      glad = 1.1;
      sfx.coin();
    } else sfx.blip();
  }

  function moveHook(dt) {
    const h = hook;
    if (h.state === 'swing') {
      h.t += dt * Math.min(2.7, 1.75 + level * 0.09);
      h.a = Math.sin(h.t) * 1.2;
      h.len = REST;
    } else if (h.state === 'out') {
      h.len += SHOOT * dt;
      const p = tip();
      for (const it of items) {
        if (Math.hypot(it.x - p.x, it.y - p.y - 5) < it.r + 8.5) {
          grab(it);
          return;
        }
      }
      if (p.x < 6 || p.x > WIDTH - 6 || p.y > HEIGHT - 14) h.state = 'back';
    } else {
      const w = h.got ? KINDS[h.got.kind].w : 0;
      const v = h.got ? (own.power ? 1.75 : 1) * (330 / (1 + w * 0.78)) : 620;
      h.len -= v * dt;
      crank += dt * v * 0.06;
      if (h.got && w > 1.8 && Math.random() < dt * 9) {
        const p = tip();
        bits.push({ x: p.x + rand(-9, 9), y: p.y + 12, vx: rand(-20, 20), vy: 10, t: 0, life: 0.5, r: rand(1.5, 3), c: '#a27850' });
      }
      if (h.len <= REST) {
        h.len = REST;
        h.state = 'swing';
        // 從現在的角度接著擺
        const base = Math.asin(clamp(h.a / 1.2, -1, 1));
        h.t = Math.cos(h.t) >= 0 ? base : Math.PI - base;
        const it = h.got;
        h.got = null;
        if (it) collect(it);
      }
    }
  }

  // ==================== 每一格 ====================
  function update(dt) {
    clock += dt;
    phaseT += dt;
    shake = Math.max(0, shake - dt);
    glad = Math.max(0, glad - dt);
    shown += (earned - shown) * Math.min(1, dt * 8);
    for (const n of notes) n.t += dt;
    notes = notes.filter((n) => n.t < n.life);
    for (const b of blasts) b.t += dt / 0.42;
    blasts = blasts.filter((b) => b.t < 1);
    for (const b of bits) {
      b.t += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 420 * dt;
    }
    bits = bits.filter((b) => b.t < b.life);
    if (phase === 'intro') {
      hook.a = Math.sin((hook.t += dt * 1.8)) * 1.2;
      if (phaseT > 2.2) phase = 'play';
      return;
    }
    if (phase === 'fail') {
      if (phaseT > 4) finish();
      return;
    }
    if (phase === 'done') {
      if (phaseT > 2) openShop();
      return;
    }
    if (phase !== 'play') return;
    for (const it of items) {
      if (it.kind !== 'mole' && it.kind !== 'rich') continue;
      it.x += it.dir * it.v * dt;
      if (it.x > WIDTH - 16 || it.x < 16) it.dir = it.x < 100 ? 1 : -1;
    }
    moveHook(dt);
    const was = left;
    left = Math.max(0, left - dt);
    if (left <= 10 && left > 0 && Math.ceil(was) !== Math.ceil(left)) sfx.tick();
    const empty = hook.state === 'swing' && !items.some((i) => i.kind !== 'tnt' && i.kind[0] !== 's' && i.kind !== 'mole');
    if (!left || (empty && earned >= goal)) close();
  }

  function close() {
    phaseT = 0;
    if (earned >= goal) {
      phase = 'done';
      sfx.win();
      glad = 3;
    } else {
      phase = 'fail';
      sfx.gong();
    }
  }

  function openShop() {
    phase = 'shop';
    phaseT = 0;
    notes = [];
    store ||= createSheet(WIDTH, HEIGHT, scale, (g) => drawShop(g, WIDTH, HEIGHT));
    const list = [...GOODS].sort(() => Math.random() - 0.5);
    // 炸藥常常有賣
    if (Math.random() < 0.6) list.sort((a, b) => (b.id === 'bomb') - (a.id === 'bomb'));
    shelf = list.slice(0, 3).map((g) => ({ ...g, cost: Math.round((g.cost * (1 + level * 0.14) * rand(0.85, 1.15)) / 10) * 10, sold: false }));
    for (const g of shelf) goodsPics[g.id] ||= createSheet(64, 64, scale, (c, w) => {
      c.translate(w / 2, w / 2);
      drawGoods(c, g.id, 24);
    });
    pick = 0;
    sfx.gong();
  }

  function buy(i) {
    const g = shelf[i];
    if (!g || g.sold) return;
    if (wallet < g.cost) {
      note('錢不夠', 180, 480, '#ffc0b5', 21);
      sfx.hurt();
      return;
    }
    wallet -= g.cost;
    g.sold = true;
    if (g.id === 'bomb') bombs++;
    else next[g.id] = true;
    sfx.coin();
  }

  function finish() {
    if (phase === 'end') return;
    phase = 'end';
    loop.stop();
    onGameOver(score, `挖到第 ${level} 層 · 射了 ${shots} 次 · 最貴一次 ${best} 元`);
  }

  // ==================== 操作 ====================
  const BOMB = { x: 316, y: 88 };
  const CARD = (i) => ({ x: 28, y: 176 + i * 94, w: 304, h: 82 });
  const GO = { x: 80, y: 520, w: 200, h: 54 };
  const DONE = { x: 12, y: 74, w: 84, h: 34 };
  const inside = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  function tapAt(x, y) {
    if (phase === 'intro') {
      if (phaseT > 0.5) phaseT = 9;
    } else if (phase === 'done') {
      if (phaseT > 0.7) phaseT = 9;
    } else if (phase === 'fail') {
      if (phaseT > 1) finish();
    } else if (phase === 'shop') {
      if (phaseT < 0.35) return;
      for (let i = 0; i < 3; i++) if (inside(x, y, CARD(i))) buy(i);
      if (inside(x, y, GO)) setLevel(level + 1);
    } else if (phase === 'play') {
      if (bombs && Math.hypot(x - BOMB.x, y - BOMB.y) < 34 && hook.got) useBomb();
      else if (earned >= goal && inside(x, y, DONE)) close();
      else fire();
    }
  }

  function onDown(e) {
    e.preventDefault?.();
    if ((e.button ?? 0) > 0) return;
    usingKeys = false;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    tapAt(x, y);
  }
  canvas.addEventListener('pointerdown', onDown);

  /** 鍵盤：空白鍵或下鍵射鉤子、上鍵用炸藥；商店裡上下選、空白鍵買 */
  function handleInput(action, pressed) {
    if (!pressed) return;
    usingKeys = true;
    if (phase === 'shop') {
      if (action === 'up' || action === 'left') pick = (pick + 3) % 4;
      else if (action === 'down' || action === 'right') pick = (pick + 1) % 4;
      else if (pick < 3) buy(pick);
      else if (phaseT > 0.35) setLevel(level + 1);
      if (action !== 'action') sfx.blip();
    } else if (phase === 'play') {
      if (action === 'action' || action === 'down') fire();
      else if (action === 'up') useBomb();
    } else if (action === 'action') tapAt(-99, -99);
  }

  // ==================== 畫面 ====================
  function box(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function drawItem(it) {
    if (it.kind === 'mole' || it.kind === 'rich') {
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate(it.a || 0);
      if (it.dir < 0) ctx.scale(-1, 1);
      ctx.drawImage(moles[it.kind === 'rich' ? 1 : 0][Math.floor(clock * 9) & 3], -24, -17, 48, 34);
      ctx.restore();
      return;
    }
    const w = it.r * 3.6;
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(it.a);
    ctx.drawImage(pics[it.kind], -w / 2, -w / 2, w, w);
    ctx.restore();
    if (it.kind === 'gem' || it.kind[0] === 'g') {
      // 偶爾閃一下
      const k = Math.sin(clock * 2.3 + it.x0 * 0.7 + it.y0);
      if (k > 0.86) {
        const s = ((k - 0.86) / 0.14) * (3 + it.r * 0.25);
        const [x, y] = [it.x - it.r * 0.35, it.y - it.r * 0.4];
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(x - s, y);
        ctx.lineTo(x + s, y);
        ctx.moveTo(x, y - s);
        ctx.lineTo(x, y + s);
        ctx.stroke();
      }
    }
  }

  function drawRope() {
    const p = tip();
    if (hook.state === 'swing' && phase === 'play' && (own.aim || (level === 1 && shots < 4))) {
      ctx.setLineDash([5, 8]);
      ctx.strokeStyle = own.aim ? 'rgba(255,70,60,.85)' : 'rgba(255,255,255,.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.sin(hook.a) * 22, p.y + Math.cos(hook.a) * 22);
      ctx.lineTo(PX + Math.sin(hook.a) * 620, PY + Math.cos(hook.a) * 620);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = '#2e2a30';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(PX, PY - 4);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.strokeStyle = '#d9b27a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-hook.a);
    if (hook.got) {
      const it = hook.got;
      drawItem({ ...it, x: 0, y: 10 + it.r * 0.8, a: it.kind === 'mole' || it.kind === 'rich' ? 0.5 * Math.sin(clock * 20) : it.a });
    }
    drawHook(ctx, hook.got ? clamp(hook.got.r / 22, 0.2, 1) : 0.7);
    ctx.restore();
  }

  function drawHud() {
    box(6, 6, WIDTH - 12, 40, 12, 'rgba(40,18,10,.82)');
    write(ctx, `第 ${level} 層`, 17, 32, 17, '#ffffff', 'left');
    const ok = earned >= goal;
    box(84, 26, 168, 10, 5, 'rgba(255,255,255,.18)');
    if (shown > 0) box(84, 26, Math.max(8, 168 * Math.min(1, shown / goal)), 10, 5, ok ? '#6fd66a' : '#ffc928');
    write(ctx, `${Math.round(shown)} / ${goal} 元`, 168, 21, 13, ok ? '#a5f3a0' : '#ffe9b0');
    const low = left <= 10 && phase === 'play';
    write(ctx, `${Math.ceil(left)}`, 324, 34, low ? 25 : 22, low ? '#ff7a66' : '#ffffff', 'right');
    write(ctx, '剩', 270, 32, 13, '#ffe9b0', 'left');
    write(ctx, '秒', 344, 32, 13, '#ffe9b0', 'right');
    if (bombs) {
      const live = hook.got && hook.state === 'back';
      ctx.globalAlpha = live ? 1 : 0.62;
      box(BOMB.x - 27, BOMB.y - 20, 54, 40, 12, live ? '#d9382b' : 'rgba(40,18,10,.82)');
      goodsPics.bomb ||= createSheet(64, 64, scale, (c, w) => {
        c.translate(w / 2, w / 2);
        drawGoods(c, 'bomb', 24);
      });
      ctx.drawImage(goodsPics.bomb, BOMB.x - 32, BOMB.y - 21, 44, 44);
      write(ctx, `×${bombs}`, BOMB.x + 13, BOMB.y + 6, 15, '#ffffff');
      ctx.globalAlpha = 1;
    }
    if (ok && phase === 'play') {
      box(DONE.x, DONE.y, DONE.w, DONE.h, 11, '#3f9c4c');
      write(ctx, '提早收工', DONE.x + DONE.w / 2, DONE.y + 22.5, 15, '#ffffff');
    }
  }

  function panel(title, lines, color = '#ffe066') {
    const k = clamp(phaseT / 0.22, 0, 1);
    ctx.globalAlpha = k;
    box(28, 250, WIDTH - 56, 74 + lines.length * 27, 18, 'rgba(40,18,10,.9)');
    label(title, WIDTH / 2, 298, 32, color, 0.8 + 0.2 * k);
    lines.forEach((s, i) => write(ctx, s, WIDTH / 2, 333 + i * 27, i ? 16 : 20, i ? '#ffe9b0' : '#ffffff', 'center', i ? 700 : 900));
    ctx.globalAlpha = 1;
  }

  function drawStore() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(store, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    label('九份雜貨店', 180, 89, 25, '#ffe066');
    write(ctx, `錢包 ${wallet} 元`, 180, 134, 21, '#ffffff');
    write(ctx, '花掉的錢不會扣分數，放心買', 180, 160, 14, '#ffd9a0', 'center', 700);
    shelf.forEach((g, i) => {
      const b = CARD(i);
      const can = !g.sold && wallet >= g.cost;
      box(b.x, b.y + 3, b.w, b.h, 15, 'rgba(0,0,0,.35)');
      box(b.x, b.y, b.w, b.h, 15, g.sold ? '#6d5a4c' : '#fff0d2');
      if (usingKeys && pick === i) {
        ctx.strokeStyle = '#35a0ff';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.globalAlpha = g.sold ? 0.4 : 1;
      ctx.drawImage(goodsPics[g.id], b.x + 9, b.y + 9, 64, 64);
      write(ctx, g.name, b.x + 82, b.y + 34, 20, g.sold ? '#fff0d2' : '#4a2410', 'left');
      write(ctx, g.text, b.x + 82, b.y + 59, 13, g.sold ? '#fff0d2' : '#8a5c3c', 'left', 700);
      ctx.globalAlpha = 1;
      box(b.x + 222, b.y + 22, 72, 36, 11, g.sold ? 'rgba(0,0,0,.2)' : can ? '#e2582c' : '#b5a390');
      write(ctx, g.sold ? '買了' : `${g.cost}`, b.x + 258, b.y + 46.5, 17, '#ffffff');
    });
    box(GO.x, GO.y + 4, GO.w, GO.h, 16, 'rgba(0,0,0,.4)');
    box(GO.x, GO.y, GO.w, GO.h, 16, '#3f9c4c');
    box(GO.x + 6, GO.y + 4, GO.w - 12, 11, 6, 'rgba(255,255,255,.22)');
    if (usingKeys && pick === 3) {
      ctx.strokeStyle = '#35a0ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(GO.x, GO.y, GO.w, GO.h, 16);
      ctx.stroke();
    }
    write(ctx, `挖第 ${level + 1} 層`, 180, GO.y + 35, 22, '#ffffff');
    write(ctx, `下一層要賺 ${goalOf(level + 1)} 元`, 180, 602, 15, '#ffd9a0', 'center', 700);
  }

  function render() {
    if (phase === 'shop') {
      drawStore();
      drawNotes();
      return;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(mine, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (shake) ctx.translate(Math.sin(shake * 70) * shake * 14, Math.cos(shake * 55) * shake * 9);
    for (const it of items) drawItem(it);
    drawRope();
    ctx.save();
    ctx.translate(162, 111);
    drawMiner(ctx, crank, glad ? 'happy' : hook.got && KINDS[hook.got.kind].w > 1.2 ? 'pull' : 'calm', clock);
    ctx.restore();
    ctx.save();
    ctx.translate(228, 111);
    drawCat(ctx, clock, glad > 0);
    ctx.restore();
    for (const b of blasts) {
      const k = 1 - (1 - b.t) ** 3;
      ctx.globalAlpha = 1 - b.t;
      ctx.fillStyle = '#ffcf4a';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * k, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#fff6cf';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * k * 0.6, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (const b of bits) {
      ctx.globalAlpha = 1 - b.t / b.life;
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawHud();
    if (phase === 'play' && level === 1 && !shots) label('對準了就點一下', 180, 176, 21, '#ffffff', 1 + 0.05 * Math.sin(clock * 5));
    if (phase === 'play' && hook.got && bombs && KINDS[hook.got.kind].w >= 2 && hook.got.kind[0] === 's') write(ctx, '可以炸掉 ↑', BOMB.x - 8, BOMB.y + 36, 12, '#ffd9a0');
    drawNotes();
    if (phase === 'intro') panel(`第 ${level} 層`, [`賺到 ${goal} 元才能往下挖`, ...Object.keys(own).map((id) => GOODS.find((g) => g.id === id)).filter(Boolean).map((g) => `${g.name}：${g.text.replace('下一層', '這一層')}`)]);
    if (phase === 'done') panel('收工！', [`這一層賺了 ${earned} 元`, '去雜貨店逛逛']);
    if (phase === 'fail' || phase === 'end') panel('時間到…', [`還差 ${goal - earned} 元`, `總共賺了 ${score} 元`, '點一下看成績'], '#ffb09e');
  }

  function drawNotes() {
    for (const n of notes) {
      ctx.globalAlpha = clamp((n.life - n.t) / 0.3, 0, 1);
      label(n.str, n.x, n.y - n.t * 16, n.size, n.color, n.t < 0.12 ? 0.6 + (n.t / 0.12) * 0.45 : 1);
      ctx.globalAlpha = 1;
    }
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.remove();
    },
    handleInput
  };
}
