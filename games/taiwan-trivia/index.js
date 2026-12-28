import { createQuiz, recent } from '../_shared/quiz.js';
import { pic, svg } from '../_shared/taiwan-art.js';
import { sfx } from '../_shared/sfx.js';
import { buildDeck, STOPS } from './questions.js';

/**
 * 台灣小知識大挑戰
 * 騎著小機車環島 12 站，每一站答一題；題目配圖片，有的用圖片當選項，有的看地圖猜縣市。
 */
const SECONDS = 15;

// 台灣本島的海岸線（經度、緯度，順時針），自己照地理位置描的簡單輪廓
const COAST = [
  [121.54, 25.3], [121.62, 25.25], [121.69, 25.21], [121.75, 25.16], [121.84, 25.13], [121.93, 25.13], [122.0, 25.01], [121.93, 24.95], [121.83, 24.86], [121.82, 24.72], [121.87, 24.59], [121.86, 24.47], [121.77, 24.32], [121.66, 24.12], [121.63, 23.98], [121.58, 23.8], [121.53, 23.6], [121.5, 23.46],
  [121.46, 23.32], [121.38, 23.1], [121.3, 22.96], [121.17, 22.76], [121.02, 22.61], [120.91, 22.36], [120.9, 22.18], [120.87, 21.99], [120.85, 21.9], [120.78, 21.95], [120.73, 21.92], [120.7, 22.06], [120.67, 22.22], [120.59, 22.37], [120.46, 22.45], [120.32, 22.53], [120.26, 22.64], [120.21, 22.8],
  [120.16, 22.94], [120.07, 23.05], [120.05, 23.15], [120.1, 23.27], [120.14, 23.38], [120.13, 23.52], [120.17, 23.66], [120.19, 23.8], [120.29, 23.88], [120.36, 24.0], [120.42, 24.11], [120.51, 24.26], [120.59, 24.4], [120.69, 24.52], [120.79, 24.66], [120.9, 24.77], [120.94, 24.88], [121.04, 25.02],
  [121.17, 25.1], [121.3, 25.14], [121.4, 25.17], [121.45, 25.24]
];
const ISLES = [[119.57, 23.57, 5], [121.49, 22.66, 2.6], [121.55, 22.05, 3.6], [120.37, 22.34, 2.4], [121.95, 24.84, 2.4]];
const MX = (lon) => (lon - 119.4) * 91.6;
const MY = (lat) => (25.4 - lat) * 100;
const MAP_W = 262;
const MAP_H = 366;
const spots = STOPS.map((s) => [MX(s.lon), MY(s.lat)]);

/** 把點連成圓滑的線 */
function smooth(pts, close) {
  const n = pts.length;
  const at = (i) => (close ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const f = (v) => v.toFixed(1);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + (close ? 'z' : '');
}
const LAND = smooth(COAST.map(([a, b]) => [MX(a), MY(b)]), true);
const ROAD = smooth([...spots, spots[0]], false);
/** 中央山脈的小山 */
const PEAKS = [[121.42, 24.62], [121.22, 24.36], [121.36, 24.2], [121.1, 24.05], [121.2, 23.82], [120.98, 23.55], [121.12, 23.42], [120.86, 23.2], [120.98, 23.02], [120.76, 22.72]];

function scene() {
  let el;
  let maps = [];
  let bike;
  let road;
  let pin;
  let cardEl;
  let label;
  let dots = [];
  let marks = [];
  let at = 0; // 小機車目前在第幾站（可以是小數）
  let goal = 0;
  let steps = [];
  let q = null;

  const place = (s) => {
    const i = Math.min(steps.length - 2, Math.floor(s));
    const len = steps[i] + (steps[i + 1] - steps[i]) * (s - i);
    const a = road.getPointAtLength(len);
    const b = road.getPointAtLength(Math.min(steps.at(-1), len + 2));
    bike.setAttribute('transform', `translate(${a.x.toFixed(1)} ${(a.y - 13).toFixed(1)}) scale(${b.x < a.x - 0.05 ? -0.36 : 0.36} .36)`);
  };
  function paintDots(i) {
    dots.forEach((d, k) => {
      d.setAttribute('fill', marks[k] === true ? '#35b56a' : marks[k] === false ? '#f0655a' : k === i ? '#ffc62e' : '#ffffff');
      d.setAttribute('r', k === i ? 9 : 6.5);
    });
  }
  const show = (name) => {
    cardEl.innerHTML = svg(pic(name));
  };

  return {
    mount(root) {
      el = root;
      el.style.setProperty('--qz-fly', '88%');
      el.innerHTML = `<style>
        .tt-map{position:absolute;left:0;top:0;height:100%;width:44%;display:block}
        .qz-stage.tall .tt-map{width:62%;left:1%}
        .qz-stage.tall .tt-card{top:auto;bottom:4%;width:48%}
        .tt-card{position:absolute;right:3%;top:0;bottom:0;width:52%;display:flex;align-items:center;justify-content:center}
        .tt-pic{width:min(100%,var(--tt-pic,200px));aspect-ratio:1;background:#fff;border-radius:22px;box-shadow:0 6px 0 rgba(30,70,90,.2);padding:9px;transform:rotate(2deg);animation:tt-drop .4s both}
        .tt-pic svg{width:100%;height:100%;display:block}
        .tt-stop{position:absolute;right:8px;top:8px;background:#ffb02e;color:#4a2f0a;font-weight:900;border-radius:99px;padding:4px 14px;font-size:1rem;white-space:nowrap;box-shadow:0 3px 0 rgba(120,70,0,.3)}
        .tt-wave{animation:tt-wave 4s ease-in-out infinite;will-change:transform}
        .tt-pin{animation:tt-pin 1s ease-in-out infinite}
        .qz-stage.big .tt-map{width:100%;left:0}
        .qz-stage.big .tt-pic{display:none}
        .qz-stage.big .tt-stop{right:auto;left:8px}
        @keyframes tt-drop{from{opacity:0;transform:rotate(-9deg) translateY(-26px)}}
        @keyframes tt-wave{50%{transform:translateX(9px)}}
        @keyframes tt-pin{50%{transform:translateY(-6px)}}
      </style><svg class="tt-map" viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
        <defs><linearGradient id="ttSea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fdcf2"/><stop offset="1" stop-color="#4fb8e0"/></linearGradient><linearGradient id="ttLand" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8e07a"/><stop offset=".55" stop-color="#7cc863"/><stop offset="1" stop-color="#5cb06a"/></linearGradient></defs>
        <rect x="-900" y="-900" width="2100" height="2200" fill="url(#ttSea)"/>
        <path d="${LAND}" fill="none" stroke="#d8f6ff" stroke-width="15" stroke-linejoin="round" opacity=".75"/><path d="${LAND}" fill="url(#ttLand)" stroke="#f6e6b0" stroke-width="4.5" stroke-linejoin="round"/>
        ${ISLES.map(([a, b, r]) => `<circle cx="${MX(a).toFixed(1)}" cy="${MY(b).toFixed(1)}" r="${r + 1.5}" fill="#7cc863" stroke="#f6e6b0" stroke-width="2"/>`).join('')}
        ${PEAKS.map(([a, b], i) => `<g transform="translate(${MX(a).toFixed(1)} ${MY(b).toFixed(1)})"><path d="M-14 10L0-14 14 10z" fill="${i % 2 ? '#4a9460' : '#3f8656'}"/><path d="M0-14L-5-5l3-1 2 3 2-3 3 1z" fill="#fff"/></g>`).join('')}
        <path class="tt-road" d="${ROAD}" fill="none" stroke="#fff" stroke-width="3.5" stroke-dasharray="2 8" stroke-linecap="round"/>
        ${spots.map(([x, y]) => `<circle class="tt-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.5" fill="#fff" stroke="#3a5a48" stroke-width="2.5"/>`).join('')}
        <g class="tt-bike">${pic('scooter')}<circle cx="-14" cy="-32" r="15" fill="#2b2a30"/><circle cx="-25" cy="-44" r="6" fill="#2b2a30"/><circle cx="-3" cy="-44" r="6" fill="#2b2a30"/><path d="M-30-34q0-17 16-17t16 17z" fill="#e8323f"/><circle cx="-8" cy="-29" r="2.5" fill="#fff"/></g><g class="tt-flag"></g>
      </svg><svg class="tt-map tt-wave" viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" style="overflow:visible;pointer-events:none"><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6">${[[14, 60], [30, 150], [6, 250], [40, 330], [222, 200], [236, 290], [190, 350], [300, 60], [330, 180], [420, 110], [390, 260], [-90, 100], [-120, 220], [-70, 310], [470, 210]].map(([x, y]) => `<path d="M${x} ${y}q6-6 12 0t12 0"/>`).join('')}</g></svg><div class="tt-card"><div class="tt-pic"></div></div><div class="tt-stop"></div>`;
      maps = [...el.querySelectorAll('.tt-map')]; // 地圖和海浪各一層，海浪動的時候地圖不用重畫
      road = el.querySelector('.tt-road');
      bike = el.querySelector('.tt-bike');
      pin = el.querySelector('.tt-flag');
      cardEl = el.querySelector('.tt-pic');
      label = el.querySelector('.tt-stop');
      dots = [...el.querySelectorAll('.tt-dot')];
      // 每一站在路線上的長度：沿著線找離站點最近的位置
      const total = road.getTotalLength();
      let from = 0;
      steps = spots.map(([x, y], i) => {
        if (!i) return 0;
        let bestAt = from;
        let near = 1e9;
        for (let s = from + 2; s < total; s += 2) {
          const p = road.getPointAtLength(s);
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < near) [near, bestAt] = [d, s];
          else if (near < 4 && d > 20) break;
        }
        from = bestAt;
        return bestAt;
      });
      steps.push(total);
    },
    reset() {
      at = goal = 0;
      marks = [];
    },
    resize(w, h) {
      const tall = w < h * 1.25; // 高的框框：地圖撐滿高度，圖片放在右下角的海上
      el.classList.toggle('tall', tall);
      el.style.setProperty('--tt-pic', `${Math.round(Math.max(64, Math.min(h * (tall ? 0.5 : 0.7), w * 0.5)))}px`);
    },
    show(next, i) {
      q = next;
      goal = i;
      if (i > 0 && at < i) sfx.note?.(520, 0.12, 0.05);
      const big = !!q.pin || q.options.some((o) => o.pic);
      el.classList.toggle('big', big);
      for (const m of maps) m.setAttribute('viewBox', big ? `0 0 ${MAP_W} ${MAP_H}` : `46 0 204 ${MAP_H}`);
      bike.style.opacity = q.pin ? 0.3 : 1; // 看地圖猜縣市時，小機車不要擋到旗子
      label.textContent = `第 ${i + 1} 站　${STOPS[i].name}`;
      if (!big) {
        cardEl.style.animation = 'none';
        show(q.pic);
        void cardEl.offsetWidth;
        cardEl.style.animation = '';
      }
      pin.innerHTML = q.pin ? `<g transform="translate(${MX(q.pin[0]).toFixed(1)} ${(MY(q.pin[1]) - 22).toFixed(1)}) scale(.5)"><g class="tt-pin">${pic('flagpin')}</g></g>` : '';
      paintDots(i);
      place(at);
    },
    move(dt) {
      if (at >= goal) return;
      at = Math.min(goal, at + dt * 1.1);
      place(at);
    },
    tick(_, left, dt) {
      this.move(dt);
    },
    idle(dt) {
      this.move(dt);
    },
    answered(x, ok, i) {
      marks[i] = ok;
      paintDots(i);
      if (x.show && !el.classList.contains('big')) {
        show(x.show);
        cardEl.style.animation = 'none';
        void cardEl.offsetWidth;
        cardEl.style.animation = '';
      }
    },
    stamp: (x) => svg(pic(x.options[x.answer].pic ? x.pics2 : x.pin ? 'flagpin' : x.show || x.pic))
  };
}

export function createTaiwanTriviaGame(context) {
  const seen = recent('trivia', 90);
  const deck = () =>
    buildDeck(seen.list()).map((q) => ({
      ...q,
      pics2: q.options[q.answer].pic, // 成績單上用正解的那張圖
      options: q.options.map((o) => ({ label: o.label, pic: o.pic ? svg(pic(o.pic)) : '' }))
    }));
  return createQuiz(context, {
    look: { bg: 'linear-gradient(180deg,#d3f1fb,#d9f2c4)', main: '#16879c' },
    mascot: 'bear',
    seconds: SECONDS,
    scene: scene(),
    buildDeck: deck,
    // 換一題：換成同一站的另一題，或通用題
    spare(q, now, i) {
      for (let k = 0; k < 30; k++) {
        const other = deck()[i];
        if (!now.some((x) => x.key === other.key)) return other;
      }
      return null;
    },
    onSeen: (q) => seen.add(q.key),
    report({ correct, total, best }) {
      const title = correct === total ? '台灣活字典！' : correct >= 10 ? '環島達人！' : correct >= 6 ? '台灣通！' : '再環島一次吧！';
      return { title, line: `環島 ${total} 站，答對 ${correct} 題，最多連對 ${best} 題`, text: `答對 ${correct} / ${total} 題` };
    }
  });
}
