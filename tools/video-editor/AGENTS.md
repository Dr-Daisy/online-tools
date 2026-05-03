# 🎬 Video Editor - AI 编码代理指南

> 本文档面向 AI 编码代理，补充 `/workspace/AGENTS.md` 中的全局规范。

---

## 工具概述

**Video Editor** 是一款浏览器端运行的专业级视频编辑器，设计灵感来源于 Kdenlive。支持多轨道非线性编辑、帧精确预览、以及通过 FFmpeg WASM 导出多种格式。

- **入口**: `index.html` (833 行)
- **主应用逻辑**: `app.js` (4,434 行)
- **预览引擎**: `preview-engine.js` (909 行)
- **Rust WASM 核心**: `wasm/src/lib.rs`, `wasm/src/timeline.rs`, `wasm/src/preview.rs`
- **样式**: `style.css` (2,539 行) + Tailwind CSS CDN
- **FFmpeg WASM**: `ffmpeg/` 目录
- **外部依赖**: `../../js/i18n.js`

---

## ⚠️ 关键注意事项

1. **修改 `wasm/src/` 下的 Rust 源码后必须重新构建 WASM 并提交产物** — 任何 Rust 代码改动（时间线算法、Clip 结构、预览逻辑）都必须执行 `wasm-pack build --target web --out-dir ../wasm-pkg`，并将 `wasm-pkg/` 中的 `.js` 和 `.wasm` 文件提交到 Git。
2. **`wasm-pkg/` 和 `ffmpeg/` 中的文件大部分是自动生成/预编译的，不要手动修改** — `video_editor_core.js`、`.wasm` 由 `wasm-pack` 生成；`ffmpeg/` 目录包含预编译的 FFmpeg WASM 二进制。手动修改会在下次更新时被覆盖，且可能导致版本不一致。
3. **`app.js` 4000+ 行全局作用域代码，新增变量/函数时务必检查命名冲突** — 当前所有状态和函数都暴露在全局作用域，命名前需 grep 确认不与现有标识符冲突，避免覆盖关键状态（如 `state`、`previewEngine`、`ffmpeg`）。
4. **Effects Panel 是纯 UI 占位，未实际接入 FFmpeg filter graph** — 界面上的淡入淡出、模糊、黑白等效果按钮只有 DOM 结构和样式，没有实际的滤镜处理逻辑。在接入 FFmpeg filter graph 前，不要向用户承诺这些效果可用。
5. **导出系统的分段预处理策略内存消耗巨大** — 每个可见段都会生成临时 MP4 文件存储在 FFmpeg WASM 的虚拟内存文件系统中。长视频或高分辨率素材可能导致浏览器内存耗尽（OOM）。优化导出流程时需谨慎评估内存占用。
6. **轨道硬编码为 4 条，修改轨道结构需同步改动多处** — `tracks` 数组在 `app.js` 中硬编码为 V1/V2/A1/A2，Rust 端的 `timeline.rs` 也隐含了轨道数量和类型约束。新增或删除轨道时，JS 和 Rust 两端必须同步修改，否则会导致合成层计算错误。

---

## 技术栈

### 前端层
| 技术 | 说明 |
|------|------|
| 原生 ES6+ 模块化 JS | `type="module"`，无 React/Vue |
| Tailwind CSS CDN | UI 框架 |
| SVG 图标内联 | 手写 SVG，无图标库 |

### 核心计算层 (WASM)
| 技术 | 说明 |
|------|------|
| Rust | 时间线数据结构与时序计算 |
| `wasm-bindgen` | Rust ↔ JS 互操作 |
| `serde + serde_json` | JSON 序列化传递复杂数据 |
| `web-sys` | DOM Canvas 等 Web API |

### 视频处理层
| 技术 | 说明 |
|------|------|
| FFmpeg WASM (`@ffmpeg/core@0.12.6`) | 浏览器内完整 FFmpeg |
| Web Worker (`814.ffmpeg.js`) | FFmpeg 独立线程运行 |

---

## 功能模块

| 模块 | 说明 |
|------|------|
| 多轨道编辑 | 2 视频轨 (V1/V2) + 2 音频轨 (A1/A2) |
| 素材库 | 视频/音频素材管理，拖拽到时间线 |
| 帧精确预览 | Canvas + WASM 计算引擎 |
| 智能吸附 | 片段起止时间 + 播放头位置自动吸附 |
| 碰撞检测 | 同一轨道时间重叠检测，红色脉冲提示 |
| 多选/框选 | `SelectionBox` 实现多选 |
| 片段操作 | 拖拽移动、resize 入点出点、分割、复制粘贴 |
| 专业导出 | 多种视频/音频格式 |
| 国际化 | 简体中文 / 英文 |

---

## 关键技术细节

### 应用状态 (`app.js`)

```javascript
const state = {
    previewEngine: null,
    ffmpeg: null,
    clips: [],
    selectedClips: new Set(),
    tracks: [
        { id: 'video1', type: 'video', name: 'V1', ... },
        { id: 'video2', type: 'video', name: 'V2', ... },
        { id: 'audio1', type: 'audio', name: 'A1', ... },
        { id: 'audio2', type: 'audio', name: 'A2', ... }
    ],
    zoom: 50,
    pixelsPerSecond: 50,
    history: [],       // 撤销/重做历史栈
    historyIndex: -1,
    maxHistory: 50,
    clipboard: [],
    // ...
};
```

### 预览引擎 (`preview-engine.js`)

**核心机制**:
- **Composition Layers**: WASM 计算当前时间点所有可见片段
- **视频元素池**: `Map<clipId, HTMLVideoElement>`，通过 `URL.createObjectURL` 加载
- **图层缓存**: `_layersCache` 减少 WASM 调用频率 (1ms 阈值)
- **帧边界对齐**: `snap_to_frame()` 确保时间值对齐到帧

**播放循环** (`renderLoop`):
1. 计算 `deltaTime` (performance.now)
2. 更新 `currentTime`
3. 调用 WASM `getCompositionLayers(time)`
4. 找到最上层活动视频 (V1 优先于 V2)
5. 同步视频元素 `currentTime`
6. Canvas `drawImage()` 渲染
7. 同步音频播放

### Rust WASM 核心

#### `lib.rs` — 主入口

暴露 `VideoEditorEngine`：
- `add_clip` / `remove_clip` / `update_clip`
- `move_clip` / `resize_clip` / `split_clip`
- `get_composition_layers` — 核心：计算合成层
- `calculate_source_time` — 全局时间 → 源视频时间
- `render_frame` — 准备 Canvas (实际绘制在 JS 端)

#### `timeline.rs` — Clip 结构

```rust
pub struct Clip {
    pub id: u32,
    pub clip_type: String,    // "video" | "audio"
    pub track: String,        // "video1" | "video2" | "audio1" | "audio2"
    pub start_time: f64,
    pub end_time: f64,
    pub src_start: f64,
    pub src_end: f64,
    pub duration: f64,
    pub volume: f64,
    pub speed: f64,
    pub locked: bool,
    pub muted: bool,
    pub transform: Option<VideoTransform>,
}
```

**核心算法**:
- `split_clip`: 时间点分割，重新计算 `src_start` / `src_end`
- `get_composition_layers`: 遍历 clip，筛选时间交集，按 `z_index` 排序
- `calculate_source_time`: `source_time = src_start + (global_time - start_time) * speed`

### 导出系统 (`app.js`)

**分段预处理 + 拼接策略**:

1. **`computeVisibleSegments`**: 按轨道优先级计算可见区间，合并连续同片段
2. **`PREPROCESS_VIDEO`**: 每个可见段独立调用 FFmpeg 编码为临时 MP4
   - 使用 `-vf scale=...:force_original_aspect_ratio=decrease,pad=...` 统一分辨率
3. **`PREPROCESS_AUDIO`**: 提取并重编码，计算 `delayMs` 用于混音对齐
4. **`ENCODE`**: concat demuxer 拼接视频段，`amix` filter 混合多轨音频

**支持格式**:

| 类型 | 格式 | 视频编码 | 音频编码 |
|------|------|----------|----------|
| 视频 | MP4 (H.264) | libx264 | AAC |
| 视频 | MP4 (HEVC) | libx265 | AAC |
| 视频 | WebM (VP9) | libvpx-vp9 | Opus |
| 视频 | MOV (ProRes) | prores_ks | PCM |
| 视频 | GIF | gif | - |
| 音频 | MP3 | - | libmp3lame |
| 音频 | AAC | - | aac |
| 音频 | FLAC | - | flac |
| 音频 | WAV | - | pcm_s16le |

**进度追踪**: `ExportProgressTracker` 管理 6 个阶段，主进度条 + 子进度条双层级。

---

## 开发注意事项

1. **硬编码 4 轨道**: `video1/video2/audio1/audio2`，不支持动态添加/删除
2. **大文件内存限制**: 上传视频先整体读入 FFmpeg WASM 内存
3. **滤镜效果未实现**: Effects Panel 中的淡入淡出/模糊/黑白等只是 UI 占位
4. **项目文件持久化不完整**: `saveProject()` 只导出 JSON 元数据，不含文件引用
5. **CSS 全部手写**: 2,539 行纯手写 CSS，无构建依赖
6. **单元测试**: `timeline.rs` 包含 `test_add_clip`, `test_split_clip` 等
7. **FFmpeg 日志解析**: 正则 `frame=\s*(\d+)` 和 `time=(\d+):(\d+):(\d+\.?\d*)` 实时反推进度

---

## 构建配置

### `wasm/Cargo.toml`

```toml
[lib]
crate-type = ["cdylib"]

[profile.release]
opt-level = 3
lto = true  # WASM 体积和性能优化
```

### 构建命令

```bash
cd tools/video-editor/wasm
wasm-pack build --target web --out-dir ../wasm-pkg
```

---

## 文件速查

| 文件 | 用途 |
|------|------|
| `index.html` | SPA 入口，加载所有依赖 |
| `app.js` | 主逻辑：状态管理、时间线交互、导出系统 |
| `preview-engine.js` | Canvas 预览引擎，JS ↔ WASM 桥梁 |
| `style.css` | 完整样式表 (2,539 行) |
| `wasm/src/lib.rs` | WASM 主库/JS绑定 |
| `wasm/src/timeline.rs` | 时间线核心数据结构 |
| `wasm/src/preview.rs` | 预览渲染辅助函数 |
| `wasm-pkg/` | wasm-pack 编译输出 |
| `ffmpeg/` | FFmpeg WASM 运行时 |
