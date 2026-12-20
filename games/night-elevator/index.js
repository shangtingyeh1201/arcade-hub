import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { createElevatorAudio } from './audio.js';
import {
  VIEW, rr, text, wrap, drawHall, drawPassenger, drawDarkness, drawCabin, drawMirror, drawScare, drawFilm
} from './scene.js';

/**
 * 深夜電梯守則 (Night Elevator)
 * 農曆七月，你在老大樓值電梯夜班。用手電筒檢查每位乘客，依守則判斷能不能放行，撐到早上六點。
 */
const RULES = [
  { id: 'shadow', hour: 0, text: '活人腳下有影子。', why: '他腳下沒有影子' },
  { id: 'eyes', hour: 0, text: '眼睛全黑的，不是住戶。', why: '他的眼睛是全黑的' },
  { id: 'mirror', hour: 1, text: '左上圓鏡照不到的，不准進來。', why: '鏡子裡沒有他' },
  { id: 'feet', hour: 2, text: '活人腳踏實地，腳尖不會懸空。', why: '他的腳沒有著地' },
  { id: 'fourth', hour: 3, text: '本大樓沒有四樓。記得開口問。', why: '他要去不存在的四樓' },
  { id: 'dead', hour: 3, text: '左牆名單上的人，已經不住這裡了。', why: '他的名字在往生名單上' },
  { id: 'breath', hour: 4, text: '清晨很冷，活人會吐出白霧。', why: '他沒有呼吸的白霧' },
  { id: 'intercom', hour: 5, text: '內線叫你放行時，絕對不要照做。', why: '內線叫你放他進來' }
];
const HOUR_NOTES = [
  ['我是上一任夜班。', '照著守則做，你會看到天亮。'],
  ['鏡子是師父請來的。', '它不會騙你。'],
  ['有人說走廊比平常長。', '別數，專心看他們的腳。'],
  ['現在起，記得按「詢問」。', '他們不太會說謊。'],
  ['冷氣早就壞了。', '但是走廊會越來越冷。'],
  ['最後一小時。', '這棟樓從來沒裝過內線電話。']
];
const PER_HOUR = 5;
const MAX_CHARMS = 3;
const FLOORS = [1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12];
const NAMES = ['林秀枝', '陳火旺', '吳美玉', '張志明', '黃淑芬', '李建宏', '王雅婷', '蔡金水', '許家豪', '郭麗華', '曾文彬', '謝佩珊', '洪國雄', '周怡君', '賴阿土', '簡宏偉'];
const LINES = ['加班到現在，想回家睡覺。', '剛下樓買宵夜。', '樓梯間燈壞了，只好搭電梯。', '家裡還有人在等我。', '今天走廊好安靜。', '不好意思，麻煩你了。'];
const LOOKS = [
  { outfit: 'suit', hair: 'short', top: '#4b5468', bottom: '#2e3442', shoe: '#17181c', item: 'bag', glasses: true },
  { outfit: 'dress', hair: 'long', top: '#b9b3a6', bottom: '#b9b3a6', shoe: '#6d2c2c' },
  { outfit: 'coat', hair: 'bob', top: '#8a3b36', bottom: '#33313a', shoe: '#241d1d', item: 'umbrella' },
  { outfit: 'shirt', hair: 'cap', top: '#c07a34', bottom: '#39424d', shoe: '#e0ddd2', item: 'food', capColor: '#a3542a' },
  { outfit: 'shirt', hair: 'bun', top: '#7c6f92', bottom: '#4a4452', shoe: '#2c2430', hairColor: '#8b8a8c', old: true, scale: 0.9 },
  { outfit: 'shirt', hair: 'short', top: '#a9b4a2', bottom: '#4c4a42', shoe: '#3b2d24', hairColor: '#a5a5a3', old: true, glasses: true, scale: 0.94 },
  { outfit: 'shorts', hair: 'bob', top: '#d1c6a4', bottom: '#3b5172', shoe: '#b0413a', scale: 0.78 },
  { outfit: 'raincoat', hair: 'long', top: '#b79a35', bottom: '#2e3136', shoe: '#23302a', mask: true },
  { outfit: 'shirt', hair: 'bun', top: '#a7c3c8', bottom: '#8fb0b6', shoe: '#e3e6e6', mask: true }
];
const SKINS = ['#e2b795', '#d3a17c', '#ecc9ab', '#c69272'];
const BTN = {
  ask: { x: 8, y: 486, w: 108, h: 84 },
  admit: { x: 126, y: 486, w: 108, h: 84 },
  deny: { x: 244, y: 486, w: 108, h: 84 },
  book: { x: 303, y: 386, w: 52, h: 66 },
  start: { x: 70, y: 398, w: 220, h: 54 },
  mode: { x: 70, y: 464, w: 220, h: 40 }
};
let gentleMode = false; // 同一次開啟期間記住選擇

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const inside = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const whyOf = (id) => RULES.find((r) => r.id === id)?.why || '';

export function createNightElevatorGame(context) {
  const { container, onScore, onGameOver } = context;
  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, VIEW.W, VIEW.H);
  const audio = createElevatorAudio();

  let state = 'title'; // title | note | travel | opening | inspect | entering | closing | scare | result | dawn
  let st = 0; // 目前狀態經過秒數
  let t = 0;
  let hour = 0;
  let index = 0;
  let plan = [];
  let score = 0;
  let charms = MAX_CHARMS;
  let streak = 0;
  let correct = 0;
  let hourClean = true;
  let passenger = null;
  let hall = { seed: 0, prop: 'shoes' };
  let floor = 1;
  let fromFloor = 1;
  let open = 0;
  let timeLeft = 0;
  let timeMax = 1;
  let outcome = null; // { ok, title, why }
  let bubble = null; // { text, life, intercom }
  let intercomAt = 0;
  let intercomText = '';
  let handprint = 0;
  let lurker = 0;
  let lurkAt = 0;
  let lampDip = 0;
  let dipAt = 0;
  let heartTimer = 0;
  let syncTimer = 0;
  let showBook = false;
  let deadNames = [];
  let shake = 0;
  let aimId = null;
  const light = { x: 180, y: 290, tx: 180, ty: 290 };
  const keys = { up: false, down: false, left: false, right: false };

  const active = () => loop.isRunning() && !loop.isPaused();
  const setState = (s) => { state = s; st = 0; };
  const rulesNow = () => RULES.filter((r) => r.hour <= hour);

  function addScore(n) {
    score += n;
    onScore(score);
  }

  function resetGame() {
    hour = 0;
    index = 0;
    score = 0;
    charms = MAX_CHARMS;
    streak = 0;
    correct = 0;
    passenger = null;
    floor = 1;
    open = 0;
    t = 0;
    bubble = null;
    outcome = null;
    handprint = 0;
    lurker = 0;
    lampDip = 0;
    shake = 0;
    aimId = null;
    showBook = false;
    deadNames = shuffle([...NAMES]).slice(0, 3);
    light.x = light.tx = 180;
    light.y = light.ty = 290;
    Object.keys(keys).forEach((k) => (keys[k] = false));
    onScore(0);
    setState('title');
  }

  /** 每小時固定 5 人，其中 2–3 位不是人；當小時的新守則一定會出現 */
  function beginHour() {
    const ghosts = Math.random() < 0.5 ? 2 : 3;
    const fresh = RULES.filter((r) => r.hour === hour).map((r) => r.id);
    const tells = [...shuffle(fresh), ...shuffle(rulesNow().map((r) => r.id).filter((id) => !fresh.includes(id)))];
    while (tells.length < ghosts) tells.push(pick(fresh));
    plan = shuffle([...tells.slice(0, ghosts), ...Array(PER_HOUR - ghosts).fill(null)]);
    index = 0;
    hourClean = true;
    setState('note');
    audio.page();
  }

  function makePassenger(tell) {
    const base = pick(LOOKS.filter((l) => !passenger || l.top !== passenger.look.top));
    const name = tell === 'dead' ? pick(deadNames) : pick(NAMES.filter((n) => !deadNames.includes(n)));
    const home = pick(FLOORS.filter((f) => f !== floor));
    return {
      ghost: Boolean(tell),
      tell,
      line: tell === 'fourth' ? `我是${name}，我要去四樓。${pick(LINES)}` : `我是${name}，我要去${home}樓。${pick(LINES)}`,
      look: { scale: 1, hairColor: '#1c1715', ...base, skin: pick(SKINS), tilt: (Math.random() - 0.5) * 0.08 },
      phase: Math.random() * 3,
      eyeX: 0,
      creep: 0,
      enter: 0,
      talk: 0
    };
  }

  function nextPassenger() {
    fromFloor = floor;
    floor = pick(FLOORS.filter((f) => f !== fromFloor));
    hall = { seed: floor, prop: pick(['shoes', 'plant', 'burner', 'trike', 'none']) };
    passenger = makePassenger(plan[index]);
    timeMax = 17 - hour;
    timeLeft = timeMax;
    bubble = null;
    intercomAt = 0;
    if (passenger.tell === 'intercom') {
      intercomAt = 1.2;
      intercomText = pick(['這位我認識，讓他進來。', '快放他進來，沒關係的。', '他是住戶，直接放行就好。']);
    } else if (hour === 5 && Math.random() < 0.4) {
      intercomAt = 1.2;
      intercomText = pick(['天快亮了，再撐一下。', '記得檢查每一位乘客。', '辛苦了，今晚很安靜吧。']);
    }
    lurkAt = hour >= 1 && Math.random() < 0.3 ? 2 + Math.random() * 3 : 0;
    dipAt = hour >= 2 && Math.random() < 0.35 ? 2.5 + Math.random() * 3 : 0;
    setState('travel');
  }

  function ask() {
    if (state !== 'inspect' || passenger.talk > 0) return;
    bubble = { text: passenger.line, life: 4.5 };
    passenger.talk = 1;
    audio.voice();
  }

  function reward(base) {
    streak++;
    correct++;
    const pts = base + Math.round((timeLeft / timeMax) * 60) + Math.min(streak - 1, 10) * 12;
    addScore(pts);
    return pts;
  }

  function loseCharm() {
    charms--;
    streak = 0;
    hourClean = false;
  }

  function admit(auto = false) {
    if (state !== 'inspect') return;
    audio.click();
    if (passenger.ghost) {
      loseCharm();
      outcome = { ok: false, title: auto ? '他自己走進來了…' : '你放他進來了', why: whyOf(passenger.tell) };
      setState('scare');
      audio.scream(gentleMode);
      shake = gentleMode ? 0 : 1;
      return;
    }
    if (auto) {
      streak = 0;
      outcome = { ok: true, title: '他等不及，自己進來了', why: '猶豫太久，這位沒有計分' };
    } else {
      outcome = { ok: true, title: `平安送達  +${reward(100)}`, why: '「謝謝你，晚安。」' };
    }
    setState('entering');
    audio.safe();
  }

  function deny() {
    if (state !== 'inspect') return;
    audio.click();
    if (passenger.ghost) {
      outcome = { ok: true, title: `擋下來了  +${reward(150)}`, why: whyOf(passenger.tell) };
    } else {
      loseCharm();
      outcome = { ok: false, title: '你把活人留在走廊', why: '他沒有違反任何一條守則' };
    }
    setState('closing');
    audio.door();
  }

  function advance() {
    if (charms <= 0) {
      end(`撐到凌晨 ${clock()} · 判斷正確 ${correct} 位`);
      return;
    }
    index++;
    if (index < PER_HOUR) {
      nextPassenger();
      return;
    }
    addScore(hourClean ? 300 : 100);
    if (hour >= 5) {
      addScore(charms * 500);
      passenger = null;
      bubble = null;
      hall = { seed: 1, prop: 'plant' };
      setState('dawn');
      audio.dawn();
      return;
    }
    if (hourClean && charms < MAX_CHARMS) charms++; // 整小時零失誤補回一張平安符
    hour++;
    beginHour();
  }

  function end(meta) {
    render();
    loop.stop();
    audio.suspend();
    onGameOver(score, meta);
  }

  function clock() {
    if (state === 'dawn') return '06:00';
    return `0${hour}:${String(Math.min(index, PER_HOUR - 1) * 12).padStart(2, '0')}`;
  }

  /** 推進標題、字條、結果等「點一下繼續」的畫面；有處理才回傳 true */
  function confirm() {
    if (state === 'title') {
      audio.startDrone();
      audio.ding();
      beginHour();
      return true;
    }
    if (state === 'note' && st > 0.5) {
      audio.click();
      nextPassenger();
      return true;
    }
    if (state === 'result' && st > 0.45) {
      advance();
      return true;
    }
    if (state === 'dawn' && st > 2) {
      end(`撐到天亮！平安符剩 ${charms} 張 · 判斷正確 ${correct} 位`);
      return true;
    }
    return false;
  }

  function closeBook() {
    showBook = false;
    audio.page();
  }

  function update(dt) {
    t += dt;
    syncTimer -= dt;
    if (syncTimer <= 0 && state !== 'title') {
      syncTimer = 0.5;
      audio.sync();
      audio.tension(state === 'inspect' ? 1 - timeLeft / timeMax : 0);
    }
    if (showBook) return;

    st += dt;
    shake = Math.max(0, shake - dt * 1.4);
    handprint = Math.max(0, handprint - dt * 0.35);
    lurker = Math.max(0, lurker - dt * 1.1);
    lampDip = Math.max(0, lampDip - dt * 1.3);

    const mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    moveLight(light.tx + mx * 260 * dt, light.ty + my * 300 * dt);
    const k = Math.min(1, dt * 16);
    light.x += (light.tx - light.x) * k;
    light.y += (light.ty - light.y) * k;

    if (bubble) {
      bubble.life -= dt;
      if (bubble.life <= 0) bubble = null;
    }
    if (passenger) {
      passenger.talk = Math.max(0, passenger.talk - dt);
      passenger.eyeX = Math.max(-1.6, Math.min(1.6, (light.x - 180) / 40));
    }

    if (state === 'travel') {
      open = 0;
      if (st >= 1.5) {
        audio.ding();
        audio.door();
        setState('opening');
      }
    } else if (state === 'opening') {
      open = Math.min(1, st / 0.6);
      if (st >= 0.6) setState('inspect');
    } else if (state === 'inspect') {
      updateInspect(dt);
    } else if (state === 'entering') {
      passenger.enter = Math.min(1, st / 0.6);
      open = st < 0.5 ? 1 : Math.max(0, 1 - (st - 0.5) / 0.45);
      if (st >= 0.95) setState('result');
    } else if (state === 'closing') {
      open = Math.max(0, 1 - st / 0.42);
      if (st >= 0.6) {
        if (passenger.ghost) {
          handprint = 1.1;
          shake = 0.5;
          audio.bang();
        } else {
          audio.sorrow();
        }
        setState('result');
      }
    } else if (state === 'scare') {
      if (st >= (gentleMode ? 0.5 : 1.05)) setState('result');
    } else if (state === 'result') {
      open = 0;
      if (st >= (outcome.ok ? 1.5 : 2.8)) advance();
    } else if (state === 'dawn') {
      open = Math.min(1, st / 1.4);
      if (st >= 8) confirm();
    }
  }

  function updateInspect(dt) {
    open = 1;
    timeLeft -= dt;
    // 沒被照到時，它們會慢慢靠近
    const lit = Math.abs(light.x - 180) < 70 && light.y > 190;
    if (passenger.ghost && hour >= 1 && !lit) passenger.creep = Math.min(0.16, passenger.creep + dt * 0.045);
    if (intercomAt > 0 && st >= intercomAt) {
      intercomAt = 0;
      bubble = { text: intercomText, life: 4.5, intercom: true };
      audio.intercom();
    }
    if (lurkAt > 0 && st >= lurkAt) {
      lurkAt = 0;
      lurker = 1.2;
      audio.whisper();
    }
    if (dipAt > 0 && st >= dipAt) {
      dipAt = 0;
      lampDip = 1;
    }
    if (timeLeft < timeMax * 0.4) {
      heartTimer -= dt;
      if (heartTimer <= 0) {
        heartTimer = 0.5 + (timeLeft / timeMax) * 1.2;
        audio.heartbeat();
      }
    }
    if (timeLeft <= 0) admit(true);
  }

  // ==================== 繪製 ====================
  function button(b, label, sub, color, enabled) {
    ctx.save();
    ctx.globalAlpha = enabled ? 1 : 0.35;
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    g.addColorStop(0, color[0]);
    g.addColorStop(1, color[1]);
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const cy = b.y + b.h / 2;
    text(ctx, label, b.x + b.w / 2, sub ? cy - 10 : cy + 1, 20, '#fffaf0');
    if (sub) text(ctx, sub, b.x + b.w / 2, cy + 17, 12, 'rgba(255,250,240,0.78)', 'center', 'normal');
    ctx.restore();
  }

  function paper(x, y, w, h) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x + 5, y + 7, w, h);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#e6dcc0');
    g.addColorStop(1, '#c3b48d');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }

  function drawRuleList(list, x, y) {
    let cy = y;
    for (const r of list) {
      const color = r.hour === hour ? '#9c1c14' : '#3a2e20';
      text(ctx, `${RULES.indexOf(r) + 1}.`, x, cy, 16, color, 'left');
      for (const ln of wrap(r.text, 13)) {
        text(ctx, ln, x + 24, cy, 16, color, 'left');
        cy += 22;
      }
      cy += 8;
    }
    return cy;
  }

  function render() {
    const lamp = Math.max(0, (0.82 + Math.sin(t * 2.1) * 0.06 + Math.sin(t * 7.3) * 0.04) * (1 - lampDip * 0.95));
    const env = { lamp, lurker, cold: hour >= 4, dawn: state === 'dawn' };
    const moving = state === 'travel';
    ctx.fillStyle = '#07090b';
    ctx.fillRect(0, 0, VIEW.W, VIEW.H);

    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 6, (Math.random() - 0.5) * shake * 6);
    if (moving) ctx.translate(0, Math.sin(t * 31) * 0.5);

    if (open > 0) {
      drawHall(ctx, hall, t, env);
      if (passenger) drawPassenger(ctx, passenger, t, env);
      drawDarkness(ctx, light, env);
    }
    let shown = floor;
    if (moving) {
      shown = Math.round(fromFloor + (floor - fromFloor) * Math.min(1, st / 1.3));
      if (shown === 4) shown = 5;
    }
    drawCabin(ctx, {
      open, floor, floorText: `${shown}F`, moving, up: floor > fromFloor,
      handprint, names: hour >= 3 ? deadNames : null, intercom: Boolean(bubble?.intercom)
    });
    drawMirror(ctx, passenger, t, open > 0.5 && state !== 'dawn');
    drawFilm(ctx, state === 'inspect' ? Math.max(0, 0.45 - (timeLeft / timeMax) * 1.1) : 0);

    // 守則本
    const bk = BTN.book;
    ctx.fillStyle = '#7a2a20';
    rr(ctx, bk.x, bk.y, bk.w, bk.h, 5);
    ctx.fill();
    ctx.fillStyle = '#e6dcc0';
    ctx.fillRect(bk.x + 6, bk.y + 8, bk.w - 12, bk.h - 16);
    text(ctx, '守則', bk.x + bk.w / 2, bk.y + 26, 15, '#7a1f18');
    text(ctx, '點我看', bk.x + bk.w / 2, bk.y + 45, 11, '#4a3a28');
    ctx.restore();

    drawHud();
    if (bubble && state === 'inspect') drawBubble();

    if (state === 'scare') drawScare(ctx, Math.min(1, st / 0.3), t, gentleMode);
    if (state === 'result') drawOutcome();
    if (state === 'title') drawTitle();
    if (state === 'note') drawNote();
    if (state === 'dawn' && st > 1) drawDawn();
    if (showBook) drawBook();
  }

  function drawHud() {
    ctx.fillStyle = '#0b0e11';
    ctx.fillRect(0, 0, VIEW.W, 38);
    ctx.fillRect(0, 472, VIEW.W, 108);
    text(ctx, clock(), 12, 20, 18, '#f0c674', 'left');
    if (streak >= 2) text(ctx, `連續正確 ${streak}`, 180, 20, 13, '#9fd8c0');
    for (let i = 0; i < MAX_CHARMS; i++) {
      const x = 292 + i * 22;
      ctx.globalAlpha = i < charms ? 1 : 0.2;
      ctx.fillStyle = '#d9a52e';
      ctx.fillRect(x, 6, 15, 26);
      text(ctx, '符', x + 7.5, 19.5, 11, '#8f1d16');
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#23292d';
    ctx.fillRect(0, 472, VIEW.W, 6);
    const on = state === 'inspect';
    if (on) {
      const r = Math.max(0, timeLeft / timeMax);
      ctx.fillStyle = r > 0.4 ? '#7fb8a4' : '#d1483a';
      ctx.fillRect(0, 472, VIEW.W * r, 6);
    }
    button(BTN.ask, '詢問', '按鍵 1', ['#3f5566', '#253440'], on);
    button(BTN.admit, '放行', '按鍵 2', ['#3d7a5c', '#1f4836'], on);
    button(BTN.deny, '關門', '按鍵 3', ['#9a3a30', '#5c1d18'], on);
  }

  function drawBubble() {
    const lines = wrap(bubble.text, 13);
    const head = bubble.intercom ? 17 : 0;
    ctx.globalAlpha = Math.min(1, bubble.life * 2.5);
    rr(ctx, 68, 78, 224, 16 + lines.length * 20 + head, 8);
    ctx.fillStyle = bubble.intercom ? 'rgba(64,10,10,0.95)' : 'rgba(10,14,18,0.94)';
    ctx.fill();
    ctx.strokeStyle = bubble.intercom ? '#ff5a4d' : 'rgba(220,235,240,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (head) text(ctx, '內線電話', 78, 92, 12, '#ff9c92', 'left');
    lines.forEach((ln, i) => text(ctx, ln, 78, 97 + head + i * 20, 15, '#f3f0e6', 'left', 'normal'));
    ctx.globalAlpha = 1;
  }

  function drawOutcome() {
    rr(ctx, 36, 222, 288, 96, 10);
    ctx.fillStyle = 'rgba(6,9,12,0.93)';
    ctx.fill();
    ctx.strokeStyle = outcome.ok ? '#7fb8a4' : '#d1483a';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, outcome.title, 180, 254, 20, outcome.ok ? '#b9ecd6' : '#ff8d80');
    text(ctx, outcome.why, 180, 288, 16, '#ece6d6', 'center', 'normal');
  }

  function drawTitle() {
    ctx.fillStyle = 'rgba(4,6,9,0.82)';
    ctx.fillRect(0, 0, VIEW.W, VIEW.H);
    // 門縫透出的紅光
    const slit = ctx.createLinearGradient(140, 0, 220, 0);
    slit.addColorStop(0, 'rgba(170,30,22,0)');
    slit.addColorStop(0.5, `rgba(220,60,40,${0.28 + Math.sin(t * 1.4) * 0.07})`);
    slit.addColorStop(1, 'rgba(170,30,22,0)');
    ctx.fillStyle = slit;
    ctx.fillRect(140, 0, 80, VIEW.H);
    text(ctx, '深夜電梯', 180, 112, 54, '#f2e9d8');
    text(ctx, '守則', 180, 176, 54, '#e0574a');
    ['農曆七月，你替福安大樓值夜班。', '電梯門一開，先照清楚再決定。', '看錯三次，就等不到天亮了。'].forEach((ln, i) =>
      text(ctx, ln, 180, 254 + i * 29, 17, '#ddd6c6', 'center', 'normal'));
    button(BTN.start, '開始值班', '', ['#9a3a30', '#5c1d18'], true);
    const m = BTN.mode;
    rr(ctx, m.x, m.y, m.w, m.h, 10);
    ctx.fillStyle = '#171c20';
    ctx.fill();
    ctx.strokeStyle = '#5c666c';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, `突發驚嚇：${gentleMode ? '關閉' : '開啟'}（點此切換）`, 180, m.y + 21, 15, '#e2ddcf', 'center', 'normal');
    text(ctx, '含鬼怪、巨響與突然出現的臉孔', 180, 532, 13, '#a8a294', 'center', 'normal');
  }

  function drawNote() {
    ctx.fillStyle = 'rgba(3,5,8,0.8)';
    ctx.fillRect(0, 0, VIEW.W, VIEW.H);
    ctx.save();
    ctx.translate(0, Math.max(0, 1 - st * 4) * 40);
    paper(30, 96, 300, 380);
    text(ctx, `凌晨 ${hour} 點`, 50, 130, 25, '#2b2116', 'left');
    HOUR_NOTES[hour].forEach((ln, i) => text(ctx, ln, 50, 170 + i * 25, 16, '#4d3f2c', 'left', 'normal'));
    text(ctx, '新守則', 50, 238, 14, '#9c1c14', 'left');
    const y = drawRuleList(RULES.filter((r) => r.hour === hour), 50, 266);
    const tips = hour === 0
      ? ['拖曳手電筒照亮乘客，', '再決定「放行」或「關門」。', '臉色差、戴口罩都不算違規。']
      : ['之前的守則仍然有效。'];
    tips.forEach((ln, i) => text(ctx, ln, 50, y + 14 + i * 23, 15, '#5f4f36', 'left', 'normal'));
    if (st > 0.5) text(ctx, '點一下繼續', 180, 450, 17, '#9c1c14');
    ctx.restore();
  }

  function drawBook() {
    ctx.fillStyle = 'rgba(3,5,8,0.88)';
    ctx.fillRect(0, 0, VIEW.W, VIEW.H);
    paper(30, 50, 300, 490);
    text(ctx, '夜班電梯守則', 180, 82, 22, '#2b2116');
    drawRuleList(rulesNow(), 50, 122);
    text(ctx, '點一下闔上（時間暫停中）', 180, 520, 14, '#5f4f36', 'center', 'normal');
  }

  function drawDawn() {
    ctx.globalAlpha = Math.min(1, (st - 1) / 0.8);
    rr(ctx, 32, 196, 296, 178, 12);
    ctx.fillStyle = 'rgba(24,16,10,0.9)';
    ctx.fill();
    text(ctx, '天亮了', 180, 234, 34, '#fbe0a6');
    text(ctx, `判斷正確 ${correct} / ${PER_HOUR * HOUR_NOTES.length} 位`, 180, 280, 17, '#f3ead6', 'center', 'normal');
    text(ctx, `平安符剩 ${charms} 張  +${charms * 500}`, 180, 308, 17, '#f3ead6', 'center', 'normal');
    if (st > 2) text(ctx, '點一下交班', 180, 346, 15, '#e8a33d');
    ctx.globalAlpha = 1;
  }

  // ==================== 輸入 ====================
  function moveLight(x, y) {
    light.tx = Math.max(VIEW.door.x, Math.min(VIEW.door.x + VIEW.door.w, x));
    light.ty = Math.max(VIEW.door.y, Math.min(460, y));
  }

  const aim = (e, p) => moveLight(p.x, p.y - (e.pointerType === 'touch' ? 40 : 0)); // 觸控時光圈上移，避免被手指擋住

  const onDown = (e) => {
    if (!active()) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    if (showBook) {
      closeBook();
      return;
    }
    if (state === 'title') {
      if (inside(p, BTN.mode)) {
        gentleMode = !gentleMode;
        audio.click();
      } else if (inside(p, BTN.start)) {
        confirm();
      }
      return;
    }
    if (confirm()) return;
    if (inside(p, BTN.book) && state !== 'note' && state !== 'dawn') {
      showBook = true;
      audio.page();
    } else if (inside(p, BTN.ask)) ask();
    else if (inside(p, BTN.admit)) admit();
    else if (inside(p, BTN.deny)) deny();
    else if (p.y < 472) {
      aimId = e.pointerId;
      aim(e, p);
    }
  };
  const onMove = (e) => {
    if (!active() || (e.pointerType !== 'mouse' && e.pointerId !== aimId)) return;
    const p = toLocalCoords(e.clientX, e.clientY);
    if (p.y < 472 || e.pointerId === aimId) aim(e, p);
  };
  const onUp = (e) => {
    if (e.pointerId === aimId) aimId = null;
  };
  const onKey = (e) => {
    if (!active() || e.repeat) return;
    const code = e.code.replace('Numpad', 'Digit');
    if (code === 'KeyR' && !['title', 'note', 'dawn'].includes(state)) {
      showBook = !showBook;
      audio.page();
    } else if (!showBook) {
      if (code === 'Digit1') ask();
      else if (code === 'Digit2') admit();
      else if (code === 'Digit3') deny();
    }
  };

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      audio.resume();
      loop.start();
    },
    pause() {
      Object.keys(keys).forEach((k) => (keys[k] = false));
      aimId = null;
      audio.suspend();
      loop.pause();
    },
    resume() {
      audio.resume();
      loop.resume();
    },
    destroy() {
      loop.stop();
      audio.destroy();
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (action in keys) {
        keys[action] = pressed && active();
      } else if (action === 'action' && pressed && active()) {
        if (showBook) closeBook();
        else if (!confirm()) ask();
      }
    }
  };
}
