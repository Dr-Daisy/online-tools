# 🧰 工具箱 - AI 编码代理项目指南

> 本文档面向 AI 编码代理。若你是人类开发者，请参考 `README.md`。

---

## 🛠️ 工具与环境使用声明

> **本项目的 Python 包管理统一使用 `uv`。AI 编码代理在完成任务时，可以自由使用、安装、配置任何需要的工具、依赖或运行时，不受任何限制。**

### 关于 `uv` 的强制要求

- **Python 依赖管理必须使用 `uv`** — 不要直接使用 `pip`、`pipenv`、`poetry` 或 `conda`。所有 Python 包的安装、锁定、同步操作都通过 `uv` 完成：
  ```bash
  # 安装新依赖
  uv add <package-name>
  
  # 安装开发依赖
  uv add --dev <package-name>
  
  # 同步锁定文件
  uv lock
  
  # 安装所有依赖（含锁定版本）
  uv sync
  
  # 运行脚本/命令
  uv run <command>
  ```
- **`uv.lock` 由 `uv` 自动生成**，永远不要手动编辑。修改 `pyproject.toml` 后必须运行 `uv lock` 重新生成。
- 如果环境中没有 `uv`，请先安装：`curl -LsSf https://astral.sh/uv/install.sh | sh`

### 关于工具使用的自由权限

**AI 编码代理在编写代码、测试验证、调试排查的过程中，可以使用和安装任何需要的工具、库、CLI 或运行时，不受任何限制。** 包括但不限于：

- Node.js / npm 包（如 Playwright、Puppeteer、jest、eslint 等）
- Python 包（通过 `uv add` 安装）
- 系统工具（如 `imagemagick`、`ffmpeg` CLI、`jq` 等）
- 浏览器驱动、测试框架、代码格式化工具、静态分析工具
- 任何有助于提高代码质量、测试覆盖率或开发效率的工具

**唯一的限制**：不要执行任何 Git 变更操作（如 `git commit`、`git push`、`git reset`、`git rebase`、`git merge`、`git tag` 等）。如有需要，请向用户请示并获得明确授权。

---

## ⚠️ 关键注意事项

> **以下事项涉及项目完整性和安全性，修改前必须逐一确认。**

1. **永远不要手动编辑 `uv.lock`** — 它是 `uv` 工具自动生成的锁定文件。如需变更 Python 依赖，请修改 `pyproject.toml` 后运行 `uv lock` 或 `uv sync` 重新生成。
2. **修改 `tools/` 目录结构后必须运行 `node scripts/scan-tools.js`** — 添加、删除或重命名工具目录后，`tools.json` 不会自动更新，必须通过该脚本重新扫描注册。
3. **修改 Rust 源码后必须重新构建 WASM** — `tools/snake-game/src/` 和 `tools/video-editor/wasm/src/` 下的 Rust 代码修改后，必须执行对应的 `wasm-pack build` 命令，并提交生成的 `.wasm` 和 `.js` 文件到 Git。
4. **i18n 文本必须双语同步** — 新增或修改翻译键时，必须同时更新 `js/locales/zh-CN.json` 和 `js/locales/en.json`，否则会导致某一语言下显示 fallback 文本或缺失。
5. **生产部署是纯静态站点** — 本项目部署到 GitHub Pages，没有任何后端运行时。不要引入需要服务器端支持的 API、数据库或会话机制。
6. **不要手动修改自动生成目录** — `pkg/`、`wasm-pkg/`、`ffmpeg/` 中的文件主要由 `wasm-pack` 或预编译二进制提供，手动修改会在下次构建时被覆盖。
7. **所有工具页面必须保留 `../../js/i18n.js` 引用** — 删除或遗漏该引用会导致工具页面丧失国际化能力和语言切换器。

---

## 项目概述

本项目是一个基于 **GitHub Pages** 部署的静态工具集合网站（"工具箱"）。
主入口为 `index.html`，通过 `tools.json` 配置自动发现和渲染各个子工具的导航卡片。
网站支持智能搜索、标签筛选、响应式布局，以及简体中文/英文双语国际化（i18n）。

**注意**：尽管项目本质是纯静态前端站点，仓库内附带了一个轻量级的 Flask 开发服务器（`app.py`），仅用于本地预览和开发调试。生产部署无需 Python 运行时。

---

## 技术栈

| 层级 | 技术 |
|------|------|
| 主站前端 | 原生 HTML5 + CSS3 + JavaScript（ES6+，无框架） |
| 样式方案 | 主站使用 `css/style.css`（CSS 变量驱动）；部分工具页面使用 **Tailwind CSS CDN** |
| 国际化 | 自研 `js/i18n.js` 模块，基于 `fetch` 加载 JSON 翻译文件 |
| 开发服务器 | Python 3.12 + Flask 3.x（`app.py`） |
| Python 包管理 | `uv`（`pyproject.toml` + `uv.lock`），同时保留 `requirements.txt` 作为兼容 |
| 部分高级工具 | Rust + `wasm-bindgen` → WebAssembly（如贪食蛇、视频编辑器核心） |
| 多媒体处理 | FFmpeg WASM（视频编辑器）、Pyodide（Python IDE）、Canvas API（图片编辑器） |

---

## 项目结构

```
/workspace/
├── index.html              # 主站入口（工具导航页）
├── tools.json              # 工具注册表（核心配置文件）
├── app.py                  # Flask 本地开发服务器
├── pyproject.toml          # Python 项目元数据（Flask 依赖）
├── requirements.txt        # 兼容 pip 的依赖列表
├── uv.lock                 # uv 锁定文件
├── .python-version         # Python 版本：3.12
├── .gitignore              # 忽略规则（Python / Node / IDE / OS）
│
├── css/
│   └── style.css           # 主站全局样式（CSS 变量 + 响应式）
│
├── js/
│   ├── i18n.js             # 国际化模块：自动检测语言、localStorage 记忆、手动切换
│   ├── main.js             # 主站逻辑：加载 tools.json、搜索防抖、标签筛选、卡片渲染
│   └── locales/
│       ├── zh-CN.json      # 简体中文翻译
│       └── en.json         # 英文翻译
│
├── scripts/
│   └── scan-tools.js       # Node.js 脚本：自动扫描 tools/ 目录并更新 tools.json
│
└── tools/                  # 各子工具目录，每个工具独立一个文件夹
    ├── color-picker/
    ├── github-hosts/
    ├── image-editor/
    ├── python-ide/
    ├── remove-background/
    ├── snake-game/         # 内含 Rust/WASM 构建产物
    └── video-editor/       # 内含 FFmpeg WASM + Rust/WASM 构建产物
```

每个工具目录的标准结构：
- `index.html`：工具页面入口
- `style.css` / `main.js`：工具私有样式和脚本（可选，可内联）
- 工具页面统一引用 `../../js/i18n.js` 实现国际化，并通过 `../../index.html` 返回首页

---

## 构建与运行

### 本地开发（推荐方式）

使用 Flask 开发服务器（支持 `send_from_directory` 提供所有静态文件）：

```bash
# 确保 Python 3.12+ 可用（uv 会自动使用 .python-version 指定的版本）
uv run python app.py
# 访问 http://127.0.0.1:8101
```

或使用任意静态文件服务器：

```bash
uv run python -m http.server 8000
npx serve .
```

### 端口使用规范（重要）

| 场景 | 端口 | 说明 |
|------|------|------|
| **用户自行 debug** | `8101` | 当人类用户需要亲自在浏览器中查看、调试、验证页面时，使用 `uv run python app.py` 启动 Flask 服务器，访问 `http://127.0.0.1:8101`。 |
| **AI 自动化测试** | `80` | 当 AI 编码代理执行 Playwright/Puppeteer 自动化浏览器测试时，**请使用 80 端口**（如 `uv run python -m http.server 80` 或 `npx serve . -l 80`）。这确保测试环境与生产部署的默认 HTTP 端口一致，避免跨端口问题。 |

> **AI 编码代理注意**：你在编写和运行自动化测试脚本时，所有测试 URL（如 `page.goto(...)`）必须使用 `http://127.0.0.1:80/` 前缀，而非 `8101`。`8101` 仅用于用户手动调试场景。

### 更新 tools.json（添加新工具后必须执行）

```bash
node scripts/scan-tools.js
```

脚本行为：
- 扫描 `tools/` 下的所有子目录
- 保留已有工具在 `tools.json` 中的配置不变
- 对新目录自动从 `index.html` 提取 `<title>` 和 `<meta name="description">` 或第一个 `<p>` 标签
- 自动猜测图标（emoji）和标签
- 按名称排序后重写 `tools.json`

### Rust/WASM 工具构建（仅当修改了 Rust 源码时）

以 `tools/snake-game/` 为例：

```bash
cd tools/snake-game
wasm-pack build --target web --out-dir pkg
```

以 `tools/video-editor/wasm/` 为例：

```bash
cd tools/video-editor/wasm
wasm-pack build --target web --out-dir ../wasm-pkg
```

> 当前仓库已将构建产物（`.wasm`、`.js`）提交到 Git，常规前端修改无需重新编译 Rust。

### 生产部署

本项目设计为 **GitHub Pages 静态站点**：
1. 将代码推送到 GitHub 仓库
2. 在仓库 Settings → Pages 中选择对应分支（如 `main`）
3. GitHub Pages 自动部署，通常 1–2 分钟生效

无需构建步骤、无需服务器端运行时。

---

## 代码组织与模块划分

### 主站（首页）

- **`index.html`**：纯语义化 HTML，所有可翻译文本使用 `data-i18n` / `data-i18n-placeholder` / `data-i18n-html` 属性标记
- **`js/main.js`**：
  - 全局 `state` 对象管理工具列表、搜索词、激活标签
  - `loadTools()` 通过 `fetch('tools.json')` 加载数据
  - `filterTools()` 组合标签筛选 + 关键词搜索（匹配 name / description / tags）
  - `render()` 驱动标签栏、工具卡片网格、统计信息
  - 使用 `escapeHtml()` 进行基本的 DOM textContent 防 XSS 处理
- **`js/i18n.js`**：
  - IIFE 模块，暴露全局 `I18N` 对象
  - 自动检测浏览器语言（`navigator.language`），回退 `zh-CN`
  - 偏好语言保存到 `localStorage`，支持手动切换
  - 翻译文件路径通过运行时探测 `i18n.js` 的 `script.src` 推导，兼容子路径部署

### 子工具页面

每个工具是一个独立的微型应用，遵循以下约定：
- 引用 `../../js/i18n.js` 接入国际化系统
- 在 `<title>` 或元素上使用 `data-i18n` 属性
- 提供返回首页链接 `<a href="../../index.html">`
- 样式可独立（`style.css`）或复用主站 `../../css/style.css`

### 各子工具详细指南

每个子工具目录下均包含独立的 `AGENTS.md`，提供该工具的详细技术细节和开发注意事项：

| 工具 | 路径 |
|------|------|
| 🎨 Color Picker | [`tools/color-picker/AGENTS.md`](tools/color-picker/AGENTS.md) |
| 🐙 GitHub Hosts | [`tools/github-hosts/AGENTS.md`](tools/github-hosts/AGENTS.md) |
| 🖼️ Image Editor | [`tools/image-editor/AGENTS.md`](tools/image-editor/AGENTS.md) |
| 🐍 Python IDE | [`tools/python-ide/AGENTS.md`](tools/python-ide/AGENTS.md) |
| 🖼️ Remove Background | [`tools/remove-background/AGENTS.md`](tools/remove-background/AGENTS.md) |
| 🐍 Snake Game | [`tools/snake-game/AGENTS.md`](tools/snake-game/AGENTS.md) |
| 🎬 Video Editor | [`tools/video-editor/AGENTS.md`](tools/video-editor/AGENTS.md) |

> 若需修改某个具体工具，请先阅读其对应的 `AGENTS.md` 以了解该工具的技术栈、关键逻辑和注意事项。

### 工具注册表（`tools.json`）

每个工具条目格式：

```json
{
  "id": "tool-name",
  "name": "显示名称",
  "description": "简短描述（建议 ≤50 字）",
  "icon": "🔧",
  "path": "tools/tool-name/index.html",
  "tags": ["标签1", "标签2"],
  "date": "2026-03-05"
}
```

**规范**：
- `id` 使用小写连字符（kebab-case）
- `path` 为相对根目录的相对路径
- `tags` 用于首页分类筛选，同时也被 i18n 模块尝试翻译（`tags.标签名`）

---

## 开发规范

### 添加新工具的标准流程

1. 在 `tools/` 下新建目录，目录名即工具 `id`
2. 创建 `tools/<id>/index.html`，页面结构参考现有工具
3. 运行 `node scripts/scan-tools.js` 自动注册到 `tools.json`
4. 如需翻译，在 `js/locales/zh-CN.json` 和 `js/locales/en.json` 中添加对应键（命名空间建议用工具 `id`）
5. 本地用 `uv run python app.py` 预览，确认首页卡片、工具页面、国际化均正常
6. 提交代码并推送到 GitHub

### CSS 规范

- 主站使用 CSS 变量（`--primary-color` 等）集中管理主题色
- 响应式断点：`768px`（平板）、`480px`（手机）
- 工具卡片使用 CSS Grid 布局（`auto-fill, minmax(300px, 1fr)`）
- 工具页面若使用 Tailwind，通过 CDN 引入（`<script src="https://cdn.tailwindcss.com"></script>`）

### JavaScript 规范

- 主站使用原生 ES6+（`async/await`、`fetch`、箭头函数、模板字符串）
- 不使用 jQuery、React、Vue 等框架
- 事件监听使用 `addEventListener`
- 搜索输入使用防抖（debounce，150ms）
- 全局状态集中在 `state` 对象，避免隐式依赖

---

## AI 编码代理编程流程

> **以下流程为强制性规范。任何代码修改（包括 bug 修复、功能新增、重构）必须完整执行所有阶段，不得跳过。**

---

### 阶段一：需求分析与计划

在编写任何代码之前，必须完成以下步骤：

1. **明确修改范围** — 确定修改涉及主站（`index.html`、`js/main.js`、`css/style.css`）还是某个/某些具体工具目录。
2. **阅读对应 AGENTS.md** — 必须通读根文档 `AGENTS.md` 和所有涉及的子工具 `AGENTS.md`（如 `tools/python-ide/AGENTS.md`），确认关键注意事项。
3. **识别受影响文件** — 列出所有需要修改、新增或删除的文件，评估是否涉及：
   - i18n 翻译文件（`js/locales/*.json`）
   - Rust/WASM 源码（需重新构建）
   - `tools.json` 注册表（需运行 `scan-tools.js`）
   - 自动生成目录（`pkg/`、`wasm-pkg/`、`ffmpeg/`）
4. **制定修改方案** — 在脑中或草稿中明确：新增哪些文件、拆分哪些函数、如何解耦、测试策略是什么。不要直接开始写代码。

---

### 阶段二：编写规范

#### 2.1 多文件拆分原则

- **单一文件行数上限**：JS 文件不超过 **800 行**，CSS 不超过 **600 行**。超过上限的必须按功能拆分为多个文件。
- **工具目录推荐结构**：
  ```
  tools/<id>/
  ├── index.html          # 页面结构
  ├── main.js             # 入口：初始化、事件绑定、状态管理
  ├── utils.js            # 纯工具函数（颜色转换、坐标计算、格式化等）
  ├── handlers.js         # 事件处理函数（click、drag、paste 等）
  ├── render.js           # DOM 渲染函数（可选，UI 复杂时拆分）
  └── style.css           # 样式
  ```
- **禁止在已有大文件中追加无关逻辑**：若某文件已接近行数上限，新增功能必须创建新文件，通过 `<script src="...">` 或 `import` 引入。
- **已有工具的大文件逐步拆分**：修改 `python-ide/python-ide.js`（3000+ 行）或 `video-editor/app.js`（4000+ 行）时，每新增一个功能模块，优先将其提取到新文件，而非继续膨胀原文件。

#### 2.2 功能解耦原则

- **纯计算函数必须独立于 DOM**：如颜色转换、坐标映射、数学计算等，不得直接读取或修改 DOM 元素。
- **状态管理独立于渲染**：修改状态后应触发渲染，但渲染函数不应直接修改状态（除非状态就是渲染目标本身）。
- **事件处理只做分发**：事件监听器函数应尽量简短，将业务逻辑下沉到命名良好的独立函数中。
- **i18n 文本禁止硬编码**：所有用户可见的自然语言文本必须通过 `data-i18n` 属性或 `I18N.t()` 获取。新增文本时，必须同步在 `js/locales/zh-CN.json` 和 `js/locales/en.json` 中添加键值对。
- **禁止新增全局变量污染**：新增代码必须使用以下方式之一避免全局污染：
  - IIFE（立即执行函数）封装
  - ES Module（`type="module"`）
  - 挂载到已有命名空间（如 `window.MyTool = {}`）
  - 修改前 grep 检查是否已存在同名标识符

#### 2.3 代码质量要求

- **所有函数必须有注释**：至少使用 JSDoc 风格说明函数用途、参数类型/含义、返回值。
- **魔法数字提取为常量**：如 `const MAX_HISTORY = 20;`、`const GRID_WIDTH = 25;`。
- **异步操作必须有错误处理**：所有 `fetch`、`await`、Promise 都必须有 `try/catch` 或 `.catch()`，且错误需以用户可感知的方式反馈（如 toast 提示）。
- **保持原有代码风格**：缩进、引号、分号、命名规范（camelCase 函数、kebab-case ID）必须与周围代码一致。
- **禁止引入新框架或构建工具**：项目使用原生 HTML/CSS/JS，不要引入 webpack、vite、react、vue、jquery 等依赖。

---

### 阶段三：本地手动验证

代码编写完成后、进入自动化测试之前，必须先进行手动验证：

1. **启动开发服务器**：`uv run python app.py`（确保 Flask 在 `127.0.0.1:8101` 运行）。
2. **功能验证**：在浏览器中手动操作修改的功能，确认基本逻辑正确。
3. **控制台检查**：打开 DevTools Console，确认无 JS 错误、无 WASM 加载失败、无 404 资源。
4. **i18n 验证**：切换 zh-CN / en 两种语言，确认新增文本均已翻译且显示正常。
5. **附属脚本执行**：
   - 涉及工具目录变更 → 运行 `node scripts/scan-tools.js`
   - 涉及 Rust 源码变更 → 运行对应目录的 `wasm-pack build`

---

### 阶段四：自动化浏览器测试（强制）

**本阶段为强制性流程，不得跳过。** 使用 Playwright 或 Puppeteer 编写并执行测试脚本。

#### 4.1 测试环境准备

```bash
# 安装 Playwright（如尚未安装）
npm install -D @playwright/test
npx playwright install chromium

# 确保开发服务器在后台运行（AI 测试使用 80 端口）
uv run python -m http.server 80 &
```

#### 4.2 测试脚本规范

每个被修改的工具必须有一个对应的测试文件：`tests/<tool-name>.spec.js`（新增）或在已有测试文件中追加用例。

测试脚本模板：

```javascript
// tests/color-picker.spec.js
const { test, expect } = require('@playwright/test');

const VIEWPORTS = [
  { name: 'desktop', width: 1920, height: 1080 },
  { name: 'laptop', width: 1366, height: 768 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 375, height: 667 },
];

for (const vp of VIEWPORTS) {
  test.describe(`Color Picker @ ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('palette selection and export', async ({ page }) => {
      await page.goto('http://127.0.0.1:80/tools/color-picker/');
      
      // 1. 点击配色方案
      await page.click('[data-testid="palette-nature"]');
      
      // 2. 选择导出格式
      await page.click('[data-testid="export-matplotlib"]');
      
      // 3. 断言导出代码内容
      const code = await page.inputValue('[data-testid="export-code"]');
      expect(code).toContain('plt.rcParams');
      
      // 4. 截图保存关键状态
      await page.screenshot({
        path: `tests/screenshots/color-picker-${vp.name}-export.png`,
        fullPage: true
      });
    });
  });
}
```

#### 4.3 测试覆盖要求

| 测试类型 | 要求 |
|---------|------|
| **功能测试** | 模拟用户完整操作流程（点击、输入、拖拽、粘贴、键盘事件）。覆盖正常路径和至少一条异常路径（如无效输入、空状态）。 |
| **视觉回归** | 每个测试用例至少对 **关键状态** 截一张图（如操作前、操作后、错误提示时）。 |
| **交互录屏** | 涉及连续交互的流程（如裁剪拖拽、游戏操作、视频时间线编辑）必须录制视频。 |
| **多分辨率** | 必须在以下 4 种视口下执行全部测试：`1920×1080`（桌面）、`1366×768`（笔记本）、`768×1024`（平板竖屏）、`375×667`（手机）。 |
| **国际化** | 在 zh-CN 和 en 两种语言下分别截图对比，确认布局不因文本长度变化而崩坏。 |
| **回归测试** | 修改现有功能时，必须对**受影响的所有功能**重新执行测试，确保未破坏原有行为。 |

#### 4.4 截图与录制输出规范

- **截图目录**：`tests/screenshots/<tool-name>/<viewport>/<test-case>.png`
- **录制目录**：`tests/recordings/<tool-name>/<test-case>.webm`
- **命名规则**：`<tool-name>-<viewport>-<action-description>.png`
- **提交要求**：截图和录制文件**不提交到 Git**（已在 `.gitignore` 中忽略），但必须在测试报告中列出路径供人工审查。

#### 4.5 测试执行与结果审查

```bash
# 执行测试并生成报告
npx playwright test --reporter=html

# 查看 HTML 报告
npx playwright show-report
```

- **全部测试通过**是进入阶段五的必要条件。
- **任何测试失败**必须修复代码后重新执行，禁止在已知失败的情况下进入下一阶段。
- **截图审查**：人工（或 AI 自审）检查所有截图，确认视觉符合预期，无错位、截断、颜色异常。

---

### 阶段五：提交前检查清单

在确认所有修改完成并准备结束任务前，必须逐项勾选以下清单：

- [ ] **代码层面**：所有新增/修改函数有 JSDoc 注释，无魔法数字，无全局变量污染，异步操作有错误处理。
- [ ] **文件层面**：未超过单一文件行数上限，大文件已按功能拆分。
- [ ] **i18n 层面**：新增/修改的用户可见文本已在 `js/locales/zh-CN.json` 和 `js/locales/en.json` 中同步更新。
- [ ] **构建层面**：涉及 Rust/WASM 的改动已重新构建并验证浏览器加载正常；涉及工具目录变更的已运行 `node scripts/scan-tools.js`。
- [ ] **测试层面**：所有 Playwright 测试通过（包括多分辨率、双语、回归测试）。
- [ ] **视觉层面**：所有关键状态截图已审查，交互录屏已审查，无视觉回归。
- [ ] **兼容性层面**：在 Chrome/Edge 和 Firefox 中至少手动验证一次（Safari 可选但推荐）。
- [ ] **安全层面**：未引入 XSS 风险（用户输入已转义或过滤），未引入新的后端依赖。

> **只有以上所有项均勾选通过，才能向用户报告任务完成。**

---

## 测试规范

### 测试环境隔离

- **测试目录**：所有测试产物必须存放在 `/workspace/tests/` 目录下。
- **Git 隔离**：`.gitignore` 已包含 `tests/`，测试文件**不得提交到版本控制**，确保生产代码与测试环境完全隔离。
- **根目录禁止放置测试文件**：`playwright.config.js`、`package.json`、`node_modules/`、`test-results/`、`playwright-report/` 等测试相关文件**禁止出现在项目根目录**。所有 npm/Playwright 配置应置于 `tests/` 内或按需临时创建、事后清理。

### 测试目录结构

```
/workspace/tests/
├── bug-analysis/               # Bug 分析报告（按工具分子目录）
│   ├── homepage-bugs-v2.md
│   ├── color-picker-bugs-v2.md
│   ├── github-hosts-bugs-v2.md
│   ├── remove-background-bugs-v2.md
│   ├── image-editor-bugs-v2.md
│   ├── snake-game-bugs-v2.md
│   ├── homepage/               # 对应工具的截图证据
│   ├── color-picker/
│   ├── github-hosts/
│   ├── remove-background/
│   ├── image-editor/
│   └── snake-game/
└── [其他临时测试脚本/配置]    # 按需创建，任务结束后清理
```

### 测试产物管理

| 产物类型 | 存放位置 | 保留策略 |
|---------|---------|---------|
| Bug 分析报告（`*-bugs-v2.md`） | `tests/bug-analysis/` | 长期保留，作为质量基线 |
| 截图证据（PNG） | `tests/bug-analysis/<tool-name>/` | 与对应报告一同保留 |
| Playwright spec 脚本 | `tests/` 内临时存放 | 任务结束后清理，禁止留在根目录 |
| Playwright HTML 报告 | `tests/playwright-report/` | 临时查看，事后删除 |
| Playwright trace/test-results | `tests/test-results/` | 临时调试，事后删除 |
| 视频录制（webm） | `tests/recordings/` | 按需保留，通常事后删除 |

### Bug 分析流程规范

当需要对工具进行深度 Bug 分析时：

1. **每个工具分配独立子 agent** — 并行执行，避免相互干扰。
2. **宁缺毋滥原则** — 不强制每个 agent 必须找出固定数量 bug；若未发现，应进行代码深度审计而非编造。
3. **报告格式** — 每个 bug 必须包含：
   - 严重程度评级（Critical / High / Medium）
   - 精确复现步骤
   - 问题源码片段
   - 从真实用户视角的影响说明
4. **测试脚本规范** — 使用 Playwright 时：
   - 测试 URL 必须使用 `http://127.0.0.1:80/`
   - 静态服务器使用 `python3 -m http.server 80`
   - 多分辨率覆盖：`1920×1080`、`1366×768`、`768×1024`、`375×667`
5. **事后清理** — Bug 分析任务结束后，agent 必须自行清理临时测试脚本、spec 文件和 HTML 报告，仅保留最终分析报告及配套截图。

### 回归测试策略

验证变更正确性的方式：
1. **本地手动测试**：启动 `uv run python app.py`，在浏览器中验证
2. **自动化测试**：在 `tests/` 目录下编写 Playwright 脚本，覆盖修改的功能路径
3. **功能检查清单**：
   - 首页工具卡片是否正常渲染
   - 搜索和标签筛选是否工作
   - 语言切换器是否正确切换并持久化到 localStorage
   - 新工具页面是否能正确加载 i18n 翻译
   - 移动端响应式布局是否正常
4. **Rust 工具变更**：重新执行 `wasm-pack build`，在浏览器控制台检查 WASM 加载和运行

---

## 安全注意事项

- **XSS 防护**：`js/main.js` 中的 `escapeHtml()` 对动态文本进行了基本的 HTML 实体转义；`i18n.js` 中支持 `data-i18n-html="true"` 插入原始 HTML，需谨慎使用
- **Flask 开发服务器**：`app.py` 设置了 `X-Content-Type-Options: nosniff` 和 `X-Frame-Options: DENY`；**不设置 COEP**，以避免外部 CDN 资源（如 Tailwind CSS、Pyodide、FFmpeg WASM）被阻塞
- **内容安全**：部分工具（视频编辑器、Python IDE）加载大量第三方 WASM/JS 资源，生产环境部署到 GitHub Pages 时依赖 GitHub 的默认安全策略
- **隐私**：图片去背景、视频编辑等工具强调"本地处理"，数据不上传服务器

---

## 关键文件速查

| 文件 | 用途 |
|------|------|
| `tools.json` | 工具注册表，首页据此渲染卡片 |
| `js/main.js` | 首页搜索、筛选、渲染核心逻辑 |
| `js/i18n.js` | 国际化模块，所有页面共用 |
| `scripts/scan-tools.js` | 扫描目录自动更新 `tools.json` |
| `app.py` | Flask 本地开发服务器 |
| `pyproject.toml` | Python 项目配置（依赖 Flask） |
| `uv.lock` | uv 锁定文件，不要手动编辑 |

---

## 环境要求

- **本地开发**：Python 3.12+，可选 Node.js（用于运行 `scan-tools.js`）
- **浏览器兼容性**：Chrome/Edge 80+、Firefox 75+、Safari 13.1+；不支持 IE11
- **Rust 开发**（可选）：`wasm-pack`、Rust toolchain
