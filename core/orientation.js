/**
 * 螢幕方向鎖定與相容性提示模組
 * - 支援 Screen Orientation API 的環境（Android Chrome / PWA 全螢幕）會直接鎖定方向
 * - iOS Safari 等不支援 lock() 的瀏覽器，若實際方向與遊戲需求不符，會顯示友善旋轉提示
 */

let requiredOrientation = 'any';
let dismissedForSession = false;
let onChangeCallback = null;

function isLandscapeNow() {
  return window.innerWidth > window.innerHeight;
}

function isMobileTouchDevice() {
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches;
  return Boolean(coarse && Math.min(window.innerWidth, window.innerHeight) <= 640);
}

function checkMismatch() {
  if (!onChangeCallback) return;
  if (requiredOrientation === 'any' || dismissedForSession || !isMobileTouchDevice()) {
    onChangeCallback(false, requiredOrientation);
    return;
  }

  const landscape = isLandscapeNow();
  const mismatch =
    (requiredOrientation === 'portrait' && landscape) ||
    (requiredOrientation === 'landscape' && !landscape);

  onChangeCallback(mismatch, requiredOrientation);
}

export const orientationManager = {
  init(callback) {
    onChangeCallback = callback;
    window.addEventListener('resize', checkMismatch);
    window.addEventListener('orientationchange', checkMismatch);
  },

  /** 重新檢查目前方向（遊戲建立完成後由大廳呼叫） */
  check: checkMismatch,

  async lock(orientation = 'any') {
    requiredOrientation = orientation;
    dismissedForSession = false;

    if (orientation !== 'any' && screen.orientation && typeof screen.orientation.lock === 'function') {
      try {
        await screen.orientation.lock(orientation);
      } catch {
        // 非全螢幕或 iOS Safari 會拒絕 lock()，改由下方提示遮罩處理
      }
    }

    checkMismatch();
  },

  unlock() {
    requiredOrientation = 'any';
    dismissedForSession = false;

    if (screen.orientation && typeof screen.orientation.unlock === 'function') {
      try {
        screen.orientation.unlock();
      } catch {
        // ignore
      }
    }

    if (onChangeCallback) {
      onChangeCallback(false, 'any');
    }
  },

  dismissOverlay() {
    dismissedForSession = true;
    if (onChangeCallback) {
      onChangeCallback(false, requiredOrientation);
    }
  }
};
