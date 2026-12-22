/**
 * 依真實場景製作的車站。位置、月台與出口取自 OpenStreetMap，外觀依實景照片。
 *   x, y        月台中心（公尺，東、北為正）
 *   L, p1       月台半長、月台外緣離軌道中心的距離
 *   rail        軌面高度（這一站的穿堂在月台上方，不需要把軌道架那麼高）
 *   over        穿堂在月台上方；hallL 是穿堂半長
 *   sides       沿街樓梯設在哪一側（1 東、-1 西）
 *   exits       出口：編號、位置、開口方向（東為 0，逆時針弧度）；door 表示開在大樓牆面上
 */
export const SITES = {
  忠孝復興: {
    look: 'fuxing', x: -124, y: -1721, L: 39, p1: 13, rail: 9.2, over: true, hallL: 36, sides: [-1],
    bridge: 17, // 往 SOGO 復興館的空橋，在月台中心以北 17 公尺
    crossing: [46, 97], // 跨越忠孝東路的鋼梁段，兩端各一根橋墩，中間不落柱
    exits: [
      { no: 1, x: -189, y: -1626, face: Math.PI },
      { no: 2, x: -154, y: -1692, door: true },
      { no: 3, x: 11, y: -1664, face: 0 },
      { no: 4, x: 4, y: -1630, face: 0 },
      { no: 5, x: -106, y: -1602, face: Math.PI / 2 }
    ]
  }
};
