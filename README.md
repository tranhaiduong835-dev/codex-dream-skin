# Codex Dream Skin

[简体中文](README.zh-CN.md) · [Codex skill](skills/dream-skin/SKILL.md) · [Security notes](SECURITY.md)

Codex Dream Skin is an unofficial Windows theme manager and renderer skin for the Microsoft Store `OpenAI.Codex` desktop app. Its PowerShell and Node.js tools install, launch, verify, and restore the skin without modifying `WindowsApps`, `app.asar`, or the official app signature.

The repository is also a local Codex plugin. It includes the `dream-skin` skill and one optional, read-only MCP tool, `get_status`, which calls the existing Windows verifier and returns only a small status summary. Installation, launch, theme changes, and restore remain in the existing Windows scripts; MCP exposes no mutating actions.

## Requirements

- Windows 10 or newer, x64, with Windows PowerShell 5.1+.
- The official Store `OpenAI.Codex` package registered for the current user.
- Node.js 22.12+ for the plugin MCP server and Windows runtime tools.
- .NET SDK 8+ only when building the Theme Manager executable.
- Codex desktop with local plugin support to use the plugin and MCP tool.

## Install the local Codex plugin

From the repository root, install the pinned MCP dependencies:

```powershell
npm ci
```

From the repository root, register the local marketplace with `codex plugin marketplace add .`. Then start Codex and use `/plugins` to find, install, and enable `Codex Dream Skin`. The plugin skill is at [`skills/dream-skin/SKILL.md`](skills/dream-skin/SKILL.md); on Windows, Codex can call `get_status` to check the running renderer. The status tool returns no page text, local paths, or raw verifier output.

## Install and run the Windows skin

Run from the repository root in PowerShell. This builds the generated manager executable locally; it is intentionally not committed.

```powershell
node .\tools\sync-runtime-assets.mjs --check
node .\tools\build-theme-manager.mjs
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\install-dream-skin.ps1
```

Close Codex and the Dream Skin tray before installation. After installation, launch and verify with:

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\start-dream-skin.ps1 -PromptRestart
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\verify-dream-skin.ps1
```

Restore the normal appearance and close the managed debug session with:

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\restore-dream-skin.ps1 -RestoreBaseTheme -PromptRestart
```

Never use `ExecutionPolicy Bypass` or modify `WindowsApps`/`app.asar`. CDP binds to loopback but has no same-user authentication; use restore when the managed session is no longer needed.

## Layout

- `plugin.json`, `mcp.json`, `.agents/plugins/marketplace.json` — plugin and local marketplace registration.
- `skills/dream-skin/` — Codex instructions and guarded Windows workflow.
- `mcp/` — the read-only MCP adapter and server.
- `windows/` — Windows scripts, assets, .NET Theme Manager, and installer.
- `tools/` and `tests/` — existing build/diagnostic tools and regression checks.

Run `npm run test:mcp` for the plugin/MCP checks. See [`windows/README.md`](windows/README.md) for a short Windows guide. This is an unofficial community project, not an OpenAI product. See [LICENSE](LICENSE).
