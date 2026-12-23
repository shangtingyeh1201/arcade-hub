/**
 * 依真實場景製作的車站。位置、月台與出口取自 OpenStreetMap，外觀依實景照片。
 *   x, y        月台中心（公尺，東、北為正）
 *   L, p1       月台半長、月台外緣離軌道中心的距離
 *   rail        軌面高度（這一站的穿堂在月台上方，不需要把軌道架那麼高）
 *   over        穿堂在月台上方；hallL 是穿堂半長
 *   sides       沿街樓梯設在哪一側（1 東、-1 西）
 *   mast        停止線旁的橫臂號誌與綠底路牌：位置、行車方向、路牌文字
 *   ads         屋頂廣告：指向哪棟樓（座標落在樓內）、朝哪個方向、兩行文字（虛構）
 *   busy        這個半徑內的真實建物補上冷氣、雨遮、樓板線與直式招牌
 *   exits       出口：編號、位置、開口方向（東為 0，逆時針弧度）；door 表示開在大樓牆面上
 */
export const SITES = {
  忠孝復興: {
    look: 'fuxing', x: -124, y: -1721, L: 39, p1: 13, rail: 9.2, over: true, hallL: 36, sides: [-1],
    bridge: 17, // 往 SOGO 復興館的空橋，在月台中心以北 17 公尺
    crossing: [46, 97], // 跨越忠孝東路的鋼梁段，兩端各一根橋墩，中間不落柱
    busy: 150,
    mast: { x: -136.3, y: -1634.4, h: -Math.PI / 2, lines: ['忠孝東路', '四段 ← → 三段', 'E  4th Blvd  W'] },
    ban: { s: 91, l: -4.6, z: 6.2 }, // 高架橋側的禁止迴轉標誌
    ads: [{ x: -88, y: -1689, to: [-134, -1613], lines: ['租廣告請洽', '本棟管理室'] }],
    exits: [
      { no: 1, x: -189, y: -1626, face: Math.PI },
      { no: 2, x: -154, y: -1692, door: true },
      { no: 3, x: 11, y: -1664, face: 0 },
      { no: 4, x: 4, y: -1630, face: 0 },
      { no: 5, x: -106, y: -1602, face: Math.PI / 2 }
    ]
  }
};

/** 這個座標附近需要細節的實景街區 */
export const busyAt = (x, y) => Object.values(SITES).some((s) => Math.hypot(x - s.x, y - s.y) < s.busy);
