import { sfx } from './sfx.js';
import { host, svg } from './taiwan-art.js';

/**
 * 問答遊戲共用外殼（看圖猜店家、台灣小知識）：計時、選項、三個求救、解說、成績單。
 * 上面那塊大圖由各遊戲自己畫，透過 scene 交進來：
 *   scene.mount(el)、scene.show(q, i)、scene.tick(q, left, dt)、scene.answered(q, ok, i)、scene.resize(w, h)
 * 樣式寫在這個檔案裡，新舊檔案混著快取也不會跑版。
 */
const CSS = `
.qz{position:relative;width:100%;height:100%;border-radius:20px;overflow:hidden;display:flex;flex-direction:column;gap:8px;padding:10px;box-sizing:border-box;color:#3b2a20;background:var(--qz-bg);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;line-height:1.4}
.qz *{box-sizing:border-box}
.qz button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
.qz-top{display:flex;align-items:center;gap:8px;flex:none}
.qz-pips{display:flex;gap:4px;flex:1;min-width:0}
.qz-pips i{flex:1;height:9px;border-radius:9px;background:rgba(70,40,20,.16);transition:background .3s}
.qz-pips i.on{background:#fff;box-shadow:0 0 0 2px var(--qz-main)}
.qz-pips i.ok{background:#35b56a}
.qz-pips i.no{background:#f0655a}
.qz-chip{flex:none;padding:3px 10px;border-radius:99px;font-size:.84rem;font-weight:800;background:rgba(255,255,255,.72);white-space:nowrap}
.qz-chip.hot{background:linear-gradient(90deg,#ff7a3d,#ffb02e);color:#fff}
.qz-chip.pop{animation:qz-pop .4s}
.qz-time{flex:none;height:26px;border-radius:99px;background:rgba(70,40,20,.14);position:relative;overflow:hidden}
.qz-time i{position:absolute;inset:0;border-radius:99px;background:linear-gradient(90deg,#28b3c4,#4fd08a);transform-origin:0 50%;will-change:transform}
.qz-time.low i{background:linear-gradient(90deg,#f0433a,#ff8a3d)}
.qz-time b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:.86rem;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.45)}
.qz-time.low b{animation:qz-beat 1s infinite}
.qz-main{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px;transition:filter .15s}
.qz.paused .qz-main{filter:blur(14px)}
.qz.paused *{animation-play-state:paused!important}
.qz-stage{position:relative;flex:1 1 0;min-height:0;border-radius:16px;overflow:hidden;background:#cfe9f7}
.qz-side{flex:none;display:flex;flex-direction:column;gap:8px}
.qz-ask{background:rgba(255,255,255,.88);border-radius:16px;padding:9px 14px 10px;text-align:center;animation:qz-in .3s both}
.qz-ask span{display:inline-block;font-size:.76rem;font-weight:800;color:#fff;background:var(--qz-main);border-radius:99px;padding:1px 10px;margin-bottom:3px}
.qz-ask h3{margin:0;font-size:1.14rem;line-height:1.42;font-weight:800;color:#33231a;text-wrap:balance}
.qz-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.qz-opts.one{grid-template-columns:1fr}
.qz-opt{position:relative;display:flex;align-items:center;gap:9px;min-height:54px;padding:6px 10px 6px 7px;border:0;border-radius:15px;background:#fff;box-shadow:0 3px 0 rgba(90,50,20,.22);font-size:1.02rem;font-weight:800;text-align:left;line-height:1.25;transition:transform .1s,background .2s,opacity .25s;animation:qz-in .32s both}
.qz .qz-opt{color:#33231a}
.qz-opt:nth-child(2){animation-delay:.05s}.qz-opt:nth-child(3){animation-delay:.1s}.qz-opt:nth-child(4){animation-delay:.15s}
.qz-opt em{flex:none;width:32px;height:32px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:1rem;color:#fff}
.qz-opt:nth-child(1) em{background:#e8563c}.qz-opt:nth-child(2) em{background:#2f86d8}.qz-opt:nth-child(3) em{background:#35a55a}.qz-opt:nth-child(4) em{background:#f0a01e}
.qz-opt span{flex:1;min-width:0}
.qz-opt:active{transform:translateY(3px);box-shadow:0 0 0 rgba(0,0,0,0)}
.qz-opt.cur{outline:4px solid var(--qz-main);outline-offset:-1px}
.qz-opt.cut{opacity:.22;pointer-events:none}
.qz-opt.right{background:#d5f7dd;box-shadow:0 0 0 3px #35b56a}
.qz-opt.right em{background:#35b56a!important}
.qz-opt.wrong{background:#ffe0dc;box-shadow:0 0 0 3px #f0655a;animation:qz-shake .35s}
.qz-opt.wrong em{background:#f0655a!important}
.qz-opts.done .qz-opt{pointer-events:none}
.qz-opts.done .qz-opt.gone{display:none}
.qz-opts.done .qz-opt.fade{opacity:.5}
.qz-opts.pics .qz-opt{flex-direction:column;gap:2px;justify-content:center;padding:5px;text-align:center;min-height:0}
.qz-opts.pics .qz-opt em{position:absolute;left:6px;top:6px;width:26px;height:26px;border-radius:9px;font-size:.86rem;z-index:1}
.qz-opts.pics svg{display:block;width:100%;height:var(--qz-pic,88px)}
.qz-opts.pics .qz-opt span{flex:none;font-size:.88rem;height:0;overflow:hidden;opacity:0;transition:opacity .3s}
.qz-opts.pics.done .qz-opt span{height:auto;opacity:1}
.qz-opts.pics.done svg{height:calc(var(--qz-pic,88px) - 21px)}
.qz-opts.flat .qz-opt{display:grid;grid-template-columns:28px 1fr;gap:1px 7px;align-items:center;min-height:58px;padding:6px 8px}
.qz-opts.flat .qz-opt em{position:static;grid-row:1/3}
.qz-opts.flat svg,.qz-opts.flat.done svg{height:auto;max-height:78px}
.qz-help{display:flex;gap:8px}
.qz-help button{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:5px;min-height:42px;padding:4px 6px;border:0;border-radius:99px;background:rgba(255,255,255,.62);font-size:.88rem;font-weight:800;white-space:nowrap;box-shadow:inset 0 0 0 2px rgba(255,255,255,.75)}
.qz-help button:disabled{opacity:.38;cursor:default;text-decoration:line-through}
.qz-tell{display:flex;align-items:center;gap:10px;background:#fff;border-radius:16px;padding:8px 10px;flex:1;animation:qz-in .28s both}
.qz-tell>svg{flex:none;width:62px;height:66px;animation:qz-hop .5s}
.qz-tell div{flex:1;min-width:0}
.qz-tell b{display:block;font-size:1.04rem;color:#1f8a4c}
.qz-tell.bad b{color:#d0392c}
.qz-tell p{margin:2px 0 0;font-size:.93rem;line-height:1.5;color:#4a382c}
.qz-next{position:relative;overflow:hidden;flex:none;align-self:stretch;min-width:76px;min-height:52px;border:0;border-radius:14px;background:var(--qz-main);font-weight:800;font-size:.98rem;padding:6px 12px}
.qz .qz-next{color:#fff}
.qz-next i{position:absolute;left:0;bottom:0;height:5px;width:100%;background:rgba(255,255,255,.75);transform-origin:0 50%}
.qz-fly{position:absolute;left:50%;top:var(--qz-fly,50%);transform:translate(-50%,-50%);font-size:2.1rem;font-weight:900;color:#fff;-webkit-text-stroke:7px #e8563c;paint-order:stroke fill;pointer-events:none;animation:qz-fly 1.2s both;white-space:nowrap;z-index:6}
.qz-fly.bad{-webkit-text-stroke-color:#6a5a52}
.qz-bit{position:absolute;left:50%;top:36%;width:11px;height:11px;border-radius:3px;pointer-events:none;z-index:5;animation:qz-bit .9s cubic-bezier(.15,.7,.4,1) both}
.qz-end{position:absolute;inset:0;z-index:9;display:flex;flex-direction:column;gap:10px;padding:14px;background:var(--qz-bg);animation:qz-in .3s both}
.qz-end header{display:flex;align-items:center;gap:12px;flex:none}
.qz-end header svg{flex:none;width:84px;height:88px}
.qz-end h2{margin:0;font-size:1.42rem;line-height:1.25;color:#33231a}
.qz-end header p{margin:3px 0 0;font-weight:700;font-size:.98rem;color:#5c4636}
.qz-list{flex:1;min-height:0;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:9px;align-content:start;padding:3px}
.qz-list>div{background:#fff;border-radius:12px;padding:6px 4px 5px;text-align:center;font-size:.84rem;font-weight:800;line-height:1.25;color:#33231a;box-shadow:0 0 0 2px #35b56a;position:relative}
.qz-list>div.no{box-shadow:0 0 0 2px #f0655a}
.qz-list>div svg{display:block;width:100%;height:72px;margin-bottom:3px}
.qz-list>div::after{content:'✓';position:absolute;right:-3px;top:-3px;width:20px;height:20px;border-radius:50%;background:#35b56a;color:#fff;font-size:.8rem;line-height:20px}
.qz-list>div.no::after{content:'✕';background:#f0655a}
.qz-end .qz-next{align-self:center;min-width:200px;font-size:1.1rem}
.qz.wide .qz-main{flex-direction:row;gap:12px}
.qz.wide .qz-stage{flex:1.12 1 0}
.qz.wide .qz-side{flex:1 1 0;min-width:0;justify-content:center;gap:12px}
.qz.wide .qz-tell{flex:none}
.qz.roomy .qz-ask{padding:16px 20px 18px}.qz.roomy .qz-ask h3{font-size:1.42rem}.qz.roomy .qz-opt{min-height:66px;font-size:1.16rem;padding-left:11px;gap:12px}.qz.roomy .qz-help button{min-height:48px;font-size:.98rem}
.qz.roomy .qz-tell p{font-size:1.05rem}.qz.roomy .qz-tell b{font-size:1.2rem}.qz.roomy .qz-tell>svg{width:84px;height:88px}
.qz.roomy .qz-list{align-content:center;grid-template-columns:repeat(auto-fill,minmax(112px,1fr))}.qz.roomy .qz-list>div{font-size:.92rem}.qz.roomy .qz-list>div svg{height:84px}
.qz.tight{gap:6px;padding:7px}.qz.tight .qz-main,.qz.tight .qz-side{gap:6px}.qz.tight .qz-opt{min-height:44px;font-size:.95rem}.qz.tight .qz-opt em{width:27px;height:27px;border-radius:9px}.qz.tight .qz-help button{min-height:36px}.qz.tight .qz-ask{padding:5px 10px 7px}.qz.tight .qz-ask h3{font-size:1.02rem;line-height:1.35}.qz.tight .qz-ask span{margin-bottom:1px}.qz.tight .qz-time{height:20px}.qz.tight .qz-tell{padding:6px 8px}.qz.tight .qz-tell p{font-size:.86rem;line-height:1.4}.qz.tight .qz-tell>svg{width:44px;height:48px}.qz.tight .qz-opts.flat .qz-opt{min-height:46px}
.qz.tight .qz-end{padding:9px;gap:7px}.qz.tight .qz-end header svg{width:54px;height:58px}.qz.tight .qz-end h2{font-size:1.15rem}.qz.tight .qz-end header p{font-size:.9rem}.qz.tight .qz-list{grid-template-columns:repeat(auto-fill,minmax(84px,1fr))}.qz.tight .qz-list>div svg{height:44px}.qz.tight .qz-end .qz-next{min-height:42px}
.qz kbd{display:none;font:inherit;font-size:.72rem;opacity:.6;border:1px solid currentColor;border-radius:5px;padding:0 5px}
@media (hover:hover) and (pointer:fine){.qz kbd{display:inline}.qz-opt:hover{background:#fff8e4}.qz-help button:not(:disabled):hover{background:#fff}}
@keyframes qz-in{from{opacity:0;transform:translateY(12px)}}
@keyframes qz-pop{40%{transform:scale(1.28)}}
@keyframes qz-beat{50%{transform:scale(1.25)}}
@keyframes qz-shake{25%{transform:translateX(-6px)}50%{transform:translateX(6px)}75%{transform:translateX(-4px)}}
@keyframes qz-hop{30%{transform:translateY(-12px)}60%{transform:translateY(0)}80%{transform:translateY(-4px)}}
@keyframes qz-fly{0%{opacity:0;transform:translate(-50%,-10%) scale(.6)}20%{opacity:1;transform:translate(-50%,-50%) scale(1.12)}70%{opacity:1;transform:translate(-50%,-70%)}100%{opacity:0;transform:translate(-50%,-130%)}}
@keyframes qz-bit{to{transform:translate(var(--x),var(--y)) rotate(var(--r));opacity:0}}
@media (prefers-reduced-motion:reduce){.qz *{animation-duration:.01s!important;animation-iteration-count:1!important}}
`;

const PRAISE = ['答對了！', '好厲害！', '就是它！', '內行喔！', '沒錯！'];
const COLORS = ['#ff5f6d', '#ffc62e', '#35b56a', '#3f8fe0', '#b48af0', '#ff8a3d'];
const HELP = [
  { id: 'half', text: '✂️ 刪兩個', key: 'z' },
  { id: 'more', text: '⏰ 加 8 秒', key: 'x' },
  { id: 'swap', text: '🔄 換一題', key: 'c' }
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** 最近出過的題目，記在這台裝置上，下一局盡量不重複 */
export function recent(name, max) {
  const key = `arcade_quiz_seen_${name}`;
  let list = [];
  try {
    const v = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(v)) list = v.filter((x) => typeof x === 'string').slice(-max);
  } catch {
    /* 讀不到就當作沒玩過 */
  }
  return {
    list: () => list,
    add(k) {
      list = [...list.filter((x) => x !== k), k].slice(-max);
      try {
        localStorage.setItem(key, JSON.stringify(list));
      } catch {
        /* 存不進去也不影響遊戲 */
      }
    }
  };
}

export function createQuiz(context, opt) {
  const { container, onScore, onGameOver } = context;
  const { look, mascot, seconds, scene, buildDeck, spare, bonus = () => 0, onSeen = () => {}, report } = opt;

  let deck = [];
  let log = [];
  let index = 0;
  let score = 0;
  let combo = 0;
  let best = 0;
  let correct = 0;
  let left = seconds;
  let phase = 'idle'; // ask 作答、told 看解說、end 成績單、over 結束
  let hold = 0;
  let holdMax = 1;
  let paused = false;
  let cursor = -1;
  let used = {};
  let raf = 0;
  let last = 0;
  let shownSec = -1;
  let wide = false;

  const root = document.createElement('div');
  root.className = 'qz';
  root.style.cssText = `--qz-bg:${look.bg};--qz-main:${look.main}`;
  root.innerHTML = `<style>${CSS}</style>
    <div class="qz-top"><div class="qz-pips"></div><div class="qz-chip"></div></div>
    <div class="qz-time"><i></i><b></b></div>
    <div class="qz-main"><div class="qz-stage"></div><div class="qz-side"></div></div>`;
  container.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const pips = $('.qz-pips');
  const chip = $('.qz-chip');
  const time = $('.qz-time');
  const bar = $('.qz-time i');
  const sec = $('.qz-time b');
  const stage = $('.qz-stage');
  const side = $('.qz-side');
  scene.mount(stage);

  /** 依照可用大小換版面：直的一欄、橫的兩欄 */
  function fit() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (!w || !h) return;
    wide = w >= 560 && w > h * 1.12;
    root.classList.toggle('wide', wide);
    root.classList.toggle('roomy', wide && h >= 470 && w >= 760);
    root.classList.toggle('tight', h < (wide ? 400 : 600));
    root.style.setProperty('--qz-pic', `${Math.round(Math.max(56, Math.min(150, wide ? h * 0.2 : h * 0.135)))}px`);
    side.style.minHeight = '';
    if (phase === 'ask') side.style.minHeight = `${side.offsetHeight}px`;
    scene.resize?.(stage.clientWidth, stage.clientHeight, wide);
  }
  const watcher = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
  watcher?.observe(root);

  const mult = () => 1 + Math.min(4, Math.max(0, combo - 1)) * 0.2;
  function drawTop() {
    pips.innerHTML = deck.map((_, i) => `<i class="${log[i] ? (log[i].ok ? 'ok' : 'no') : i === index ? 'on' : ''}"></i>`).join('');
    chip.className = `qz-chip${combo > 1 ? ' hot' : ''}`;
    chip.textContent = combo > 1 ? `🔥 連對 ${combo}　×${mult().toFixed(1)}` : `第 ${Math.min(index + 1, deck.length)} / ${deck.length} 題`;
  }
  function drawTime() {
    bar.style.transform = `scaleX(${Math.max(0, Math.min(1, left / seconds)).toFixed(4)})`;
    const s = Math.ceil(left);
    if (s === shownSec) return;
    if (phase === 'ask' && s <= 5 && s > 0 && s < shownSec) sfx.tick();
    shownSec = s;
    sec.textContent = `${s} 秒`;
    time.classList.toggle('low', s <= 5);
  }

  function showQuestion() {
    const q = deck[index];
    phase = 'ask';
    left = seconds;
    shownSec = -1;
    cursor = -1;
    side.style.minHeight = '';
    drawTop();
    drawTime();
    const pics = q.options.some((o) => o.pic);
    const long = q.options.some((o) => o.label.length > 9);
    side.innerHTML = `
      <div class="qz-ask"><span>${esc(q.tag)}</span><h3>${esc(q.ask)}</h3></div>
      <div class="qz-opts${pics ? ` pics${q.flat ? ' flat' : ''}` : long ? ' one' : ''}">${q.options
        .map((o, i) => `<button type="button" class="qz-opt" data-i="${i}"${pics ? ` aria-label="第 ${i + 1} 張圖"` : ''}><em>${i + 1}</em>${o.pic || ''}<span>${esc(o.label)}</span></button>`)
        .join('')}</div>
      <div class="qz-help">${HELP.map((h) => `<button type="button" data-h="${h.id}"${used[h.id] ? ' disabled' : ''}>${h.text} <kbd>${h.key.toUpperCase()}</kbd></button>`).join('')}</div>`;
    scene.show(q, index);
    onSeen(q);
    fit();
  }

  const optionEls = () => [...side.querySelectorAll('.qz-opt')];
  function mark(i) {
    const els = optionEls();
    cursor = i;
    els.forEach((e, k) => e.classList.toggle('cur', k === i));
  }

  function burst() {
    for (let i = 0; i < 16; i++) {
      const b = document.createElement('i');
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
      const d = 70 + Math.random() * 90;
      b.className = 'qz-bit';
      b.style.cssText = `background:${COLORS[i % 6]};--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d)}px;--r:${Math.round(Math.random() * 500)}deg`;
      stage.appendChild(b);
      b.addEventListener('animationend', () => b.remove());
    }
  }
  function fly(text, bad) {
    const f = document.createElement('div');
    f.className = `qz-fly${bad ? ' bad' : ''}`;
    f.textContent = text;
    stage.appendChild(f);
    f.addEventListener('animationend', () => f.remove());
  }

  /** 作答；null 代表時間到 */
  function answer(i) {
    if (phase !== 'ask' || paused) return;
    const q = deck[index];
    const els = optionEls();
    if (i !== null && (!els[i] || els[i].classList.contains('cut'))) return;
    const ok = i === q.answer;
    let pts = 0;
    phase = 'told';
    if (ok) {
      combo++;
      best = Math.max(best, combo);
      correct++;
      pts = Math.round((100 + Math.ceil(left) * 10 + bonus(q, left)) * mult());
      score += pts;
      onScore(score);
      sfx.coin();
      if (combo > 2) sfx.powerup();
      burst();
      fly(`+${pts}`);
    } else {
      combo = 0;
      sfx.hurt();
      fly(i === null ? '時間到' : '可惜！', true);
    }
    log[index] = { q, ok, pick: i };
    drawTop();
    if (ok && combo > 1) chip.classList.add('pop');

    const pics = side.querySelector('.qz-opts').classList.contains('pics');
    side.querySelector('.qz-opts').classList.add('done');
    els.forEach((e, k) => {
      e.classList.remove('cur', 'cut');
      if (k === q.answer) e.classList.add('right');
      else if (k === i) e.classList.add('wrong');
      else e.classList.add(pics ? 'fade' : 'gone');
    });
    if (pics) side.querySelector('.qz-ask').remove();
    side.querySelector('.qz-help').remove();
    const tell = document.createElement('div');
    tell.className = `qz-tell${ok ? '' : ' bad'}`;
    const right = q.options[q.answer].label;
    const head = ok ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : `${i === null ? '時間到！' : ''}答案是「${right}」`;
    tell.innerHTML = `${svg(host(mascot, ok ? 'happy' : 'sad'), '-50 -54 100 106')}<div><b>${esc(head)}</b><p>${esc(q.why)}</p></div>`;
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'qz-next';
    next.innerHTML = `${index + 1 < deck.length ? '下一題' : '看成績'} ▶<i></i>`;
    next.addEventListener('click', goNext);
    tell.appendChild(next);
    side.appendChild(tell);
    hold = holdMax = ok ? 6 : 9;
    scene.answered(q, ok, index);
  }

  function goNext() {
    if (phase !== 'told' || paused) return;
    index++;
    if (index >= deck.length) showEnd();
    else showQuestion();
  }

  function help(id) {
    if (phase !== 'ask' || paused || used[id]) return;
    const q = deck[index];
    if (id === 'half') {
      const wrong = optionEls().map((_, k) => k).filter((k) => k !== q.answer);
      wrong.splice(Math.floor(Math.random() * wrong.length), 1);
      optionEls().forEach((e, k) => wrong.includes(k) && e.classList.add('cut'));
      if (wrong.includes(cursor)) mark(-1);
    } else if (id === 'more') {
      left = Math.min(seconds, left + 8);
      shownSec = -1;
      scene.rewind?.(left);
      drawTime();
    } else {
      const other = spare(q, deck, index);
      if (!other) return;
      deck[index] = other;
    }
    used[id] = true;
    sfx.powerup();
    if (id === 'swap') showQuestion();
    else side.querySelector(`[data-h="${id}"]`).disabled = true;
  }

  /** 成績單：每一題的圖和答案，答錯的用紅框標出來 */
  function showEnd() {
    phase = 'end';
    hold = holdMax = 20;
    sfx.win();
    const r = report({ correct, total: deck.length, best, score });
    const end = document.createElement('div');
    end.className = 'qz-end';
    end.innerHTML = `<header>${svg(host(mascot, correct * 2 >= deck.length ? 'happy' : 'idle'), '-50 -54 100 106')}<div><h2>${esc(r.title)}</h2><p>${esc(r.line)}</p></div></header>
      <div class="qz-list">${log.map(({ q, ok }) => `<div class="${ok ? '' : 'no'}">${scene.stamp(q)}${esc(q.name || q.options[q.answer].label)}</div>`).join('')}</div>
      <button type="button" class="qz-next">看分數 ▶<i></i></button>`;
    end.querySelector('.qz-next').addEventListener('click', finish);
    // 玩家在看錯題的時候，不要自己跳走
    const stay = () => {
      if (phase === 'end') hold = holdMax;
    };
    end.querySelector('.qz-list').addEventListener('pointerdown', stay);
    end.querySelector('.qz-list').addEventListener('wheel', stay, { passive: true });
    root.appendChild(end);
  }
  function finish() {
    if (phase !== 'end' || paused) return;
    phase = 'over';
    cancelAnimationFrame(raf);
    raf = 0;
    onGameOver(score, report({ correct, total: deck.length, best, score }).text);
  }

  function frame(ts) {
    raf = 0;
    if (paused || phase === 'idle' || phase === 'over') return;
    const dt = last ? Math.min(0.25, (ts - last) / 1000) : 0;
    last = ts;
    if (phase === 'ask') {
      left = Math.max(0, left - dt);
      drawTime();
      scene.tick(deck[index], left, dt);
      if (left <= 0) answer(null);
    } else {
      hold -= dt;
      const b = root.querySelector(phase === 'end' ? '.qz-end .qz-next i' : '.qz-tell .qz-next i');
      if (b) b.style.transform = `scaleX(${Math.max(0, hold / holdMax).toFixed(3)})`;
      scene.idle?.(dt);
      if (hold <= 0) (phase === 'end' ? finish : goNext)();
    }
    run();
  }
  function run() {
    if (!raf && !paused && phase !== 'idle' && phase !== 'over') raf = requestAnimationFrame(frame);
  }

  root.addEventListener('click', (e) => {
    document.activeElement?.blur?.(); // 按過的按鈕不要留著焦點，免得空白鍵又按到它
    const o = e.target.closest?.('.qz-opt');
    if (o) return answer(Number(o.dataset.i));
    const h = e.target.closest?.('[data-h]');
    if (h) help(h.dataset.h);
  });
  const onKey = (e) => {
    if (paused || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key >= '1' && e.key <= '4') answer(Number(e.key) - 1);
    const h = HELP.find((x) => x.key === e.key.toLowerCase());
    if (h) help(h.id);
  };
  window.addEventListener('keydown', onKey);

  return {
    start() {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      root.querySelector('.qz-end')?.remove();
      root.classList.remove('paused');
      deck = buildDeck();
      log = [];
      index = score = combo = best = correct = 0;
      used = {};
      paused = false;
      onScore(0);
      scene.reset?.();
      showQuestion();
      run();
    },
    pause() {
      paused = true;
      root.classList.add('paused');
      cancelAnimationFrame(raf);
      raf = 0;
    },
    resume() {
      if (!paused) return;
      paused = false;
      root.classList.remove('paused');
      last = 0;
      run();
    },
    destroy() {
      phase = 'idle';
      cancelAnimationFrame(raf);
      watcher?.disconnect();
      window.removeEventListener('keydown', onKey);
      root.remove();
    },
    handleInput(action, pressed) {
      if (!pressed || paused) return;
      if (action === 'action') {
        if (phase === 'told') goNext();
        else if (phase === 'end') finish();
        else if (cursor >= 0) answer(cursor);
        return;
      }
      const step = { left: -1, right: 1, up: -2, down: 2 }[action];
      if (!step || phase !== 'ask') return;
      const one = side.querySelector('.qz-opts').classList.contains('one');
      const move = one ? Math.sign(step) : step;
      const els = optionEls();
      let i = cursor < 0 ? 0 : cursor + move;
      for (let k = 0; k < 4 && els[(i + 8) % 4]?.classList.contains('cut'); k++) i += Math.sign(move);
      mark((i + 8) % 4);
    }
  };
}
