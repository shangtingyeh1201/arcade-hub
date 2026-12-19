import { sfx } from '../_shared/sfx.js';
import { SHOP_ITEMS, renderShopClueSvg } from './shop-logos.js';

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 11. 看圖猜台灣店家 (Taiwan Shop Guesser — 圖片為主)
 * 自繪 20 家台灣經典連鎖店招牌配色與幾何特徵，3 階段逐步揭曉、限時搶答、越早猜對越高分
 */
export function createTaiwanShopGuessGame(context) {
  const { container, onScore, onGameOver } = context;

  const TIME_PER_Q = 15;
  const QUESTIONS_PER_GAME = 10;

  let deck = [];
  let index = 0;
  let score = 0;
  let combo = 0;
  let correctCount = 0;
  let timeLeft = TIME_PER_Q;
  let revealStage = 0;
  let locked = false;
  let paused = false;
  let running = false;
  let timerId = null;
  let advanceIn = 0; // 答題後倒數換下一題（秒），由同一個計時器驅動，暫停時也會停

  const root = document.createElement('div');
  root.className = 'quiz-root';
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
      if (!running || paused) return;
      if (locked) {
        if (advanceIn > 0) {
          advanceIn -= 0.25;
          if (advanceIn <= 0) goNext();
        }
        return;
      }
      timeLeft = Math.max(0, timeLeft - 0.25);

      const nextStage = timeLeft <= 5 ? 2 : timeLeft <= 10 ? 1 : 0;
      if (nextStage > revealStage) {
        revealStage = nextStage;
        updateShopClue();
      }

      const bar = root.querySelector('#ts-timer-fill');
      const secEl = root.querySelector('#ts-timer-sec');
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
    const shop = deck[index];
    const svgWrap = root.querySelector('#ts-svg-wrap');
    const hintEl = root.querySelector('#ts-shop-hint');
    if (svgWrap && shop) {
      svgWrap.innerHTML = renderShopClueSvg(shop, revealStage);
    }
    if (hintEl && shop) {
      hintEl.textContent =
        revealStage === 0
          ? '🔍 階段 1/3：局部馬賽克（此時猜對額外 +120 分！）'
          : revealStage === 1
            ? '🔍 階段 2/3：幾何輪廓線索（此時猜對額外 +60 分！）'
            : `💡 提示：${shop.hint}`;
    }
  }

  function renderQuestion() {
    if (index >= deck.length) {
      stopTimer();
      running = false;
      sfx.win();
      onGameOver(score, `看圖猜對 ${correctCount} / ${deck.length} 家店`);
      return;
    }

    const shop = deck[index];
    timeLeft = TIME_PER_Q;
    revealStage = 0;
    locked = false;

    root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.8rem;color:#94a3b8;">
        <span style="background:#1e293b;padding:4px 10px;border-radius:999px;color:#fbbf24;font-weight:700;">
          看圖猜店家 · 第 ${index + 1}/${deck.length} 題
        </span>
        <span>🔥 連對 ${combo} · ⏱️ <strong id="ts-timer-sec" style="color:#f8fafc;">${TIME_PER_Q}s</strong></span>
      </div>

      <div style="height:6px;background:#1e293b;border-radius:999px;overflow:hidden;">
        <div id="ts-timer-fill" style="width:100%;height:100%;background:#38bdf8;transition:width 0.2s linear;"></div>
      </div>

      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:10px;">
        <div id="ts-svg-wrap"></div>
        <div id="ts-shop-hint" style="font-size:0.78rem;color:#38bdf8;text-align:center;"></div>
        <button id="ts-reveal-btn" type="button" style="align-self:center;border:1px solid rgba(148,163,184,0.3);background:#1e293b;color:#e2e8f0;border-radius:8px;padding:4px 10px;font-size:0.75rem;cursor:pointer;">
          👀 提早看下一階段線索
        </button>
        <h3 style="margin:0;font-size:0.98rem;line-height:1.4;text-align:center;">請問這個招牌配色與幾何特徵是哪一家店？</h3>
      </div>

      <div id="ts-feedback" style="min-height:84px;font-size:0.8rem;text-align:center;color:#94a3b8;"></div>

      <div id="ts-options" class="quiz-options">
        ${shop.options
          .map(
            (opt, i) => `
          <button class="ts-opt-btn" data-opt="${opt}" type="button" style="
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

    updateShopClue();
    root.querySelector('#ts-reveal-btn')?.addEventListener('click', () => {
      if (locked || revealStage >= 2) return;
      revealStage++;
      sfx.blip();
      updateShopClue();
    });

    root.querySelectorAll('.ts-opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleAnswer(btn.dataset.opt));
    });
  }

  function handleAnswer(selected) {
    if (locked || !running || paused) return;
    locked = true;
    const shop = deck[index];
    const isCorrect = selected === shop.answer;
    const fb = root.querySelector('#ts-feedback');

    const usedStage = revealStage;
    revealStage = 2;
    updateShopClue();

    root.querySelectorAll('.ts-opt-btn').forEach((btn) => {
      const val = btn.dataset.opt;
      btn.disabled = true;
      if (val === shop.answer) {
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
      const earlyBonus = (2 - usedStage) * 60;
      const mult = 1 + Math.min(4, combo - 1) * 0.2;
      const pts = Math.round((100 + timeBonus + earlyBonus) * mult);
      score += pts;
      onScore(score);
      sfx.coin();
      if (fb) {
        fb.style.color = '#4ade80';
        fb.textContent = `✅ 答對！+${pts} 分（${shop.hint}）`;
      }
    } else {
      combo = 0;
      sfx.hurt();
      if (fb) {
        fb.style.color = '#fda4af';
        fb.textContent = `${selected === null ? '⏰ 時間到！' : '❌ 答錯了！'}正解：${shop.answer}（${shop.hint}）`;
      }
    }

    // 答錯多留時間看招牌與解說；也可按「下一題」或空白鍵直接跳過
    advanceIn = isCorrect ? 2.5 : 4;
    if (fb) {
      const next = document.createElement('button');
      next.type = 'button';
      next.textContent = '下一題 ▶';
      next.style.cssText =
        'display:block;margin:8px auto 0;padding:8px 18px;min-height:36px;border-radius:999px;border:1px solid rgba(148,163,184,0.4);background:#1e293b;color:#f8fafc;font-weight:700;cursor:pointer;';
      next.addEventListener('click', goNext);
      fb.appendChild(next);
    }
  }

  function goNext() {
    if (!locked || !running || paused) return;
    advanceIn = 0;
    index++;
    renderQuestion();
  }

  const onKeyDown = (e) => {
    if (!running || paused || locked) return;
    const num = Number(e.key);
    if (num >= 1 && num <= 4) {
      const shop = deck[index];
      if (shop && shop.options[num - 1]) {
        handleAnswer(shop.options[num - 1]);
      }
    }
  };

  window.addEventListener('keydown', onKeyDown);

  return {
    start() {
      stopTimer();
      advanceIn = 0;
      deck = shuffle(SHOP_ITEMS).slice(0, QUESTIONS_PER_GAME).map((s) => ({
        ...s,
        options: shuffle(s.options)
      }));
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
    handleInput(action, pressed) {
      if (action === 'action' && pressed) goNext();
    }
  };
}
