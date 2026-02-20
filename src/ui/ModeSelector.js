/**
 * ModeSelector - 模式选择界面
 * 管理模式选择 overlay 的显示/隐藏和选择回调
 */
export class ModeSelector {
  /**
   * @param {HTMLElement} container - #mode-selector overlay 元素
   */
  constructor(container) {
    this.container = container;
    this._callback = null;

    // 绑定模式按钮点击事件
    const buttons = this.container.querySelectorAll('.mode-btn');
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = Number(btn.dataset.mode);
        if (this._callback) {
          this._callback(mode);
        }
      });
    });
  }

  /** 显示模式选择界面 */
  show() {
    this.container.style.display = 'flex';
  }

  /** 隐藏模式选择界面 */
  hide() {
    this.container.style.display = 'none';
  }

  /**
   * 注册模式选择回调
   * @param {function(number): void} callback - 接收选中的模式编号 (1 或 2)
   */
  onSelect(callback) {
    this._callback = callback;
  }
}
