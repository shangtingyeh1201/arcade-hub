/** 二次誤差網格簡化：把三角形減到 target 以下，保留邊界；weight(x,y,z) 越大越不容易被合併 */
export function simplify({ pos, tri }, target, weight = () => 1) {
  const n = pos.length;
  if (tri.length <= target) return { pos, tri };
  const P = pos.map((p) => [...p]);
  const Q = Array.from({ length: n }, () => new Float64Array(10));
  const faces = tri.map((t) => [...t]);
  const alive = new Uint8Array(faces.length).fill(1);
  const vf = Array.from({ length: n }, () => new Set());
  faces.forEach((t, i) => t.forEach((v) => vf[v].add(i)));
  const cross = (a, b, c) => {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  const plane = (q, a, b, c, d, w) => {
    const v = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (let i = 0; i < 10; i++) q[i] += v[i] * w;
  };
  const edges = new Map();
  for (const t of faces) {
    const c = cross(P[t[0]], P[t[1]], P[t[2]]);
    const L = Math.hypot(...c) || 1e-12;
    const m = c.map((k) => k / L);
    const d = -(m[0] * P[t[0]][0] + m[1] * P[t[0]][1] + m[2] * P[t[0]][2]);
    for (const v of t) plane(Q[v], ...m, d, L / 6);
    for (let e = 0; e < 3; e++) {
      const [a, b] = [t[e], t[(e + 1) % 3]];
      const k = a < b ? a * n + b : b * n + a;
      const o = edges.get(k);
      if (o) o.c++;
      else edges.set(k, { a, b, m, c: 1 });
    }
  }
  // 邊界加上垂直平面，避免衣襬與眼形縮掉
  for (const { a, b, m, c } of edges.values()) {
    if (c > 1) continue;
    const e = [P[b][0] - P[a][0], P[b][1] - P[a][1], P[b][2] - P[a][2]];
    const q = [e[1] * m[2] - e[2] * m[1], e[2] * m[0] - e[0] * m[2], e[0] * m[1] - e[1] * m[0]];
    const L = Math.hypot(...q) || 1e-12;
    const u = q.map((k) => k / L);
    const d = -(u[0] * P[a][0] + u[1] * P[a][1] + u[2] * P[a][2]);
    for (const v of [a, b]) plane(Q[v], ...u, d, L * L * 6);
  }
  const err = (q, [x, y, z]) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const stamp = new Uint32Array(n);
  const heap = [];
  const up = (i) => {
    while (i) {
      const p = (i - 1) >> 1;
      if (heap[p].k <= heap[i].k) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1].k < heap[c].k) c++;
        if (heap[i].k <= heap[c].k) break;
        [heap[c], heap[i]] = [heap[i], heap[c]];
        i = c;
      }
    }
    return top;
  };
  const add = (a, b) => {
    const q = Q[a].map((v, i) => v + Q[b][i]);
    let best = null;
    for (const p of [P[a], P[b], P[a].map((v, i) => (v + P[b][i]) / 2)]) {
      const k = Math.max(0, err(q, p));
      if (!best || k < best.k) best = { k, p };
    }
    const len = (P[a][0] - P[b][0]) ** 2 + (P[a][1] - P[b][1]) ** 2 + (P[a][2] - P[b][2]) ** 2;
    heap.push({ k: (best.k + len * len * 0.02) * weight(...best.p), a, b, p: best.p, s: stamp[a] + stamp[b] });
    up(heap.length - 1);
  };
  for (const { a, b } of edges.values()) add(a, b);
  let left = faces.length;
  const gone = new Uint8Array(n);
  while (left > target && heap.length) {
    const { a, b, p, s } = pop();
    if (gone[a] || gone[b] || s !== stamp[a] + stamp[b]) continue;
    // 只允許乾淨的合併：共用鄰點數等於共用面數，且沒有面翻轉
    const ring = (v) => new Set([...vf[v]].flatMap((f) => faces[f]));
    const [ra, rb] = [ring(a), ring(b)];
    let shared = 0;
    for (const v of ra) if (v !== a && v !== b && rb.has(v)) shared++;
    let both = 0;
    for (const f of vf[a]) if (vf[b].has(f)) both++;
    if (shared !== both) continue;
    let bad = false;
    for (const [v, o] of [[a, b], [b, a]]) {
      for (const f of vf[v]) {
        const t = faces[f];
        if (t.includes(o)) continue;
        const c0 = cross(...t.map((i) => P[i]));
        const c1 = cross(...t.map((i) => (i === v ? p : P[i])));
        const dot = c0[0] * c1[0] + c0[1] * c1[1] + c0[2] * c1[2];
        if (dot < 0.35 * Math.hypot(...c0) * Math.hypot(...c1)) bad = true;
      }
    }
    if (bad) continue;
    P[a] = p;
    for (let i = 0; i < 10; i++) Q[a][i] += Q[b][i];
    gone[b] = 1;
    for (const f of vf[b]) {
      if (faces[f].includes(a)) {
        alive[f] = 0;
        left--;
        for (const v of faces[f]) if (v !== b) vf[v].delete(f);
      } else {
        faces[f][faces[f].indexOf(b)] = a;
        vf[a].add(f);
      }
    }
    stamp[a]++;
    const near = ring(a);
    for (const v of near) if (v !== a) {
      stamp[v]++;
    }
    for (const v of near) if (v !== a) for (const u of ring(v)) if (u !== v && (u === a || !near.has(u) || u > v)) add(v, u);
  }
  const map = new Map();
  const out = [];
  const t2 = [];
  faces.forEach((t, i) => {
    if (!alive[i]) return;
    t2.push(t.map((v) => {
      if (!map.has(v)) map.set(v, out.push(P[v]) - 1);
      return map.get(v);
    }));
  });
  return { pos: out, tri: t2 };
}
