/**
 * FC 8-bit 像素精靈圖矩陣與繪製工具（無任何外部圖片）
 */

const PALETTE = {
  '.': null,
  // Bub (green dragon)
  g: '#22c55e',
  G: '#15803d',
  l: '#86efac',
  // Eyes / highlights
  w: '#f8fafc',
  k: '#090d16',
  // Enemies
  o: '#f97316',
  y: '#facc15',
  r: '#ef4444',
  R: '#b91c1c',
  p: '#a855f7',
  b: '#38bdf8',
  B: '#1d4ed8',
  m: '#ec4899',
  // Bricks / wood
  c: '#fb923c',
  d: '#9a3412'
};

export const SPRITES = {
  bub: [
    '...gggg...',
    '..gggggg..',
    '.ggwkwggg.',
    '.gggggggg.',
    '..ggggll..',
    '.GggggggG.',
    '.GggggggG.',
    '..gg..gg..',
    '..oo..oo..'
  ],
  zenchan: [
    '..oooooo..',
    '.oooooooo.',
    '.oowkowko.',
    '.oooooooo.',
    '.yyyyyyyy.',
    '.oooooooo.',
    '..oo..oo..',
    '..rr..rr..'
  ],
  zenchanAngry: [
    '..rrrrrr..',
    '.rrrrrrrr.',
    '.rrwkrwkr.',
    '.rrrrrrrr.',
    '.yyyyyyyy.',
    '.rrrrrrrr.',
    '..rr..rr..',
    '..oo..oo..'
  ],
  hopper: [
    '..pppppp..',
    '.pppppppp.',
    '.ppwkppwk.',
    '.pppppppp.',
    '.bbbbbbbb.',
    '..pp..pp..',
    '.pp....pp.',
    '.mm....mm.'
  ],
  maita: [
    '...wwww...',
    '..wwwwww..',
    '.wwrkkrrw.',
    '.wwwwwwww.',
    '.rrrrrrrr.',
    '.wwrrrrww.',
    '..ww..ww..',
    '..rr..rr..'
  ],
  ghost: [
    '..wwwwww..',
    '.wwwwwwww.',
    '.wwkwwkww.',
    '.wwwwwwww.',
    '.wwwkkwww.',
    '.wwwwwwww.',
    '.ww.ww.ww.',
    '.w..ww..w.'
  ],
  shoe: [
    '...mm.....',
    '...mmm....',
    '..mmmm....',
    '.mmmmmmm..',
    '.wwwwwww..'
  ],
  candy: [
    '.y..bb..y.',
    'yybbbbbbby',
    '.y..bb..y.'
  ]
};

const spriteCache = new Map();

function getSpriteCanvas(key) {
  if (spriteCache.has(key)) return spriteCache.get(key);
  const rows = SPRITES[key];
  const h = rows.length;
  const w = rows[0].length;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const col = PALETTE[rows[y][x]];
      if (col) {
        octx.fillStyle = col;
        octx.fillRect(x, y, 1, 1);
      }
    }
  }
  spriteCache.set(key, off);
  return off;
}

export function drawPixelSprite(ctx, key, x, y, w, h, flipX = false) {
  const sc = getSpriteCanvas(key);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flipX) {
    ctx.translate(Math.round(x + w), Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(sc, 0, 0, w, h);
  } else {
    ctx.drawImage(sc, Math.round(x), Math.round(y), w, h);
  }
  ctx.restore();
}
