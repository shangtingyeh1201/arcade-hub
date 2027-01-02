import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walkJs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJs(full));
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) out.push(full);
  }
  return out;
}

// 1. Syntax check every JS file
const files = walkJs(root);
for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
console.log(`✅ 語法檢查通過：共 ${files.length} 個檔案`);

// 2. Smoke-test game registry & interface contract with minimal DOM mock
const noop = () => {};
const mockEl = () => ({
  style: { setProperty: noop, removeProperty: noop },
  classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  dataset: {},
  clientWidth: 360,
  clientHeight: 480,
  offsetWidth: 360,
  offsetHeight: 480,
  width: 360,
  height: 480,
  appendChild: noop,
  remove: noop,
  setAttribute: noop,
  addEventListener: noop,
  removeEventListener: noop,
  // 用 innerHTML 排版的遊戲會馬上找自己放進去的元件，要像真的瀏覽器一樣找得到
  querySelector: () => mockEl(),
  querySelectorAll: () => [],
  getTotalLength: () => 100,
  getPointAtLength: () => ({ x: 0, y: 0 }),
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 480 }),
  getContext: () =>
    new Proxy(
      {},
      {
        get: (_, prop) =>
          prop === 'createLinearGradient' || prop === 'createRadialGradient'
            ? () => ({ addColorStop: noop })
            : noop
      }
    )
});

globalThis.window = {
  addEventListener: noop,
  removeEventListener: noop,
  innerWidth: 400,
  innerHeight: 800
};
globalThis.document = {
  createElement: () => mockEl()
};
globalThis.localStorage = {
  getItem: () => null,
  setItem: noop,
  removeItem: noop
};
globalThis.Path2D = class {};
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = noop;

const { GAMES } = await import('../games/registry.js');
const { validateGameInstance } = await import('../core/game-interface.js');

const seenIds = new Set();
for (const g of GAMES) {
  if (seenIds.has(g.id)) throw new Error(`重複的遊戲 ID: ${g.id}`);
  seenIds.add(g.id);

  if (g.externalUrl) continue;
  if (typeof g.load !== 'function') throw new Error(`${g.id} 缺少 load()`);
  const createGame = await g.load();
  if (typeof createGame !== 'function') throw new Error(`${g.id} 的 load() 未回傳 create 函式`);

  const instance = validateGameInstance(
    createGame({
      container: mockEl(),
      userNickname: '測試玩家',
      onScore: noop,
      onGameOver: noop,
      onScoreSubmit: noop,
      getHighScore: () => 0,
      sound: { playClick: noop, playHit: noop, playScore: noop, playGameOver: noop },
      sfx: {}
    }),
    g.id
  );
  instance.start();
  instance.pause();
  instance.resume();
  instance.destroy();
}
console.log(`✅ 遊戲介面與生命週期驗證通過：共 ${GAMES.length} 款遊戲`);
