# AIDLC Factory

An AI-Driven Lifecycle (AIDLC) multi-agent software factory. It orchestrates specialized agent roles through a deterministic 7-stage sequential pipeline (`Draft` → `Gate1_Pending` → `BE_In_Progress` → `BE_In_QA` → `FE_In_Progress` → `FE_In_QA` → `Gate3_Pending` → `Ready_for_Dev` → `Deployed_Dev`) with scoped MCP servers, centralized model governance, and strict secret/directory isolation.

See [`AGENTS.md`](AGENTS.md) for the full factory constitution and state machine rules.

---

## Prerequisites

Ensure the following tools are installed on your machine:

- **Git** `>= 2.38`
- **Node.js** `>= 20` and **npm**
- **Python** `>= 3.11` (with `venv` and `pip`)
- **Docker** & **Docker Compose** (for isolated QA environments via `scripts/qa-env-up.sh`)
- **Antigravity** (or an MCP-compatible client)

---

## Repository Structure

```text
aidlc/
├── AGENTS.md          # Factory constitution, state machine, and security rules
├── tiers.yaml         # Centralized model & thinking_level mapping
├── .agents/
│   ├── agents/          # Auto-generated Antigravity subagent definitions (synced from agents/*.yaml)
│   └── mcp_config.json  # Scoped MCP server configuration
├── .aiignore          # AI access exclusions (.env*, .ver/* except v1.0 EN spec)
├── .gitignore         # Git exclusions (.projects/*, node_modules/, .venv/, .env*)
├── agents/            # Per-role YAML policies (architect, backend_dev, frontend_dev, qa_*, scribe, devops, ux_ui_designer)
├── playbooks/         # Operational workflows (project-kickoff, onboard-existing-project, dispatch-issue, etc.)
├── skills/            # Reusable agent skills and embedded templates/checklists
├── scripts/           # Deterministic helper scripts (qa-env-up.sh, qa-env-down.sh, notify-po.sh)
├── mcp-servers/       # Scoped MCP servers (filesystem-scoped, shell-runner, git-scoped, aidlc-state, codegraph)
├── .projects/         # Isolated product monorepos (.projects/<project-name>)
└── .ver/              # Architecture specs & build history (restricted; only aidlc_system_architecture_v1_0_en.md is exposed)
```

---

## Setup After Cloning

1. **Clone the repository**
   ```bash
   git clone <repo-url> aidlc
   cd aidlc
   ```

2. **Install Node.js MCP dependencies**
   ```bash
   cd mcp-servers
   npm install
   cd ..
   ```

3. **Create the Python virtual environment for `aidlc-state`**
   ```bash
   python3 -m venv mcp-servers/.venv
   mcp-servers/.venv/bin/pip install mcp pyyaml
   ```

4. **Ensure helper scripts are executable**
   ```bash
   chmod +x scripts/*.sh
   ```

5. **Verify the local setup**
   ```bash
   mcp-servers/.venv/bin/python -c "import mcp, yaml; print('Python MCP OK')"
   node -c mcp-servers/filesystem-scoped/index.js
   node -c mcp-servers/shell-runner/index.js
   node -c mcp-servers/git-scoped/index.js
   node -c mcp-servers/codegraph/index.js
   ```

---

## Configuration

### 1. MCP Registration (`.agents/mcp_config.json`)
`.agents/mcp_config.json` defines the factory's 6 MCP servers using relative paths from the `aidlc/` root:
- `filesystem` (`mcp-servers/filesystem-scoped/index.js`)
- `shell` (`mcp-servers/shell-runner/index.js`)
- `git` (`mcp-servers/git-scoped/index.js`)
- `aidlc-state` (`mcp-servers/.venv/bin/python mcp-servers/aidlc-state/server.py`)
- `browser` (`npx -y @playwright/mcp@latest --headless --isolated`)
- `codegraph` (`mcp-servers/codegraph/index.js`)

When binding a product monorepo, set `PROJECT_ROOT` (or replace `${PROJECT}`) to `.projects/<project-name>`. For the `browser` MCP, ensure Playwright Chromium is installed (`npx playwright install chromium`).

### 2. Model Governance (`tiers.yaml`) & Agent Sync
Edit `tiers.yaml` to configure the `primary` / `fallback` model names and `thinking_level` (`extra_high`, `high`, `medium`, `low`, `off`) for `tier_1`, `tier_2`, `tier_2_multimodal`, and `tier_3`. Agent policies in `agents/*.yaml` reference these tier keys rather than hardcoding model IDs.

Whenever you add, remove, or edit a role in `agents/*.yaml`, regenerate and verify the 1:1 Antigravity subagent definitions in `.agents/agents/*.md`:
```bash
mcp-servers/.venv/bin/python scripts/sync-agents.py
mcp-servers/.venv/bin/python scripts/sync-agents.py --check
```

---

## Usage

### Starting or Onboarding a Product
Product repositories live under `.projects/<project-name>` (ignored by the factory `.gitignore`).
- **New project:** Follow `playbooks/project-kickoff.md`.
- **Existing project:** Follow `playbooks/onboard-existing-project.md`.

### Product Owner Gate CLI (`cli.py`)
In `Normal` and `Guided` governance modes, human Product Owner approvals and rejections are executed via `mcp-servers/aidlc-state/cli.py`:

```bash
# Approve a pending gate (Gate1_Pending, BE_Gate2_Pending, FE_Gate2_Pending, Gate3_Pending, Paused_System_Error)
mcp-servers/.venv/bin/python mcp-servers/aidlc-state/cli.py approve <issue_id> --project .projects/<project-name>

# Reject a pending gate back to a target state
mcp-servers/.venv/bin/python mcp-servers/aidlc-state/cli.py reject <issue_id> --target Draft --reason "Reason here" --project .projects/<project-name>
```

### QA Environment Helpers
```bash
./scripts/qa-env-up.sh
./scripts/qa-env-down.sh
```

---

## Security & Isolation
- **Secret Isolation:** `**/.env` and `**/.env.*` (except `**/.env.example`) are blocked across `.gitignore`, `.aiignore`, `filesystem-scoped`, and `shell-runner`.
- **`.ver/` Isolation:** All agents and general AI are blocked from `.ver/` via `.aiignore`, `.agents/mcp_config.json` (`MCP_FS_DENY_GLOBS`), and `filesystem-scoped`, except `.ver/aidlc_system_architecture_v1_0_en.md`.
- **Branch Protection:** `main` and `dev` are protected against writes from any role other than `devops`.
