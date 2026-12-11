# AIDLC Factory Build Specification (for Antigravity Executor)

**Target Directory:** `./aidlc` (corresponds to `aidlc-root/` in *AIDLC System Architecture — v1.0 (EN)*)

**Source Specification:** *AIDLC System Architecture — v1.0 (EN)*

**Executor Agent:** Antigravity

## 1. Objective and Scope

### 1.1. What the Executor Agent Builds

The executor agent builds the complete **AIDLC Factory** inside `./aidlc`, consisting of:

1. The canonical directory tree (`AGENTS.md`, `tiers.yaml`, `.mcp.json`, `.gitignore`, `.aiignore`, `agents/`, `skills/`, `playbooks/`, `scripts/`, `mcp-servers/`, and `.projects/` placeholder).

2. The global constitution (`./aidlc/AGENTS.md`) encoding the 7-stage lifecycle, state machine, governance modes, circuit breakers, and role boundaries.

3. The centralized Tier-to-model and `thinking_level` mapping (`./aidlc/tiers.yaml`) plus all **11 canonical agent policy files** (`./aidlc/agents/<caller_agent_id>.yaml`).

4. All **operational playbooks** (`./aidlc/playbooks/*.md`) covering Phase 0 (`project-bootstrap`) and Stages 1–7.

5. All **skills** (`./aidlc/skills/<skill-name>/SKILL.md`), embedding supporting templates and binary checklists directly inside each owning skill directory (preserving the exact v1.0 Factory directory tree).

6. Deterministic helper scripts (`./aidlc/scripts/notify-po.sh`, `qa-env-up.sh`, `qa-env-down.sh`).

7. Local scoped MCP servers (`aidlc-state` + PO CLI, `filesystem-scoped`, `shell-runner`, `git-scoped`, `codegraph`) and `./aidlc/.mcp.json`.

8. End-to-end verification using a temporary `_smoke-test` project.

### 1.2. Explicitly Out of Scope

* **Real Product Repositories:** Do not scaffold or modify real application repositories in `./aidlc/.projects/`.

* **Production Cloud Deployments:** Promotion to `Prod` is strictly human-triggered outside AI agent scope.

* **Real Secrets or Credentials:** Never generate, request inside prompts, or commit real API keys, tokens, or `.env` files.

* **Unapproved External Downloads:** Never download third-party packages, binaries, or community skills without stopping at the corresponding Pause checkpoint.

### 1.3. Execution & Resumability Rules (`./aidlc/PROGRESS.md` & Idempotency)

* **State Checkpoint File (`./aidlc/PROGRESS.md`):** Created in Step 1. Before starting any step or pause, update `Current Step` in `./aidlc/PROGRESS.md`. Immediately after verifying a step's acceptance criteria, mark it `[x]` with an ISO-8601 timestamp.

* **Resuming After Interruption:** On startup, if `./aidlc/PROGRESS.md` already exists, read it first, skip all `[x]` completed steps, and resume from the first `[ ]` pending step or unresolved pause.

* **Strict Idempotency:** Every file write, directory creation (`mkdir -p`), Git init (`git init`), and dependency check must be safe to re-run without duplicating entries, corrupting YAML/JSON, or failing if artifacts already exist.

* **No Hallucinated Sources:** Any package name, version, or URL marked `VERIFY` must be confirmed with the human operator at the designated Pause before installation.

## 2. Prerequisites

### 2.1. Required Local Runtimes & Minimum Versions

| Runtime / CLI | Minimum Version | Used By | Verification Command | 
| ----- | ----- | ----- | ----- | 
| **Git** | `>= 2.38` | Factory repo, `git-scoped` MCP, `certified/issue-{hash}` tags | `git --version` | 
| **Node.js & npm** | `Node >= 20.x` | `filesystem-scoped`, `shell-runner`, `git-scoped`, `codegraph`, `@playwright/mcp` | `node -v && npm -v` | 
| **Python 3** | `Python >= 3.11` | `aidlc-state` MCP server & PO CLI (`approve` / `reject`) | `python3 --version` | 
| **Docker & Docker Compose** | `Compose v2+` | `scripts/qa-env-up.sh` and `scripts/qa-env-down.sh` | `docker compose version` | 
| **Bash** | `>= 4.x` | `scripts/*.sh` deterministic hooks | `bash --version` | 

### 2.2. Harness Requirements (Antigravity)

* Antigravity workspace opened at or containing `./aidlc`.

* Native support enabled for loading `./aidlc/AGENTS.md`, `./aidlc/tiers.yaml`, `./aidlc/.mcp.json`, subagent profiles (`tier_1`, `tier_2`, `tier_2_multimodal`, `tier_3`), and local MCP tool invocations.

### 2.3. Accounts, Permissions & Network Access

* Local filesystem write permissions on `./aidlc` and `./aidlc/.projects/`.

* Permission to run local Docker containers (`docker compose`) without root prompts blocking subshells.

* Outbound HTTPS access during **Pause 3** and **Pause 4** (only when authorized by the human operator) to fetch approved MCP SDKs, Playwright Chromium, and community skills.

## 3. Final `./aidlc` Directory Tree & File Purpose Map

### 3.1. Complete Canonical Directory Tree

```
aidlc/                                  <-- [Git 1: The AIDLC Factory (aidlc-root/)]
├── AGENTS.md                           <-- Global constitution: state machine, gates, and core rules
├── tiers.yaml                          <-- Centralized Tier-to-model (primary/fallback) & thinking_level mapping
├── PROGRESS.md                         <-- Executor build tracker, confirmed decisions, and pause log
├── .mcp.json                           <-- Technical catalog of local & standard MCP servers
├── .gitignore                          <-- Ignores /.projects, .env, node_modules, .venv
├── .aiignore                           <-- Blocks agents from reading/writing .env files
├── mcp-servers/                        <-- Local Factory MCP servers
│   ├── package.json                    <-- Node MCP server dependencies (@modelcontextprotocol/sdk)
│   ├── .venv/                          <-- Isolated Python virtual environment for aidlc-state
│   ├── aidlc-state/
│   │   ├── server.py                   <-- MCP server: get_issue_state, set_issue_status, append_handoff, log_progress
│   │   └── cli.py                      <-- Human PO CLI: approve / reject commands
│   ├── filesystem-scoped/
│   │   └── index.js                    <-- Role- and state-filtered filesystem wrapper
│   ├── shell-runner/
│   │   └── index.js                    <-- Sanitized shell runner with allowlist & secret redaction
│   ├── git-scoped/
│   │   └── index.js                    <-- Role-scoped Git wrapper + branch/tag lifecycle hooks
│   └── codegraph/
│       └── index.js                    <-- Dependency & diff impact graph server for QA Regression
├── scripts/                            <-- Deterministic helper scripts
│   ├── notify-po.sh                    <-- Product Owner notification hook
│   ├── qa-env-up.sh                    <-- Encapsulated Docker Compose startup + .env.example parity check
│   └── qa-env-down.sh                  <-- Encapsulated Docker Compose teardown
├── agents/                             <-- Per-role policies (<caller_agent_id>.yaml)
│   ├── architect.yaml
│   ├── ux_ui_designer.yaml
│   ├── backend_dev.yaml
│   ├── frontend_dev.yaml
│   ├── qa_lead.yaml
│   ├── qa_automation.yaml
│   ├── qa_manual.yaml
│   ├── qa_security.yaml
│   ├── qa_regression.yaml
│   ├── devops.yaml
│   └── scribe.yaml
├── skills/                             <-- Technical skills + embedded templates & binary checklists
│   ├── discovery-interviewer/
│   │   └── SKILL.md
│   ├── repo-analyzer/
│   │   └── SKILL.md
│   ├── issue-planner/
│   │   ├── SKILL.md
│   │   └── issue-template.md           <-- Embedded canonical YAML + Markdown issue template
│   ├── spec-auditor/
│   │   ├── SKILL.md
│   │   └── spec-audit-checklist.md     <-- Embedded Tier 1 binary checklist ([x] / [ ])
│   ├── design-system/
│   │   └── SKILL.md
│   ├── html-mockup-prototyper/
│   │   └── SKILL.md
│   ├── wireframing-flow/
│   │   └── SKILL.md
│   ├── aesthetic-guardrails/
│   │   └── SKILL.md
│   ├── onion-architecture/
│   │   └── SKILL.md
│   ├── safe-db-migrations/
│   │   └── SKILL.md
│   ├── strapi-builder/
│   │   └── SKILL.md
│   ├── api-contracts-validator/
│   │   └── SKILL.md
│   ├── web-design-guidelines/
│   │   └── SKILL.md
│   ├── angular-developer/
│   │   └── SKILL.md
│   ├── angular-new-app/
│   │   └── SKILL.md
│   ├── vercel-react-best-practices/
│   │   └── SKILL.md
│   ├── vercel-composition-patterns/
│   │   └── SKILL.md
│   ├── next-dev-loop/
│   │   └── SKILL.md
│   ├── docker-compose-orchestrator/
│   │   └── SKILL.md
│   ├── ci-cd-pipelines/
│   │   └── SKILL.md
│   ├── backup-and-recovery/
│   │   └── SKILL.md
│   ├── git-hygiene/
│   │   └── SKILL.md
│   ├── buildlog-memory-writer/
│   │   ├── SKILL.md
│   │   └── buildlog-template.md        <-- Embedded hybrid buildlog & index.md 3-line template
│   ├── backlog-gate-certifier/
│   │   ├── SKILL.md
│   │   └── handoff-template.yaml       <-- Embedded 9-field YAML handoff structure
│   ├── vitest-testing/
│   │   └── SKILL.md
│   ├── jest-testing/
│   │   └── SKILL.md
│   ├── playwright-api-testing/
│   │   └── SKILL.md
│   ├── browser-use/
│   │   └── SKILL.md
│   ├── playwright-browser/
│   │   └── SKILL.md
│   ├── owasp-security-auditor/
│   │   ├── SKILL.md
│   │   └── owasp-checklist.md          <-- Embedded Tier 1 binary security checklist ([x] / [ ])
│   ├── codegraph-impact-analyzer/
│   │   └── SKILL.md
│   ├── targeted-regression-runner/
│   │   └── SKILL.md
│   └── full-regression-runner/
│       └── SKILL.md
├── playbooks/                          <-- Step-by-step workflows and control Gates
│   ├── project-kickoff.md
│   ├── onboard-existing-project.md
│   ├── init-project-infra.md
│   ├── dispatch-issue.md
│   ├── gate1-mockup.md
│   ├── backend-build.md
│   ├── frontend-build.md
│   ├── qa-gate-pipeline.md
│   ├── e2e-exploration-loop.md
│   ├── security-triage-protocol.md
│   ├── setup-local-e2e.md
│   └── release-deploy.md
└── .projects/                          <-- Isolated product workspace (gitignored by Factory)
    └── .gitkeep

```

### 3.2. File-by-File Purpose Reference

| Path | Purpose | 
| ----- | ----- | 
| `./aidlc/AGENTS.md` | Master constitution loaded by all agents; defines states, gates, rules, and handoff protocol. | 
| `./aidlc/tiers.yaml` | Central mapping of `tier_1`, `tier_2`, `tier_2_multimodal`, and `tier_3` to `primary`/`fallback` models and `thinking_level`. | 
| `./aidlc/PROGRESS.md` | Resumable build state tracker recording completed steps, confirmed user decisions, and pauses. | 
| `./aidlc/.mcp.json` | Declares the 6 MCP servers (`filesystem`, `shell`, `git`, `aidlc-state`, `browser`, `codegraph`). | 
| `./aidlc/.gitignore` & `.aiignore` | Protects `.projects/`, `.env*`, `node_modules/`, and `.venv/` from Factory commits and agent access. | 
| `./aidlc/agents/*.yaml` | Machine-readable policy files enforced by MCP wrappers (`caller_agent_id` validation), referencing a `tier` key from `tiers.yaml`. | 
| `./aidlc/skills/*/SKILL.md` | Role capabilities, instructions, and embedded templates/checklists (`issue`, `buildlog`, `handoff`, binary audits). | 
| `./aidlc/playbooks/*.md` | Deterministic execution procedures for Phase 0 and Stages 1–7. | 
| `./aidlc/scripts/*.sh` | Stack-agnostic shell wrappers for PO notifications and QA Docker Compose lifecycle. | 
| `./aidlc/mcp-servers/*` | Local MCP wrappers enforcing path globs, branch locks, secret redaction, state transitions, and CodeGraph. | 

## 4. Ordered Build Steps

> ⏸ PAUSE 1
>
> * **What I need you to do:** Confirm that Git, Node.js (`>= 20`), Python 3 (`>= 3.11`), Docker Compose (`v2+`), and Bash are installed in your local/WSL environment, and grant Antigravity read/write access to `./aidlc`.
>
> * **Why:** The executor agent cannot install system-level runtimes or elevate host/Docker daemon permissions.
>
> * **How to do it:** Run `git --version && node -v && python3 --version && docker compose version && bash --version` in your terminal. Install any missing tool from its official site: Git (`https://git-scm.com/`), Node.js (`https://nodejs.org/`), Python (`https://www.python.org/`), Docker (`https://docs.docker.com/engine/install/`).
>
> * **How to confirm it worked:** All five version commands exit with status `0` and display compatible versions.
>
> * **What to reply to the agent to continue:** `"pause 1 ready"`

### Step 1: Initialize `./aidlc` Skeleton, Git Repository, `.gitignore`, `.aiignore`, and `PROGRESS.md`

* **Objective:** Create the base directory hierarchy inside `./aidlc`, initialize the Factory Git repository idempotently, configure `.gitignore` and `.aiignore`, and create `./aidlc/PROGRESS.md`.

* **Files to Create or Modify:**

  * `./aidlc/.gitignore`

  * `./aidlc/.aiignore`

  * `./aidlc/.projects/.gitkeep`

  * `./aidlc/PROGRESS.md`

  * Base directories: `./aidlc/mcp-servers/`, `./aidlc/scripts/`, `./aidlc/agents/`, `./aidlc/skills/`, `./aidlc/playbooks/`, `./aidlc/.projects/`

* **Expected Content / Template:**

  * `./aidlc/.gitignore`:

    ```
    .projects/*
    !.projects/.gitkeep
    **/.env
    **/.env.*
    !**/.env.example
    node_modules/
    mcp-servers/.venv/
    __pycache__/
    *.pyc
    .DS_Store
    
    ```

  * `./aidlc/.aiignore`:

    ```
    **/.env
    **/.env.*
    !**/.env.example
    
    ```

  * `./aidlc/PROGRESS.md`:

    ```
    # AIDLC Factory Build Progress
    
    - **Current Step:** Step 1 Completed -> Awaiting Pause 2
    - **Last Updated:** <ISO-8601>
    
    ## Steps Checklist
    - [x] Pause 1: Local runtimes verified
    - [x] Step 1: Skeleton, Git, .gitignore, .aiignore, PROGRESS.md
    - [ ] Pause 2: Architectural, model/thinking-level & stack decisions
    - [ ] Step 2: AGENTS.md
    - [ ] Step 3: Centralized tiers.yaml & agent policies (agents/*.yaml)
    - [ ] Step 4: Playbooks (playbooks/*.md)
    - [ ] Step 5: Custom & adapted skills + embedded templates/checklists
    - [ ] Pause 3: Approve prebuilt community skills
    - [ ] Step 6: Install prebuilt skills
    - [ ] Step 7: Deterministic helper scripts (scripts/*.sh)
    - [ ] Pause 4: Authorize & install external MCP/QA packages
    - [ ] Step 8: Local MCP servers (mcp-servers/*)
    - [ ] Step 9: .mcp.json & Antigravity binding
    - [ ] Pause 5: Register MCPs & approve permissions in Antigravity
    - [ ] Step 10: Automated self-check & _smoke-test setup
    - [ ] Pause 6: Human PO dry-run & sandbox cleanup
    
    ## Confirmed Decisions
    *(Populated after Pause 2 and Pause 3)*
    
    ```

* **Verifiable Acceptance Criteria:**

  * `./aidlc/.git` exists; `.gitignore`, `.aiignore`, `.projects/.gitkeep`, and `PROGRESS.md` exist with exact contents; re-running `git init` causes no error.

* **How to Verify:**

  ```
  test -d ./aidlc/.git && test -f ./aidlc/.gitignore && test -f ./aidlc/.aiignore && test -f ./aidlc/PROGRESS.md && echo "STEP_1_OK"
  
  ```

> ⏸ PAUSE 2
>
> * **What I need you to do:** Provide your four project-specific configuration decisions before `tiers.yaml`, agent policies, and stack skills are generated:
>
>   1. **Antigravity Model IDs, Fallbacks & `thinking_level` (`tiers.yaml`):** Confirm `primary` model, optional `fallback` model, and `thinking_level` (`high` / `medium` / `low` / `off`) for `tier_1` (default `high`), `tier_2` (default `medium`), `tier_2_multimodal` (default `medium`), and `tier_3` (default `low`).
>
>   2. **Active Frontend/Backend/Test Stacks:** Which stack skill sets to activate (`Angular`, `Next.js/React`, `Strapi`, `Vitest`, `Jest`).
>
>   3. **PO Notification Transport (`scripts/notify-po.sh`):** `desktop` (local OS/WSL alert), `webhook` (HTTP POST via `AIDLC_NOTIFY_WEBHOOK_URL`), or `log` (append to local log + stdout).
>
>   4. **CodeGraph Server (`mcp-servers/codegraph`):** `local` (build a lightweight local AST/import dependency analyzer in Node.js during Step 8) or `external` (use an external CodeGraph tool — `VERIFY` package/command).
>
> * **Why:** Model identifiers, fallback routing, thinking budgets, target stacks, notification endpoints, and CodeGraph implementation choices belong to your environment and must not be assumed.
>
> * **How to do it:** Reply with your choices in a single message (example: `Tiers: T1=claude-sonnet-4-5(high)/fallback=gemini-2.5-pro(high), T2=claude-haiku-4-5(medium), T2M=gemini-2.5-pro(medium), T3=gemini-2.5-flash(low) | Stacks: Next.js/React, Vitest | Notify: desktop | CodeGraph: local`).
>
> * **How to confirm it worked:** The agent writes your four answers into `./aidlc/PROGRESS.md` under `## Confirmed Decisions`.
>
> * **What to reply to the agent to continue:** Your four choices + `"pause 2 ready"`

### Step 2: Create Global Constitution (`./aidlc/AGENTS.md`)

* **Objective:** Write `./aidlc/AGENTS.md` containing the complete AIDLC v1.0 rules, 7-stage sequential lifecycle, `scope` shortcuts, governance modes (`Turbo`, `Normal`, `Guided`), state machine transition table, Circuit Breakers, Git tag certification (`certified/issue-{hash}`), 9-field handoff contract, 15-tool-call cap, and secret isolation rules.

* **Files to Create or Modify:**

  * `./aidlc/AGENTS.md`

  * `./aidlc/PROGRESS.md`

* **Expected Content / Template:**

  * Structured Markdown constitution reflecting Sections 1, 2, 3, 5, and 6 of *AIDLC System Architecture — v1.0 (EN)*, explicitly stating:

    * `${PROJECT}` resolves to `.projects/<project-name>`.

    * Model selection, fallback routing, and `thinking_level` are centrally governed by `./aidlc/tiers.yaml`.

    * Mandatory `caller_agent_id` on every custom MCP tool invocation.

    * `aidlc-state` is the sole authority for mutating issue status (`set_issue_status`) and writing issue progress/handoffs (`log_progress`, `append_handoff`).

    * `specs/` is frozen (`RO`) during `BE_In_Progress` and `FE_In_Progress`.

    * `specs/mockups/` directory listing is forbidden (`MCP_FS_NO_LIST_DIRS`).

    * Automated AI scope ends strictly at `Deployed_Dev`; `Prod` is manual-only.

    * 15 consecutive tool calls without passing tests or advancing state triggers turn termination and `system_retries` increment (`Paused_System_Error` at `3/3`).

* **Verifiable Acceptance Criteria:**

  * `./aidlc/AGENTS.md` exists, is non-empty, references `tiers.yaml`, and includes all 13 canonical states (`Draft`, `Gate1_Pending`, `BE_In_Progress`, `BE_Gate2_Pending`, `BE_In_QA`, `FE_In_Progress`, `FE_Gate2_Pending`, `FE_In_QA`, `Blocked_Circuit_Breaker`, `Gate3_Pending`, `Ready_for_Dev`, `Deployed_Dev`, `Paused_System_Error`) and all 11 `action_type` identifiers.

* **How to Verify:**

  ```
  grep -q "tiers.yaml" ./aidlc/AGENTS.md && grep -q "Blocked_Circuit_Breaker" ./aidlc/AGENTS.md && grep -q "Paused_System_Error" ./aidlc/AGENTS.md && grep -q "certified/issue-" ./aidlc/AGENTS.md && echo "STEP_2_OK"
  
  ```

### Step 3: Create Centralized `tiers.yaml` & Canonical Agent Policy Files (`./aidlc/agents/<id>.yaml`)

* **Objective:** Create `./aidlc/tiers.yaml` mapping `tier_1`, `tier_2`, `tier_2_multimodal`, and `tier_3` to the Pause 2 confirmed `primary`/`fallback` models and `thinking_level` values, and generate all 11 decoupled YAML policy files in `./aidlc/agents/`.

* **Files to Create or Modify:**

  * `./aidlc/tiers.yaml`

  * `./aidlc/agents/architect.yaml`

  * `./aidlc/agents/ux_ui_designer.yaml`

  * `./aidlc/agents/backend_dev.yaml`

  * `./aidlc/agents/frontend_dev.yaml`

  * `./aidlc/agents/qa_lead.yaml`

  * `./aidlc/agents/qa_automation.yaml`

  * `./aidlc/agents/qa_manual.yaml`

  * `./aidlc/agents/qa_security.yaml`

  * `./aidlc/agents/qa_regression.yaml`

  * `./aidlc/agents/devops.yaml`

  * `./aidlc/agents/scribe.yaml`

  * `./aidlc/PROGRESS.md`

* **Expected Content / Template:**

  * `./aidlc/tiers.yaml` (populated with Pause 2 decisions):

    ```
    version: "1.0"
    
    tiers:
      tier_1:
        description: "Deep architectural reasoning, security triage, and QA orchestration"
        roles: ["architect", "qa_lead", "qa_security"]
        primary:
          model: "<CONFIRMED_TIER_1_PRIMARY>"
          thinking_level: "<CONFIRMED_TIER_1_THINKING>"
        fallback:
          model: "<CONFIRMED_TIER_1_FALLBACK>"
          thinking_level: "<CONFIRMED_TIER_1_THINKING>"
    
      tier_2:
        description: "Deterministic code/test implementation, regression diffing, and DevOps"
        roles: ["ux_ui_designer", "backend_dev", "frontend_dev", "qa_automation", "qa_regression", "devops"]
        primary:
          model: "<CONFIRMED_TIER_2_PRIMARY>"
          thinking_level: "<CONFIRMED_TIER_2_THINKING>"
        fallback:
          model: "<CONFIRMED_TIER_2_FALLBACK>"
          thinking_level: "<CONFIRMED_TIER_2_THINKING>"
    
      tier_2_multimodal:
        description: "Visual UI auditing against tokens.css/mockups and browser E2E"
        roles: ["qa_manual"]
        multimodal: true
        primary:
          model: "<CONFIRMED_TIER_2_MM_PRIMARY>"
          thinking_level: "<CONFIRMED_TIER_2_MM_THINKING>"
        fallback:
          model: "<CONFIRMED_TIER_2_MM_FALLBACK>"
          thinking_level: "<CONFIRMED_TIER_2_MM_THINKING>"
    
      tier_3:
        description: "Fast synthesis, buildlog generation, and index updates"
        roles: ["scribe"]
        primary:
          model: "<CONFIRMED_TIER_3_PRIMARY>"
          thinking_level: "<CONFIRMED_TIER_3_THINKING>"
        fallback:
          model: "<CONFIRMED_TIER_3_FALLBACK>"
          thinking_level: "<CONFIRMED_TIER_3_THINKING>"
    
    ```

  * Each `./aidlc/agents/<id>.yaml` references its `tier` key from `tiers.yaml` (no hardcoded model strings) and declares exact permissions from Section 6.2 of AIDLC v1.0:

    ```
    id: backend_dev
    name: "Backend & DB Dev"
    tier: "tier_2"
    preconditions:
      - "BE_In_Progress"
    postconditions:
      - "BE_Gate2_Pending"
      - "BE_In_QA"
      - "Draft"
    skills:
      - "onion-architecture"
      - "safe-db-migrations"
      - "strapi-builder"
      - "api-contracts-validator"
    playbooks:
      - "backend-build"
    permissions:
      filesystem:
        rw: ["backend/**"]
        ro: ["specs/**", "memory/**", ".backlog/**", "backend/.env.example"]
        deny: ["frontend/**", "specs/** (W)", "**/.env", "**/.env.*", "!**/.env.example"]
        state_rw_overrides: {}
      shell:
        enabled: true
        allow_commands: ["npm", "pnpm", "yarn", "npx", "pytest", "python", "alembic", "prisma", "go", "cargo"]
        deny_commands: ["docker", "docker-compose", "rm -rf /"]
        cwd_scope: "backend"
      git:
        mode: "rw_scoped"
        allowed_branches: ["feat/issue-*"]
        protected_branches: ["main", "dev"]
        stage_globs: ["backend/**"]
      aidlc_state:
        allow_read: true
        allow_handoff: true
        allow_progress: true
        allowed_transitions:
          - "BE_In_Progress -> BE_Gate2_Pending"
          - "BE_In_Progress -> BE_In_QA"
          - "BE_In_Progress -> Draft"
      special_tools: []
    
    ```

* **Verifiable Acceptance Criteria:**

  * `./aidlc/tiers.yaml` and all 11 `./aidlc/agents/*.yaml` files exist, parse cleanly with `yaml.safe_load`, every agent's `tier` exists in `tiers.yaml`, and every role ID is listed under its matching Tier in `tiers.yaml`.

* **How to Verify:**

  ```
  python3 -c '
  import glob, yaml
  tiers = yaml.safe_load(open("./aidlc/tiers.yaml"))["tiers"]
  assert set(tiers.keys()) == {"tier_1", "tier_2", "tier_2_multimodal", "tier_3"}
  for tk, tv in tiers.items():
      assert "primary" in tv and "model" in tv["primary"] and "thinking_level" in tv["primary"], f"Invalid tier {tk}"
  files = sorted(glob.glob("./aidlc/agents/*.yaml"))
  assert len(files) == 11, f"Expected 11, got {len(files)}"
  for f in files:
      data = yaml.safe_load(open(f))
      for k in ["id", "tier", "skills", "playbooks", "permissions"]:
          assert k in data, f"Missing {k} in {f}"
      assert data["tier"] in tiers, f"Unknown tier in {f}"
      assert data["id"] in tiers[data["tier"]]["roles"], f"{data[\"id\"]} not listed in tiers.yaml under {data[\"tier\"]}"
  print("STEP_3_OK")
  '
  
  ```

### Step 4: Create Operational Playbooks (`./aidlc/playbooks/*.md`)

* **Objective:** Create all 12 Markdown playbooks defining step-by-step execution workflows, preconditions, tool usage, handoff emissions, and exit states.

* **Files to Create or Modify:**

  * `./aidlc/playbooks/project-kickoff.md` (Phase 0 greenfield)

  * `./aidlc/playbooks/onboard-existing-project.md` (Phase 0 brownfield)

  * `./aidlc/playbooks/init-project-infra.md` (Phase 0 DevOps setup)

  * `./aidlc/playbooks/dispatch-issue.md` (Priority queue, `depends_on` check, Gate 1, Circuit Breaker rescue `Blocked_Circuit_Breaker -> Draft`)

  * `./aidlc/playbooks/gate1-mockup.md` (`ux_ui_designer` sub-flow in `Draft`)

  * `./aidlc/playbooks/backend-build.md` (Stage 2)

  * `./aidlc/playbooks/frontend-build.md` (Stage 4 + `REQUEST_CONTRACT_CHANGE` escape hatch)

  * `./aidlc/playbooks/qa-gate-pipeline.md` (Stages 3 & 5 funnels, `qa-env-up/down.sh`, 2-attempt stage breaker, full restart on patch, `scribe` trigger)

  * `./aidlc/playbooks/e2e-exploration-loop.md` (`qa_manual` in `FE_In_QA`)

  * `./aidlc/playbooks/security-triage-protocol.md` (`qa_security` in `BE_In_QA` and `FE_In_QA`; immediate `Blocked_Circuit_Breaker` on High Risk or patch `> 10` files / `> 200` lines)

  * `./aidlc/playbooks/setup-local-e2e.md` (`devops` `.env.example` parity & Compose readiness)

  * `./aidlc/playbooks/release-deploy.md` (Stage 7: `Ready_for_Dev` check, `certified/issue-{hash}` ancestor & post-tag diff check, `.env.example` parity, merge to `dev`, delete feature branch, selective `Dev` deploy, stop at `Deployed_Dev`)

  * `./aidlc/PROGRESS.md`

* **Expected Content / Template:**

  * Each playbook must specify: `Owner Role`, `Precondition State`, `Inputs (context_refs)`, `Step-by-Step Procedure`, `Handoff Emission (action_type)`, and `Postcondition State`.

* **Verifiable Acceptance Criteria:**

  * All 12 `.md` playbooks exist in `./aidlc/playbooks/` and reference canonical IDs, paths (`${PROJECT}`), and states from `AGENTS.md`.

* **How to Verify:**

  ```
  test $(ls -1 ./aidlc/playbooks/*.md | wc -l) -eq 12 && echo "STEP_4_OK"
  
  ```

### Step 5: Create Custom (`[Create]`) and Adapted (`[Prebuilt + Adapted]`) Skills + Embedded Templates/Checklists

* **Objective:** Create all 14 `[Create]` and `[Prebuilt + Adapted]` skill directories with `SKILL.md` files, placing the canonical issue template, buildlog template, handoff YAML template, and Tier 1 binary checklists directly inside their owning skill folders.

* **Files to Create or Modify:**

  * `./aidlc/skills/discovery-interviewer/SKILL.md` (`[Create]`)

  * `./aidlc/skills/repo-analyzer/SKILL.md` (`[Create]`)

  * `./aidlc/skills/issue-planner/SKILL.md` (`[Create]`) + `./aidlc/skills/issue-planner/issue-template.md`

  * `./aidlc/skills/spec-auditor/SKILL.md` (`[Create]`) + `./aidlc/skills/spec-auditor/spec-audit-checklist.md`

  * `./aidlc/skills/design-system/SKILL.md` (`[Prebuilt + Adapted]`)

  * `./aidlc/skills/html-mockup-prototyper/SKILL.md` (`[Create]`)

  * `./aidlc/skills/api-contracts-validator/SKILL.md` (`[Create]`)

  * `./aidlc/skills/git-hygiene/SKILL.md` (`[Create]`)

  * `./aidlc/skills/buildlog-memory-writer/SKILL.md` (`[Create]`) + `./aidlc/skills/buildlog-memory-writer/buildlog-template.md`

  * `./aidlc/skills/backlog-gate-certifier/SKILL.md` (`[Create]`) + `./aidlc/skills/backlog-gate-certifier/handoff-template.yaml`

  * `./aidlc/skills/owasp-security-auditor/SKILL.md` (`[Prebuilt + Adapted]`) + `./aidlc/skills/owasp-security-auditor/owasp-checklist.md`

  * `./aidlc/skills/codegraph-impact-analyzer/SKILL.md` (`[Prebuilt + Adapted]`)

  * `./aidlc/skills/targeted-regression-runner/SKILL.md` (`[Create]`)

  * `./aidlc/skills/full-regression-runner/SKILL.md` (`[Create]`)

  * `./aidlc/PROGRESS.md`

* **Expected Content / Template:**

  * `./aidlc/skills/issue-planner/issue-template.md`: Must include the exact 14-key YAML frontmatter (`id`, `domain`, `scope`, `status`, `previous_status`, `governance`, `requires_human_gate1`, `priority`, `depends_on`, `current_owner`, `system_retries`, `be_qa_attempts`, `fe_qa_attempts`, `gate2_approved: { be, fe }`, `changed_layers`) plus sections for `Plan & Acceptance Criteria`, `Quality Certification (QA Gate Passed)`, `QA Block Resolution` (when applicable), and `## Handoff Log`.

  * `./aidlc/skills/spec-auditor/spec-audit-checklist.md` & `./aidlc/skills/owasp-security-auditor/owasp-checklist.md`: Binary `[x]` / `[ ]` verification tables covering endpoint schemas, status codes, auth (`401`/`403`), input validation, secret leakage, XSS, dependency vulnerabilities, and patch size threshold (`<= 10` files, `<= 200` lines).

  * `./aidlc/skills/buildlog-memory-writer/buildlog-template.md`: Hybrid buildlog template (3-line header, per-layer changes, QA patch summary, verified contract) + 3-line `memory/index.md` domain entry template.

  * `./aidlc/skills/backlog-gate-certifier/handoff-template.yaml`: Exact 9-field YAML handoff template (`timestamp`, `issue_id`, `from_agent`, `to_agent`, `action_type`, `state_transition`, `context_refs`, `summary`, `blocking_notes`).

* **Verifiable Acceptance Criteria:**

  * All 14 custom/adapted `SKILL.md` files and all 5 embedded template/checklist files exist and contain valid YAML/Markdown structures.

* **How to Verify:**

  ```
  test -f ./aidlc/skills/issue-planner/issue-template.md && \
  test -f ./aidlc/skills/spec-auditor/spec-audit-checklist.md && \
  test -f ./aidlc/skills/owasp-security-auditor/owasp-checklist.md && \
  test -f ./aidlc/skills/buildlog-memory-writer/buildlog-template.md && \
  test -f ./aidlc/skills/backlog-gate-certifier/handoff-template.yaml && \
  echo "STEP_5_OK"
  
  ```

> ⏸ PAUSE 3
>
> * **What I need you to do:** Confirm the exact installation sources for the `[Prebuilt]` community skills matching your Pause 2 stack selection (from `https://github.com/anthropics/skills` and `https://skills.sh` — individual skill repository URLs/slugs marked `VERIFY`), or authorize the agent to generate local `SKILL.md` wrapper specifications so you can populate external community content later.
>
> * **Why:** Community skill slugs, licenses, and repository paths vary and must not be guessed or downloaded without explicit human confirmation.
>
> * **How to do it:** Review the list of prebuilt skills printed by the agent (`wireframing-flow`, `aesthetic-guardrails`, `onion-architecture`, `safe-db-migrations`, `web-design-guidelines`, `docker-compose-orchestrator`, `ci-cd-pipelines`, `backup-and-recovery`, `playwright-api-testing`, `browser-use`, `playwright-browser`, plus your chosen stack skills from `strapi-builder`, `angular-developer`, `angular-new-app`, `vercel-react-best-practices`, `vercel-composition-patterns`, `next-dev-loop`, `vitest-testing`, `jest-testing`). Reply either with verified URLs/local paths or `"scaffold local wrappers"`.
>
> * **How to confirm it worked:** Your choice is logged in `./aidlc/PROGRESS.md` under `## Confirmed Decisions`.
>
> * **What to reply to the agent to continue:** Verified sources or `"scaffold local wrappers"` + `"pause 3 ready"`

### Step 6: Install & Register Selected Prebuilt Skills (`./aidlc/skills/<skill>/SKILL.md`)

* **Objective:** Create or import every active `[Prebuilt]` skill directory under `./aidlc/skills/<skill-name>/SKILL.md` using the verified sources or local wrapper format confirmed in Pause 3.

* **Files to Create or Modify:**

  * `./aidlc/skills/<prebuilt-skill-name>/SKILL.md` (for all active base + Pause 2 stack skills)

  * `./aidlc/PROGRESS.md`

* **Expected Content / Template:**

  * Each `SKILL.md` includes YAML frontmatter (`name`, `origin: prebuilt`, `source_url: "<VERIFIED_URL_OR_LOCAL_WRAPPER>"`, `owner_roles`), operational instructions adapted to `${PROJECT}` conventions, and deterministic verification criteria.

* **Verifiable Acceptance Criteria:**

  * Every skill referenced in `./aidlc/agents/*.yaml` has a corresponding `./aidlc/skills/<skill-name>/SKILL.md` file with zero broken references.

* **How to Verify:**

  ```
  python3 -c '
  import glob, os, yaml
  for f in glob.glob("./aidlc/agents/*.yaml"):
      data = yaml.safe_load(open(f))
      for s in data["skills"]:
          p = f"./aidlc/skills/{s}/SKILL.md"
          assert os.path.isfile(p), f"Missing skill file: {p} (referenced in {f})"
  print("STEP_6_OK")
  '
  
  ```

### Step 7: Create Deterministic Helper Scripts (`./aidlc/scripts/*.sh`)

* **Objective:** Create the three stack-agnostic Bash scripts in `./aidlc/scripts/` and make them executable (`chmod +x`).

* **Files to Create or Modify:**

  * `./aidlc/scripts/notify-po.sh`

  * `./aidlc/scripts/qa-env-up.sh`

  * `./aidlc/scripts/qa-env-down.sh`

  * `./aidlc/PROGRESS.md`

* **Expected Content / Template:**

  * `./aidlc/scripts/notify-po.sh`: Accepts `<issue_id> <new_status> <reason>`, formats an alert message, and dispatches via the transport configured in Pause 2 (`desktop` via `notify-send`/`osascript`/stdout fallback, `webhook` via `curl -sS -X POST "$AIDLC_NOTIFY_WEBHOOK_URL"` if env var is set, or `log`). Never logs secrets.

  * `./aidlc/scripts/qa-env-up.sh`: Accepts `<project_root>` (defaults to `$PROJECT_ROOT`), verifies `docker-compose.yml` exists, checks `.env.example` key parity against local Compose/env configuration without printing secret values, and runs `docker compose -f "$PROJECT_DIR/docker-compose.yml" up -d --build --wait`.

  * `./aidlc/scripts/qa-env-down.sh`: Accepts `<project_root>` and runs `docker compose -f "$PROJECT_DIR/docker-compose.yml" down --remove-orphans`.

* **Verifiable Acceptance Criteria:**

  * All three scripts exist, pass `bash -n` syntax validation, and have executable permissions (`-x`).

* **How to Verify:**

  ```
  for s in notify-po.sh qa-env-up.sh qa-env-down.sh; do
    test -x "./aidlc/scripts/$s" && bash -n "./aidlc/scripts/$s" || exit 1
  done && echo "STEP_7_OK"
  
  ```

> ⏸ PAUSE 4
>
> * **What I need you to do:** Authorize and install the external dependencies required by the local MCP servers and QA runners:
>
>   1. **Node.js MCP SDK:** `@modelcontextprotocol/sdk` (`VERIFY` latest stable version on npm) inside `./aidlc/mcp-servers/`.
>
>   2. **Python MCP SDK & YAML parser:** `mcp` and `pyyaml` (`VERIFY` exact PyPI package names/versions) inside `./aidlc/mcp-servers/.venv`.
>
>   3. **Playwright MCP & Chromium:** `@playwright/mcp@latest` (`VERIFY` npm package availability) and Chromium browser binaries for `qa_automation` and `qa_manual`.
>
>   4. **Optional Security Scanner (`qa_security`):** `semgrep` (`VERIFY` if you want Semgrep installed alongside `npm audit`/`pip-audit`).
>
> * **Why:** Downloading third-party npm/PyPI packages and browser binaries requires network access and explicit human approval.
>
> * **How to do it:** Run the commands from Section 5 in your terminal:
>
>   ```
>   cd ./aidlc/mcp-servers && npm init -y && npm install @modelcontextprotocol/sdk
>   python3 -m venv ./aidlc/mcp-servers/.venv && ./aidlc/mcp-servers/.venv/bin/pip install mcp pyyaml
>   npx -y @playwright/mcp@latest --help && npx playwright install chromium
>   
>   ```
>
> * **How to confirm it worked:** All commands exit with code `0` and `./aidlc/mcp-servers/.venv/bin/python -c "import mcp, yaml"` succeeds.
>
> * **What to reply to the agent to continue:** `"pause 4 ready"`

### Step 8: Build Local Scoped MCP Servers (`./aidlc/mcp-servers/*`)

* **Objective:** Implement the five local MCP servers and the human PO CLI, enforcing `caller_agent_id` policy checks, `tiers.yaml` resolution, path/glob isolation, branch/tag lifecycle hooks, secret redaction, and CodeGraph impact analysis.

* **Files to Create or Modify:**

  * `./aidlc/mcp-servers/aidlc-state/server.py`

  * `./aidlc/mcp-servers/aidlc-state/cli.py`

  * `./aidlc/mcp-servers/filesystem-scoped/index.js`

  * `./aidlc/mcp-servers/shell-runner/index.js`

  * `./aidlc/mcp-servers/git-scoped/index.js`

  * `./aidlc/mcp-servers/codegraph/index.js`

  * `./aidlc/PROGRESS.md`

* **Expected Content / Template:**

  * **`aidlc-state/server.py` & `cli.py`:**

    * Exposes MCP tools: `get_issue_state(caller_agent_id, issue_id)`, `set_issue_status(caller_agent_id, issue_id, new_status, summary, blocking_notes)`, `append_handoff(caller_agent_id, issue_id, handoff_payload)`, `log_progress(caller_agent_id, issue_id, note)`, and `resolve_agent_tier(caller_agent_id)` (reads `agents/<id>.yaml` + `tiers.yaml` to return `tier`, `primary`, `fallback`, and `thinking_level`).

    * Enforces `depends_on` (`Deployed_Dev` check before `BE_In_Progress`/`FE_In_Progress`), `requires_human_gate1` override on `Turbo`, `be_qa_attempts`/`fe_qa_attempts` (`0/2` -> `Blocked_Circuit_Breaker` on `2/2`), `system_retries` (`0/3` -> `Paused_System_Error` on `3/3` saving `previous_status`), and triggers `scripts/notify-po.sh` only on human-required states (`Gate1_Pending` in `Normal`/`Guided` or `requires_human_gate1 == true`, `BE_Gate2_Pending`, `FE_Gate2_Pending`, `Gate3_Pending` in `Normal`/`Guided`, `Blocked_Circuit_Breaker`, `Paused_System_Error`).

    * Triggers deterministic Git hooks on transitions: creates/checks out `feat/issue-{hash}` and resets QA counters on Gate 1 approval; commits `.backlog/` and `specs/` changes for roles without Git RW (`architect`, `ux_ui_designer`, `qa_lead`); creates immutable tag `certified/issue-{hash}` after `scribe` completes final QA closure.

    * `cli.py` provides `approve <issue_id>` and `reject <issue_id> --target <state> --reason "<reason>"` for the human `product_owner`.

  * **`filesystem-scoped/index.js`:** Validates `caller_agent_id` against `agents/<id>.yaml` and live issue state; blocks `**/.env*` (except `**/.env.example`), blocks writes to `specs/**` outside `Draft` (except `scribe` closure), and blocks directory listing on `specs/mockups`.

  * **`shell-runner/index.js`:** Validates command allowlist/denylist per role, strips `process.env` keeping only `SHELL_ENV_ALLOWLIST` (`PATH,HOME,DOCKER_HOST`), injects mock values from `.env.example`, and redacts secret-like patterns in `stdout`/`stderr` as `[REDACTED_SECRET]`.

  * **`git-scoped/index.js`:** Blocks commits/merges/pushes to `main`/`dev` for non-`devops` callers, validates staged files against role `stage_globs`, and exposes branch/tag helpers for `aidlc-state` hooks and `devops`.

  * **`codegraph/index.js`:** Implements the local AST/import dependency analyzer (or wraps the Pause 2 choice) exposing `analyze_diff_impact(caller_agent_id, base_ref)` for `qa_regression`.

* **Verifiable Acceptance Criteria:**

  * All Python and Node.js server files pass syntax checks (`py_compile` and `node --check`) and start without runtime errors.

* **How to Verify:**

  ```
  ./aidlc/mcp-servers/.venv/bin/python -m py_compile ./aidlc/mcp-servers/aidlc-state/server.py ./aidlc/mcp-servers/aidlc-state/cli.py && \
  for f in filesystem-scoped/index.js shell-runner/index.js git-scoped/index.js codegraph/index.js; do
    node --check "./aidlc/mcp-servers/$f" || exit 1
  done && echo "STEP_8_OK"
  
  ```

### Step 9: Generate `./aidlc/.mcp.json` and Bind Antigravity Harness Configuration

* **Objective:** Write `./aidlc/.mcp.json` using the isolated Python `.venv` interpreter and Node server paths so Antigravity can launch all 6 MCP servers deterministically.

* **Files to Create or Modify:**

  * `./aidlc/.mcp.json`

  * `./aidlc/PROGRESS.md`

* **Expected Content / Template:**

  ```
  {
    "mcpServers": {
      "filesystem": {
        "command": "node",
        "args": ["mcp-servers/filesystem-scoped/index.js"],
        "env": {
          "PROJECT_ROOT": "${PROJECT}",
          "AGENTS_POLICY_DIR": "agents/",
          "MCP_FS_DENY_GLOBS": "**/.env,**/.env.*,!**/.env.example,**/.git/**",
          "MCP_FS_NO_LIST_DIRS": "specs/mockups"
        }
      },
      "shell": {
        "command": "node",
        "args": ["mcp-servers/shell-runner/index.js"],
        "env": {
          "PROJECT_ROOT": "${PROJECT}",
          "AGENTS_POLICY_DIR": "agents/",
          "STRIP_ENV_VARS": "true",
          "SHELL_ENV_ALLOWLIST": "PATH,HOME,DOCKER_HOST",
          "REDACT_SECRET_PATTERNS": "true"
        }
      },
      "git": {
        "command": "node",
        "args": ["mcp-servers/git-scoped/index.js"],
        "env": {
          "PROJECT_ROOT": "${PROJECT}",
          "AGENTS_POLICY_DIR": "agents/",
          "PROTECTED_BRANCHES": "main,dev"
        }
      },
      "aidlc-state": {
        "command": "mcp-servers/.venv/bin/python",
        "args": ["mcp-servers/aidlc-state/server.py"],
        "env": {
          "PROJECT_ROOT": "${PROJECT}",
          "AGENTS_POLICY_DIR": "agents/",
          "TIERS_CONFIG_PATH": "tiers.yaml",
          "NOTIFY_HOOK_SCRIPT": "scripts/notify-po.sh"
        }
      },
      "browser": {
        "command": "npx",
        "args": ["-y", "@playwright/mcp@latest", "--headless", "--isolated"]
      },
      "codegraph": {
        "command": "node",
        "args": ["mcp-servers/codegraph/index.js"],
        "env": {
          "PROJECT_ROOT": "${PROJECT}"
        }
      }
    }
  }
  
  ```

* **Verifiable Acceptance Criteria:**

  * `./aidlc/.mcp.json` parses cleanly as valid JSON and defines all 6 required keys (`filesystem`, `shell`, `git`, `aidlc-state`, `browser`, `codegraph`).

* **How to Verify:**

  ```
  python3 -c '
  import json
  d = json.load(open("./aidlc/.mcp.json"))
  assert set(d["mcpServers"].keys()) == {"filesystem", "shell", "git", "aidlc-state", "browser", "codegraph"}
  print("STEP_9_OK")
  '
  
  ```

> ⏸ PAUSE 5
>
> * **What I need you to do:** Open `./aidlc` in Antigravity, register/enable the 6 MCP servers from `./aidlc/.mcp.json`, bind subagent profiles to the models and `thinking_level` values in `./aidlc/tiers.yaml`, approve MCP execution permissions, and (only if you chose `webhook` notifications in Pause 2) export `AIDLC_NOTIFY_WEBHOOK_URL` in your local shell environment outside Git.
>
> * **Why:** MCP server registration, subagent model/thinking profile binding, tool consent dialogs, and host environment secrets must be configured manually in Antigravity and your OS shell.
>
> * **How to do it:**
>
>   1. Open the `./aidlc` workspace in Antigravity (`https://antigravity.google` — `VERIFY` exact UI menu path in your Antigravity version for MCP configuration import and subagent profiles).
>
>   2. Enable `filesystem`, `shell`, `git`, `aidlc-state`, `browser`, and `codegraph` from `./aidlc/.mcp.json` and configure the four Tier profiles (`tier_1`, `tier_2`, `tier_2_multimodal`, `tier_3`) matching `./aidlc/tiers.yaml`.
>
>   3. If using webhooks, add `export AIDLC_NOTIFY_WEBHOOK_URL="https://..."` to your `~/.bashrc` or `~/.zshrc` (never inside `.mcp.json` or `.projects/`).
>
> * **How to confirm it worked:** All 6 MCP servers appear connected/healthy in Antigravity without startup errors.
>
> * **What to reply to the agent to continue:** `"pause 5 ready"`

## 5. External Dependencies Inventory

| Item | Type | Purpose | Step Required | How to Install | Official Source | 
| ----- | ----- | ----- | ----- | ----- | ----- | 
| **Git** | CLI | Factory & Product monorepo version control, branch & tag hooks | Pause 1 | OS package manager (`apt install git` / `brew install git`) | `https://git-scm.com/` | 
| **Node.js (`>= 20`) & npm** | Runtime / CLI | Runtime for `filesystem-scoped`, `shell-runner`, `git-scoped`, `codegraph` | Pause 1 | Official installer or `nvm install 20` | `https://nodejs.org/` | 
| **Python (`>= 3.11`)** | Runtime | Runtime for `aidlc-state` MCP server and PO CLI | Pause 1 | OS package manager (`apt install python3 python3-venv`) | `https://www.python.org/` | 
| **Docker & Docker Compose v2** | CLI / Daemon | Local encapsulated test environments (`qa-env-up.sh` / `qa-env-down.sh`) | Pause 1 | Docker Engine / Docker Desktop installation | `https://docs.docker.com/engine/install/` | 
| **@modelcontextprotocol/sdk** | npm package | Official TypeScript/JS SDK for custom Node MCP wrappers | Pause 4 / Step 8 | `npm install @modelcontextprotocol/sdk` (`VERIFY` version) | `https://github.com/modelcontextprotocol/typescript-sdk` | 
| **mcp** | PyPI package | Official Python SDK for `aidlc-state` MCP server | Pause 4 / Step 8 | `.venv/bin/pip install mcp` (`VERIFY` package/version) | `https://github.com/modelcontextprotocol/python-sdk` | 
| **PyYAML (`pyyaml`)** | PyPI package | Parsing `tiers.yaml`, `agents/*.yaml`, and issue YAML frontmatter in `aidlc-state` | Pause 4 / Step 8 | `.venv/bin/pip install pyyaml` | `https://pyyaml.org/` | 
| **@playwright/mcp** | npm package | Headless browser MCP server for `qa_manual` visual & E2E testing | Pause 4 / Step 9 | `npx -y @playwright/mcp@latest --help` (`VERIFY` package name) | `https://github.com/microsoft/playwright-mcp` | 
| **Playwright Chromium** | Browser binary | Headless Chromium engine required by `@playwright/mcp` | Pause 4 / Step 9 | `npx playwright install chromium` | `https://playwright.dev/docs/browsers` | 
| **Semgrep** *(Optional)* | CLI / PyPI | Static security analysis (SAST) for `qa_security` | Pause 4 / Step 8 | `.venv/bin/pip install semgrep` (`VERIFY` if desired) | `https://semgrep.dev/docs/getting-started/` | 
| **Anthropics / Skills.sh Skills** | Markdown skills | Prebuilt community skills (`design-system`, `wireframing-flow`, stack skills) | Pause 3 / Step 6 | Manual import or approved local wrapper (`VERIFY` slugs) | `https://github.com/anthropics/skills` and `https://skills.sh` | 

## 6. Pause Registry

| Pause # | Trigger Point | Blocking Action Required by Human | Required Reply to Resume | 
| ----- | ----- | ----- | ----- | 
| **PAUSE 1** | Before Step 1 | Verify Git, Node.js, Python 3, Docker Compose, and Bash versions; grant `./aidlc` workspace access. | `"pause 1 ready"` | 
| **PAUSE 2** | After Step 1 | Choose Tier 1/2/2M/3 models, fallbacks & `thinking_level`, active tech stacks, PO notification transport, and CodeGraph mode. | Your 4 choices + `"pause 2 ready"` | 
| **PAUSE 3** | After Step 5 | Provide verified URLs/paths for `[Prebuilt]` community skills or authorize local `SKILL.md` wrappers. | Verified sources / `"scaffold local wrappers"` + `"pause 3 ready"` | 
| **PAUSE 4** | After Step 7 | Authorize and install Node MCP SDK, Python `mcp` + `pyyaml`, `@playwright/mcp` + Chromium (and optional Semgrep). | `"pause 4 ready"` | 
| **PAUSE 5** | After Step 9 | Register `./aidlc/.mcp.json` and `./aidlc/AGENTS.md` in Antigravity, bind `tiers.yaml` profiles, approve MCP permissions, set webhook env var if used. | `"pause 5 ready"` | 
| **PAUSE 6** | During Section 7 | Run human PO `reject` and `approve` CLI commands on `_smoke-test`, verify alert, and approve sandbox cleanup. | `"pause 6 ready - cleanup sandbox"` (or `"keep sandbox"`) | 

## 7. End-to-End Verification

### 7.1. Automated Factory Self-Check (Step 10)

Before requesting Pause 6, the executor agent runs an automated verification suite confirming:

1. **Structural & Tier Resolution Completeness:** `AGENTS.md`, `tiers.yaml`, `.mcp.json`, 11 `agents/*.yaml`, 12 `playbooks/*.md`, all referenced `skills/*/SKILL.md` + 5 embedded templates/checklists, 3 executable `scripts/*.sh`, and 5 `mcp-servers/*` exist, and `resolve_agent_tier` resolves valid `primary`, `fallback`, and `thinking_level` values for all 11 roles.

2. **Secret Isolation Test:** Create a temporary sandbox `.projects/_smoke-test` with a dummy `.env` (`SECRET_TOKEN=topsecret123`) and `.env.example` (`SECRET_TOKEN=dummy`). Invoke `filesystem-scoped` as `backend_dev` attempting to read `.env` (must fail with `ACCESS_DENIED`), attempt `readdir` on `specs/mockups` (must fail with `LIST_DIR_DENIED`), and invoke `shell-runner` printing `SECRET_TOKEN` (must output `[REDACTED_SECRET]`).

3. **Branch Protection & Scope Guard Test:** Invoke `git-scoped` as `backend_dev` attempting to commit to `dev` or stage `frontend/app.js` (must fail with `POLICY_VIOLATION`).

4. **State Machine & Circuit Breaker Smoke Test:** Create `_smoke-test/.backlog/issue-test01.md` in `Draft`, transition `Draft -> Gate1_Pending`, and prepare the human PO dry-run commands.

> ⏸ PAUSE 6
>
> * **What I need you to do:** Execute the two human Product Owner CLI commands on `_smoke-test` (`issue-test01`) to test human rejection and approval, confirm you received the `notify-po.sh` notification, and decide whether to remove `.projects/_smoke-test`.
>
> * **Why:** Under AIDLC v1 rules, AI agents cannot self-approve human gates (`Gate1_Pending`, `Gate3_Pending`), so human PO transitions must be verified directly.
>
> * **How to do it:** Run the exact commands printed by the agent:
>
>   ```
>   ./aidlc/mcp-servers/.venv/bin/python ./aidlc/mcp-servers/aidlc-state/cli.py reject issue-test01 --target Draft --reason "Dry-run rejection test"
>   # After agent re-submits to Gate1_Pending:
>   ./aidlc/mcp-servers/.venv/bin/python ./aidlc/mcp-servers/aidlc-state/cli.py approve issue-test01
>   
>   ```
>
> * **How to confirm it worked:** `issue-test01.md` records both transitions in `## Handoff Log`, `feat/issue-test01` branch is created automatically on Gate 1 approval, and you received the `notify-po.sh` alert.
>
> * **What to reply to the agent to continue:** `"pause 6 ready - cleanup sandbox"` (or `"keep sandbox"`)

### 7.2. Final Sign-Off Criteria

1. If `"cleanup sandbox"` was chosen in Pause 6, remove `./aidlc/.projects/_smoke-test` cleanly while keeping `./aidlc/.projects/.gitkeep`.

2. Verify `git status` inside `./aidlc` shows no untracked temporary artifacts or leaked `.env` files.

3. Update `./aidlc/PROGRESS.md` marking all steps and Pauses 1–6 as `[x] Completed` and record the final completion timestamp.