/**
 * 1986 Arcade / FC Bubble Bobble 像素精靈圖（參考 D:\泡泡龍\js\arcade\renderer.js）
 */
import { createSheet } from '../_shared/sheet.js';

const PALETTE = {
  '.': null,
  G: '#22c55e',
  Y: '#fde047',
  W: '#ffffff',
  K: '#090d16',
  R: '#ef4444',
  C: '#fb923c',
  P: '#c084fc',
  B: '#38bdf8',
  M: '#f472b6'
};

export const SPRITES = {
  bub: [
    '....YY......',
    '...GGGG.....',
    '..GGGGGWG...',
    '..GGGGGWKG..',
    '.YGGGGGGGG..',
    'YYGGGGGGG...',
    '.YGGWWWGG...',
    '..GGWWWGG...',
    '..GGGGGGG...',
    '...GGGGG....',
    '..RR...RR...',
    '.RRR...RRR..'
  ],
  zenchan: [
    '....YYY....',
    '.....Y.....',
    '..CCCCCCC..',
    '.CCCCCCCCC.',
    '.CCWCCCWCC.',
    '.CCKCCCKCC.',
    '.CCCCCCCCC.',
    '.CCRRRRRCC.',
    '..CCCCCCC..',
    '..YY...YY..',
    '.YYY...YYY.'
  ],
  zenchanAngry: [
    '....YYY....',
    '.....Y.....',
    '..RRRRRRR..',
    '.RRRRRRRRR.',
    '.RRWRRRWRR.',
    '.RRKRRRKRR.',
    '.RRRRRRRRR.',
    '.RRYYYYYRR.',
    '..RRRRRRR..',
    '..YY...YY..',
    '.YYY...YYY.'
  ],
  hopper: [
    '...PPPPP...',
    '..PPPPPPP..',
    '.PPPPPPPPP.',
    '.PPWPPPWPP.',
    '.PPKPPPKPP.',
    'PPPPPPPPPPP',
    'PPPPWWWWPPP',
    '.PPPPPPPPP.',
    '..PPP.PPP..'
  ],
  maita: [
    '....WWW....',
    '...WWWWW...',
    '..WWWWWWW..',
    '.WWKKKKKWW.',
    '.WWKYYYKWW.',
    '.WWWWWWWWW.',
    '.WWWWWWWWW.',
    '..WWWWWWW..',
    '..WWWWWWW..',
    '.WW..W..WW.'
  ],
  ghost: [
    '...WWWWW...',
    '..WWWWWWW..',
    '.WWWWWWWWW.',
    '.WWKKWKKWW.',
    '.WWKKWKKWW.',
    '.WWWWKWWWW.',
    '..WWWWWWW..',
    '..W.W.W.W..',
    '..W.W.W.W..'
  ],
  shoe: [
    '...MM.....',
    '...MMM....',
    '..MMMM....',
    '.MMMMMMM..',
    '.WWWWWWW..'
  ],
  candy: [
    '.Y..BB..Y.',
    'YYBBBBBBBY',
    '.Y..BB..Y.'
  ]
};

const spriteCache = new Map();

function getSpriteCanvas(key) {
  if (spriteCache.has(key)) return spriteCache.get(key);
  const rows = SPRITES[key];
  const h = rows.length;
  const w = rows[0].length;
  const off = createSheet(w, h, 1, (octx) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const col = PALETTE[rows[y][x]];
        if (col) {
          octx.fillStyle = col;
          octx.fillRect(x, y, 1, 1);
        }
      }
    }
  });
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
