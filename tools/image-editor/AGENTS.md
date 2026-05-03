# 🖼️ Image Editor - AI 编码代理指南

> 本文档面向 AI 编码代理，补充 `/workspace/AGENTS.md` 中的全局规范。

---

## 工具概述

**Image Editor** 是一款基于浏览器的在线图片编辑器，所有操作通过 HTML5 Canvas 2D API 实现，纯客户端处理，图片数据不上传服务器。

- **入口**: `index.html`
- **核心逻辑**: `main.js` (767 行)
- **样式**: `style.css` (368 行) + Tailwind CSS CDN
- **外部依赖**: `../../js/i18n.js`, Google Fonts Inter

---

## ⚠️ 关键注意事项

1. **裁剪坐标映射 `scaleX/scaleY` 是精度核心，修改后必须测试** — 所有裁剪交互基于 DOM 坐标，最终应用时必须通过 `canvas.width / getBoundingClientRect().width` 映射回真实像素。任何对该比例计算的改动都会直接导致裁剪位置偏移或尺寸错误。
2. **历史栈存储 base64 dataURL，不要轻易提高上限** — 每一步历史都是完整的 PNG base64 字符串，20 步上限已是大图场景下的内存安全线。若提高上限，需在低内存设备（如移动端）上验证是否会导致浏览器崩溃。
3. **所有函数暴露在全局命名空间，新增函数命名时注意避免冲突** — `main.js` 中约 40+ 个全局函数，命名时需检查是否与已有函数、浏览器内置 API 或同一页面可能加载的其他脚本冲突。
4. **`originalImage` 和 `currentImage` 的状态同步必须成对维护** — `originalImage` 用于"重置"功能，`currentImage` 用于当前编辑。若在某处只更新了其中一个，会导致"重置"后图片不正确或编辑基于错误状态。

---

## 功能模块

| 模块 | 说明 |
|------|------|
| 图片输入 | 文件上传、拖拽上传、剪贴板粘贴 (Ctrl+V) |
| 基础变换 | 左旋 90°、右旋 90°、水平翻转、垂直翻转 |
| 裁剪系统 | 自由绘制、8 方向手柄、固定比例 (1:1/4:3/16:9) |
| 调整大小 | 手动输入宽高、保持比例联动、应用重采样 |
| 历史管理 | 操作栈上限 20 步、撤销 (Undo) |
| 输出 | 下载 PNG (带时间戳)、复制到剪贴板 |
| 国际化 | 简体中文 / 英文 |

---

## 关键技术细节

### 状态管理 (`main.js` 全局变量)

```javascript
let originalImage = null;   // 原始图片对象
let currentImage = null;    // 当前图片对象
let history = [];           // 历史栈 (dataURL 字符串)
let historyIndex = -1;
let isCropMode = false;
let cropRect = { x, y, width, height };
let cropRatio = null;       // 裁剪比例约束
```

### 显示尺寸 vs 实际像素映射 (裁剪核心)

```javascript
const scaleX = canvasEl.width / canvasEl.getBoundingClientRect().width;
const actualX = cropRect.x * scaleX;
const actualY = cropRect.y * scaleY;
```
Canvas CSS 显示尺寸通常小于实际像素尺寸，裁剪交互基于 DOM 坐标，应用时必须映射回真实像素。

### 裁剪系统事件流

1. **进入裁剪模式**: `toggleCropMode()` → 显示 `#cropOverlayContainer`
2. **绘制阶段**: `mousedown` → `mousemove` (强制比例约束) → `mouseup`
3. **移动阶段**: `.crop-selection` 上 `mousedown` → 计算 `dx, dy`
4. **调整大小阶段**: 8 个手柄各自绑定，单边调整时以中心对称补偿保持比例

### 触摸支持

- TouchEvent 转换为模拟 MouseEvent
- `passive: false` + `e.preventDefault()` 防止页面滚动干扰

### 历史栈实现

```javascript
history = history.slice(0, historyIndex + 1);
history.push(canvas.toDataURL());
historyIndex++;
if (history.length > 20) { history.shift(); historyIndex--; }
```

---

## 开发注意事项

1. **图片尺寸限制**: `displayImage()` 限制最大边长 2000px，防止内存占用过大
2. **无 Redo 功能**: 仅支持 Undo，撤销后新操作丢弃旧分支
3. **PNG 强制输出**: 下载和剪贴板始终输出 PNG，不支持保留原始格式
4. **全局命名空间**: `main.js` 中所有函数均为全局变量
5. **裁剪遮罩架构**: 4 个遮罩块 (上/下/左/右) + 1 选择框 + 8 手柄

---

## 文件速查

| 文件 | 用途 |
|------|------|
| `index.html` | 页面结构，含裁剪覆盖层 DOM |
| `main.js` | Canvas 操作、裁剪交互、历史管理、IO |
| `style.css` | 玻璃态面板、裁剪遮罩、手柄样式、动画 |
