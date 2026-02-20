/**
 * Collision - 共享碰撞几何模块
 * GuideLine 和 Physics 都使用这套函数，确保碰撞行为一致
 * 支持方块圆角（Minkowski sum: 平边膨胀 + 角落圆弧）
 */

import { BALL_RADIUS, BLOCK_CORNER_RADIUS } from '../constants.js';

const EPS = 1e-6;

/**
 * 射线与 AABB 交点检测
 */
export function rayAABBIntersect(ox, oy, dx, dy, rect) {
  let tMin = -Infinity;
  let tMax = Infinity;
  let entryAxis = '';

  if (Math.abs(dx) < EPS) {
    if (ox < rect.x || ox > rect.x + rect.width) return null;
  } else {
    let t1 = (rect.x - ox) / dx;
    let t2 = (rect.x + rect.width - ox) / dx;
    let s1 = 'left', s2 = 'right';
    if (t1 > t2) { [t1, t2] = [t2, t1]; [s1, s2] = [s2, s1]; }
    if (t1 > tMin) { tMin = t1; entryAxis = s1; }
    if (t2 < tMax) tMax = t2;
  }

  if (Math.abs(dy) < EPS) {
    if (oy < rect.y || oy > rect.y + rect.height) return null;
  } else {
    let t1 = (rect.y - oy) / dy;
    let t2 = (rect.y + rect.height - oy) / dy;
    let s1 = 'top', s2 = 'bottom';
    if (t1 > t2) { [t1, t2] = [t2, t1]; [s1, s2] = [s2, s1]; }
    if (t1 > tMin) { tMin = t1; entryAxis = s1; }
    if (t2 < tMax) tMax = t2;
  }

  if (tMin > tMax || tMax < EPS) return null;
  const t = tMin > EPS ? tMin : tMax;
  if (t < EPS) return null;
  return { t, side: entryAxis };
}

/**
 * 射线与圆交点检测
 */
export function rayCircleIntersect(ox, oy, dx, dy, cx, cy, radius) {
  const fx = ox - cx, fy = oy - cy;
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  let disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / (2 * a);
  const t2 = (-b + disc) / (2 * a);
  if (t1 > EPS) return { t: t1 };
  if (t2 > EPS) return { t: t2 };
  return null;
}

/**
 * 射线与墙壁交点检测（考虑球半径偏移）
 */
export function rayWallIntersect(ox, oy, dx, dy, boardWidth, boardHeight, r) {
  if (r == null) r = 0;
  let bestT = Infinity, bestWall = null;

  if (Math.abs(dx) > EPS) {
    let t = (r - ox) / dx;
    if (t > EPS && t < bestT) {
      const hy = oy + t * dy;
      if (hy >= 0 && hy <= boardHeight) { bestT = t; bestWall = 'left'; }
    }
    t = (boardWidth - r - ox) / dx;
    if (t > EPS && t < bestT) {
      const hy = oy + t * dy;
      if (hy >= 0 && hy <= boardHeight) { bestT = t; bestWall = 'right'; }
    }
  }
  if (Math.abs(dy) > EPS) {
    const t = (r - oy) / dy;
    if (t > EPS && t < bestT) {
      const hx = ox + t * dx;
      if (hx >= 0 && hx <= boardWidth) { bestT = t; bestWall = 'top'; }
    }
  }

  return bestWall ? { t: bestT, wall: bestWall } : null;
}

/**
 * 反射方向计算（支持圆角法线）
 */
export function reflectDirection(dx, dy, surface, cornerNormal) {
  if (surface === 'corner' && cornerNormal) {
    const { nx, ny } = cornerNormal;
    const dot = dx * nx + dy * ny;
    return { dx: dx - 2 * dot * nx, dy: dy - 2 * dot * ny };
  }
  if (surface === 'left' || surface === 'right') return { dx: -dx, dy };
  return { dx, dy: -dy };
}

/**
 * 沿射线找到最近碰撞（墙壁或圆角方块）
 * 方块碰撞区域：4条平边（Minkowski膨胀）+ 4个圆角圆弧 + 方块体十字
 *
 * @param {number} ox 起点x
 * @param {number} oy 起点y
 * @param {number} dx 方向x（单位向量分量）
 * @param {number} dy 方向y
 * @param {Array} blocks 方块数组
 * @param {number} boardWidth
 * @param {number} boardHeight
 * @param {number} [minT=0] 最小距离阈值
 * @returns {{ x, y, surface, cornerNormal, isBlock }}
 */
export function findFirstHit(ox, oy, dx, dy, blocks, boardWidth, boardHeight, minT) {
  if (minT == null) minT = 0;
  let bestT = Infinity;
  let bestSurface = null;
  let bestCornerNormal = null;
  let isBlock = false;

  const r = BALL_RADIUS;
  const cr = BLOCK_CORNER_RADIUS;

  // Walls
  const wh = rayWallIntersect(ox, oy, dx, dy, boardWidth, boardHeight, r);
  if (wh && wh.t > minT && wh.t < bestT) {
    bestT = wh.t; bestSurface = wh.wall; bestCornerNormal = null; isBlock = false;
  }

  for (const block of blocks) {
    const rect = block.getRect();

    // --- 4 corner arcs (circle radius = cr + r) ---
    const corners = [
      { cx: rect.x + cr, cy: rect.y + cr },
      { cx: rect.x + rect.width - cr, cy: rect.y + cr },
      { cx: rect.x + cr, cy: rect.y + rect.height - cr },
      { cx: rect.x + rect.width - cr, cy: rect.y + rect.height - cr }
    ];
    for (const c of corners) {
      const hit = rayCircleIntersect(ox, oy, dx, dy, c.cx, c.cy, cr + r);
      if (hit && hit.t > minT && hit.t < bestT) {
        const hx = ox + hit.t * dx, hy = oy + hit.t * dy;
        // Verify hit is in the corner quadrant
        if ((hx < rect.x + cr || hx > rect.x + rect.width - cr) &&
            (hy < rect.y + cr || hy > rect.y + rect.height - cr)) {
          bestT = hit.t;
          const nx = hx - c.cx, ny = hy - c.cy;
          const len = Math.sqrt(nx * nx + ny * ny);
          bestSurface = 'corner';
          bestCornerNormal = len > 0 ? { nx: nx / len, ny: ny / len } : { nx: 0, ny: -1 };
          isBlock = true;
        }
      }
    }

    // --- 4 flat edges (only the straight portion between corners) ---
    const edges = [
      { r: { x: rect.x + cr, y: rect.y - r, width: rect.width - 2 * cr, height: r }, s: 'top' },
      { r: { x: rect.x + cr, y: rect.y + rect.height, width: rect.width - 2 * cr, height: r }, s: 'bottom' },
      { r: { x: rect.x - r, y: rect.y + cr, width: r, height: rect.height - 2 * cr }, s: 'left' },
      { r: { x: rect.x + rect.width, y: rect.y + cr, width: r, height: rect.height - 2 * cr }, s: 'right' }
    ];
    for (const e of edges) {
      const hit = rayAABBIntersect(ox, oy, dx, dy, e.r);
      if (hit && hit.t > minT && hit.t < bestT) {
        bestT = hit.t; bestSurface = e.s; bestCornerNormal = null; isBlock = true;
      }
    }

    // --- Block body (cross shape excluding corners) ---
    const bodyH = { x: rect.x, y: rect.y + cr, width: rect.width, height: rect.height - 2 * cr };
    const bH = rayAABBIntersect(ox, oy, dx, dy, bodyH);
    if (bH && bH.t > minT && bH.t < bestT) {
      bestT = bH.t; bestSurface = bH.side; bestCornerNormal = null; isBlock = true;
    }
    const bodyV = { x: rect.x + cr, y: rect.y, width: rect.width - 2 * cr, height: rect.height };
    const bV = rayAABBIntersect(ox, oy, dx, dy, bodyV);
    if (bV && bV.t > minT && bV.t < bestT) {
      bestT = bV.t; bestSurface = bV.side; bestCornerNormal = null; isBlock = true;
    }
  }

  return {
    x: ox + bestT * dx,
    y: oy + bestT * dy,
    t: bestT,
    surface: bestSurface,
    cornerNormal: bestCornerNormal,
    isBlock
  };
}
