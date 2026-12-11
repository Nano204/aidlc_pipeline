"use strict";

const { execFileSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const AIDLC_ROOT = path.resolve(__dirname);
const FACTORY_ROOT = AIDLC_ROOT.endsWith("mcp-servers") ? path.dirname(AIDLC_ROOT) : AIDLC_ROOT;
const VENV_PYTHON = path.join(FACTORY_ROOT, "mcp-servers", ".venv", "bin", "python");

function getAgentsDir() {
  const raw = process.env.AGENTS_POLICY_DIR || "agents/";
  return path.isAbsolute(raw) ? raw : path.join(FACTORY_ROOT, raw);
}

function resolveProjectRoot(explicitRoot) {
  const raw = explicitRoot || process.env.PROJECT_ROOT || "";
  if (!raw || raw === "${PROJECT}") {
    const activeFile = path.join(FACTORY_ROOT, ".active-project");
    if (fs.existsSync(activeFile)) {
      const activeName = fs.readFileSync(activeFile, "utf8").trim();
      if (activeName && /^[a-zA-Z0-9._-]+$/.test(activeName)) {
        return path.join(FACTORY_ROOT, ".projects", activeName);
      }
    }
    const projectsDir = path.join(FACTORY_ROOT, ".projects");
    if (fs.existsSync(projectsDir)) {
      const dirs = fs
        .readdirSync(projectsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith("."))
        .map((d) => path.join(projectsDir, d.name));
      if (dirs.length === 1) return dirs[0];
      if (dirs.length > 1) {
        throw new Error(
          `PROJECT_ROOT is not configured and multiple projects exist in .projects/ (${dirs.map((d) => path.basename(d)).join(", ")}). Pass project_root or set PROJECT_ROOT.`
        );
      }
    }
    throw new Error("PROJECT_ROOT is not configured to a concrete project path (no project found in .projects/).");
  }
  return path.isAbsolute(raw) ? raw : path.resolve(FACTORY_ROOT, raw);
}

function loadAgentPolicy(callerAgentId) {
  if (!callerAgentId || typeof callerAgentId !== "string") {
    throw new Error("POLICY_VIOLATION: caller_agent_id is required.");
  }
  const policyFile = path.join(getAgentsDir(), `${callerAgentId}.yaml`);
  if (!fs.existsSync(policyFile)) {
    throw new Error(`POLICY_VIOLATION: Unknown caller_agent_id '${callerAgentId}'.`);
  }
  const py = fs.existsSync(VENV_PYTHON) ? VENV_PYTHON : "python3";
  const out = execFileSync(
    py,
    ["-c", "import json, sys, yaml; print(json.dumps(yaml.safe_load(open(sys.argv[1]))))", policyFile],
    { encoding: "utf-8" }
  );
  return JSON.parse(out);
}

function globToRegex(glob) {
  const clean = glob.replace(/\s*\(W\)\s*$/, "").trim();
  const escaped = clean
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*\//g, "__GLOBSTAR_SLASH__")
    .replace(/\*\*/g, "__GLOBSTAR__")
    .replace(/\*/g, "[^/]*")
    .replace(/__GLOBSTAR_SLASH__/g, "(?:.*/)?")
    .replace(/__GLOBSTAR__/g, ".*");
  return new RegExp(`^${escaped}$`);
}

function matchesAny(relPath, globs) {
  const norm = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  return (globs || []).some((g) => !g.trim().startsWith("!") && globToRegex(g).test(norm));
}

function matchesDeny(relPath, globs, mode = "read") {
  const norm = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  let denied = false;
  for (const raw of globs || []) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const isNeg = trimmed.startsWith("!");
    const body = isNeg ? trimmed.slice(1).trim() : trimmed;
    const writeOnly = /\(W\)\s*$/.test(body);
    if (writeOnly && mode !== "write") continue;
    if (globToRegex(body).test(norm)) {
      denied = !isNeg;
    }
  }
  return denied;
}

function getCounterFile(projectRoot, callerAgentId = "default") {
  const hash = crypto.createHash("sha256").update(path.resolve(projectRoot)).digest("hex").slice(0, 12);
  const safeAgent = String(callerAgentId || "default").replace(/[^a-zA-Z0-9_-]/g, "_");
  return path.join(os.tmpdir(), `aidlc-tool-cap-${hash}-${safeAgent}.json`);
}

function resetToolCallCounter(projectRoot) {
  try {
    const hash = crypto.createHash("sha256").update(path.resolve(projectRoot)).digest("hex").slice(0, 12);
    const prefix = `aidlc-tool-cap-${hash}`;
    for (const name of fs.readdirSync(os.tmpdir())) {
      if (name.startsWith(prefix) && name.endsWith(".json")) {
        fs.unlinkSync(path.join(os.tmpdir(), name));
      }
    }
  } catch {
    // ignore
  }
}

function findActiveIssueId(projectRoot) {
  const backlogDir = path.join(projectRoot, ".backlog");
  if (!fs.existsSync(backlogDir)) return null;
  const active = [];
  for (const name of fs.readdirSync(backlogDir)) {
    if (!name.endsWith(".md")) continue;
    const text = fs.readFileSync(path.join(backlogDir, name), "utf-8");
    const m = text.match(/^---\r?\n[\s\S]*?\bstatus:\s*([^\r\n#]+)/m);
    const st = m ? m[1].trim().replace(/^["']|["']$/g, "") : "";
    if (st && !["Draft", "Deployed_Dev", "Paused_System_Error", "Blocked_Circuit_Breaker"].includes(st)) {
      active.push(name.replace(/\.md$/, ""));
    }
  }
  return active.length === 1 ? active[0] : null;
}

function trackToolCall(projectRoot, callerAgentId, { issueId = null, reset = false } = {}) {
  if (reset) {
    resetToolCallCounter(projectRoot);
    return 0;
  }
  const cap = parseInt(process.env.AIDLC_TOOL_CALL_CAP || "15", 10);
  if (!Number.isFinite(cap) || cap <= 0) return 0;
  const counterFile = getCounterFile(projectRoot, callerAgentId);
  let count = 0;
  try {
    if (fs.existsSync(counterFile)) {
      count = JSON.parse(fs.readFileSync(counterFile, "utf-8")).count || 0;
    }
  } catch {
    count = 0;
  }
  count += 1;
  if (count > cap) {
    try {
      if (fs.existsSync(counterFile)) fs.unlinkSync(counterFile);
    } catch {
      // ignore
    }
    const targetIssue = issueId || findActiveIssueId(projectRoot);
    if (targetIssue) {
      const py = fs.existsSync(VENV_PYTHON) ? VENV_PYTHON : "python3";
      const serverPy = path.join(FACTORY_ROOT, "mcp-servers", "aidlc-state", "server.py");
      try {
        execFileSync(
          py,
          [
            "-c",
            "import sys; sys.path.insert(0, sys.argv[1]); import server; print(server.record_system_retry(sys.argv[2], sys.argv[3], sys.argv[4], project_root=sys.argv[5]))",
            path.dirname(serverPy),
            callerAgentId,
            targetIssue,
            `Exceeded ${cap} consecutive shell/filesystem tool calls without passing tests or advancing state`,
            projectRoot,
          ],
          { encoding: "utf-8" }
        );
      } catch {
        // best-effort state update
      }
    }
    throw new Error(`TOOL_CALL_CAP_EXCEEDED: Exceeded ${cap} consecutive tool calls without passing tests or advancing state.`);
  }
  fs.writeFileSync(counterFile, JSON.stringify({ count, caller_agent_id: callerAgentId }), "utf-8");
  return count;
}

module.exports = {
  FACTORY_ROOT,
  loadAgentPolicy,
  resolveProjectRoot,
  matchesAny,
  matchesDeny,
  trackToolCall,
  resetToolCallCounter,
};
