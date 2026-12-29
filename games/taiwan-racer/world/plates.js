import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket } from '../vehicles/mesh.js';
import { SHOULDER } from '../tracks/spline.js';
import { airy } from './air.js';
import { onTrack } from './props.js';
import { canvasTexture } from './textures.js';

/**
 * 路旁的標誌牌：里程牌、省道編號、速限、彎路警告、指示牌。
 * 全部畫在同一張圖集，牌面合成一個網格、桿子合成一個網格，幾十面牌只要兩次繪製。
 */
const SIZE = 2048;
const FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';

const panel = (g, w, h, bg, line = '#fff', r = 0.06) => {
  const m = Math.min(w, h);
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(0, 0, w, h, m * r);
  g.fill();
  g.strokeStyle = line;
  g.lineWidth = m * 0.035;
  g.beginPath();
  g.roundRect(m * 0.035, m * 0.035, w - m * 0.07, h - m * 0.07, m * r * 0.8);
  g.stroke();
};
const words = (g, t, x, y, size, max, font = FONT, weight = 900) => {
  g.font = `${weight} ${size}px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, x, y, max);
};

/** 每種牌：[寬, 高]（公尺）與畫法 */
export const PLATE = {
  // 里程牌：綠底白字，整數公里
  km: (n) => ({ w: 0.5, h: 0.86, draw(g, w, h) {
    panel(g, w, h, '#0b6b3a');
    g.fillStyle = '#fff';
    const [a, b] = n.split('.');
    words(g, a, w / 2, h * (b === '0' ? 0.46 : 0.36), h * 0.36, w * 0.84, 'Arial, sans-serif');
    if (b !== '0') words(g, `.${b}`, w / 2, h * 0.68, h * 0.24, w * 0.8, 'Arial, sans-serif');
    else words(g, 'km', w / 2, h * 0.76, h * 0.17, w * 0.8, 'Arial, sans-serif', 700);
  } }),
  // 省道編號：藍色盾牌
  shield: (road) => ({ w: 0.86, h: 0.92, draw(g, w, h) {
    const shape = (k) => {
      const [x, y] = [w * 0.5 * (1 - k), h * 0.5 * (1 - k)];
      g.beginPath();
      g.moveTo(x, y + h * 0.05 * k);
      g.quadraticCurveTo(w / 2, y - h * 0.04 * k, w - x, y + h * 0.05 * k);
      g.quadraticCurveTo(w - x + w * 0.02, h * 0.62, w / 2, h - y);
      g.quadraticCurveTo(x - w * 0.02, h * 0.62, x, y + h * 0.05 * k);
      g.closePath();
    };
    for (const [k, c] of [[0.98, '#fff'], [0.92, '#0c4da2'], [0.86, '#fff'], [0.81, '#0c4da2']]) {
      shape(k);
      g.fillStyle = c;
      g.fill();
    }
    g.fillStyle = '#fff';
    words(g, road, w / 2, h * 0.42, h * (road.length > 2 ? 0.3 : 0.5), w * 0.68, `Arial, ${FONT}`);
  } }),
  // 最高速限：紅圈白底黑字
  limit: (v) => ({ w: 0.75, h: 0.75, draw(g, w, h) {
    const disc = (r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(w / 2, h / 2, w * r, 0, 7);
      g.fill();
    };
    disc(0.5, '#c8161d');
    disc(0.385, '#fff');
    g.fillStyle = '#111';
    words(g, String(v), w / 2, h * 0.53, h * 0.44, w * 0.62, 'Arial, sans-serif');
  } }),
  // 警告標誌：紅邊三角形；kind 是 left、right、twist 或文字
  warn: (kind) => ({ w: 0.95, h: 0.84, draw(g, w, h) {
    const tri = (k, c) => {
      const y = h * 0.62;
      g.beginPath();
      for (const [x, v] of [[w / 2, 0.01 * h], [w * 0.995, h * 0.99], [w * 0.005, h * 0.99]]) g.lineTo(w / 2 + (x - w / 2) * k, y + (v - y) * k);
      g.closePath();
      g.fillStyle = c;
      g.fill();
    };
    tri(1, '#c8161d');
    tri(0.72, '#fff');
    g.strokeStyle = g.fillStyle = '#111';
    g.lineWidth = w * 0.065;
    g.lineCap = 'round';
    if (kind === 'left' || kind === 'right') {
      const s = kind === 'left' ? -1 : 1;
      g.beginPath();
      g.moveTo(w / 2 - s * w * 0.05, h * 0.86);
      g.quadraticCurveTo(w / 2 - s * w * 0.06, h * 0.55, w / 2 + s * w * 0.07, h * 0.47);
      g.stroke();
      g.beginPath();
      g.moveTo(w / 2 + s * w * 0.15, h * 0.42);
      g.lineTo(w / 2 + s * w * 0.03, h * 0.38);
      g.lineTo(w / 2 + s * w * 0.1, h * 0.55);
      g.fill();
    } else if (kind === 'twist') {
      g.beginPath();
      g.moveTo(w * 0.46, h * 0.88);
      g.bezierCurveTo(w * 0.36, h * 0.7, w * 0.62, h * 0.72, w * 0.52, h * 0.52);
      g.stroke();
      g.beginPath();
      g.moveTo(w * 0.47, h * 0.36);
      g.lineTo(w * 0.42, h * 0.54);
      g.lineTo(w * 0.59, h * 0.5);
      g.fill();
    } else {
      g.fillStyle = '#111';
      words(g, kind, w / 2, h * 0.72, h * 0.22, w * 0.46);
    }
  } }),
  // 橋名、隧道名等小名牌
  name: (t) => ({ w: 0.34 * t.length + 0.5, h: 0.62, draw(g, w, h) {
    panel(g, w, h, '#0b6b3a');
    g.fillStyle = '#fff';
    words(g, t, w / 2, h * 0.53, h * 0.56, w * 0.86);
  } }),
  // 指示牌：rows 是 [箭頭, 中文, 英文]
  guide: (rows, bg = '#0b6b3a') => ({ w: 3.1, h: 0.78 * rows.length + 0.14, draw(g, w, h) {
    panel(g, w, h, bg, '#fff', 0.05);
    g.fillStyle = '#fff';
    const each = (h * 0.92) / rows.length;
    rows.forEach(([arrow, zh, en], i) => {
      const y = h * 0.04 + each * (i + 0.5);
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.font = `900 ${each * 0.5}px ${FONT}`;
      g.fillText(zh, w * 0.2, y - each * 0.13, w * 0.76);
      g.font = `600 ${each * 0.23}px Arial, sans-serif`;
      g.fillText(en, w * 0.205, y + each * 0.3, w * 0.76);
      words(g, arrow, w * 0.11, y, each * 0.56, w * 0.16, 'Arial, sans-serif');
    });
  } })
};

/** 正面是牌面，背面是同樣外形的灰色鋁板 */
function plateMaterial(map, glow) {
  return airy(new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow, alphaTest: 0.5, roughness: 0.5, side: THREE.DoubleSide }), (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(.3, .315, .33);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (!gl_FrontFacing) totalEmissiveRadiance = vec3(0.);');
  }, 'plate');
}

export class Plates {
  constructor(world) {
    this.world = world;
    this.list = [];
  }

  /**
   * 立在路旁；同一支桿子可以掛好幾面，由上往下排。
   * @param {number} s
   * @param {number} side
   * @param {any} faces
   * @param {{ lift?: number, out?: number, back?: boolean }} [o] back 表示牌面朝反方向
   */
  add(s, side, faces, { lift = 1.9, out = 0.75, back = false } = {}) {
    const { track, ground } = this.world;
    if (!track.closed && (s < 4 || s > track.length - 4)) return;
    if (track.roofAt(s)) return;
    const list = [faces].flat();
    const wide = Math.max(...list.map((f) => f.w));
    // 靠山側沒有空地：大牌往前後找開闊的路側，小牌直接立在矮擋牆上
    const hill = (at) => [0, -16, -32].some((q) => this.world.plan[side][track.index(at + q)] === 'hill');
    if (wide > 1.2) s = [0, 12, -12, 24, -24, 40, -40, 60, -60, 90, -90, 120, -120].map((q) => s + q).find((q) => q > 4 && q < track.length - 4 && !track.roofAt(q) && !hill(q)) ?? s;
    const onWall = wide <= 1.2 && this.world.plan[side][track.index(s)] === 'hill';
    const c = track.at(s, {});
    const p = onTrack(track, s, side * (c.half + SHOULDER + (onWall ? 0.2 : out + wide * 0.5)));
    const base = ground.flat ? p.y : Math.min(p.y, ground.height(p.x, p.z));
    this.list.push({ p, base, wide, ry: p.ry - side * 0.1 + (back ? Math.PI : 0), faces: list, lift });
  }

  build() {
    const { world, list } = this;
    if (!list.length) return;
    // ---------- 排進圖集 ----------
    const faces = list.flatMap((q) => q.faces);
    let scale = 200;
    const pack = () => {
      let x = 0;
      let y = 0;
      let row = 0;
      for (const f of [...faces].sort((a, b) => b.h - a.h)) {
        const [w, h] = [Math.ceil(f.w * scale) + 4, Math.ceil(f.h * scale) + 4];
        if (x + w > SIZE) { x = 0; y += row; row = 0; }
        if (y + h > SIZE) return false;
        f.at = [x + 2, y + 2, w - 4, h - 4];
        x += w;
        row = Math.max(row, h);
      }
      return true;
    };
    while (!pack()) scale *= 0.88;
    const map = canvasTexture(`plates-${world.track.id}`, SIZE, SIZE, (g) => {
      g.clearRect(0, 0, SIZE, SIZE);
      for (const f of faces) {
        const [x, y, w, h] = f.at;
        g.save();
        g.translate(x, y);
        f.draw(g, w, h);
        g.restore();
      }
    }, { repeat: false });

    // ---------- 網格 ----------
    const pos = [];
    const nor = [];
    const uv = [];
    const box = new Bucket();
    for (const q of list) {
      const cos = Math.cos(q.ry);
      const sin = Math.sin(q.ry);
      const at = (x, y, z) => [q.p.x + x * cos + z * sin, q.p.y + y, q.p.z - x * sin + z * cos];
      const tall = q.faces.reduce((n, f) => n + f.h + 0.06, 0);
      let y = q.lift + tall;
      for (const f of q.faces) {
        const [x0, y0, w, h] = f.at;
        const [u0, u1, v1, v0] = [x0 / SIZE, (x0 + w) / SIZE, 1 - y0 / SIZE, 1 - (y0 + h) / SIZE];
        const top = y;
        const low = y - f.h;
        const corner = [[-f.w / 2, low, u0, v0], [f.w / 2, low, u1, v0], [f.w / 2, top, u1, v1], [-f.w / 2, top, u0, v1]];
        for (const i of [0, 1, 2, 0, 2, 3]) {
          pos.push(...at(corner[i][0], corner[i][1], 0.05));
          nor.push(sin, 0, cos);
          uv.push(corner[i][2], corner[i][3]);
        }
        y = low - 0.06;
      }
      const foot = q.base - q.p.y - 0.4;
      for (const x of q.wide > 1.6 ? [-0.32, 0.32] : [0]) {
        const post = new Bucket();
        post.geo(new THREE.CylinderGeometry(0.038, 0.038, q.lift + tall - foot, 8), '#a4abb1', new THREE.Matrix4().makeTranslation(x * q.wide, (q.lift + tall + foot) / 2, 0));
        for (let i = 0; i < post.p.length; i += 3) {
          box.p.push(...at(post.p[i], post.p[i + 1], post.p[i + 2]));
          const [nx, nz] = [post.n[i], post.n[i + 2]];
          box.n.push(nx * cos + nz * sin, post.n[i + 1], -nx * sin + nz * cos);
          box.c.push(post.c[i], post.c[i + 1], post.c[i + 2]);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const night = world.mood.night > 0.5;
    const face = new THREE.Mesh(g, plateMaterial(map, night ? 0.5 : 0.1));
    const poles = new THREE.Mesh(box.build({ uv: false }), world.paint);
    poles.castShadow = true;
    world.scene.add(face, poles);
  }
}

/** 照真實位置排上里程牌，並依彎道與速限補上標誌 */
export function standardPlates(world, plates) {
  const { track } = world;
  const m = track.marks;
  // 里程牌：整公里兩側都有，半公里在右側
  for (const [n, s] of m.km || []) {
    plates.add(s, 1, PLATE.km(n), { lift: 1.0, out: 0.4 });
    if (n.endsWith('.0')) plates.add(s, -1, PLATE.km(n), { lift: 1.0, out: 0.4, back: true });
  }
  if (m.road) for (const [n, s] of m.km || []) if (n.endsWith('.0')) plates.add(s + 46, 1, PLATE.shield(m.road), { lift: 1.9 });
  if (m.limit) for (let s = 190; s < track.length - 60; s += 1100) plates.add(s, 1, PLATE.limit(m.limit));
  // 急彎前約 45 公尺立警告牌；連續彎用連續彎路牌
  if (track.closed) return;
  const tight = track.id === 'coast' ? 0.012 : 0.03;
  let last = -999;
  for (let i = 0; i < track.n; i++) {
    const s = i * track.step;
    if (Math.abs(track.k[i]) < tight || s < last + 150) continue;
    let turns = 0;
    for (let j = i; j < Math.min(track.n, i + 90); j++) if (Math.abs(track.k[j]) > tight && track.k[j] * track.k[i] < 0) { turns = 1; break; }
    const side = track.k[i] > 0 ? 'right' : 'left';
    plates.add(s - 45, 1, PLATE.warn(turns ? 'twist' : side));
    last = s;
  }
}
