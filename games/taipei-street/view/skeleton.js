/**
 * 人體骨架：模型烘焙腳本與畫面共用。
 * 綁定姿勢為雙手微張站立，x 朝前、y 朝上、z 朝右，單位公尺。
 */
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL'];
export const BONE = Object.fromEntries(BONES.map((b, i) => [b, i]));
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
/** 手臂在綁定姿勢往外張的角度 */
export const ARM_OUT = 0.45;
const UP = 0.285;
const LOW = 0.255;

/** 各關節位置；z 為右側，左側取負號 */
export function joints(sex) {
  const f = sex === 'f';
  const s = Math.sin(ARM_OUT);
  const c = Math.cos(ARM_OUT);
  const sh = [-0.015, f ? 1.397 : 1.41, f ? 0.146 : 0.168];
  const el = [sh[0] - 0.008, sh[1] - UP * c, sh[2] + UP * s];
  const wr = [el[0] + 0.022, el[1] - LOW * c, el[2] + LOW * s];
  const hip = f ? 0.088 : 0.092;
  const R = [sh, el, wr];
  const G = [[0, 0.93, hip], [0.004, 0.5, hip], [-0.012, 0.085, hip]];
  const flip = (a) => a.map((p) => [p[0], p[1], -p[2]]);
  return [[0, 0.96, 0], [-0.012, 1.08, 0], [-0.015, 1.24, 0], [-0.02, 1.49, 0], [0, 1.575, 0], ...R, ...flip(R), ...G, ...flip(G)];
}
export const THIGH = 0.43;
export const SHIN = 0.415;
