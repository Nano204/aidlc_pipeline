#!/usr/bin/env node
"use strict";

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { CallToolRequestSchema, ListToolsRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const { FACTORY_ROOT, loadAgentPolicy, resolveProjectRoot, trackToolCall } = require("../policy-loader");

function collectDotEnvSecrets(projectRoot) {
  const secrets = [];
  for (const rel of [".env", "backend/.env", "frontend/.env"]) {
    const envPath = path.join(projectRoot, rel);
    if (!fs.existsSync(envPath)) continue;
    for (const line of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
      if (!line || line.trim().startsWith("#") || !line.includes("=")) continue;
      const val = line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
      if (val.length >= 6) secrets.push(val);
    }
  }
  return secrets;
}

function redactSecrets(text, secretValues = []) {
  if (!text) return "";
  let out = text
    .replace(/([A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|API_KEY|PRIVATE_KEY)[A-Z0-9_]*)=([^\s"'`]+)/gi, "$1=[REDACTED_SECRET]")
    .replace(/(sk-[a-zA-Z0-9]{16,}|ghp_[a-zA-Z0-9]{20,}|Bearer\s+[A-Za-z0-9\-._~+/]+=*)/g, "[REDACTED_SECRET]");
  for (const s of secretValues) {
    if (s && out.includes(s)) {
      out = out.split(s).join("[REDACTED_SECRET]");
    }
  }
  return out;
}

function buildSanitizedEnv(projectRoot, activeLayer = null) {
  const allowKeys = (process.env.SHELL_ENV_ALLOWLIST || "PATH,HOME,DOCKER_HOST")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  const env = {};
  for (const k of allowKeys) {
    if (process.env[k] !== undefined) env[k] = process.env[k];
  }
  const nodeBinDir = path.dirname(process.execPath);
  const currentPath = env.PATH || "";
  if (nodeBinDir && !currentPath.split(path.delimiter).includes(nodeBinDir)) {
    env.PATH = currentPath ? `${nodeBinDir}${path.delimiter}${currentPath}` : nodeBinDir;
  }
  const layers = activeLayer === "frontend" ? ["frontend", "backend"] : ["backend", "frontend"];
  for (const layer of layers) {
    const ex = path.join(projectRoot, layer, ".env.example");
    if (fs.existsSync(ex)) {
      const lines = fs.readFileSync(ex, "utf-8").split(/\r?\n/);
      for (const line of lines) {
        if (!line || line.trim().startsWith("#") || !line.includes("=")) continue;
        const idx = line.indexOf("=");
        const key = line.slice(0, idx).trim();
        const val = line.slice(idx + 1).trim();
        if (key && !(key in env)) env[key] = val;
      }
    }
  }
  return env;
}

function isTestCommand(command, args) {
  const base = path.basename(command);
  if (["vitest", "jest", "pytest", "playwright"].includes(base)) return true;
  const full = [base, ...args.map(String)].join(" ");
  return /\b(vitest|jest|pytest|playwright)\b|\b(npm|pnpm|yarn)\s+(run\s+)?test\b|\b(go|cargo)\s+test\b/.test(full);
}

function matchesDeniedCommand(command, args, denyList) {
  const baseCmd = path.basename(command);
  const fullCmd = [command, ...args].join(" ");
  for (const d of denyList || []) {
    if (d === "*") return true;
    if (d.includes(" ")) {
      if (fullCmd.includes(d)) return true;
      continue;
    }
    if (baseCmd === d || command === d) return true;
    const escaped = d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const tokenRe = new RegExp(`(^|[\\s;&|])${escaped}($|[\\s;&|])`);
    if (args.some((a) => path.basename(String(a)) === d || tokenRe.test(String(a)))) {
      return true;
    }
  }
  return false;
}

function runCommandScoped({ caller_agent_id, command, args = [], cwd, project_root }) {
  const policy = loadAgentPolicy(caller_agent_id);
  const shPol = policy.permissions.shell;
  if (!shPol || !shPol.enabled) {
    throw new Error(`POLICY_VIOLATION: Shell execution is disabled for '${caller_agent_id}'.`);
  }
  const baseCmd = path.basename(command);
  if (matchesDeniedCommand(command, args, shPol.deny_commands)) {
    throw new Error(`POLICY_VIOLATION: Command '${command}' is denied for '${caller_agent_id}'.`);
  }
  const allowed = shPol.allow_commands || [];
  if (allowed.length > 0 && !allowed.some((a) => baseCmd === path.basename(a) || command === a)) {
    throw new Error(`POLICY_VIOLATION: Command '${command}' not in allow_commands for '${caller_agent_id}'.`);
  }

  const root = resolveProjectRoot(project_root);
  const scopedBase = path.resolve(root, shPol.cwd_scope || ".");
  const targetCwd = cwd ? path.resolve(root, cwd) : scopedBase;
  const relCwd = path.relative(scopedBase, targetCwd).replace(/\\/g, "/");
  if (relCwd.startsWith("..") || path.isAbsolute(relCwd)) {
    throw new Error(`POLICY_VIOLATION: cwd '${cwd}' escapes allowed scope '${shPol.cwd_scope || "."}'.`);
  }

  // Resolve factory helper scripts (e.g. scripts/qa-env-up.sh) against FACTORY_ROOT
  let execCmd = command;
  const normCmd = command.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^aidlc\//, "");
  if (normCmd === "scripts/qa-env-up.sh" || normCmd === "scripts/qa-env-down.sh") {
    const factoryScript = path.join(FACTORY_ROOT, normCmd);
    if (fs.existsSync(factoryScript)) execCmd = factoryScript;
  }

  const relToRoot = path.relative(root, targetCwd).replace(/\\/g, "/");
  const activeLayer = relToRoot.startsWith("frontend") ? "frontend" : relToRoot.startsWith("backend") ? "backend" : null;
  const env = buildSanitizedEnv(root, activeLayer);
  const dotEnvSecrets = collectDotEnvSecrets(root);

  try {
    const stdout = execFileSync(execCmd, args, { cwd: targetCwd, env, encoding: "utf-8" });
    trackToolCall(root, caller_agent_id, { reset: isTestCommand(command, args) });
    return { exit_code: 0, stdout: redactSecrets(stdout, dotEnvSecrets), stderr: "" };
  } catch (err) {
    trackToolCall(root, caller_agent_id);
    return {
      exit_code: err.status || 1,
      stdout: redactSecrets(err.stdout || "", dotEnvSecrets),
      stderr: redactSecrets(err.stderr || err.message, dotEnvSecrets),
    };
  }
}

async function main() {
  const server = new Server({ name: "shell-runner", version: "1.0.0" }, { capabilities: { tools: {} } });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: "run_command",
        description: "Run an allowlisted command with sanitized env and secret redaction.",
        inputSchema: {
          type: "object",
          properties: {
            caller_agent_id: { type: "string" },
            command: { type: "string" },
            args: { type: "array", items: { type: "string" } },
            cwd: { type: "string" },
            project_root: { type: "string" },
          },
          required: ["caller_agent_id", "command"],
        },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    if (req.params.name === "run_command") {
      return { content: [{ type: "text", text: JSON.stringify(runCommandScoped(req.params.arguments)) }] };
    }
    throw new Error(`Unknown tool: ${req.params.name}`);
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runCommandScoped, redactSecrets };
