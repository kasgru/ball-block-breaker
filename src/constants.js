/**
 * 游戏状态枚举
 */
export const GameState = {
  MODE_SELECT: 'MODE_SELECT',
  AIMING: 'AIMING',
  LAUNCHING: 'LAUNCHING',
  RUNNING: 'RUNNING',
  ROUND_END: 'ROUND_END',
  SLIDING_DOWN: 'SLIDING_DOWN',
  GAME_OVER: 'GAME_OVER'
};

/**
 * 游戏模式枚举
 */
export const GameMode = {
  CLASSIC: 1,    // 模式一：仅 BallItem
  ENHANCED: 2    // 模式二：BallItem + LineClearItem
};

/**
 * 颜色表 - 18个基准色（RGB数组），来自色指定.txt
 */
export const COLOR_TABLE = [
  [248, 180, 43],  // 000
  [196, 188, 54],  // 005
  [131, 197, 68],  // 010
  [184, 160, 40],  // 015
  [236, 123, 12],  // 020
  [232, 85, 56],   // 025
  [227, 46, 100],  // 030
  [211, 40, 118],  // 035
  [195, 34, 135],  // 040
  [169, 48, 143],  // 045
  [143, 62, 151],  // 050
  [83, 90, 170],   // 055
  [22, 117, 189],  // 060
  [16, 109, 180],  // 065
  [10, 101, 171],  // 070
  [5, 127, 156],   // 075
  [0, 153, 141],   // 080
  [0, 142, 127]    // 085
];

/**
 * 游戏配置常量
 */
export const GRID_COLS = 7;           // 网格列数
export const BALL_RADIUS = 8;         // 球半径
export const BALL_COLOR = '#fff';     // 球颜色
export const BALL_SPEED = 20;         // 球速度（每帧像素）
export const BLOCK_CORNER_RADIUS = 4; // 方块圆角半径
export const GRID_GAP = 2;           // 网格间距
export const LAUNCH_INTERVAL = 80;    // 发射间隔（毫秒）
export const MIN_ANGLE = 15;          // 最小瞄准角度
export const MAX_ANGLE = 165;         // 最大瞄准角度
export const BLOCK_DOUBLE_CHANCE = 0.35;  // 方块数字翻倍概率
// export const BALL_ITEM_CHANCE = 0.15;     // 加球道具生成概率
export const LINE_CLEAR_ITEM_CHANCE = 0.3; // 整行消除道具生成概率
export const BLOCK_SPAWN_CHANCE = 0.55;   // 每格生成方块概率
export const BG_COLOR = '#232323';        // 背景色
export const HEADER_BG_COLOR = '#2a2a2a'; // 头部背景色
export const ITEM_SIZE_RATIO = 0.55;      // 道具尺寸相对方块的比例
export const TOP_PADDING_ROWS = 1;        // 顶部留空行数
export const MIN_SWIPE_LENGTH = 15;       // 最小滑动长度（低于此值取消发射）
export const MAX_GAME_WIDTH = 500;        // 游戏最大宽度（像素）
export const FIXED_TIMESTEP = 1000 / 60;  // 固定物理步长（毫秒），锁定60fps逻辑

