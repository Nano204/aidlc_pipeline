#!/usr/bin/env node
"use strict";

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { CallToolRequestSchema, ListToolsRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const { loadAgentPolicy, resolveProjectRoot } = require("../policy-loader");

const CODE_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".py"]);

function walkCodeFiles(dir, root, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", ".venv", "dist", ".next"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkCodeFiles(full, root, out);
    else if (CODE_EXTS.has(path.extname(entry.name))) {
      out.push(path.relative(root, full).replace(/\\/g, "/"));
    }
  }
  return out;
}

function extractImports(filePath, root) {
  const content = fs.readFileSync(path.join(root, filePath), "utf-8");
  const imports = [];
  const jsRe = /(?:(?:import|export)\s+[\s\S]*?\s+from\s+|require\s*\(\s*|import\s*\(\s*)["']([^"']+)["']/g;
  const pyRe = /^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm;
  let m;
  while ((m = jsRe.exec(content)) !== null) imports.push({ spec: m[1], kind: "js" });
  while ((m = pyRe.exec(content)) !== null) imports.push({ spec: m[1] || m[2], kind: "py" });
  return imports;
}

function analyzeDiffImpact({ caller_agent_id, base_ref = "dev", project_root }) {
  loadAgentPolicy(caller_agent_id);
  const root = resolveProjectRoot(project_root);
  let changed = [];
  let diffError = false;
  try {
    const diffOut = execFileSync("git", ["-C", root, "diff", "--name-only", `${base_ref}..HEAD`], { encoding: "utf-8" });
    changed = diffOut.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } catch {
    changed = [];
    diffError = true;
  }

  const allFiles = walkCodeFiles(root, root);
  const reverseDeps = new Map();
  const addRevDep = (target, importer) => {
    if (!reverseDeps.has(target)) reverseDeps.set(target, new Set());
    reverseDeps.get(target).add(importer);
  };

  for (const f of allFiles) {
    for (const { spec, kind } of extractImports(f, root)) {
      if (kind === "py") {
        addRevDep(spec.replace(/\./g, "/"), f);
      } else if (spec.startsWith(".")) {
        const norm = path.posix.normalize(path.posix.join(path.posix.dirname(f), spec));
        addRevDep(norm, f);
        addRevDep(`${norm}/index`, f);
      } else if (spec.startsWith("@/") || spec.startsWith("src/")) {
        const stripped = spec.replace(/^@\//, "").replace(/^src\//, "");
        addRevDep(stripped, f);
        addRevDep(`src/${stripped}`, f);
      } else {
        addRevDep(spec, f);
      }
    }
  }

  const impacted = new Set(changed);
  const queue = [...changed];
  while (queue.length > 0) {
    const curr = queue.shift();
    const noExt = curr.replace(/\.[^.]+$/, "");
    for (const [key, importers] of reverseDeps.entries()) {
      if (key === curr || key === noExt || noExt.endsWith(`/${key}`) || noExt === key) {
        for (const imp of importers) {
          if (!impacted.has(imp)) {
            impacted.add(imp);
            queue.push(imp);
          }
        }
      }
    }
  }

  const impactedList = Array.from(impacted);
  const impactedTests = impactedList.filter((f) => {
    const base = path.basename(f);
    return (
      f.includes("tests/") ||
      /\.(spec|test)\.(ts|tsx|js|jsx|mjs)$/.test(f) ||
      /^test_.*\.py$/.test(base) ||
      /_test\.py$/.test(base)
    );
  });
  const recommendFull =
    diffError ||
    impactedList.length > 5 ||
    changed.some((f) => (f.includes("specs/") && !f.startsWith("specs/mockups/")) || f.includes("auth") || f.includes("schema"));

  return {
    changed_files: changed,
    impacted_files: impactedList,
    impacted_tests: impactedTests,
    recommend_full_regression: recommendFull,
    ...(diffError ? { diff_error: true } : {}),
  };
}

async function main() {
  const server = new Server({ name: "codegraph", version: "1.0.0" }, { capabilities: { tools: {} } });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: "analyze_diff_impact",
        description: "Analyze git diff reverse-dependency impact for QA Regression.",
        inputSchema: {
          type: "object",
          properties: {
            caller_agent_id: { type: "string" },
            base_ref: { type: "string" },
            project_root: { type: "string" },
          },
          required: ["caller_agent_id"],
        },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    if (req.params.name === "analyze_diff_impact") {
      return { content: [{ type: "text", text: JSON.stringify(analyzeDiffImpact(req.params.arguments)) }] };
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

module.exports = { analyzeDiffImpact };
