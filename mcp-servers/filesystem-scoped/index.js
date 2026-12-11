#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { CallToolRequestSchema, ListToolsRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const { loadAgentPolicy, resolveProjectRoot, matchesAny, matchesDeny, trackToolCall } = require("../policy-loader");

function isSecretEnvPath(relPath) {
  const norm = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  const base = path.basename(norm);
  if (base === ".env.example") return false;
  if (base === ".env" || base.startsWith(".env.")) return true;
  if (norm.startsWith(".git/") || norm === ".git") return true;
  if ((norm.startsWith(".ver/") || norm === ".ver") && norm !== ".ver/aidlc_system_architecture_v1_0_en.md") return true;
  return false;
}

function isDeniedByEnv(relPath) {
  const raw = process.env.MCP_FS_DENY_GLOBS || "";
  if (!raw.trim()) return false;
  const globs = raw.split(",").map((s) => s.trim()).filter(Boolean);
  return matchesDeny(relPath, globs, "read");
}

function backlogHasIssues(root) {
  const backlogDir = path.join(root, ".backlog");
  return fs.existsSync(backlogDir) && fs.readdirSync(backlogDir).some((f) => f.endsWith(".md"));
}

function allBacklogIssuesAreDraft(root) {
  const backlogDir = path.join(root, ".backlog");
  if (!fs.existsSync(backlogDir)) return true;
  const files = fs.readdirSync(backlogDir).filter((f) => f.endsWith(".md"));
  return files.every((f) => extractStatusFromContent(fs.readFileSync(path.join(backlogDir, f), "utf-8")) === "Draft");
}

function extractStatusFromContent(content) {
  const m = content.match(/^---\r?\n[\s\S]*?\bstatus:\s*([^\r\n#]+)/m);
  return m ? m[1].trim().replace(/^["']|["']$/g, "") : null;
}

function resolveLiveIssueStatus(root, issueId, providedStatus) {
  if (issueId) {
    const clean = issueId.endsWith(".md") ? issueId : `${issueId}.md`;
    const issueFile = path.join(root, ".backlog", clean);
    if (!fs.existsSync(issueFile)) {
      throw new Error(`ISSUE_NOT_FOUND: '${clean}' does not exist in .backlog/`);
    }
    return extractStatusFromContent(fs.readFileSync(issueFile, "utf-8"));
  }
  if (backlogHasIssues(root)) {
    return allBacklogIssuesAreDraft(root) ? "Draft" : null;
  }
  return providedStatus || null;
}

const ACTIVE_BUILD_QA_STATUSES = new Set([
  "BE_In_Progress",
  "BE_Gate2_Pending",
  "BE_In_QA",
  "FE_In_Progress",
  "FE_Gate2_Pending",
  "FE_In_QA",
]);

function hasActiveBuildOrQaIssue(root) {
  const backlogDir = path.join(root, ".backlog");
  if (!fs.existsSync(backlogDir)) return false;
  const files = fs.readdirSync(backlogDir).filter((f) => f.endsWith(".md"));
  return files.some((f) => ACTIVE_BUILD_QA_STATUSES.has(extractStatusFromContent(fs.readFileSync(path.join(backlogDir, f), "utf-8"))));
}

function assertSpecsWritable(root, rel, callerAgentId, issueStatus, issueId) {
  if (!rel.startsWith("specs/") || callerAgentId === "scribe") return;
  const liveStatus = resolveLiveIssueStatus(root, issueId, issueStatus);
  if (liveStatus && liveStatus !== "Draft") {
    throw new Error(`ACCESS_DENIED: specs/ is frozen (RO) outside Draft (current: ${liveStatus})`);
  }
  if (!liveStatus && backlogHasIssues(root)) {
    throw new Error("ACCESS_DENIED: specs/ write requires issue_id pointing to a Draft issue when .backlog/ has issues.");
  }
  if (!rel.startsWith("specs/mockups/") && hasActiveBuildOrQaIssue(root)) {
    throw new Error("ACCESS_DENIED: shared specs/ are frozen while another issue is in active build or QA.");
  }
}

function readFileScoped({ caller_agent_id, file_path, project_root }) {
  const policy = loadAgentPolicy(caller_agent_id);
  const root = resolveProjectRoot(project_root);
  const abs = path.resolve(root, file_path);
  const rel = path.relative(root, abs).replace(/\\/g, "/");
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`ACCESS_DENIED: Path escapes PROJECT_ROOT (${file_path})`);
  }
  if (isSecretEnvPath(rel) || isDeniedByEnv(rel)) {
    throw new Error(`ACCESS_DENIED: Secret/protected file blocked (${rel})`);
  }
  const fsPol = policy.permissions.filesystem;
  if (matchesDeny(rel, fsPol.deny, "read")) {
    throw new Error(`ACCESS_DENIED: '${caller_agent_id}' is denied read access to '${rel}'`);
  }
  const canRead = matchesAny(rel, fsPol.rw) || matchesAny(rel, fsPol.ro);
  if (!canRead) {
    throw new Error(`ACCESS_DENIED: '${caller_agent_id}' lacks RO/RW access to '${rel}'`);
  }
  return fs.readFileSync(abs, "utf-8");
}

function writeFileScoped({ caller_agent_id, file_path, content, issue_status, issue_id, project_root }) {
  const policy = loadAgentPolicy(caller_agent_id);
  const root = resolveProjectRoot(project_root);
  const abs = path.resolve(root, file_path);
  const rel = path.relative(root, abs).replace(/\\/g, "/");
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`ACCESS_DENIED: Path escapes PROJECT_ROOT (${file_path})`);
  }
  if (isSecretEnvPath(rel) || isDeniedByEnv(rel)) {
    throw new Error(`ACCESS_DENIED: Secret/protected file blocked (${rel})`);
  }
  if (rel === ".agents" || rel.startsWith(".agents/")) {
    throw new Error(`ACCESS_DENIED: .agents/ is read-only for agents (${rel})`);
  }
  const fsPol = policy.permissions.filesystem;
  assertSpecsWritable(root, rel, caller_agent_id, issue_status, issue_id);
  if (matchesDeny(rel, fsPol.deny, "write")) {
    throw new Error(`ACCESS_DENIED: '${caller_agent_id}' is denied write access to '${rel}'`);
  }
  const liveStatus = resolveLiveIssueStatus(root, issue_id, issue_status);
  const isPhase0 = !liveStatus && !backlogHasIssues(root);
  const effectiveStatus = isPhase0 ? "Draft" : liveStatus;
  const overrideGlobs = (fsPol.state_rw_overrides && effectiveStatus && fsPol.state_rw_overrides[effectiveStatus]) || [];
  const canWrite = matchesAny(rel, fsPol.rw) || matchesAny(rel, overrideGlobs);
  if (!canWrite) {
    throw new Error(`ACCESS_DENIED: '${caller_agent_id}' lacks RW access to '${rel}'`);
  }
  if (rel.startsWith(".backlog/") && rel.endsWith(".md") && fs.existsSync(abs)) {
    const oldStatus = extractStatusFromContent(fs.readFileSync(abs, "utf-8"));
    const newStatus = extractStatusFromContent(content);
    if (oldStatus && newStatus && oldStatus !== newStatus) {
      throw new Error(`ACCESS_DENIED: Issue status ('${oldStatus}' -> '${newStatus}') can only be mutated via aidlc-state.`);
    }
  }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf-8");
  trackToolCall(root, caller_agent_id, { issueId: issue_id || null });
  return { status: "ok", path: rel };
}

function deleteFileScoped({ caller_agent_id, file_path, issue_status, issue_id, project_root }) {
  const policy = loadAgentPolicy(caller_agent_id);
  const root = resolveProjectRoot(project_root);
  const abs = path.resolve(root, file_path);
  const rel = path.relative(root, abs).replace(/\\/g, "/");
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`ACCESS_DENIED: Path escapes PROJECT_ROOT (${file_path})`);
  }
  if (isSecretEnvPath(rel) || isDeniedByEnv(rel)) {
    throw new Error(`ACCESS_DENIED: Secret/protected file blocked (${rel})`);
  }
  if (rel === ".agents" || rel.startsWith(".agents/")) {
    throw new Error(`ACCESS_DENIED: .agents/ is read-only for agents (${rel})`);
  }
  const fsPol = policy.permissions.filesystem;
  assertSpecsWritable(root, rel, caller_agent_id, issue_status, issue_id);
  if (matchesDeny(rel, fsPol.deny, "write")) {
    throw new Error(`ACCESS_DENIED: '${caller_agent_id}' is denied delete access to '${rel}'`);
  }
  const liveStatus = resolveLiveIssueStatus(root, issue_id, issue_status);
  const isPhase0 = !liveStatus && !backlogHasIssues(root);
  const effectiveStatus = isPhase0 ? "Draft" : liveStatus;
  const overrideGlobs = (fsPol.state_rw_overrides && effectiveStatus && fsPol.state_rw_overrides[effectiveStatus]) || [];
  const canWrite = matchesAny(rel, fsPol.rw) || matchesAny(rel, overrideGlobs);
  if (!canWrite) {
    throw new Error(`ACCESS_DENIED: '${caller_agent_id}' lacks RW/delete access to '${rel}'`);
  }
  if (!fs.existsSync(abs)) {
    trackToolCall(root, caller_agent_id, { issueId: issue_id || null });
    return { status: "ok", deleted: rel, note: "already_absent" };
  }
  fs.unlinkSync(abs);
  trackToolCall(root, caller_agent_id, { issueId: issue_id || null });
  return { status: "ok", deleted: rel };
}

function listDirScoped({ caller_agent_id, dir_path, project_root }) {
  const policy = loadAgentPolicy(caller_agent_id);
  const root = resolveProjectRoot(project_root);
  const abs = path.resolve(root, dir_path || ".");
  const rel = path.relative(root, abs).replace(/\\/g, "/");
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`ACCESS_DENIED: Path escapes PROJECT_ROOT (${dir_path})`);
  }
  const envNoList = (process.env.MCP_FS_NO_LIST_DIRS || "specs/mockups")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const roleNoList = (policy.permissions.filesystem.no_list_dirs || []).map((s) => s.trim()).filter(Boolean);
  const noList = [...new Set([...envNoList, ...roleNoList])];
  if (
    noList.some((d) => rel === d || rel.startsWith(`${d}/`)) ||
    rel === ".ver" ||
    rel.startsWith(".ver/") ||
    rel === ".git" ||
    rel.startsWith(".git/")
  ) {
    throw new Error(`LIST_DIR_DENIED: Directory listing forbidden for '${rel}'`);
  }
  const fsPol = policy.permissions.filesystem;
  if (rel && rel !== ".") {
    const probe = `${rel}/__probe__`;
    if (matchesDeny(rel, fsPol.deny, "read") || matchesDeny(probe, fsPol.deny, "read")) {
      throw new Error(`LIST_DIR_DENIED: '${caller_agent_id}' is denied access to directory '${rel}'`);
    }
    const allowedGlobs = [...(fsPol.rw || []), ...(fsPol.ro || [])];
    const hasAccess =
      matchesAny(rel, allowedGlobs) ||
      matchesAny(probe, allowedGlobs) ||
      allowedGlobs.some((g) => g.replace(/^\.\//, "").startsWith(`${rel}/`));
    if (!hasAccess) {
      throw new Error(`LIST_DIR_DENIED: '${caller_agent_id}' lacks RO/RW access to directory '${rel}'`);
    }
  }
  return fs.readdirSync(abs);
}

async function main() {
  const server = new Server({ name: "filesystem-scoped", version: "1.0.0" }, { capabilities: { tools: {} } });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: "read_file",
        description: "Read a file within PROJECT_ROOT subject to role policy and secret isolation.",
        inputSchema: {
          type: "object",
          properties: {
            caller_agent_id: { type: "string" },
            file_path: { type: "string" },
            project_root: { type: "string" },
          },
          required: ["caller_agent_id", "file_path"],
        },
      },
      {
        name: "write_file",
        description: "Write a file within PROJECT_ROOT subject to role policy and specs freeze.",
        inputSchema: {
          type: "object",
          properties: {
            caller_agent_id: { type: "string" },
            file_path: { type: "string" },
            content: { type: "string" },
            issue_status: { type: "string" },
            issue_id: { type: "string" },
            project_root: { type: "string" },
          },
          required: ["caller_agent_id", "file_path", "content"],
        },
      },
      {
        name: "delete_file",
        description: "Delete a file within PROJECT_ROOT subject to role RW policy and specs freeze (e.g. scribe mockup purge).",
        inputSchema: {
          type: "object",
          properties: {
            caller_agent_id: { type: "string" },
            file_path: { type: "string" },
            issue_status: { type: "string" },
            issue_id: { type: "string" },
            project_root: { type: "string" },
          },
          required: ["caller_agent_id", "file_path"],
        },
      },
      {
        name: "list_dir",
        description: "List directory entries within PROJECT_ROOT (blocks specs/mockups and restricted dirs).",
        inputSchema: {
          type: "object",
          properties: {
            caller_agent_id: { type: "string" },
            dir_path: { type: "string" },
            project_root: { type: "string" },
          },
          required: ["caller_agent_id", "dir_path"],
        },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const { name, arguments: args } = req.params;
    if (name === "read_file") {
      return { content: [{ type: "text", text: readFileScoped(args) }] };
    }
    if (name === "write_file") {
      return { content: [{ type: "text", text: JSON.stringify(writeFileScoped(args)) }] };
    }
    if (name === "delete_file") {
      return { content: [{ type: "text", text: JSON.stringify(deleteFileScoped(args)) }] };
    }
    if (name === "list_dir") {
      return { content: [{ type: "text", text: JSON.stringify(listDirScoped(args)) }] };
    }
    throw new Error(`Unknown tool: ${name}`);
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

module.exports = { readFileScoped, writeFileScoped, deleteFileScoped, listDirScoped, isSecretEnvPath };
