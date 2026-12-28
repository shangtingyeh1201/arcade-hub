/**
 * 移車題目的規則和解法
 * 題目是 36 個字的字串（6 × 6，由上到下），. 是空地、A 是垃圾車（直的，往上開出去）
 * 一次把一輛車沿著車頭車尾的方向滑到任何空的位置，算一步
 */
export const SIZE = 6;

export function parse(text) {
  const map = new Map();
  [...text].forEach((ch, i) => {
    if (ch === '.') return;
    if (!map.has(ch)) map.set(ch, []);
    map.get(ch).push(i);
  });
  return [...map.keys()].sort().map((ch) => {
    const cells = map.get(ch);
    const up = cells[1] - cells[0] === SIZE;
    const r = Math.floor(cells[0] / SIZE);
    const c = cells[0] % SIZE;
    // line 是固定不動的那一排，pos 是可以滑動的位置
    return { id: ch, up, len: cells.length, line: up ? c : r, pos: up ? r : c };
  });
}

/** 左右翻過來，看起來就像另一題 */
export function flip(text) {
  let out = '';
  for (let r = 0; r < SIZE; r++) out += [...text.slice(r * SIZE, r * SIZE + SIZE)].reverse().join('');
  return out;
}

/** 每一格被誰佔著：-1 是空的 */
export function fill(cars, grid = new Int8Array(SIZE * SIZE)) {
  grid.fill(-1);
  cars.forEach((car, n) => {
    for (let k = 0; k < car.len; k++) grid[car.up ? (car.pos + k) * SIZE + car.line : car.line * SIZE + car.pos + k] = n;
  });
  return grid;
}

/** 第 n 輛車可以滑到的範圍 [最小, 最大] */
export function range(cars, n, grid = fill(cars)) {
  const { up, len, line, pos } = cars[n];
  const at = (k) => grid[up ? k * SIZE + line : line * SIZE + k];
  let a = pos;
  let b = pos;
  while (a > 0 && at(a - 1) < 0) a--;
  while (b + len < SIZE && at(b + len) < 0) b++;
  return [a, b];
}

/**
 * 用最少步數把垃圾車開到最上面；分段執行，算完回傳 { steps, next: [哪一輛, 滑到哪裡] }
 * goal 可以換成別的條件
 */
export function* solve(cars, chunk = 1500) {
  const n = cars.length;
  const truck = cars.findIndex((c) => c.id === 'A');
  const list = cars.map((c) => ({ ...c }));
  const weigh = cars.map((_, i) => 6 ** i);
  const start = cars.reduce((s, c, i) => s + c.pos * weigh[i], 0);
  const from = new Map([[start, -1]]);
  let line = [start];
  let steps = 0;
  const grid = new Int8Array(SIZE * SIZE);
  let work = 0;
  const load = (key) => {
    let k = key;
    for (let i = 0; i < n; i++) {
      list[i].pos = k % 6;
      k = Math.floor(k / 6);
    }
  };
  if (!cars[truck].pos) return { steps: 0, next: null };
  while (line.length) {
    const more = [];
    steps++;
    for (const key of line) {
      load(key);
      fill(list, grid);
      for (let i = 0; i < n; i++) {
        const [a, b] = range(list, i, grid);
        const p = list[i].pos;
        for (let q = a; q <= b; q++) {
          if (q === p) continue;
          const to = key + (q - p) * weigh[i];
          if (from.has(to)) continue;
          from.set(to, key);
          if (i === truck && !q) {
            // 往回找第一步
            let at = to;
            while (from.get(at) !== start) at = from.get(at);
            load(start);
            const before = list.map((c) => c.pos);
            load(at);
            const k = list.findIndex((c, j) => c.pos !== before[j]);
            return { steps, next: [k, list[k].pos], seen: from.size };
          }
          more.push(to);
        }
      }
      if (++work % chunk === 0) yield;
    }
    line = more;
  }
  return { steps: -1, next: null };
}
