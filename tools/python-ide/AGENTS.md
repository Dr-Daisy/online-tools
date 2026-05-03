# 🐍 Python IDE - AI 编码代理指南

> 本文档面向 AI 编码代理，补充 `/workspace/AGENTS.md` 中的全局规范。

---

## 工具概述

**Python IDE** 是一款浏览器端 Python 集成开发环境，基于 Pyodide (WebAssembly 编译的 CPython) 在本地执行 Python 代码。

- **入口**: `index.html`
- **核心逻辑**: `python-ide.js` (3,056 行)
- **智能提示**: `enhanced-hint.js` (504 行，未完全接入)
- **样式**: `python-ide.css` (501 行) + Tailwind CSS CDN
- **外部依赖**: Pyodide v0.25.0, CodeMirror 5, JSZip, `../../js/i18n.js`

---

## ⚠️ 关键注意事项

1. **`installPackage` 存在代码注入风险，用户输入绝不可直接拼接到 Python 代码** — 当前实现将 `packageSpec` 直接字符串拼接到 `micropip.install('${packageSpec}')` 中。若用户输入包含单引号，会导致 Python 语法错误或恶意代码执行。修复时必须使用参数化传递或严格的输入过滤。
2. **`enhanced-hint.js` 是未接入的备用引擎，不要依赖它** — `PythonHintProvider` 类虽已实现动态运行时自省和缓存，但 `python-ide.js` 中没有任何代码实例化或调用它。当前生效的补全逻辑仍是静态硬编码的 `getPythonHints`。不要误以为修改 `enhanced-hint.js` 会影响实际补全行为。
3. **Pyodide 初始化是异步的，所有操作必须等待 `loadPyodide` 完成** — 页面加载后立即执行 Python 代码会报错。`python-ide.js` 中有初始化状态管理，新增任何依赖 Pyodide 的功能时，必须确保在 `pyodide` 对象就绪后才调用。
4. **Notebook Cell 移动会全量重建 CodeMirror 实例，注意内存和焦点管理** — `moveCell` 函数中销毁并重建所有 Cell 的编辑器，若频繁移动 Cell 可能导致内存泄漏或焦点丢失。新增 Cell 操作功能时需考虑这一限制。
5. **虚拟文件系统的 `parent` 指针必须双向维护** — 文件树节点通过 `parent` 指针维护父子关系，移动或删除节点时若遗漏更新 `parent`，会导致文件树遍历崩溃或路径解析错误。

---

## 功能模块

| 模块 | 说明 |
|------|------|
| Python 运行 | Pyodide WASM 运行时，本地执行 |
| 双模式编辑器 | IDE 模式 (文件树+标签页) / Notebook 模式 (Cell 执行) |
| 虚拟文件系统 | 内存树形文件系统，支持拖拽、上传、下载 |
| 包管理器 | `micropip` 安装 PyPI 包，支持清华镜像 |
| 图表渲染 | 拦截 `matplotlib.pyplot.show()`，嵌入 Base64 PNG |
| 代码智能提示 | 静态预定义 + 动态运行时自省 (双引擎) |
| 项目持久化 | `.json` 项目 / `.py` 单文件 / `.ipynb` / `.zip` |
| 国际化 | 简体中文 / 英文 |
| 移动端适配 | 长按模拟右键菜单、触摸事件 |

---

## 关键技术细节

### Pyodide 初始化 (`python-ide.js:90-162`)

```javascript
pyodide = await loadPyodide({
    stdout: (text) => appendOutput(text, 'stdout'),
    stderr: (text) => appendOutput(text, 'stderr')
});
```

### Matplotlib 浏览器化改造 (`python-ide.js:102-148`)

通过 Python monkey-patch 拦截 `plt.show`：
```python
def show_plot(*args, **kwargs):
    buf = io.BytesIO()
    plt.savefig(buf, format='png', bbox_inches='tight', dpi=100)
    buf.seek(0)
    img_base64 = base64.b64encode(buf.read()).decode('utf-8')
    plt.close()
    html = f'<img src="data:image/png;base64,{img_base64}" ... />'
    _display_plot(html)
plt.show = show_plot
```

### 双引擎自动补全

**引擎 A: 静态预定义** (`python-ide.js:206-574`)
- 硬编码 Python 关键字、内置异常、常用模块、NumPy/Pandas/Matplotlib API
- `functionDocs` 静态维护文档
- `functionSignatures` 实现参数提示

**引擎 B: 动态运行时自省** (`enhanced-hint.js`)
- `PythonHintProvider` 类通过 `pyodide.runPythonAsync` 执行 `dir()`/`getattr()`
- 别名映射: `np` → `numpy`, `pd` → `pandas`, `plt` → `matplotlib.pyplot`
- 5 分钟缓存机制
- **注意**: 该类被定义但**未被实例化和调用**，属于已实现但未接入的备用引擎

### 虚拟文件系统

```javascript
let fileSystem = {
    name: 'root', type: 'folder',
    children: { 'main.py': { name: 'main.py', type: 'file', content: '' } },
    parent: null
};
```

### 5 套上下文菜单

| 菜单 | 触发区域 | 功能 |
|------|---------|------|
| `contextMenu` | 文件树项 | 新建/重命名/下载/删除 |
| `editorContextMenu` | CodeMirror 编辑区 | 撤销/重做/剪切/复制/粘贴/格式化/查找替换 |
| `tabContextMenu` | 编辑器标签页 | 关闭标签/关闭其他/关闭右侧/复制路径 |
| `outputContextMenu` | 输出面板 | 复制输出/清空输出/全选 |
| `emptyContextMenu` | 空白区域 | 新建文件/文件夹/粘贴/全屏 |

---

## 开发注意事项

1. **XSS 风险**: `installPackage` 中用户输入的 `packageSpec` 直接字符串拼接到 Python 代码，应使用参数化传递
2. **全局作用域污染**: 所有函数和变量定义在全局作用域，约 80 个全局函数
3. **内存泄漏**: Notebook Cell 移动时全量重建 CodeMirror；部分 Blob URL 未 `revokeObjectURL`
4. **单文件体积**: `python-ide.js` 3000+ 行，未模块化
5. **i18n 防御模式**: `I18N.t('key') || '默认文本'` 确保翻译缺失也能显示

---

## 文件速查

| 文件 | 用途 |
|------|------|
| `index.html` | 页面结构，加载 Pyodide/CodeMirror CDN |
| `python-ide.js` | 核心逻辑：Pyodide 初始化、文件系统、编辑器、Notebook |
| `enhanced-hint.js` | 动态 Python 代码提示引擎 (未完全接入) |
| `python-ide.css` | IDE 专属样式：文件树、标签页、终端、Notebook Cell |
