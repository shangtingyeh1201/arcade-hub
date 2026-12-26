/**
 * 疊在冰淇淋上面的平面圖案（字、按鈕、圈圈、尺）。
 * createInk：和 3D 畫在同一張畫布，一次送出；字先畫好存成貼圖重複用，手機才不會卡。
 * createPlainInk：不支援 WebGL 時，用一般畫布畫出一樣的東西。
 * 兩個的用法完全相同，座標都是遊戲座標（左上角 0,0）。
 */
const SHEET_W = 2048; // 存字的貼圖大小
const SHEET_H = 1024;
const STRIDE = 36;
const MAX_QUADS = 420;

const VS = `
attribute vec2 aPos; attribute vec2 aUv; attribute vec4 aBox; attribute vec4 aColor;
uniform vec2 uSize; varying vec2 vUv; varying vec4 vBox; varying vec4 vColor;
void main() {
  vUv = aUv; vBox = aBox; vColor = aColor;
  gl_Position = vec4(aPos.x / uSize.x * 2.0 - 1.0, 1.0 - aPos.y / uSize.y * 2.0, 0.0, 1.0);
}`;

const FS = `
precision highp float;
varying vec2 vUv; varying vec4 vBox; varying vec4 vColor;
uniform sampler2D uSheet; uniform float uDots;
void main() {
  float word = texture2D(uSheet, vUv).a;
  float d;
  if (vBox.w > 0.5) {
    // 圈，可以是虛線
    d = abs(length(vUv) - vBox.x) - vBox.y;
    if (vBox.z > 0.5) {
      float f = abs(fract(atan(vUv.y, vUv.x) / 6.2831853 * vBox.z) - 0.5);
      d = max(d, (f - 0.22) * 6.2831853 * vBox.x / vBox.z);
    }
  } else {
    // 圓角方塊；圓點和線也是它
    vec2 q = abs(vUv) - vBox.xy + vBox.z;
    d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - vBox.z;
  }
  gl_FragColor = vColor * (vBox.w > 1.5 ? word : clamp(0.5 - d * uDots, 0.0, 1.0));
}`;

const colors = new Map();
/** '#rrggbb' 或 'rgba(r,g,b,a)' → [r, g, b, a] */
function parse(css) {
  let c = colors.get(css);
  if (!c) {
    if (css[0] === '#') c = [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)).concat(1);
    else c = css.match(/[\d.]+/g).map(Number);
    if (c.length < 4) c.push(1);
    colors.set(css, c);
  }
  return c;
}

const NUMBER = /^[\d.,]+$/;
const thickness = (size) => Math.max(4, size * 0.2); // 字的外框

export function createInk(gl, program, width, height) {
  const raw = new ArrayBuffer(MAX_QUADS * 6 * STRIDE);
  const f = new Float32Array(raw);
  const b = new Uint8Array(raw);
  const paper = document.createElement('canvas');
  const pen = paper.getContext('2d', { willReadFrequently: true });
  const words = new Map();
  let P = null;
  let buf = null;
  let tex = null;
  let quads = 0;
  let dots = 1;
  let px = 0;
  let py = 0;
  let row = 0;

  const ink = {
    alpha: 1,
    down: 0, // 整組往下移多少（卡片滑進來用）
    setup,
    begin,
    end: flush,
    pill,
    dot,
    half,
    line,
    ring,
    text,
    outlined,
    width: (str, size, weight = 'bold') => word(str, size, weight, 0).adv,
    /** 先把等一下會用到的字準備好，玩到一半才不會頓 */
    warm(str, size, weight = 'bold', edged = false) {
      for (const c of NUMBER.test(str) ? str : [str]) {
        word(c, size, weight, 0);
        if (edged) word(c, size, weight, thickness(size));
      }
    }
  };
  return ink;

  function setup() {
    P = program(VS, FS, ['aPos', 'aUv', 'aBox', 'aColor']);
    if (!P) return false;
    buf = gl.createBuffer();
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHEET_W, SHEET_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
    ]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    forget();
    return true;
  }

  function forget() {
    words.clear();
    px = py = row = 0;
  }

  function begin() {
    const now = gl.canvas.width / width;
    if (now !== dots) {
      dots = now;
      forget();
    }
    quads = 0;
    ink.alpha = 1;
    ink.down = 0;
  }

  function flush() {
    if (!quads) return;
    gl.useProgram(P.p);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(P.u.uSize, width, height);
    gl.uniform1f(P.u.uDots, dots);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(raw, 0, quads * 6 * STRIDE), gl.STREAM_DRAW);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, STRIDE, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, STRIDE, 8);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, STRIDE, 16);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, STRIDE, 32);
    gl.drawArrays(gl.TRIANGLES, 0, quads * 6);
    gl.disable(gl.BLEND);
    quads = 0;
  }

  /** 中心、半寬高、轉的角度；u/v 是四個角在圖案裡的位置 */
  function quad(cx, cy, hw, hh, c, s, u0, v0, u1, v1, p0, p1, p2, kind, color) {
    if (quads >= MAX_QUADS) flush();
    const [red, green, blue, a] = parse(color);
    const alpha = a * ink.alpha;
    let i = quads * 6 * 9;
    for (let k = 0; k < 6; k++) {
      const right = k === 1 || k === 2 || k === 4;
      const low = k === 2 || k === 4 || k === 5;
      const x = right ? hw : -hw;
      const y = low ? hh : -hh;
      f[i] = cx + x * c - y * s;
      f[i + 1] = cy + x * s + y * c + ink.down;
      f[i + 2] = right ? u1 : u0;
      f[i + 3] = low ? v1 : v0;
      f[i + 4] = p0;
      f[i + 5] = p1;
      f[i + 6] = p2;
      f[i + 7] = kind;
      b[i * 4 + 32] = red * alpha;
      b[i * 4 + 33] = green * alpha;
      b[i * 4 + 34] = blue * alpha;
      b[i * 4 + 35] = 255 * alpha;
      i += 9;
    }
    quads++;
  }

  function pill(x, y, w, h, color, r = h / 2) {
    const hw = w / 2;
    const hh = h / 2;
    quad(x + hw, y + hh, hw + 1, hh + 1, 1, 0, -hw - 1, -hh - 1, hw + 1, hh + 1, hw, hh, Math.min(r, hw, hh), 0, color);
  }

  function dot(x, y, r, color) {
    quad(x, y, r + 1, r + 1, 1, 0, -r - 1, -r - 1, r + 1, r + 1, r, r, r, 0, color);
  }

  /** 右半邊的圓點 */
  function half(x, y, r, color) {
    quad(x + (r + 1) / 2, y, (r + 1) / 2, r + 1, 1, 0, 0, -r - 1, r + 1, r + 1, r, r, r, 0, color);
  }

  function line(x0, y0, x1, y1, w, color) {
    const l = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2) || 0.001;
    const hw = (l + w) / 2;
    const hh = w / 2;
    quad((x0 + x1) / 2, (y0 + y1) / 2, hw + 1, hh + 1, (x1 - x0) / l, (y1 - y0) / l, -hw - 1, -hh - 1, hw + 1, hh + 1, hw, hh, hh, 0, color);
  }

  function ring(x, y, r, w, color, dashes = 0) {
    const o = r + w / 2 + 1;
    quad(x, y, o, o, 1, 0, -o, -o, o, o, r, w / 2, dashes, 1, color);
  }

  /** 把一段字畫到貼圖上，之後直接拿來用 */
  function word(str, size, weight, edge) {
    const key = `${str}|${size}|${weight}|${edge}`;
    let e = words.get(key);
    if (e) return e;
    const font = `${weight} ${size * dots}px sans-serif`;
    pen.font = font;
    const adv = pen.measureText(str).width;
    const pad = Math.ceil((edge * dots) / 2) + 2;
    const w = Math.min(SHEET_W, Math.ceil(adv) + pad * 2);
    const h = Math.ceil(size * dots * 1.34) + pad * 2;
    if (px + w > SHEET_W) {
      px = 0;
      py += row;
      row = 0;
    }
    if (py + h > SHEET_H) {
      flush();
      forget();
    }
    paper.width = w;
    paper.height = h;
    pen.font = font;
    pen.textBaseline = 'alphabetic';
    pen.lineJoin = 'round';
    pen.fillStyle = pen.strokeStyle = '#ffffff';
    const base = pad + size * dots * 1.02;
    if (edge) {
      pen.lineWidth = edge * dots;
      pen.strokeText(str, pad, base);
    } else pen.fillText(str, pad, base);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, px, py, gl.RGBA, gl.UNSIGNED_BYTE, paper);
    e = { adv: adv / dots, pad: pad / dots, base: base / dots, w: w / dots, h: h / dots, u0: px / SHEET_W, v0: py / SHEET_H, u1: (px + w) / SHEET_W, v1: (py + h) / SHEET_H };
    words.set(key, e);
    px += w;
    row = Math.max(row, h);
    return e;
  }

  function put(e, x, y, color) {
    const left = Math.round((x - e.pad) * dots) / dots;
    const top = Math.round((y - e.base) * dots) / dots;
    quad(left + e.w / 2, top + e.h / 2, e.w / 2, e.h / 2, 1, 0, e.u0, e.v0, e.u1, e.v1, 1, 1, 0, 2, color);
  }

  function text(str, x, y, size, color, align = 'left', weight = 'bold', edge = 0) {
    // 數字一直在變，拆成一個一個字，才不用每次重畫
    const n = NUMBER.test(str) ? str.length : 1;
    let w = 0;
    for (let i = 0; i < n; i++) w += word(n > 1 ? str[i] : str, size, weight, edge).adv;
    let at = x - (align === 'center' ? w / 2 : align === 'right' ? w : 0);
    for (let i = 0; i < n; i++) {
      const e = word(n > 1 ? str[i] : str, size, weight, edge);
      put(e, at, y, color);
      at += e.adv;
    }
  }

  function outlined(str, x, y, size, color, align = 'center', edge = '#0f3540') {
    text(str, x, y, size, edge, align, '900', thickness(size));
    text(str, x, y, size, color, align, '900');
  }
}

export function createPlainInk(ctx, width, height) {
  const ink = {
    alpha: 1,
    down: 0,
    begin() {
      ctx.setTransform(ctx.canvas.width / width, 0, 0, ctx.canvas.height / height, 0, 0);
      ctx.textBaseline = 'alphabetic';
      ctx.lineJoin = ctx.lineCap = 'round';
      ink.alpha = 1;
      ink.down = 0;
    },
    end() {
      ctx.globalAlpha = 1;
    },
    pill(x, y, w, h, color, r = h / 2) {
      paint(color, () => ctx.roundRect(x, y + ink.down, w, h, Math.min(r, w / 2, h / 2)));
    },
    dot(x, y, r, color) {
      paint(color, () => ctx.arc(x, y + ink.down, r, 0, Math.PI * 2));
    },
    half(x, y, r, color) {
      paint(color, () => ctx.arc(x, y + ink.down, r, -Math.PI / 2, Math.PI / 2));
    },
    line(x0, y0, x1, y1, w, color) {
      trace(w, color, [], () => {
        ctx.moveTo(x0, y0 + ink.down);
        ctx.lineTo(x1, y1 + ink.down);
      });
    },
    ring(x, y, r, w, color, dashes = 0) {
      const d = dashes ? (Math.PI * 2 * r) / dashes : 0;
      trace(w, color, dashes ? [d * 0.4, d * 0.6] : [], () => ctx.arc(x, y + ink.down, r, 0, Math.PI * 2));
    },
    text(str, x, y, size, color, align = 'left', weight = 'bold') {
      ctx.globalAlpha = ink.alpha;
      ctx.font = `${weight} ${size}px sans-serif`;
      ctx.textAlign = align;
      ctx.fillStyle = color;
      ctx.fillText(str, x, y + ink.down);
    },
    outlined(str, x, y, size, color, align = 'center', edge = '#0f3540') {
      ctx.globalAlpha = ink.alpha;
      ctx.font = `900 ${size}px sans-serif`;
      ctx.textAlign = align;
      ctx.lineWidth = thickness(size);
      ctx.strokeStyle = edge;
      ctx.strokeText(str, x, y + ink.down);
      ink.text(str, x, y, size, color, align, '900');
    },
    width(str, size, weight = 'bold') {
      ctx.font = `${weight} ${size}px sans-serif`;
      return ctx.measureText(str)?.width || str.length * size;
    },
    warm() {}
  };
  return ink;

  function paint(color, shape) {
    ctx.globalAlpha = ink.alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    shape();
    ctx.fill();
  }

  function trace(w, color, dash, shape) {
    ctx.globalAlpha = ink.alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.setLineDash(dash);
    ctx.beginPath();
    shape();
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
