# StackWink 隐私政策 / Privacy Policy

生效日期 / Effective date: 2026-12-25

---

## 中文

StackWink 是一款开源浏览器扩展（GPL-3.0），用于在**用户本地浏览器内**识别当前网站所使用的技术栈（如前端框架、UI 库、服务器、分析工具等）。

### 1. 数据处理原则
- **仅限本地处理**：所有网页分析、规则匹配、缓存与 CSV 导出均在你的设备本地完成。
- **零数据上传**：StackWink 不会将浏览历史、网页内容、请求头、Cookie、识别结果或任何个人信息发送到任何远程服务器或第三方。
- **无追踪与无广告**：扩展不包含任何分析统计 SDK、遥测上报、账户系统或广告代码。
- **不出售或共享数据**：我们不收集、不出售、也不向任何第三方共享用户数据。

### 2. 权限说明
- `host_permissions`（`http://*/*`、`https://*/*`）：用于在你访问普通网页时自动检测页面技术特征（HTML、Meta、样式、脚本、`window` 属性等）。扩展不会在浏览器内部页面或 Chrome 网上应用店运行。
- `webRequest`：仅读取主框架响应头（如 `Server`、`X-Powered-By`）及 XHR 请求目标主机名用于本地匹配技术特征，不拦截或修改网络请求，不记录响应头原文。
- `cookies`：仅在内存中检查当前网站的 Cookie 名称/特征以匹配对应的技术规则；匹配完成后立即丢弃，**绝不保存、展示或导出 Cookie 原值**。
- `storage`：
  - `chrome.storage.local` 仅保存用户设置（是否显示角标、是否合并同站结果、已停用网站列表）。
  - `chrome.storage.session` 仅在当前浏览器会话内临时缓存识别结果（仅含技术名称、信号类型、置信度、版本与不含查询参数的页面路径），关闭浏览器后自动清除，也可在设置页随时手动清除。

### 3. 用户控制
- 可在弹窗顶部随时关闭/开启当前网站的技术识别。
- 可在设置页控制工具栏角标、关闭同站结果合并、恢复已停用站点，或一键清除所有识别缓存。
- CSV 导出仅在用户主动点击导出按钮时于本地生成并下载，不包含匹配原文、Cookie 或响应头值。

### 4. 开源与联系
本扩展代码与捆绑规则数据遵循 **GPL-3.0** 协议开源。如有隐私相关疑问，请在项目源代码仓库提交 Issue。

---

## English

StackWink is an open-source browser extension (GPL-3.0) that detects the web technologies used by websites **locally inside your browser**.

### 1. Data Handling
- **Local-only processing**: All page analysis, rule matching, caching, and CSV exports happen locally on your device.
- **No remote uploads**: StackWink never sends browsing history, page contents, HTTP headers, cookies, detection results, or any personal data to any remote server or third party.
- **No tracking or ads**: The extension contains no analytics SDKs, telemetry, account integrations, or advertising code.
- **No data sales or sharing**: We do not collect, sell, or transfer user data to third parties.

### 2. Permissions Used
- `host_permissions` (`http://*/*`, `https://*/*`): Required to inspect regular web pages for technology signatures (HTML, meta tags, styles, scripts, and `window` properties). The extension does not run on internal browser pages or the Chrome Web Store.
- `webRequest`: Reads main-frame response headers (e.g., `Server`, `X-Powered-By`) and XHR target hostnames locally to match technology rules. It does not block or modify network requests and never stores raw header values.
- `cookies`: Inspects cookies for the current site in memory solely to match technology rules. Raw cookie names and values are discarded immediately and are **never stored, displayed, or exported**.
- `storage`:
  - `chrome.storage.local` stores only your preferences (badge toggle, same-site merge toggle, and disabled site list).
  - `chrome.storage.session` temporarily caches detection results for the current browser session (technology name, signal category, confidence, version, and query-free page path). It clears automatically when the browser closes and can be cleared anytime in Settings.

### 3. User Controls
- Pause or resume detection for any site from the toggle at the top of the popup.
- Manage badge visibility, cross-page merging, disabled sites, and cache clearing in Settings.
- CSV exports are generated locally only when you click Export, and contain no raw matched values, cookies, or headers.

### 4. License & Contact
StackWink and its bundled rule data are licensed under **GPL-3.0**. For privacy inquiries, please open an issue in the project repository.
