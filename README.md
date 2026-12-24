<p align="center">
  <img src="extension/icons/128.png" width="72" height="72" alt="StackWink">
</p>

<h1 align="center">StackWink</h1>

<p align="center">
  <strong>本地识别当前网站技术栈的 Chrome 扩展，覆盖 4,000+ 技术与 153 个主分类，零数据上传。</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Chrome_Extension-4285F4?style=flat&amp;logo=googlechrome&amp;logoColor=white" alt="Chrome Extension">
  <img src="https://img.shields.io/badge/Manifest_V3-3B82F6?style=flat" alt="Manifest V3">
  <img src="https://img.shields.io/badge/No_Telemetry-0D9488?style=flat" alt="No Telemetry">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-22A06B?style=flat" alt="GPL-3.0 License"></a>
</p>

<p align="center">简体中文 · <a href="README-en.md">English</a></p>

<p align="center">
  <img src="docs/stackwink.webp" width="380" alt="StackWink 浅色弹窗">
  <img src="docs/stackwink-dark.webp" width="380" alt="StackWink 深色弹窗">
</p>

## 安装

1. 使用 **Chrome 121+**，前往 [Releases](https://github.com/churjan/stackwink/releases) 下载扩展 ZIP 附件，跳过 **Source code** 源码包。
2. 将 ZIP 解压到固定目录。打开 `chrome://extensions/`，开启右上角的「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的文件夹。安装后请保留该文件夹。

## 功能

- **本地检测**：在浏览器本地识别当前网站使用的框架、UI 库、服务器、分析工具等，不上传任何数据。
- **分类清晰**：按 153 个主类整理展示，每项技术只出现一次，自动适配深浅色模式及简中 / 繁中 / 英文。
- **灵活控制**：支持按站点单独暂停或恢复检测，自定义工具栏角标计数、同站页面合并与缓存清理。
- **导出 CSV**：一键将识别结果导出为 CSV 文件，不包含匹配原文、Cookie 或响应头值。

## 许可

[GPL-3.0](LICENSE) · [隐私政策](PRIVACY.md) · 规则与图标来自 [HTTPArchive/wappalyzer](https://github.com/HTTPArchive/wappalyzer)
