# 🐙 GitHub Hosts - AI 编码代理指南

> 本文档面向 AI 编码代理，补充 `/workspace/AGENTS.md` 中的全局规范。

---

## 工具概述

**GitHub Hosts** 是一款纯前端工具，通过 DNS over HTTPS (DoH) 查询 GitHub 相关域名的最新 IP 地址，并生成跨平台的 hosts 修改命令。

- **入口**: `index.html`
- **核心逻辑**: `main.js` (397 行)
- **样式**: `style.css` (244 行) + Tailwind CSS CDN
- **外部依赖**: `../../js/i18n.js`, DoH 服务商 (Cloudflare/Google/Quad9)

---

## ⚠️ 关键注意事项

1. **DoH 请求的 URL 和 headers 必须与服务商 API 保持兼容** — Cloudflare、Google、Quad9 的 DoH JSON API 接口格式和 `Accept` header 要求不同，修改 URL 模板或 headers 前务必验证目标服务商当前 API 文档，否则会导致解析大面积失败。
2. **`AbortController` 超时控制不可移除** — 每个 DoH 请求设置 5 秒超时是为了防止网络异常时页面长时间挂起。移除超时将导致用户无法获取 IP 时页面卡死且无反馈。
3. **生成的脚本涉及系统文件修改，修改命令模板后必须人工审查安全性** — `generateCommands` 生成的脚本包含 `sudo`、系统路径操作和 `sed`/`findstr` 命令，任何模板改动都必须验证在 Linux/macOS/Windows 上的实际效果，避免破坏用户系统 hosts 文件。
4. **hosts 标记区间必须成对出现** — `# GitHub Hosts Start` 和 `# GitHub Hosts End` 是删除旧条目的定位锚点。若修改标记文本，必须同时更新 sed/findstr 中的匹配模式，否则重复运行会产生重复条目。

---

## 功能模块

| 模块 | 说明 |
|------|------|
| DNS 解析 | 7 个 GitHub 相关域名的 A 记录查询 |
| 多提供商容错 | Cloudflare / Google / Quad9 串行降级 |
| 命令生成 | Linux / macOS / Windows 一键修改脚本 |
| Hosts 内容 | 纯 hosts 文件内容，可直接复制粘贴 |
| 国际化 | 简体中文 / 英文 |

---

## 关键技术细节

### 目标域名 (`main.js`)

```javascript
const GITHUB_DOMAINS = [
    'github.com', 'api.github.com', 'raw.githubusercontent.com',
    'assets-cdn.github.com', 'github.global.ssl.fastly.net',
    'gist.github.com', 'codeload.github.com'
];
```

### DNS over HTTPS 配置

```javascript
const DNS_PROVIDERS = [
    { name: 'Cloudflare', url: (d) => `https://cloudflare-dns.com/dns-query?name=${d}&type=A` },
    { name: 'Google',     url: (d) => `https://dns.google/resolve?name=${d}&type=A` },
    { name: 'Quad9',      url: (d) => `https://dns.quad9.net:5053/dns-query?name=${d}&type=A` }
];
```

### 解析流程 (`resolveDomain`)

1. 遍历三家 DoH 提供商，依次尝试
2. 每次请求 **5 秒超时** (`AbortController`)
3. 解析返回 JSON 中 `type === 1` 的 A 记录
4. 任一成功即返回 `{ ip, provider }`

### 命令生成 (`generateCommands`)

**标记区间删除**: 使用 `# GitHub Hosts Start` / `# GitHub Hosts End` 精确删除旧条目，避免重复追加。

**自动备份**: 每次修改前备份原 hosts 文件，带时间戳。

**平台差异**:
- macOS: `sed -i ""` (BSD sed 要求备份后缀)
- Windows: `findstr /V` 过滤多行

---

## 开发注意事项

1. **CORS 风险**: DoH 请求依赖目标服务器允许跨域
2. **命令安全性**: 生成的脚本含 `sudo` 和系统路径操作，UI 已明确警告
3. **剪贴板双保险**: `navigator.clipboard.writeText` + `document.execCommand('copy')` 降级
4. **部分成功处理**: 即使部分域名解析失败，仍能生成有效域名的 hosts 命令
5. **IPv6 未支持**: 目前仅查询 `type=A` (IPv4)

---

## 文件速查

| 文件 | 用途 |
|------|------|
| `index.html` | 页面结构，含平台标签页切换 |
| `main.js` | DoH 查询、命令生成、剪贴板操作 |
| `style.css` | 毛玻璃、代码块高亮、平台标签页样式 |
