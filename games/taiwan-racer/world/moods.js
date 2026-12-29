/**
 * 四種時段的光線與色調。sun 是太陽方位（[由北順時針角度, 仰角]），exposure 是曝光，
 * fog 的 density 是地面濃度、fall 是隨高度變稀的速度、base 是霧最濃的海拔。
 */
export const MOODS = {
  dusk: {
    sun: [262, 7.5], sunColor: '#ffb070', sunPower: 3.1, sky: ['#3c5f9c', '#f3b07c', '#ffd9a0'], hemi: ['#8ea3cc', '#4b4636', 1.05],
    fog: { color: '#d9a98a', sun: '#ffc68a', density: 0.00115, fall: 0.011, base: 40 },
    clouds: 0.55, cloudLit: '#ffd0a4', cloudDark: '#8d7f9c', stars: 0, exposure: 1.16, night: 0.18,
    grass: ['#4f6430', '#314521', '#77713c'], rock: ['#7c7468', '#565049'], far: '#5f6f78', tint: [1.03, 1, 0.97], lamps: false
  },
  noon: {
    sun: [122, 47], sunColor: '#fff3de', sunPower: 3.7, sky: ['#2a72cf', '#a9d3f2', '#fff7e4'], hemi: ['#b4d4f5', '#6d6a55', 1.25],
    fog: { color: '#bcd9ee', sun: '#fff1d2', density: 0.00012, fall: 0.004, base: 0 },
    clouds: 0.42, cloudLit: '#ffffff', cloudDark: '#b9c8d8', stars: 0, exposure: 0.94, night: 0,
    grass: ['#4d6b2a', '#2f4a1e', '#7d7c40'], rock: ['#96897a', '#665d54'], far: '#6f8fa3', tint: [1, 1, 1], lamps: false
  },
  night: {
    sun: [225, 38], sunColor: '#8fa9e6', sunPower: 0.55, sky: ['#060a1c', '#2a2347', '#1a1c3a'], hemi: ['#4a5690', '#2c2230', 0.7],
    fog: { color: '#1f1c38', sun: '#32305a', density: 0.00055, fall: 0.012, base: 0 },
    clouds: 0.35, cloudLit: '#4a3d63', cloudDark: '#141428', stars: 1, exposure: 1.12, night: 1,
    grass: ['#26331f', '#1b2618', '#2f3823'], rock: ['#3a3a40', '#25252b'], far: '#15182c', tint: [0.98, 0.99, 1.05], lamps: true
  },
  dawn: {
    sun: [104, 10], sunColor: '#ffd3a0', sunPower: 3.5, sky: ['#3f78bf', '#ffd6b0', '#ffeccd'], hemi: ['#a6bfe6', '#6b6048', 1.1],
    fog: { color: '#e9cdbb', sun: '#ffdcae', density: 0.00016, fall: 0.003, base: 2500 },
    clouds: 0.3, cloudLit: '#fff0dc', cloudDark: '#b7a9bd', stars: 0, exposure: 0.98, night: 0.05,
    grass: ['#8f8d4c', '#6d7440', '#b7a663'], rock: ['#8d857b', '#5e5852'], far: '#7088a4', tint: [1.02, 1, 0.98], lamps: false
  }
};

export function sunVector([azimuth, height]) {
  const a = (azimuth * Math.PI) / 180;
  const h = (height * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)];
}
