import * as THREE from '../../../vendor/three.module.min.js';
import { airy } from './air.js';
import { noiseTexture } from './surfaces.js';
import { canvasTexture } from './textures.js';

/**
 * 畫在路面上的東西：枕木紋、停止線、機車停等區、黃色網狀線、槽化線、速限與箭頭。
 * 位置照空照圖，尺寸依《道路交通標誌標線號誌設置規則》。連續的邊線與分向線由路面材質畫。
 */
const WHITE = [0.8, 0.8, 0.77];
const YELLOW = [0.8, 0.5, 0.05];
const LIFT = 0.028;

const GLYPHS = ['30', '40', '50', '60', '80', '慢', '台2線', 'u', 'l', 'r', 'ur', 'ul'];
const FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';

/** 字樣圖集：4 × 3 格 */
const glyphTexture = () => canvasTexture('road-glyphs', 1024, 768, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  GLYPHS.forEach((t, i) => {
    const x = (i % 4) * 256;
    const y = Math.floor(i / 4) * 256;
    g.save();
    g.translate(x + 128, y + 128);
    g.fillStyle = '#fff';
    g.strokeStyle = '#fff';
    if (/^[url]+$/.test(t)) {
      g.lineWidth = 34;
      const head = (a, bx, by) => {
        g.save();
        g.translate(bx, by);
        g.rotate(a);
        g.beginPath();
        g.moveTo(0, -62);
        g.lineTo(52, 22);
        g.lineTo(-52, 22);
        g.fill();
        g.restore();
      };
      g.beginPath();
      g.moveTo(0, 120);
      g.lineTo(0, t === 'l' || t === 'r' ? -20 : -40);
      if (t !== 'u') {
        const s = t.includes('l') ? -1 : 1;
        g.moveTo(0, 30);
        g.quadraticCurveTo(0, -22, s * 46, -22);
        g.stroke();
        head((s * Math.PI) / 2, s * 60, -22);
      } else g.stroke();
      if (t.includes('u')) head(0, 0, -56);
    } else {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `900 ${t.length > 2 ? 104 : t.length > 1 ? 190 : 220}px ${t.length === 2 ? 'Arial Narrow, Arial' : FONT}, sans-serif`;
      g.fillText(t, 0, 10, 240);
    }
    g.restore();
  });
}, { repeat: false });

class Sheet {
  constructor(track) {
    this.track = track;
    this.pos = [];
    this.col = [];
    this.uv = [];
    this.p = {};
  }

  point(s, d) {
    const p = this.track.place(s, d, this.p);
    return [p.x, p.y + LIFT, p.z];
  }

  quad(a, b, c, d, color, uv = null) {
    const corners = [a, b, c, d].map(([s, w]) => this.point(s, w));
    for (const i of [0, 2, 1, 0, 3, 2]) {
      this.pos.push(...corners[i]);
      this.col.push(...color);
      this.uv.push(...(uv ? uv[i] : [0, 0]));
    }
  }

  /** 與道路同向的長方形，彎道上分段貼合 */
  rect(s0, s1, d0, d1, color) {
    const n = Math.max(1, Math.ceil((s1 - s0) / 2));
    for (let i = 0; i < n; i++) {
      const a = s0 + ((s1 - s0) * i) / n;
      const b = s0 + ((s1 - s0) * (i + 1)) / n;
      this.quad([a, d1], [a, d0], [b, d0], [b, d1], color);
    }
  }

  /** 任意方向的線段 */
  line(s0, d0, s1, d1, wide, color) {
    const l = Math.hypot(s1 - s0, d1 - d0) || 1;
    const ns = (-(d1 - d0) / l) * wide * 0.5;
    const nd = ((s1 - s0) / l) * wide * 0.5;
    const n = Math.max(1, Math.ceil(l / 2.4));
    for (let i = 0; i < n; i++) {
      const a = i / n;
      const b = (i + 1) / n;
      const at = (t, k) => [s0 + (s1 - s0) * t + ns * k, d0 + (d1 - d0) * t + nd * k];
      this.quad(at(a, 1), at(a, -1), at(b, -1), at(b, 1), color);
    }
  }

  mesh(material) {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    const n = this.pos.length / 3;
    const up = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) up[i * 3 + 1] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.renderOrder = 1;
    return m;
  }
}

/** 斜紋填滿一塊區域；edge(s) 回傳 [左緣, 右緣] */
function stripes(sheet, s0, s1, edge, { wide, gap, color, both = false }) {
  const span = 0.8;
  for (const dir of both ? [1, -1] : [1]) {
    for (let k = -12; s0 + k * gap < s1; k++) {
      let run = null;
      // 沿 45 度方向一小步一小步走，超出範圍就斷開
      for (let q = 0; q <= 24; q += span) {
        const s = s0 + k * gap + q;
        const [lo, hi] = edge(Math.min(s1, Math.max(s0, s)));
        const d = dir > 0 ? lo + q : hi - q;
        const ok = s >= s0 && s <= s1 && d >= lo - 0.01 && d <= hi + 0.01;
        if (ok && !run) run = [s, d];
        if (run && (!ok || q + span > 24)) {
          const end = [s - span, d - dir * span];
          if (end[0] > run[0]) sheet.line(run[0], run[1], end[0], end[1], wide, color);
          run = null;
        }
      }
    }
  }
}

export function buildPaint(world) {
  const { track, scene } = world;
  const m = track.marks;
  const solid = new Sheet(track);
  const text = new Sheet(track);
  const at = (s) => track.at(s, {});

  for (const [s, lo, hi] of m.zebra || []) {
    const c = at(s);
    const a = Math.max(lo ?? -99, -c.half - 0.4);
    const b = Math.min(hi ?? 99, c.half + 0.4);
    for (let d = a + 0.2; d < b - 0.3; d += 0.96) solid.rect(s - 1.6, s + 1.6, d, d + 0.42, WHITE);
  }
  for (const [s, side] of m.stop || []) {
    const c = at(s);
    const [a, b] = side > 0 ? [c.mid + 0.2, c.half] : side < 0 ? [-c.half, c.mid - 0.2] : [-c.half, c.half];
    solid.rect(s - 0.2, s + 0.2, a, b, WHITE);
  }
  for (const [s0, s1, side] of m.bike || []) {
    const c = at((s0 + s1) / 2);
    const [a, b] = side > 0 ? [c.mid + 0.25, c.half - 0.2] : [-c.half + 0.2, c.mid - 0.25];
    for (const d of [a, b - 0.15]) solid.rect(s0, s1, d, d + 0.15, WHITE);
    for (const s of [s0, s1 - 0.2]) solid.rect(s, s + 0.2, a, b, WHITE);
  }
  for (const [s0, s1, lo, hi] of m.box || []) {
    const edge = (s) => {
      const c = at(s);
      return [Math.max(lo ?? -99, -c.half + 0.05), Math.min(hi ?? 99, c.half - 0.05)];
    };
    stripes(solid, s0, s1, edge, { wide: 0.13, gap: 2.4, color: YELLOW, both: true });
    for (const s of [s0, s1]) solid.rect(s - 0.09, s + 0.09, ...edge(s), YELLOW);
    for (let s = s0; s < s1 - 0.1; s += 1.5) {
      const e = Math.min(s1, s + 1.5);
      const [a0, b0] = edge(s);
      const [a1, b1] = edge(e);
      solid.line(s, a0, e, a1, 0.16, YELLOW);
      solid.line(s, b0, e, b1, 0.16, YELLOW);
    }
  }
  for (const [s0, s1, lo, hi] of m.island || []) {
    // 紡錘形的黃色槽化島
    const edge = (s) => {
      const t = Math.sin((Math.PI * (s - s0)) / (s1 - s0));
      return [((lo + hi) / 2) * (1 - t) + lo * t, ((lo + hi) / 2) * (1 - t) + hi * t];
    };
    stripes(solid, s0 + 0.5, s1 - 0.5, edge, { wide: 0.22, gap: 0.95, color: YELLOW });
    for (let s = s0; s < s1 - 0.1; s += 1.5) for (const q of [0, 1]) solid.line(s, edge(s)[q], Math.min(s1, s + 1.5), edge(Math.min(s1, s + 1.5))[q], 0.15, YELLOW);
  }
  for (const [s0, s1, side, wide] of m.hatch || []) {
    const edge = (s) => {
      const c = at(s);
      const room = Math.min(wide, c.half * 0.4);
      return side > 0 ? [c.half - room, c.half + 0.7] : [-c.half - 0.7, -c.half + room];
    };
    stripes(solid, s0, s1, edge, { wide: 0.22, gap: 0.72, color: WHITE });
  }

  const put = (key, s, d, wide, long, color, flip) => {
    const i = GLYPHS.indexOf(key);
    if (i < 0) return;
    const u0 = (i % 4) / 4;
    const v1 = 1 - Math.floor(i / 4) / 3;
    const v0 = v1 - 1 / 3;
    const k = flip ? -1 : 1;
    const [w, l] = [(wide / 2) * k, (long / 2) * k];
    text.quad([s - l, d + w], [s - l, d - w], [s + l, d - w], [s + l, d + w], color, [[u0 + 0.25, v0], [u0, v0], [u0, v1], [u0 + 0.25, v1]]);
  };
  const lanesAt = (s) => (m.lanes || []).find(([a, b]) => s >= a && s <= b)?.[2] || 2;
  for (const [s, side, key] of m.text || []) {
    const c = at(s);
    const color = /^\d+$/.test(key) ? YELLOW : WHITE;
    const long = key.length > 2 ? 3.4 : 3;
    if (side === 2) {
      const n = lanesAt(s);
      for (let q = 0; q < n; q++) put(key, s, -c.half + ((q + 0.5) * c.half * 2) / n, 1.9, long, color, false);
    } else {
      const d = side === 0 ? 0 : side > 0 ? (c.mid + c.half) / 2 : (c.mid - c.half) / 2;
      put(key, s, d, key.length > 2 ? 2.5 : 2, long, color, side < 0);
    }
  }
  for (const [s, lane, key] of m.arrow || []) {
    const c = at(s);
    put(key, s, -c.half + ((lane - 0.5) * c.half * 2) / lanesAt(s), 1.7, 4.6, WHITE, false);
  }

  // 夜間跟著路燈的光斑變亮，和旁邊的路面一致
  const wear = (sh) => {
    sh.uniforms.tNoise = { value: noiseTexture() };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tNoise;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .62 + .5 * texture2D(tNoise, vAir.xz / 7.).r;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= diffuseColor.rgb * vec3(1., .82, .6);');
  };
  const flat = { roughness: 0.68, metalness: 0, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide };
  const glow = world.mood.night > 0.5 ? 0.9 : 0;
  const a = solid.mesh(airy(new THREE.MeshStandardMaterial({ ...flat, emissive: '#ffffff', emissiveIntensity: glow * 0.35 }), wear, 'paint'));
  if (a) scene.add(a);
  const map = glyphTexture();
  const b = text.mesh(airy(new THREE.MeshStandardMaterial({ ...flat, map, alphaTest: 0.45, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow * 0.35 }), wear, 'painttext'));
  if (b) scene.add(b);
}
