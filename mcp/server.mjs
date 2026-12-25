import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const execFileAsync = promisify(execFile);
const defaultPluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const statusMessages = {
  unsupported: "Dream Skin status is available on Windows only.",
  verified: "Dream Skin is verified in the running Codex renderer.",
  notVerified: "Dream Skin is not currently verified in the running Codex renderer.",
};

export function getVerifierInvocation({ systemRoot = process.env.SystemRoot, pluginRoot = defaultPluginRoot } = {}) {
  if (!systemRoot) throw new Error("SystemRoot is unavailable.");
  const cwd = path.resolve(pluginRoot);
  return {
    command: path.join(systemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
    args: [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "RemoteSigned",
      "-File",
      path.join(cwd, "mcp", "verify-status.ps1"),
    ],
    cwd,
  };
}

async function runVerifier() {
  const invocation = getVerifierInvocation();
  try {
    const { stdout } = await execFileAsync(invocation.command, invocation.args, {
      cwd: invocation.cwd,
      encoding: "utf8",
      maxBuffer: 128 * 1024,
      shell: false,
      timeout: 40_000,
      windowsHide: true,
    });
    return { exitCode: 0, stdout };
  } catch (error) {
    return {
      exitCode: Number.isInteger(error.code) ? error.code : null,
      stdout: typeof error.stdout === "string" ? error.stdout : "",
    };
  }
}

function summarizeVerifierOutput(stdout) {
  try {
    const report = JSON.parse(stdout);
    if (!report || typeof report !== "object" || !Array.isArray(report.targets)) {
      return { targetCount: 0, allPassed: false };
    }
    return {
      targetCount: report.targets.length,
      allPassed: report.targets.length > 0 && report.targets.every((target) =>
        target && typeof target === "object" && target.result?.pass === true),
    };
  } catch {
    return { targetCount: 0, allPassed: false };
  }
}

export async function getDreamSkinStatus({ platform = process.platform, verify = runVerifier } = {}) {
  if (platform !== "win32") {
    return {
      supported: false,
      verified: false,
      targetCount: 0,
      message: statusMessages.unsupported,
    };
  }

  try {
    const result = await verify();
    const summary = summarizeVerifierOutput(result.stdout);
    const verified = result.exitCode === 0 && summary.allPassed;
    return {
      supported: true,
      verified,
      targetCount: summary.targetCount,
      message: verified ? statusMessages.verified : statusMessages.notVerified,
    };
  } catch {
    return {
      supported: true,
      verified: false,
      targetCount: 0,
      message: statusMessages.notVerified,
    };
  }
}

export function createDreamSkinServer(options = {}) {
  const server = new McpServer({ name: "codex-dream-skin", version: "1.5.20" });
  server.registerTool("get_status", {
    title: "Check Dream Skin status",
    description: "Verify whether Dream Skin is currently active in a running Windows Codex renderer.",
    inputSchema: {},
    outputSchema: {
      supported: z.boolean(),
      verified: z.boolean(),
      targetCount: z.number().int().nonnegative(),
      message: z.string(),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async () => {
    const status = await getDreamSkinStatus(options);
    return {
      structuredContent: status,
      content: [{ type: "text", text: status.message }],
    };
  });
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await createDreamSkinServer().connect(new StdioServerTransport());
}
