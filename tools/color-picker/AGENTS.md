# 🎨 Color Picker - AI 编码代理指南

> 本文档面向 AI 编码代理，补充 `/workspace/AGENTS.md` 中的全局规范。

---

## 工具概述

**Color Picker** 是一款面向科研人员的颜色选择器工具，支持颜色格式转换、科研配色方案库、色彩和谐生成、以及多平台代码导出。

- **入口**: `index.html`
- **核心逻辑**: `main.js` (831 行)
- **样式**: `style.css` (307 行) + Tailwind CSS CDN
- **外部依赖**: `../../js/i18n.js`, Google Fonts Inter

---

## ⚠️ 关键注意事项

1. **配色方案的 `nameKey` 必须在 `locales` 中有对应翻译键** — `scientificPalettes` 中每种配色使用 `nameKey` 指向 `js/locales/zh-CN.json` 和 `js/locales/en.json` 中的键，新增配色时必须同步添加双语翻译，否则名称显示为空。
2. **`updateAllFromRGB` 的 `skip` 参数不可省略** — 该参数用于防止 HEX/RGB/HSL/CMYK 四个输入框之间的循环触发事件。若遗漏 `skip`，会导致输入一个值后所有输入框相互覆盖、页面卡死。
3. **导出代码生成器强依赖 `scientificPalettes` 数据结构** — 修改配色数据格式（如增减字段、改变嵌套层级）时，必须同步更新 `generateMatplotlibCode` / `generateLatexCode` / `generateRCode` / `generatePythonCode` 四个生成函数。
4. **`localStorage` 颜色历史键名为 `saved-colors`** — 若有其他脚本或工具使用相同键名会互相覆盖，修改键名需考虑用户已有数据的迁移或丢失。

---

## 功能模块

| 模块 | 说明 |
|------|------|
| 颜色选择 | 原生 `<input type="color">` + HEX/RGB/HSL/CMYK 同步输入 |
| 随机颜色 | 一键生成随机 RGB |
| 颜色保存 | `localStorage` 持久化，最多 20 个 |
| 科研配色库 | 4 大类 22 种方案（期刊/色盲友好/连续色阶/发散色阶） |
| 色彩和谐 | 6 种模式：互补/三色/分裂互补/四色/类似/单色 |
| 代码导出 | Matplotlib / LaTeX / R / Python |
| 国际化 | 简体中文 / 英文 |

---

## 关键技术细节

### 颜色转换算法 (`main.js` 750-831 行)

- `rgbToHex`, `rgbToHsl`, `hslToRgb`, `rgbToCmyk` 标准实现
- **除零保护**: `rgbToCmyk` 中 `(c - k) / (1 - k) || 0`
- **对比度计算**: `luminance = (0.299*r + 0.587*g + 0.114*b) / 255`

### 状态同步枢纽

```javascript
updateAllFromRGB(r, g, b, skip)
```
- `skip` 参数防止输入框循环触发
- 同步更新预览、所有输入框、和谐色、导出代码

### 色彩和谐算法

全部基于 HSL 色相偏移：
- 互补色: `h + 180`
- 三色: `h + 120`, `h + 240`
- 单色系: 明度限制在 10%-95%

### Rich Dropdown

自定义下拉菜单（非原生 `<select>`）：
- 下拉项内含颜色预览条
- 动画展开/收起
- 点击外部自动关闭

---

## 数据与国际化

- `scientificPalettes` 硬编码 22 种配色
- 每种配色使用 `nameKey` 指向翻译键，非硬编码名称
- 切换语言后触发 `i18n:updated` 事件，重绘配色列表和导出代码

---

## 开发注意事项

1. **输入校验**: `handleHexInput` 使用 `/^#[0-9A-Fa-f]{6}$/` 严格校验
2. **剪贴板降级**: `copyValue` 使用 `async/await` + `try/catch`
3. **内存管理**: 历史栈上限 20 步，超限 `shift()`
4. **UI 细节**: 毛玻璃效果、按钮 hover 上浮、toast 滑入滑出
5. **移动端适配**: `@media (max-width: 640px)` 隐藏语言切换文字

---

## 文件速查

| 文件 | 用途 |
|------|------|
| `index.html` | 页面结构，含 4 列网格布局 |
| `main.js` | 颜色科学计算、状态管理、代码生成 |
| `style.css` | 毛玻璃、动画、自定义组件样式 |
