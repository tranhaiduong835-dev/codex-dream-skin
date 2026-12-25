# Codex Dream Skin

[English](README.md) · [Codex 技能](skills/dream-skin/SKILL.md) · [安全说明](SECURITY.md)

Codex Dream Skin 是面向微软商店版 `OpenAI.Codex` 桌面应用的非官方 Windows 主题管理器与渲染器皮肤。PowerShell 和 Node.js 工具负责安装、启动、验证及恢复；不会修改 `WindowsApps`、`app.asar` 或官方应用签名。

本仓库也可作为本地 Codex 插件使用，包含 `dream-skin` 技能和一个可选的只读 MCP 工具 `get_status`。该工具调用现有 Windows 验证脚本，只返回简短状态摘要，不会安装、启动、应用主题或恢复设置；这些操作仍由现有 Windows 脚本管理。

## 系统要求

- Windows 10 或更新版本、x64、Windows PowerShell 5.1+。
- 当前用户已注册微软商店官方 `OpenAI.Codex` 包。
- 插件 MCP 服务及 Windows 运行时需要 Node.js 22.12+。
- 仅在构建 Theme Manager 时需要 .NET SDK 8+。
- 使用插件/MCP 需要支持本地插件的 Codex 桌面端。

## 安装本地 Codex 插件

在仓库根目录安装锁定版本的 MCP 依赖：

```powershell
npm ci
```

在仓库根目录运行 `codex plugin marketplace add .` 注册本地 marketplace。然后启动 Codex 并使用 `/plugins` 找到、安装和启用 `Codex Dream Skin`。技能位于 [`skills/dream-skin/SKILL.md`](skills/dream-skin/SKILL.md)；Windows 上 Codex 可调用 `get_status` 检查运行中的渲染器。该工具不会返回页面文本、本机路径或原始验证输出。

## 安装并运行 Windows 皮肤

在仓库根目录的 PowerShell 中运行。Theme Manager 可执行文件由构建命令在本机生成，不纳入 Git：

```powershell
node .\tools\sync-runtime-assets.mjs --check
node .\tools\build-theme-manager.mjs
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\install-dream-skin.ps1
```

安装前请退出 Codex 和 Dream Skin 托盘。安装后启动并验证：

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\start-dream-skin.ps1 -PromptRestart
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\verify-dream-skin.ps1
```

恢复原有外观并关闭受管理的调试会话：

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\restore-dream-skin.ps1 -RestoreBaseTheme -PromptRestart
```

不要使用 `ExecutionPolicy Bypass`，也不要修改 `WindowsApps` 或 `app.asar`。CDP 仅绑定本机回环地址，但没有同一用户身份验证；不再需要受管理会话时请执行恢复。

## 目录概览

- `plugin.json`、`mcp.json`、`.agents/plugins/marketplace.json`：插件及本地 marketplace 配置。
- `skills/dream-skin/`：Codex 技能和受保护的 Windows 工作流。
- `mcp/`：只读 MCP 适配层与服务。
- `windows/`：Windows 脚本、资源、.NET Theme Manager 和安装程序。
- `tools/`、`tests/`：现有构建/诊断工具与回归检查。

运行 `npm run test:mcp` 检查插件/MCP。简明 Windows 指南见 [`windows/README.md`](windows/README.md)。本项目为非官方社区项目，并非 OpenAI 产品。许可见 [LICENSE](LICENSE)。
