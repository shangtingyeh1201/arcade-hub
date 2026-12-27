import { storage } from '../../core/storage.js';

/**
 * 辛亥隧道：無盡的出口 (Xinhai Tunnel)
 * 第一／第三人稱 3D 恐怖解謎：騎車拋錨、鬼打牆、倒影暗號、復電、開啟閘門，共 3 種結局。
 * game.js 是建置後的檔案，原始碼與建置方式見大廳 README。
 */
const sound = {
  isEnabled: () => storage.isSoundEnabled(),
  // 按大廳工具列的按鈕，讓圖示、設定與遊戲保持一致
  toggle: () => document.getElementById('btn-game-sound')?.click()
};

export function createXinhaiTunnelGame(context) {
  const { container } = context;
  let game = null;
  let destroyed = false;
  let started = false;
  let paused = false;

  const note = document.createElement('div');
  note.className = 'game-loading';
  note.textContent = '載入中...';
  container.appendChild(note);

  // 3D 主程式較大，進入遊戲後才下載
  function load() {
    note.textContent = '載入中...';
    import('./game.js')
      .then(({ createTunnel }) => {
        if (destroyed) return;
        note.remove();
        game = createTunnel(context, sound);
        game.start();
        if (paused) game.pause();
      })
      .catch((err) => {
        if (destroyed) return;
        started = false;
        console.warn('[xinhai-tunnel] 載入失敗', err);
        note.textContent = '載入失敗，請檢查網路後按「重新開始」。';
      });
  }

  return {
    start() {
      paused = false;
      if (game) return game.start();
      if (started) return;
      started = true;
      load();
    },
    pause() {
      paused = true;
      game?.pause();
    },
    resume() {
      paused = false;
      game?.resume();
    },
    destroy() {
      destroyed = true;
      note.remove();
      game?.destroy();
      game = null;
    }
  };
}
