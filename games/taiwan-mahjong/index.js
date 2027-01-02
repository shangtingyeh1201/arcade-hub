import { createRetroCanvas, fitCanvasToContainer } from '../_shared/canvas.js';
import { createLabels } from '../_shared/label.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';
import { storage } from '../../core/storage.js';
import { drawSideTile, drawTile, fade, round, SH, SW, TH, TW, write } from './art.js';
import { rankDiscards } from './brain.js';
import { hostRoom, joinRoom, listRooms } from './net.js';
import { CAST, drawBadge, drawPerson, PW } from './people.js';
import { countOf, nameOf, waitsOf, WINDS } from './rules.js';
import { drawLantern, drawSkyLantern, drawStreet, drawTable } from './scene.js';
import { createTable } from './table.js';

/**
 * 歡樂台灣麻將（十六張）
 * - 單機跟三位電腦牌友打，或開房間跟朋友連線，空位由電腦補
 * - 打一圈（四個人各當一次莊），最後剩多少錢就是分數
 * - 規則和台數 rules.js、牌局 match.js、電腦 brain.js、時間 table.js、連線 net.js
 * - 畫面：牌 art.js、牌友 people.js、老街和牌桌 scene.js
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
      // 桌子是梯形的：上緣半寬 back，每往下一點就寬 slope
      const info = { x: c - 84, y: 217, w: 168, h: 60 };
      const q = { y: 118, back: 330 + (W - 900) * 0.15, slope: 0.45, rail: 13, foot: 13, info };
      const gap = c - q.back - 27; // 桌子外面留給兩側牌友的寬度
      const ps = Math.min(1.15, Math.max(0.8, gap / 118));
      return {
        wide: true, W, H: 540, mid: c, tw: Math.min(51, (W - 60) / 17.5), hand: 450, by: 372, bh: 52, msg: 365,
        rt: 26, per: 11, rows: 2, side: 4, top: 146, bottom: 282, sideY: 150, left: c - 143 - 12 - 104, right: c + 143 + 12, info, q, mt: 19,
        ps, px: Math.max(50, gap / 2), py: 70, os: 0.7, oy: 2, cw: 158, ch: 44,
        cards: [null, { x: W - 168, y: 9 }, { x: c + 66, y: 12 }, { x: 10, y: 9 }], seats: [null, { x: W - 46, y: 130 }, { x: c, y: 60 }, { x: 46, y: 130 }]
      };
    }
    const H = Math.round(Math.min(760, Math.max(640, (360 * ch) / cw)) / 10) * 10;
    const e = H - 640;
    const rt = 17 + Math.min(1, e / 60);
    const half = (rt * 7) / 2;
    const info = { x: 180 - half, y: 192 + e * 0.15, w: half * 2, h: 46 + e * 0.15 };
    return {
      wide: false, W: 360, H, mid: 180, tw: 38.4, hand: 440 + e * 0.75, by: 388 + e * 0.62, bh: 42, msg: 380 + e * 0.62,
      rt, per: 7, rows: 9, side: 3, top: 106, bottom: 246 + e * 0.35, sideY: 114 + e * 0.1, left: 180 - half - 5 - rt * 3, right: 180 + half + 5, info, mt: 14,
      q: { y: 82, back: 148, slope: 0.1, rail: 9, foot: 0, info }, os: 0.5, oy: -1, cw: 122, ch: 36,
      cards: [null, null, { x: 6, y: 12 }, null], seats: [null, { x: 331, y: 126 }, { x: 180, y: 40 }, { x: 29, y: 126 }]
    };
  }
  let L = measure();
  const { canvas, ctx } = createRetroCanvas(container, L.W, L.H);
  const scale = canvas.width / L.W;
  canvas.style.webkitTapHighlightColor = 'transparent';
  const label = createLabels(ctx, scale, '#3a0d08');
  const paintStreet = () => createSheet(L.W, L.H, scale, drawStreet);
  // 開打時街景和牌桌疊成一張，每一格只要貼一次
  const paintTable = () => createSheet(L.W, L.H, scale, (g) => {
    drawStreet(g, L.W, L.H);
    drawTable(g, L.W, L.H, L.q);
  });
  let street = paintStreet();
  let felt = null;
  // 牌面第一次用到才畫；大的給手牌、小的給桌上，立著的和平放的分開
  let sheets = new Map();
  const keep = (key, make) => {
    let c = sheets.get(key);
    if (!c) sheets.set(key, (c = make()));
    return c;
  };
  function tile(k, x, y, w, stand = false) {
    // 小牌照實際大小各存一份，貼上去才清楚；大牌會放大縮小，共用一份
    const size = w > 30 ? L.tw : Math.round(w * 2) / 2;
    const sheet = keep(`t${k}|${size}|${stand}`, () => createSheet(size, (size * TH) / TW, scale, (g) => drawTile(g, k, size, (size * TH) / TW, stand)));
    ctx.drawImage(sheet, x, y, w, (w * TH) / TW);
  }
  /** 平放在桌上的牌，影子一起畫好 */
  function flat(k, x, y, w) {
    const h = (w * TH) / TW;
    ctx.drawImage(keep(`d${k}|${w}`, () => createSheet(w + 3, h + 4, scale, (g) => {
      round(g, 1.5, 2.6, w, h, w * 0.15, 'rgba(0,24,18,.34)');
      drawTile(g, k, w, h);
    })), x, y, w + 3, h + 4);
  }
  const shadow = (x, y, w, h, r = 4) => round(ctx, x + 1.5, y + 2.6, w, h, r, 'rgba(0,24,18,.34)');
  const blinking = (who) => Math.sin(clock * 0.8 + who * 2.3) > 0.985;
  /** 圓形大頭照；x、y 是圓心 */
  function avatar(who, x, y, size, mood = 'calm') {
    const shut = blinking(who);
    const z = size * 1.14;
    ctx.drawImage(keep(`f${who}|${mood}|${shut}`, () => createSheet(64, 64, scale * 0.9, (g) => drawBadge(g, who, 64, mood, shut))), x - z / 2, y - z / 2, z, z);
  }
  /** 半身像；x 是身體中間，y 是頭頂，tall 是要畫多長 */
  function person(who, x, y, s, mood = 'calm', tall = 400) {
    const shut = blinking(who);
    const w = PW * s;
    const h = (tall + 10) * s;
    const sheet = keep(`p${who}|${mood}|${shut}|${s}|${tall}`, () => createSheet(w, h, Math.min(2.2, scale), (g) => {
      g.scale(s, s);
      g.translate(0, 10);
      drawPerson(g, who, mood, shut);
    }));
    ctx.drawImage(sheet, x - w / 2, y + Math.sin(clock * 1.5 + who * 2) * 1.2, w, h);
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
    street = paintStreet();
    felt = null;
    sheets = new Map();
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

  /** 先畫好存起來的底圖，四周留 8 點給影子 */
  function plaque(key, x, y, w, h, draw) {
    ctx.drawImage(keep(`${key}|${w.toFixed(1)}|${h.toFixed(1)}`, () => createSheet(w + 16, h + 16, scale, (g) => {
      g.translate(8, 8);
      draw(g);
    })), x - 8, y - 8, w + 16, h + 16);
  }
  /** 有金邊和光澤的底：按鈕、圓鈕都用它 */
  function gloss(x, y, w, h, r, color, on) {
    plaque(`b${color}|${on}|${r.toFixed(1)}`, x, y, w, h, (g) => {
      round(g, -1, 3.5, w + 2, h + 1, r, 'rgba(10,0,10,.45)');
      round(g, -2, -2, w + 4, h + 4, r + 2, '#5a2f08');
      round(g, -1.2, -1.2, w + 2.4, h + 2.4, r + 1.2, on ? GOLD(g, h) : '#93a09b');
      round(g, 0.8, 0.8, w - 1.6, h - 1.6, r - 0.8, color);
      round(g, 0.8, 0.8, w - 1.6, h - 1.6, r - 0.8, fade(g, 0, 0, 0, h, 'rgba(255,255,255,.34)', 'rgba(255,255,255,0)', 'rgba(40,0,20,.3)'));
      round(g, r * 0.5, 3, w - r, h * 0.3, Math.min(r * 0.6, h * 0.15), 'rgba(255,255,255,.3)');
    });
  }
  const GOLD = (g, h) => fade(g, 0, 0, 0, h, '#fff3b8', '#f0b53c', '#b97a18');
  function button(id, str, x, y, w, h, color, go, { on = true, size = 18, main = false, ink = '#ffffff', r = Math.min(15, h / 2.5) } = {}) {
    gloss(x, y, w, h, r, on ? color : '#5d6a66', on);
    if (on && hover === id) box(x, y, w, h, r, 'rgba(255,255,255,.2)');
    if (str) write(ctx, str, x + w / 2, y + h / 2 + size * 0.36, size, on ? ink : 'rgba(255,255,255,.55)');
    ui.push({ id, x, y, w, h: h + 4, go: on ? go : null, main: main && on });
  }
  /** 深色漆面的小牌子：名字、局數、說明都放在上面 */
  function plate(x, y, w, h, r = 11, lit = 0) {
    if (lit) box(x - 4, y - 4, w + 8, h + 8, r + 4, `rgba(255,226,110,${0.35 + 0.3 * lit})`);
    plaque(`p${r}|${lit > 0}`, x, y, w, h, (g) => {
      round(g, 1, 3, w, h, r, 'rgba(10,0,16,.4)');
      round(g, 0, 0, w, h, r, lit ? '#ffe27a' : GOLD(g, h));
      round(g, 1.5, 1.5, w - 3, h - 3, r - 1.5, fade(g, 0, 0, 0, h, '#43203f', '#1f0f2c'));
      round(g, 3, 3, w - 6, h * 0.32, r * 0.6, 'rgba(255,255,255,.07)');
    });
  }
  /** 紙做的大面板，上面有一條彩色標題 */
  function paper(x, y, w, h, band, color) {
    plaque(`w${band}|${color}`, x, y, w, h, (g) => {
      round(g, -1, 6, w + 2, h, 20, 'rgba(0,0,0,.45)');
      round(g, -4, -4, w + 8, h + 8, 22, '#5a2f08');
      round(g, -3, -3, w + 6, h + 6, 21, GOLD(g, h));
      round(g, 0, 0, w, h, 18, fade(g, 0, 0, 0, h, '#fffaf0', '#f8ebcb'));
      if (!band) return;
      round(g, 0, 0, w, band, [18, 18, 0, 0], color);
      round(g, 0, 0, w, band, [18, 18, 0, 0], fade(g, 0, 0, 0, band, 'rgba(255,255,255,.26)', 'rgba(255,255,255,0)', 'rgba(50,0,10,.3)'));
      round(g, 0, band - 1.5, w, 2.5, 0, '#e8b04c');
    });
  }
  function coin(x, y, r) {
    for (const [c, k] of [['#8a5510', 1], ['#ffd34f', 0.86], ['#e9a520', 0.62], ['#ffe9a0', 0.42]]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x, y, r * k, 0, 7);
      ctx.fill();
    }
  }
  /** 東南西北的小圓章，莊家是紅的 */
  function seal(seat, x, y, r) {
    const dealer = seat === V.dealer;
    ctx.fillStyle = '#ffe3a0';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    ctx.fillStyle = dealer ? '#d3222c' : '#1d6b58';
    ctx.beginPath();
    ctx.arc(x, y, r - 1.4, 0, 7);
    ctx.fill();
    write(ctx, dealer ? '莊' : WINDS[(seat - V.dealer + 4) % 4], x, y + r * 0.44, r * 1.2, '#ffffff');
  }
  const heardTag = (x, y) => {
    box(x - 14, y - 9, 28, 18, 9, '#e9ffe9');
    box(x - 12.6, y - 7.6, 25.2, 15.2, 7.6, '#12a566');
    write(ctx, '聽', x, y + 4.6, 12.5, '#ffffff');
  };

  /** 桌上一排小牌，回傳下一個位置 */
  function meld(m, x, y, w) {
    m.tiles.forEach((k, i) => {
      // 第四張槓牌疊在中間上面
      if (i === 3) tile(m.type === 'dark' ? -1 : k, x + w, y - w * 0.32, w);
      else if (!i) shadow(x, y, w * 3, w * 1.36, w * 0.14);
      if (i < 3) tile(m.type === 'dark' && i !== 1 && k >= 0 ? -1 : k, x + i * w, y, w);
    });
    return x + w * 3 + w * 0.3;
  }

  const moodOf = (pos) => {
    const seat = (V.me + pos) % 4;
    return mood[pos] || (says[pos]?.size >= 40 ? 'happy' : V.phase === 'turn' && V.turn === seat ? 'think' : 'calm');
  };

  /** 坐在桌子後面的牌友 */
  function drawPeople() {
    const who = (pos) => V.seats[(V.me + pos) % 4].who;
    person(who(2), L.mid, L.oy, L.os, moodOf(2), 190);
    if (!L.wide) return;
    person(who(3), L.px, L.py, L.ps, moodOf(3));
    person(who(1), L.W - L.px, L.py, L.ps, moodOf(1));
  }

  function drawSeat(pos) {
    const seat = (V.me + pos) % 4;
    const s = V.seats[seat];
    const q = L.seats[pos];
    const on = V.phase === 'turn' && V.turn === seat;
    const beat = on ? 0.5 + 0.5 * Math.sin(clock * 7) : 0;
    const fl = V.flowers[seat];
    const n = V.counts[seat];
    const melds = V.melds[seat];
    const w = L.mt;
    const th = (w * TH) / TW;
    const off = s.off ? '(代)' : '';
    const card = L.cards[pos];
    if (card) {
      const { x, y } = card;
      const big = L.wide;
      plate(x, y, L.cw, L.ch, 11, on ? 0.4 + beat * 0.6 : 0);
      seal(seat, x + (big ? 21 : 16), y + L.ch / 2, big ? 14 : 11);
      const tx = x + (big ? 42 : 32);
      write(ctx, fit(s.name, big ? 15 : 13, big ? 100 : 82) + off, tx, y + (big ? 19 : 15), big ? 15 : 13, '#ffffff', 'left');
      coin(tx + 6, y + (big ? 31 : 25.5), big ? 6.5 : 5.5);
      write(ctx, `${V.chips[seat]}`, tx + 16, y + (big ? 36.5 : 30), big ? 15 : 12.5, '#ffd763', 'left');
      if (V.listen[seat]) heardTag(x + L.cw - 18, y + L.ch - (big ? 13 : 10));
      const fx = big ? x + 4 : 234;
      const fy = big ? y + L.ch + 6 : 22;
      fl.forEach((k, i) => tile(k, fx + (i % 8) * (big ? 17 : 14.5), fy, big ? 16.5 : 14));
    }
    if (pos === 2) {
      const bw = L.wide ? 17 : 11.5;
      const y = L.q.y + (L.wide ? 1 : 2);
      let x = L.mid - (n * bw + melds.length * w * 3.3 + (melds.length ? 8 : 0)) / 2;
      round(ctx, x + 1, y + bw * 1.1, n * bw + 2, bw * 0.5, 3, 'rgba(0,24,18,.4)');
      const bh = (bw * TH) / TW;
      if (n) ctx.drawImage(keep(`row${n}`, () => createSheet(n * bw, bh, scale, (g) => {
        for (let i = 0; i < n; i++, g.translate(bw, 0)) drawTile(g, -1, bw, bh, true);
      })), x, y, n * bw, bh);
      x += n * bw + 8;
      for (const m of melds) x = meld(m, x, y + 1, w);
      return;
    }
    const right = pos === 1;
    if (L.wide) {
      // 手牌沿著桌邊往前排，吃碰的牌接在後面
      const half = (y) => L.q.back + (y - L.q.y) * L.q.slope;
      const dy = 11;
      const sw = 15.5;
      const sh = (sw * SH) / SW;
      let y = 146;
      // 整排先畫成一張；越下面越往外
      const out = (half(dy) - half(0)) * (n - 1);
      const rowH = (n - 1) * dy + sh;
      const x0 = half(y + sh) - 9;
      if (n) ctx.drawImage(keep(`side${right}|${n}`, () => createSheet(sw + out, rowH, scale, (g) => {
        g.translate(right ? 0 : out, 0);
        for (let i = 0; i < n; i++, g.translate((right ? out : -out) / Math.max(1, n - 1), dy)) drawSideTile(g, sw, sh, right);
      })), right ? L.mid + x0 - sw : L.mid - x0 - out, y, sw + out, rowH);
      y += n * dy;
      y += sh - dy + 7;
      for (const m of melds) {
        if (m.tiles.length > 3) y += 5;
        meld(m, right ? L.mid + half(y) - 8 - w * 3 : L.mid - half(y) + 8, y, w);
        y += th + 5;
      }
      return;
    }
    // 直的手機：大頭照放在桌邊，名字在下面
    const r = 20;
    if (on) {
      ctx.fillStyle = `rgba(255,226,110,${0.4 + 0.45 * beat})`;
      ctx.beginPath();
      ctx.arc(q.x, q.y, r + 6, 0, 7);
      ctx.fill();
    }
    avatar(s.who, q.x, q.y, r * 2, moodOf(pos));
    seal(seat, q.x + (right ? -1 : 1) * r * 0.85, q.y - r * 0.75, 9);
    box(right ? 302 : 2, q.y + r + 3, 56, 29, 7, 'rgba(31,15,44,.82)');
    write(ctx, fit(s.name, 10.5, 53) + off, right ? 330 : 30, q.y + r + 15, 10.5, '#ffffff');
    write(ctx, `${V.chips[seat]}`, right ? 330 : 30, q.y + r + 28, 11.5, '#ffd763');
    if (V.listen[seat]) heardTag(q.x, q.y + r + 1);
    const y0 = q.y + r + 36;
    fl.forEach((k, i) => tile(k, (right ? 304 : 5) + (i % 4) * 13, y0 + Math.floor(i / 4) * 18, 12.5));
    const y1 = y0 + Math.ceil(fl.length / 4) * 18 + 6;
    melds.forEach((m, i) => meld(m, right ? 355 - w * 3 : 5, y1 + i * (th + 4), w));
  }

  function riverSpot(pos, i, n) {
    const w = L.rt;
    const h = (w * TH) / TW - 2;
    if (pos === 0 || pos === 2) {
      const per = Math.max(L.per, Math.ceil(n / L.rows)); // 張數太多就排密一點
      return [L.mid - (L.per * w) / 2 + (i % per) * ((L.per * w) / per), (pos ? L.top : L.bottom) + Math.floor(i / per) * h];
    }
    return [(pos === 3 ? L.left : L.right) + (i % L.side) * w, L.sideY + Math.floor(i / L.side) * h];
  }

  function drawRivers() {
    for (let pos = 0; pos < 4; pos++) {
      const seat = (V.me + pos) % 4;
      const r = V.rivers[seat];
      r.forEach((k, i) => {
        const [x, y] = riverSpot(pos, i, r.length);
        flat(k, x, y, L.rt);
        if (sel >= 0 && V.hand[sel] === k) {
          // 跟挑起來的牌一樣的，標出來比較好判斷
          ctx.fillStyle = 'rgba(70,150,255,.34)';
          ctx.fillRect(x + 1, y + 1, L.rt - 2, L.rt * 1.24);
        }
        if (i === r.length - 1 && V.last?.who === seat && !V.last.robbing) {
          const beat = 0.5 + 0.5 * Math.sin(clock * 8);
          for (const [c, lw] of [[`rgba(255,220,90,${0.25 + 0.3 * beat})`, 6], [`rgba(255,70,40,${0.7 + 0.3 * beat})`, 2.4]]) {
            ctx.strokeStyle = c;
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.roundRect(x - 0.5, y - 0.5, L.rt + 1, L.rt * 1.36 + 1, 4);
            ctx.stroke();
          }
        }
      });
    }
    // 中間：局數、剩幾張、輪到誰、還剩幾秒
    const b = L.info;
    plate(b.x, b.y, b.w, b.h, 14);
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
    const fl = V.flowers[V.me];
    fl.forEach((k, i) => (L.wide ? tile(k, L.W - 14 - (fl.length - i) * 20.5, L.hand - 31, 20) : tile(k, 348 - (i + 1) * 15, L.by - 28, 15)));
    const waits = waitInfo();
    const mine = myTurn();
    for (const s of h.list) {
      const up = s.i === sel ? 13 : hover === `t${s.i}` ? 5 : 0;
      if (up) box(s.x + 3, s.y + s.w * 1.2, s.w - 6, s.w * 0.2, 5, 'rgba(0,20,16,.4)');
      if (s.i === sel) box(s.x - 4, s.y - up - 4, s.w + 8, s.w * 1.36 + 8, 11, `rgba(255,224,100,${0.45 + 0.2 * Math.sin(clock * 6)})`);
      tile(s.k, s.x, s.y - up, s.w, true);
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
    const lit = mine ? 0.5 + 0.5 * Math.sin(clock * 5) : 0;
    if (L.wide) {
      const y = L.hand - 60;
      plate(28, y, 182, 46, 13, lit);
      avatar(me.who, 36, y + 22, 50, moodOf(0));
      seal(V.me, 58, y + 39, 10);
      write(ctx, fit(me.name, 15, 92), 74, y + 19, 15, '#ffffff', 'left');
      coin(80, y + 32, 6.5);
      write(ctx, `${V.chips[V.me]}`, 91, y + 37.5, 15, '#ffd763', 'left');
      if (V.listen[V.me]) heardTag(191, y + 33);
    } else {
      const y = L.hand + L.tw * 2.72 + 13;
      plate(6, y, 348, 32, 12, lit);
      avatar(me.who, 25, y + 16, 32, moodOf(0));
      seal(V.me, 54, y + 16, 10);
      write(ctx, fit(me.name, 15, 130), 70, y + 21.5, 15, '#ffffff', 'left');
      if (V.listen[V.me]) heardTag(246, y + 16);
      coin(276, y + 16, 7);
      write(ctx, `${V.chips[V.me]}`, 342, y + 21.5, 15, '#ffd763', 'right');
    }
    if (V.seats[V.me].off) write(ctx, '電腦先幫你打，點牌就接手', L.mid, L.msg, 14, '#ffc9bd');
    if (waits?.length) {
      const w = 22;
      const total = waits.length * (w + 21) + 34;
      // 橫的放右邊，直的放最下面
      const z = Math.min(1, (L.wide ? L.mid - 160 : L.W - 12) / total);
      ctx.save();
      ctx.translate(L.wide ? L.W - 14 - total * z : L.mid - (total * z) / 2, L.wide ? L.by + 4 : L.H - 42);
      ctx.scale(z, z);
      plate(0, 0, total, 37, 11);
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
    const pad = list.length > 5 ? 7 : 13;
    const fs = L.wide ? 25 : 20;
    const size = (b) => (b.tiles ? L.bh * 0.92 + b.tiles.length * tw + 8 : b.str.length < 2 ? L.bh : b.str.length * fs + 28);
    const total = list.reduce((a, b) => a + size(b) + pad, -pad);
    // 橫的時候左邊要讓開自己的名牌
    const z = Math.min(1, (L.W - (L.wide ? 244 : 14)) / total);
    let x = Math.max(L.wide ? 226 : 7, L.mid - (total * z) / 2);
    list.forEach((b, i) => {
      const w = size(b) * z;
      const beat = 0.5 + 0.5 * Math.sin(clock * (b.id === 'win' ? 10 : 5));
      const h = L.bh * z;
      const y = L.by + (L.bh - h) / 2;
      if (b.id !== 'pass' && b.id !== 'hint') box(x - 6, y - 6, w + 12, h + 12, h / 2 + 6, `rgba(255,232,110,${0.25 + 0.4 * beat})`);
      button(b.id, '', x, y, w, h, b.color, b.go, { r: h / 2, main: !i && b.id !== 'hint' });
      label(b.str, b.tiles ? x + h * 0.5 : x + w / 2, y + h / 2 + fs * z * 0.36, fs, '#fff6cf', z);
      if (b.tiles) b.tiles.forEach((k, j) => tile(k, x + h * 0.9 + j * tw * z, y + (h - tw * z * 1.36) / 2, tw * z));
      x += w + pad * z;
    });
  }

  function drawBurst(g) {
    for (const [k, c] of [[1, '#7a1408'], [0.94, '#ffe27a'], [0.86, '#ff7a2c'], [0.7, '#ffb43c']]) {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 16;
        const r = i % 2 ? 0.7 : i % 4 ? 0.9 : 1;
        g.lineTo(95 + Math.cos(a) * 92 * r * k, 70 + Math.sin(a) * 67 * r * k);
      }
      g.closePath();
      g.fill();
    }
  }

  function drawCalls() {
    const at = (pos) => (pos === 0 ? [L.mid, L.by + (L.wide ? 14 : -34)] : pos === 2 ? [L.mid, L.top + 40] : pos === 1 ? [L.W - (L.wide ? 190 : 84), L.sideY + 84] : [L.wide ? 190 : 84, L.sideY + 84]);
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
      if (s.size >= 40) {
        const z = (s.size / 40) * (s.t < 0.14 ? 0.4 + s.t * 5 : 1.1 - Math.min(0.1, (s.t - 0.14) * 0.8));
        ctx.drawImage(keep('burst', () => createSheet(190, 140, scale, drawBurst)), x - 95 * z, y - 70 * z, 190 * z, 140 * z);
      }
      label(s.str, x, y + 12, s.size, s.color, s.t < 0.14 ? 0.5 + s.t * 4.2 : 1);
      ctx.globalAlpha = 1;
    });
  }

  // ==================== 結算 ====================
  function shade(a = 0.66) {
    ctx.fillStyle = `rgba(20,6,30,${a})`;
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
    paper(x, y, w, h, 50, r.who < 0 ? '#5f726c' : r.who === V.me ? '#d3222c' : '#8a4a7a');
    let cy = y + 50;
    if (r.who < 0) {
      label('流局', L.mid, y + 36, 28, '#ffe066');
      write(ctx, '牌摸完了，沒有人胡，莊家連莊', L.mid, cy + 36, 16, '#4a2a16');
      cy += 46;
    } else {
      label(`${fit(V.seats[r.who].name, 22, 150)} ${r.self ? '自摸' : '胡了'}！`, L.mid + 14, y + 35, 25, '#ffe066');
      avatar(V.seats[r.who].who, x + 32, y + 25, 46, 'happy');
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
      avatar(q.who, sx + 24, sy + 26, 33, seat === r.who ? 'happy' : 'calm');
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
    paper(L.mid - 155, top + 66, 310, 226);
    rank.forEach((seat, i) => {
      const y = top + 78 + i * 52;
      if (seat === V.me) box(L.mid - 147, y, 294, 46, 12, '#ffe39a');
      write(ctx, String(i + 1), L.mid - 126, y + 31, 22, ['#d3222c', '#b9782c', '#7d6a5c', '#7d6a5c'][i]);
      avatar(V.seats[seat].who, L.mid - 88, y + 23, 38, i ? 'calm' : 'happy');
      write(ctx, fit(V.seats[seat].name, 16, 110), L.mid - 60, y + 29, 16, '#4a2a16', 'left');
      write(ctx, `${V.chips[seat]} 元`, L.mid + 140, y + 30, 18, '#a31018', 'right');
    });
    if (endT > 0.6) button('done', '看成績', L.mid - 95, top + 308, 190, 46, '#ffc52e', finish, { ink: '#5b2600', size: 20, main: true });
  }

  // ==================== 選單和房間 ====================
  function title(y) {
    for (const k of [-1, 1]) drawLantern(ctx, L.mid + k * (L.wide ? 196 : 152), y - 46 + Math.sin(clock * 1.3 + k) * 1.5, L.wide ? 20 : 13, k < 0 ? '福' : '發');
    label('歡樂台灣麻將', L.mid, y, L.wide ? 46 : 39, '#ffe066');
    label('十六張 · 打一圈比誰錢多', L.mid, y + 29, 16, '#fff3d6');
  }
  const message = (y) => {
    const str = busy || notice;
    if (str) write(ctx, str, L.mid, y, 15, busy ? '#ffffff' : '#ffc0b0');
  };

  function drawMenu() {
    const top = L.H / 2 - 250;
    title(top + 66);
    if (L.wide) {
      person(face, L.mid - 310, L.H - 340, 1.15, 'happy', 300);
      person((face + 3) % CAST.length, L.mid + 310, L.H - 340, 1.15, 'calm', 300);
    }
    plate(L.mid - 176, top + 168, 352, 320, 20);
    [27, 31, 9, 18, 0].forEach((k, i) => tile(k, L.mid - 104 + i * 42, top + 103 + Math.sin(clock * 2 + i) * 3, 40));
    write(ctx, '選一個角色', L.mid, top + 190, 15, '#ffe9b0');
    CAST.forEach((p, i) => {
      const x = L.mid - 142 + i * 57;
      const y = top + 228;
      if (i === face) box(x - 28, y - 28, 56, 56, 28, `rgba(255,226,110,${0.7 + 0.25 * Math.sin(clock * 4)})`);
      avatar(i, x, y, i === face ? 46 : 43, i === face ? 'happy' : 'calm');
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
    button('again', '重新整理', L.mid - 60, top + 388, 120, 34, '#1d8a6a', findRooms, { size: 15, on: !busy });
    message(top + 440);
    backTo(() => goMenu());
  }

  function drawCode() {
    const top = L.H / 2 - 250;
    label('輸入房號', L.mid, top + 58, 32, '#ffe066');
    for (let i = 0; i < 4; i++) {
      box(L.mid - 120 + i * 60, top + 76, 58, 64, 13, '#e8b04c');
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
      box(L.mid - 151.5, y - 1.5, 303, 51, 14.5, s ? '#e8b04c' : 'rgba(232,176,76,.5)');
      box(L.mid - 150, y, 300, 48, 13, s ? '#fff6df' : '#2a1636');
      if (s) {
        avatar(s.who, L.mid - 122, y + 24, 38);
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
    const play = screen === 'play' && V;
    ctx.drawImage(play ? (felt ||= paintTable()) : street, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ui = [];
    if (play) {
      // 桌子後面的東西只畫在桌子外面
      const { y, back, slope, rail } = L.q;
      const foot = back + (L.H - y) * slope + rail;
      const head = back - rail * slope + rail;
      ctx.save();
      ctx.beginPath();
      for (const [px, py] of [[0, 0], [L.W, 0], [L.W, L.H], [L.mid + foot, L.H], [L.mid + head, y - rail], [L.mid - head, y - rail], [L.mid - foot, L.H], [0, L.H]]) ctx.lineTo(px, py);
      ctx.clip();
    }
    // 天燈慢慢飄上去
    for (let i = 0; i < 6; i++) {
      const t = (clock * (0.018 + i * 0.0025) + i * 0.37) % 1;
      const sky = L.wide ? 200 : L.H * 0.33;
      ctx.globalAlpha = Math.min(1, t * 6, (1 - t) * 6);
      const z = 1 - (i % 3) * 0.18;
      const r = L.wide ? 18 : 13;
      ctx.drawImage(keep('sky', () => createSheet(r * 2, r * 2, scale, (g) => drawSkyLantern(g, r, r, r * 0.45))), L.mid + (i - 2.5) * (L.wide ? 62 : 26) + Math.sin(clock * 0.3 + i) * 8 - r * z, sky * (0.86 - t * 0.9) - r * z, r * 2 * z, r * 2 * z);
    }
    ctx.globalAlpha = 1;
    if (play) {
      drawPeople();
      ctx.restore();
    } else shade(screen === 'menu' ? 0.16 : 0.5);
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
