# 🐍 Snake Game - AI 编码代理指南

> 本文档面向 AI 编码代理，补充 `/workspace/AGENTS.md` 中的全局规范。

---

## 工具概述

**Snake Game** 是一款使用 Rust + WebAssembly 实现的贪食蛇游戏，Canvas 2D 渲染，支持键盘和触屏操作。

- **入口**: `index.html`
- **JS 逻辑**: `main.js`
- **Rust 核心**: `src/lib.rs`
- **样式**: `style.css` + Tailwind CSS CDN
- **WASM 构建产物**: `pkg/snake_game.js`, `pkg/snake_game_bg.wasm`
- **外部依赖**: `../../js/i18n.js`

---

## ⚠️ 关键注意事项

1. **修改 Rust 源码后必须重新构建 WASM 并提交产物** — `src/lib.rs` 中的任何改动（包括常量、游戏逻辑、渲染颜色）都必须执行 `wasm-pack build --target web --out-dir pkg`，并将 `pkg/snake_game.js` 和 `pkg/snake_game_bg.wasm` 一并提交到 Git。只改 Rust 不重新构建会导致前端运行旧版本 WASM。
2. **`pkg/` 中的文件是自动生成的，不要手动修改** — `snake_game.js` 由 `wasm-bindgen` 生成，手动修改会在下次 `wasm-pack build` 时被完全覆盖。如需调整 JS 层行为，应在 `main.js` 中修改。
3. **`direction / next_direction` 双缓冲机制不可简化** — `GameState` 中同时保存当前帧方向 `direction` 和用户输入的下一方向 `next_direction`，这是防止一帧内多次转向导致意外反向死亡的核心机制。简化为单方向字段会引入严重的游戏逻辑 bug。
4. **游戏常量（`GRID_WIDTH` / `GRID_HEIGHT` / `CELL_SIZE`）修改后需同步更新 JS 层** — Rust 中定义了网格尺寸，但 JS 层的 UI 布局（如 canvas 容器尺寸、触屏按钮位置）可能硬编码了相关数值。修改 Rust 常量后需检查 `index.html` 和 `style.css` 是否需要同步调整。

---

## 技术栈

| 层级 | 技术 | 用途 |
|------|------|------|
| 游戏引擎 | Rust | 核心逻辑 (移动、碰撞、食物生成) |
| WASM 编译 | `wasm-bindgen` + `wasm-pack` | Rust → 浏览器 WebAssembly |
| 渲染 | HTML5 Canvas 2D API | 游戏画面绘制 |
| 前端 UI | Tailwind CSS (CDN) | UI 布局 |
| 国际化 | 自定义 `i18n.js` | 多语言支持 |

---

## 游戏配置 (`src/lib.rs`)

```rust
const GRID_SIZE: u32 = 20;      // 单元格大小 (像素)
const GRID_WIDTH: u32 = 25;     // 网格宽度
const GRID_HEIGHT: u32 = 25;    // 网格高度
const CELL_SIZE: u32 = 20;      // 渲染单元格大小
const GAME_SPEED: u32 = 100;    // 游戏速度 (毫秒)
```

画布总尺寸: **500×500 像素**，25×25 网格。

---

## 核心功能

### 数据结构 (`src/lib.rs`)

- `Direction`: 上/下/左/右枚举
- `Position`: 蛇身坐标 `(x, y)`
- `GameState`: 完整游戏状态
  - `snake: Vec<Position>` — 头部在索引 0
  - `direction / next_direction` — 当前方向与下一帧方向 (防止一帧内多次转向)
  - `food: Position`
  - `score / game_over / paused`

### 蛇的移动与穿墙

实现 **穿墙 (wrap-around)** 机制：
```rust
Direction::Up => Position {
    y: if head.y == 0 { GRID_HEIGHT - 1 } else { head.y - 1 },
    ...
}
```
- 蛇可穿过边界从对面出现
- 死亡唯一方式: **撞到自己**

### 食物生成

使用 `js_sys::Math::random()` 循环生成坐标，检查不与蛇身重叠：
```rust
loop {
    let x = (Math::random() * GRID_WIDTH as f64) as u32;
    let y = (Math::random() * GRID_HEIGHT as f64) as u32;
    if !self.snake.iter().any(|p| p.x == x && p.y == y) {
        self.food = Position { x, y };
        break;
    }
}
```

### 方向防反逻辑

```rust
(Direction::Up, Direction::Down) => false,
(Direction::Down, Direction::Up) => false,
// ... 防止直接反向移动
```

---

## WASM 暴露接口

| 方法 | 说明 |
|------|------|
| `new(canvas)` | 构造函数，初始化 Canvas 上下文 |
| `update()` | 更新游戏状态 (移动、碰撞、吃食物) |
| `render()` | 绘制完整游戏画面 |
| `handle_key(key)` | 处理键盘输入 (方向键/WASD/空格) |
| `get_score()` | 获取当前得分 |
| `is_game_over()` | 判断游戏是否结束 |
| `is_paused()` | 判断游戏是否暂停 |
| `restart()` | 重新开始游戏 |

### Canvas 渲染细节

- 背景: 深紫色 `#1a1a2e`
- 网格线: 淡紫色 `#2a2a3e`
- 食物: 红色 `#ff6b6b`，带 15px 阴影发光
- 蛇头: 青色 `#4ecdc4`，带 10px 阴影发光
- 蛇身: **动态渐变色**，从头部到尾部逐渐变暗
- 蛇头 padding 1px，蛇身 padding 2px

---

## JS 前端逻辑 (`main.js`)

### 游戏循环

```javascript
const UPDATE_INTERVAL = 100;  // 每 100ms 更新一次游戏状态
function gameLoop(timestamp) {
    if (timestamp - lastUpdateTime >= UPDATE_INTERVAL) {
        game.update();        // WASM: 更新逻辑
        lastUpdateTime = timestamp;
    }
    game.render();            // WASM: 渲染画面
    updateUI();               // JS: 更新 DOM
    animationId = requestAnimationFrame(gameLoop);
}
```
- `update()` 固定 100ms 间隔执行 (控制速度)
- `render()` 每帧都执行 (通常 60fps)

### 输入映射

- 方向键: `ArrowUp/Down/Left/Right`
- WASD: `w/a/s/d` (大小写兼容)
- 暂停: 空格键
- 触屏按钮: HTML 中 `←↑↓→` 按钮通过 `data-key` 属性映射

### 最高分持久化

```javascript
let highScore = localStorage.getItem('snake-high-score') || 0;
```

---

## 开发注意事项

1. **Rust 随机数**: 使用 `js_sys::Math::random()` 而非 `rand` crate，简化 WASM 依赖
2. **WASM 内存管理**: `pkg/snake_game.js` 中实现 `FinalizationRegistry` 自动释放 Rust 内存
3. **游戏结束检测**: JS 层比较 `update()` 前后的 `is_game_over()` 状态，确保只触发一次
4. **方向缓冲**: `GameState` 同时保存 `direction` (当前帧) 和 `next_direction` (用户输入)
5. **UI 长度计算**: `score/10 + 3` (初始长度 3，每食物 +10 分)

---

## 构建配置

### `Cargo.toml`

```toml
[lib]
crate-type = ["cdylib"]  # 编译为 C 动态库 (WASM 兼容)

[package.metadata.wasm-pack.profile.release]
wasm-opt = false  # 禁用 wasm-opt 优化
```

### 构建命令

```bash
cd tools/snake-game
wasm-pack build --target web --out-dir pkg
```

---

## 文件速查

| 文件 | 用途 |
|------|------|
| `index.html` | 页面结构，含触屏方向按钮 |
| `main.js` | 游戏循环、输入处理、DOM UI 更新 |
| `style.css` | 游戏 UI 样式、加载动画、Toast |
| `src/lib.rs` | Rust 游戏核心：状态机、碰撞检测、渲染 |
| `Cargo.toml` | Rust 项目配置 |
| `pkg/` | wasm-pack 生成目录 (JS 胶水 + WASM 二进制) |
