import { COLOR_TABLE } from '../constants.js';

/**
 * 基于色指定表和线性插值计算方块颜色
 * @param {number} count - 正整数，方块的数字
 * @returns {string} 7字符十六进制颜色字符串，格式为 #RRGGBB
 */
export function getColor(count) {
  const colorIndex = Math.floor((count % 90) / 5);
  const nextIndex = (colorIndex + 1) % COLOR_TABLE.length;
  const step = count % 5;

  const base = COLOR_TABLE[colorIndex];
  const next = COLOR_TABLE[nextIndex];

  const r = clampByte(base[0] + Math.round((next[0] - base[0]) / 5) * step);
  const g = clampByte(base[1] + Math.round((next[1] - base[1]) / 5) * step);
  const b = clampByte(base[2] + Math.round((next[2] - base[2]) / 5) * step);

  return '#' + toHex(r) + toHex(g) + toHex(b);
}

function clampByte(value) {
  return Math.max(0, Math.min(255, value));
}

function toHex(value) {
  const hex = value.toString(16);
  return hex.length === 1 ? '0' + hex : hex;
}
