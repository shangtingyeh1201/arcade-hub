/**
 * 踩地雷的畫面：版面、鏡頭（縮放與拖曳）、方塊貼圖、特效
 * - 畫布自己排滿整個遊戲區，直的手機會把 30×16 的盤面轉成 16×30
 * - 格子太小點不準時，會先放大到好點的大小，再用拖曳看其他地方
 */

const FONT = 'system-ui, -apple-system, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
const DIGIT = '"Segoe UI Black", "SF Pro Rounded", "Arial Black", Roboto, system-ui, sans-serif';
const INK = ['', '#1d5fe0', '#137a38', '#d92a1c', '#5a22b8', '#9a3412', '#0b7285', '#1f2937', '#6b7280'];
const SKINS = [
  { hi: '#6fdc9f', lo: '#33ad6b', edge: '#1b7044' },
  { hi: '#7ab6ff', lo: '#3a7fec', edge: '#1f4fa8' },
  { hi: '#ab8dff', lo: '#6f49e6', edge: '#40239a' }
];
const GOLD = '#ffd45c';
const NOTE_GAP = 10; // 對話框離盤面邊緣多遠
const EASY = 35; // 手指好點的格子大小
const TINY = 21; // 比這更小就先放大再點
const BIG = 58;
const MARGIN = 10;
const LIFT = 0.17; // 蓋子掀開的時間
const SEGMENTS = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd', '-': 'g' };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (k) => 1 - (1 - k) ** 3;

export function createView(container) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const touch = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  // 大廳會把遊戲畫布等比例縮放，這裡用最小寬高撐滿，格子才會清楚
  Object.assign(canvas.style, {
    minWidth: '100%',
    minHeight: '100%',
    border: '0',
    borderRadius: '0',
    boxShadow: 'none',
    background: 'transparent',
    touchAction: 'none',
    userSelect: 'none',
    webkitUserSelect: 'none',
    webkitTouchCallout: 'none'
  });
  container.appendChild(canvas);

  // 手機切走再回來或顯示卡重新啟動時，瀏覽器可能把圖都清掉：存起來的圖全部丟掉，整張重畫
  let onWiped = null;
  function wiped(e) {
    if (e && e.target !== canvas && ![sheet?.image, plan?.image, minimap].includes(e.target)) return; // 已經換掉的舊圖
    sheet = plan = minimap = null;
    stale = true;
    onWiped?.();
  }
  const watch = (c) => c.addEventListener?.('contextrestored', wiped);
  watch(canvas);
  // 有些瀏覽器（例如 iPhone 的 Safari）可能不會通知圖被清掉了：那就在切回來時重畫一次
  const silent = typeof HTMLElement !== 'undefined' && !('oncontextrestored' in HTMLElement.prototype);
  const onBack = () => document.hidden || wiped();
  if (silent) document.addEventListener('visibilitychange', onBack);

  let cw = 0;
  let ch = 0;
  let dpr = 1;
  let w = 30;
  let h = 16;
  let cols = 30;
  let rows = 16;
  let flip = false;
  let fit = 20; // 整盤剛好放得下的格子大小
  let home = 20; // 平常玩的格子大小
  let glide = null;
  let speed = null; // 放手後繼續滑一小段
  let area = { x: 0, y: 0, w: 0, h: 0 };
  let panel = { x: 0, y: 0, w: 0, h: 0 };
  let info = { x: 0, y: 0, w: 0, h: 0 };
  let tools = { x: 0, y: 0, w: 0, h: 0 };
  let side = false;
  let buttons = [];
  let noteBox = null;
  let stale = true; // 版面換了，整張重畫
  const drawn = { info: '', tools: '', map: '' }; // 上次畫的內容，沒變就不重畫
  const cam = { s: 20, x: 0, y: 0 };

  // ==================== 版面 ====================
  function measure() {
    const nw = container.clientWidth || 360;
    const nh = container.clientHeight || 560;
    const real = window.devicePixelRatio || 1;
    // 畫布太大手機會畫不動：解析度夠清楚就好
    const want = Math.min(3, real < 1.5 ? 2 : real, Math.sqrt((touch ? 1.7e6 : 4.5e6) / (nw * nh)));
    if (nw === cw && nh === ch && Math.abs(want - dpr) < 0.01) return false;
    cw = nw;
    ch = nh;
    dpr = want;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    stale = true;
    return true;
  }

  const snap = (v) => Math.round(v * dpr) / dpr;

  function arrange() {
    side = cw > ch * 1.2 && ch < 470;
    const low = ch < 500;
    const top = side ? 0 : low ? 46 : 54;
    const bottom = side ? 0 : low ? 54 : 62;
    const left = side ? 98 : 0;
    const right = side ? 108 : 0;
    const roomW = cw - left - right;
    const roomH = ch - top - bottom;
    const size = (a, b) => Math.min((roomW - MARGIN * 2) / a, (roomH - MARGIN * 2) / b);
    flip = size(h, w) > size(w, h);
    cols = flip ? h : w;
    rows = flip ? w : h;
    fit = Math.floor(Math.min(BIG, size(cols, rows)) * dpr) / dpr;
    home = fit >= (touch ? EASY - 7 : 17) ? fit : snap(touch ? EASY : 22);
    // 盤面比畫面小時，上下的資訊列貼著盤面，不要散得很開
    const roomy = home === fit;
    const boardW = roomy ? cols * fit + MARGIN * 2 : roomW;
    const boardH = roomy ? rows * fit + MARGIN * 2 : roomH;
    const wide = Math.min(cw, Math.max(boardW, side ? 0 : 372) + left + right);
    const tall = Math.min(ch, side ? ch : boardH + top + bottom);
    panel = { x: Math.round((cw - wide) / 2), y: Math.round((ch - tall) / 2), w: Math.round(wide), h: Math.round(tall) };
    area = { x: panel.x + left, y: panel.y + top, w: panel.w - left - right, h: panel.h - top - bottom };
    info = side ? { x: panel.x, y: panel.y, w: left, h: panel.h } : { x: panel.x, y: panel.y, w: panel.w, h: top };
    tools = side
      ? { x: panel.x + panel.w - right, y: panel.y, w: right, h: panel.h }
      : { x: panel.x, y: panel.y + panel.h - bottom, w: panel.w, h: bottom };
  }

  function setBoard(nw, nh) {
    w = nw;
    h = nh;
    arrange();
    cam.s = home;
    glide = speed = null;
    aimAt(cols / 2, rows / 2);
    minimap = null;
    stale = true;
  }

  /** 畫面大小改變（轉手機、拉視窗）：重新排版，但繼續看著同一格 */
  function resize() {
    if (!measure()) return false;
    const eye = lookingAt();
    const zoomed = cam.s >= home;
    arrange();
    cam.s = zoomed ? home : clamp(cam.s, fit, home);
    glide = speed = null;
    const [c, r] = flip === eye.flip ? [eye.c, eye.r] : [eye.r, eye.c];
    aimAt(c, r);
    return true;
  }

  const lookingAt = () => ({
    c: (area.x + area.w / 2 - cam.x) / cam.s,
    r: (area.y + area.h / 2 - cam.y) / cam.s,
    flip
  });

  // ==================== 鏡頭 ====================
  function keepInside(at) {
    const bw = cols * at.s;
    const bh = rows * at.s;
    at.x = bw + MARGIN * 2 <= area.w + 1 ? area.x + (area.w - bw) / 2 : clamp(at.x, area.x + area.w - bw - MARGIN, area.x + MARGIN);
    at.y = bh + MARGIN * 2 <= area.h + 1 ? area.y + (area.h - bh) / 2 : clamp(at.y, area.y + area.h - bh - MARGIN, area.y + MARGIN);
    return at;
  }

  function aimAt(c, r) {
    cam.x = area.x + area.w / 2 - c * cam.s;
    cam.y = area.y + area.h / 2 - r * cam.s;
    keepInside(cam);
    cam.x = snap(cam.x);
    cam.y = snap(cam.y);
  }

  function pan(dx, dy) {
    glide = null;
    cam.x += dx;
    cam.y += dy;
    keepInside(cam);
  }

  /** 以畫面上的 (px, py) 為中心縮放 */
  function zoomAt(px, py, size) {
    glide = null;
    const s = clamp(size, Math.min(fit, home), BIG);
    const k = s / cam.s;
    cam.x = px - (px - cam.x) * k;
    cam.y = py - (py - cam.y) * k;
    cam.s = s;
    keepInside(cam);
  }

  /** 把 (c, r) 放在畫面中間時，鏡頭要在哪裡 */
  function aimed(c, r, size) {
    const s = snap(size);
    const to = keepInside({ s, x: area.x + area.w / 2 - c * s, y: area.y + area.h / 2 - r * s });
    to.x = snap(to.x);
    to.y = snap(to.y);
    return to;
  }

  function flyTo(c, r, size, time = 0.26) {
    speed = null;
    glide = { from: { ...cam }, to: aimed(c, r, size), t: 0, time };
  }

  const canPan = () => cols * cam.s + MARGIN * 2 > area.w + 1 || rows * cam.s + MARGIN * 2 > area.h + 1;
  const canZoom = () => home > fit;
  const isTiny = () => cam.s < TINY && canZoom();

  function toggleMap() {
    const eye = lookingAt();
    if (cam.s > fit + 0.5) flyTo(cols / 2, rows / 2, fit);
    else flyTo(eye.c, eye.r, home);
  }

  const place = (i) => {
    const x = i % w;
    const y = Math.floor(i / w);
    return flip ? [y, x] : [x, y];
  };
  const index = (c, r) => (flip ? c * w + r : r * w + c);

  /** 把這幾格一起放到畫面中間，說明的對話框放在不會蓋住它們的那一邊 */
  function frame(cells, note) {
    const still = !canPan() && !isTiny();
    const at = cells.map(place);
    const middle = (k) => (Math.min(...at.map((p) => p[k])) + Math.max(...at.map((p) => p[k])) + 1) / 2;
    const size = Math.max(home, cam.s);
    let best = null;
    if (note) {
      note.cells = cells;
      noteSize(note);
    }
    for (const side of note ? ['bottom', 'top'] : ['']) {
      // 對話框佔掉一邊，所以對準剩下那塊的中間
      const gap = side ? ((note.tall + NOTE_GAP) / 2 / size) * (side === 'bottom' ? 1 : -1) : 0;
      const eye = still ? cam : aimed(middle(0), middle(1) + gap, size);
      const bad = side ? covered(note, side, eye) : 0;
      if (!best || bad < best.bad - 0.01) best = { side, eye, bad };
    }
    if (note) note.at = best.side;
    if (still) return;
    speed = null;
    glide = { from: { ...cam }, to: best.eye, t: 0, time: 0.26 };
  }

  /** 鍵盤移動時，讓游標留在畫面裡 */
  function show(i) {
    const [c, r] = place(i);
    const x = cam.x + (c + 0.5) * cam.s;
    const y = cam.y + (r + 0.5) * cam.s;
    const edge = Math.min(cam.s * 1.6, area.w / 3, area.h / 3);
    const inside = x > area.x + edge && x < area.x + area.w - edge && y > area.y + edge && y < area.y + area.h - edge;
    if (inside || (!canPan() && !isTiny())) return;
    if (isTiny()) {
      flyTo(c + 0.5, r + 0.5, home);
      return;
    }
    const nx = clamp(x, area.x + edge, area.x + area.w - edge) - x;
    const ny = clamp(y, area.y + edge, area.y + area.h - edge) - y;
    const eye = lookingAt();
    flyTo(eye.c - nx / cam.s, eye.r - ny / cam.s, cam.s, 0.12);
  }

  function toLocal(e) {
    const box = canvas.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * cw, y: ((e.clientY - box.top) / box.height) * ch };
  }

  function cellAt(x, y) {
    if (x < area.x || y < area.y || x >= area.x + area.w || y >= area.y + area.h) return -1;
    const c = Math.floor((x - cam.x) / cam.s);
    const r = Math.floor((y - cam.y) / cam.s);
    return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : index(c, r);
  }

  function buttonAt(x, y) {
    const hit = buttons.find((b) => x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 5 && y <= b.y + b.h + 5);
    return hit ? hit.name : null;
  }

  const onNote = (x, y) => Boolean(noteBox && x >= noteBox.x && x <= noteBox.x + noteBox.w && y >= noteBox.y && y <= noteBox.y + noteBox.h);

  // ==================== 特效 ====================
  let sparks = [];
  let rings = [];
  let floats = [];
  let papers = [];
  let shake = 0;

  function boom(i, power = 1) {
    const [c, r] = place(i);
    const x = c + 0.5;
    const y = r + 0.5;
    rings.push({ x, y, t: 0, life: 0.4 + power * 0.12, r: 0.8 + power * 1.7 });
    if (power >= 1) shake = Math.min(1, shake + 0.75);
    const many = Math.min(Math.round(6 + power * 20), 260 - sparks.length);
    for (let k = 0; k < many; k++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.6 + Math.random() * 3.4) * (0.6 + power * 0.7);
      const smoke = k % 4 === 0;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * v * (smoke ? 0.35 : 1),
        vy: Math.sin(a) * v * (smoke ? 0.35 : 1) - (smoke ? 0.6 : 1.2),
        t: 0,
        life: (smoke ? 0.7 : 0.32) + Math.random() * 0.4,
        size: (smoke ? 0.3 : 0.1) + Math.random() * 0.14,
        smoke
      });
    }
  }

  function float(i, str, color = '#ffffff') {
    const [c, r] = place(i);
    floats.push({ x: c + 0.5, y: r + 0.2, str, color, t: 0 });
  }

  function confetti() {
    const tint = ['#ffd45c', '#ff6b6b', '#5ad1ff', '#7be495', '#c79bff', '#ff9ecb'];
    for (let k = 0; k < 90; k++) {
      papers.push({
        x: area.x + Math.random() * area.w,
        y: area.y - Math.random() * 180,
        vx: (Math.random() - 0.5) * 70,
        vy: 120 + Math.random() * 170,
        spin: Math.random() * 6,
        turn: 3 + Math.random() * 7,
        size: 5 + Math.random() * 6,
        color: tint[k % tint.length]
      });
    }
  }

  function calm() {
    sparks = [];
    rings = [];
    floats = [];
    papers = [];
    shake = 0;
  }

  /** 推進動畫，回傳畫面還有沒有在動 */
  function tick(dt) {
    let moving = false;
    if (glide) {
      moving = true;
      glide.t = Math.min(1, glide.t + dt / glide.time);
      const k = ease(glide.t);
      cam.s = glide.from.s + (glide.to.s - glide.from.s) * k;
      cam.x = glide.from.x + (glide.to.x - glide.from.x) * k;
      cam.y = glide.from.y + (glide.to.y - glide.from.y) * k;
      if (glide.t >= 1) glide = null;
    } else if (speed) {
      moving = true;
      const slow = Math.exp(-dt * 5);
      speed.x *= slow;
      speed.y *= slow;
      cam.x += speed.x * dt;
      cam.y += speed.y * dt;
      keepInside(cam);
      if (Math.hypot(speed.x, speed.y) < 14) {
        speed = null;
        cam.x = snap(cam.x);
        cam.y = snap(cam.y);
      }
    }
    if (sparks.length || rings.length || floats.length || papers.length || shake > 0) {
      moving = true;
      for (const p of sparks) {
        p.t += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.smoke ? -0.6 : 7) * dt;
      }
      for (const p of papers) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.spin += p.turn * dt;
      }
      for (const p of rings) p.t += dt;
      for (const p of floats) p.t += dt;
      sparks = sparks.filter((p) => p.t < p.life);
      rings = rings.filter((p) => p.t < p.life);
      floats = floats.filter((p) => p.t < 1);
      papers = papers.filter((p) => p.y < area.y + area.h + 10);
      shake = Math.max(0, shake - dt * 2.4);
    }
    return moving;
  }

  // ==================== 貼圖：每種方塊只畫一次 ====================
  // 深淺交錯的格子各有兩張：TILE、FLAGGED 加 0 或 1；FLOOR 加 0～8 是淺色底的數字，加 9～17 是深色底
  const TILE = 0;
  const FLAGGED = 2;
  const FLOOR = 4;
  const DOWN = 22;
  const FLAG = 23;
  const BOMB = 24;
  const BURST = 25;
  const CROSS = 26;
  const SHADE_TOP = 27;
  const SHADE_LEFT = 28;
  const SPRITES = 29;
  let sheet = null;
  let pinching = false;

  function round(g, x, y, sw, sh, r) {
    g.beginPath();
    g.roundRect(x, y, sw, sh, r);
  }

  function paintTile(g, s, skin, alt, down) {
    const gap = Math.max(1, s * 0.035);
    const lip = down ? s * 0.03 : s * 0.1;
    const top = gap + (down ? s * 0.05 : 0);
    const size = s - gap * 2;
    const r = s * 0.17;
    g.fillStyle = skin.edge;
    round(g, gap, gap, size, size, r);
    g.fill();
    const face = g.createLinearGradient(0, top, 0, s - lip);
    face.addColorStop(0, skin.hi);
    face.addColorStop(0.55, skin.lo);
    face.addColorStop(1, skin.lo);
    g.fillStyle = face;
    round(g, gap, top, size, s - gap - top - lip, r);
    g.fill();
    if (alt || down) {
      g.fillStyle = down ? 'rgba(10,8,40,0.3)' : 'rgba(255,255,255,0.09)';
      round(g, gap, top, size, s - gap - top - lip, r);
      g.fill();
    }
    g.fillStyle = down ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.34)';
    round(g, gap + s * 0.1, top + s * 0.06, size - s * 0.2, s * 0.13, s * 0.07);
    g.fill();
  }

  function paintFloor(g, s, alt) {
    g.fillStyle = alt ? '#e9e1cd' : '#f5efdf';
    g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(96,72,24,0.13)';
    const line = Math.max(1, s * 0.02);
    g.fillRect(0, s - line, s, line);
    g.fillRect(s - line, 0, line, s);
  }

  function paintFlag(g, s) {
    g.lineCap = 'round';
    g.fillStyle = 'rgba(10,6,40,0.3)';
    g.beginPath();
    g.ellipse(s * 0.5, s * 0.79, s * 0.24, s * 0.07, 0, 0, 7);
    g.fill();
    g.strokeStyle = '#fff4d0';
    g.lineWidth = s * 0.08;
    g.beginPath();
    g.moveTo(s * 0.38, s * 0.77);
    g.lineTo(s * 0.38, s * 0.2);
    g.stroke();
    const cloth = g.createLinearGradient(s * 0.38, 0, s * 0.82, 0);
    cloth.addColorStop(0, '#ff7a5c');
    cloth.addColorStop(1, '#e0182d');
    g.fillStyle = cloth;
    g.strokeStyle = '#8f0d1c';
    g.lineWidth = s * 0.03;
    g.beginPath();
    g.moveTo(s * 0.4, s * 0.17);
    g.quadraticCurveTo(s * 0.62, s * 0.16, s * 0.82, s * 0.33);
    g.quadraticCurveTo(s * 0.62, s * 0.45, s * 0.4, s * 0.52);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = GOLD;
    g.beginPath();
    g.arc(s * 0.38, s * 0.17, s * 0.06, 0, 7);
    g.fill();
  }

  function paintMine(g, s) {
    const c = s / 2;
    const r = s * 0.25;
    g.strokeStyle = '#141829';
    g.lineCap = 'round';
    g.lineWidth = s * 0.085;
    g.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 4;
      g.moveTo(c - Math.cos(a) * r * 1.42, c - Math.sin(a) * r * 1.42);
      g.lineTo(c + Math.cos(a) * r * 1.42, c + Math.sin(a) * r * 1.42);
    }
    g.stroke();
    const body = g.createRadialGradient(c - r * 0.35, c - r * 0.4, r * 0.1, c, c, r * 1.1);
    body.addColorStop(0, '#7f8ab0');
    body.addColorStop(0.45, '#2f3652');
    body.addColorStop(1, '#0c0f1d');
    g.fillStyle = body;
    g.beginPath();
    g.arc(c, c, r, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.ellipse(c - r * 0.36, c - r * 0.42, r * 0.24, r * 0.15, -0.7, 0, 7);
    g.fill();
  }

  function paintBurst(g, s) {
    const glow = g.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s * 0.72);
    glow.addColorStop(0, '#ffe9a3');
    glow.addColorStop(0.5, '#ff9a4a');
    glow.addColorStop(1, '#e23a2e');
    g.fillStyle = glow;
    g.fillRect(0, 0, s, s);
  }

  function paintCross(g, s) {
    for (const [color, wide] of [['#ffffff', 0.2], ['#e0182d', 0.11]]) {
      g.strokeStyle = color;
      g.lineWidth = s * wide;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(s * 0.24, s * 0.24);
      g.lineTo(s * 0.76, s * 0.76);
      g.moveTo(s * 0.76, s * 0.24);
      g.lineTo(s * 0.24, s * 0.76);
      g.stroke();
    }
  }

  function getSheet(skinId) {
    // 縮放途中沿用同一套貼圖縮小來畫，停下來才重畫清楚的
    const large = pinching ? Math.max(cam.s, EASY) : glide ? Math.max(glide.from.s, glide.to.s) : cam.s;
    const s = Math.max(8, Math.round(large * dpr));
    if (sheet && sheet.skin === skinId && (sheet.s === s || (pinching && sheet.s >= EASY * dpr))) return sheet;
    const image = document.createElement('canvas');
    watch(image);
    const cell = s + 2;
    image.width = cell * SPRITES;
    image.height = cell;
    const g = image.getContext('2d');
    const skin = SKINS[skinId];
    const digit = (n) => {
      g.font = `900 ${Math.round(s * 0.66)}px ${DIGIT}`;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.fillText(String(n), s / 2, s * 0.755);
      g.fillStyle = INK[n];
      g.fillText(String(n), s / 2, s * 0.735);
    };
    const fade = (wide, tall, dark) => {
      const tone = g.createLinearGradient(0, 0, wide < s ? wide : 0, tall < s ? tall : 0);
      tone.addColorStop(0, `rgba(52,34,8,${dark})`);
      tone.addColorStop(1, 'rgba(52,34,8,0)');
      g.fillStyle = tone;
      g.fillRect(0, 0, wide, tall);
    };
    const paint = {
      [DOWN]: () => paintTile(g, s, skin, false, true),
      [FLAG]: () => paintFlag(g, s),
      [BOMB]: () => paintMine(g, s),
      [BURST]: () => paintBurst(g, s),
      [CROSS]: () => paintCross(g, s),
      [SHADE_TOP]: () => fade(s, s * 0.24, 0.42),
      [SHADE_LEFT]: () => fade(s * 0.14, s, 0.26)
    };
    for (const alt of [0, 1]) {
      paint[TILE + alt] = () => paintTile(g, s, skin, alt);
      paint[FLAGGED + alt] = () => {
        paintTile(g, s, skin, alt);
        paintFlag(g, s);
      };
      for (let n = 0; n < 9; n++) {
        paint[FLOOR + alt * 9 + n] = () => {
          paintFloor(g, s, alt);
          if (n) digit(n);
        };
      }
    }
    Object.entries(paint).forEach(([k, draw]) => {
      g.save();
      g.beginPath();
      g.rect(k * cell, 0, s, s);
      g.clip();
      g.translate(k * cell, 0);
      draw();
      g.restore();
    });
    sheet = { image, s, cell, skin: skinId };
    return sheet;
  }

  // ==================== 小工具 ====================
  function text(str, x, y, size, color, align = 'left', weight = 800) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function box(x, y, bw, bh, r, color) {
    ctx.fillStyle = color;
    round(ctx, x, y, bw, bh, r);
    ctx.fill();
  }

  function heart(x, y, s, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.42);
    ctx.bezierCurveTo(x - s * 0.78, y - s * 0.12, x - s * 0.36, y - s * 0.62, x, y - s * 0.2);
    ctx.bezierCurveTo(x + s * 0.36, y - s * 0.62, x + s * 0.78, y - s * 0.12, x, y + s * 0.42);
    ctx.fill();
  }

  /** 像老遊戲機的紅色數字燈 */
  function led(x, y, str, tall) {
    const dw = tall * 0.54;
    const step = tall * 0.76;
    const pad = tall * 0.24;
    const wide = [...str].reduce((sum, c) => sum + (c === ':' ? tall * 0.3 : step), 0) - (step - dw) + pad * 2;
    box(x, y, wide, tall + pad * 1.6, 7, '#1c0a10');
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    round(ctx, x + 0.5, y + 0.5, wide - 1, tall + pad * 1.6 - 1, 7);
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.lineWidth = tall * 0.125;
    let at = x + pad;
    const y0 = y + pad * 0.8;
    const t = tall * 0.075;
    const g = tall * 0.1;
    const line = { a: [t + g, t, dw - t - g, t], g: [t + g, tall / 2, dw - t - g, tall / 2], d: [t + g, tall - t, dw - t - g, tall - t], f: [t, t + g, t, tall / 2 - g], b: [dw - t, t + g, dw - t, tall / 2 - g], e: [t, tall / 2 + g, t, tall - t - g], c: [dw - t, tall / 2 + g, dw - t, tall - t - g] };
    for (const c of str) {
      if (c === ':') {
        ctx.fillStyle = '#ff5a48';
        ctx.fillRect(at - tall * 0.02, y0 + tall * 0.28, tall * 0.13, tall * 0.13);
        ctx.fillRect(at - tall * 0.02, y0 + tall * 0.62, tall * 0.13, tall * 0.13);
        at += tall * 0.3;
        continue;
      }
      for (const on of [false, true]) {
        ctx.strokeStyle = on ? '#ff5a48' : '#3f141c';
        ctx.beginPath();
        for (const key of 'abcdefg') {
          if ((SEGMENTS[c] || '').includes(key) !== on) continue;
          const [x1, y1, x2, y2] = line[key];
          ctx.moveTo(at + x1, y0 + y1);
          ctx.lineTo(at + x2, y0 + y2);
        }
        ctx.stroke();
      }
      at += step;
    }
    return wide;
  }
  const ledWidth = (str, tall) => [...str].reduce((sum, c) => sum + (c === ':' ? tall * 0.3 : tall * 0.76), 0) - tall * 0.22 + tall * 0.48;

  function face(x, y, r, mood) {
    const skin = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r);
    skin.addColorStop(0, '#fff3a6');
    skin.addColorStop(0.6, '#ffd23f');
    skin.addColorStop(1, '#f2a71b');
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#8a5a0a';
    ctx.lineWidth = Math.max(1, r * 0.09);
    ctx.stroke();
    ctx.strokeStyle = ctx.fillStyle = '#3b2506';
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.14;
    const eye = r * 0.36;
    if (mood === 'cool') {
      box(x - r * 0.72, y - r * 0.34, r * 0.64, r * 0.4, r * 0.14, '#1a1d2e');
      box(x + r * 0.08, y - r * 0.34, r * 0.64, r * 0.4, r * 0.14, '#1a1d2e');
      ctx.fillRect(x - r * 0.8, y - r * 0.3, r * 1.6, r * 0.1);
    } else if (mood === 'hurt') {
      ctx.beginPath();
      for (const s of [-1, 1]) {
        const ex = x + eye * s;
        const d = r * 0.15;
        ctx.moveTo(ex - d, y - r * 0.35);
        ctx.lineTo(ex + d, y - r * 0.05);
        ctx.moveTo(ex + d, y - r * 0.35);
        ctx.lineTo(ex - d, y - r * 0.05);
      }
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x - eye, y - r * 0.18, r * 0.13, 0, 7);
      ctx.arc(x + eye, y - r * 0.18, r * 0.13, 0, 7);
      ctx.fill();
    }
    ctx.beginPath();
    if (mood === 'press') ctx.arc(x, y + r * 0.38, r * 0.17, 0, 7);
    else if (mood === 'hurt') ctx.arc(x, y + r * 0.72, r * 0.36, Math.PI * 1.2, Math.PI * 1.8);
    else ctx.arc(x, y + r * 0.1, r * 0.48, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  function icon(kind, x, y, s, color) {
    ctx.save();
    ctx.translate(x - s / 2, y - s / 2);
    if (kind === 'flag') paintFlag(ctx, s);
    else if (kind === 'bulb') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(s / 2, s * 0.4, s * 0.29, 0, 7);
      ctx.fill();
      round(ctx, s * 0.36, s * 0.6, s * 0.28, s * 0.16, s * 0.04);
      ctx.fill();
      ctx.fillStyle = '#c98a16';
      round(ctx, s * 0.38, s * 0.77, s * 0.24, s * 0.1, s * 0.05);
      ctx.fill();
    } else {
      // 鏟子
      ctx.translate(s / 2, s / 2);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#b98648';
      ctx.lineCap = 'round';
      ctx.lineWidth = s * 0.11;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.42);
      ctx.lineTo(0, s * 0.08);
      ctx.moveTo(-s * 0.12, -s * 0.44);
      ctx.lineTo(s * 0.12, -s * 0.44);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-s * 0.19, s * 0.04);
      ctx.lineTo(s * 0.19, s * 0.04);
      ctx.quadraticCurveTo(s * 0.2, s * 0.34, 0, s * 0.48);
      ctx.quadraticCurveTo(-s * 0.2, s * 0.34, -s * 0.19, s * 0.04);
      ctx.fill();
    }
    ctx.restore();
  }

  function wrap(str, width, size) {
    ctx.font = `700 ${size}px ${FONT}`;
    const fits = (part) => (ctx.measureText(part)?.width ?? part.length * size) <= width;
    if (fits(str)) return [str];
    // 先試著在標點後面換行，兩行差不多長比較好讀
    const cut = [...str.matchAll(/[，。！]/g)]
      .map((m) => m.index + 1)
      .filter((k) => k < str.length && fits(str.slice(0, k)) && fits(str.slice(k)))
      .sort((a, b) => Math.abs(a - str.length / 2) - Math.abs(b - str.length / 2))[0];
    if (cut) return [str.slice(0, cut), str.slice(cut)];
    const lines = [''];
    for (const c of str) {
      const next = lines[lines.length - 1] + c;
      if (fits(next) || '，。！？」'.includes(c)) lines[lines.length - 1] = next;
      else lines.push(c);
    }
    return lines;
  }

  // ==================== 整張畫面 ====================
  let minimap = null;

  // 整盤先畫在一張底圖上，之後只補有變的格子，拖曳時貼一次就好
  let plan = null;

  const isOpen = (st, i) => st.known[i] === 1 && st.clock >= st.openAt[i] && !st.hidden;
  const SHADED_TOP = 64;
  const SHADED_LEFT = 128;
  const MINED = 256;

  /** 這一格靜止時的樣子（一個編號），編號一樣就不用重畫 */
  function lookOf(st, i, c, r) {
    const alt = (c + r) % 2;
    if (isOpen(st, i)) {
      let look = FLOOR + alt * 9 + st.num[i];
      if (r > 0 && !isOpen(st, index(c, r - 1))) look += SHADED_TOP;
      if (c > 0 && !isOpen(st, index(c - 1, r))) look += SHADED_LEFT;
      return look;
    }
    if (st.hidden) return TILE + alt;
    if (st.boomAt[i] <= st.clock) return MINED + (st.known[i] === 2 ? BURST : FLOOR + alt * 9);
    return st.flag[i] && !flagMoving(st, i) ? FLAGGED + alt : TILE + alt;
  }

  const flagMoving = (st, i) => st.clock < st.flagAt[i] + 0.22 || (st.locked === i && st.clock < st.lockedAt + 0.34);

  function paintLook(g, pic, look, x, y, pw, ph) {
    const put = (k) => g.drawImage(pic.image, k * pic.cell, 0, pic.s, pic.s, x, y, pw, ph);
    if (look >= MINED) {
      put(look - MINED);
      put(BOMB);
      return;
    }
    const base = look & 63;
    if (base < FLOOR && g !== ctx) {
      g.fillStyle = '#141a30';
      g.fillRect(x, y, pw, ph);
    }
    put(base);
    if (look & SHADED_TOP) put(SHADE_TOP);
    if (look & SHADED_LEFT) put(SHADE_LEFT);
  }

  function drawBoard(st) {
    const { clock } = st;
    const pic = getSheet(st.level);
    const size = cam.s * dpr;
    const jolt = shake > 0 ? shake * shake * 9 : 0;
    const ox = Math.round((cam.x + (jolt ? (Math.random() - 0.5) * jolt : 0)) * dpr);
    const oy = Math.round((cam.y + (jolt ? (Math.random() - 0.5) * jolt : 0)) * dpr);
    const c0 = clamp(Math.floor((area.x - cam.x) / cam.s), 0, cols - 1);
    const c1 = clamp(Math.floor((area.x + area.w - cam.x) / cam.s), 0, cols - 1);
    const r0 = clamp(Math.floor((area.y - cam.y) / cam.s), 0, rows - 1);
    const r1 = clamp(Math.floor((area.y + area.h - cam.y) / cam.s), 0, rows - 1);

    // 金色外框
    const bx = ox / dpr;
    const by = oy / dpr;
    const bw = cols * cam.s;
    const bh = rows * cam.s;
    const gold = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    gold.addColorStop(0, '#ffe9a3');
    gold.addColorStop(0.5, '#d99a2b');
    gold.addColorStop(1, '#ffdf86');
    box(bx - 6, by - 6, bw + 12, bh + 12, 9, gold);
    box(bx - 2.5, by - 2.5, bw + 5, bh + 5, 5, '#141a30');

    // 放很大時底圖會太佔記憶體，那時候格子不多，直接畫
    const full = cols * rows * pic.s * pic.s;
    if (full > 4.2e6) plan = null;
    else if (!plan || plan.pic !== pic || plan.flip !== flip || plan.laid.length !== st.known.length) {
      const image = plan?.image || document.createElement('canvas');
      if (!plan) watch(image);
      image.width = cols * pic.s;
      image.height = rows * pic.s;
      plan = { image, g: image.getContext('2d'), pic, flip, laid: new Int16Array(cols * rows).fill(-1) };
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const put = (k, x, y, pw, ph) => ctx.drawImage(pic.image, k * pic.cell, 0, pic.s, pic.s, x, y, pw, ph);
    const X = (c) => Math.round(ox + c * size);
    const Y = (r) => Math.round(oy + r * size);
    const live = [];
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = index(c, r);
        const look = lookOf(st, i, c, r);
        if (!plan) paintLook(ctx, pic, look, X(c), Y(r), X(c + 1) - X(c), Y(r + 1) - Y(r));
        else if (plan.laid[i] !== look) {
          plan.laid[i] = look;
          paintLook(plan.g, pic, look, c * pic.s, r * pic.s, pic.s, pic.s);
        }
        const moving = st.known[i] === 1 ? clock < st.openAt[i] + LIFT : st.flag[i] || st.press.includes(i) || st.hover === i;
        if (moving && !st.hidden) live.push(i, c, r);
      }
    }
    if (plan) {
      const s = pic.s;
      const wide = (c1 - c0 + 1) * s;
      const tall = (r1 - r0 + 1) * s;
      ctx.drawImage(plan.image, c0 * s, r0 * s, wide, tall, X(c0), Y(r0), X(c1 + 1) - X(c0), Y(r1 + 1) - Y(r0));
    }

    // 正在動的格子畫在上面：按下去、插旗、掀蓋子
    for (let k = 0; k < live.length; k += 3) {
      const [i, c, r] = [live[k], live[k + 1], live[k + 2]];
      const x = X(c);
      const y = Y(r);
      const pw = X(c + 1) - x;
      const ph = Y(r + 1) - y;
      if (st.known[i] === 1) {
        const p = clamp((clock - st.openAt[i]) / LIFT, 0, 1);
        if (clock < st.openAt[i]) continue;
        const big = 1 - p * 0.45;
        ctx.globalAlpha = 1 - p;
        put(TILE + ((c + r) % 2), x + (pw * (1 - big)) / 2, y + (ph * (1 - big)) / 2 - ph * p * 0.25, pw * big, ph * big);
        ctx.globalAlpha = 1;
        continue;
      }
      if (st.flag[i]) {
        if (clock < st.flagAt[i]) continue;
        if (flagMoving(st, i)) {
          // 旗子從上面插下來，彈一下；點到插了旗的格子就搖一搖
          const more = (1 - ease(clamp((clock - st.flagAt[i]) / 0.22, 0, 1))) * 0.7;
          const sway = st.locked === i ? Math.max(0, 1 - (clock - st.lockedAt) * 3) : 0;
          const dx = Math.sin((clock - st.lockedAt) * 38) * size * 0.09 * sway;
          put(FLAG, x - (pw * more) / 2 + dx, y - ph * more, pw * (1 + more), ph * (1 + more));
        }
        if (st.phase === 'lose' && !st.mine[i]) put(CROSS, x, y, pw, ph);
      } else if (st.press.includes(i)) put(DOWN, x, y, pw, ph);
      if (st.hover === i && !st.press.length) {
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.beginPath();
        ctx.roundRect(x + size * 0.04, y + size * 0.04, pw - size * 0.08, ph - size * 0.08, size * 0.17);
        ctx.fill();
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMarks(st);
    drawFx();
  }

  function drawMarks(st) {
    const ring = (i, color, fill) => {
      const [c, r] = place(i);
      const x = cam.x + c * cam.s;
      const y = cam.y + r * cam.s;
      const grow = Math.sin(st.clock * 6) * 1.2;
      if (fill) box(x + 1, y + 1, cam.s - 2, cam.s - 2, cam.s * 0.17, fill);
      ctx.strokeStyle = 'rgba(12,16,36,0.75)';
      ctx.lineWidth = 6;
      round(ctx, x - grow, y - grow, cam.s + grow * 2, cam.s + grow * 2, cam.s * 0.2);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
    };
    if (st.tip) {
      for (const i of st.tip.mines) if (!st.flag[i] && st.known[i] === 0) ring(i, '#ff8a94', 'rgba(236,44,66,0.8)');
      for (const i of st.tip.from) ring(i, GOLD);
      for (const i of st.tip.safe) if (st.known[i] === 0) ring(i, '#c8ffe4', 'rgba(24,190,112,0.92)');
      if (st.tip.wrong >= 0) ring(st.tip.wrong, '#ff5563');
    }
    if (st.cursor >= 0) {
      const [c, r] = place(st.cursor);
      ctx.strokeStyle = '#1b1238';
      ctx.lineWidth = 6;
      round(ctx, cam.x + c * cam.s, cam.y + r * cam.s, cam.s, cam.s, cam.s * 0.18);
      ctx.stroke();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  function drawFx() {
    const X = (x) => cam.x + x * cam.s;
    const Y = (y) => cam.y + y * cam.s;
    for (const p of rings) {
      const k = p.t / p.life;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = '#fff2c4';
      ctx.lineWidth = Math.max(1, cam.s * 0.22 * (1 - k));
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.y), cam.s * p.r * ease(k), 0, 7);
      ctx.stroke();
    }
    for (const p of sparks) {
      const k = p.t / p.life;
      ctx.globalAlpha = p.smoke ? 0.4 * (1 - k) : 1 - k * k;
      ctx.fillStyle = p.smoke ? '#4a4f66' : k < 0.3 ? '#fff6cf' : k < 0.6 ? '#ffb13d' : '#f0512c';
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.y), cam.s * p.size * (p.smoke ? 1 + k * 1.6 : 1 - k * 0.5), 0, 7);
      ctx.fill();
    }
    ctx.lineJoin = 'round';
    for (const p of floats) {
      ctx.globalAlpha = Math.min(1, (1 - p.t) * 2.5);
      ctx.font = `900 22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#1a1436';
      ctx.lineWidth = 5;
      const x = clamp(X(p.x), area.x + 34, area.x + area.w - 34);
      const y = Math.max(area.y + 24, Y(p.y) - ease(p.t) * 34);
      ctx.strokeText(p.str, x, y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.str, x, y);
    }
    ctx.globalAlpha = 1;
  }

  /** 拖得動的時候，在邊緣顯示現在看到哪裡 */
  function drawScroll() {
    if (!canPan()) return;
    const bar = (x, y, bw, bh) => box(x, y, bw, bh, 2, 'rgba(255,255,255,0.4)');
    const bw = cols * cam.s + MARGIN * 2;
    const bh = rows * cam.s + MARGIN * 2;
    if (bw > area.w + 1) bar(area.x + ((area.x + MARGIN - cam.x) / bw) * area.w, area.y + area.h - 4, (area.w / bw) * area.w, 3);
    if (bh > area.h + 1) bar(area.x + area.w - 4, area.y + ((area.y + MARGIN - cam.y) / bh) * area.h, 3, (area.h / bh) * area.h);
  }

  const minutes = (sec) => `${Math.min(99, Math.floor(sec / 60))}:${String(Math.floor(sec) % 60).padStart(2, '0')}`;

  function drawInfo(st) {
    const bombs = st.total - st.marked;
    const count = bombs < 0 ? `-${String(Math.min(99, -bombs)).padStart(2, '0')}` : String(bombs).padStart(3, '0');
    const time = minutes(st.elapsed).padStart(5, '0');
    const done = Math.floor((st.opened / st.goal) * 100);
    const hearts = (x, y) => {
      for (let k = 0; k < 3; k++) {
        const lost = k >= st.hearts;
        const beat = lost && k === st.hearts ? clamp(1 - (st.clock - st.hurtAt) * 2, 0, 1) : 0;
        heart(x + k * 21, y, 19 + beat * 12, lost ? (beat ? '#ff9a8a' : 'rgba(255,255,255,0.18)') : '#ff4d63');
      }
    };
    if (side) {
      const x = info.x + info.w / 2 + 3;
      const y = info.y + info.h / 2;
      face(x, y - 118, 21, st.mood);
      const a = ledWidth(count, 24);
      led(x - a / 2, y - 84, count, 24);
      hearts(x - 21, y - 28);
      const b = ledWidth(time, 20);
      led(x - b / 2, y - 6, time, 20);
      text(`翻開 ${done}%`, x, y + 48, 14, '#cfd8f5', 'center');
      text(st.levels[st.level].name, x, y + 76, 16, GOLD, 'center');
      return;
    }
    const y = info.y + info.h / 2 + 1;
    const tall = info.h > 50 ? 24 : 21;
    const lh = tall * 1.384;
    const x0 = info.x + 12;
    const x1 = info.x + info.w - 12;
    const cx = info.x + info.w / 2;
    const a = led(x0, y - lh / 2, count, tall);
    hearts(x0 + a + 17, y + 1);
    face(cx, y, info.h > 50 ? 20 : 17, st.mood);
    const b = ledWidth(time, tall);
    led(x1 - b, y - lh / 2, time, tall);
    if (info.w > 330) text(`${done}%`, x1 - b - 10, y + 5, 15, '#cfd8f5', 'right');
    // 進度條貼在盤面上緣
    box(info.x + 12, info.y + info.h - 3, info.w - 24, 3, 1.5, 'rgba(255,255,255,0.12)');
    if (st.opened) box(info.x + 12, info.y + info.h - 3, Math.max(3, ((info.w - 24) * st.opened) / st.goal), 3, 1.5, GOLD);
  }

  function key(name, x, y, bw, bh, color, lip) {
    buttons.push({ name, x, y, w: bw, h: bh });
    box(x, y + 3, bw, bh, 13, lip);
    box(x, y, bw, bh, 13, color);
  }

  function drawTools(st) {
    buttons = [];
    if (st.phase === 'ready' || st.phase === 'plant') return drawLevels(st);
    const map = canZoom();
    const dim = st.phase !== 'play';
    ctx.globalAlpha = dim ? 0.45 : 1;
    if (side) {
      const x = tools.x + 6;
      const bw = tools.w - 14;
      let y = tools.y + Math.max(6, (tools.h - (map ? 248 : 172)) / 2);
      modeKey(st, x, y, bw, 104, true);
      y += 116;
      hintKey(st, x, y, bw, 48);
      y += 60;
      if (map) mapKey(st, x, y, bw, 64);
    } else {
      const gap = 8;
      const want = map ? 362 : 300;
      const k = Math.min(1, (tools.w - 16) / want);
      const bh = tools.h - 14;
      const y = tools.y + 5;
      let x = tools.x + (tools.w - want * k) / 2;
      const a = (map ? 172 : 186) * k;
      const b = (map ? 100 : 106) * k;
      modeKey(st, x, y, a, bh, false);
      x += a + gap * k;
      hintKey(st, x, y, b, bh);
      x += b + gap * k;
      if (map) mapKey(st, x, y, 74 * k, bh);
    }
    ctx.globalAlpha = 1;
  }

  function modeKey(st, x, y, bw, bh, stack) {
    key('mode', x, y, bw, bh, '#2a3358', '#10152b');
    const flagging = st.mode === 'flag';
    const [ow, oh] = stack ? [bw - 6, bh / 2 - 4.5] : [bw / 2 - 4.5, bh - 6];
    const spot = (second) => (stack ? [x + 3, y + 3 + (second ? oh + 3 : 0)] : [x + 3 + (second ? ow + 3 : 0), y + 3]);
    const [px, py] = spot(flagging);
    box(px, py, ow, oh, 10, flagging ? '#ffd9dd' : '#dff3ff');
    [['dig', '翻開'], ['flag', '插旗']].forEach(([kind, label], k) => {
      const [bx, by] = spot(k === 1);
      const on = flagging === (k === 1);
      icon(kind, bx + ow / 2 - 21, by + oh / 2, 25, on ? '#5b6b8c' : '#9fb0d6');
      text(label, bx + ow / 2 - 5, by + oh / 2 + 5.5, 16, on ? '#1a2140' : '#aab6da');
    });
  }

  function hintKey(st, x, y, bw, bh) {
    const on = st.hints > 0;
    key('hint', x, y, bw, bh, on ? '#ffcf4a' : '#3a4266', on ? '#a8740e' : '#1d2340');
    const cx = x + bw / 2;
    icon('bulb', cx - 31, y + bh / 2, 26, on ? '#fff8dc' : '#77809f');
    text(`提示 ${st.hints}`, cx - 16, y + bh / 2 + 5.5, 16, on ? '#4a2f00' : '#97a1c2');
  }

  function mapKey(st, x, y, bw, bh) {
    key('map', x, y, bw, bh, '#2a3358', '#10152b');
    const full = cam.s <= fit + 0.5;
    if (!minimap || minimap.width !== cols) {
      minimap = document.createElement('canvas');
      watch(minimap);
      minimap.width = cols;
      minimap.height = rows;
      minimap.seen = -1;
    }
    if (minimap.seen !== st.version) {
      minimap.seen = st.version;
      const g = minimap.getContext('2d');
      g.fillStyle = SKINS[st.level].lo;
      g.fillRect(0, 0, cols, rows);
      for (let i = 0; i < st.known.length; i++) {
        const color = st.known[i] === 1 ? '#f5efdf' : st.known[i] === 2 ? '#ff7a3c' : st.flag[i] ? '#ff2f45' : null;
        if (!color) continue;
        const [c, r] = place(i);
        g.fillStyle = color;
        g.fillRect(c, r, 1, 1);
      }
    }
    const k = Math.min((bh - 10) / rows, (bw - 46) / cols);
    const mw = cols * k;
    const mh = rows * k;
    const mx = x + 8 + (bw - 46 - mw) / 2;
    const my = y + (bh - mh) / 2;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(minimap, mx, my, mw, mh);
    ctx.imageSmoothingEnabled = true;
    if (!full) {
      const vx = clamp((area.x - cam.x) / cam.s, 0, cols);
      const vy = clamp((area.y - cam.y) / cam.s, 0, rows);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx + vx * k, my + vy * k, Math.min(cols - vx, area.w / cam.s) * k, Math.min(rows - vy, area.h / cam.s) * k);
    }
    text(full ? '放大' : '全圖', x + bw - 8, y + bh / 2 + 5, 14, '#dfe6ff', 'right');
  }

  function drawLevels(st) {
    const gap = 8;
    const list = st.levels;
    const bw = side ? tools.w - 14 : Math.min(150, (tools.w - 16 - gap * 2) / 3);
    const bh = side ? Math.min(74, (tools.h - 40) / 3) : tools.h - 14;
    let x = side ? tools.x + 6 : tools.x + (tools.w - bw * 3 - gap * 2) / 2;
    let y = side ? tools.y + (tools.h - bh * 3 - gap * 2) / 2 : tools.y + 5;
    list.forEach((lv, k) => {
      const on = k === st.level;
      key(`level${k}`, x, y, bw, bh, on ? SKINS[k].lo : '#262e50', on ? SKINS[k].edge : '#10152b');
      if (on) {
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 2.5;
        round(ctx, x + 1, y + 1, bw - 2, bh - 1, 12);
        ctx.stroke();
      }
      const cx = x + bw / 2;
      text(lv.name, cx, y + bh / 2 - 1, 17, on ? '#ffffff' : '#c3cdee', 'center', 900);
      const best = st.best[lv.id];
      text(best ? `最快 ${minutes(best)}` : `${lv.mines} 顆雷`, cx, y + bh / 2 + 16, 12.5, on ? '#fff3c9' : '#93a0c9', 'center', 700);
      if (side) y += bh + gap;
      else x += bw + gap;
    });
  }

  /** 盤面上的對話框：開始說明、提示、佈雷中 */
  /** 對話框要多大、怎麼斷行，只要算一次；轉手機後大小變了才重算 */
  function noteSize(note) {
    const wide = Math.min(area.w - 20, 372);
    if (note.wide === wide && note.room === area.h) return;
    note.wide = wide;
    note.room = area.h;
    note.lines = wrap(note.text, wide - 32, 16);
    note.more = note.small ? wrap(note.small, wide - 32, 13.5) : [];
    note.tall = 22 + note.lines.length * 22 + note.more.length * 19;
    if (note.cells) note.at = covered(note, 'top', cam) < covered(note, 'bottom', cam) - 0.01 ? 'top' : 'bottom';
  }

  const noteTop = (note, side) =>
    side === 'middle' ? area.y + (area.h - note.tall) / 2 : side === 'top' ? area.y + NOTE_GAP : area.y + area.h - note.tall - NOTE_GAP;

  /** 對話框放在這一邊會蓋住多少格子；第一格最重要 */
  function covered(note, side, eye) {
    const x0 = area.x + (area.w - note.wide) / 2;
    const y0 = noteTop(note, side) - 3;
    const y1 = y0 + note.tall + 6;
    return note.cells.reduce((sum, i, k) => {
      const [c, r] = place(i);
      const x = eye.x + c * eye.s;
      const y = eye.y + r * eye.s;
      if (x + eye.s <= x0 || x >= x0 + note.wide) return sum;
      return sum + (Math.max(0, Math.min(y + eye.s, y1) - Math.max(y, y0)) / eye.s) * (k ? 1 : 3);
    }, 0);
  }

  function drawNote(note, clock) {
    noteSize(note);
    const { lines, more: small, wide, tall: bh } = note;
    const x = area.x + (area.w - wide) / 2;
    const y = noteTop(note, note.at);
    noteBox = clock >= note.from ? { x, y, w: wide, h: bh } : null;
    ctx.globalAlpha = clamp((clock - note.from) * 7, 0, 1);
    box(x, y + 3, wide, bh, 15, 'rgba(6,8,22,0.55)');
    box(x, y, wide, bh, 15, 'rgba(20,26,52,0.95)');
    ctx.strokeStyle = note.color || GOLD;
    ctx.lineWidth = 2;
    round(ctx, x + 1, y + 1, wide - 2, bh - 2, 14);
    ctx.stroke();
    lines.forEach((line, k) => text(line, x + wide / 2, y + 27 + k * 22, 16, '#ffffff', 'center', 700));
    small.forEach((line, k) => text(line, x + wide / 2, y + 26 + lines.length * 22 + k * 19, 13.5, '#b9c5ec', 'center', 600));
    ctx.globalAlpha = 1;
  }

  /** 過關時一條一條算分數 */
  function drawCard(card, clock) {
    const t = clock - card.from;
    if (t < 0) return;
    const wide = Math.min(area.w - 16, 300);
    const row = Math.min(27, (area.h - 128) / card.rows.length);
    const bh = 104 + card.rows.length * row;
    const x = area.x + (area.w - wide) / 2;
    const k = ease(clamp(t / 0.3, 0, 1));
    const y = area.y + (area.h - bh) / 2 + (1 - k) * 30;
    ctx.globalAlpha = k;
    box(x, y + 5, wide, bh, 20, 'rgba(4,6,18,0.6)');
    box(x, y, wide, bh, 20, '#18204a');
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    round(ctx, x + 1.5, y + 1.5, wide - 3, bh - 3, 19);
    ctx.stroke();
    text(card.title, x + wide / 2, y + 40, 27, GOLD, 'center', 900);
    card.rows.forEach(([label, value], n) => {
      if (t < card.beat * (n + 1)) return;
      const ty = y + 52 + (n + 0.68) * row;
      text(label, x + 22, ty, 16, '#d5def8', 'left', 700);
      text(value ? `+${value.toLocaleString()}` : '0', x + wide - 22, ty, 17, value ? '#ffffff' : '#8b97bf', 'right', 900);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 20, y + bh - 44, wide - 40, 1.5);
    text('總分', x + 22, y + bh - 16, 17, '#ffffff', 'left', 900);
    text(card.shown.toLocaleString(), x + wide - 22, y + bh - 15, 23, GOLD, 'right', 900);
    ctx.globalAlpha = 1;
  }

  /** 只清掉並重畫面板的其中一塊 */
  function patch(part, paint) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(part.x, part.y, part.w, part.h);
    ctx.clip();
    ctx.clearRect(part.x, part.y, part.w, part.h);
    box(panel.x, panel.y, panel.w, panel.h, 16, back);
    paint();
    ctx.restore();
  }

  function drawArea(st) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.x, area.y, area.w, area.h);
    ctx.clip();
    ctx.fillStyle = canPan() ? '#0f1430' : back;
    ctx.fillRect(area.x, area.y, area.w, area.h);
    drawBoard(st);
    drawScroll();
    noteBox = null;
    if (st.note) drawNote(st.note, st.clock);
    if (st.card) drawCard(st.card, st.clock);
    drawPapers();
    ctx.restore();
  }

  function drawPapers() {
    for (const p of papers) {
      const cos = Math.cos(p.spin) * dpr;
      const sin = Math.sin(p.spin) * dpr;
      const tall = p.size * 0.6 * Math.abs(Math.cos(p.spin * 1.7)) + 1;
      ctx.setTransform(cos, sin, -sin, cos, p.x * dpr, p.y * dpr);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -tall / 2, p.size, tall);
    }
  }

  let back = null;

  function draw(st) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textBaseline = 'alphabetic';
    if (stale) {
      stale = false;
      ctx.clearRect(0, 0, cw, ch);
      back = ctx.createLinearGradient(0, panel.y, 0, panel.y + panel.h);
      back.addColorStop(0, '#232c56');
      back.addColorStop(1, '#141a36');
      drawn.info = drawn.tools = '';
    }
    drawArea(st);
    const beat = st.clock - st.hurtAt < 0.6 ? st.clock : 0;
    const infoNow = [st.marked, st.hearts, st.opened, Math.floor(st.elapsed), st.mood, beat, st.level].join();
    if (infoNow !== drawn.info) {
      drawn.info = infoNow;
      patch(info, () => drawInfo(st));
    }
    const toolsNow = [st.phase, st.mode, st.hints, st.level, canZoom()].join();
    const mapNow = canZoom() ? [st.version, ...[cam.x, cam.y, cam.s * 9].map((v) => Math.round(v / 4))].join() : '';
    const mapButton = buttons.find((b) => b.name === 'map');
    if (toolsNow !== drawn.tools) {
      drawn.tools = toolsNow;
      patch(tools, () => drawTools(st));
    } else if (mapNow !== drawn.map && mapButton && st.phase === 'play') {
      // 拖曳時只有小地圖的框會動，只重畫這一顆
      const { x, y, w: bw, h: bh } = mapButton;
      buttons = buttons.filter((b) => b !== mapButton);
      patch({ x: x - 1, y: y - 1, w: bw + 2, h: bh + 5 }, () => mapKey(st, x, y, bw, bh));
    }
    drawn.map = mapNow;
  }

  measure();
  setBoard(w, h);

  return {
    canvas,
    touch,
    setBoard,
    resize,
    whenWiped(fn) {
      onWiped = fn;
    },
    draw,
    tick,
    boom,
    float,
    confetti,
    calm,
    toLocal,
    cellAt,
    buttonAt,
    onNote,
    place,
    index,
    pan,
    zoomAt,
    toggleMap,
    frame,
    show,
    canPan,
    canZoom,
    isTiny,
    zoomInto(x, y) {
      flyTo((x - cam.x) / cam.s, (y - cam.y) / cam.s, home);
    },
    fling(x, y) {
      if (Math.hypot(x, y) > 60) speed = { x: clamp(x, -2600, 2600), y: clamp(y, -2600, 2600) };
    },
    halt() {
      speed = null;
    },
    pinch(on) {
      pinching = on;
      if (!on) {
        cam.s = snap(cam.s);
        keepInside(cam);
        cam.x = snap(cam.x);
        cam.y = snap(cam.y);
      }
    },
    size: () => cam.s,
    spot(i) {
      const [c, r] = place(i);
      return { x: cam.x + (c + 0.5) * cam.s, y: cam.y + (r + 0.5) * cam.s, low: cam.y + (r + 0.5) * cam.s > area.y + area.h / 2 };
    },
    grid: () => ({ cols, rows }),
    destroy() {
      onWiped = null;
      if (silent) document.removeEventListener('visibilitychange', onBack);
      canvas.remove();
    }
  };
}
