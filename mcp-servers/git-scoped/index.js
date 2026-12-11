#!/usr/bin/env node
"use strict";

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { CallToolRequestSchema, ListToolsRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const { loadAgentPolicy, resolveProjectRoot, matchesAny } = require("../policy-loader");

function runGit(root, args) {
  return execFileSync("git", ["-C", root, ...args], { encoding: "utf-8" }).trim();
}

function getCurrentBranch(root) {
  return runGit(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
}

function assertSafeRef(ref) {
  if (!ref || typeof ref !== "string" || ref.startsWith("-") || /[\s;&|`$]/.test(ref)) {
    throw new Error(`INVALID_REF: Unsafe git ref '${ref}'`);
  }
}

function normalizeAndValidatePath(root, filePath, callerAgentId) {
  const abs = path.resolve(root, filePath);
  const rel = path.relative(root, abs).replace(/\\/g, "/");
  if (!rel || rel === "." || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`POLICY_VIOLATION: Path escapes PROJECT_ROOT (${filePath})`);
  }
  const base = path.basename(rel);
  if ((base === ".env" || base.startsWith(".env.")) && base !== ".env.example") {
    throw new Error(`POLICY_VIOLATION: Cannot stage secret file '${rel}'`);
  }
  if (base === ".env.example" && callerAgentId !== "devops") {
    throw new Error(`POLICY_VIOLATION: Only 'devops' may stage '${rel}'`);
  }
  if (rel === ".git" || rel.startsWith(".git/") || rel === ".agents" || rel.startsWith(".agents/")) {
    throw new Error(`POLICY_VIOLATION: Protected path cannot be staged '${rel}'`);
  }
  return rel;
}

function isTrackedInGit(root, rel) {
  try {
    runGit(root, ["ls-files", "--error-unmatch", "--", rel]);
    return true;
  } catch {
    return false;
  }
}

function gitCommitScoped({ caller_agent_id, files, message, project_root }) {
  const policy = loadAgentPolicy(caller_agent_id);
  const gitPol = policy.permissions.git;
  if (!gitPol || gitPol.mode === "disabled" || gitPol.mode === "ro") {
    throw new Error(`POLICY_VIOLATION: Git writes disabled for '${caller_agent_id}'.`);
  }
  const root = resolveProjectRoot(project_root);
  const branch = getCurrentBranch(root);
  const protectedBranches = (process.env.PROTECTED_BRANCHES || "main,dev").split(",").map((s) => s.trim());
  const roleProtected = gitPol.protected_branches || [];
  if ((caller_agent_id !== "devops" && protectedBranches.includes(branch)) || roleProtected.includes(branch)) {
    throw new Error(`POLICY_VIOLATION: Cannot commit to protected branch '${branch}' as '${caller_agent_id}'.`);
  }
  if (!matchesAny(branch, gitPol.allowed_branches || [])) {
    throw new Error(`POLICY_VIOLATION: Branch '${branch}' not allowed for '${caller_agent_id}'.`);
  }
  const stageGlobs = gitPol.stage_globs || [];
  const normFiles = [];
  for (const f of files) {
    const rel = normalizeAndValidatePath(root, f, caller_agent_id);
    if (!matchesAny(rel, stageGlobs)) {
      throw new Error(`POLICY_VIOLATION: File '${rel}' outside stage_globs for '${caller_agent_id}'.`);
    }
    if (fs.existsSync(path.join(root, rel)) || isTrackedInGit(root, rel)) {
      normFiles.push(rel);
    }
  }
  if (normFiles.length === 0) {
    return { status: "noop", branch, files: [], output: "No matching files to stage" };
  }
  runGit(root, ["add", "--", ...normFiles]);
  try {
    runGit(root, ["diff", "--cached", "--quiet"]);
    return { status: "noop", branch, files: normFiles, output: "Nothing to commit" };
  } catch {
    // staged diff exists
  }
  const sig = `Signed-off-by: ${caller_agent_id}`;
  const trimmed = (message || "").trimEnd();
  const signedMessage = trimmed.endsWith(sig) ? trimmed : `${trimmed}\n\n${sig}`;
  const out = runGit(root, ["commit", "-m", signedMessage]);
  return { status: "ok", branch, files: normFiles, output: out };
}

function gitMergeToDev({ caller_agent_id, branch, project_root }) {
  loadAgentPolicy(caller_agent_id);
  if (caller_agent_id !== "devops") {
    throw new Error("POLICY_VIOLATION: Only 'devops' may merge into protected branch 'dev'.");
  }
  assertSafeRef(branch);
  if (!branch.startsWith("feat/issue-")) {
    throw new Error(`POLICY_VIOLATION: Only 'feat/issue-*' branches may be merged via git_merge_to_dev (got '${branch}').`);
  }
  const root = resolveProjectRoot(project_root);
  const hash = branch.replace(/^feat\/issue-/, "");
  const tag = `certified/issue-${hash}`;

  try {
    runGit(root, ["rev-parse", "--verify", tag]);
    runGit(root, ["merge-base", "--is-ancestor", tag, branch]);
  } catch {
    throw new Error(`CERTIFICATION_ERROR: Tag '${tag}' is missing or not an ancestor of '${branch}'.`);
  }

  const postTagFiles = runGit(root, ["diff", "--name-only", `${tag}..${branch}`])
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const nonBacklog = postTagFiles.filter((f) => !f.startsWith(".backlog/"));
  if (nonBacklog.length > 0) {
    throw new Error(`CERTIFICATION_ERROR: Non-.backlog/ changes exist after '${tag}': ${nonBacklog.join(", ")}`);
  }

  runGit(root, ["checkout", "dev"]);
  const out = runGit(root, ["merge", "--no-ff", branch]);
  runGit(root, ["branch", "-d", branch]);
  return { status: "ok", merged: branch, deleted_branch: branch, verified_tag: tag, output: out };
}

function gitStatusOrDiff({ caller_agent_id, mode, base_ref = "dev", target_ref = "HEAD", project_root }) {
  const policy = loadAgentPolicy(caller_agent_id);
  if (!policy.permissions.git || policy.permissions.git.mode === "disabled") {
    throw new Error(`POLICY_VIOLATION: Git access disabled for '${caller_agent_id}'.`);
  }
  const root = resolveProjectRoot(project_root);
  if (mode === "status") return runGit(root, ["status", "--short"]);
  assertSafeRef(base_ref);
  assertSafeRef(target_ref);
  if (mode === "diff") return runGit(root, ["diff", `${base_ref}..${target_ref}`]);
  if (mode === "diff_names") return runGit(root, ["diff", "--name-only", `${base_ref}..${target_ref}`]);
  if (mode === "log") return runGit(root, ["log", "-n", "20", "--oneline", target_ref]);
  if (mode === "show") return runGit(root, ["show", "--stat", target_ref]);
  if (mode === "rev_parse") return runGit(root, ["rev-parse", "--verify", target_ref]);
  if (mode === "is_ancestor") {
    try {
      runGit(root, ["merge-base", "--is-ancestor", base_ref, target_ref]);
      return "true";
    } catch {
      return "false";
    }
  }
  throw new Error(`Unsupported mode: ${mode}`);
}

function gitInitMonorepo({ caller_agent_id, project_root }) {
  loadAgentPolicy(caller_agent_id);
  if (caller_agent_id !== "devops") {
    throw new Error("POLICY_VIOLATION: Only 'devops' may initialize the product monorepo.");
  }
  const root = resolveProjectRoot(project_root);
  fs.mkdirSync(root, { recursive: true });
  if (!fs.existsSync(path.join(root, ".git"))) {
    runGit(root, ["init", "-b", "main"]);
  }
  try {
    runGit(root, ["rev-parse", "--verify", "HEAD"]);
  } catch {
    runGit(root, ["commit", "--allow-empty", "-m", "chore(init): bootstrap product monorepo"]);
  }
  try {
    runGit(root, ["rev-parse", "--verify", "dev"]);
    runGit(root, ["checkout", "dev"]);
  } catch {
    runGit(root, ["checkout", "-b", "dev"]);
  }
  return { status: "ok", branch: getCurrentBranch(root), project_root: root };
}

async function main() {
  const server = new Server({ name: "git-scoped", version: "1.0.0" }, { capabilities: { tools: {} } });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: "git_commit_scoped",
        description: "Stage and commit files matching role stage_globs on an allowed branch.",
        inputSchema: {
          type: "object",
          properties: {
            caller_agent_id: { type: "string" },
            files: { type: "array", items: { type: "string" } },
            message: { type: "string" },
            project_root: { type: "string" },
          },
          required: ["caller_agent_id", "files", "message"],
        },
      },
      {
        name: "git_merge_to_dev",
        description: "Verify certified/issue-{hash} tag, merge feature branch into dev, and delete feature branch (devops only).",
        inputSchema: {
          type: "object",
          properties: {
            caller_agent_id: { type: "string" },
            branch: { type: "string" },
            project_root: { type: "string" },
          },
          required: ["caller_agent_id", "branch"],
        },
      },
      {
        name: "git_init_monorepo",
        description: "Initialize product Git monorepo with main and dev branches (devops only).",
        inputSchema: {
          type: "object",
          properties: {
            caller_agent_id: { type: "string" },
            project_root: { type: "string" },
          },
          required: ["caller_agent_id"],
        },
      },
      {
        name: "git_inspect",
        description: "Read-only git inspection (status, diff, diff_names, log, show, rev_parse, is_ancestor).",
        inputSchema: {
          type: "object",
          properties: {
            caller_agent_id: { type: "string" },
            mode: { type: "string", enum: ["status", "diff", "diff_names", "log", "show", "rev_parse", "is_ancestor"] },
            base_ref: { type: "string" },
            target_ref: { type: "string" },
            project_root: { type: "string" },
          },
          required: ["caller_agent_id", "mode"],
        },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const { name, arguments: args } = req.params;
    if (name === "git_commit_scoped") {
      return { content: [{ type: "text", text: JSON.stringify(gitCommitScoped(args)) }] };
    }
    if (name === "git_merge_to_dev") {
      return { content: [{ type: "text", text: JSON.stringify(gitMergeToDev(args)) }] };
    }
    if (name === "git_init_monorepo") {
      return { content: [{ type: "text", text: JSON.stringify(gitInitMonorepo(args)) }] };
    }
    if (name === "git_inspect") {
      return { content: [{ type: "text", text: gitStatusOrDiff(args) }] };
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

module.exports = { gitCommitScoped, gitMergeToDev, gitInitMonorepo, gitStatusOrDiff };
