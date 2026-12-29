/**
 * 局部等距圓柱投影：以每條賽道自己的中心點為原點，把經緯度轉成公尺。
 * x 向東、y 向北；scale 是遊戲內的縮放（只有台北環線小於 1）。
 */
const R = 6378137;
const RAD = Math.PI / 180;

export function makeProjection({ lon, lat }, scale = 1) {
  const kx = R * RAD * Math.cos(lat * RAD) * scale;
  const ky = R * RAD * scale;
  return {
    toXY: (lo, la) => [(lo - lon) * kx, (la - lat) * ky],
    toLonLat: (x, y) => [x / kx + lon, y / ky + lat]
  };
}

/** 兩個經緯度之間的公尺距離（短距離近似） */
export function metres(a, b) {
  const mid = ((a[1] + b[1]) / 2) * RAD;
  return Math.hypot((a[0] - b[0]) * RAD * R * Math.cos(mid), (a[1] - b[1]) * RAD * R);
}
