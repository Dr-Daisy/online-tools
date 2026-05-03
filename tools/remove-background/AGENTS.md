# 🖼️ Remove Background - AI 编码代理指南

> 本文档面向 AI 编码代理，补充 `/workspace/AGENTS.md` 中的全局规范。

---

## 工具概述

**Remove Background** 是一款纯前端图片背景去除工具，所有图像处理在浏览器本地完成，零上传，支持剪贴板原生操作。

- **入口**: `index.html`
- **核心逻辑**: `main.js` (482 行)
- **样式**: `style.css` (262 行) + Tailwind CSS CDN
- **外部依赖**: `../../js/i18n.js`, Google Fonts Inter

---

## ⚠️ 关键注意事项

1. **`processImage` 是同步像素循环，大图片会阻塞主线程 UI** — 该函数遍历整张图片的每个像素进行 RGB 距离计算，2000×2000 图片需要处理 400 万个像素。若用户反馈卡顿，**不要试图通过增加复杂度来优化算法**，而应优先考虑 Web Worker 或分块处理方案。
2. **`originalImageData` 是核心状态，修改前必须确保已正确初始化** — 所有处理（包括取色后自动触发）都依赖 `originalImageData`。若在图片加载完成前调用 `processImage`，或对 `originalImageData` 进行了写操作（它是引用类型），会导致后续处理基于损坏数据。
3. **取色器的坐标映射逻辑和裁剪工具一致，改动需考虑跨工具同步** — `remove-background` 和 `image-editor` 都使用了 `getBoundingClientRect()` 计算 CSS 显示尺寸与 Canvas 实际像素的比例。若修改此逻辑，应检查两个工具是否保持一致。
4. **`isProcessing` 锁必须成对获取和释放** — `processImage` 开头设置 `isProcessing = true`，结束（包括错误路径）必须重置为 `false`。任何提前 return 而未重置锁的情况都会导致后续操作被永久阻塞。

---

## 功能模块

| 模块 | 说明 |
|------|------|
| 图片输入 | 文件上传、拖拽上传、剪贴板粘贴 (Ctrl+V / 主动读取) |
| 三种去除模式 | 白色背景 / 指定颜色 / 自动检测 (四角采样) |
| 交互式取色 | 直接在原始图片上点击取色 |
| 边缘羽化 | 基于颜色距离的线性 alpha 渐变，抗锯齿 |
| 反转选择 | 保留背景、去除主体 |
| 输出 | 下载 PNG、复制到剪贴板 |
| 国际化 | 简体中文 / 英文 |

---

## 关键技术细节

### 核心算法: `processImage()`

基于 RGB 欧几里得颜色距离的像素级操作：

```javascript
const distance = Math.sqrt(
    Math.pow(r - targetR, 2) + 
    Math.pow(g - targetG, 2) + 
    Math.pow(b - targetB, 2)
);

let isMatch = distance <= tolerance;
if (invert) isMatch = !isMatch;

if (isMatch) {
    if (feather && distance > tolerance * 0.5) {
        // 羽化边缘：线性插值 alpha
        const alpha = (distance - tolerance*0.5) / (tolerance*0.5) * 255;
        data[i+3] = alpha;
    } else {
        data[i+3] = 0; // 完全透明
    }
}
```

**时间复杂度**: O(n)，单线程同步处理。

**羽化逻辑**:
- `distance <= 0.5 * tolerance`: 完全透明 (alpha=0)
- `0.5*tolerance < distance <= tolerance`: 线性过渡
- `distance > tolerance`: 完全不透明 (alpha=255)

### 自动背景检测

采样四角像素取平均值推断背景色：
```javascript
const corners = [
    0,                                          // 左上
    (width - 1) * 4,                            // 右上
    (height - 1) * width * 4,                   // 左下
    (height - 1) * width * 4 + (width - 1) * 4  // 右下
];
```

### 交互式取色器

1. 进入取色模式，画布添加 `crosshair` 光标和脉冲动画
2. `mousemove` 实时更新跟随鼠标的圆形颜色预览器
3. `click` 获取实际像素颜色，计算 CSS 显示尺寸与实际 Canvas 的缩放比例
4. 自动切换模式为 `color` 并触发重新处理
5. `ESC` 键取消取色模式

### 三种输入方式

1. **`handleGlobalPaste`**: 监听 `document` 的 `paste` 事件
2. **`pasteFromClipboard`**: `navigator.clipboard.read()` 主动读取 (权限更严格)
3. **`setupDragDrop`**: 两个容器绑定 `dragover`/`dragleave`/`drop`

---

## 开发注意事项

1. **主线程阻塞**: `processImage` 是同步循环，大图可能阻塞 UI，可考虑 Web Worker
2. **颜色空间局限**: 使用 RGB 欧氏距离，可考虑 LAB 空间改进
3. **无撤销/历史**: 每次调整参数都会重新处理
4. **性能保护**: 图片尺寸限制在 2000px
5. **处理锁**: `isProcessing` 标志防止并发

---

## 文件速查

| 文件 | 用途 |
|------|------|
| `index.html` | 页面结构，双栏对比布局 (原始图 vs 结果图) |
| `main.js` | Canvas 像素处理、取色器、三种输入方式 |
| `style.css` | 棋盘格背景、颜色选择器美化、取色预览器 |
