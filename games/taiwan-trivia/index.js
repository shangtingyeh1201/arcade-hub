import { sfx } from '../_shared/sfx.js';
import { buildQuizDeck } from './questions.js';
import { renderShopClueSvg } from './shop-logos.js';

/**
 * 10. 台灣小知識＆看圖猜店家 (Taiwan Trivia & Shop Guesser)
 * 包含台灣夜市美食/地標/冷知識 + 內嵌 SVG 看圖猜店家（逐步揭曉、限時搶答、連對加分）
 */
export function createTaiwanTriviaGame(context) {
  const { container, onScore, onGameOver } = context;

  const TIME_PER_Q = 15;
  let deck = [];
  let index = 0;
  let score = 0;
  let combo = 0;
  let correctCount = 0;
  let timeLeft = TIME_PER_Q;
  let revealStage = 0; // 0, 1, 2 for shop questions
  let locked = false;
  let paused = false;
  let running = false;
  let timerId = null;

  const root = document.createElement('div');
  root.style.cssText = `
    width: 100%;
    max-width: 440px;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
    padding: 14px;
    background: #0b1120;
    border: 1px solid rgba(148,163,184,0.22);
    border-radius: 16px;
    color: #f8fafc;
    overflow-y: auto;
  `;
  container.appendChild(root);

  function stopTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    timerId = setInterval(() => {
      if (!running || paused || locked) return;
      timeLeft = Math.max(0, timeLeft - 0.25);

      // 看圖猜店家隨時間自動揭曉更多線索
      const q = deck[index];
      if (q?.kind === 'shop') {
        const nextStage = timeLeft <= 5 ? 2 : timeLeft <= 10 ? 1 : 0;
        if (nextStage > revealStage) {
          revealStage = nextStage;
          updateShopClue();
        }
      }

      const bar = root.querySelector('#tt-timer-fill');
      const secEl = root.querySelector('#tt-timer-sec');
      if (bar) {
        bar.style.width = `${(timeLeft / TIME_PER_Q) * 100}%`;
        bar.style.background = timeLeft <= 5 ? '#ef4444' : '#38bdf8';
      }
      if (secEl) secEl.textContent = `${Math.ceil(timeLeft)}s`;

      if (timeLeft <= 0) {
        handleAnswer(null);
      }
    }, 250);
  }

  function updateShopClue() {
    const q = deck[index];
    const svgWrap = root.querySelector('#tt-svg-wrap');
    const hintEl = root.querySelector('#tt-shop-hint');
    if (svgWrap && q?.shop) {
      svgWrap.innerHTML = renderShopClueSvg(q.shop, revealStage);
    }
    if (hintEl && q?.shop) {
      hintEl.textContent =
        revealStage === 0
          ? '🔍 階段 1/3：局部馬賽克（越早猜對加分越多！）'
          : revealStage === 1
            ? '🔍 階段 2/3：幾何輪廓線索揭曉'
            : `💡 提示：${q.shop.hint}`;
    }
  }

  function renderQuestion() {
    if (index >= deck.length) {
      stopTimer();
      running = false;
      sfx.win();
      onGameOver(score, `答對 ${correctCount} / ${deck.length} 題`);
      return;
    }

    const q = deck[index];
    timeLeft = TIME_PER_Q;
    revealStage = 0;
    locked = false;

    root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.8rem;color:#94a3b8;">
        <span style="background:#1e293b;padding:4px 10px;border-radius:999px;color:#fbbf24;font-weight:700;">
          ${q.category} · 第 ${index + 1}/${deck.length} 題
        </span>
        <span>🔥 連對 ${combo} · ⏱️ <strong id="tt-timer-sec" style="color:#f8fafc;">${TIME_PER_Q}s</strong></span>
      </div>

      <div style="height:6px;background:#1e293b;border-radius:999px;overflow:hidden;">
        <div id="tt-timer-fill" style="width:100%;height:100%;background:#38bdf8;transition:width 0.2s linear;"></div>
      </div>

      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:10px;">
        ${
          q.kind === 'shop'
            ? `
          <div id="tt-svg-wrap"></div>
          <div id="tt-shop-hint" style="font-size:0.78rem;color:#38bdf8;text-align:center;"></div>
          <button id="tt-reveal-btn" type="button" style="align-self:center;border:1px solid rgba(148,163,184,0.3);background:#1e293b;color:#e2e8f0;border-radius:8px;padding:4px 10px;font-size:0.75rem;cursor:pointer;">
            👀 提早看下一階段線索
          </button>
        `
            : ''
        }
        <h3 style="margin:0;font-size:1.02rem;line-height:1.45;text-align:center;">${q.question}</h3>
      </div>

      <div id="tt-feedback" style="min-height:36px;font-size:0.8rem;text-align:center;color:#94a3b8;"></div>

      <div id="tt-options" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        ${q.options
          .map(
            (opt, i) => `
          <button class="tt-opt-btn" data-opt="${opt}" type="button" style="
            padding:12px 10px;
            border-radius:12px;
            border:1px solid rgba(148,163,184,0.28);
            background:#172033;
            color:#f8fafc;
            font-size:0.88rem;
            font-weight:700;
            cursor:pointer;
          ">${i + 1}. ${opt}</button>
        `
          )
          .join('')}
      </div>
    `;

    if (q.kind === 'shop') {
      updateShopClue();
      const revealBtn = root.querySelector('#tt-reveal-btn');
      revealBtn?.addEventListener('click', () => {
        if (locked || revealStage >= 2) return;
        revealStage++;
        sfx.blip();
        updateShopClue();
      });
    }

    root.querySelectorAll('.tt-opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        handleAnswer(btn.dataset.opt);
      });
    });
  }

  function handleAnswer(selected) {
    if (locked || !running || paused) return;
    locked = true;
    const q = deck[index];
    const isCorrect = selected === q.answer;
    const fb = root.querySelector('#tt-feedback');

    if (q.kind === 'shop') {
      revealStage = 2;
      updateShopClue();
    }

    root.querySelectorAll('.tt-opt-btn').forEach((btn) => {
      const val = btn.dataset.opt;
      btn.disabled = true;
      if (val === q.answer) {
        btn.style.background = '#15803d';
        btn.style.borderColor = '#4ade80';
      } else if (val === selected) {
        btn.style.background = '#be123c';
        btn.style.borderColor = '#fb7185';
      }
    });

    if (isCorrect) {
      combo++;
      correctCount++;
      const timeBonus = Math.ceil(timeLeft) * 10;
      const earlyBonus = q.kind === 'shop' ? (2 - revealStage) * 60 : 0;
      const mult = 1 + Math.min(4, combo - 1) * 0.2;
      const pts = Math.round((100 + timeBonus + earlyBonus) * mult);
      score += pts;
      onScore(score);
      sfx.coin();
      if (fb) {
        fb.style.color = '#4ade80';
        fb.textContent = `✅ 答對！+${pts} 分（${q.explain}）`;
      }
    } else {
      combo = 0;
      sfx.hurt();
      if (fb) {
        fb.style.color = '#fda4af';
        fb.textContent = `${selected === null ? '⏰ 時間到！' : '❌ 答錯了！'}正解：${q.answer}（${q.explain}）`;
      }
    }

    setTimeout(() => {
      if (!running) return;
      index++;
      renderQuestion();
    }, 1500);
  }

  const onKeyDown = (e) => {
    if (!running || paused || locked) return;
    const num = Number(e.key);
    if (num >= 1 && num <= 4) {
      const q = deck[index];
      if (q && q.options[num - 1]) {
        handleAnswer(q.options[num - 1]);
      }
    }
  };

  window.addEventListener('keydown', onKeyDown);

  return {
    start() {
      stopTimer();
      deck = buildQuizDeck();
      index = 0;
      score = 0;
      combo = 0;
      correctCount = 0;
      running = true;
      paused = false;
      onScore(0);
      renderQuestion();
      startTimer();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    destroy() {
      running = false;
      stopTimer();
      window.removeEventListener('keydown', onKeyDown);
      root.remove();
    },
    handleInput() {}
  };
}
