import { Block } from '../entities/Block.js';
import { BallItem, LineClearItem } from '../entities/Item.js';
import {
  BLOCK_SPAWN_CHANCE,
  BLOCK_DOUBLE_CHANCE,
  LINE_CLEAR_ITEM_CHANCE,
  GameMode,
  TOP_PADDING_ROWS
} from '../constants.js';

/**
 * BoardManager - 面板管理
 * 管理所有方块和道具的生成、移动、移除
 */
export class BoardManager {
  /**
   * @param {number} cols - 网格列数
   * @param {number} rows - 网格行数（最大行数，触底判定用）
   * @param {number} blockSize - 方块边长（像素）
   */
  constructor(cols, rows, blockSize) {
    this.cols = cols;
    this.rows = rows;
    this.blockSize = blockSize;
    this.blocks = [];
    this.items = [];
    this._rowsGenerated = 0;
  }

  /**
   * 生成新一行方块和道具
   * - 新行生成在 TOP_PADDING_ROWS 行（留空顶部）
   * - 每列以 BLOCK_SPAWN_CHANCE 概率生成方块
   * - 至少生成一个方块
   * - 方块 count = round，约5%概率为 round * 2
   * - 从第2行开始，每行恰好生成一个 BallItem
   * - 模式二每行最多生成一个 LineClearItem（以 LINE_CLEAR_ITEM_CHANCE 概率）
   * @param {number} round - 当前轮次
   * @param {number} mode - 游戏模式 (GameMode.CLASSIC | GameMode.ENHANCED)
   */
  generateRow(round, mode, startRow = TOP_PADDING_ROWS) {
    this._rowsGenerated++;
    const newBlocks = [];
    const newItems = [];
    const occupied = new Set();

    // Phase 1: Generate blocks
    // Reserve at least 1 empty column for BallItem (from 2nd row onward)
    const maxBlocks = this._rowsGenerated >= 2 ? this.cols - 1 : this.cols;
    for (let col = 0; col < this.cols; col++) {
      if (occupied.size >= maxBlocks) break;
      if (Math.random() < BLOCK_SPAWN_CHANCE) {
        const count = Math.random() < BLOCK_DOUBLE_CHANCE ? round * 2 : round;
        newBlocks.push(new Block(col, startRow, count, this.blockSize));
        occupied.add(col);
      }
    }

    // Ensure at least one block
    if (newBlocks.length === 0) {
      const col = Math.floor(Math.random() * this.cols);
      const count = Math.random() < BLOCK_DOUBLE_CHANCE ? round * 2 : round;
      newBlocks.push(new Block(col, startRow, count, this.blockSize));
      occupied.add(col);
    }

    // Phase 2: Generate items in empty columns
    const emptyCols = [];
    for (let col = 0; col < this.cols; col++) {
      if (!occupied.has(col)) {
        emptyCols.push(col);
      }
    }

    // Generate exactly one BallItem per row (from the 2nd row onward)
    if (this._rowsGenerated >= 2 && emptyCols.length > 0) {
      const ballColIdx = Math.floor(Math.random() * emptyCols.length);
      const ballCol = emptyCols[ballColIdx];
      newItems.push(new BallItem(ballCol, startRow, this.blockSize));
      emptyCols.splice(ballColIdx, 1);
      occupied.add(ballCol);
    }

    // Generate at most one LineClearItem per row (mode 2 only)
    if (mode === GameMode.ENHANCED && emptyCols.length > 0) {
      if (Math.random() < LINE_CLEAR_ITEM_CHANCE) {
        const idx = Math.floor(Math.random() * emptyCols.length);
        const col = emptyCols[idx];
        const direction = Math.random() < 0.5 ? 'horizontal' : 'vertical';
        newItems.push(new LineClearItem(col, startRow, this.blockSize, direction));
      }
    }

    this.blocks.push(...newBlocks);
    this.items.push(...newItems);
  }

  /**
   * 所有方块和道具下移一行
   */
  moveAllDown() {
      for (const block of this.blocks) {
        block.moveDown();
      }
      for (const item of this.items) {
        item.moveDown();
      }
      // 移除已到达底部的道具
      this.items = this.items.filter(item => item.gridY < this.rows);
    }


  /**
   * 检查是否有方块触底（gridY >= rows）
   * @returns {boolean}
   */
  checkGameOver() {
    return this.blocks.some(block => block.gridY >= this.rows);
  }

  /**
   * 移除指定方块
   * @param {Block} block
   */
  removeBlock(block) {
    const idx = this.blocks.indexOf(block);
    if (idx !== -1) {
      this.blocks.splice(idx, 1);
    }
  }

  /**
   * 指定行的所有方块 count 减 1，归零则移除
   * @param {number} gridY
   * @returns {Block[]} 被消除的方块列表
   */
  clearRow(gridY) {
    const destroyed = [];
    for (const block of this.blocks) {
      if (block.gridY === gridY) {
        block.hit();
        if (block.isDestroyed()) {
          destroyed.push(block);
        }
      }
    }
    this.blocks = this.blocks.filter(b => !b.isDestroyed());
    return destroyed;
  }

  /**
   * 指定列的所有方块 count 减 1，归零则移除
   * @param {number} gridX
   * @returns {Block[]} 被消除的方块列表
   */
  clearColumn(gridX) {
    const destroyed = [];
    for (const block of this.blocks) {
      if (block.gridX === gridX) {
        block.hit();
        if (block.isDestroyed()) {
          destroyed.push(block);
        }
      }
    }
    this.blocks = this.blocks.filter(b => !b.isDestroyed());
    return destroyed;
  }

  /**
   * 获取所有方块
   * @returns {Block[]}
   */
  getBlocks() {
    return this.blocks;
  }

  /**
   * 获取所有道具
   * @returns {Item[]}
   */
  getItems() {
    return this.items;
  }
}
