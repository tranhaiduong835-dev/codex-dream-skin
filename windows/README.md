# Windows quick guide

Run from the [repository root](../README.md) in PowerShell. Requirements: Windows 10+, Windows PowerShell 5.1+, registered Microsoft Store `OpenAI.Codex`, Node.js 22.12+, and .NET SDK 8+ to build the manager.

```powershell
node .\tools\sync-runtime-assets.mjs --check
node .\tools\build-theme-manager.mjs
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\install-dream-skin.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\start-dream-skin.ps1 -PromptRestart
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\verify-dream-skin.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\windows\scripts\restore-dream-skin.ps1 -RestoreBaseTheme -PromptRestart
```

Build the manager only when `windows/assets/theme-manager/DreamSkin.ThemeManager.exe` is absent; the generated executable is ignored by Git. Exit Codex and the Dream Skin tray before installation. Never modify `WindowsApps` or `app.asar`, and never use `ExecutionPolicy Bypass`. CDP is loopback-only but unauthenticated to other local processes; a full restore/restart closes that exposure.

See the [English guide](../README.md), [Chinese guide](../README.zh-CN.md), [Codex skill](../skills/dream-skin/SKILL.md), and [security notes](../SECURITY.md).
