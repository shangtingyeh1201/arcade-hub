/** 保齡球記分表：全倒加後面兩球，補中加後面一球，第 10 格最多丟 3 球，滿分 300 */
export function createSheet() {
  let frames = [[]];
  let over = false;

  /** 記下這一球打倒幾支；回傳結果，fresh = 下一球要排 10 支新的瓶 */
  function add(n) {
    const i = frames.length - 1;
    const f = frames[i];
    f.push(n);
    const [a, b] = f;
    let kind = 'open';
    let fresh = false;
    let next = false;
    if (i < 9) {
      if (f.length === 1) {
        if (n === 10) kind = 'strike';
        next = n === 10;
      } else {
        if (a + b === 10) kind = 'spare';
        next = true;
      }
      fresh = next;
    } else if (f.length === 1) {
      if (n === 10) kind = 'strike';
      fresh = n === 10;
    } else if (f.length === 2) {
      if (a === 10) kind = n === 10 ? 'strike' : 'open';
      else if (a + b === 10) kind = 'spare';
      fresh = kind !== 'open';
      over = a !== 10 && a + b < 10;
    } else {
      if (n === 10 && (b === 10 || a + b === 10)) kind = 'strike';
      else if (a === 10 && b < 10 && b + n === 10) kind = 'spare';
      over = true;
    }
    if (next) frames.push([]);
    return { kind, fresh, over, frame: i, ball: f.length };
  }

  /** 每一格的得分；還要等後面球的那一格 ready 是 false */
  function rows() {
    const flat = [];
    const at = frames.map((f) => {
      flat.push(...f);
      return flat.length - f.length;
    });
    let sum = 0;
    let open = true;
    return frames.map((f, i) => {
      if (!f.length) return { marks: [], total: sum, ready: false };
      const strike = i < 9 && f[0] === 10;
      const spare = i < 9 && !strike && f.length === 2 && f[0] + f[1] === 10;
      const need = strike ? 3 : spare ? 3 : i < 9 ? 2 : f[0] === 10 || f[0] + (f[1] ?? 0) === 10 ? 3 : 2;
      const got = i < 9 ? flat.slice(at[i], at[i] + need) : f;
      sum += got.reduce((x, y) => x + y, 0);
      open = open && got.length >= need;
      return { marks: marks(f, i), total: sum, ready: open };
    });
  }

  function marks(f, i) {
    const m = [];
    f.forEach((n, k) => {
      const pair = k > 0 && !(f[k - 1] === 10) && !(k === 2 && f[0] !== 10); // 和前一球是同一組瓶
      if (n === 10 && !pair) m.push('X');
      else if (pair && f[k - 1] + n === 10) m.push('/');
      else m.push(n ? String(n) : '-');
    });
    return i < 9 && m[0] === 'X' ? ['', 'X'] : m;
  }

  return {
    add,
    rows,
    total: () => rows().at(-1).total,
    frame: () => frames.length - 1,
    ball: () => frames.at(-1).length,
    isOver: () => over
  };
}
