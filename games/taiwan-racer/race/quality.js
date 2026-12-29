/**
 * 每秒低於約 55 張時自動降低解析度；順暢後不會再升回去，避免畫面忽大忽小。
 * 已經有 48 張以上、降了卻沒有變快（例如螢幕本來就只有 50 張），就退回一級並停手，
 * 不白白犧牲清晰度。
 */
const STEPS = [1, 1, 0.88, 0.76, 0.64, 0.54]; // 第一級只把邊緣平滑由 4 倍改成 2 倍，清晰度不變

export class Quality {
  constructor({ mode, touch, dpr }) {
    this.mode = mode;
    this.lite = mode === 'low' || (touch && mode === 'auto');
    this.auto = mode === 'auto';
    this.dpr = dpr || 1;
    this.step = 0;
    this.sum = 0;
    this.n = 0;
    this.before = 0; // 上次降級前的平均間隔
    this.locked = false;
    this.wait = 1.2;
  }

  /** 這個大小要用幾倍解析度 */
  ratio(w, h) {
    const most = this.mode === 'high' ? 3.7e6 : this.lite ? 0.95e6 : 1.9e6;
    const base = Math.min(this.mode === 'high' ? 2 : this.lite ? 1.35 : 1.5, this.dpr, Math.sqrt(most / Math.max(1, w * h)));
    return Math.max(0.45, base * (this.auto || this.lite ? STEPS[this.step] : 1));
  }

  /** 邊緣平滑的取樣數 */
  get samples() {
    return this.auto && this.step > 0 ? 2 : 4;
  }

  /** 很慢的電腦：遠處植物變少、植物不再投影 */
  get sparse() {
    return this.auto && this.step > 2;
  }

  /** 每格餵入真實間隔（秒）；回傳 true 表示要重設大小 */
  feel(dt) {
    if (this.mode === 'high' || dt > 0.25) return false;
    if (this.wait > 0) {
      this.wait -= dt;
      return false;
    }
    this.sum += Math.min(dt, 0.036); // 偶爾卡一下不算
    if (++this.n < 60) return false;
    const mean = this.sum / this.n;
    this.sum = this.n = 0;
    const near = mean < 0.0207;
    if (this.before && near && !this.locked && mean > this.before * 0.975) {
      this.locked = true;
      this.before = 0;
      this.step--;
      this.wait = 0.8;
      return true;
    }
    this.before = 0;
    if (mean < 0.0181 || (near && this.locked) || this.step >= STEPS.length - 1) return false;
    this.before = mean;
    this.step = Math.min(this.step + (mean > 0.029 ? 2 : 1), STEPS.length - 1);
    this.wait = 0.8;
    return true;
  }
}
