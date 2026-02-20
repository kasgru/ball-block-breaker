/**
 * InputHandler - 输入处理模块
 * 同时绑定 touch 和 mouse 事件，统一回调接口
 * 支持 enable/disable 控制
 */
export class InputHandler {
  /**
   * @param {HTMLCanvasElement} canvas - 游戏画布元素
   */
  constructor(canvas) {
    this._canvas = canvas;
    this._enabled = true;
    this._mouseDown = false;

    // 发射点坐标（球的初始位置）
    this._launchX = 0;
    this._launchY = 0;

    // 触摸/鼠标起始位置（用于绘制用户滑动线）
    this._startX = 0;
    this._startY = 0;

    // 回调函数
    this._onAimStart = null;
    this._onAimMove = null;
    this._onAimEnd = null;

    // 绑定事件处理器（保存引用以便移除）
    this._handleTouchStart = this._onTouchStart.bind(this);
    this._handleTouchMove = this._onTouchMove.bind(this);
    this._handleTouchEnd = this._onTouchEnd.bind(this);
    this._handleMouseDown = this._onMouseDown.bind(this);
    this._handleMouseMove = this._onMouseMove.bind(this);
    this._handleMouseUp = this._onMouseUp.bind(this);

    // 绑定事件
    canvas.addEventListener('touchstart', this._handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove', this._handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', this._handleTouchEnd, { passive: false });
    canvas.addEventListener('mousedown', this._handleMouseDown);
    canvas.addEventListener('mousemove', this._handleMouseMove);
    canvas.addEventListener('mouseup', this._handleMouseUp);
  }

  /**
   * 设置发射点坐标
   * @param {number} x
   * @param {number} y
   */
  setLaunchPoint(x, y) {
    this._launchX = x;
    this._launchY = y;
  }

  /**
   * 注册瞄准开始回调
   * @param {function({x: number, y: number, angle: number}): void} callback
   */
  onAimStart(callback) {
    this._onAimStart = callback;
  }

  /**
   * 注册瞄准移动回调
   * @param {function({x: number, y: number, angle: number}): void} callback
   */
  onAimMove(callback) {
    this._onAimMove = callback;
  }

  /**
   * 注册瞄准结束回调
   * @param {function({x: number, y: number, angle: number}): void} callback
   */
  onAimEnd(callback) {
    this._onAimEnd = callback;
  }

  /** 启用输入 */
  enable() {
    this._enabled = true;
  }

  /** 禁用输入 */
  disable() {
    this._enabled = false;
    this._mouseDown = false;
  }

  /**
   * 根据滑动方向计算瞄准角度（度）
   * 角度从当前触摸位置指向起始触摸位置（与滑动方向相反）
   * 参考 game.js: atan2(start.y - to.y, start.x - to.x)
   * @param {number} x - 当前画布内 x 坐标
   * @param {number} y - 当前画布内 y 坐标
   * @returns {number} 角度（度）
   */
  _calcAngle(x, y) {
    const dx = this._startX - x;
    const dy = this._startY - y;
    // atan2 返回弧度，转换为度数
    const rad = Math.atan2(dy, dx);
    let deg = rad * (180 / Math.PI);
    // 将负角度转为正角度 (0-360)
    if (deg < 0) deg += 360;
    return deg;
  }

  /**
   * 从事件中获取画布内坐标
   * @param {Touch|MouseEvent} source - 触摸点或鼠标事件
   * @returns {{x: number, y: number}}
   */
  _getCanvasPos(source) {
    const rect = this._canvas.getBoundingClientRect();
    return {
      x: source.clientX - rect.left,
      y: source.clientY - rect.top
    };
  }

  /**
   * 构建回调数据
   * @param {number} x
   * @param {number} y
   * @returns {{x: number, y: number, angle: number, startX: number, startY: number}}
   */
  _buildEventData(x, y) {
    return { x, y, angle: this._calcAngle(x, y), startX: this._startX, startY: this._startY };
  }

  // --- Touch 事件处理 ---

  _onTouchStart(e) {
    e.preventDefault();
    if (!this._enabled) return;
    const pos = this._getCanvasPos(e.touches[0]);
    this._startX = pos.x;
    this._startY = pos.y;
    if (this._onAimStart) {
      this._onAimStart(this._buildEventData(pos.x, pos.y));
    }
  }

  _onTouchMove(e) {
    e.preventDefault();
    if (!this._enabled) return;
    const pos = this._getCanvasPos(e.touches[0]);
    if (this._onAimMove) {
      this._onAimMove(this._buildEventData(pos.x, pos.y));
    }
  }

  _onTouchEnd(e) {
    e.preventDefault();
    if (!this._enabled) return;
    // touchend 没有 touches，使用 changedTouches
    const pos = this._getCanvasPos(e.changedTouches[0]);
    if (this._onAimEnd) {
      this._onAimEnd(this._buildEventData(pos.x, pos.y));
    }
  }

  // --- Mouse 事件处理 ---

  _onMouseDown(e) {
    if (!this._enabled) return;
    this._mouseDown = true;
    const pos = this._getCanvasPos(e);
    this._startX = pos.x;
    this._startY = pos.y;
    if (this._onAimStart) {
      this._onAimStart(this._buildEventData(pos.x, pos.y));
    }
  }

  _onMouseMove(e) {
    if (!this._enabled || !this._mouseDown) return;
    const pos = this._getCanvasPos(e);
    if (this._onAimMove) {
      this._onAimMove(this._buildEventData(pos.x, pos.y));
    }
  }

  _onMouseUp(e) {
    if (!this._enabled || !this._mouseDown) return;
    this._mouseDown = false;
    const pos = this._getCanvasPos(e);
    if (this._onAimEnd) {
      this._onAimEnd(this._buildEventData(pos.x, pos.y));
    }
  }

  /**
   * 销毁，移除所有事件监听
   */
  destroy() {
    const c = this._canvas;
    c.removeEventListener('touchstart', this._handleTouchStart);
    c.removeEventListener('touchmove', this._handleTouchMove);
    c.removeEventListener('touchend', this._handleTouchEnd);
    c.removeEventListener('mousedown', this._handleMouseDown);
    c.removeEventListener('mousemove', this._handleMouseMove);
    c.removeEventListener('mouseup', this._handleMouseUp);
  }
}
