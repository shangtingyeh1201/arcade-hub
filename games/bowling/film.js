/**
 * 先算後播：球還在滾的時候，就把撞瓶的過程慢慢算完存起來，
 * 播放時只要讀出來，手機不會卡，也能放慢動作。
 */
const RATE = 120;
const SIZE = 77; // 球和 10 支瓶，各 7 個數字（位置、姿勢）
const MAX = RATE * 12;

export function createFilm(alley) {
  const data = new Float32Array(SIZE * MAX);
  let cues = [];
  let count = 0;
  let done = true;

  function save(b, o) {
    data[o] = b.x;
    data[o + 1] = b.y;
    data[o + 2] = b.z;
    data[o + 3] = b.q[0];
    data[o + 4] = b.q[1];
    data[o + 5] = b.q[2];
    data[o + 6] = b.q[3];
  }

  function shoot() {
    const o = count * SIZE;
    save(alley.ball, o);
    alley.pins.forEach((p, i) => save(p, o + 7 + i * 7));
    count++;
  }

  return {
    start() {
      count = 0;
      cues = [];
      done = false;
      shoot();
    },
    /** 往前算，最多花 ms 毫秒 */
    work(ms) {
      const t0 = performance.now();
      while (!done) {
        for (const e of alley.advance(1 / RATE)) cues.push({ t: count / RATE, type: e.type, v: e.v });
        shoot();
        done = alley.settled() || count >= MAX;
        if (performance.now() - t0 > ms) break;
      }
    },
    /** 拿出第 t 秒的樣子：回傳 77 個數字 */
    at(t, out) {
      const f = Math.max(0, Math.min(count - 1, t * RATE));
      const i = Math.floor(f);
      const k = f - i;
      const a = i * SIZE;
      const b = Math.min(count - 1, i + 1) * SIZE;
      for (let n = 0; n < SIZE; n += 7) {
        for (let j = 0; j < 3; j++) out[n + j] = data[a + n + j] * (1 - k) + data[b + n + j] * k;
        let dot = 0;
        for (let j = 3; j < 7; j++) dot += data[a + n + j] * data[b + n + j];
        const s = dot < 0 ? -k : k;
        let len = 0;
        for (let j = 3; j < 7; j++) {
          const v = data[a + n + j] * (1 - k) + data[b + n + j] * s;
          out[n + j] = v;
          len += v * v;
        }
        len = 1 / Math.sqrt(len || 1);
        for (let j = 3; j < 7; j++) out[n + j] *= len;
      }
      return out;
    },
    /** 取出 t 秒以前還沒放過的聲音 */
    hear(t) {
      let n = 0;
      while (n < cues.length && cues[n].t <= t) n++;
      return cues.splice(0, n);
    },
    length: () => (count - 1) / RATE,
    ready: () => done
  };
}
