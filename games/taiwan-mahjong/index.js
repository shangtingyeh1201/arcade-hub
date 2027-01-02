import { createRetroCanvas, fitCanvasToContainer } from '../_shared/canvas.js';
import { createLabels } from '../_shared/label.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';
import { storage } from '../../core/storage.js';
import { CAST, drawFace, drawTable, drawTile, round, TH, TW, write } from './art.js';
import { rankDiscards } from './brain.js';
import { hostRoom, joinRoom, listRooms } from './net.js';
import { countOf, nameOf, waitsOf, WINDS } from './rules.js';
import { createTable } from './table.js';

/**
 * 歡樂台灣麻將（十六張）
 * - 單機跟三位電腦牌友打，或開房間跟朋友連線，空位由電腦補
 * - 打一圈（四個人各當一次莊），最後剩多少錢就是分數
 * - 規則和台數 rules.js、牌局 match.js、電腦 brain.js、時間 table.js、連線 net.js、圖 art.js
 * 畫面只看 view（自己看得到的部分），所以單機、房主、客人用的是同一套畫法
 */
export function createTaiwanMahjongGame(context) {
  const { container, onScore, onGameOver, userNickname } = context;
  const FACE_KEY = 'taiwan_mahjong_face';
  const SANS = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';

  /** 版面：手機直的（手牌兩排）、電腦或手機橫的（手牌一排） */
  function measure() {
    const cw = container.clientWidth || 360;
    const ch = container.clientHeight || 640;
    if (cw > ch * 1.05) {
      const W = Math.round(Math.min(1180, Math.max(900, (540 * cw) / ch)) / 10) * 10;
      const c = W / 2;
      return {
        wide: true, W, H: 540, mid: c, tw: Math.min(51, (W - 60) / 17.5), hand: 456, by: 396, bh: 44, msg: 388,
        rt: 25, per: 12, side: 5, top: 88, bottom: 276, sideY: 104, left: c - 150 - 12 - 125, right: c + 150 + 12, info: { x: c - 78, y: 194, w: 156, h: 74 },
        seats: [null, { x: W - 46, y: 130 }, { x: c - 250, y: 50 }, { x: 46, y: 130 }], mt: 19
      };
    }
    const H = Math.round(Math.min(760, Math.max(640, (360 * ch) / cw)) / 10) * 10;
    const e = H - 640;
    const rt = 17 + Math.min(1, e / 60);
    const half = (rt * 7) / 2;
    return {
      wide: false, W: 360, H, mid: 180, tw: 38.4, hand: 440 + e * 0.75, by: 388 + e * 0.62, bh: 42, msg: 380 + e * 0.62,
      rt, per: 7, side: 3, top: 92, bottom: 246 + e * 0.35, sideY: 110 + e * 0.1, left: 180 - half - 5 - rt * 3, right: 180 + half + 5, info: { x: 180 - half, y: 188 + e * 0.15, w: half * 2, h: 52 + e * 0.15 },
      seats: [null, { x: 331, y: 122 }, { x: 31, y: 62 }, { x: 29, y: 122 }], mt: 14
    };
  }
  let L = measure();
  const { canvas, ctx } = createRetroCanvas(container, L.W, L.H);
  const scale = canvas.width / L.W;
  canvas.style.webkitTapHighlightColor = 'transparent';
  const label = createLabels(ctx, scale, '#3a0d08');
  const paintTable = () => createSheet(L.W, L.H, scale, drawTable);
  let felt = paintTable();
  // 牌面第一次用到才畫；大的給手牌、小的給桌上
  const big = [];
  const small = [];
  function tile(k, x, y, w) {
    const list = w > 30 ? big : small;
    const sheet = (list[k + 1] ||= createSheet(TW, TH, scale * (w > 30 ? 1 : 0.56), (g) => drawTile(g, k)));
    ctx.drawImage(sheet, x, y, w, (w * TH) / TW);
  }

  let screen = 'menu'; // menu、online（開房或加入）、code（輸入房號）、room（等人）、play
  let clock = 0;
  let running = false;
  let face = Math.min(CAST.length - 1, Math.max(0, Number(safeGet()) || 0));
  let table = null; // 單機和房主才有
  let host = null;
  let guest = null;
  let people = []; // 房主：[{ id, name, who }]，第 0 個是自己
  let room = null; // 房間畫面 { code, seats, mine }
  let rooms = null;
  let typed = '';
  let busy = '';
  let notice = '';
  let V = null; // 我看得到的牌局
  let left = -1;
  let leftAt = 0;
  let heard = 0;
  let sent = [];
  let sel = -1;
  let hover = null;
  let listening = false; // 按了「聽」，正在選要打哪張
  let tip = null; // 聽哪幾張
  let waited = false; // 已經送出動作，等回應
  let says = [null, null, null, null];
  let pop = null; // 剛打出來的牌
  let notes = [];
  let mood = [0, 0, 0, 0];
  let endT = 0;
  let over = false;
  let ui = [];
  let timer = 0;
  let launch = 0;
  let lastNews = 0;

  function safeGet() {
    try {
      return localStorage.getItem(FACE_KEY);
    } catch {
      return 0;
    }
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const posOf = (seat) => (seat - V.me + 4) % 4;
  const note = (str, color = '#fff3c4', size = 24, life = 1.4) => {
    notes = [{ str, color, size, life, t: 0 }];
  };

  function speak(str, who) {
    try {
      if (!storage.isSoundEnabled() || !window.speechSynthesis) return;
      const u = new SpeechSynthesisUtterance(str);
      u.lang = 'zh-TW';
      u.rate = 1.25;
      u.pitch = CAST[who % CAST.length].pitch;
      u.volume = 0.8;
      if (window.speechSynthesis.pending) window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch {
      // 沒有語音就只放音效
    }
  }

  function relayout() {
    const v = measure();
    if (v.W === L.W && v.H === L.H) return;
    L = v;
    canvas.width = Math.round(L.W * scale);
    canvas.height = Math.round(L.H * scale);
    fitCanvasToContainer(canvas, container);
    felt = paintTable();
    hover = null;
    canvas.refreshSoon?.();
  }

  // ==================== 開局 ====================
  function clearPlay() {
    V = null;
    heard = 0;
    sel = -1;
    listening = false;
    tip = null;
    waited = false;
    says = [null, null, null, null];
    pop = null;
    notes = [];
    mood = [0, 0, 0, 0];
    endT = 0;
    over = false;
    left = -1;
    ui = [];
  }

  function robots(taken) {
    const free = CAST.map((_, i) => i).filter((i) => !taken.includes(i)).sort(() => Math.random() - 0.5);
    return () => {
      const who = free.length ? free.shift() : Math.floor(Math.random() * CAST.length);
      return { name: CAST[who].name, who, ai: true };
    };
  }

  function startSingle() {
    clearPlay();
    const bot = robots([face]);
    table = createTable({ seats: [{ name: userNickname, who: face }, bot(), bot(), bot()] });
    screen = 'play';
    sfx.gong();
    refresh();
  }

  function leaveRoom() {
    clearInterval(timer);
    timer = 0;
    host?.close();
    guest?.close();
    host = null;
    guest = null;
    table = null;
    room = null;
    people = [];
    launch++; // 還在連線中的不算了
    busy = '';
  }
  function goMenu(str = '') {
    leaveRoom();
    clearPlay();
    notice = str;
    screen = 'menu';
  }

  // ==================== 連線：房主 ====================
  const roomInfo = () => ({ code: host.code, seats: [0, 1, 2, 3].map((i) => (people[i] ? { name: people[i].name, who: people[i].who } : null)) });
  function tellRoom() {
    room = { ...roomInfo(), mine: true };
    people.forEach((p, i) => i && !p.gone && host.send(p.id, { t: 'room', ...roomInfo(), me: i }));
  }

  async function openRoom() {
    const token = ++launch;
    busy = '正在開房間…';
    notice = '';
    try {
      const h = await hostRoom({ name: userNickname, onMessage: fromGuest, onError: (e) => note(e.message, '#ffc9bd', 18, 3) });
      if (token !== launch) return h.close();
      host = h;
      people = [{ id: h.uid, name: userNickname, who: face }];
      room = { ...roomInfo(), mine: true };
      screen = 'room';
      sfx.powerup();
    } catch (err) {
      if (token === launch) notice = err.message;
    }
    if (token === launch) busy = '';
  }

  function fromGuest(id, msg) {
    if (!host || !msg) return;
    let i = people.findIndex((p) => p.id === id);
    if (msg.t === 'hello') {
      if (i < 0) {
        if (table || people.length >= 4) {
          host.send(id, { t: 'full' });
          return;
        }
        people.push({ id, name: String(msg.name || '玩家').slice(0, 16), who: clamp(Math.floor(Number(msg.who) || 0), 0, CAST.length - 1) });
        sfx.coin();
        host.update(people.length, people.length < 4);
        tellRoom();
        return;
      }
      people[i].gone = false;
      if (table) {
        table.act(i, { t: 'hello' });
        sent[i] = '';
        pushAll();
      } else tellRoom();
      return;
    }
    if (i < 1) return;
    if (msg.t === 'bye') {
      if (table) {
        people[i].gone = true;
        table.seats[i].off = true;
      } else {
        people.splice(i, 1);
        host.drop(id);
        host.update(people.length, true);
        tellRoom();
      }
      return;
    }
    if (msg.t === 'act' && table && msg.a) {
      people[i].gone = false;
      table.act(i, msg.a);
      refresh();
    }
  }

  function startOnline() {
    clearPlay();
    const bot = robots(people.map((p) => p.who));
    table = createTable({ online: true, seats: [0, 1, 2, 3].map((i) => (people[i] ? { name: people[i].name, who: people[i].who } : bot())) });
    sent = [];
    host.update(people.length, false);
    screen = 'play';
    sfx.gong();
    // 房主切到別的畫面時也要繼續發牌，所以不跟著畫面更新走
    let last = performance.now();
    clearInterval(timer);
    timer = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(1.5, (now - last) / 1000);
      last = now;
      table?.tick(dt);
      refresh();
    }, 150);
    refresh();
  }

  /** 把每個人看得到的部分送給他；一樣的就不重送 */
  function pushAll() {
    people.forEach((p, i) => {
      if (!i || p.gone) return;
      const v = table.view(i);
      const str = JSON.stringify(v);
      if (sent[i] === str) return;
      sent[i] = str;
      host.send(p.id, { t: 'view', v, left: table.left(i) });
    });
  }

  // ==================== 連線：客人 ====================
  async function enterRoom(code) {
    const token = ++launch;
    busy = '正在加入…';
    notice = '';
    try {
      const g = await joinRoom({ code, hello: { name: userNickname, who: face }, onMessage: (m) => token === launch && fromHost(m), onError: (e) => note(e.message, '#ffc9bd', 18, 3) });
      if (token !== launch) return g.close();
      guest = g;
      lastNews = clock;
      if (screen !== 'play') {
        screen = 'room';
        room ||= { code, seats: [null, null, null, null], mine: false };
      }
    } catch (err) {
      if (token === launch) notice = err.message;
    }
    if (token === launch) busy = '';
  }

  function fromHost(msg) {
    lastNews = clock;
    if (msg.t === 'room') {
      if (screen === 'play') return;
      screen = 'room';
      room = { code: msg.code, seats: msg.seats, mine: false };
      sfx.coin();
    } else if (msg.t === 'full') goMenu('這個房間已經滿了或開始了');
    else if (msg.t === 'closed') {
      if (over) return;
      if (V?.phase === 'over') return;
      if (screen === 'play' && V) {
        note('房主離開了，這一場到這裡', '#ffc9bd', 20, 3);
        V = { ...V, phase: 'over' };
        endT = 0;
      } else goMenu('房主離開了');
    } else if (msg.t === 'view') {
      if (screen !== 'play') {
        clearPlay();
        screen = 'play';
      }
      left = msg.left;
      leftAt = clock;
      setView(msg.v);
    }
  }

  // ==================== 牌局更新 ====================
  function refresh() {
    if (!table) return;
    setView(table.view(0));
    left = table.left(0);
    leftAt = clock;
    if (host) pushAll();
  }

  function setView(v) {
    const old = V;
    // 牌局裡的陣列會一直變，留一份才看得出前後差別
    V = { ...v, hand: [...v.hand], chips: [...v.chips] };
    if (!old || old.at !== v.at || old.phase !== v.phase) {
      waited = false;
      tip = null;
      if (!v.opts?.listen?.length) listening = false;
      if (sel >= v.hand.length || (old && old.hand.length !== v.hand.length)) sel = -1;
      if (v.opts && !old?.opts) sfx.note(v.phase === 'claim' ? 988 : 784, 0.09, 0.05);
    }
    if (!old || old.chips[v.me] !== v.chips[v.me]) onScore(v.chips[v.me]);
    if (v.phase === 'end' && old?.phase !== 'end') endT = -1.5;
    if (v.phase === 'over' && old?.phase !== 'over') {
      endT = 0;
      sfx.gong();
    }
    for (const e of v.ev) if (e.id > heard && (old || e.type === 'deal')) play(e); // 中途回來的不重播
    heard = v.ev.at(-1)?.id || heard;
  }

  function play(e) {
    const who = V.seats[e.who]?.who || 0;
    const pos = posOf(e.who);
    const shout = (str, color, size = 34) => {
      says[pos] = { str, color, size, t: 0 };
    };
    if (e.type === 'deal') {
      mood = [0, 0, 0, 0];
      says = [null, null, null, null];
      pop = null;
      note(V.streak ? `莊家連 ${V.streak} 拉 ${V.streak}` : `東風圈 第 ${V.handNo + 1} 局`, '#ffe066', 30, 1.6);
      for (let i = 0; i < 5; i++) setTimeout(() => running && sfx.knock(0.3, 1.5), i * 60);
    } else if (e.type === 'discard') {
      pop = { k: e.k, pos, t: 0 };
      sfx.knock(0.7, 1.3);
      speak(nameOf(e.k), who);
    } else if (e.type === 'draw') {
      if (!pos) sfx.tick();
    } else if (e.type === 'flower') {
      shout('補花', '#ffc0d6', 24);
      sfx.note(1175, 0.1, 0.04);
    } else if (['chow', 'pong', 'kong', 'dark', 'listen'].includes(e.type)) {
      const str = { chow: '吃！', pong: '碰！', kong: '槓！', dark: '暗槓！', listen: '聽！' }[e.type];
      shout(str, e.type === 'listen' ? '#9dffcf' : '#ffe066', 40);
      speak(str, who);
      sfx.hit();
    } else if (e.type === 'hu' || e.type === 'zimo') {
      shout(e.type === 'hu' ? '胡！' : '自摸！', '#ff6b4a', 54);
      speak(e.type === 'hu' ? '胡了' : '自摸', who);
      mood = [0, 1, 2, 3].map((p) => (p === pos ? 'happy' : 'sad'));
      if (pos) sfx.gong();
      else {
        sfx.win();
        sfx.cheer();
      }
    } else if (e.type === 'even') note('流局，莊家連莊', '#ffffff', 28, 2);
  }

  function act(a) {
    if (!V || waited) return;
    sel = -1;
    listening = false;
    tip = null;
    const msg = { ...a, at: V.at };
    if (guest) {
      waited = true;
      guest.send({ t: 'act', a: msg });
      if (a.t === 'pass' || a.t === 'discard') sfx.tick();
      // 送出去沒回應就讓玩家再按一次
      const at = V.at;
      setTimeout(() => {
        if (V?.at === at) waited = false;
      }, 4000);
    } else if (table) {
      table.act(0, msg);
      refresh();
    }
  }

  const myTurn = () => screen === 'play' && V?.phase === 'turn' && V.opts && !waited;
  const need = () => 5 - V.melds[V.me].length;

  /** 點手牌：點一下挑起來，再點一下打出去 */
  function touchTile(i) {
    if (!V || V.phase === 'end' || V.phase === 'over') return;
    const k = V.hand[i];
    if (V.listen[V.me]) return;
    if (listening && !V.opts?.listen?.includes(k)) {
      note('打這張不會聽牌，選亮的牌', '#ffffff', 17);
      return;
    }
    if (sel !== i) {
      sel = i;
      sfx.tick();
      return;
    }
    if (myTurn()) act({ t: 'discard', k, listen: listening });
    else sel = -1;
  }

  function askHint() {
    if (!myTurn()) return;
    const best = rankDiscards(V)[0].k;
    sel = V.hand.lastIndexOf(best);
    sfx.blip();
  }

  /** 現在要顯示聽哪些牌 */
  function waitInfo() {
    if (!V || V.phase === 'end' || V.phase === 'over') return null;
    const drop = V.listen[V.me] ? (V.drawn >= 0 ? V.drawn : -1) : myTurn() && sel >= 0 && V.opts.listen?.includes(V.hand[sel]) ? V.hand[sel] : null;
    if (drop === null) return null;
    const key = `${V.at}|${drop}`;
    if (tip?.key === key) return tip.list;
    const c = countOf(V.hand);
    if (drop >= 0) c[drop]--;
    const seen = countOf([...V.hand, ...V.rivers.flat(), ...V.melds.flat().flatMap((m) => m.tiles)].filter((k) => k >= 0 && k < 34));
    tip = { key, list: waitsOf(c, need()).map((k) => ({ k, n: Math.max(0, 4 - seen[k]) })) };
    return tip.list;
  }

  function share() {
    const text = `來打台灣麻將！房號 ${room.code}`;
    const url = location.origin + location.pathname;
    const copied = () => note('已經複製，貼給朋友吧', '#ffe066', 20, 2);
    if (navigator.share) navigator.share({ title: '歡樂台灣麻將', text, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(`${text} ${url}`).then(copied, () => note(`把房號 ${room.code} 告訴朋友`, '#ffe066', 20, 2));
    else note(`把房號 ${room.code} 告訴朋友`, '#ffe066', 20, 2);
  }

  async function findRooms() {
    const token = ++launch;
    rooms = null;
    try {
      const got = await listRooms();
      if (token === launch) rooms = got;
    } catch (err) {
      if (token === launch) {
        rooms = [];
        notice = err.message;
      }
    }
  }

  function finish() {
    if (over) return;
    over = true;
    const c = V.chips;
    const rank = 1 + c.filter((n, i) => n > c[V.me] || (n === c[V.me] && i < V.me)).length;
    const wins = V.stats[V.me].win;
    loop.stop();
    running = false;
    leaveRoom();
    onGameOver(c[V.me], `第 ${rank} 名 · 胡 ${wins} 次`);
  }

  // ==================== 操作 ====================
  const toLocal = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * L.W, y: ((e.clientY - r.top) / r.height) * L.H };
  };
  const hit = (x, y) => ui.findLast((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  function onDown(e) {
    e.preventDefault?.();
    if (!running || (e.button ?? 0) > 0) return;
    const { x, y } = toLocal(e);
    hit(x, y)?.go?.();
  }
  function onMove(e) {
    if (e.pointerType !== 'mouse') return;
    const { x, y } = toLocal(e);
    const b = running ? hit(x, y) : null;
    hover = b?.id ?? null;
    canvas.style.cursor = b?.go ? 'pointer' : 'default';
  }
  const onLeave = () => {
    hover = null;
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  const watcher = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(relayout) : null;
  watcher?.observe(container);

  /** 鍵盤：左右選牌，空白鍵打出；別人打牌時上鍵做第一個動作、下鍵過 */
  function handleInput(action, pressed) {
    if (!pressed || !running) return;
    if (screen !== 'play' || !V || V.phase === 'end' || V.phase === 'over') {
      if (action === 'action') ui.find((b) => b.main)?.go?.();
      return;
    }
    const n = V.hand.length;
    if (action === 'left') sel = sel < 0 ? n - 1 : (sel + n - 1) % n;
    else if (action === 'right') sel = sel < 0 ? 0 : (sel + 1) % n;
    else if (action === 'action' && sel >= 0 && myTurn()) touchTile(sel);
    else if (action === 'up') ui.find((b) => b.main)?.go?.();
    else if (action === 'down') ui.find((b) => b.id === 'pass')?.go?.();
  }

  function update(dt) {
    clock += dt;
    endT += dt;
    for (const s of says) if (s) s.t += dt;
    says = says.map((s) => (s && s.t > 1.5 ? null : s));
    if (pop) {
      pop.t += dt;
      if (pop.t > 0.9) pop = null;
    }
    for (const n of notes) n.t += dt;
    notes = notes.filter((n) => n.t < n.life);
    if (table && !host) {
      table.tick(dt);
      refresh();
    }
  }

  // ==================== 畫面 ====================
  const box = (x, y, w, h, r, c) => round(ctx, x, y, w, h, r, c);
  const widthOf = (str, size) => {
    ctx.font = `900 ${size}px ${SANS}`;
    return ctx.measureText(str)?.width || size * str.length;
  };
  const fit = (str, size, max) => {
    let s = str;
    while (s.length > 1 && widthOf(s, size) > max) s = s.slice(0, -1);
    return s === str ? s : `${s.slice(0, -1)}…`;
  };

  function button(id, str, x, y, w, h, color, go, { on = true, size = 18, main = false, ink = '#ffffff' } = {}) {
    box(x, y + 3, w, h, Math.min(14, h / 2.6), 'rgba(0,0,0,.4)');
    box(x, y, w, h, Math.min(14, h / 2.6), on ? color : '#5d6a66');
    if (on) box(x + 5, y + 3, w - 10, Math.min(9, h * 0.22), 4, 'rgba(255,255,255,.28)');
    if (on && hover === id) box(x, y, w, h, Math.min(14, h / 2.6), 'rgba(255,255,255,.2)');
    if (str) write(ctx, str, x + w / 2, y + h / 2 + size * 0.36, size, on ? ink : 'rgba(255,255,255,.55)');
    ui.push({ id, x, y, w, h: h + 4, go: on ? go : null, main: main && on });
  }

  /** 桌上一排小牌，回傳下一個位置 */
  function meld(m, x, y, w) {
    m.tiles.forEach((k, i) => {
      // 第四張槓牌疊在中間上面
      if (i === 3) tile(m.type === 'dark' ? -1 : k, x + w, y - w * 0.32, w);
      else tile(m.type === 'dark' && i !== 1 && k >= 0 ? -1 : k, x + i * w, y, w);
    });
    return x + w * 3 + w * 0.3;
  }

  function drawSeat(pos) {
    const seat = (V.me + pos) % 4;
    const s = V.seats[seat];
    const q = L.seats[pos];
    const on = V.phase === 'turn' && V.turn === seat;
    const r = L.wide ? 27 : 20;
    if (on) {
      ctx.strokeStyle = `rgba(255,236,130,${0.65 + 0.35 * Math.sin(clock * 7)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(q.x, q.y, r + 4, 0, 7);
      ctx.stroke();
    }
    drawFace(ctx, s.who, q.x, q.y, r * 1.95, mood[pos] || (on ? 'think' : 'calm'), clock);
    const wind = WINDS[(seat - V.dealer + 4) % 4];
    const dealer = seat === V.dealer;
    const bx = q.x + (pos === 1 ? -1 : 1) * r * 0.85;
    ctx.fillStyle = dealer ? '#d3222c' : '#123b34';
    ctx.beginPath();
    ctx.arc(bx, q.y - r * 0.75, 9, 0, 7);
    ctx.fill();
    write(ctx, dealer ? '莊' : wind, bx, q.y - r * 0.75 + 4.2, 11.5, '#fff');
    const z = L.wide ? 13.5 : pos === 2 ? 11 : 10;
    const name = fit(s.name, z, L.wide ? 86 : pos === 2 ? 74 : 51) + (s.off ? '(代)' : '');
    if (pos === 2) {
      write(ctx, name, q.x + r + 8, q.y - 3, z, '#ffffff', 'left');
      write(ctx, `${V.chips[seat]}`, q.x + r + 8, q.y + z + 1, z, '#ffd763', 'left');
    } else {
      write(ctx, name, q.x, q.y + r + z + 2, z, '#ffffff');
      write(ctx, `${V.chips[seat]}`, q.x, q.y + r + z * 2 + 4, z, '#ffd763');
    }
    if (V.listen[seat]) {
      box(q.x - 13, q.y + r - 9, 26, 16, 8, '#12a566');
      write(ctx, '聽', q.x, q.y + r + 4, 12.5, '#fff');
    }
    // 花和吃碰槓
    const w = L.mt;
    const th = (w * TH) / TW;
    const fl = V.flowers[seat];
    if (pos === 2) {
      let x = q.x + r + (L.wide ? 100 : 80);
      const y = q.y - th * 0.65;
      for (const m of V.melds[seat]) x = meld(m, x, y, w);
      if (!V.show && L.wide) {
        const n = V.counts[seat];
        for (let i = 0; i < n && x + i * 15 < L.W - 30; i++) tile(-1, x + 4 + i * 15, y, 15);
      }
      fl.forEach((k, i) => tile(k, q.x + r + (L.wide ? 100 : 80) + i * 13, y + th + 2, 12.5));
    } else {
      const y0 = q.y + r + z * 2 + 10;
      const x0 = pos === 3 ? q.x - (L.wide ? 32 : 24) : q.x - w * 3 + (L.wide ? 32 : 24);
      fl.forEach((k, i) => tile(k, (pos === 3 ? q.x - 24 : q.x - 24) + (i % 4) * 12.5, y0 + Math.floor(i / 4) * 17, 12));
      const y1 = y0 + Math.ceil(fl.length / 4) * 17 + 6;
      V.melds[seat].forEach((m, i) => meld(m, x0, y1 + i * (th + (L.wide ? 8 : 4)), w));
    }
  }

  function riverSpot(pos, i) {
    const w = L.rt;
    const h = (w * TH) / TW - 2;
    if (pos === 0 || pos === 2) {
      const x = L.mid - (L.per * w) / 2 + (i % L.per) * w;
      return [x, (pos ? L.top : L.bottom) + Math.floor(i / L.per) * h];
    }
    return [(pos === 3 ? L.left : L.right) + (i % L.side) * w, L.sideY + Math.floor(i / L.side) * h];
  }

  function drawRivers() {
    for (let pos = 0; pos < 4; pos++) {
      const seat = (V.me + pos) % 4;
      const r = V.rivers[seat];
      r.forEach((k, i) => {
        const [x, y] = riverSpot(pos, i);
        tile(k, x, y, L.rt);
        if (sel >= 0 && V.hand[sel] === k) {
          // 跟挑起來的牌一樣的，標出來比較好判斷
          ctx.fillStyle = 'rgba(70,150,255,.34)';
          ctx.fillRect(x + 1, y + 1, L.rt - 2, L.rt * 1.24);
        }
        if (i === r.length - 1 && V.last?.who === seat && !V.last.robbing) {
          ctx.strokeStyle = `rgba(255,70,50,${0.7 + 0.3 * Math.sin(clock * 8)})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(x - 0.5, y - 0.5, L.rt + 1, L.rt * 1.34, 3);
          ctx.stroke();
        }
      });
    }
    // 中間：局數、剩幾張、輪到誰、還剩幾秒
    const b = L.info;
    box(b.x, b.y, b.w, b.h, 12, 'rgba(4,28,26,.82)');
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    if (!notes.length) {
      write(ctx, `東風圈 ${WINDS[V.handNo] || '北'}局${V.streak ? ` 連${V.streak}` : ''}`, cx, cy - 7, L.wide ? 16 : 13, '#ffe9b0');
      write(ctx, `剩 ${V.remain} 張`, cx, cy + (L.wide ? 15 : 12), L.wide ? 16 : 13, V.remain < 12 ? '#ff9d8a' : '#ffffff');
    }
    if (V.phase === 'turn') {
      const p = posOf(V.turn);
      const [dx, dy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][p];
      const x = cx + dx * (b.w / 2 - 8);
      const y = cy + dy * (b.h / 2 - 6);
      ctx.fillStyle = '#ffd23c';
      ctx.beginPath();
      ctx.moveTo(x + dx * 5, y + dy * 5);
      ctx.lineTo(x - dx * 4 + dy * 7, y - dy * 4 + dx * 7);
      ctx.lineTo(x - dx * 4 - dy * 7, y - dy * 4 - dx * 7);
      ctx.fill();
    }
    const sec = left < 0 ? -1 : Math.ceil(Math.max(0, left - (clock - leftAt)));
    if (sec >= 0 && V.phase !== 'end' && V.phase !== 'over') write(ctx, String(sec), b.x + b.w - 15, b.y + 17, 14, sec < 6 ? '#ff7a62' : '#9dffcf');
  }

  /** 我的手牌位置 */
  function handSpots() {
    const n = V.hand.length;
    const w = L.tw;
    const split = V.drawn >= 0; // 剛摸的那張分開放
    if (L.wide) {
      const mw = Math.min(31, w * 0.62);
      const melds = V.melds[V.me].length * mw * 3.3;
      const total = melds + (melds ? 12 : 0) + n * w + (split ? 12 : 0);
      let x = (L.W - total) / 2;
      const mx = x;
      x += melds + (melds ? 12 : 0);
      return { mw, mx, my: L.hand + (w - mw) * 1.36, list: V.hand.map((k, i) => ({ k, i, x: x + i * w + (split && i === n - 1 ? 12 : 0), y: L.hand, w })) };
    }
    const top = n > 9 ? 9 : n;
    return {
      mw: 17, mx: 12, my: L.by - 30,
      list: V.hand.map((k, i) => {
        const low = i >= top;
        const m = low ? n - top : top;
        const last = split && i === n - 1;
        const wide = m * w + (split && (low || n === top) ? 8 : 0);
        return { k, i, x: (360 - wide) / 2 + (low ? i - top : i) * w + (last ? 8 : 0), y: L.hand + (n > 9 ? 0 : 30) + (low ? w * 1.36 + 7 : 0), w };
      })
    };
  }

  function drawMine() {
    const h = handSpots();
    let x = h.mx;
    for (const m of V.melds[V.me]) x = meld(m, x, h.my, h.mw);
    V.flowers[V.me].forEach((k, i) => (L.wide ? tile(k, 18 + i * 21, L.hand - 36, 20) : tile(k, 348 - (i + 1) * 15, L.by - 28, 15)));
    const waits = waitInfo();
    const mine = myTurn();
    for (const s of h.list) {
      const up = s.i === sel ? 13 : hover === `t${s.i}` ? 5 : 0;
      tile(s.k, s.x, s.y - up, s.w);
      const dull = listening ? !V.opts?.listen?.includes(s.k) : V.listen[V.me] && s.i !== V.hand.length - 1;
      if (dull) {
        ctx.fillStyle = 'rgba(10,30,30,.42)';
        ctx.beginPath();
        ctx.roundRect(s.x, s.y - up, s.w, s.w * 1.36, 5);
        ctx.fill();
      }
      if (s.i === sel) {
        ctx.strokeStyle = '#ffb700';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(s.x + 1, s.y - up + 1, s.w - 2, s.w * 1.36 - 2, 5);
        ctx.stroke();
      }
      ui.push({ id: `t${s.i}`, x: s.x, y: s.y - up, w: s.w, h: s.w * 1.36 + up, go: () => touchTile(s.i) });
    }
    // 我的資料
    const me = V.seats[V.me];
    const str = `${V.dealer === V.me ? '莊' : WINDS[(V.me - V.dealer + 4) % 4]}　${fit(me.name, 14, 110)}　${V.chips[V.me]} 元`;
    if (L.wide) write(ctx, str, 20, L.hand - 46, 14, '#ffe9b0', 'left');
    else {
      box(6, 7, 348, 28, 10, 'rgba(4,28,26,.82)');
      write(ctx, str, 18, 26, 14, '#ffe9b0', 'left');
      if (V.listen[V.me]) write(ctx, '已聽牌', 342, 26, 14, '#9dffcf', 'right');
    }
    if (V.seats[V.me].off) write(ctx, '電腦先幫你打，點牌就接手', L.mid, L.msg, 14, '#ffc9bd');
    if (waits?.length) {
      const w = 22;
      const total = waits.length * (w + 21) + 34;
      const bx = clamp(L.mid - total / 2, 6, L.W - total - 6);
      const by = L.wide ? L.by - 42 : L.H - 46;
      const z = Math.min(1, (L.W - 12) / total);
      ctx.save();
      ctx.translate(z < 1 ? 6 : bx, by);
      ctx.scale(z, z);
      box(0, 0, total, 37, 10, 'rgba(4,28,26,.9)');
      write(ctx, '聽', 17, 25, 17, '#9dffcf');
      waits.forEach((q, i) => {
        tile(q.k, 32 + i * (w + 21), 3.5, w);
        write(ctx, `×${q.n}`, 32 + i * (w + 21) + w + 9, 24, 12, q.n ? '#ffffff' : '#ff9d8a');
      });
      ctx.restore();
    } else if (mine && !listening && V.opts.discard) {
      write(ctx, sel >= 0 ? '再點一次就打出去' : '換你出牌', L.mid, L.wide ? L.msg : L.H - 20, 14, 'rgba(255,255,255,.85)');
    }
  }

  function drawActions() {
    const o = V.opts;
    if (!o || waited || V.phase === 'end' || V.phase === 'over') return;
    const list = [];
    const add = (id, str, color, go, more = {}) => list.push({ id, str, color, go, ...more });
    if (V.phase === 'claim') {
      if (o.win) add('win', '胡', '#e2372b', () => act({ t: 'win' }));
      if (o.kong) add('kong', '槓', '#8a50d8', () => act({ t: 'kong' }));
      if (o.pong) add('pong', '碰', '#2f7fe8', () => act({ t: 'pong' }));
      for (const a of o.chow) add(`chow${a}`, '吃', '#17986a', () => act({ t: 'chow', k: a }), { tiles: [a, a + 1, a + 2] });
      add('pass', '過', '#66726e', () => act({ t: 'pass' }));
    } else {
      if (o.win) add('win', V.flowers[V.me].length === 8 ? '八仙過海' : '自摸', '#e2372b', () => act({ t: 'win' }));
      if (!V.listen[V.me]) {
        if (o.listen.length) {
          add('listen', listening ? '取消聽' : '聽', '#12a566', () => {
            listening = !listening;
            sel = listening ? V.hand.findIndex((k) => o.listen.includes(k)) : -1;
            sfx.blip();
          });
        }
        for (const k of o.kong) add(`kong${k}`, '槓', '#8a50d8', () => act({ t: 'kong', k }), { tiles: [k] });
        add('hint', '提示', '#2f7fe8', askHint);
      } else if (o.win) add('pass', '不要', '#66726e', () => act({ t: 'discard', k: V.drawn }));
    }
    const tw = L.wide ? 22 : 17;
    const pad = list.length > 5 ? 5 : 8;
    const size = (b) => (b.tiles ? 34 + b.tiles.length * tw : Math.max(L.wide ? 74 : 58, b.str.length * 19 + 22));
    const total = list.reduce((a, b) => a + size(b) + pad, -pad);
    const z = Math.min(1, (L.W - 14) / total);
    let x = L.wide ? L.mid - total / 2 : (L.W - total * z) / 2;
    list.forEach((b, i) => {
      const w = size(b) * z;
      const lit = b.id === 'win' ? 1 + 0.04 * Math.sin(clock * 9) : 1;
      button(b.id, b.tiles ? '' : b.str, x, L.by, w, L.bh, b.color, b.go, { size: 19 * z * lit, main: !i && b.id !== 'hint' });
      if (b.tiles) {
        write(ctx, b.str, x + 17 * z, L.by + L.bh / 2 + 7, 19 * z, '#fff');
        b.tiles.forEach((k, j) => tile(k, x + (31 + j * tw) * z, L.by + (L.bh - tw * z * 1.36) / 2, tw * z));
      }
      x += w + pad * z;
    });
  }

  function drawCalls() {
    const at = (pos) => (pos === 0 ? [L.mid, L.by - 34] : pos === 2 ? [L.mid, L.top + 40] : pos === 1 ? [L.W - (L.wide ? 190 : 84), L.sideY + 84] : [L.wide ? 190 : 84, L.sideY + 84]);
    if (pop) {
      const [x, y] = at(pop.pos);
      const z = Math.min(1, pop.t / 0.1);
      const w = (L.wide ? 54 : 42) * (0.7 + 0.3 * z);
      ctx.globalAlpha = clamp((0.9 - pop.t) / 0.2, 0, 1);
      tile(pop.k, x - w / 2, y - w * 0.7, w);
      ctx.globalAlpha = 1;
    }
    says.forEach((s, pos) => {
      if (!s) return;
      const [x, y] = at(pos);
      ctx.globalAlpha = clamp((1.5 - s.t) / 0.25, 0, 1);
      label(s.str, x, y + 12, s.size, s.color, s.t < 0.14 ? 0.5 + s.t * 4.2 : 1);
      ctx.globalAlpha = 1;
    });
  }

  // ==================== 結算 ====================
  function shade(a = 0.66) {
    ctx.fillStyle = `rgba(3,18,18,${a})`;
    ctx.fillRect(0, 0, L.W, L.H);
  }

  function drawResult() {
    if (endT < 0) return;
    ui = [];
    shade(0.7 * clamp(endT / 0.2, 0, 1));
    const r = V.result;
    const w = L.wide ? 620 : 344;
    const x = L.mid - w / 2;
    const rows = L.wide ? Math.ceil(r.fans.length / 3) : Math.ceil(r.fans.length / 2);
    const two = !L.wide;
    const h = r.who < 0 ? 250 : (two ? 296 : 226) + rows * 24;
    const y = Math.max(8, (L.H - h - 58) / 2);
    box(x, y, w, h, 18, '#fff6df');
    box(x, y, w, 50, [18, 18, 0, 0], r.who < 0 ? '#5f726c' : r.who === V.me ? '#d3222c' : '#8a5a3a');
    let cy = y + 50;
    if (r.who < 0) {
      label('流局', L.mid, y + 36, 28, '#ffe066');
      write(ctx, '牌摸完了，沒有人胡，莊家連莊', L.mid, cy + 36, 16, '#4a2a16');
      cy += 46;
    } else {
      label(`${fit(V.seats[r.who].name, 22, 150)} ${r.self ? '自摸' : '胡了'}！`, L.mid + 14, y + 35, 25, '#ffe066');
      drawFace(ctx, V.seats[r.who].who, x + 31, y + 26, 42, 'happy', clock);
      // 胡的那一手
      const hand = [...V.show[r.who]];
      hand.splice(hand.lastIndexOf(r.k), 1);
      hand.sort((a, b) => a - b);
      const melds = V.melds[r.who];
      const tw = two ? 19 : 27;
      let tx = x + 14;
      const ty = cy + 14;
      for (const m of melds) tx = meld(m, tx, ty, tw);
      const split = two && melds.length > 0;
      let hx = split ? x + 14 : tx + (melds.length ? 8 : 0);
      const hy = split ? ty + tw * 1.36 + 8 : ty;
      const hw = Math.min(tw, (x + w - 20 - hx - 8) / (hand.length + 1));
      for (const k of hand) {
        tile(k, hx, hy, hw);
        hx += hw;
      }
      tile(r.k, hx + 6, hy, hw);
      ctx.strokeStyle = '#ff5a3c';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(hx + 6, hy, hw, hw * 1.36);
      cy = ty + tw * 1.36 * (two ? 2 : 1) + (two ? 18 : 14);
      const col = L.wide ? 3 : 2;
      r.fans.forEach((f, i) => {
        const fx = x + 16 + (i % col) * ((w - 24) / col);
        const fy = cy + 16 + Math.floor(i / col) * 24;
        write(ctx, f.name, fx, fy, 14.5, '#4a2a16', 'left');
        write(ctx, `${f.tai} 台`, fx + (w - 24) / col - 12, fy, 14.5, '#c4161c', 'right');
      });
      cy += rows * 24 + 8;
      ctx.fillStyle = 'rgba(120,70,40,.28)';
      ctx.fillRect(x + 14, cy, w - 28, 1.5);
      write(ctx, `共 ${r.tai} 台`, L.mid, cy + 27, 22, '#a31018');
      cy += 34;
    }
    V.seats.forEach((s, i) => {
      const seat = (V.me + i) % 4;
      const q = V.seats[seat];
      const cw = (w - 20) / (two ? 2 : 4);
      const sx = x + 10 + (two ? i % 2 : i) * cw;
      const sy = cy + (two ? Math.floor(i / 2) * 52 : 0);
      box(sx + 3, sy + 3, cw - 6, 46, 11, seat === r.who ? '#ffe39a' : '#f3e6c4');
      drawFace(ctx, q.who, sx + 24, sy + 26, 32, seat === r.who ? 'happy' : 'calm', clock);
      write(ctx, fit(seat === V.me ? '你' : q.name, 12.5, cw - 54), sx + 45, sy + 20, 12.5, '#4a2a16', 'left');
      const p = r.pay[seat];
      write(ctx, `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}`, sx + 45, sy + 39, 16, p > 0 ? '#c4161c' : p < 0 ? '#2c6c3e' : '#7d6a5c', 'left');
      write(ctx, `${V.chips[seat]}`, sx + cw - 11, sy + 38, 11.5, '#7d6a5c', 'right');
      if (V.online && V.ready?.[seat]) write(ctx, '好了', sx + cw - 11, sy + 20, 11.5, '#12a566', 'right');
    });
    const sec = V.online && left >= 0 ? `（${Math.ceil(Math.max(0, left - (clock - leftAt)))}）` : '';
    const done = V.online && V.ready?.[V.me];
    if (endT > 0.5) button('next', done ? `等其他人${sec}` : `繼續${sec}`, L.mid - 95, y + h + 10, 190, 44, '#ffc52e', () => act({ t: 'ready' }), { on: !done && !waited, ink: '#5b2600', size: 20, main: true });
  }

  function drawFinal() {
    ui = [];
    shade(0.74);
    const rank = [0, 1, 2, 3].sort((a, b) => V.chips[b] - V.chips[a] || a - b);
    const top = L.H / 2 - 190;
    label(['雀神就是你！', '差一點就第一', '手氣下次會更好', '今天當散財童子'][rank.indexOf(V.me)], L.mid, top + 40, 32, '#ffe066');
    box(L.mid - 155, top + 66, 310, 226, 18, '#fff6df');
    rank.forEach((seat, i) => {
      const y = top + 78 + i * 52;
      if (seat === V.me) box(L.mid - 147, y, 294, 46, 12, '#ffe39a');
      write(ctx, String(i + 1), L.mid - 126, y + 31, 22, ['#d3222c', '#b9782c', '#7d6a5c', '#7d6a5c'][i]);
      drawFace(ctx, V.seats[seat].who, L.mid - 88, y + 23, 38, i ? 'calm' : 'happy', clock);
      write(ctx, fit(V.seats[seat].name, 16, 110), L.mid - 60, y + 29, 16, '#4a2a16', 'left');
      write(ctx, `${V.chips[seat]} 元`, L.mid + 140, y + 30, 18, '#a31018', 'right');
    });
    if (endT > 0.6) button('done', '看成績', L.mid - 95, top + 308, 190, 46, '#ffc52e', finish, { ink: '#5b2600', size: 20, main: true });
  }

  // ==================== 選單和房間 ====================
  function title(y) {
    label('歡樂台灣麻將', L.mid, y, 38, '#ffe066');
    write(ctx, '十六張 · 打一圈比誰錢多', L.mid, y + 28, 15, '#e6f7ee');
  }
  const message = (y) => {
    const str = busy || notice;
    if (str) write(ctx, str, L.mid, y, 15, busy ? '#ffffff' : '#ffc0b0');
  };

  function drawMenu() {
    const top = L.H / 2 - 250;
    title(top + 66);
    [27, 31, 9, 18, 0].forEach((k, i) => tile(k, L.mid - 97 + i * 39, top + 108 + Math.sin(clock * 2 + i) * 3, 37));
    write(ctx, '選一個角色', L.mid, top + 190, 15, '#ffe9b0');
    CAST.forEach((p, i) => {
      const x = L.mid - 142 + i * 57;
      const y = top + 228;
      if (i === face) box(x - 27, y - 28, 54, 56, 15, '#ffc52e');
      drawFace(ctx, i, x, y, 44, i === face ? 'happy' : 'calm', clock);
      ui.push({ id: `f${i}`, x: x - 28, y: y - 28, w: 56, h: 56, go: () => {
        face = i;
        sfx.tick();
        try {
          localStorage.setItem(FACE_KEY, String(i));
        } catch {
          // 存不了就算了
        }
      } });
    });
    write(ctx, CAST[face].name, L.mid, top + 278, 15, '#ffffff');
    button('single', '單機開打', L.mid - 130, top + 298, 260, 54, '#ffc52e', startSingle, { ink: '#5b2600', size: 23, main: true });
    button('online', '跟朋友連線', L.mid - 130, top + 366, 260, 54, '#2f7fe8', () => {
      notice = '';
      screen = 'online';
      findRooms();
    }, { size: 23 });
    message(top + 448);
    write(ctx, '底 100、一台 20，每人帶 3000 元', L.mid, top + 474, 13, 'rgba(230,247,238,.7)');
  }

  function backTo(go) {
    button('back', '返回', L.mid - 60, L.H / 2 + 196, 120, 40, '#66726e', go, { size: 17 });
  }

  function drawOnline() {
    const top = L.H / 2 - 250;
    label('跟朋友連線', L.mid, top + 62, 34, '#ffe066');
    button('open', '開房間', L.mid - 150, top + 92, 145, 56, '#ffc52e', openRoom, { ink: '#5b2600', size: 21, on: !busy, main: true });
    button('code', '輸入房號', L.mid + 5, top + 92, 145, 56, '#2f7fe8', () => {
      typed = '';
      notice = '';
      screen = 'code';
    }, { size: 21, on: !busy });
    write(ctx, '正在等人的房間', L.mid, top + 184, 15, '#ffe9b0');
    if (!rooms) write(ctx, '找房間中…', L.mid, top + 226, 15, '#ffffff');
    else if (!rooms.length) write(ctx, '現在沒有人開房，自己開一間吧', L.mid, top + 226, 15, 'rgba(255,255,255,.8)');
    rooms?.forEach((r, i) => {
      const y = top + 198 + i * 46;
      button(`r${i}`, '', L.mid - 150, y, 300, 40, '#1d6b58', () => enterRoom(r.code), { on: !busy });
      write(ctx, fit(`${r.name} 的房間`, 16, 190), L.mid - 138, y + 26, 16, '#fff', 'left');
      write(ctx, `${r.n} / 4 人`, L.mid + 138, y + 26, 15, '#ffd763', 'right');
    });
    button('again', '重新整理', L.mid - 60, top + 388, 120, 34, '#1d6b58', findRooms, { size: 15, on: !busy });
    message(top + 440);
    backTo(() => goMenu());
  }

  function drawCode() {
    const top = L.H / 2 - 250;
    label('輸入房號', L.mid, top + 58, 32, '#ffe066');
    for (let i = 0; i < 4; i++) {
      box(L.mid - 118 + i * 60, top + 78, 54, 60, 12, '#fff6df');
      write(ctx, typed[i] || '', L.mid - 91 + i * 60, top + 121, 36, '#a31018');
    }
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清除', '0', '加入'].forEach((k, i) => {
      const x = L.mid - 138 + (i % 3) * 94;
      const y = top + 158 + Math.floor(i / 3) * 60;
      const go = k === '加入';
      button(`k${k}`, k, x, y, 88, 52, go ? '#ffc52e' : k === '清除' ? '#66726e' : '#1d6b58', () => {
        if (go) enterRoom(typed);
        else if (k === '清除') typed = '';
        else if (typed.length < 4) typed += k;
        sfx.tick();
      }, { on: !busy && (!go || typed.length === 4), size: k.length > 1 ? 18 : 24, ink: go ? '#5b2600' : '#fff', main: go });
    });
    message(top + 424);
    backTo(() => {
      notice = '';
      launch++;
      busy = '';
      screen = 'online';
      findRooms();
    });
  }

  function drawRoom() {
    const top = L.H / 2 - 250;
    write(ctx, '房號', L.mid, top + 36, 16, '#ffe9b0');
    label(room.code, L.mid, top + 86, 52, '#ffe066');
    for (let i = 0; i < 4; i++) {
      const s = room.seats[i];
      const y = top + 110 + i * 54;
      box(L.mid - 150, y, 300, 48, 13, s ? '#fff6df' : 'rgba(4,28,26,.6)');
      if (s) {
        drawFace(ctx, s.who, L.mid - 122, y + 24, 38, 'calm', clock);
        write(ctx, fit(s.name, 17, 170), L.mid - 94, y + 30, 17, '#4a2a16', 'left');
        if (!i) write(ctx, '房主', L.mid + 138, y + 30, 14, '#c4161c', 'right');
      } else write(ctx, '等人加入，開始後由電腦補', L.mid, y + 30, 14, 'rgba(255,255,255,.7)');
    }
    button('share', '把房號傳給朋友', L.mid - 150, top + 340, room.mine ? 145 : 300, 48, '#2f7fe8', share, { size: 16 });
    if (room.mine) button('go', room.seats.filter(Boolean).length > 1 ? '開始' : '等朋友加入', L.mid + 5, top + 340, 145, 48, '#ffc52e', startOnline, { ink: '#5b2600', size: 19, on: room.seats.filter(Boolean).length > 1, main: true });
    else write(ctx, '等房主按開始…', L.mid, top + 418, 15, '#ffffff');
    if (!room.mine && !notes.length && clock - lastNews > 25 && !room.seats[0]) write(ctx, '房主一直沒有回應，可以先離開', L.mid, top + 438, 14, '#ffc0b0');
    backTo(() => goMenu());
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(felt, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ui = [];
    if (screen === 'menu') drawMenu();
    else if (screen === 'online') drawOnline();
    else if (screen === 'code') drawCode();
    else if (screen === 'room' && room) drawRoom();
    else if (V) {
      drawRivers();
      for (const p of [2, 1, 3]) drawSeat(p);
      drawMine();
      drawActions();
      drawCalls();
      if (guest && clock - lastNews > 40 && V.phase !== 'over') write(ctx, '等房主回來…', L.mid, L.msg - 18, 16, '#ffc0b0');
      if (V.phase === 'end') drawResult();
      else if (V.phase === 'over') drawFinal();
    }
    for (const n of notes) {
      ctx.globalAlpha = clamp((n.life - n.t) / 0.25, 0, 1);
      label(n.str, L.mid, screen === 'play' ? L.info.y + L.info.h / 2 + 8 : L.H / 2 + 176, n.size, n.color, n.t < 0.12 ? 0.7 + n.t * 2.5 : 1);
      ctx.globalAlpha = 1;
    }
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      goMenu();
      running = true;
      loop.start();
    },
    pause() {
      running = false;
      loop.pause();
    },
    resume() {
      running = true;
      loop.resume();
    },
    destroy() {
      running = false;
      loop.stop();
      leaveRoom();
      watcher?.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.remove();
    },
    handleInput
  };
}
