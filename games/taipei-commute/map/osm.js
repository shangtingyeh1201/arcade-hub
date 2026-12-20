/**
 * Overpass 查詢字串與「Overpass 元素 → 精簡 GeoJSON」轉換。
 * 快照腳本與遊戲內的即時下載共用同一份，確保兩邊格式一致。
 */
const HIGHWAYS =
  'motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|residential|unclassified|living_street';

const KEEP = [
  'name', 'highway', 'oneway', 'oneway:motorcycle', 'lanes', 'lanes:forward', 'lanes:backward',
  'motorcycle', 'motor_vehicle', 'access', 'bridge', 'tunnel', 'layer', 'junction'
];

/** @param {number[]} b [南, 西, 北, 東] */
export function roadsQuery(b, timeout = 90) {
  const box = b.map((v) => v.toFixed(5)).join(',');
  return `[out:json][timeout:${timeout}];
way["highway"~"^(${HIGHWAYS})$"](${box});out body geom qt;
node["highway"~"^(traffic_signals|bus_stop|crossing)$"](${box});out body qt;
relation["type"="restriction"](${box});out body qt;`;
}

const r6 = (v) => Math.round(v * 1e6) / 1e6;

export function elementsToSnapshot(elements, meta = {}) {
  const seen = new Set();
  const features = [];
  const signals = [];
  const busStops = [];
  const crossings = [];
  const restrictions = [];

  for (const e of elements) {
    const key = e.type + e.id;
    if (seen.has(key)) continue;
    seen.add(key);
    const tags = e.tags || {};

    if (e.type === 'way' && tags.highway && e.geometry?.length > 1 && e.nodes) {
      const properties = {};
      for (const k of KEEP) if (tags[k] != null) properties[k] = tags[k];
      properties.n = e.nodes;
      features.push({
        type: 'Feature',
        id: e.id,
        properties,
        geometry: { type: 'LineString', coordinates: e.geometry.map((g) => [r6(g.lon), r6(g.lat)]) }
      });
    } else if (e.type === 'node') {
      const p = [e.id, r6(e.lon), r6(e.lat)];
      if (tags.highway === 'traffic_signals') signals.push(p);
      else if (tags.highway === 'crossing') crossings.push(p);
      else if (tags.highway === 'bus_stop') busStops.push([...p, tags.name || '']);
    } else if (e.type === 'relation' && tags.type === 'restriction') {
      const kind = tags['restriction:motorcycle'] || tags.restriction;
      if (!kind || /motorcycle/.test(tags.except || '')) continue;
      const by = (role, type) => e.members.filter((m) => m.role === role && m.type === type).map((m) => m.ref);
      const [via] = by('via', 'node');
      if (!via) continue;
      for (const f of by('from', 'way')) for (const t of by('to', 'way')) restrictions.push([kind, f, via, t]);
    }
  }
  return { type: 'FeatureCollection', meta, features, signals, busStops, crossings, restrictions };
}
