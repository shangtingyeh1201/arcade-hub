import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 7. 極速反應王 (Reflex Duel)
 * 10 回合反應力挑戰：綠燈搶拍、目標閃現點擊、干擾假動作防誤觸，依平均 ms 與準確率換算積分
 */
export function createReflexDuelGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 460;
  const TOTAL_ROUNDS = 10;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let round = 0;
  let score = 0;
  let state = 'wait'; // 'wait' | 'go' | 'decoy' | 'feedback'
  let roundType = 'light'; // 'light' | 'target' | 'decoy'
  let timer = 0;
  let goTimestamp = 0;
  let targetPos = { x: WIDTH / 2, y: HEIGHT / 2, r: 34 };
  let reactionTimes = [];
  let hits = 0;
  let mistakes = 0;
  let feedbackText = '';
  let feedbackColor = '#f8fafc';

  function startRound() {
    round++;
    if (round > TOTAL_ROUNDS) {
      const avgMs = reactionTimes.length
        ? Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length)
        : 0;
      const accuracy = Math.round((hits / TOTAL_ROUNDS) * 100);
      const finalScore = Math.max(0, Math.round(score * (0.5 + accuracy / 200)));
      onScore(finalScore);
      loop.stop();
      render();
      sfx.win();
      onGameOver(finalScore, `平均反應 ${avgMs}ms · 準確率 ${accuracy}%`);
      return;
    }

    const roll = Math.random();
    roundType = roll < 0.4 ? 'light' : roll < 0.78 ? 'target' : 'decoy';
    state = 'wait';
    timer = 0.9 + Math.random() * 1.8;
    targetPos = {
      x: 70 + Math.random() * (WIDTH - 140),
      y: 120 + Math.random() * (HEIGHT - 220),
      r: 34
    };
  }

  function resetGame() {
    round = 0;
    score = 0;
    reactionTimes = [];
    hits = 0;
    mistakes = 0;
    feedbackText = '';
    onScore(0);
    startRound();
  }

  function handleTap(tapX = null, tapY = null) {
    if (!loop.isRunning() || loop.isPaused() || state === 'feedback') return;

    if (state === 'wait') {
      mistakes++;
      score = Math.max(0, score - 250);
      onScore(score);
      feedbackText = '太早出手！-250';
      feedbackColor = '#f43f5e';
      state = 'feedback';
      timer = 0.85;
      sfx.hurt();
      return;
    }

    if (state === 'decoy') {
      mistakes++;
      score = Math.max(0, score - 300);
      onScore(score);
      feedbackText = '中了假動作！-300';
      feedbackColor = '#f43f5e';
      state = 'feedback';
      timer = 0.85;
      sfx.hurt();
      return;
    }

    if (state === 'go') {
      if (roundType === 'target' && tapX !== null && tapY !== null) {
        if (Math.hypot(tapX - targetPos.x, tapY - targetPos.y) > targetPos.r + 22) {
          mistakes++;
          feedbackText = '沒點中目標！0 分';
          feedbackColor = '#fb923c';
          state = 'feedback';
          timer = 0.8;
          sfx.hit();
          return;
        }
      }
      const ms = Math.max(80, Math.round(performance.now() - goTimestamp));
      reactionTimes.push(ms);
      hits++;
      const pts = Math.max(100, 1000 - ms);
      score += pts;
      onScore(score);
      feedbackText = `${ms} ms！+${pts}`;
      feedbackColor = '#22c55e';
      state = 'feedback';
      timer = 0.85;
      sfx.coin();
    }
  }

  const onPointerDown = (e) => {
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    handleTap(x, y);
  };

  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    timer -= dt;
    if (state === 'wait' && timer <= 0) {
      if (roundType === 'decoy') {
        state = 'decoy';
        timer = 1.15;
        sfx.blip();
      } else {
        state = 'go';
        goTimestamp = performance.now();
        timer = 1.6;
        sfx.countdown(true);
      }
    } else if (state === 'decoy' && timer <= 0) {
      hits++;
      score += 400;
      onScore(score);
      feedbackText = '成功忍住假動作！+400';
      feedbackColor = '#38bdf8';
      state = 'feedback';
      timer = 0.8;
      sfx.coin();
    } else if (state === 'go' && timer <= 0) {
      mistakes++;
      feedbackText = '反應逾時！0 分';
      feedbackColor = '#fb923c';
      state = 'feedback';
      timer = 0.8;
      sfx.hit();
    } else if (state === 'feedback' && timer <= 0) {
      startRound();
    }
  }

  function render() {
    ctx.fillStyle = state === 'go' && roundType === 'light' ? '#064e3b' : '#090d16';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Header
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`ROUND ${Math.min(round, TOTAL_ROUNDS)} / ${TOTAL_ROUNDS}`, 16, 26);
    ctx.textAlign = 'right';
    ctx.fillText(`失誤 ${mistakes}`, WIDTH - 16, 26);

    ctx.textAlign = 'center';
    if (state === 'wait') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(WIDTH / 2, HEIGHT / 2 - 20, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('預備中…看到綠燈或目標再點！', WIDTH / 2, HEIGHT / 2 + 65);
    } else if (state === 'go') {
      if (roundType === 'light') {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(WIDTH / 2, HEIGHT / 2 - 20, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('現在點擊！', WIDTH / 2, HEIGHT / 2 - 10);
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(targetPos.x, targetPos.y, targetPos.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#090d16';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('搶拍!', targetPos.x, targetPos.y + 6);
      }
    } else if (state === 'decoy') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(targetPos.x, targetPos.y, targetPos.r + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('✕ 假動作！別點！', targetPos.x, targetPos.y + 6);
    } else if (state === 'feedback') {
      ctx.fillStyle = feedbackColor;
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(feedbackText, WIDTH / 2, HEIGHT / 2);
    }
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      loop.pause();
    },
    resume() {
      // 在綠燈／假動作時暫停會重新預備，避免用暫停換取反應時間
      if (state === 'go' || state === 'decoy') {
        state = 'wait';
        timer = 0.9 + Math.random() * 1.8;
      }
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!pressed) return;
      if (action === 'action' || action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        handleTap();
      }
    }
  };
}
