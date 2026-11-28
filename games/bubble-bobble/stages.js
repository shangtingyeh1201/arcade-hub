/**
 * 6 個經典特製關卡（恐龍剪影、木箱要塞、閃電雙塔、泡泡愛心、鑽石迷宮、彩虹拱門）
 * '.' = 空, '0'..'5' = 顏色泡泡, 'X' = 木箱障礙（不可消除，只能靠切斷支撐整批掉落或炸彈炸毀）
 */
export const SPECIAL_STAGES = [
  {
    name: '經典恐龍關',
    shotsPerDrop: 6,
    colorCount: 5,
    layout: [
      '...3333...',
      '..331333..',
      '..3333333.',
      '..3300333.',
      '.1333333..',
      '..33XX333.',
      '..332233..',
      '...00.00..'
    ]
  },
  {
    name: '木箱要塞',
    shotsPerDrop: 6,
    colorCount: 5,
    layout: [
      '0011223300',
      '001122330',
      '22X00X11X2',
      '22X00X11X',
      '3331122333',
      '.X.1122.X',
      '..003300..'
    ]
  },
  {
    name: '閃電雙塔',
    shotsPerDrop: 6,
    colorCount: 5,
    layout: [
      '1111..2222',
      '1101..202',
      '0011..2200',
      '00X0..0X0',
      '3300..0033',
      '3311..223',
      '1133..3311'
    ]
  },
  {
    name: '泡泡愛心',
    shotsPerDrop: 7,
    colorCount: 5,
    layout: [
      '..00..00..',
      '.0000.000',
      '0011001100',
      '011100111',
      '.01122110.',
      '..002X200',
      '...00200..'
    ]
  },
  {
    name: '鑽石迷宮',
    shotsPerDrop: 6,
    colorCount: 6,
    layout: [
      '....222...',
      '...21112.',
      '..2100012.',
      '.210X3X01',
      '..2100012.',
      '...21112.',
      '....222...'
    ]
  },
  {
    name: '彩虹拱門',
    shotsPerDrop: 6,
    colorCount: 6,
    layout: [
      '0000000000',
      '111111111',
      '2222..2222',
      '333....33',
      '44X....X44',
      '11......1',
      '00......00'
    ]
  }
];

export function getSpecialStageForLevel(level) {
  if (level >= 2 && level % 2 === 0) {
    const idx = Math.floor(level / 2 - 1) % SPECIAL_STAGES.length;
    return SPECIAL_STAGES[idx];
  }
  return null;
}
