import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  createDreamSkinServer,
  getDreamSkinStatus,
  getVerifierInvocation,
} from "../mcp/server.mjs";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function withClient(options, run) {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createDreamSkinServer(options);
  const client = new Client({ name: "dream-skin-test", version: "1.0.0" });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  try {
    return await run(client);
  } finally {
    await client.close();
    await server.close();
  }
}

test("MCP exposes only the read-only no-argument get_status tool", async () => {
  await withClient({ platform: "linux" }, async (client) => {
    const { tools } = await client.listTools();
    assert.equal(tools.length, 1);
    assert.equal(tools[0].name, "get_status");
    assert.equal(tools[0].annotations.readOnlyHint, true);
    assert.equal(tools[0].annotations.destructiveHint, false);
    assert.deepEqual(tools[0].inputSchema.properties, {});
  });
});

test("stdio entry point starts and advertises get_status", async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(repositoryRoot, "mcp", "server.mjs")],
    cwd: repositoryRoot,
    stderr: "pipe",
  });
  const client = new Client({ name: "dream-skin-stdio-test", version: "1.0.0" });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(({ name }) => name), ["get_status"]);
  } finally {
    await client.close();
  }
});

test("portable plugin, MCP config, marketplace, and packaged skill paths agree", async () => {
  const readJson = async (relativePath) => JSON.parse(await readFile(path.join(repositoryRoot, relativePath), "utf8"));
  const [plugin, mcp, marketplace, pkg, skill] = await Promise.all([
    readJson("plugin.json"),
    readJson("mcp.json"),
    readJson(".agents/plugins/marketplace.json"),
    readJson("package.json"),
    readFile(path.join(repositoryRoot, "skills/dream-skin/SKILL.md"), "utf8"),
  ]);

  assert.equal(plugin.name, "codex-dream-skin");
  assert.equal(plugin.version, "1.5.20");
  assert.equal(pkg.engines.node, ">=22.12.0");
  assert.equal(plugin.extensions["com.openai"].onboardingSkill, "./skills/dream-skin/SKILL.md");
  assert.equal(mcp.mcpServers["dream-skin-status"].type, "stdio");
  assert.deepEqual(mcp.mcpServers["dream-skin-status"].args, ["${PLUGIN_ROOT}/mcp/server.mjs"]);
  assert.equal(marketplace.plugins.length, 1);
  assert.equal(marketplace.plugins[0].source.path, "./");
  assert.equal(marketplace.interface.displayName, "Codex Dream Skin");
  assert.equal("interface" in marketplace.plugins[0], false);
  assert.match(skill, /^---\r?\nname: dream-skin\r?\ndescription: Use when/m);
  assert.match(skill, /Never modify or take ownership of `WindowsApps`/i);
  assert.match(skill, /never patch `app\.asar`/i);
  assert.match(skill, /get_status/);
});

test("PowerShell adapter loads the no-reparse guard before the read-only verifier", async () => {
  const adapter = await readFile(path.join(repositoryRoot, "mcp/verify-status.ps1"), "utf8");
  const guardImport = adapter.indexOf("windows\\scripts\\theme-windows.ps1");
  const guardCall = adapter.indexOf("Assert-DreamSkinNoReparseComponents -Path $stateRoot");
  const verifierCall = adapter.indexOf("windows\\scripts\\verify-dream-skin.ps1");
  assert.ok(guardImport >= 0);
  assert.ok(guardImport < guardCall);
  assert.ok(guardCall < verifierCall);
  assert.doesNotMatch(adapter, /ScreenshotPath|ExecutionPolicy\s+Bypass/);
});

test("get_status reports a successful verifier result without leaking page text", async () => {
  const privateText = "private Codex page text";
  await withClient({
    platform: "win32",
    verify: async () => ({
      exitCode: 0,
      stdout: JSON.stringify({
        targets: [{ result: { pass: true, suggestionLabels: [{ text: privateText }] } }],
        localPath: "C:\\Users\\private\\state.json",
      }),
    }),
  }, async (client) => {
    const result = await client.callTool({ name: "get_status", arguments: {} });
    assert.deepEqual(result.structuredContent, {
      supported: true,
      verified: true,
      targetCount: 1,
      message: "Dream Skin is verified in the running Codex renderer.",
    });
    assert.doesNotMatch(JSON.stringify(result), /private Codex page text|C:\\Users/);
  });
});

test("get_status treats verifier failures and malformed output as not verified", async () => {
  const failing = await getDreamSkinStatus({
    platform: "win32",
    verify: async () => ({
      exitCode: 2,
      stdout: JSON.stringify({ targets: [{ result: { pass: false } }] }),
    }),
  });
  assert.equal(failing.verified, false);
  assert.equal(failing.targetCount, 1);

  const malformed = await getDreamSkinStatus({
    platform: "win32",
    verify: async () => ({ exitCode: 0, stdout: "not-json" }),
  });
  assert.equal(malformed.verified, false);
  assert.equal(malformed.targetCount, 0);

  const empty = await getDreamSkinStatus({
    platform: "win32",
    verify: async () => ({ exitCode: 0, stdout: JSON.stringify({ targets: [] }) }),
  });
  assert.equal(empty.verified, false);
  assert.equal(empty.targetCount, 0);

  const processError = await getDreamSkinStatus({
    platform: "win32",
    verify: async () => { throw new Error("private process diagnostics"); },
  });
  assert.equal(processError.verified, false);
  assert.equal(processError.message, "Dream Skin is not currently verified in the running Codex renderer.");
});

test("get_status does not invoke PowerShell outside Windows", async () => {
  let calls = 0;
  const status = await getDreamSkinStatus({
    platform: "linux",
    verify: async () => { calls += 1; return { exitCode: 0, stdout: "{}" }; },
  });
  assert.deepEqual(status, {
    supported: false,
    verified: false,
    targetCount: 0,
    message: "Dream Skin status is available on Windows only.",
  });
  assert.equal(calls, 0);
});

test("verifier invocation uses fixed PowerShell and adapter paths", () => {
  const invocation = getVerifierInvocation({
    systemRoot: "C:\\Windows",
    pluginRoot: "C:\\repo",
  });
  assert.equal(invocation.command, "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe");
  assert.deepEqual(invocation.args, [
    "-NoProfile",
    "-NonInteractive",
    "-ExecutionPolicy",
    "RemoteSigned",
    "-File",
    "C:\\repo\\mcp\\verify-status.ps1",
  ]);
  assert.equal(invocation.cwd, "C:\\repo");
});
