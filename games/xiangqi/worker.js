import { think } from './brain.js';

/** 在背景想棋，想好再告訴畫面 */
self.onmessage = ({ data }) => {
  self.postMessage({ id: data.id, ...think(data.moves, data.level, data.ms) });
};
