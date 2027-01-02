import { fade, oval, round, write } from './art.js';

/** 六位街坊牌友：坐在桌邊的半身像和圓形大頭照，都用同一個畫法 */
export const CAST = [
  { name: '包租婆阿珠', skin: '#ffd9b8', shade: '#eeae86', hair: '#7a4a96', hair2: '#4d2a66', cloth: '#f0559a', cloth2: '#b92a6b', bg: ['#ffe3ef', '#f79ac0'], pitch: 1.1, skill: 0.72 },
  { name: '廟公福伯', skin: '#f6cca3', shade: '#dca070', hair: '#f4f1ea', hair2: '#c4bfb4', cloth: '#d9952c', cloth2: '#96590f', bg: ['#fff0c8', '#eebb5a'], pitch: 0.6, skill: 1 },
  { name: '工程師阿德', skin: '#fbd6b2', shade: '#e3a87c', hair: '#3a332f', hair2: '#1b1715', cloth: '#3f74d8', cloth2: '#234a98', bg: ['#dcebff', '#8db6f4'], pitch: 0.95, skill: 0.85 },
  { name: '手搖店小喬', skin: '#ffe3cc', shade: '#f3b795', hair: '#a8623a', hair2: '#6c3719', cloth: '#fdfdfb', cloth2: '#c4d6d6', bg: ['#d8f7f1', '#7cd6c6'], pitch: 1.45, skill: 0.45 },
  { name: '里長伯', skin: '#eab68a', shade: '#c98a5c', hair: '#3f3833', hair2: '#211c19', cloth: '#f4f1e8', cloth2: '#c9c0aa', bg: ['#ffe0d8', '#f29886'], pitch: 0.75, skill: 0.6 },
  { name: '菜市場阿好', skin: '#fbcfa6', shade: '#e0a074', hair: '#5a3c30', hair2: '#33201a', cloth: '#8cc152', cloth2: '#4f7f22', bg: ['#edf8d2', '#aed46c'], pitch: 1.2, skill: 0.3 }
];
const LINE = '#4a2a20';
export const PW = 200;
export const PH = 400;

/** 一塊有描邊的形狀；p 是用 m、q、c、l 寫成的路徑 */
function shape(g, p, fill, stroke = LINE, lw = 2.6) {
  const path = new Path2D(p);
  if (fill) {
    g.fillStyle = fill;
    g.fill(path);
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.stroke(path);
  }
  return path;
}
const line = (g, p, c = LINE, lw = 2.4) => shape(g, p, null, c, lw);

const BODY = 'M84 138C80 152 62 154 48 161C28 171 22 192 19 218C15 268 14 340 14 404H186C186 340 185 268 181 218C178 192 172 171 152 161C138 154 120 152 116 138Z';
const HEAD = 'M53 86C50 44 76 36 100 36C124 36 150 44 147 86C146 116 126 139 100 139C74 139 54 116 53 86Z';

function body(g, who, p) {
  const neck = who === 1 || who === 4 ? 17 : 14;
  shape(g, BODY, fade(g, 20, 150, 180, 330, p.cloth, p.cloth, p.cloth2));
  const clip = new Path2D(BODY);
  g.save();
  g.clip(clip);
  if (who === 0) {
    // 花睡衣
    for (let i = 0; i < 60; i++) {
      const row = Math.floor(i / 6);
      const x = 12 + (i % 6) * 33 + (row % 2 ? 16 : 0) + Math.sin(i * 7) * 4;
      const y = 168 + row * 25 + Math.cos(i * 5) * 4;
      for (let a = 0; a < 5; a++) oval(g, x + Math.cos(a * 1.257) * 4.4, y + Math.sin(a * 1.257) * 4.4, 3.4, 3.4, i % 3 ? '#ffd0e4' : '#ffe98a');
      oval(g, x, y, 2.4, 2.4, i % 3 ? '#ffe066' : '#f0559a');
    }
  } else if (who === 2) {
    // 格子襯衫
    g.fillStyle = 'rgba(16,36,92,.38)';
    for (let x = 16; x < 190; x += 24) g.fillRect(x, 140, 9, 264);
    for (let y = 152; y < 404; y += 24) g.fillRect(10, y, 180, 9);
    g.fillStyle = 'rgba(255,255,255,.32)';
    for (let x = 28; x < 190; x += 24) g.fillRect(x, 140, 1.6, 264);
    for (let y = 164; y < 404; y += 24) g.fillRect(10, y, 180, 1.6);
  } else if (who === 5) {
    for (let i = 0; i < 60; i++) oval(g, 18 + ((i * 47) % 170), 158 + ((i * 29) % 246), 2.7, 2.7, 'rgba(255,255,255,.55)');
  }
  // 兩邊的影子和手臂
  g.fillStyle = 'rgba(40,10,30,.13)';
  g.fill(new Path2D('M14 404V220L44 206C54 260 52 340 50 404Z'));
  g.fill(new Path2D('M186 404V220L156 206C146 260 148 340 150 404Z'));
  g.restore();
  line(g, 'M46 204C53 250 52 330 50 404', LINE, 2.2);
  line(g, 'M154 204C147 250 148 330 150 404', LINE, 2.2);
  // 脖子
  shape(g, `M${100 - neck} 126V148Q100 166 ${100 + neck} 148V126Z`, p.skin);
  g.fillStyle = p.shade;
  g.fill(new Path2D(`M${100 - neck + 1.4} 130H${100 + neck - 1.4}V139Q100 153 ${100 - neck + 1.4} 139Z`));
  if (who === 0) {
    shape(g, 'M84 142C70 148 62 154 60 160L92 186L100 166L108 186L140 160C138 154 130 148 116 142Q118 158 100 168Q82 158 84 142Z', '#ffd0e4');
    for (let i = 0; i < 9; i++) {
      const a = 0.42 + i * 0.287;
      oval(g, 100 + Math.cos(a) * 22, 143 + Math.sin(a) * 19, 3.7, 3.7, '#b9a68e');
      oval(g, 100 + Math.cos(a) * 22, 142.6 + Math.sin(a) * 19, 3, 3, '#fffdf4');
    }
  } else if (who === 1) {
    // 唐裝盤扣和佛珠
    shape(g, 'M82 140Q78 152 100 160Q122 152 118 140L124 146Q126 164 100 170Q74 164 76 146Z', '#8a2b1a');
    line(g, 'M100 168V404', '#7a430a', 2.4);
    for (let y = 192; y < 400; y += 34) {
      line(g, `M82 ${y}H118`, '#7a1f12', 3.4);
      oval(g, 82, y, 4, 4, '#7a1f12');
      oval(g, 118, y, 4, 4, '#7a1f12');
      oval(g, 100, y, 4.4, 4.4, '#ffd45a');
    }
    for (let i = 0; i < 17; i++) {
      const a = -0.05 + i * 0.2025;
      oval(g, 100 + Math.cos(a) * 41, 156 + Math.sin(a) * 62, 5.2, 5.2, '#43200f');
      oval(g, 98.6 + Math.cos(a) * 41, 154.4 + Math.sin(a) * 62, 1.7, 1.7, '#c98a5a');
    }
  } else if (who === 2) {
    shape(g, 'M84 140L66 152L82 182L100 164L118 182L134 152L116 140L100 160Z', '#5b8ef0');
    line(g, 'M76 170C80 200 92 214 100 220C108 214 120 200 124 170', '#e84b3c', 4);
    shape(g, 'M84 220H116V262H84Z', '#ffffff', LINE, 2);
    round(g, 88, 225, 24, 7, 2, '#3f74d8');
    oval(g, 100, 243, 6, 6.5, '#f3c9a5');
    round(g, 90, 253, 20, 3, 1, '#b9c3d4');
  } else if (who === 3) {
    shape(g, 'M84 141L64 154L86 178L100 163L114 178L136 154L116 141L100 158Z', '#ffffff');
    // 店家圍裙
    shape(g, 'M58 158L66 158L70 196H130L134 158L142 158L146 204V404H54V204Z', fade(g, 54, 190, 146, 330, '#35c2ab', '#16877a'));
    shape(g, 'M87 222H113L109 262H91Z', '#ffe3bd', LINE, 2);
    shape(g, 'M84 215H116V223H84Z', '#ffffff', LINE, 2);
    line(g, 'M103 215L108 200', '#ff6b8a', 4);
    for (const [x, y] of [[94, 256], [100, 258], [106, 256], [97, 250], [103, 250]]) oval(g, x, y, 2.9, 2.9, '#4a2618');
  } else if (who === 4) {
    shape(g, 'M84 140L66 152L84 176L100 162L116 176L134 152L116 140L100 158Z', '#ffffff');
    // 里長背心
    const vest = fade(g, 30, 160, 170, 340, '#ec4a3a', '#a81b1b');
    shape(g, 'M64 153C48 158 42 166 40 180L46 404H92L88 190Z', vest);
    shape(g, 'M136 153C152 158 158 166 160 180L154 404H108L112 190Z', vest);
    for (const [x, d] of [[44, 1], [156, -1]]) round(g, d > 0 ? x : x - 44, 222, 44, 9, 0, '#ffe066');
    write(g, '里長', 66, 212, 15, '#ffffff');
    oval(g, 133, 204, 8, 8, '#ffe066');
    write(g, '讚', 133, 208.5, 11, '#b3211f');
  } else {
    shape(g, 'M84 141Q80 158 100 168Q120 158 116 141L124 147Q126 166 100 177Q74 166 76 147Z', '#fff6df');
    shape(g, 'M62 156L70 156L74 200H126L130 156L138 156L146 210V404H54V210Z', fade(g, 54, 200, 146, 340, '#fff8e6', '#ecd9ad'));
    shape(g, 'M76 236H124V272Q100 282 76 272Z', '#ffe2a8', LINE, 2);
    // 口袋裡的青蔥
    for (const [x, a] of [[88, -6], [96, -1], [104, 5]]) {
      line(g, `M${x} 246Q${x + a * 0.5} 226 ${x + a} 212`, '#3f9b3a', 5);
      line(g, `M${x} 250V238`, '#f4ffe0', 5);
    }
    shape(g, 'M76 250H124V272Q100 282 76 272Z', '#ffe2a8', LINE, 2);
  }
}

function hairBack(g, who, p) {
  if (who === 0) {
    for (const [x, y, r] of [[56, 70, 19], [144, 70, 19], [50, 94, 16], [150, 94, 16], [58, 114, 13], [142, 114, 13], [76, 48, 20], [124, 48, 20], [100, 40, 21]]) {
      oval(g, x, y, r + 2.4, r + 2.4, LINE);
    }
    for (const [x, y, r] of [[56, 70, 19], [144, 70, 19], [50, 94, 16], [150, 94, 16], [58, 114, 13], [142, 114, 13], [76, 48, 20], [124, 48, 20], [100, 40, 21]]) {
      oval(g, x, y, r, r, p.hair2);
      oval(g, x - 2, y - 2, r * 0.66, r * 0.66, p.hair);
    }
  } else if (who === 3) {
    shape(g, 'M50 84C44 34 78 24 100 24C122 24 156 34 150 84C150 128 160 160 154 196C150 212 138 210 132 200L128 130H72L68 200C62 210 50 212 46 196C40 160 50 128 50 84Z', fade(g, 50, 30, 150, 200, p.hair, p.hair2));
    line(g, 'M58 130C54 160 56 180 58 196', '#c98255', 2);
    line(g, 'M142 130C146 160 144 180 142 196', '#c98255', 2);
  } else if (who === 5) {
    shape(g, 'M78 26C74 4 88 -4 102 -3C118 -2 128 8 122 28Z', fade(g, 78, -4, 124, 28, '#7c5444', p.hair2));
    line(g, 'M88 20C86 8 94 4 104 5', '#9a7160', 2);
    shape(g, 'M50 92C44 44 72 26 100 26C128 26 156 44 150 92C148 108 140 112 136 110H64C60 112 52 108 50 92Z', p.hair2);
  } else if (who === 4) shape(g, 'M52 92C46 52 70 38 100 38C130 38 154 52 148 92L142 106H58Z', p.hair2);
}

function hairFront(g, who, p) {
  const shine = (d, c = 'rgba(255,255,255,.28)', w = 4) => line(g, d, c, w);
  if (who === 0) {
    shape(g, 'M54 88C46 48 74 32 100 32C126 32 154 48 146 88C142 70 130 62 116 62C106 62 102 68 96 66C84 60 62 66 54 88Z', fade(g, 50, 32, 150, 90, '#9a66b8', p.hair2));
    for (const [x, y, a] of [[66, 46, -0.55], [100, 33, 0], [134, 46, 0.55]]) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      shape(g, 'M-17 -10H17Q22 0 17 10H-17Q-22 0 -17 -10Z', fade(g, 0, -10, 0, 10, '#ffc9e0', '#f178ac'), LINE, 2.2);
      for (const k of [-10, 0, 10]) line(g, `M${k} -9V9`, '#d84f8c', 2);
      round(g, -14, -7, 28, 3, 1.5, 'rgba(255,255,255,.6)');
      g.restore();
    }
  } else if (who === 1) {
    for (const k of [-1, 1]) {
      g.save();
      g.translate(100, 0);
      g.scale(k, 1);
      shape(g, 'M45 58C52 56 57 64 56 72C62 76 60 86 56 88C60 94 57 104 50 104C45 100 47 92 45 86C47 76 42 68 45 58Z', p.hair);
      line(g, 'M49 66C52 72 52 78 50 84M51 90C52 94 52 97 51 99', p.hair2, 1.8);
      g.restore();
    }
    oval(g, 84, 50, 13, 6, 'rgba(255,255,255,.5)', -0.4);
  } else if (who === 2) {
    shape(g, 'M50 92C40 40 70 22 98 22C104 14 116 16 112 24C142 26 160 48 150 92C148 78 142 70 136 64C130 72 122 74 114 66C106 76 92 76 86 66C78 76 68 76 62 70C56 76 52 84 50 92Z', fade(g, 50, 20, 150, 90, '#5a4f49', p.hair2));
    shine('M68 44C76 34 90 32 100 33');
  } else if (who === 3) {
    shape(g, 'M51 96C42 46 72 27 100 27C128 27 158 46 149 96C146 82 138 72 126 60C112 72 86 74 70 66C60 74 54 84 51 96Z', fade(g, 50, 26, 150, 96, '#c9804f', p.hair2));
    shine('M64 52C74 40 92 36 108 38', 'rgba(255,235,210,.5)', 4.5);
    line(g, 'M126 60C120 50 112 44 104 40', p.hair2, 2);
    // 蝴蝶結
    shape(g, 'M134 42L150 30Q157 42 150 54ZM134 42L118 32Q112 43 119 54Z', '#ff6b8a', LINE, 2.2);
    oval(g, 134, 42.5, 5.6, 6.4, LINE);
    oval(g, 134, 42.5, 3.8, 4.6, '#ff9db2');
  } else if (who === 4) {
    shape(g, 'M48 66C46 26 76 14 100 14C124 14 154 26 152 66Z', fade(g, 50, 14, 150, 66, '#f2513f', '#a31a1c'));
    line(g, 'M100 14C88 26 84 44 84 62M100 14C112 26 116 44 116 62', 'rgba(90,0,0,.35)', 2);
    shape(g, 'M78 30H122V54Q100 60 78 54Z', '#ffffff', LINE, 2);
    write(g, '里長', 100, 50, 17, '#c8202b');
    shape(g, 'M40 68C60 54 140 54 160 68C156 80 130 74 100 74C70 74 44 80 40 68Z', fade(g, 0, 56, 0, 78, '#d93a30', '#7d1214'));
    shine('M58 40C62 30 68 26 74 24');
  } else {
    shape(g, 'M50 92C42 46 72 28 100 28C128 28 158 46 150 92C146 76 138 66 128 60C112 70 96 66 88 56C74 62 58 72 50 92Z', fade(g, 50, 28, 150, 92, '#7c5444', p.hair2));
    shine('M62 56C70 44 82 38 94 37');
    // 花頭巾
    shape(g, 'M54 54C66 30 84 22 100 22C116 22 134 30 146 54C132 42 116 38 100 38C84 38 68 42 54 54Z', '#f0503c', LINE, 2.2);
    for (const [x, y] of [[72, 38], [86, 31], [100, 29], [114, 31], [128, 38]]) oval(g, x, y, 2.5, 2.5, '#ffe9b0');
  }
}

/** mood：calm、happy、sad、think；blink 是眨眼那一下 */
function faceOf(g, who, p, mood, blink) {
  const man = who === 1 || who === 2 || who === 4;
  // 耳朵
  if (who !== 3) {
    for (const k of [-1, 1]) {
      oval(g, 100 + k * 48, 96, 9.4, 12.4, LINE);
      oval(g, 100 + k * 48, 96, 7.2, 10.2, p.skin);
      oval(g, 100 + k * 48.6, 97, 3.6, 6, p.shade);
    }
  }
  const head = shape(g, HEAD, fade(g, 70, 50, 132, 140, p.skin, p.skin, p.shade));
  g.save();
  g.clip(head);
  g.fillStyle = p.shade;
  g.globalAlpha = 0.5;
  // 瀏海的影子
  if (who !== 1) g.fill(new Path2D('M50 30H150V84C136 70 120 76 100 72C80 76 62 72 50 88Z'));
  g.globalAlpha = 1;
  for (const k of [-1, 1]) {
    const r = g.createRadialGradient(100 + k * 33, 112, 1, 100 + k * 33, 112, 13);
    r.addColorStop(0, man ? 'rgba(240,90,70,.34)' : 'rgba(255,90,110,.5)');
    r.addColorStop(1, 'rgba(255,90,110,0)');
    g.fillStyle = r;
    g.fillRect(100 + k * 33 - 14, 98, 28, 28);
  }
  g.restore();
  // 眼睛
  const small = who === 1 ? 0.72 : who === 4 ? 0.84 : who === 2 ? 0.88 : 1;
  const dx = mood === 'think' ? 2.4 : 0;
  const dy = mood === 'think' ? -2 : 0;
  for (const k of [-1, 1]) {
    const x = 100 + k * 21.5;
    const y = 97;
    if (mood === 'happy') line(g, `M${x - 9} ${y + 3}Q${x} ${y - 11} ${x + 9} ${y + 3}`, LINE, 4);
    else if (blink) line(g, `M${x - 8} ${y + 1}Q${x} ${y + 6} ${x + 8} ${y + 1}`, LINE, 3.4);
    else if (mood === 'sad') {
      line(g, `M${x + k * 9} ${y - 7}L${x - k * 7} ${y}L${x + k * 9} ${y + 7}`, LINE, 3.8);
    } else {
      const rx = 8.8 * small;
      const ry = 11.4 * small;
      oval(g, x, y, rx + 1.4, ry + 1.2, '#ffffff');
      oval(g, x + dx, y + dy, rx, ry, '#2b1712');
      oval(g, x + dx, y + dy + ry * 0.32, rx * 0.74, ry * 0.6, ['#8a4fb0', '#8a5a2a', '#4a6ab0', '#b0622e', '#7a4a2a', '#6a8a2a'][who]);
      oval(g, x + dx, y + dy, rx * 0.46, ry * 0.5, '#1a0d0a');
      oval(g, x + dx - rx * 0.32, y + dy - ry * 0.42, rx * 0.36, ry * 0.3, '#ffffff');
      oval(g, x + dx + rx * 0.36, y + dy + ry * 0.42, rx * 0.18, ry * 0.15, '#ffffff');
      line(g, `M${x - rx - 1.6} ${y - ry * 0.42}Q${x} ${y - ry * 1.45} ${x + rx + 1.6} ${y - ry * 0.42}`, LINE, man ? 2.6 : 3.6);
      if (!man) line(g, `M${x + k * (rx + 1)} ${y - ry * 0.5}L${x + k * (rx + 5.5)} ${y - ry * 0.86}`, LINE, 2.8);
    }
    // 眉毛
    const lift = mood === 'sad' ? 4 : mood === 'think' ? -2 : 0;
    const by = (who === 4 ? 82 : 79) + (mood === 'happy' ? -2 : 0);
    if (who === 1) shape(g, `M${x - k * 10} ${by}Q${x + k * 2} ${by - 9} ${x + k * 15} ${by + 7 + lift}Q${x + k * 4} ${by + 1} ${x - k * 10} ${by + 4}Z`, '#ffffff', p.hair2, 1.6);
    else line(g, `M${x - k * 8} ${by + 1 - lift}Q${x + k * 1} ${by - 4} ${x + k * 9} ${by + 1 + lift}`, who === 0 ? p.hair2 : p.hair, man ? 4.2 : 2.6);
  }
  if (who === 2) {
    // 眼鏡
    for (const k of [-1, 1]) {
      g.fillStyle = 'rgba(210,235,255,.24)';
      g.beginPath();
      g.roundRect(100 + k * 21.5 - 16, 83, 32, 28, 9);
      g.fill();
      g.strokeStyle = '#20242e';
      g.lineWidth = 3.6;
      g.stroke();
      line(g, `M${100 + k * 21.5 - 9} 104L${100 + k * 21.5 - 1} 88`, 'rgba(255,255,255,.55)', 2.6);
    }
    line(g, 'M95 95Q100 91 105 95', '#20242e', 3.4);
  }
  line(g, 'M98 110Q101 113 104 110', p.shade === '#c98a5c' ? '#8a4f2c' : '#c77a55', 2.4);
  // 嘴巴
  const lip = who === 0 ? '#d3224f' : who === 3 ? '#e0506a' : '#8f3a2c';
  if (mood === 'happy') {
    const mouth = shape(g, 'M86 117Q100 120 114 117Q113 134 100 134Q87 134 86 117Z', '#8c1f26', LINE, 2.4);
    g.save();
    g.clip(mouth);
    oval(g, 100, 133, 9, 6, '#ff8a8f');
    round(g, 86, 114, 28, 6, 0, '#ffffff');
    g.restore();
  } else if (mood === 'sad') line(g, 'M90 127Q100 117 110 127', lip, 3.2);
  else if (mood === 'think') oval(g, 102, 122, 4, 4.4, lip);
  else if (who === 0 || who === 3) shape(g, 'M89 119Q100 123 111 119Q100 131 89 119Z', lip, LINE, 1.4);
  else line(g, 'M89 119Q100 128 111 119', lip, 3.2);
  if (mood === 'sad') shape(g, 'M140 62Q149 74 140 79Q131 74 140 62Z', '#9fdcff', '#3f8fc4', 1.6);
  if (who === 1) {
    // 白鬍子
    const open = mood === 'happy';
    shape(g, `M70 ${open ? 124 : 118}C78 ${open ? 138 : 128} 90 ${open ? 139 : 126} 100 ${open ? 136 : 128}C110 ${open ? 139 : 126} 122 ${open ? 138 : 128} 130 ${open ? 124 : 118}C134 146 120 176 100 194C80 176 66 146 70 ${open ? 124 : 118}Z`, fade(g, 70, 120, 130, 190, '#ffffff', '#d9d4c8'), '#8d8676', 2);
    line(g, 'M88 142Q92 164 98 180M112 142Q108 164 102 180M100 140V176', '#bdb6a6', 1.8);
    shape(g, 'M100 114C90 110 76 114 70 124C82 126 94 124 100 118C106 124 118 126 130 124C124 114 110 110 100 114Z', '#ffffff', '#8d8676', 1.8);
  } else if (who === 4 && mood !== 'happy') shape(g, 'M100 113C92 110 84 113 81 119C88 120 95 119 100 117C105 119 112 120 119 119C116 113 108 110 100 113Z', '#3a2f2a', null);
  else if (who === 4) shape(g, 'M100 109C92 106 84 109 81 115C88 116 95 115 100 113C105 115 112 116 119 115C116 109 108 106 100 109Z', '#3a2f2a', null);
  if (who === 0) {
    oval(g, 118, 111, 1.9, 1.9, '#5b2a20');
    for (const k of [-1, 1]) {
      oval(g, 100 + k * 49, 113, 5.6, 5.6, LINE);
      oval(g, 100 + k * 49, 113, 4.2, 4.2, '#fff8e6');
    }
  }
  if (who === 5) for (const k of [-1, 1]) oval(g, 100 + k * 49, 110, 3, 4.6, '#2fae74');
}

/** 半身像，畫在 200 × 400 的範圍（頭頂大約在 y = 10，包頭會更高一點） */
export function drawPerson(g, who, mood = 'calm', blink = false) {
  const p = CAST[who % CAST.length];
  hairBack(g, who, p);
  body(g, who, p);
  faceOf(g, who, p, mood, blink);
  hairFront(g, who, p);
}

/** 圓形大頭照，畫在 size × size 的正方形裡 */
export function drawBadge(g, who, size, mood, blink) {
  const p = CAST[who % CAST.length];
  g.save();
  g.scale(size / 120, size / 120);
  oval(g, 60, 61.5, 58, 58, 'rgba(0,0,0,.35)');
  oval(g, 60, 60, 58, 58, '#6d3b0c');
  oval(g, 60, 60, 56.5, 56.5, fade(g, 20, 6, 100, 114, '#fff2b0', '#f0b030', '#b06a10', '#ffdc78'));
  oval(g, 60, 60, 50.5, 50.5, '#6d3b0c');
  g.beginPath();
  g.arc(60, 60, 49.4, 0, 7);
  g.fillStyle = fade(g, 0, 10, 0, 110, ...p.bg);
  g.fill();
  g.clip();
  g.translate(60, 68);
  g.scale(0.76, 0.76);
  g.translate(-100, -94);
  drawPerson(g, who, mood, blink);
  g.restore();
}
