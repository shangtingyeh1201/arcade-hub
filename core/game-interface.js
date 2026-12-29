/**
 * ============================================================================
 * Arcade Hub — 小遊戲介面規範 (Game Interface Contract)
 * ============================================================================
 *
 * 所有要放進大廳的小遊戲，都必須實作一個工廠函式：
 *
 *   export function createGame(context) {
 *     return {
 *       start() {},                      // [必要] 開始或重新開始遊戲
 *       pause() {},                      // [必要] 暫停遊戲迴圈與計時器
 *       resume() {},                     // [必要] 從暫停恢復
 *       destroy() {},                    // [必要] 清理畫布、事件監聽與動畫迴圈
 *       home() {},                       // [選用] 回到遊戲自己的主頁；有寫的遊戲，暫停與結束畫面會多一個「回遊戲主頁」
 *       handleInput(action, pressed) {}, // [選用] 接收統一輸入 ('up'|'down'|'left'|'right'|'action')
 *     };
 *   }
 *
 * 大廳透過 `context` 傳入給小遊戲的標準介面：
 *   - context.container      : HTMLElement — 遊戲掛載的 DOM 容器
 *   - context.userNickname   : string      — 目前登入玩家暱稱
 *   - context.onScore(score) : Function    — 即時更新大廳 HUD 分數
 *   - context.onGameOver(finalScore, metaText?) : Function — 通知大廳遊戲結束並寫入排行榜
 *   - context.onScoreSubmit(finalScore, metaText?) : Function — onGameOver 的標準別名
 *   - context.getHighScore() : Function    — 取得本遊戲歷史最高分
 *   - context.sound          : Object      — 共用基礎音效 (playScore, playHit, playGameOver, playClick)
 *   - context.sfx            : Object      — 8-bit 復古合成音效工具
 *
 * 註冊檔 (games/registry.js) 每個遊戲的設定欄位：
 *   - id           : string  — 唯一識別碼（同時作為存檔與排行榜鍵名）
 *   - title        : string  — 顯示名稱
 *   - category     : 'retro' | 'casual' | 'reflex' | 'trivia' — 分類
 *   - description  : string  — 一句話介紹
 *   - icon         : string  — Emoji 或圖示
 *   - theme        : string  — 卡片背景漸層 CSS
 *   - orientation  : 'portrait' | 'landscape' | 'any' — 建議螢幕方向
 *   - controls     : 'dpad' | 'dpad-action' | 'lr' | 'none' — 手機虛擬控制器版型
 *   - hint         : string  — 操作說明（顯示在開局提示與暫停畫面）
 *   - touchHint    : string? — 觸控裝置的操作說明，省略時沿用 hint
 *   - create       : (context) => GameInstance
 */

const REQUIRED_METHODS = ['start', 'pause', 'resume', 'destroy'];

/**
 * 驗證小遊戲實例是否符合大廳介面規範
 * @param {object} instance
 * @param {string} gameId
 */
export function validateGameInstance(instance, gameId) {
  if (!instance || typeof instance !== 'object') {
    throw new Error(`[GameInterface] 遊戲 "${gameId}" 必須回傳一個物件實例`);
  }

  for (const method of REQUIRED_METHODS) {
    if (typeof instance[method] !== 'function') {
      throw new Error(
        `[GameInterface] 遊戲 "${gameId}" 缺少必要方法：${method}()`
      );
    }
  }

  return instance;
}
