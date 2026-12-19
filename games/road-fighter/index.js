import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 9. 公路賽車競速 (Road Fighter 風格)
 * 俯視角高速賽道閃避車流與油漬路障、拾取燃料罐維持續航
 */
export function createRoadFighterGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 480;
  const ROAD_LEFT = 54;
  const ROAD_RIGHT = WIDTH - 54;
  const ROAD_W = ROAD_RIGHT - ROAD_LEFT;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let car = null;
  let fuel = 100;
  let hp = 3;
  let speed = 220;
  let distance = 0;
  let score = 0;
  let bonus = 0; // 燃料罐與驚險超車加分（與里程分開累計，避免被里程重算蓋掉）
  let nearCombo = 0;
  let targetX = null; // 手指拖曳目標，車子會以有限速度跟過去
  let floats = [];
  let scrollY = 0;
  let entities = []; // traffic cars, fuel cans, oil slicks
  let spawnTimer = 0;
  let invuln = 0;
  let slipTimer = 0;
  const input = { left: false, right: false, up: false };

  function resetGame() {
    car = { x: WIDTH / 2, y: HEIGHT - 76, w: 24, h: 40 };
    fuel = 100;
    hp = 3;
    speed = 230;
    distance = 0;
    score = 0;
    bonus = 0;
    nearCombo = 0;
    targetX = null;
    floats = [];
    scrollY = 0;
    entities = [];
    spawnTimer = 0.5;
    invuln = 0;
    slipTimer = 0;
    input.left = false;
    input.right = false;
    input.up = false;
    onScore(0);
  }

  function addFloat(text, color) {
    floats.push({ text, color, x: car.x, y: car.y - 34, life: 0.9 });
  }

  /** 挑一個不會和上方其他物件重疊的位置，避免燃料罐生在車子裡面 */
  function pickSpawnX() {
    let x = 0;
    for (let tries = 0; tries < 6; tries++) {
      x = ROAD_LEFT + 22 + Math.random() * (ROAD_W - 44);
      if (!entities.some((en) => en.y < 40 && Math.abs(en.x - x) < 34)) break;
    }
    return x;
  }

  function spawnEntity() {
    const roll = Math.random();
    const x = pickSpawnX();
    if (roll < 0.24) {
      entities.push({ type: 'fuel', x, y: -30, w: 22, h: 26, vy: 0 });
    } else if (roll < 0.38) {
      entities.push({ type: 'oil', x, y: -30, w: 28, h: 18, vy: 0 });
    } else {
      const swerve = Math.random() < 0.3 ? (Math.random() < 0.5 ? -36 : 36) : 0;
      entities.push({
        type: 'traffic',
        x,
        y: -45,
        w: 24,
        h: 38,
        vy: 60 + Math.random() * 65,
        vx: swerve,
        color: swerve !== 0 ? '#facc15' : '#ef4444'
      });
    }
  }

  const onPointerMove = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    if (e.buttons > 0 || e.pointerType === 'touch') {
      const { x } = toLocalCoords(e.clientX, e.clientY);
      targetX = Math.max(ROAD_LEFT + 14, Math.min(ROAD_RIGHT - 14, x));
    }
  };

  const onPointerEnd = () => {
    targetX = null;
  };

  const onPointerDown = (e) => {
    onPointerMove(e);
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerEnd);
  window.addEventListener('pointercancel', onPointerEnd);

  function update(dt) {
    if (invuln > 0) invuln -= dt;
    if (slipTimer > 0) slipTimer -= dt;

    const targetSpeed = input.up ? 390 : 250 + Math.min(110, distance / 80);
    speed += (targetSpeed - speed) * Math.min(1, dt * 4);

    const steer = slipTimer > 0 ? 100 : 230;
    if (input.left) car.x -= steer * dt;
    if (input.right) car.x += steer * dt;
    if (targetX !== null && !input.left && !input.right) {
      const maxMove = (slipTimer > 0 ? 110 : 620) * dt;
      car.x += Math.max(-maxMove, Math.min(maxMove, targetX - car.x));
    }
    car.x = Math.max(ROAD_LEFT + 14, Math.min(ROAD_RIGHT - 14, car.x));

    scrollY = (scrollY + speed * dt) % 40;
    distance += (speed * dt) / 10;
    fuel -= dt * (input.up ? 5.2 : 3.6);

    score = Math.floor(distance * 2) + Math.floor(distance / 100) * 50 + bonus;
    onScore(score);

    if (fuel <= 0) {
      fuel = 0;
      loop.stop();
      render();
      sfx.hurt();
      onGameOver(score, `燃料耗盡 · 行駛 ${Math.floor(distance)} m`);
      return;
    }

    for (const f of floats) {
      f.y -= 30 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEntity();
      spawnTimer = Math.max(0.32, 0.88 - distance / 1800);
    }

    for (let i = entities.length - 1; i >= 0; i--) {
      const en = entities[i];
      en.y += (speed - en.vy) * dt;
      if (en.vx) {
        en.x += en.vx * dt;
        if (en.x < ROAD_LEFT + 16 || en.x > ROAD_RIGHT - 16) en.vx *= -1;
      }

      if (en.y > HEIGHT + 60) {
        entities.splice(i, 1);
        continue;
      }

      const hit =
        Math.abs(car.x - en.x) < (car.w + en.w) * 0.44 &&
        Math.abs(car.y - en.y) < (car.h + en.h) * 0.44;

      if (hit) {
        if (en.type === 'fuel') {
          fuel = Math.min(100, fuel + 28);
          bonus += 50;
          addFloat('+50 燃料', '#4ade80');
          sfx.coin();
          entities.splice(i, 1);
        } else if (en.type === 'oil') {
          slipTimer = 0.8;
          sfx.hit();
          entities.splice(i, 1);
        } else if (invuln <= 0) {
          hp--;
          nearCombo = 0;
          invuln = 1.4;
          speed = 140;
          sfx.explode();
          entities.splice(i, 1);
          if (hp <= 0) {
            loop.stop();
            render();
            onGameOver(score, `賽車損毀 · 行駛 ${Math.floor(distance)} m`);
            return;
          }
        }
      } else if (en.type === 'traffic' && !en.passed && en.y > car.y + 30) {
        // 貼身超車加分：連續驚險超車分數遞增
        en.passed = true;
        if (invuln <= 0 && Math.abs(car.x - en.x) < 38) {
          nearCombo++;
          const pts = 20 * Math.min(5, nearCombo);
          bonus += pts;
          addFloat(`驚險超車 +${pts}`, '#facc15');
          sfx.blip();
        } else {
          nearCombo = 0;
        }
      }
    }
  }

  function drawCar(x, y, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.roundRect(x - 11, y - 16, 26, 40, 7);
    ctx.fill();
    ctx.fillStyle = '#020617';
    for (const [wx, wy] of [[-14, -14], [10, -14], [-14, 7], [10, 7]]) ctx.fillRect(x + wx, y + wy, 4, 9);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x - 12, y - 20, 24, 40, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x - 2, y - 19, 4, 38);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(x - 8, y - 10, 16, 9, 3);
    ctx.roundRect(x - 7, y + 7, 14, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(x - 10, y - 20, 5, 3);
    ctx.fillRect(x + 5, y - 20, 5, 3);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x - 10, y + 17, 5, 3);
    ctx.fillRect(x + 5, y + 17, 5, 3);
  }

  function render() {
    // Grass shoulders
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Asphalt road
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ROAD_LEFT, 0, ROAD_W, HEIGHT);

    // Road curbs
    for (let y = -40 + scrollY; y < HEIGHT; y += 40) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ROAD_LEFT - 6, y, 6, 20);
      ctx.fillRect(ROAD_RIGHT, y, 6, 20);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ROAD_LEFT - 6, y + 20, 6, 20);
      ctx.fillRect(ROAD_RIGHT, y + 20, 6, 20);
    }

    // Center dashed line
    ctx.fillStyle = 'rgba(248,250,252,0.5)';
    for (let y = -40 + scrollY; y < HEIGHT; y += 40) {
      ctx.fillRect(WIDTH / 2 - 2, y, 4, 22);
    }

    // Entities
    for (const en of entities) {
      if (en.type === 'fuel') {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(en.x - 10, en.y - 12, 20, 24);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('F', en.x, en.y + 4);
      } else if (en.type === 'oil') {
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.ellipse(en.x, en.y, 14, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawCar(en.x, en.y, en.color);
      }
    }

    // Player car
    if (invuln <= 0 || Math.floor(invuln * 10) % 2 === 0) {
      if (input.up) {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(car.x - 6, car.y + 20);
        ctx.lineTo(car.x + 6, car.y + 20);
        ctx.lineTo(car.x, car.y + 30 + Math.random() * 8);
        ctx.fill();
      }
      drawCar(car.x, car.y, '#38bdf8');
    }

    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.max(60, Math.min(WIDTH - 60, f.x)), f.y);
    }
    ctx.globalAlpha = 1;

    // HUD (Fuel bar & HP)
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(0, 0, WIDTH, 30);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`FUEL`, 10, 19);
    ctx.fillStyle = '#334155';
    ctx.fillRect(46, 10, 100, 10);
    ctx.fillStyle = fuel < 25 ? '#ef4444' : '#22c55e';
    ctx.fillRect(46, 10, Math.max(0, fuel), 10);

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.floor(distance)}m  ${'🚗'.repeat(Math.max(0, hp))}`, WIDTH - 10, 19);
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      targetX = null;
      input.left = false;
      input.right = false;
      input.up = false;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!loop.isRunning() || loop.isPaused()) return;
      if (action === 'left') input.left = pressed;
      else if (action === 'right') input.right = pressed;
      else if (action === 'up' || action === 'action') input.up = pressed;
    }
  };
}
