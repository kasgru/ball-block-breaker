import { GameState, GameMode, BALL_SPEED, BALL_RADIUS, BALL_COLOR, LAUNCH_INTERVAL, GRID_COLS, GRID_GAP, MIN_SWIPE_LENGTH, FIXED_TIMESTEP, TOP_PADDING_ROWS } from './constants.js';
import { Ball } from './entities/Ball.js';
import { Renderer } from './systems/Renderer.js';
import { InputHandler } from './systems/InputHandler.js';
import { BoardManager } from './systems/BoardManager.js';
import { clampAngle, calculate as calculateGuideLine } from './systems/GuideLine.js';
import {
  checkBallItemCollision,
  stepBallPhysics
} from './systems/Physics.js';

/**
 * Game - 游戏主控
 * 管理游戏状态机、游戏循环、发射逻辑、碰撞处理和回合管理
 */
export class Game {
  /**
   * @param {HTMLCanvasElement} canvas - 游戏画布
   * @param {number} mode - 游戏模式 (GameMode.CLASSIC | GameMode.ENHANCED)
   */
  constructor(canvas, mode) {
    this.canvas = canvas;
    this.mode = mode;

    // Calculate block size from canvas width
    this.blockSize = (canvas.width / (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1) - GRID_GAP * (GRID_COLS + 1)) / GRID_COLS;

    // Board dimensions (logical pixels)
    this.boardWidth = canvas.width / (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    this.boardHeight = canvas.height / (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

    // Calculate max rows based on board height
    this.maxRows = Math.floor(this.boardHeight / (this.blockSize + GRID_GAP));

    // Create subsystems
    this.renderer = new Renderer(canvas);
    this.inputHandler = new InputHandler(canvas);
    this.boardManager = new BoardManager(GRID_COLS, this.maxRows, this.blockSize);

    // Game state
    this.state = GameState.AIMING;
    this.round = 1;
    this.ballCount = 1;
    this.pendingBalls = 0;
    this.balls = [];

    // Launch state
    this.launchAngle = 90;
    this.launchTimer = 0;
    this.launchIndex = 0;
    this.launchX = this.boardWidth / 2;
    this.launchY = this.boardHeight - BALL_RADIUS;

    // Aiming state
    this.aimAngle = 90;
    this.guideLinePath = null;

    // User swipe line state
    this._swipeStartX = 0;
    this._swipeStartY = 0;
    this._swipeCurrentX = 0;
    this._swipeCurrentY = 0;
    this._isSwiping = false;

    // Speed acceleration state
    this._runningElapsed = 0;
    this._speedMultiplier = 1;

    // Fixed-timestep accumulator
    this._accumulator = 0;

    // Slide-down animation state
    this._slideStartTime = 0;
    this._slideDuration = 200;
    this._slideProgress = 0;

    // Set up input callbacks
    this._setupInput();
  }

  /**
   * Set up input handler callbacks for aiming and launching
   */
  _setupInput() {
      this.inputHandler.setLaunchPoint(this.launchX, this.launchY);

      this.inputHandler.onAimStart((data) => {
        if (this.state !== GameState.AIMING) return;
        this._swipeStartX = data.startX;
        this._swipeStartY = data.startY;
        this._swipeCurrentX = data.x;
        this._swipeCurrentY = data.y;
        this._isSwiping = true;
        this.aimAngle = clampAngle(data.angle);
        // Don't show guide line yet until swipe is long enough
        this.guideLinePath = null;
      });

      this.inputHandler.onAimMove((data) => {
        if (this.state !== GameState.AIMING) return;
        this._swipeCurrentX = data.x;
        this._swipeCurrentY = data.y;
        this.aimAngle = clampAngle(data.angle);

        // Only show guide line when swipe is long enough
        const dx = this._swipeCurrentX - this._swipeStartX;
        const dy = this._swipeCurrentY - this._swipeStartY;
        const swipeLen = Math.sqrt(dx * dx + dy * dy);
        if (swipeLen > MIN_SWIPE_LENGTH) {
          this._updateGuideLine();
        } else {
          this.guideLinePath = null;
        }
      });

      this.inputHandler.onAimEnd((data) => {
        if (this.state !== GameState.AIMING) return;
        this.aimAngle = clampAngle(data.angle);

        // Check swipe length - cancel if too short
        const dx = data.x - this._swipeStartX;
        const dy = data.y - this._swipeStartY;
        const swipeLen = Math.sqrt(dx * dx + dy * dy);

        // Reset swipe state
        this._isSwiping = false;
        this._swipeStartX = 0;
        this._swipeStartY = 0;
        this._swipeCurrentX = 0;
        this._swipeCurrentY = 0;
        this.guideLinePath = null;

        if (swipeLen > MIN_SWIPE_LENGTH) {
          this._startLaunch();
        }
      });
    }


  /**
   * Update the guide line path based on current aim angle
   */
  _updateGuideLine() {
    this.guideLinePath = calculateGuideLine(
      this.launchX,
      this.launchY,
      this.aimAngle,
      this.boardManager.getBlocks(),
      this.boardWidth,
      this.boardHeight
    );
  }

  /**
   * Transition from AIMING to LAUNCHING state
   */
  _startLaunch() {
    this.launchAngle = this.aimAngle;
    this.launchTimer = 0;
    this.launchIndex = 0;
    this.balls = [];
    this.guideLinePath = null;
    this.state = GameState.LAUNCHING;
    this._runningElapsed = 0;
    this._speedMultiplier = 1;
    this._accumulator = 0;
    this.inputHandler.disable();
  }

  /**
   * Initialize and start the game
   */
  start() {
    this.boardManager.generateRow(this.round, this.mode);
    this.inputHandler.setLaunchPoint(this.launchX, this.launchY);
    this.inputHandler.enable();
  }

  /**
   * Main update loop - called every frame
   * Uses fixed-timestep accumulator so physics runs at consistent speed
   * regardless of device refresh rate (60Hz, 120Hz, etc.)
   * @param {number} deltaTime - time since last frame in milliseconds
   */
  update(deltaTime) {
    switch (this.state) {
      case GameState.AIMING:
        // Input handles aiming, nothing to update
        break;

      case GameState.LAUNCHING:
      case GameState.RUNNING:
        this._accumulator += deltaTime;
        while (this._accumulator >= FIXED_TIMESTEP) {
          this._fixedUpdate(FIXED_TIMESTEP);
          this._accumulator -= FIXED_TIMESTEP;
        }
        break;

      case GameState.ROUND_END:
        this.nextRound();
        break;

      case GameState.SLIDING_DOWN:
        this._updateSlideDown();
        break;

      case GameState.GAME_OVER:
        // Nothing to update, waiting for restart
        break;

      default:
        break;
    }
  }

  /**
   * Fixed-timestep update - runs at consistent rate (60 ticks/sec)
   * @param {number} dt - fixed timestep in milliseconds
   */
  _fixedUpdate(dt) {
    if (this.state === GameState.LAUNCHING) {
      this._updateLaunching(dt);
    } else if (this.state === GameState.RUNNING) {
      this._updateRunning(dt);
    }
  }

  /**
   * Update launching state - launch balls at intervals
   * @param {number} deltaTime
   */
  _updateLaunching(deltaTime) {
    this.launchTimer += deltaTime;

    // Track elapsed time for speed acceleration (starts from launch)
    this._runningElapsed += deltaTime;
    this._updateSpeedMultiplier();

    while (this.launchTimer >= LAUNCH_INTERVAL && this.launchIndex < this.ballCount) {
      this._launchOneBall();
      this.launchTimer -= LAUNCH_INTERVAL;
      this.launchIndex++;
    }

    // Update balls with speed multiplier (sub-stepped internally)
    this._stepPhysics();

    // All balls launched → transition to RUNNING
    if (this.launchIndex >= this.ballCount) {
      this.state = GameState.RUNNING;
    }
  }

  /**
   * Launch a single ball with the current launch angle
   */
  _launchOneBall() {
    const rad = this.launchAngle * Math.PI / 180;
    const ball = new Ball(this.launchX, this.launchY);
    ball.vx = -BALL_SPEED * Math.cos(rad);
    ball.vy = -BALL_SPEED * Math.sin(rad);
    this.balls.push(ball);
  }

  /**
   * Update running state - move balls, check collisions, check round end
   * @param {number} deltaTime
   */
  _updateRunning(deltaTime) {
    // Track elapsed time for speed acceleration
    this._runningElapsed += deltaTime;
    this._updateSpeedMultiplier();

    // Update balls with speed multiplier (sub-stepped internally)
    this._stepPhysics();

    // Check if all balls are inactive → round end
    const allInactive = this.balls.length > 0 && this.balls.every(ball => !ball.active);
    if (allInactive) {
      this.state = GameState.ROUND_END;
    }
  }

  /**
   * Run physics with speed multiplier.
   * Uses continuous collision detection via Collision.findFirstHit
   * (same function as GuideLine) for exact consistency.
   */
  _stepPhysics() {
    const steps = this._speedMultiplier;
    const blocks = this.boardManager.getBlocks();
    const items = this.boardManager.getItems();

    for (let i = 0; i < steps; i++) {
      for (const ball of this.balls) {
        if (!ball.active) continue;

        // Continuous collision: cast ray from ball position, move + bounce
        const hitBlocks = stepBallPhysics(
          ball, BALL_SPEED, blocks, this.boardWidth, this.boardHeight
        );

        // Damage hit blocks
        for (const { block } of hitBlocks) {
          if (block.destroyed) continue;
          if (ball._lastHitBlock === block) continue;
          ball._lastHitBlock = block;

          const destroyed = block.hit();
          if (destroyed) {
            this.renderer.playBlockDestroyAnimation(block);
            this.boardManager.removeBlock(block);
          }
        }

        if (hitBlocks.length === 0) {
          ball._lastHitBlock = null;
        }

        // Check ball vs items (still uses AABB overlap — items don't need precision)
        for (let j = items.length - 1; j >= 0; j--) {
          const item = items[j];
          if (checkBallItemCollision(ball, item)) {
            if (!item._triggeredBy) item._triggeredBy = new Set();
            if (!item._triggeredBy.has(ball)) {
              item._triggeredBy.add(ball);
              item.onCollect(this);
            }
            if (item.shouldRemove()) {
              items.splice(j, 1);
            }
          } else {
            if (item._triggeredBy) item._triggeredBy.delete(ball);
          }
        }
      }
    }
  }

  /**
   * Update speed multiplier based on elapsed time since launch
   */
  _updateSpeedMultiplier() {
    if (this._runningElapsed > 7000) {
      this._speedMultiplier = 8;
    } else if (this._runningElapsed > 5000) {
      this._speedMultiplier = 4;
    } else if (this._runningElapsed > 3000) {
      this._speedMultiplier = 2;
    } else {
      this._speedMultiplier = 1;
    }
  }

  /**
   * Proceed to the next round:
   * - Add pending balls to ball count
   * - Move all blocks/items down
   * - Generate new row
   * - Check game over
   */
  nextRound() {
    // Add pending balls from collected BallItems
    this.ballCount += this.pendingBalls;
    this.pendingBalls = 0;

    // Advance round first so new row gets the correct count
    this.round++;

    // Generate new row one row above its final position so it slides in with everything else
    this.boardManager.generateRow(this.round, this.mode, TOP_PADDING_ROWS - 1);

    // Start slide-down animation
    this._slideStartTime = performance.now();
    this._slideDuration = 200;
    this.state = GameState.SLIDING_DOWN;
  }

  /**
   * Set DOM elements for the game over UI overlay
   * @param {HTMLElement} overlay - The game over overlay container
   * @param {HTMLElement} scoreEl - Element to display the final score/round
   * @param {HTMLElement} restartBtn - Button to restart the game
   */
  /**
   * Update slide-down animation
   */
  _updateSlideDown() {
    const elapsed = performance.now() - this._slideStartTime;
    const t = Math.min(elapsed / this._slideDuration, 1);
    this._slideProgress = t;

    if (t >= 1) {
      // Animation complete — snap blocks/items to their final positions
      this._slideProgress = 0;
      this.boardManager.moveAllDown();

      if (this.boardManager.checkGameOver()) {
        this.gameOver();
        return;
      }

      this.state = GameState.AIMING;
      this.balls = [];
      this._speedMultiplier = 1;
      this.inputHandler.enable();
    }
  }

  setGameOverUI(overlay, scoreEl, restartBtn) {
    this.gameOverOverlay = overlay;
    this.gameOverScoreEl = scoreEl;
    this.gameOverRestartBtn = restartBtn;

    if (restartBtn) {
      restartBtn.addEventListener('click', () => {
        this.restart();
      });
    }
  }

  /**
   * Handle game over state - show game over UI
   */
  gameOver() {
    this.state = GameState.GAME_OVER;

    if (this.gameOverScoreEl) {
      this.gameOverScoreEl.textContent = `第 ${this.round} 轮`;
    }
    if (this.gameOverOverlay) {
      this.gameOverOverlay.style.display = 'flex';
    }
  }


  /**
   * Restart the game
   */
  restart() {
    this.state = GameState.AIMING;
    this.round = 1;
    this.ballCount = 1;
    this.pendingBalls = 0;
    this.balls = [];
    this.launchAngle = 90;
    this.launchTimer = 0;
    this.launchIndex = 0;
    this.aimAngle = 90;
    this.guideLinePath = null;

    // Hide game over overlay
    if (this.gameOverOverlay) {
      this.gameOverOverlay.style.display = 'none';
    }

    // Reset board
    this.boardManager = new BoardManager(GRID_COLS, this.maxRows, this.blockSize);

    // Re-start
    this.start();
  }

  /**
   * Called by BallItem.onCollect to add a pending ball for next round
   */
  addPendingBall() {
    this.pendingBalls++;
  }

  /**
   * Called by LineClearItem.onCollect to clear a row
   * @param {number} gridY
   */
  clearRow(gridY) {
    const destroyed = this.boardManager.clearRow(gridY);
    for (const block of destroyed) {
      this.renderer.playBlockDestroyAnimation(block);
    }
    // Play horizontal line sweep animation
    this.renderer.playLineSweepAnimation('horizontal', gridY, this.blockSize, this.boardWidth);
  }

  /**
   * Called by LineClearItem.onCollect to clear a column
   * @param {number} gridX
   */
  clearColumn(gridX) {
    const destroyed = this.boardManager.clearColumn(gridX);
    for (const block of destroyed) {
      this.renderer.playBlockDestroyAnimation(block);
    }
    // Play vertical line sweep animation
    this.renderer.playLineSweepAnimation('vertical', gridX, this.blockSize, this.boardHeight);
  }

  /**
   * Main render loop - called every frame
   */
  render() {
    // Clear canvas
    this.renderer.clear();

    // Calculate slide offset for SLIDING_DOWN state
    const slideOffset = this.state === GameState.SLIDING_DOWN
      ? this._slideProgress * (this.blockSize + GRID_GAP)
      : 0;

    // Draw all blocks (with slide offset if animating)
    for (const block of this.boardManager.getBlocks()) {
      this.renderer.drawBlock(block, null, slideOffset);
    }

    // Draw all items (with slide offset if animating)
    for (const item of this.boardManager.getItems()) {
      this.renderer.drawItem(item, slideOffset);
    }

    // Draw user swipe line when aiming
    if (this.state === GameState.AIMING && this._isSwiping) {
      this.renderer.drawUserLine(this._swipeStartX, this._swipeStartY, this._swipeCurrentX, this._swipeCurrentY);
    }

    // Draw guide line when aiming
    if (this.state === GameState.AIMING && this.guideLinePath) {
      this.renderer.drawGuideLine(this.guideLinePath);
    }

    // Draw all balls
    for (const ball of this.balls) {
      if (ball.active) {
        this.renderer.drawBall(ball);
      }
    }

    // Draw HUD
    this.renderer.drawHUD(this.ballCount);

    // Draw speed indicator when accelerated
    this.renderer.drawSpeedIndicator(this._speedMultiplier);

    // Draw animations
    this.renderer.updateAnimations();

    // Draw game over overlay
    if (this.state === GameState.GAME_OVER) {
      this.renderer.drawGameOver(this.round);
    }
  }
}
