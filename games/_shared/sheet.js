/**
 * 先畫好存起來的圖，之後直接貼上去就好，手機比較不會卡。
 * 手機切到別的程式再回來，或顯示卡重新啟動時，瀏覽器可能把圖清掉；
 * 這時候會自動重畫，不會只剩空白。
 */
const again = new WeakMap(); // 存圖 → 重畫的方法
const kept = new Set();

// 有些瀏覽器（例如 iPhone 的 Safari）可能不會通知圖被清掉了：那就在切回來時全部重畫一次
if (typeof HTMLElement !== 'undefined' && !('oncontextrestored' in HTMLElement.prototype) && typeof WeakRef !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    for (const ref of kept) {
      const c = ref.deref();
      if (c) again.get(c)();
      else kept.delete(ref);
    }
  });
}

export function createSheet(w, h, scale, draw) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  const g = c.getContext('2d');
  const paint = () => {
    g.setTransform(scale, 0, 0, scale, 0, 0);
    draw(g, w, h);
  };
  paint();
  const repaint = () => {
    c.width = Math.ceil(w * scale); // 重設寬度會清空畫面和所有設定
    paint();
    globalThis.stageCanvas?.refreshSoon?.(); // 暫停或結束時畫面不會自己更新，請它補畫
  };
  c.addEventListener?.('contextrestored', repaint);
  if (typeof WeakRef !== 'undefined') {
    again.set(c, repaint);
    kept.add(new WeakRef(c));
  }
  return c;
}
