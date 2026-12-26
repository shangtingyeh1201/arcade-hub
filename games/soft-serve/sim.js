/**
 * 霜淇淋物理模擬（純計算，不碰畫面）。單位：公分、公克、秒。
 *
 * 1. 出口固定不動，手拿著甜筒轉。冰淇淋落在「出口相對於甜筒」的位置，所以手畫圈，它就一圈圈疊上去。
 * 2. 流量固定：手太快，條會被拉細甚至斷掉；手太慢，它會自己捲成一坨；下面沒東西撐會垂下去、滴掉。
 * 3. 整座塔切成一片片，當成一根軟軟的柱子：重心歪、太高太瘦、甩太快，都會慢慢彎，最後倒下來。
 */
export const R0 = 0.95; // 條的半徑
export const V0 = 8.5; // 冰淇淋流出來的速度
export const MOUTH = 2.7; // 甜筒口的半徑
export const FLOW_SECONDS = 16; // 一支的份量，大約可以擠這麼多秒
export const MAX_NODES = 1300;
export const SLICES = 48;
export const SLICE_H = 0.8;
export const GAP = 1.5; // 出口離塔頂的高度
export const SQUASH_V = 0.82; // 落下後被自己的重量壓扁
export const SQUASH_H = 1.1;

/** 一段條的身分 */
export const BODY = 0;
export const TAIL = 1; // 放開時拉出來的尖尾巴
export const FALLEN = 2; // 跟著上半截倒下去了

const GRAVITY = 981;
const DENSITY = 0.55;
const STEP = 0.24; // 每隔多長記一段
const TIGHT = 0.55; // 條最緊只能繞這麼小的圈，再小就會打結
const MERGE = 0.86; // 上下兩圈會黏進去一點
const RING = 1.84; // 標準一圈的截面大小，用來換算軟硬
const STIFFNESS = 3.4e6;
const PRESS_SOFTNESS = 9.5e4;
const MELT_SECONDS = 80;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);

export function createServe(random = Math.random) {
  const f32 = (n) => new Float32Array(n);
  const f64 = (n) => new Float64Array(n);
  const node = {
    x: f32(MAX_NODES),
    y: f32(MAX_NODES),
    z: f32(MAX_NODES),
    r: f32(MAX_NODES),
    head: f32(MAX_NODES), // 往哪個方向走
    bend: f32(MAX_NODES), // 0 直直往下流、π/2 平躺
    born: f32(MAX_NODES),
    arc: f32(MAX_NODES), // 從頭算起的長度
    lap: f32(MAX_NODES), // 這附近一圈有多長
    wind: f32(MAX_NODES), // 累計轉了多少角度
    kind: new Uint8Array(MAX_NODES)
  };
  // 每一片的重量、重心、截面，以及和下一片之間彎了多少
  const mass = f64(SLICES);
  const sumX = f64(SLICES);
  const sumZ = f64(SLICES);
  const sumXX = f64(SLICES);
  const sumZZ = f64(SLICES);
  const angX = f64(SLICES);
  const angZ = f64(SLICES);
  const velX = f64(SLICES);
  const velZ = f64(SLICES);
  const setX = f64(SLICES); // 已經回不去的彎
  const setZ = f64(SLICES);
  const sink = f64(SLICES); // 被上面壓扁的比例
  const lever = f64(SLICES);
  // 每一片邊界目前在哪、歪幾度（畫面也用這些）
  const cx = f32(SLICES + 1);
  const cy = f32(SLICES + 1);
  const cz = f32(SLICES + 1);
  const tiltX = f32(SLICES + 1);
  const tiltZ = f32(SLICES + 1);
  const wide = f32(SLICES + 1);

  const cone = { x: 0, y: -GAP, z: 0, vx: 0, vz: 0, ax: 0, az: 0 };
  const spot = { x: 0, y: 0, z: 0 };
  let aimX = 0;
  let aimZ = 0;
  let time = 0;
  let flow = 0;
  let carry = 0;
  let landX = 0;
  let landY = 0;
  let landZ = 0;
  let tipX = 0; // 條的末端在哪、往哪走、離上一段多遠
  let tipZ = 0;
  let tipHead = 0;
  let walked = 0;
  let coreX = 0; // 手繞小圈時的圓心
  let coreZ = 0;
  let reach = 1; // 手繞的圈有多大
  let since = 0; // 按下去多久了
  let strand = 0; // 這一條已經有幾段
  let wander = 0;
  let driftX = 0;
  let driftZ = 0;
  let handX = 0;
  let handZ = 0;
  let busy = 9; // 手動得多快；繞小圈收尖也算有在動
  let bendRate = 0.5; // 目前轉彎的程度（1 / 半徑）
  let swirl = 0; // 往哪邊轉：-1 ～ 1
  let top = 0;
  let pull = 0;
  let fall = null;
  let frozen = false;
  let heightClock = 0;

  const serve = {
    node,
    count: 0,
    dirty: 0, // 從第幾段開始有變動，畫面只重算這些
    cone,
    cx,
    cy,
    cz,
    tiltX,
    tiltZ,
    wide,
    cut: 99, // 倒掉時從第幾片斷開
    left: 1,
    pouring: false,
    empty: false,
    arc: 0,
    turns: 0,
    height: 0,
    pace: 0, // 手速是流速的幾倍
    lean: 0,
    breaks: 0,
    drips: 0,
    seams: 0, // 換地方重新擠，會留下接縫
    toppled: false,
    events: [],
    get time() {
      return time;
    },
    get flow() {
      return flow;
    },
    get landing() {
      return place(landX, landY, landZ, spot);
    },
    aim(x, z) {
      const d = Math.hypot(x, z);
      const k = d > 3.3 ? 3.3 / d : 1;
      aimX = x * k;
      aimZ = z * k;
    },
    press,
    release,
    freeze() {
      frozen = true;
    },
    step,
    place,
    judge
  };

  relax();
  return serve;

  // ==================== 塔的形狀 ====================
  /** 由下往上，把每一片的彎度加起來，算出目前的位置 */
  function relax() {
    const last = fall ? serve.cut - 1 : SLICES;
    let x = 0;
    let y = 0;
    let z = 0;
    let ax = 0;
    let az = 0;
    cx[0] = cy[0] = cz[0] = tiltX[0] = tiltZ[0] = 0;
    wide[0] = 1;
    for (let k = 0; k < last; k++) {
      ax += angX[k];
      az += angZ[k];
      const a = Math.hypot(ax, az);
      const s = a > 1e-6 ? Math.sin(a) / a : 1;
      const h = SLICE_H * (1 - sink[k]);
      x += ax * s * h;
      y += Math.cos(a) * h;
      z += az * s * h;
      cx[k + 1] = x;
      cy[k + 1] = y;
      cz[k + 1] = z;
      tiltX[k + 1] = ax;
      tiltZ[k + 1] = az;
      wide[k + 1] = 1 / Math.sqrt(1 - sink[k]);
    }
  }

  /** 剛擠好時的位置 → 塔彎掉以後的位置（相對於甜筒口） */
  function place(x, y, z, out = {}, base = y) {
    let px = 0;
    let py = y;
    let pz = 0;
    let ax = 0;
    let az = 0;
    if (y > 0) {
      const f = y / SLICE_H;
      let k = Math.min(SLICES - 1, Math.floor(f));
      if (base < serve.cut * SLICE_H) k = Math.max(0, Math.min(k, serve.cut - 2));
      else k = Math.max(k, serve.cut);
      const u = f - k;
      px = cx[k] + (cx[k + 1] - cx[k]) * u;
      py = cy[k] + (cy[k + 1] - cy[k]) * u;
      pz = cz[k] + (cz[k + 1] - cz[k]) * u;
      ax = tiltX[k] + (tiltX[k + 1] - tiltX[k]) * u;
      az = tiltZ[k] + (tiltZ[k + 1] - tiltZ[k]) * u;
      const w = wide[k] + (wide[k + 1] - wide[k]) * u;
      x *= w;
      z *= w;
    }
    const a = Math.hypot(ax, az);
    if (a > 1e-6) {
      const dx = ax / a;
      const dz = az / a;
      const along = x * dx + z * dz;
      const c = Math.cos(a) - 1;
      x += dx * along * c;
      z += dz * along * c;
      py -= along * Math.sin(a);
    }
    out.x = px + x;
    out.y = py;
    out.z = pz + z;
    return out;
  }

  // ==================== 擠 ====================
  function press() {
    if (serve.pouring || serve.empty || serve.toppled || frozen) return;
    serve.pouring = true;
    carry = 0;
    walked = 0;
    strand = 0;
    pull = 0;
    const p = place(0, landY, 0, spot);
    landX = coreX = -cone.x - p.x;
    landZ = coreZ = -cone.z - p.z;
    serve.pace = 1;
    reach = 1;
    since = 0;
    if (serve.count) squash();
  }

  function release() {
    if (!serve.pouring) return;
    serve.pouring = false;
    endStrand(true);
    pull = 1;
  }

  /** 停過又繼續擠：剛剛拉出來的尖尾巴會被壓進去。沒離開太遠就從斷口接下去，看不出停過 */
  function squash() {
    let i = serve.count - 1;
    while (i > 0 && node.kind[i] === TAIL) {
      weigh(i, node.arc[i] - node.arc[i - 1], -1);
      i--;
    }
    serve.count = i + 1;
    serve.arc = node.arc[i];
    if (node.r[i] > R0 * 0.55 && Math.hypot(landX - node.x[i], landZ - node.z[i]) < 1.7) {
      strand = 9;
      tipX = node.x[i];
      tipZ = node.z[i];
      tipHead = node.head[i];
    } else {
      if (node.r[i] > 0) serve.seams++;
      for (const k of [0, 0.62, 0.86]) if (i > 0) node.r[i--] *= k;
    }
    serve.dirty = Math.min(serve.dirty, Math.max(0, i - 1));
  }

  /** 收尾：放開時會被拉出一個往上翹的尖尾巴 */
  function endStrand(nice) {
    const i = serve.count - 1;
    if (strand < 3 || i < 1) {
      if (i >= 0 && strand > 0) node.r[i] = 0;
      serve.dirty = Math.min(serve.dirty, Math.max(0, i - 1));
      strand = 0;
      return;
    }
    const n = nice ? 16 : 7;
    const size = node.r[i];
    const long = (nice ? 2.7 : 0.9) * (size / R0);
    const step = long / n;
    const side = swirl < 0 ? -1 : 1;
    const from = node.head[i];
    const ring = clamp(1 / Math.max(0.05, bendRate), TIGHT, 2.6);
    const inward = nice ? Math.min(ring, 1) : 0;
    let head = from;
    let x = node.x[i];
    let y = node.y[i];
    let z = node.z[i];
    let arc = node.arc[i];
    // 圓心在前進方向的旁邊
    const midX = x - Math.sin(from) * side * ring;
    const midZ = z + Math.cos(from) * side * ring;
    let swing = 0;
    for (let j = 1; j <= n && serve.count < MAX_NODES; j++) {
      const u = j / n;
      let up = 0.15;
      const px = x;
      const pz = z;
      if (nice) {
        up = Math.sin(0.3 + Math.min(1, u * 2.4) * 1.05);
        const r = ring - inward * Math.min(1, u * 1.25) ** 1.6;
        swing += (Math.sqrt(1 - up * up) * step) / Math.max(0.45, r);
        const at = from + side * (swing - Math.PI / 2);
        x = midX + Math.cos(at) * r;
        z = midZ + Math.sin(at) * r;
        // 最後一點點彎下來
        const nod = 0.42 * Math.max(0, (u - 0.6) / 0.4) ** 2;
        x += Math.cos(at + side * 1.9) * nod;
        z += Math.sin(at + side * 1.9) * nod;
        const flat = Math.min(step * 0.97, Math.hypot(x - px, z - pz));
        if (flat > 0.012) head += clamp(wrap(Math.atan2(z - pz, x - px) - head), -0.7, 0.7);
        up = Math.sqrt(1 - (flat / step) ** 2);
      } else {
        x += Math.cos(head) * 0.99 * step;
        z += Math.sin(head) * 0.99 * step;
      }
      y += up * step;
      arc += step;
      const k = serve.count++;
      node.x[k] = x;
      node.y[k] = y;
      node.z[k] = z;
      node.r[k] = j === n ? 0 : size * (1 - u ** 1.25) ** 0.8;
      node.head[k] = head;
      node.bend[k] = Math.acos(clamp(up, 0, 0.98));
      node.born[k] = time;
      node.arc[k] = arc;
      node.lap[k] = 99;
      node.wind[k] = node.wind[i];
      node.kind[k] = TAIL;
      weigh(k, step);
    }
    serve.arc = arc;
    strand = 0;
  }

  /** 這個位置下面有什麼撐著，回傳條的中心該有的高度 */
  function support(x, z, r, arc) {
    const half = r * SQUASH_V;
    const d = Math.hypot(x, z);
    let y = -99;
    if (d < MOUTH) y = half - 0.35 * (1 - (d / MOUTH) ** 2);
    else if (d < MOUTH + r * 0.75) y = half - (d - MOUTH) ** 2 * 1.3;
    for (let i = 0; i < serve.count; i++) {
      if (arc - node.arc[i] < 2.5 * r || node.kind[i] === FALLEN) continue;
      const reach = (r + node.r[i]) * SQUASH_H;
      const dx = x - node.x[i];
      const dz = z - node.z[i];
      const q = (dx * dx + dz * dz) / (reach * reach);
      if (q >= 1) continue;
      const h = node.y[i] + (half + node.r[i] * SQUASH_V) * MERGE * Math.sqrt(1 - q);
      if (h > y) y = h;
    }
    return y;
  }

  function pour(dt) {
    flow += ((serve.pouring && serve.left > 0 ? 1 : 0) - flow) * ease(dt, 0.07);
    if (!serve.pouring) return;
    serve.left = Math.max(0, serve.left - (flow * dt) / FLOW_SECONDS);
    carry += flow * dt * V0;

    // 出口目前對準塔頂的哪裡；黏黏的，會慢半拍才跟上
    const p = place(0, landY, 0, spot);
    const k = ease(dt, 0.075);
    const px = landX;
    const pz = landZ;
    landX += (-cone.x - p.x - landX) * k;
    landZ += (-cone.z - p.z - landZ) * k;
    const vx = (landX - px) / dt;
    const vz = (landZ - pz) / dt;
    serve.pace += (Math.hypot(vx, vz) / V0 - serve.pace) * ease(dt, 0.14);
    const c = ease(dt, 0.13);
    coreX += (landX - coreX) * c;
    coreZ += (landZ - coreZ) * c;

    if (strand === 0) {
      tipX = landX;
      tipZ = landZ;
      walked = 0;
      if (vx * vx + vz * vz > 1) tipHead = Math.atan2(vz, vx);
      if (carry > 0.12) addRope(0);
      return;
    }

    // 手停住不動時，會自己歪七扭八堆起來
    const messy = clamp(1 - busy / 3, 0, 1);
    const jolt = Math.sqrt(dt * 10) * messy;
    wander += (random() * 2 - 1) * jolt * 0.6 - wander * dt * 3;
    driftX += (random() * 2 - 1) * jolt * 0.55 - driftX * dt * 2.2;
    driftZ += (random() * 2 - 1) * jolt * 0.55 - driftZ * dt * 2.2;

    // 平常跟著手走；手比流速慢，多出來的就順著同一個方向自己繞小圈
    const side = swirl < 0 ? -1 : 1;
    const lagX = landX - tipX;
    const lagZ = landZ - tipZ;
    const pullIn = Math.min(1 / 0.05, 6 / (Math.hypot(lagX, lagZ) + 1e-6));
    const goX = vx + lagX * pullIn;
    const goZ = vz + lagZ * pullIn;
    const chase = Math.hypot(goX, goZ) || 1e-6;
    reach += (Math.hypot(landX - coreX, landZ - coreZ) - reach) * ease(dt, 0.35);
    const slow = clamp((0.5 - reach) / 0.18, 0, 1);
    since += dt;
    const lazy = slow * slow * (3 - 2 * slow) * clamp((since - 0.3) / 0.25, 0, 1); // 剛按下去，手還來不及動，先不算
    const offX = tipX - coreX - driftX;
    const offZ = tipZ - coreZ - driftZ;
    const loop = TIGHT * (1.04 + clamp(wander, -0.3, 1.1));
    const orbit = Math.atan2(offZ, offX) + side * (Math.PI / 2 + Math.atan((2 * (Math.hypot(offX, offZ) - loop)) / loop));
    const want = Math.atan2(
      (goZ / chase) * (1 - lazy) + Math.sin(orbit) * lazy,
      (goX / chase) * (1 - lazy) + Math.cos(orbit) * lazy
    );
    let turn = wrap(want - tipHead);
    if (turn * side < -2.2) turn += side * 6.28318530718; // 差太多，就順著原本的方向繞回來
    const speed = chase * clamp(Math.cos(turn), 0.3, 1) * (1 - lazy) + V0 * 0.88 * lazy;
    const most = (speed * dt) / TIGHT;
    tipHead += clamp(turn * ease(dt, 0.02), -most, most);
    tipX += Math.cos(tipHead) * speed * dt;
    tipZ += Math.sin(tipHead) * speed * dt;
    walked += speed * dt;
    if (walked >= STEP) addRope(walked);
    if (serve.left <= 0 || serve.count > MAX_NODES - 24) {
      serve.empty = true;
      serve.events.push('empty');
      release();
    }
  }

  function addRope(d) {
    const x = tipX;
    const z = tipZ;
    const i = serve.count;
    const first = strand === 0;
    const prev = i - 1;
    const raw = first ? 1 : Math.sqrt(carry / d);
    if (!first && raw < 0.52 && strand > 4) {
      // 手太快，拉斷了
      serve.breaks++;
      serve.events.push('break');
      endStrand(false);
      carry = 0;
      walked = 0;
      return;
    }
    let r = clamp(raw, 0.6, 1.28) * R0;
    if (!first && strand > 3) r = node.r[prev] + (r - node.r[prev]) * 0.35;
    r *= [0, 0.6, 0.84, 0.95][strand] ?? 1; // 開頭是圓圓的
    carry = 0;
    walked = 0;

    const head = tipHead;
    let wind = i ? node.wind[prev] : 0;
    if (!first) {
      if (strand === 1) node.head[prev] = head;
      const turn = head - node.head[prev];
      wind += Math.abs(turn);
      bendRate += (Math.abs(turn) / d - bendRate) * 0.07;
      if (turn) swirl += (Math.sign(turn) - swirl) * 0.07;
    }
    const loopR = clamp(1 / Math.max(0.05, bendRate), 0.5, 3);
    const arc = serve.arc + (first ? 3 : d);
    const size = Math.max(r, R0 * 0.6);
    const rest = support(x, z, size, arc);
    let y = first ? Math.max(rest, -1) : node.y[prev];
    if (!first) {
      const pitch = 2 * size * SQUASH_V * MERGE;
      const climb = (1.7 * pitch) / (6.283 * loopR);
      if (rest >= y) y = Math.min(rest, y + climb * d + Math.max(0, rest - y - 0.9 * size) * 0.5);
      else y = Math.max(rest, y - 0.95 * d);
    }

    node.x[i] = x;
    node.y[i] = y;
    node.z[i] = z;
    node.r[i] = r;
    node.head[i] = head;
    node.bend[i] = Math.PI / 2;
    node.born[i] = time;
    node.arc[i] = arc;
    node.lap[i] = 6.283 * loopR;
    node.wind[i] = wind;
    node.kind[i] = BODY;
    serve.count++;
    serve.arc = arc;
    strand++;
    if (!first) weigh(i, d);
    landY += (y - landY) * (first ? 1 : 0.5);

    const turns = wind / 6.283;
    if (Math.floor(turns) > Math.floor(serve.turns) && loopR > 0.75) serve.events.push('turn');
    serve.turns = turns;

    // 掛在甜筒外面，太重就滴下去
    if (y < -1.5 && Math.hypot(x, z) > MOUTH) {
      serve.drips++;
      serve.events.push('drip');
      endStrand(false);
      landY = Math.max(landY, 0);
    }
  }

  /** 把一小段的重量分給它佔到的那幾片（sign 給 -1 就是拿掉） */
  function weigh(i, d, sign = 1) {
    const r = Math.max(0.15, node.r[i]);
    const half = r * SQUASH_V;
    const total = Math.PI * r * r * d * DENSITY * sign;
    const lo = Math.max(0, node.y[i] - half);
    const hi = Math.max(lo + 0.05, node.y[i] + half);
    const a = Math.min(SLICES - 1, Math.floor(lo / SLICE_H));
    const b = Math.min(SLICES - 1, Math.floor(hi / SLICE_H));
    for (let k = a; k <= b; k++) {
      const part = (Math.min(hi, (k + 1) * SLICE_H) - Math.max(lo, k * SLICE_H)) / (hi - lo);
      if (part <= 0) continue;
      const m = total * part;
      const x = node.x[i];
      const z = node.z[i];
      mass[k] += m;
      sumX[k] += m * x;
      sumZ[k] += m * z;
      sumXX[k] += m * (x * x + (r * r) / 4);
      sumZZ[k] += m * (z * z + (r * r) / 4);
      if (k > top) top = k;
    }
  }

  // ==================== 重力、晃動、倒塌 ====================
  function sway(dt) {
    if (serve.count < 8) return;
    let heads = 0;
    for (let k = 0; k <= top; k++) {
      heads += cy[k];
      lever[k] = (k + 1) * (cy[k] + cy[k + 1]) * 0.5 - heads;
    }
    const soft = Math.exp(-time / MELT_SECONDS);
    let w = 0;
    let wx = 0;
    let wy = 0;
    let wz = 0;
    let j1 = 0;
    let j2 = 0;
    for (let k = top; k >= 0; k--) {
      const m = mass[k];
      if (m <= 0) continue;
      const gx = sumX[k] / m;
      const gz = sumZ[k] / m;
      const my = (cy[k] + cy[k + 1]) * 0.5;
      w += m;
      wx += m * ((cx[k] + cx[k + 1]) * 0.5 + gx);
      wz += m * ((cz[k] + cz[k + 1]) * 0.5 + gz);
      wy += m * my;
      j1 += m * lever[k];
      j2 += m * lever[k] * my;
      // 上面所有重量對這一片的力矩；甜筒突然加速，塔會往反方向甩
      const up = wy - cy[k] * w;
      const momentX = GRAVITY * (wx - (cx[k] + gx) * w) - cone.ax * up;
      const momentZ = GRAVITY * (wz - (cz[k] + gz) * w) - cone.az * up;
      const inertia = Math.max(0.02, j2 - cy[k] * j1);
      const area = m / (DENSITY * SLICE_H);
      const ix = Math.max(0.12, sumXX[k] / m - gx * gx);
      const iz = Math.max(0.12, sumZZ[k] / m - gz * gz);
      const e = (STIFFNESS * soft * area) / SLICE_H;
      flex(angX, velX, setX, k, momentX, (e * ix * ix) / RING, inertia, ix, dt);
      flex(angZ, velZ, setZ, k, momentZ, (e * iz * iz) / RING, inertia, iz, dt);
      const press = Math.min(0.2, (w * GRAVITY) / (area * PRESS_SOFTNESS));
      sink[k] += (press - sink[k]) * ease(dt, 0.5);
    }
    relax();
    if (serve.toppled) return;
    const t = Math.min(SLICES, top + 1);
    serve.lean = Math.hypot(tiltX[t], tiltZ[t]);
    if (serve.lean > 1.05) topple();
  }

  function flex(ang, vel, set, k, moment, stiff, inertia, section, dt) {
    const e = ang[k] - set[k];
    const damp = 2 * 0.5 * Math.sqrt(stiff * inertia);
    vel[k] = (vel[k] + (dt * (moment - stiff * e)) / inertia) / (1 + (dt * damp) / inertia + (dt * dt * stiff) / inertia);
    vel[k] = clamp(vel[k], -4, 4);
    ang[k] = clamp(ang[k] + vel[k] * dt, -0.7, 0.7);
    // 彎太多就回不去，而且會越來越彎
    const strain = (Math.abs(e) / SLICE_H) * Math.sqrt(2 * section);
    set[k] += e * Math.min(1, dt * (0.06 + 2.2 * Math.max(0, strain / 0.03 - 1)));
  }

  function topple() {
    let k = 1;
    let most = 0;
    for (let i = 1; i < top; i++) {
      const b = Math.hypot(angX[i], angZ[i]);
      if (b > most) {
        most = b;
        k = i;
      }
    }
    serve.toppled = true;
    serve.pouring = false;
    serve.events.push('topple');
    serve.cut = k + 1;
    const limit = serve.cut * SLICE_H;
    for (let i = 0; i < serve.count; i++) {
      const high = node.y[i] >= limit;
      if (high) node.kind[i] = FALLEN;
      if (i && high !== node.y[i - 1] >= limit) node.r[i] = node.r[i - 1] = 0;
    }
    serve.dirty = 0;
    landX = landZ = 0;
    landY = limit; // 甜筒之後對準剩下的這半截
    let m = 0;
    const c = { x: 0, y: 0, z: 0 };
    for (let i = serve.cut; i <= top; i++) {
      m += mass[i];
      c.x += mass[i] * cx[i];
      c.y += mass[i] * cy[i];
      c.z += mass[i] * cz[i];
      mass[i] = 0;
    }
    const a = Math.hypot(tiltX[top], tiltZ[top]) || 1;
    fall = {
      t: 0,
      x: c.x / (m || 1),
      y: c.y / (m || 1),
      z: c.z / (m || 1),
      dx: tiltX[top] / a,
      dz: tiltZ[top] / a,
      from: [cx, cy, cz, tiltX, tiltZ].map((v) => Float32Array.from(v))
    };
    top = k;
  }

  /** 斷掉的上半截整塊翻下去 */
  function tumble(dt) {
    fall.t += dt;
    const { t, dx, dz, from } = fall;
    const turn = 2 * t + 1.6 * t * t;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const slide = 9 * t;
    const drop = -0.5 * GRAVITY * 0.26 * t * t; // 放慢一點，才看得清楚
    for (let k = serve.cut; k <= SLICES; k++) {
      const rx = from[0][k] - fall.x;
      const ry = from[1][k] - fall.y;
      const rz = from[2][k] - fall.z;
      const along = rx * dx + rz * dz;
      const out = along * c + ry * s - along;
      cx[k] = fall.x + rx + dx * (out + slide);
      cz[k] = fall.z + rz + dz * (out + slide);
      cy[k] = fall.y + ry * c - along * s + drop;
      tiltX[k] = from[3][k] + dx * turn;
      tiltZ[k] = from[4][k] + dz * turn;
    }
  }

  function step(dt) {
    time += dt;
    busy += (Math.hypot(aimX - handX, aimZ - handZ) / dt - busy) * ease(dt, 0.3);
    handX = aimX;
    handZ = aimZ;
    // 手帶著甜筒走，有一點重量感
    cone.ax = clamp((aimX - cone.x) * 230 - cone.vx * 29, -900, 900);
    cone.az = clamp((aimZ - cone.z) * 230 - cone.vz * 29, -900, 900);
    cone.vx += cone.ax * dt;
    cone.vz += cone.az * dt;
    cone.x += cone.vx * dt;
    cone.z += cone.vz * dt;
    if (!frozen) {
      if (!serve.toppled) pour(dt);
      sway(dt);
    }
    if (fall) tumble(dt);
    // 疊高多少，甜筒就往下降多少
    const p = place(landX, landY, landZ, spot, serve.toppled ? landY - 0.01 : landY);
    const want = -(Math.max(0, p.y) + GAP + pull * 1.5);
    cone.y += (want - cone.y) * ease(dt, 0.16);
    heightClock -= dt;
    if (heightClock <= 0) {
      heightClock = 0.1;
      serve.height = measure();
    }
  }

  /** 目前最高點離甜筒口幾公分 */
  function measure(all = false) {
    let h = 0;
    for (let i = all || serve.toppled ? 0 : Math.max(0, serve.count - 160); i < serve.count; i++) {
      if (node.kind[i] === FALLEN) continue;
      const y = place(node.x[i], node.y[i], node.z[i], spot).y + node.r[i] * SQUASH_V;
      if (y > h) h = y;
    }
    return h;
  }

  // ==================== 評分 ====================
  /** 每一項 0～100：圓不圓、層次齊不齊、直不直、形狀收得漂不漂亮 */
  function judge() {
    const height = measure(true);
    const zero = { height, round: 0, even: 0, straight: 0, shape: 0, beauty: 0, score: 0 };
    const at = [];
    let tail = null;
    for (let i = 0; i < serve.count; i++) {
      if (node.kind[i] === FALLEN) continue;
      const p = place(node.x[i], node.y[i], node.z[i], {});
      if (node.kind[i] === TAIL) tail = p;
      else if (node.r[i] > R0 * 0.5) at.push({ x: p.x, y: p.y, z: p.z, r: node.r[i], w: node.wind[i] });
    }
    const n = at.length;
    if (n < 24) return zero;
    const start = at[0].w;
    const laps = (at[n - 1].w - start) / 6.283;
    if (laps < 1.2) return zero;

    // 每一點都跟「前後各半圈」比，找出那一圈的中心和半徑
    const span = 6.283;
    let a = 0;
    let b = 0;
    const sum = { x: 0, z: 0, n: 0 };
    const mid = at.map((p) => {
      const lo = clamp(p.w - span / 2, start, at[n - 1].w - span);
      while (b < n && at[b].w <= lo + span + 1e-4) {
        sum.x += at[b].x;
        sum.z += at[b].z;
        sum.n++;
        b++;
      }
      while (at[a].w < lo - 1e-4) {
        sum.x -= at[a].x;
        sum.z -= at[a].z;
        sum.n--;
        a++;
      }
      const m = { x: sum.x / sum.n, z: sum.z / sum.n, a, b };
      m.d = Math.hypot(p.x - m.x, p.z - m.z);
      return m;
    });
    const mean = mid.map((m) => {
      let s = 0;
      for (let i = m.a; i < m.b; i++) s += mid[i].d;
      return s / (m.b - m.a);
    });

    let off = 0;
    let offN = 0;
    let drift = 0;
    let thick = 0;
    let thick2 = 0;
    const gaps = [];
    let below = 0;
    let usual = at[0].r;
    for (let i = 0; i < n; i++) {
      if (at[i].w > start + 3.1 && at[i].w < at[n - 1].w - 3.1) {
        off += ((mid[i].d - mean[i]) / Math.max(0.8, mean[i])) ** 2;
        offN++;
      }
      drift += mid[i].x ** 2 + mid[i].z ** 2;
      // 慢慢變粗變細沒關係，忽粗忽細才扣分
      usual += (at[i].r - usual) * 0.06;
      thick += at[i].r;
      thick2 += (at[i].r - usual) ** 2;
      // 第一圈墊在甜筒裡、最後半圈在收尖，不拿來比層次
      if (at[i].w - start >= span * 1.7 && at[i].w < at[n - 1].w - 3.1) {
        while (at[below].w < at[i].w - span) below++;
        gaps.push(at[i].y - at[below].y);
      }
    }
    const pct = (bad, ok, awful) => 100 * clamp(1 - (bad - ok) / (awful - ok), 0, 1);
    const round = pct(Math.sqrt(off / Math.max(1, offN)), 0.022, 0.2);
    thick /= n;
    const thickVar = Math.sqrt(thick2 / n) / thick;
    const gapMean = gaps.reduce((s, g) => s + g, 0) / Math.max(1, gaps.length);
    let normal = gaps[0] || 0;
    let gapVar = 0;
    for (const g of gaps) {
      normal += (g - normal) * 0.04;
      gapVar += (g - normal) ** 2;
    }
    gapVar = Math.sqrt(gapVar / Math.max(1, gaps.length)) / Math.max(0.6, gapMean);
    const even = Math.max(0, pct(gapVar * 0.6 + thickVar, 0.096, 0.205) - serve.breaks * 7 - serve.drips * 9 - serve.seams * 6);
    // 塔越高，歪一點點越正常
    const straight = pct(Math.sqrt(drift / n), 0.25 + height * 0.022, 0.8 + height * 0.08);

    // 最寬的地方要坐滿甜筒口，然後一路往上收，中間不要忽大忽小
    let wide1 = 0;
    for (let i = 0; i < n && at[i].w - start < span * 2; i++) if (mean[i] > mean[wide1]) wide1 = i;
    const first = mean[wide1];
    const last = mean[n - 1];
    let wrong = 0;
    for (let i = wide1 + 20; i < n; i += 20) wrong += Math.max(0, mean[i] - mean[i - 20]);
    const full = clamp(1.2 - Math.abs(first - 1.75) / 1.1, 0, 1);
    const taper = clamp((first - last) / (first * 0.55), 0, 1);
    const smooth = clamp(1.3 - wrong / 0.9, 0, 1);
    const tip = tail ? clamp(2.1 - Math.hypot(tail.x - mid[n - 1].x, tail.z - mid[n - 1].z) / 1.4, 0, 1) : 0;
    let shape = 100 * (0.3 * full + 0.35 * taper + 0.15 * smooth + 0.2 * tip);
    if (serve.toppled) shape = 0;

    // 圈數太少，或只是原地堆成細細一條，都不算好看
    const few = clamp(laps / 3, 0, 1) * clamp((first - 0.35) / 0.65, 0.35, 1);
    const beauty = Math.round((round * 0.28 + even * 0.24 + straight * 0.22 + shape * 0.26) * few);
    const cm = Math.round(height * 10) / 10;
    return {
      height: cm,
      round: Math.round(round),
      even: Math.round(even),
      straight: Math.round(straight),
      shape: Math.round(shape),
      beauty,
      score: Math.round(cm * 10 * beauty)
    };
  }
}

function wrap(a) {
  while (a > Math.PI) a -= 6.28318530718;
  while (a < -Math.PI) a += 6.28318530718;
  return a;
}
