import { bounds } from '../../taipei-commute/map/geom.js';
import { JOBS } from '../config.js';

const ROAD = ['#5b6270', '#6a7282', '#8b93a3', '#b4bac6', '#d6dae2', '#e9c46a', '#e9c46a'];

/** 路網示意圖：角落小地圖與全螢幕大地圖共用 */
export class CityMap {
  constructor(roads, blocks) {
    this.roads = roads;
    this.blocks = blocks;
  }

  /** view：{ x, y, scale 像素/公尺, turn 旋轉角 } */
  draw(g, w, h, view, city, { round = false, big = false } = {}) {
    const { x, y, scale, turn = 0 } = view;
    const ratio = g.canvas.width / w;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    g.save();
    if (round) {
      g.beginPath();
      g.roundRect(0, 0, w, h, 16);
      g.clip();
    }
    g.fillStyle = '#272c36';
    g.fillRect(0, 0, w, h);
    g.translate(w / 2, h / 2);
    g.rotate(turn);
    const px = (a) => (a[0] - x) * scale;
    const py = (a) => (y - a[1]) * scale;
    const trace = (pts) => {
      g.beginPath();
      pts.forEach((q, i) => (i ? g.lineTo(px(q), py(q)) : g.moveTo(px(q), py(q))));
    };
    const reach = Math.hypot(w, h) / 2 / scale;
    const inView = (bb) => bb[0] < x + reach && bb[2] > x - reach && bb[1] < y + reach && bb[3] > y - reach;
    for (const [list, color] of [[this.blocks.water, '#31566b'], [this.blocks.parks, '#35513a']]) {
      g.fillStyle = color;
      for (const a of list) {
        if (!inView(a.bb)) continue;
        trace(a.poly);
        g.fill();
      }
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const min = scale < 0.12 ? 3 : scale < 0.25 ? 2 : 0;
    const segs = [...this.roads.grid.query(x, y, reach)].filter((s) => s.rank >= min && !s.tunnel);
    segs.sort((a, b) => a.elev - b.elev || a.rank - b.rank);
    for (const s of segs) {
      g.strokeStyle = s.elev ? '#8d7bd1' : ROAD[s.rank];
      g.lineWidth = Math.max(big ? 1.2 : 1.6, s.width * scale * 0.85);
      trace(s.pts);
      g.stroke();
    }
    const { metro } = this.blocks;
    if (metro) this.rails(g, metro, px, py, inView, scale, big);
    const { gps } = city.jobs;
    if (gps) {
      g.strokeStyle = '#25d98a';
      g.lineWidth = big ? 5 : 4.5;
      trace(gps.pts);
      g.stroke();
    }
    if (big) this.names(g, segs, px, py, scale, metro ? this.stops(g, metro, px, py, inView, scale, turn, true) : []);
    else if (metro) this.stops(g, metro, px, py, inView, scale, turn, false);

    const p = city.player;
    const limit = big ? Infinity : Math.min(w, h) / 2 - 12;
    const pin = (q, color, text) => {
      let a = px([q.x, q.y]);
      let b = py([q.x, q.y]);
      const d = Math.hypot(a, b);
      if (d > limit) { // 小地圖外的目標貼在邊緣
        a *= limit / d;
        b *= limit / d;
      }
      g.save();
      g.translate(a, b);
      g.rotate(-turn);
      g.fillStyle = '#15181f';
      g.beginPath();
      g.arc(0, 0, 11, 0, 7);
      g.fill();
      g.fillStyle = color;
      g.beginPath();
      g.arc(0, 0, 9, 0, 7);
      g.fill();
      g.fillStyle = '#15181f';
      g.font = '900 11px "Microsoft JhengHei",sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 0, 0.5);
      g.restore();
    };
    if (city.police.state === 'search' && city.police.last) { // 警察的搜索範圍
      const { last, radius } = city.police;
      g.fillStyle = 'rgba(255,90,77,.2)';
      g.strokeStyle = 'rgba(255,90,77,.8)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(px([last.x, last.y]), py([last.x, last.y]), radius * scale, 0, 7);
      g.fill();
      g.stroke();
    }
    for (const c of city.police.cars) {
      g.fillStyle = !c.siren ? '#8fb4ff' : city.time % 0.4 < 0.2 ? '#ff4d4d' : '#4d8dff';
      g.beginPath();
      g.arc(px([c.x, c.y]), py([c.x, c.y]), 5, 0, 7);
      g.fill();
    }
    if (city.jobs.job) pin(city.jobs.job.to, '#ff3d6e', '★');
    else {
      for (const o of city.jobs.offers) pin(o, JOBS[o.type].color, JOBS[o.type].icon);
      if (city.jobs.gpsTo) pin(city.jobs.gpsTo, '#ff3d6e', '★');
    }
    g.translate(px([p.x, p.y]), py([p.x, p.y]));
    g.rotate(-p.h + Math.PI / 2);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#15181f';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -9);
    g.lineTo(7, 8);
    g.lineTo(0, 4);
    g.lineTo(-7, 8);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  /** 捷運路線：高架段畫實線，地下段畫虛線 */
  rails(g, metro, px, py, inView, scale, big) {
    this.tracks ||= [
      ...metro.paths.map((p) => ({ color: metro.lines.find((l) => l.id === p.id).color, pts: p.pts.reduce((a, v, i) => (i % 2 ? a.at(-1).push(v) : a.push([v]), a), []) })),
      ...metro.runs.map((r) => ({ color: r.line.color, pts: r.pts.filter((_, i) => i % 3 === 0 || i === r.pts.length - 1), up: true }))
    ].map((t) => ({ ...t, bb: bounds(t.pts, 20) }));
    const w = big ? Math.max(2.5, Math.min(6, 9 * scale)) : 3.2;
    for (const t of this.tracks) {
      if (!inView(t.bb)) continue;
      g.setLineDash(t.up ? [] : [w * 2.4, w * 1.6]);
      g.strokeStyle = t.color;
      g.lineWidth = w;
      g.beginPath();
      t.pts.forEach((q, i) => (i ? g.lineTo(px(q), py(q)) : g.moveTo(px(q), py(q))));
      g.stroke();
    }
    g.setLineDash([]);
  }

  /** 車站圓點；大地圖上再寫站名，回傳站名占用的位置 */
  stops(g, metro, px, py, inView, scale, turn, big) {
    const used = [];
    const r = big ? Math.max(3.5, Math.min(7, 14 * scale)) : 4.5;
    for (const st of metro.stations) {
      if (!inView([st.x - 90, st.y - 90, st.x + 90, st.y + 90])) continue;
      const a = px([st.x, st.y]);
      const b = py([st.x, st.y]);
      g.fillStyle = '#ffffff';
      g.strokeStyle = st.lines[0].color;
      g.lineWidth = big ? 3 : 2.5;
      g.beginPath();
      g.arc(a, b, r, 0, 7);
      g.fill();
      g.stroke();
      if (!big || scale < 0.1) continue;
      if (used.some((u) => Math.abs(u.x - a) < 66 && Math.abs(u.y - b - r - 9) < 15)) continue;
      used.push({ x: a, y: b + r + 9, n: st.title });
      g.font = '800 12px "Microsoft JhengHei",sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3.5;
      g.strokeStyle = '#1b1f27';
      g.strokeText(st.name, a, b + r + 9);
      g.fillStyle = '#ffe9a8';
      g.fillText(st.name, a, b + r + 9);
    }
    return used;
  }

  names(g, segs, px, py, scale, used = []) {
    g.font = '700 12px "Microsoft JhengHei",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 3;
    for (const s of [...segs].sort((a, b) => b.rank - a.rank || b.length - a.length)) {
      if (!s.name || s.rank < (scale > 0.4 ? 1 : 3) || used.length > 90) continue;
      const m = s.pts[Math.floor(s.pts.length / 2)];
      const x = px(m);
      const y = py(m);
      if (used.some((u) => Math.abs(u.x - x) < 84 && Math.abs(u.y - y) < 20) || used.some((u) => u.n === s.name && Math.hypot(u.x - x, u.y - y) < 320)) continue;
      used.push({ x, y, n: s.name });
      g.strokeStyle = '#1b1f27';
      g.strokeText(s.name, x, y);
      g.fillStyle = '#ffffff';
      g.fillText(s.name, x, y);
    }
  }
}
