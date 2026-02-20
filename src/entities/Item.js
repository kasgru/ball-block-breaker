import { GRID_GAP, ITEM_SIZE_RATIO } from '../constants.js';

/**
 * Item - 道具基类
 * 出现在游戏区域中，小球触碰后获得效果
 */
export class Item {
  /**
   * @param {number} gridX - 网格列位置
   * @param {number} gridY - 网格行位置
   * @param {string} type - 道具类型 'ball' | 'lineClear'
   * @param {number} size - 网格方块大小（像素）
   */
  constructor(gridX, gridY, type, size) {
    this.gridX = gridX;
    this.gridY = gridY;
    this.type = type;
    this.size = size;
    this.collected = false;
  }

  /**
   * 被收集时的效果（子类实现）
   * @param {object} game - 游戏主控实例
   */
  onCollect(game) {
    // 子类实现
  }

  /**
   * 获取碰撞矩形（像素坐标），道具尺寸缩小并居中于网格
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  getRect() {
    const itemSize = this.size * ITEM_SIZE_RATIO;
    const offset = (this.size - itemSize) / 2;
    return {
      x: this.gridX * (this.size + GRID_GAP) + GRID_GAP + offset,
      y: this.gridY * (this.size + GRID_GAP) + GRID_GAP + offset,
      width: itemSize,
      height: itemSize
    };
  }

  /**
   * 是否应被移除（子类实现）
   * @returns {boolean}
   */
  shouldRemove() {
    return false;
  }

  /**
   * 回合结束时道具向下移动一行
   */
  moveDown() {
    this.gridY += 1;
  }
}

/**
 * BallItem - 加球道具
 * 小球触碰后下一轮增加一个球，触碰后从面板移除
 */
export class BallItem extends Item {
  /**
   * @param {number} gridX - 网格列位置
   * @param {number} gridY - 网格行位置
   * @param {number} size - 大小（像素）
   */
  constructor(gridX, gridY, size) {
    super(gridX, gridY, 'ball', size);
  }

  /**
   * 被收集时，下一轮增加一个球
   * @param {object} game - 游戏主控实例
   */
  onCollect(game) {
    this.collected = true;
    game.addPendingBall();
  }

  /**
   * 触碰后应被移除
   * @returns {boolean} true
   */
  shouldRemove() {
    return true;
  }
}

/**
 * LineClearItem - 整行/列消除道具
 * 小球触碰后消除所在行或列的所有方块
 * 每次碰撞触发一次消除，道具保留在面板中
 * direction: 'horizontal' 消除行, 'vertical' 消除列
 */
export class LineClearItem extends Item {
  /**
   * @param {number} gridX - 网格列位置
   * @param {number} gridY - 网格行位置
   * @param {number} size - 大小（像素）
   * @param {'horizontal'|'vertical'} direction - 消除方向
   */
  constructor(gridX, gridY, size, direction) {
    super(gridX, gridY, 'lineClear', size);
    this.direction = direction || (Math.random() < 0.5 ? 'horizontal' : 'vertical');
  }

  /**
   * 被收集时，根据方向消除行或列
   * 每次碰撞都会触发一次消除
   * @param {object} game - 游戏主控实例
   */
  onCollect(game) {
    this.collected = true;
    if (this.direction === 'horizontal') {
      game.clearRow(this.gridY);
    } else {
      game.clearColumn(this.gridX);
    }
  }

  /**
   * 道具不被移除，保留在面板中
   * @returns {boolean}
   */
  shouldRemove() {
    return false;
  }
}
