# Codex Dream Skin plugin design

## Intent

Package the existing Windows Dream Skin application as a discoverable Codex plugin without replacing its installer, theme store, renderer injection, or recovery logic. The goal is to let Codex use the existing workflow safely and expose one real, read-only MCP capability.

## Goals

- Use the current portable plugin layout: root `plugin.json`, root `mcp.json`, and `skills/dream-skin/SKILL.md`.
- Keep all Windows application files, `tools/`, and `tests/` in place.
- Provide a local stdio MCP server with one `get_status` tool that runs the existing Windows verifier and reports only verified/not-verified status.
- Document local dependency setup, plugin discovery, Windows install/start/restore, and existing security boundaries.
- Delete only the unrelated root string-processing Python file and its generated `__pycache__` artifact.

## Non-goals and anti-goals

- Do not rewrite Windows theme, install, launch, injection, or restore behavior.
- Do not add MCP tools that install, launch, apply, pause, or restore; those operations have side effects and existing scripts already provide guarded workflows.
- Do not run the real installer or start Codex during verification.
- Do not commit generated `DreamSkin.ThemeManager.exe`, `node_modules/`, or local `TASK_PROGRESS.md`.
- Do not alter macOS logic, official app files, `WindowsApps`, `app.asar`, signatures, or CDP security restrictions.
- Delete only `chuong_trinh_xu_ly_chuoi.py` and `__pycache__/chuong_trinh_xu_ly_chuoi.cpython-315.pyc`; remove the cache directory only when empty.

## Constraints

- Preserve existing user changes and untracked C# sources. Do not reset, checkout, or clean the worktree.
- The plugin is Windows-only at runtime; the MCP server must fail safely on other platforms.
- MCP status uses a fixed repository-relative `mcp/verify-status.ps1` path and `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe`; use `execFile` (no shell), a 40-second timeout, and a 128 KiB cap per output stream (256 KiB worst-case combined).
- Result schema is exactly `{ supported, verified, targetCount, message }`. `supported` is false off Windows. On Windows, `verified` is true only when the process exits 0 and stdout parses as an object with at least one target and every target's `result.pass === true`. Any nonzero exit, timeout, process error, malformed output, empty target list, or failing target maps to `verified: false`; `targetCount` is the parsed count or 0 when output is unusable. `message` is a fixed safe string; raw output is never returned.
- Status must not claim that a session is running merely because a state file exists; it reports the existing verifier's outcome.
- Use `RemoteSigned` for the PowerShell invocation. Never use `Bypass`.
- Keep GitHub commits scoped; `TASK_PROGRESS.md` and the generated manager executable remain local-only.

## Approaches considered

1. **Keep the requested `manifest.json` and root marketplace file.** Smallest visual change, but these names/locations are not the current portable plugin contract, so Codex discovery would be unreliable.
2. **Use portable root `plugin.json` + `mcp.json`, auto-discovered `skills/`, and `.agents/plugins/marketplace.json`.** Selected: aligns with current official packaging, works with the existing Node runtime, and avoids duplicate compatibility manifests.
3. **Use only the legacy `.codex-plugin/plugin.json` overlay and `.mcp.json`.** Supported for compatibility, but less portable and creates a second layout without a demonstrated need.

For MCP runtime, use the official Node MCP SDK rather than adding Python or implementing JSON-RPC/stdio by hand. For tool scope, expose only `get_status`: it invokes the existing verifier read-only; mutation tools can be reconsidered only with a user-confirmation design and dedicated tests.

## Components and behavior

- `plugin.json`: portable identity plus an onboarding skill reference to the packaged Dream Skin skill.
- `mcp.json`: stdio launch using `node`, `${PLUGIN_ROOT}`, and the bundled MCP server.
- `mcp/server.mjs`: registers `get_status`; launches the fixed MCP PowerShell adapter with bounded execution and returns only a small status projection.
- `mcp/verify-status.ps1`: checks the fixed managed-state path with the existing no-reparse helper, then calls `verify-dream-skin.ps1` without screenshot arguments.
- `skills/dream-skin/SKILL.md`: the existing guarded Windows workflow, relocated under the plugin skill convention; refer to `get_status` only for live verification.
- `.agents/plugins/marketplace.json`: repo-scoped local marketplace entry pointing to this repository root.
- `package.json` and lockfile: reproducible MCP SDK dependency and a focused MCP test command.
- `tests/mcp-server.test.mjs`: prove the server starts, advertises exactly the intended read-only tool, maps verifier outcomes correctly, and never returns renderer page text or raw diagnostics.
- `README.md` and `README.zh-CN.md`: concise plugin setup and Windows workflow; keep the existing English alias valid.
- `.gitignore`: ignore installed Node dependencies and generated Theme Manager output without hiding source.

## Verification

Run focused MCP tests and JSON/manifest checks, then the existing Node and Windows static/simulation checks. Do not run installation, start Codex, or change user state. The verifier's raw output may include page text; MCP must project only bounded booleans/counts and discard stdout/stderr details. The PowerShell suite currently stops at a sandbox junction-permission error; a later theme import test is blocked by the host Node Authenticode `UnknownError`. Keep security assertions unchanged and report exact limits. Review the complete diff, run Ponytail review, attempt a security diff scan, then commit only scoped files.
