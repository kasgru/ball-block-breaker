import { MIN_ANGLE, MAX_ANGLE } from '../constants.js';
import { findFirstHit, reflectDirection } from './Collision.js';

/**
 * 角度钳制
 */
export function clampAngle(angle) {
  if (angle < MIN_ANGLE || (angle > 270 && angle <= 360)) return MIN_ANGLE;
  if (angle > MAX_ANGLE) return MAX_ANGLE;
  return angle;
}

/**
 * 计算参考线路径（含一次折射）
 */
export function calculate(startX, startY, angle, blocks, boardWidth, boardHeight) {
  const clamped = clampAngle(angle);
  const rad = clamped * Math.PI / 180;
  const dx = -Math.cos(rad);
  const dy = -Math.sin(rad);

  const points = [{ x: startX, y: startY }];

  const hit1 = findFirstHit(startX, startY, dx, dy, blocks, boardWidth, boardHeight);
  points.push({ x: hit1.x, y: hit1.y });

  if (hit1.surface) {
    const ref = reflectDirection(dx, dy, hit1.surface, hit1.cornerNormal);
    const hit2 = findFirstHit(hit1.x, hit1.y, ref.dx, ref.dy, blocks, boardWidth, boardHeight, 1);
    points.push({ x: hit2.x, y: hit2.y });
  }

  return points;
}
