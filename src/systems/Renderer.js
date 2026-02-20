import { BG_COLOR, BALL_COLOR, GRID_GAP, BLOCK_CORNER_RADIUS } from '../constants.js';

/**
 * Renderer - 渲染器
 * 负责 Canvas 上所有图形元素的绘制和动画
 */
export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {number} [dpr=window.devicePixelRatio || 1] - 设备像素比
   */
  constructor(canvas, dpr) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = dpr != null ? dpr : (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

    // Active animations
    this._animations = [];

    this._initCanvas();
  }

  /**
   * Initialize canvas size based on container, apply devicePixelRatio scaling
   */
  _initCanvas() {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : this.canvas.width;
    const height = parent ? parent.clientHeight : this.canvas.height;

    this.canvas.width = width * this.dpr;
    this.canvas.height = height * this.dpr;
    this.canvas.style.width = width + 'px';
    this.canvas.style.height = height + 'px';

    this.ctx.scale(this.dpr, this.dpr);

    this.width = width;
    this.height = height;
  }

  /**
   * Clear the entire canvas with background color
   */
  clear() {
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.restore();

    this.ctx.fillStyle = BG_COLOR;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  /**
   * Draw a block with color gradient based on count, and centered count text.
   * Supports animation state (scale/opacity) for destroy animations.
   * @param {import('../entities/Block.js').Block} block
   * @param {{ scale?: number, opacity?: number }} [animation]
   * @param {number} [yOffset=0] - vertical offset for slide animation
   */
  drawBlock(block, animation, yOffset) {
    if (block.destroyed && !animation) return;

    const rect = block.getRect();
    if (yOffset) {
      rect.y += yOffset;
    }
    const color = block.getColor();
    const ctx = this.ctx;

    ctx.save();

    if (animation) {
      const scale = animation.scale != null ? animation.scale : 1;
      const opacity = animation.opacity != null ? animation.opacity : 1;
      ctx.globalAlpha = opacity;
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);
    } else if (block._hitTime) {
      // Hit pulse: brief scale-up then back over 150ms
      const elapsed = performance.now() - block._hitTime;
      const hitDuration = 150;
      if (elapsed < hitDuration) {
        const ht = elapsed / hitDuration;
        // Scale peaks at 1.12 at t=0.3, then eases back to 1.0
        const scale = 1 + 0.12 * Math.sin(ht * Math.PI);
        const cx = rect.x + rect.width / 2;
        const cy = rect.y + rect.height / 2;
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
      }
    }

    // Filled rounded rect with block color
    ctx.fillStyle = color;
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.width, rect.height, BLOCK_CORNER_RADIUS);
      ctx.fill();
    } else {
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    }

    // Count text centered in block
    const fontSize = Math.max(12, rect.width * 0.4);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${fontSize}px 'number', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      String(block.count),
      rect.x + rect.width / 2,
      rect.y + rect.height / 2
    );

    ctx.restore();
  }

  /**
   * Draw a ball as a filled circle
   * @param {import('../entities/Ball.js').Ball} ball
   */
  drawBall(ball) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = ball.color || BALL_COLOR;
    ctx.fill();
  }

  /**
   * Draw an item (BallItem or LineClearItem)
   * @param {import('../entities/Item.js').Item} item
   * @param {number} [yOffset=0] - vertical offset for slide animation
   */
  drawItem(item, yOffset) {
    if (item.collected && item.shouldRemove()) return;

    const rect = item.getRect();
    if (yOffset) {
      rect.y += yOffset;
    }
    const ctx = this.ctx;
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    const r = rect.width / 2 - 2;

    ctx.save();

    if (item.type === 'ball') {
      // BallItem: green circle with "+"
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#4CAF50';
      ctx.fill();

      ctx.fillStyle = '#fff';
      ctx.font = `bold ${r * 1.2}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', cx, cy);
    } else if (item.type === 'lineClear') {
      // LineClearItem: orange circle with direction line
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#FF9800';
      ctx.fill();

      // Draw direction indicator line
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      const lineLen = r * 0.7;
      ctx.beginPath();
      if (item.direction === 'horizontal') {
        // Horizontal line
        ctx.moveTo(cx - lineLen, cy);
        ctx.lineTo(cx + lineLen, cy);
      } else {
        // Vertical line
        ctx.moveTo(cx, cy - lineLen);
        ctx.lineTo(cx, cy + lineLen);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Draw a solid line from user touch start to current touch position
   * @param {number} startX
   * @param {number} startY
   * @param {number} endX
   * @param {number} endY
   */
  drawUserLine(startX, startY, endX, endY) {
    if (startX === endX && startY === endY) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#BABABA';
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  /**
   * Draw a dashed guide line connecting path points
   * @param {{ x: number, y: number }[]} path - array of path points
   */
  drawGuideLine(path) {
    if (!path || path.length < 2) return;

    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);

    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i++) {
      ctx.lineTo(path[i].x, path[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  /**
   * Draw HUD: ball count at bottom of canvas
   * @param {number} ballCount - current ball count
   */
  drawHUD(ballCount) {
    const ctx = this.ctx;
    ctx.save();

    // Ball count at bottom center
    ctx.fillStyle = '#aaa';
    ctx.font = "16px 'number', monospace";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('×' + ballCount, this.width / 2, this.height - 4);

    ctx.restore();
  }

  /**
   * Draw speed multiplier indicator in top-right corner
   * @param {number} multiplier - current speed multiplier (2, 4, 8)
   */
  drawSpeedIndicator(multiplier) {
    if (multiplier <= 1) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = '#f8b42b';
    ctx.font = "bold 20px 'number', monospace";
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('×' + multiplier, this.width - 10, 10);
    ctx.restore();
  }

  /**
   * Draw game over overlay on canvas
   * @param {number} round - final round number
   */
  drawGameOver(round) {
    const ctx = this.ctx;
    ctx.save();

    // Semi-transparent overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, this.width, this.height);

    // Game over text
    ctx.fillStyle = '#fff';
    ctx.font = "bold 32px sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('游戏结束', this.width / 2, this.height / 2 - 30);

    // Round score
    ctx.fillStyle = '#f8b42b';
    ctx.font = "bold 48px 'number', monospace";
    ctx.fillText(String(round), this.width / 2, this.height / 2 + 30);

    ctx.restore();
  }

  /**
   * Start a block destroy animation (shrink + fade out)
   * @param {import('../entities/Block.js').Block} block
   */
  playBlockDestroyAnimation(block) {
    const rect = block.getRect();
    const color = block.getColor();
    this._animations.push({
      type: 'destroy',
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      color: color,
      count: block.count + 1, // count before destruction
      startTime: performance.now(),
      duration: 300
    });
  }

  /**
   * Start a line sweep animation (horizontal or vertical line flash)
   * @param {'horizontal'|'vertical'} direction
   * @param {number} gridIndex - gridY for horizontal, gridX for vertical
   * @param {number} blockSize - block size in pixels
   * @param {number} extent - boardWidth for horizontal, boardHeight for vertical
   */
  playLineSweepAnimation(direction, gridIndex, blockSize, extent) {
    const pos = gridIndex * (blockSize + GRID_GAP) + GRID_GAP + blockSize / 2;
    this._animations.push({
      type: 'lineSweep',
      direction,
      pos,
      extent,
      startTime: performance.now(),
      duration: 350
    });
  }

  /**
   * Update and render all active animations. Call once per frame.
   */
  updateAnimations() {
    const now = performance.now();
    const ctx = this.ctx;

    this._animations = this._animations.filter(anim => {
      const elapsed = now - anim.startTime;
      const t = Math.min(elapsed / anim.duration, 1);

      if (t >= 1) return false; // animation complete

      ctx.save();

      if (anim.type === 'destroy') {
        // Shrink + fade out
        const scale = 1 - t;
        const alpha = 1 - t;
        const cx = anim.x + anim.width / 2;
        const cy = anim.y + anim.height / 2;
        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
        ctx.fillStyle = anim.color;
        if (ctx.roundRect) {
          ctx.beginPath();
          ctx.roundRect(anim.x, anim.y, anim.width, anim.height, BLOCK_CORNER_RADIUS);
          ctx.fill();
        } else {
          ctx.fillRect(anim.x, anim.y, anim.width, anim.height);
        }

        // Count text
        const fontSize = Math.max(12, anim.width * 0.4);
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${fontSize}px 'number', monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(anim.count), cx, cy);
      } else if (anim.type === 'lineSweep') {
        // Line sweep: bright line that fades out
        const alpha = 1 - t;
        const lineWidth = 4 * (1 - t * 0.5);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#FF9800';
        ctx.lineWidth = lineWidth;
        ctx.shadowColor = '#FF9800';
        ctx.shadowBlur = 8 * (1 - t);
        ctx.beginPath();
        if (anim.direction === 'horizontal') {
          ctx.moveTo(0, anim.pos);
          ctx.lineTo(anim.extent, anim.pos);
        } else {
          ctx.moveTo(anim.pos, 0);
          ctx.lineTo(anim.pos, anim.extent);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      ctx.restore();
      return true; // keep animation
    });
  }
}
