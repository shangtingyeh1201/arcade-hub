import { createQuiz, recent } from '../_shared/quiz.js';
import { pic, host, svg } from '../_shared/taiwan-art.js';
import { sfx } from '../_shared/sfx.js';
import { buildDeck, spareQuestion, sign, SHOPS } from './shops.js';

/**
 * 看圖猜台灣店家
 * 傍晚的街上，一家店的鐵捲門慢慢拉開，先看到商品、再亮招牌、最後給文字提示，越早猜對分數越高。
 * 店面、商品和招牌都是自己畫的；招牌只用店面顏色，不畫真的商標。
 */
const SECONDS = 15;
const SIGN_AT = 10; // 剩幾秒時招牌亮起來
const HINT_AT = 5; // 剩幾秒時給文字提示
const BONUS = [120, 60, 0];
const OPEN_IN = 4.6; // 鐵捲門全開要幾秒

const windows = (x, y, w, h, lit) => `<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" rx="2" fill="${lit ? '#ffd98a' : '#4a5a7a'}"/><path d="M${w / 2} 0V${h}M0 ${h / 2}H${w}" stroke="#2f3a52" stroke-width="2"/><rect x="-3" y="-3" width="${w + 6}" height="${h + 6}" rx="3" fill="none" stroke="#e6ded0" stroke-width="3"/></g>`;
/** 台灣老公寓的鐵窗花 */
const grille = (x, y, w, h) => {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#dfe8ee" stroke-width="2.4"/>`;
  for (let i = 1; i < 6; i++) s += `<path d="M${x + (w * i) / 6} ${y}v${h}" stroke="#dfe8ee" stroke-width="1.6"/>`;
  return s + `<path d="M${x} ${y + h * 0.5}h${w}" stroke="#dfe8ee" stroke-width="1.6"/><path d="M${x + w * 0.5} ${y + h * 0.2}l${w * 0.12} ${h * 0.3}l${-w * 0.12} ${h * 0.3}l${-w * 0.12} ${-h * 0.3}z" fill="none" stroke="#dfe8ee" stroke-width="1.8"/>`;
};
const plants = (x, y) => [0, 13, 26].map((d, i) => `<path d="M${x + d} ${y}q-7-9-2-15q4 5 3 9q3-7 8-7q0 8-5 13z" fill="${['#4fa845', '#6cc04a', '#3f8d3a'][i]}"/><path d="M${x + d - 4} ${y}h9l-1.5 7h-6z" fill="#c4633a"/>`).join('');
const building = (x, w, top, wall, dark) => {
  let s = `<rect x="${x}" y="${top}" width="${w}" height="${274 - top}" fill="${wall}"/><rect x="${x}" y="${top}" width="${w}" height="9" fill="${dark}"/>`;
  for (let y = top + 24, r = 0; y < 180; y += 52, r++) for (let i = 0; i < Math.floor(w / 56); i++) s += windows(x + 13 + i * 56, y, 32, 28, (r * 3 + i * 5 + x) % 4 < 2);
  return s + `<rect x="${x}" y="196" width="${w}" height="16" fill="${dark}"/><rect x="${x + 8}" y="214" width="${w - 16}" height="60" fill="#8d97a5"/>${Array.from({ length: 7 }, (_, i) => `<path d="M${x + 8} ${221 + i * 8}h${w - 16}" stroke="#737d8b" stroke-width="1.6"/>`).join('')}`;
};

/** 不會動的街景，畫一次就好；故意畫得比框框大，直的橫的都填得滿 */
const STREET = `<defs>
  <linearGradient id="sgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#37407f"/><stop offset=".55" stop-color="#a7639a"/><stop offset="1" stop-color="#ffa878"/></linearGradient>
  <linearGradient id="sgIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3cf"/><stop offset="1" stop-color="#ffe0a3"/></linearGradient>
  <pattern id="sgTile" width="20" height="12" patternUnits="userSpaceOnUse"><rect width="20" height="12" fill="#e7c9a9"/><path d="M0 0h20M0 6h20M5 0v6M15 6v6" stroke="#d3ae8a" stroke-width="1.1"/></pattern>
</defs>
<rect x="-500" y="-700" width="1400" height="980" fill="url(#sgSky)"/>
<circle cx="322" cy="-92" r="24" fill="#fff0c4"/><circle cx="332" cy="-98" r="21" fill="#4d4a8a" opacity=".55"/>
<path d="M-500 90h60V30h70v50h50V-10h60v70h60V10h70v80h60V20h80v60h60V0h70v60h50V-30h60v100h70V20h60v60h200v200H-500z" fill="#5a4a86" opacity=".55"/>
${building(-330, 150, -36, '#8f7a9a', '#6a587c')}${building(-176, 170, 14, '#c98a72', '#9a5f50')}${building(406, 168, -12, '#7f9aa8', '#58717f')}${building(578, 170, 30, '#c9a06a', '#96713f')}
<path d="M-500-30Q-160 20 26-44M374-44Q560 24 900-40M-500-16Q-160 34 26-30M374-30Q560 40 900-24" stroke="#2a2540" stroke-width="2" fill="none"/>
<rect x="10" y="-66" width="380" height="342" fill="url(#sgTile)"/><rect x="4" y="-74" width="392" height="12" rx="3" fill="#b98a66"/>
<g>${windows(48, -40, 78, 62, true)}${grille(40, -46, 94, 74)}${plants(54, 24)}${windows(274, -40, 78, 62, false)}${grille(266, -46, 94, 74)}${plants(284, 24)}
<rect x="166" y="-34" width="68" height="46" rx="5" fill="#eef2f5"/><circle cx="188" cy="-11" r="16" fill="#c3ccd6"/><circle cx="188" cy="-11" r="11" fill="#8b97a6"/><path d="M212-26h14M212-18h14M212-10h14M212-2h14" stroke="#aab6c4" stroke-width="2.5"/></g>
<rect x="-500" y="274" width="1400" height="500" fill="#5c5668"/><rect x="-500" y="274" width="1400" height="22" fill="#b9b0b6"/><rect x="-500" y="294" width="1400" height="6" fill="#e0b23a"/><path d="M-500 274h1400" stroke="#8f8790" stroke-width="2"/>
<path d="M-460 366h90M-260 366h90M-60 366h90M140 366h90M340 366h90M540 366h90" stroke="#e8e2ea" stroke-width="7"/>`;

const SHUTTER = `<defs><pattern id="sgSlat" width="20" height="11" patternUnits="userSpaceOnUse"><rect width="20" height="11" fill="#aab6c4"/><rect width="20" height="3" fill="#cfd8e2"/><rect y="9" width="20" height="2" fill="#7f8c9c"/></pattern></defs><rect x="34" y="118" width="332" height="156" fill="url(#sgSlat)"/><rect x="34" y="264" width="332" height="10" fill="#6a7686"/><rect x="178" y="256" width="44" height="7" rx="3" fill="#4a5564"/>
<g transform="rotate(-3 110 206)"><rect x="74" y="180" width="72" height="48" rx="3" fill="#fffdf6"/><path d="M96 176h28v8H96z" fill="#ffd23b" opacity=".85"/><text x="110" y="201" font-size="15" font-weight="900" text-anchor="middle" fill="#c4302b">準備中</text><text x="110" y="219" font-size="12" font-weight="700" text-anchor="middle" fill="#5a4a40">馬上開門</text></g>
<g transform="translate(286 204)"><circle r="24" fill="#ffffff" opacity=".9"/><text y="13" font-size="36" font-weight="900" text-anchor="middle" fill="#e8563c">?</text></g>`;

/** 街景、商品、招牌、鐵捲門、貓各自一層：動的時候不用整張重畫，慢手機才順 */
const layer = (inner) => `<svg class="sg-svg" viewBox="0 -76 400 400" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

function scene() {
  let el;
  let layers = [];
  let mask;
  let cat;
  let door;
  let inside;
  let board;
  let tag;
  let bubble;
  let more;
  let q = null;
  let step = 0; // 0 只看商品、1 招牌亮了、2 有文字提示
  let open = 0;
  let doorAt = -1;
  let drawn = '';

  const place = (name, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${pic(name)}</g>`;
  function drawInside() {
    const g = q.shop.goods;
    inside.innerHTML = `<rect x="34" y="118" width="332" height="156" fill="url(#sgIn)"/><path d="M34 118h332v9H34z" fill="#fff" opacity=".8"/>
      <rect x="44" y="192" width="312" height="8" rx="2" fill="#b9793f"/><rect x="44" y="198" width="312" height="4" fill="#8a5527"/>
      ${place(g[2], 94, 159, 0.62)}${place(g[3], 200, 159, 0.62)}${place(g[4], 306, 159, 0.62)}${place(g[0], 86, 230, 0.6)}${place(g[1], 314, 230, 0.6)}
      <rect x="34" y="258" width="332" height="16" fill="#c98a4c"/><rect x="34" y="258" width="332" height="5" fill="#e8b478"/>`;
    cat.innerHTML = host('cat');
  }
  /** 招牌：off 還沒亮、lit 只亮顏色、name 寫上店名、gone 招牌掉了 */
  function drawBoard(mode) {
    if (mode === drawn) return;
    drawn = mode;
    const box = (inner, frame = '#3a2f3a') => `<rect x="18" y="50" width="364" height="66" rx="7" fill="${frame}"/><svg x="24" y="56" width="352" height="54" viewBox="0 0 352 54">${inner}</svg>`;
    if (mode === 'off') board.innerHTML = box(`<rect width="352" height="54" fill="#7d7486"/><path d="M0 40q60-14 120-4t120-2 112 4v16H0z" fill="#6c6476"/><text x="176" y="37" font-size="27" font-weight="900" text-anchor="middle" fill="#d9d2e0" letter-spacing="6">猜猜我是誰</text>`);
    else if (mode === 'gone') board.innerHTML = `<rect x="21" y="53" width="358" height="60" rx="7" fill="#d3ae8a" stroke="#8a6a50" stroke-width="3" stroke-dasharray="10 8"/><path d="M40 53v-12M360 53v-12" stroke="#8a6a50" stroke-width="4"/><text x="200" y="92" font-size="24" font-weight="900" text-anchor="middle" fill="#7a5a42" letter-spacing="4">招牌掉了！</text>`;
    else {
      const named = mode === 'name';
      const dots = named || q.shop.look ? '' : '<text x="176" y="37" font-size="26" font-weight="900" text-anchor="middle" fill="#8a6a4a" letter-spacing="10">？？？</text>';
      const ask = !named && q.shop.look ? '<circle cx="176" cy="27" r="19" fill="#fff" opacity=".94"/><text x="176" y="37" font-size="28" font-weight="900" text-anchor="middle" fill="#4a3a4a">?</text>' : '';
      const bulbs = Array.from({ length: 13 }, (_, i) => `<circle cx="${26 + i * 29}" cy="47" r="3.4" fill="#fff3b0"/>`).join('');
      board.innerHTML = `<g class="sg-lit"><rect x="8" y="40" width="384" height="86" rx="14" fill="#ffe9a8" opacity=".32"/>${box(sign(q.shop, 352, 54, named ? q.shop.name : '') + dots + ask, '#fff6dc')}${bulbs}</g>`;
    }
  }
  function moveDoor() {
    if (open === doorAt) return;
    doorAt = open;
    door.style.transform = `translateY(${(-100 * open).toFixed(2)}%)`;
  }
  function say(html) {
    bubble.innerHTML = html;
    bubble.classList.toggle('on', !!html);
  }
  function setStep(n) {
    if (n === step) return;
    step = n;
    if (q.type === 'shop') {
      if (step >= 1) {
        drawBoard('lit');
        open = 1;
      }
      if (step === 2) say(`💡 ${q.shop.hint}`);
      sfx.blip();
    }
    label();
  }
  function label() {
    const asking = q && !el.classList.contains('told');
    tag.textContent = `早猜加分 +${BONUS[step]}`;
    tag.style.display = asking && BONUS[step] ? '' : 'none';
    more.style.display = asking && q.type === 'shop' && step < 2 ? '' : 'none';
    more.textContent = step === 0 ? '👀 直接看招牌' : '💡 給我提示';
  }
  const stepAt = (left) => (left > SIGN_AT ? 0 : left > HINT_AT ? 1 : 2);

  return {
    mount(root) {
      el = root;
      el.style.setProperty('--qz-fly', '80%'); // 得分字放低一點，不要蓋住招牌
      el.innerHTML = `<style>
        .sg-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;display:block}
        .sg-mask{position:absolute;overflow:hidden}
        .sg-door{position:absolute;inset:0;width:100%;height:100%;display:block;transition:transform .35s ease-out;will-change:transform}
        .sg-cat{position:absolute;animation:sg-bob 1.9s ease-in-out infinite;will-change:transform}
        .sg-lit{animation:sg-lit .7s both}
        .sg-say{position:absolute;left:50%;top:10px;transform:translate(-50%,-14px) scale(.9);opacity:0;max-width:92%;width:max-content;background:#fffdf4;border-radius:14px;padding:7px 14px;font-size:.98rem;font-weight:800;line-height:1.35;color:#4a2f1a;box-shadow:0 4px 0 rgba(60,30,30,.28);transition:.25s;pointer-events:none;text-align:center}
        .sg-say.on{opacity:1;transform:translate(-50%,0)}
        .sg-say.low{top:auto;bottom:5px}
        .sg-tag{position:absolute;left:8px;bottom:8px;background:rgba(40,28,60,.78);color:#ffe28a;font-size:.84rem;font-weight:800;border-radius:99px;padding:5px 12px;pointer-events:none}
        .qz .sg-more{position:absolute;right:8px;bottom:8px;border:0;border-radius:99px;background:#fff;color:#4a2f1a;font-size:.9rem;font-weight:800;padding:8px 14px;min-height:40px;box-shadow:0 3px 0 rgba(40,20,40,.35)}
        @keyframes sg-bob{50%{transform:translateY(-4px)}}
        @keyframes sg-lit{0%{opacity:.1}18%{opacity:1}28%{opacity:.2}45%{opacity:1}55%{opacity:.4}70%,100%{opacity:1}}
      </style>${layer(`${STREET}<g transform="translate(-30 262) scale(.66)">${pic('scooter')}</g><g transform="translate(436 258) scale(.6)">${pic('mailbox')}</g>`)}
        ${layer('<g class="sg-inside"></g>')}<svg class="sg-cat" viewBox="-50 -54 100 104" xmlns="http://www.w3.org/2000/svg"></svg>
        <div class="sg-mask"><svg class="sg-door" viewBox="34 118 332 156" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${SHUTTER}</svg></div>
        ${layer('<path d="M34 118h332v156h-10V128H44v146H34z" fill="#7a5238"/><g class="sg-board"></g>')}<div class="sg-say"></div><div class="sg-tag"></div><button type="button" class="sg-more"></button>`;
      layers = [...el.querySelectorAll('.sg-svg')];
      mask = el.querySelector('.sg-mask');
      cat = el.querySelector('.sg-cat');
      inside = el.querySelector('.sg-inside');
      door = el.querySelector('.sg-door');
      board = el.querySelector('.sg-board');
      bubble = el.querySelector('.sg-say');
      tag = el.querySelector('.sg-tag');
      more = el.querySelector('.sg-more');
      more.addEventListener('click', () => {
        if (!q || el.classList.contains('told') || el.closest('.paused')) return;
        setStep(Math.min(2, step + 1));
      });
    },
    /** 矮矮的框框只看店面，高的框框連樓上一起看 */
    resize(w, h) {
      const ratio = w / Math.max(1, h);
      const top = ratio > 1.45 ? 36 : ratio > 1.15 ? -20 : -76;
      bubble.classList.toggle('low', ratio > 1.15); // 矮的框框招牌在最上面，提示改放馬路上
      layers.forEach((s) => s.setAttribute('viewBox', `0 ${top} 400 ${324 - top}`));
      const k = Math.min(w / 400, h / (324 - top));
      const put = (box, x, y, bw, bh) => {
        box.style.cssText = `left:${(w / 2 + (x - 200) * k).toFixed(1)}px;top:${(h - (324 - y) * k).toFixed(1)}px;width:${(bw * k).toFixed(1)}px;height:${(bh * k).toFixed(1)}px`;
      };
      put(mask, 34, 118, 332, 156);
      put(cat, 164, 199, 72, 75);
    },
    show(next) {
      q = next;
      step = 0;
      el.classList.remove('told');
      drawn = '';
      say('');
      drawInside();
      drawBoard(q.type === 'sign' ? 'gone' : 'off');
      open = q.type === 'sign' ? 1 : 0.1;
      door.style.transition = 'none';
      moveDoor();
      void door.getBoundingClientRect();
      door.style.transition = '';
      label();
    },
    tick(_, left, dt) {
      open = Math.min(1, open + dt / OPEN_IN);
      moveDoor();
      if (stepAt(left) > step) setStep(stepAt(left));
    },
    answered(_, ok) {
      el.classList.add('told');
      say('');
      open = 1;
      moveDoor();
      drawBoard('name');
      cat.innerHTML = host('cat', ok ? 'happy' : 'sad');
      label();
    },
    /** 這題的早猜加分 */
    bonus: () => BONUS[step],
    stamp: (x) => svg(sign(x.shop, 200, 60, x.shop.name) + `<g transform="translate(100 102) scale(.72)">${pic(x.shop.goods[4])}</g>`, '0 0 200 140')
  };
}

export function createTaiwanShopGuessGame(context) {
  const seen = recent('shop', 40);
  const view = scene();
  return createQuiz(context, {
    look: { bg: 'linear-gradient(180deg,#ffe3b8,#ffc79a)', main: '#e8563c' },
    mascot: 'cat',
    seconds: SECONDS,
    scene: view,
    buildDeck: () => buildDeck(seen.list()),
    spare: (_, deck) => spareQuestion(deck),
    bonus: () => view.bonus(),
    onSeen: (q) => seen.add(q.key),
    report({ correct, total, best }) {
      const title = correct === total ? '全台店家活字典！' : correct >= 8 ? '巷口萬事通！' : correct >= 5 ? '逛街高手！' : '下次多逛逛街！';
      return { title, line: `猜對 ${correct} / ${total} 家，最多連對 ${best} 題`, text: `看圖猜對 ${correct} / ${total} 家店` };
    }
  });
}

export const SHOP_COUNT = SHOPS.length;
