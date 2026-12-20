import * as THREE from '../../../vendor/three.module.min.js';
import { Mesher } from './mesher.js';

/**
 * 車輛與人物的低多邊形模型，車頭與臉都朝 +X。
 * paint 會乘上每台車的顏色，trim 是固定顏色的玻璃、輪胎與燈具。
 */
const GLASS = '#1b2730';
const DARK = '#1d2024';
const CHROME = '#aeb4ba';
const WHITE = '#ffffff';

const sedan = (o = {}) => {
  const paint = new Mesher();
  const trim = new Mesher();
  const w = 0.89;
  const body = (y) => (y < 0.45 ? w - 0.05 : y > 0.85 ? w - 0.06 : w);
  paint.prism([[-2.18, 0.32], [2.1, 0.3], [2.2, 0.5], [2.14, 0.72], [1.15, 0.92], [-1.55, 0.98], [-2.16, 0.94], [-2.22, 0.6]], body, WHITE);
  const cabin = (y) => w - 0.06 - (y - 0.9) * 0.42;
  trim.prism([[-1.72, 0.93], [1.02, 0.9], [0.3, 1.4], [-1.02, 1.42]], cabin, GLASS);
  paint.prism([[-1.06, 1.38], [0.34, 1.36], [0.22, 1.45], [-0.96, 1.47]], (y) => cabin(y) + 0.015, WHITE);
  // 車窗立柱
  for (const s of [1, -1]) {
    const z = (y) => s * (cabin(y) + 0.012);
    const post = (x0, x1, t) => {
      const a = [x0, 0.91, z(0.91)];
      const b = [x0 + t, 0.91, z(0.91)];
      const c = [x1 + t, 1.4, z(1.4)];
      const d = [x1, 1.4, z(1.4)];
      if (s > 0) paint.quad(a, b, c, d, WHITE);
      else paint.quad(b, a, d, c, WHITE);
    };
    post(-0.42, -0.4, 0.09);
    post(0.92, 0.24, 0.1);
    post(-1.72, -1.04, 0.16);
    paint.box(0.72, 1, s * 0.95, 0.16, 0.12, 0.2, WHITE);
    trim.box(2.1, 0.64, s * 0.62, 0.12, 0.15, 0.4, '#f3f6f8');
    trim.box(-2.18, 0.78, s * 0.64, 0.09, 0.16, 0.36, '#8c1414');
    trim.box(0.1, 0.8, s * 0.9, 0.18, 0.03, 0.02, CHROME);
    for (const x of [1.36, -1.36]) trim.wheel(x, 0.32, s * 0.8, 0.32, 0.2);
  }
  trim.box(2.18, 0.47, 0, 0.06, 0.18, 1.1, DARK);
  trim.box(2.22, 0.36, 0, 0.02, 0.13, 0.4, WHITE);
  trim.box(-2.24, 0.62, 0, 0.02, 0.14, 0.42, WHITE);
  trim.box(0, 0.26, 0, 4, 0.1, 1.6, DARK);
  if (o.taxi) {
    trim.box(-0.35, 1.55, 0, 0.18, 0.16, 0.62, '#fff6cf');
    trim.box(-0.35, 1.47, 0, 0.26, 0.05, 0.7, DARK);
  }
  if (o.police) {
    trim.box(-0.35, 1.5, 0, 0.3, 0.06, 1.1, DARK);
    for (const s of [1, -1]) {
      trim.box(0.1, 0.66, s * 0.9, 2.9, 0.2, 0.02, '#1456b8');
      trim.box(0.1, 0.53, s * 0.9, 2.9, 0.04, 0.02, '#d42a2a');
    }
  }
  return { paint, trim };
};

const van = () => {
  const paint = new Mesher();
  const trim = new Mesher();
  paint.prism([[0.95, 0.42], [2.36, 0.42], [2.4, 0.95], [2.1, 1.85], [0.95, 1.9]], () => 0.86, WHITE);
  trim.prism([[2.425, 1.05], [2.15, 1.76], [2.12, 1.76], [2.39, 1.05]], () => 0.78, GLASS);
  paint.box(-0.8, 1.35, 0, 3.2, 1.75, 1.86, WHITE);
  trim.box(-0.8, 0.45, 0, 3.2, 0.1, 1.7, DARK);
  for (const s of [1, -1]) {
    trim.box(1.55, 1.42, s * 0.865, 0.75, 0.55, 0.02, GLASS);
    trim.box(2.39, 0.72, s * 0.6, 0.06, 0.2, 0.3, '#f3f6f8');
    trim.box(-2.41, 0.62, s * 0.75, 0.04, 0.14, 0.24, '#8c1414');
    trim.box(1.95, 1.5, s * 1.02, 0.08, 0.3, 0.18, DARK);
    for (const x of [1.6, -1.5]) trim.wheel(x, 0.34, s * 0.78, 0.34, 0.22);
  }
  trim.box(2.42, 0.46, 0, 0.05, 0.14, 0.42, WHITE);
  trim.box(2.4, 0.5, 0, 0.06, 0.2, 1.6, DARK);
  return { paint, trim };
};

const bus = () => {
  const paint = new Mesher();
  const trim = new Mesher();
  paint.box(0, 0.78, 0, 11.3, 0.86, 2.48, WHITE);
  paint.box(0, 2.78, 0, 11.3, 0.4, 2.46, WHITE);
  trim.box(0, 1.9, 0, 11.2, 1.4, 2.42, GLASS);
  for (let i = -5; i <= 5; i++) for (const s of [1, -1]) paint.box(i * 1.1, 1.9, s * 1.215, 0.09, 1.4, 0.03, WHITE);
  for (const s of [1, -1]) {
    trim.box(5.66, 0.75, s * 0.9, 0.05, 0.22, 0.4, '#f3f6f8');
    trim.box(-5.66, 1, s * 1.05, 0.04, 0.4, 0.2, '#8c1414');
    for (const x of [3.6, -3.2]) trim.wheel(x, 0.48, s * 1.06, 0.48, 0.3);
    trim.box(5.75, 2.1, s * 1.35, 0.1, 0.5, 0.2, DARK);
  }
  // 右側前後門
  for (const x of [4.7, -0.4]) {
    trim.box(x, 1.45, 1.245, 1.1, 2.2, 0.02, '#20282e');
    trim.box(x, 1.45, 1.26, 0.05, 2.2, 0.02, CHROME);
  }
  trim.box(5.67, 2.72, 0, 0.04, 0.34, 1.9, '#141414');
  trim.box(5.64, 0.5, 0, 0.08, 0.3, 2.3, DARK);
  trim.box(5.69, 0.62, 0, 0.02, 0.16, 0.5, WHITE);
  trim.box(-1, 3.1, 0, 3.4, 0.26, 1.6, '#c9cdd0');
  return { paint, trim };
};

const scooter = () => {
  const paint = new Mesher();
  const trim = new Mesher();
  const tail = (y) => 0.17 - Math.max(0, y - 0.55) * 0.12;
  paint.prism([[-0.86, 0.62], [-0.3, 0.34], [0.02, 0.36], [0.02, 0.68], [-0.8, 0.8]], tail, WHITE);
  paint.prism([[0.36, 0.3], [0.5, 0.34], [0.46, 1.02], [0.34, 1]], (y) => 0.22 - Math.abs(y - 0.6) * 0.16, WHITE);
  paint.prism([[0.46, 0.5], [0.96, 0.46], [0.9, 0.56], [0.5, 0.62]], () => 0.1, WHITE);
  paint.box(0.42, 1.04, 0, 0.18, 0.14, 0.34, WHITE);
  trim.box(0.2, 0.32, 0, 0.42, 0.06, 0.34, DARK);
  trim.prism([[-0.78, 0.8], [0, 0.7], [0.02, 0.76], [-0.36, 0.82], [-0.76, 0.9]], () => 0.15, '#24211f');
  trim.box(0.4, 1.12, 0, 0.05, 0.04, 0.66, DARK);
  trim.box(0.53, 1.03, 0, 0.04, 0.12, 0.2, '#f3f6f8');
  trim.box(-0.88, 0.72, 0, 0.05, 0.1, 0.2, '#8c1414');
  trim.box(-0.96, 0.5, 0, 0.02, 0.15, 0.26, WHITE);
  trim.box(-0.9, 0.88, 0, 0.16, 0.03, 0.22, CHROME);
  trim.box(-0.45, 0.3, 0.2, 0.6, 0.1, 0.1, CHROME);
  for (const s of [1, -1]) {
    trim.box(0.36, 1.3, s * 0.34, 0.02, 0.1, 0.15, DARK);
    trim.box(0.38, 1.2, s * 0.3, 0.02, 0.16, 0.02, DARK);
  }
  for (const x of [0.66, -0.62]) trim.wheel(x, 0.24, 0, 0.24, 0.11);
  return { paint, trim };
};

const at = (x, y, z, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rz), new THREE.Vector3(sx, sy, sz)
);
const pill = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 8);

/** 騎士坐姿；安全帽與外套乘上 instance 顏色 */
const rider = () => {
  const paint = new Mesher();
  const trim = new Mesher();
  paint.add(pill(0.17, 0.36), WHITE, at(-0.28, 1.16, 0, -0.12, 0.85, 1, 1.12));
  paint.add(new THREE.SphereGeometry(0.15, 14, 10), WHITE, at(-0.2, 1.66, 0, 0, 1.05, 1, 0.95));
  trim.box(-0.075, 1.62, 0, 0.06, 0.1, 0.2, '#20262c');
  trim.add(new THREE.SphereGeometry(0.1, 10, 8), '#e6b88f', at(-0.16, 1.56, 0));
  for (const s of [1, -1]) {
    paint.add(pill(0.055, 0.46), WHITE, at(0.04, 1.2, s * 0.25, 1.12));
    trim.add(new THREE.SphereGeometry(0.05, 8, 6), '#e6b88f', at(0.34, 1.13, s * 0.27));
    trim.add(pill(0.08, 0.34), '#2b3342', at(-0.1, 0.84, s * 0.13, 1.4));
    trim.add(pill(0.062, 0.36), '#2b3342', at(0.14, 0.6, s * 0.13, 0.1));
    trim.box(0.2, 0.38, s * 0.13, 0.24, 0.08, 0.1, '#e8e8e8');
  }
  return { paint, trim };
};

export function vehicleGeometries() {
  const out = {};
  for (const [k, m] of Object.entries({ car: sedan(), taxi: sedan({ taxi: true }), police: sedan({ police: true }), van: van(), bus: bus(), scooter: scooter(), rider: rider() })) {
    out[k] = { paint: m.paint.build(), trim: m.trim.build() };
  }
  return out;
}

/** 人物零件：以關節為原點往下長，方便擺動 */
export function peopleGeometries() {
  const one = (f) => {
    const m = new Mesher();
    f(m);
    return m.build();
  };
  return {
    torso: one((m) => {
      m.add(pill(0.15, 0.3), WHITE, at(0, 0.28, 0, 0, 0.78, 1, 1.22));
      m.add(pill(0.14, 0.04), '#8a8a8a', at(0, 0.05, 0, 0, 0.82, 0.8, 1.1));
    }),
    head: one((m) => {
      m.add(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 8), WHITE, at(0, 0, 0));
      m.add(new THREE.SphereGeometry(0.112, 14, 12), WHITE, at(0.01, 0.15, 0, 0, 0.95, 1.14, 0.88));
      for (const s of [1, -1]) m.add(new THREE.SphereGeometry(0.013, 6, 5), '#15100c', at(0.113, 0.165, s * 0.037));
      m.add(new THREE.SphereGeometry(0.015, 6, 5), '#e8b8a0', at(0.122, 0.137, 0));
      m.box(0.108, 0.1, 0, 0.01, 0.008, 0.04, '#9a4a42');
    }),
    hair: one((m) => m.add(new THREE.SphereGeometry(0.122, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), WHITE, at(-0.016, 0.178, 0, 0.3, 1, 1.08, 0.94))),
    longHair: one((m) => m.box(-0.075, 0.07, 0, 0.07, 0.3, 0.2, WHITE)),
    arm: one((m) => m.add(pill(0.044, 0.2), WHITE, at(0, -0.13, 0))),
    forearm: one((m) => {
      m.add(pill(0.034, 0.18), WHITE, at(0, -0.11, 0));
      m.add(new THREE.SphereGeometry(0.042, 8, 6), WHITE, at(0, -0.25, 0));
    }),
    thigh: one((m) => m.add(pill(0.07, 0.3), WHITE, at(0, -0.2, 0))),
    shin: one((m) => m.add(pill(0.052, 0.3), WHITE, at(0, -0.2, 0))),
    shoe: one((m) => m.box(0.045, -0.425, 0, 0.25, 0.075, 0.1, WHITE)),
    bag: one((m) => m.box(-0.17, 0.3, 0, 0.13, 0.36, 0.27, WHITE)),
    umbrella: one((m) => {
      m.add(new THREE.ConeGeometry(0.58, 0.22, 10, 1, true), WHITE, at(0, 0.95, 0));
      m.add(new THREE.CylinderGeometry(0.01, 0.01, 0.95, 5), '#555555', at(0, 0.5, 0));
    })
  };
}

// ==================== 駕駛座（固定在攝影機前方） ====================
/** 回傳 { group, wheel, needle }；座標 x 右、y 上、z 後 */
export function cockpit(kind, color, mats) {
  const group = new THREE.Group();
  const fixed = new Mesher();
  const moving = new Mesher();
  const wheel = new THREE.Group();
  const skin = '#e0b08a';
  const sleeve = '#31415e';
  if (kind === 'scooter') {
    // 車頭、把手與手套
    fixed.box(0, -0.86, -0.78, 0.5, 0.3, 0.3, color);
    const m = moving;
    m.box(0, 0.02, -0.02, 0.4, 0.14, 0.22, color);
    m.box(0, 0.1, 0.02, 0.24, 0.02, 0.14, '#0f1216');
    m.box(0, 0, 0, 0.78, 0.045, 0.045, '#25282d');
    for (const s of [1, -1]) {
      m.add(new THREE.CylinderGeometry(0.028, 0.028, 0.16, 10), '#101214', new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(s * 0.36, 0, 0.01));
      m.add(pill(0.044, 0.06), skin, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(s * 0.35, 0.02, 0));
      const arm = new THREE.Matrix4().lookAt(new THREE.Vector3(s * 0.35, 0.03, 0.05), new THREE.Vector3(s * 0.28, 0.02, 0.6), new THREE.Vector3(0, 1, 0));
      m.add(new THREE.CylinderGeometry(0.05, 0.072, 0.5, 10), sleeve, arm.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition(s * 0.335, 0.015, 0.32));
      m.box(s * 0.3, 0.14, -0.03, 0.014, 0.24, 0.014, '#25282d');
      m.add(new THREE.SphereGeometry(0.075, 12, 8), '#25282d', at(s * 0.37, 0.27, -0.04, 0, 1.2, 0.8, 0.35));
      m.add(new THREE.CircleGeometry(0.066, 16), '#9fc1d6', at(s * 0.37, 0.27, -0.012, 0, 1.2, 0.8, 1));
    }
    wheel.position.set(0, -0.5, -0.62);
  } else {
    const truck = kind === 'van';
    fixed.box(0.38, -0.5, -0.78, 1.7, 0.2, 0.42, '#24272c');
    fixed.box(0.38, -0.44, -0.95, 1.7, 0.1, 0.3, '#1a1d21');
    fixed.box(0, -0.375, -0.82, 0.42, 0.09, 0.2, '#15171a');
    fixed.box(0.42, -0.47, -0.565, 0.3, 0.16, 0.02, '#0d1c26');
    if (!truck) fixed.quad([-0.45, -0.44, -1.05], [1.2, -0.44, -1.05], [1.12, -0.5, -2.2], [-0.37, -0.5, -2.2], color);
    // A 柱與車頂
    const post = (x0, x1) => fixed.add(new THREE.CylinderGeometry(0.035, 0.045, 1.05, 8), '#1c1f24', new THREE.Matrix4().lookAt(new THREE.Vector3(x0, -0.42, -0.98), new THREE.Vector3(x1, 0.4, -0.42), new THREE.Vector3(0, 0, 1)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition((x0 + x1) / 2, 0, -0.7));
    post(-0.5, -0.42);
    post(1.26, 1.18);
    fixed.box(0.38, 0.4, -0.2, 1.75, 0.05, 0.5, '#2a2d33');
    fixed.box(0.38, 0.27, -0.6, 0.3, 0.085, 0.03, '#15171a');
    fixed.box(0.38, 0.27, -0.582, 0.27, 0.062, 0.01, '#8fb0c4');
    fixed.box(-0.56, -0.48, -0.3, 0.1, 0.3, 1.3, '#202328');
    moving.add(new THREE.TorusGeometry(0.19, 0.02, 10, 28), '#17191c');
    moving.box(0, 0, 0, 0.34, 0.045, 0.02, '#202328');
    moving.box(0, -0.08, 0, 0.045, 0.16, 0.02, '#202328');
    moving.add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 14), '#202328', new THREE.Matrix4().makeRotationX(Math.PI / 2));
    for (const s of [1, -1]) {
      moving.add(new THREE.SphereGeometry(0.045, 10, 8), skin, at(s * 0.185, 0.05, 0.015, s * 0.3, 0.8, 1.35, 1));
      moving.add(new THREE.CylinderGeometry(0.04, 0.06, 0.36, 10), sleeve, new THREE.Matrix4().makeRotationX(1.15).multiply(new THREE.Matrix4().makeRotationZ(s * 0.1)).setPosition(s * 0.2, -0.06, 0.18));
    }
    wheel.position.set(0, -0.33, -0.56);
    wheel.rotation.x = -0.35;
  }
  const spin = new THREE.Group();
  spin.add(new THREE.Mesh(moving.build(), mats.plain));
  wheel.add(spin);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.05, 0.004), mats.needle);
  needle.geometry.translate(0, 0.022, 0);
  if (kind === 'scooter') {
    needle.position.set(0, 0.112, 0.03);
    needle.rotation.x = -Math.PI / 2 + 0.3;
    spin.add(needle);
  } else {
    needle.position.set(0, -0.39, -0.715);
    group.add(needle);
  }
  group.add(new THREE.Mesh(fixed.build(), mats.plain), wheel);
  group.traverse((o) => { o.frustumCulled = false; });
  return { group, spin, needle, kind };
}
