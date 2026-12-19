import { sfx } from '../_shared/sfx.js';
import { buildQuizDeck } from './questions.js';

/**
 * 10. 台灣小知識大挑戰 (Taiwan Trivia — 台灣小知識為主)
 * 內建 60 題夜市美食、台灣地標、冷知識與在地文化問答，限時 15 秒搶答與連對加分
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

      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:12px;padding:8px 4px;">
        <div style="font-size:2.4rem;text-align:center;">🧋</div>
        <h3 style="margin:0;font-size:1.08rem;line-height:1.5;text-align:center;">${q.question}</h3>
      </div>

      <div id="tt-feedback" style="min-height:88px;font-size:0.82rem;text-align:center;color:#94a3b8;line-height:1.4;"></div>

      <div id="tt-options" class="quiz-options">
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

    root.querySelectorAll('.tt-opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleAnswer(btn.dataset.opt));
    });
  }

  function handleAnswer(selected) {
    if (locked || !running || paused) return;
    locked = true;
    const q = deck[index];
    const isCorrect = selected === q.answer;
    const fb = root.querySelector('#tt-feedback');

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
      const mult = 1 + Math.min(4, combo - 1) * 0.2;
      const pts = Math.round((100 + timeBonus) * mult);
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

    // 答錯多留時間看解說；也可按「下一題」或空白鍵直接跳過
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
      advanceIn = 0;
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
    handleInput(action, pressed) {
      if (action === 'action' && pressed) goNext();
    }
  };
}
