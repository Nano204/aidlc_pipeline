"use strict";

const { execFileSync } = require("child_process");
const fs = require("fs");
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
    throw new Error("PROJECT_ROOT is not configured to a concrete project path.");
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

module.exports = {
  FACTORY_ROOT,
  loadAgentPolicy,
  resolveProjectRoot,
  matchesAny,
  matchesDeny,
};
