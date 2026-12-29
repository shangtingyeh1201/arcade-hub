/**
 * 把真實賽道的平面形狀換成 SVG 路徑；小地圖、選單與成績單共用
 * @returns {any}
 */
export function outlineOf(track, size = 100, pad = 9) {
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < track.n; i++) {
    x0 = Math.min(x0, track.x[i]);
    x1 = Math.max(x1, track.x[i]);
    z0 = Math.min(z0, track.z[i]);
    z1 = Math.max(z1, track.z[i]);
  }
  const k = (size - pad * 2) / Math.max(x1 - x0, z1 - z0);
  const ox = (size - (x1 - x0) * k) / 2 - x0 * k;
  const oz = (size - (z1 - z0) * k) / 2 - z0 * k;
  const place = (x, z) => [x * k + ox, z * k + oz];
  let path = '';
  const hop = Math.max(2, Math.round(4 / track.step));
  for (let i = 0; i < track.n; i += hop) {
    const [a, b] = place(track.x[i], track.z[i]);
    path += `${path ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`;
  }
  if (track.closed) path += 'Z';
  else {
    const [a, b] = place(track.x[track.n - 1], track.z[track.n - 1]);
    path += `L${a.toFixed(1)} ${b.toFixed(1)}`;
  }
  const spot = (s) => {
    const p = track.at(track.wrap(s), {});
    return place(p.x, p.z);
  };
  return { path, place, start: spot(track.start), finish: spot(track.closed ? track.start : track.finish) };
}

/** 沿線高度，畫成填色的剖面 */
export function profileOf(track, w = 300, h = 60) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const y of track.y) {
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  const span = Math.max(12, hi - lo);
  let line = '';
  const n = 90;
  for (let i = 0; i <= n; i++) {
    const j = Math.min(track.n - 1, Math.round((i / n) * (track.n - 1)));
    line += `${i ? 'L' : 'M'}${((i / n) * w).toFixed(1)} ${(h - 4 - ((track.y[j] - lo) / span) * (h - 10)).toFixed(1)}`;
  }
  return { line, area: `${line}L${w} ${h}L0 ${h}Z`, lo, hi };
}

/** 選單上的路線數據 */
export function trackFacts(track) {
  const { lo, hi } = profileOf(track);
  let most = 0;
  for (const k of track.k) most = Math.max(most, Math.abs(k));
  const wide = Array.from(track.half).sort((a, b) => a - b)[track.n >> 1] * 2;
  return { km: track.length / 1000, lo, hi, wide, radius: Math.round(1 / most) };
}
