import { ORIGIN } from '../config.js';

/**
 * 局部等距投影。載入時一次把經緯度轉成公尺，之後尋路、車流、碰撞與繪圖都只用公尺，
 * x 向東、y 向北。
 */
const R = 6378137;
const RAD = Math.PI / 180;
const KX = R * RAD * Math.cos(ORIGIN.lat * RAD);
const KY = R * RAD;

export const toXY = (lon, lat) => [(lon - ORIGIN.lon) * KX, (lat - ORIGIN.lat) * KY];
export const toLonLat = (x, y) => [x / KX + ORIGIN.lon, y / KY + ORIGIN.lat];
