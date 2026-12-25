# Codex Dream Skin plugin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Package the existing Windows Dream Skin codebase as a usable Codex plugin with a minimal, read-only MCP status tool.

**Architecture:** Keep the Windows core in place. Add the portable Codex manifest and stdio MCP configuration at the repository root, register one MCP tool that calls the existing verifier with fixed arguments, move the current skill into the standard `skills/` directory, and add a repo-scoped marketplace.

**Tech Stack:** Node.js 22.12+, `@modelcontextprotocol/sdk`, Zod, PowerShell 5.1+, existing Node and PowerShell test suites.

**Spec:** `docs/superpowers/specs/2026-12-25-codex-dream-skin-plugin-design.md`

## Global Constraints

- Keep the existing Windows app files, `tools/`, and `tests/` in place; preserve existing user changes.
- Do not change Windows business logic, run installation, start Codex, or modify macOS behavior.
- MCP exposes only read-only `get_status`, calling a fixed adapter that uses the existing no-reparse helper and verifier with `RemoteSigned`; PowerShell is `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe`, `execFile` has a 40-second timeout and 128 KiB per-stream output cap (256 KiB worst-case combined), and no shell, caller-controlled path, raw renderer text, or logs are returned.
- Keep `WindowsApps`, `app.asar`, signature checks, and local-only CDP boundaries unchanged.
- Remove only `chuong_trinh_xu_ly_chuoi.py` and `__pycache__/chuong_trinh_xu_ly_chuoi.cpython-315.pyc`.
- Do not commit `TASK_PROGRESS.md`, `node_modules/`, or the generated Theme Manager executable.

## Review Focus

- A non-Windows host must not execute the PowerShell verifier; test that the tool reports unsupported without spawning a process.
- A verifier failure must be reported as not verified, never as a successful or active session; test success and nonzero exit mapping.
- Renderer diagnostics can include user page text; test that result projection omits page text, paths, and raw error output.
- MCP stdout must contain only protocol messages; keep diagnostics off stdout and test initialization/tool discovery.
- Plugin and marketplace paths must resolve from the repository root; test JSON parse and exact path declarations.
- MCP must not accept arbitrary commands, paths, ports, or mutation flags; test its empty input schema and fixed verifier arguments.

---

### Task 1: Add and test the read-only MCP server

**Files:**
- Create: `package.json`
- Create: `package-lock.json` (generated with `npm install --package-lock-only` or `npm install`)
- Create: `mcp/server.mjs`
- Create: `mcp/verify-status.ps1`
- Create: `mcp.json`
- Create: `tests/mcp-server.test.mjs`

**Interfaces:**
- Produces MCP server `codex-dream-skin` and exactly one tool, `get_status`.
- `get_status` has no caller-supplied arguments and returns exactly `{ supported: boolean, verified: boolean, targetCount: number, message: string }`.
- On Windows, it invokes only `mcp/verify-status.ps1` with `-NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File`; the adapter uses `Assert-DreamSkinNoReparseComponents` and calls `windows/scripts/verify-dream-skin.ps1` with no screenshot path.
- `verified` is true only for exit 0 plus valid output, one or more targets, and `result.pass === true` for every target. Nonzero exit, timeout, process error, malformed/empty output, or a failing target is false; `targetCount` is 0 for unusable output. Messages are fixed safe strings; raw renderer data, page text, paths, and process logs are discarded.

- [x] Write tests for one advertised tool, read-only annotations, no inputs, success/failure/non-Windows status outcomes, and redaction of raw renderer fields.
- [x] Run `npm run test:mcp` and confirm the tests fail because the server/config do not exist.
- [x] Add the official SDK-backed stdio server, fixed PowerShell status adapter, and root `mcp.json`; keep all stdout reserved for MCP protocol.
- [x] Run `npm run test:mcp`; all cases pass.
- [x] Run `node --check mcp/server.mjs` and parse `mcp.json` as JSON.

### Task 2: Register the plugin and relocate the skill

**Files:**
- Create: `plugin.json`
- Create: `.agents/plugins/marketplace.json`
- Move/update: `SKILL.md` → `skills/dream-skin/SKILL.md`
- Modify: `tests/mcp-server.test.mjs`

**Interfaces:**
- The marketplace points to the plugin root with a `./`-prefixed local path.
- Skill and manifest references use paths relative to the plugin root.

- [x] Add failing assertions for portable manifest identity, skill path, marketplace source, and MCP configuration.
- [x] Run the focused test and confirm the manifest/skill/marketplace assertions fail.
- [x] Add the root portable manifest and repo marketplace; move the skill and retain the existing Windows safety rules.
- [x] Set the OpenAI onboarding skill path to `./skills/dream-skin/SKILL.md`.
- [x] Add only the MCP status guidance to the skill; keep install/apply/restore as existing guarded scripts.
- [x] Run `npm run test:mcp`; all plugin structure assertions pass.

### Task 3: Update docs, ignore rules, and authorized cleanup

**Files:**
- Modify: `README.md`
- Modify: `README.zh-CN.md`
- Modify: `windows/README.md` (only stale skill links, if present)
- Modify: `.gitignore`
- Delete: `chuong_trinh_xu_ly_chuoi.py`
- Delete generated: `__pycache__/chuong_trinh_xu_ly_chuoi.cpython-315.pyc` and empty directory
- Modify: `tests/run-tests.ps1` only if baseline confirms stale absent `windows/presets/` fixture references block the suite

- [x] Rewrite the English and Chinese READMEs with plugin prerequisites/setup and existing Windows install/start/restore commands.
- [x] Ignore `node_modules/` and `windows/assets/theme-manager/DreamSkin.ThemeManager.exe`; do not ignore manager source.
- [x] Remove only the exact unrelated Python script and generated cache identified in the design.
- [x] Leave Windows tests unchanged; the aggregate runner fails at a junction-permission test, while a separate theme import test is blocked by the host Node signature status.
- [x] Review each document link and run `git diff --check`.

### Task 4: Verify, review, and commit

**Files:** all scoped files above; no changes to local-only `TASK_PROGRESS.md` in the commit.

- [x] Run `npm ci` and `npm run test:mcp` (8/8); `npm ci` reports 0 vulnerabilities.
- [x] Run all existing Node tests (67/67); run targeted PowerShell tests and record the junction-permission and Node Authenticode `UnknownError` limitations.
- [x] Run PowerShell parser/static checks, plugin/marketplace JSON checks, local Markdown-link checks, asset preflight, and `git diff --check`.
- [x] Run Ponytail review and attempt a focused security diff scan; the scanner could not resolve this checkout's HEAD, so no completed scan is claimed.
- [x] Review staged paths and binary sizes; generated EXE and `TASK_PROGRESS.md` are excluded.
- [x] Commit with an English message describing Codex plugin and read-only MCP integration (`b75cc46`).
- [x] Push only the current feature branch to `origin` after verifying its remote tracking state; no force-push used.
