# AIDLC (AI-Driven Lifecycle) System Architecture — v1.0

## 1. Overview, Principles, and Glossary

### 1.1. Philosophy: Factory vs. Product Separation and `${PROJECT}` Convention

The system strictly separates the **Factory** (scaffolding of agents, skills, playbooks, scripts, and MCP servers) from the **Products** (developed projects). Each product is managed as an **independent Monorepo** to guarantee atomic commits across contracts, backend, frontend, tests, and evolutionary memory.

> **Canonical Path Convention:** All MCP configurations, playbooks, and agent definitions use the `${PROJECT}` variable resolved as `.projects/<project-name>`. Cross-layer tests live in `${PROJECT}/tests/api/` and `${PROJECT}/tests/e2e/`; unit tests reside in `${PROJECT}/frontend/tests/unit/` and `${PROJECT}/backend/tests/unit/`.

### 1.2. Cross-Cutting Quality Principles

These rules ensure compatibility across both multi-model and single-model setups:

1. **Strict atomicity in `issue-planner`:** Each `${PROJECT}/.backlog/issue-{hash}.md` is scoped to a maximum of 1–2 endpoints or 1 functional view. This keeps the context window light for *Tier 2* agents and minimizes QA bounce-backs.
2. **Closed checklists in *Tier 1*:** Reviews by `spec-auditor` (`architect`) and `owasp-security-auditor` (`qa_security`) run against binary point-by-point checklists (`[x]` / `[ ]`), never open-ended prompts.
3. **Deterministic verification:** No agent may certify code or security by reading text alone. Every deliverable must be backed by actual executable output (compilers, linters, `vitest`/`jest`/`playwright` suites, and static scanners such as `npm audit`, `pip-audit`, or Semgrep).

### 1.3. Canonical Glossary

| Term | Definition |
| :--- | :--- |
| **Factory** | The `aidlc-root/` repository containing the constitution, `tiers.yaml` mapping, agents, skills, playbooks, scripts, and MCP servers. |
| **Product** | An isolated project monorepo located at `${PROJECT}` (`.projects/<project-name>`). |
| **Phase 0 / Bootstrap** | Pre-backlog workflow (`project-kickoff` or `onboard-existing-project`) outside the issue state machine. |
| **Stage** | Each of the 7 sequential steps in an issue's lifecycle. |
| **Gate** | Control checkpoint (Gate 1, Gate 2 BE/FE, Gate 3) authorizing an issue to advance. |
| **Quality Circuit Breaker** | `Blocked_Circuit_Breaker` state, triggered after `2/2` failures in a QA stage or a critical `qa_security` finding. |
| **Technical Circuit Breaker** | `Paused_System_Error` state, triggered upon reaching `system_retries: 3/3` from API/infra errors or tool-call limits. |
| **Certification Tag** | Immutable Git tag `certified/issue-{hash}` placed on `scribe`'s final commit, validated by `devops` before merge. |

---

## 2. Lifecycle, State Machine, and Governance

### 2.1. Phase 0: Project Bootstrap (`project-bootstrap`)

Before creating atomic issues in the backlog, `architect` executes **Phase 0** outside the issue state machine:

* **Greenfield projects (`project-kickoff`):** `architect` runs the discovery interview, selects the tech stack, creates `specs/db-schema.md` and `specs/api-contracts.md`, initializes `memory/index.md` with the project's closed domain catalog and `.backlog/`, coordinates with `ux_ui_designer` to create `specs/tokens.css`, and delegates to `devops` (`action_type: INIT_PROJECT_INFRA`) to initialize the Git monorepo, base directories, `.gitignore`, `.aiignore`, and `.env.example`.
* **Brownfield projects (`onboard-existing-project`):** `architect` inspects the repository using `repo-analyzer`, reconstructs `specs/api-contracts.md` and `specs/db-schema.md`, initializes `.backlog/` and `memory/index.md`, and delegates to `devops` (`INIT_PROJECT_INFRA`) to organize the existing structure under `${PROJECT}/backend/` (without editing source code in `*/src/**`).
* **Code boilerplates:** `devops` does not generate initial source code in `backend/src/` or `frontend/src/`; boilerplates are scheduled as the first atomic issue for `backend_dev` and `frontend_dev`.

### 2.2. 7-Stage Sequential Pipeline and `scope` Shortcuts

To eliminate cross-layer race conditions and prevent building UIs against unverified APIs, every issue follows a deterministic **7-stage** sequential pipeline guarded by **3 Gates**, ending at `Deployed_Dev`:

```
┌───────────────────┐  GATE 1     ┌──────────────────┐  GATE 2 (BE)     ┌──────────────────┐
│ 1. Spec/Plan + UX │ ───(Plan)──>│ 2. Build Backend │ ─────(Code)─────>│ 3. QA Backend    │
│ (Plan + HTML/CSS) │             │ (BE_In_Progress) │  (Guided Only)   │ (Auto+Sec+Regr)  │
└─────────▲─────────┘             └────────▲─────────┘                  └────────┬─────────┘
          │                                │ (BE QA Failure: max 2)              │
          │                                └─────────────────────────────────────┤ (BE OK)
          │ (Circuit Breaker 2/2                                                 ▼
          │  or Contract Change)          ┌──────────────────┐  GATE 2 (FE)     ┌──────────────────┐
          ├───────────────────────────────┤ 4. Build Frontend│ ─────(Code)─────>│ 5. QA Frontend   │
          │                               │ (FE_In_Progress) │  (Guided Only)   │(Auto+Man+Sec+Reg)│
          │                               └────────▲─────────┘                  └────────┬─────────┘
          │                                        │ (FE QA Failure: max 2)              │
          └────────────────────────────────────────┴─────────────────────────────────────┤ (FE OK)
                                                                                         ▼
┌───────────────────┐  GATE 3     ┌────────────────────────────────────────────────────────┐
│ 7. Deploy to Dev  │ <─(Report)──│ 6. Evidence (Scribe: Buildlog + Mockup Cleanup)        │
│  (Deployed_Dev)   │             └────────────────────────────────────────────────────────┘
└─────────┬─────────┘
          │  Manual Promotion / Upgrade on Platform (e.g., Vercel/Render/Railway)
          ▼
     [ PROD ]  (Outside automated AI agent scope)

     [Paused_System_Error] <-- Cross-cutting from any state if system_retries == 3/3
```
Reference: [Organization Chart Tier](../.refs/aidlc_v3_section_4_1_organization_chart_tier_matrix.html)

**Scope shortcuts (`scope`):**
* `scope: fullstack`: Executes the full lifecycle ($1 \rightarrow 2 \rightarrow 3 \rightarrow 4 \rightarrow 5 \rightarrow 6 \rightarrow 7$).
* `scope: backend_only`: After passing `BE_In_QA` (Stage 3), jumps directly to `scribe` (Stage 6).
* `scope: frontend_only`: After passing Gate 1 (Stage 1), jumps directly to `FE_In_Progress` (Stage 4). Ideal for adding UI on top of an already certified API.

### 2.3. Governance Modes (`Turbo`, `Normal`, `Guided`) and Gate Rules

Each issue records its mode in YAML frontmatter (`governance: Normal` by default):

| Mode | Gate 1: Plan + Mockup | Gate 2: Code (`BE_Gate2` / `FE_Gate2`) | Gate 3: Evidence (QA Report + Buildlog) | Ideal Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **Turbo** | Auto *(Human if `requires_human_gate1 == true`)* | Auto | Auto | Trivial tasks, styling, minor tweaks. |
| **Normal (Default)** | **Human (PO)** | Auto | **Human (PO)** | Standard features and business logic. |
| **Guided** | **Human (PO)** | **Human (PO)** *(Initial layer delivery only)* | **Human (PO)** | DB migrations, security, payments, or core logic. |

**Operational execution rules:**

1. **Dependency blocking (`depends_on`):** No issue may transition to `BE_In_Progress` or `FE_In_Progress` unless every parent issue listed in `depends_on` has `status: Deployed_Dev`. `aidlc-state` enforces this programmatically.
2. **Gate 1 (Planning & Design):** Owned by `architect`. After drafting the plan and `specs/` contracts, `architect` delegates to `ux_ui_designer` to update `tokens.css` (if needed) and create `specs/mockups/issue-{hash}.html` for `fullstack` or `frontend_only` issues, then transitions to `Gate1_Pending`.
3. **Stages 2 & 3 (Backend):** During `BE_In_Progress`, `specs/` is read-only (`RO`). `backend_dev` implements business logic, migrations, and base unit tests, commits to `feat/issue-{hash}` scoped to `backend/**`, and transitions to `BE_Gate2_Pending` (if `Guided` and `gate2_approved.be == false`) or `BE_In_QA`. In `BE_In_QA`, `qa_lead` starts the stack via `qa-env-up.sh` and runs the Backend QA funnel.
4. **Stages 4 & 5 (Frontend):** During `FE_In_Progress`, `frontend_dev` consumes `tokens.css`, the Gate 1 mockup, and the real API certified in `BE_In_QA`. If an API gap or mismatch is found, `frontend_dev` leaves partial work clean or committed on `feat/issue-{hash}` and returns the issue to `Draft` via `REQUEST_CONTRACT_CHANGE`. Upon completion, `frontend_dev` commits scoped to `frontend/**` and transitions to `FE_Gate2_Pending` (if `Guided` and `gate2_approved.fe == false`) or `FE_In_QA`.
5. **Gate 3 (Evidence, Memory & Cleanup):** Once the final QA stage passes (`BE_In_QA` for `backend_only`, or `FE_In_QA` for `fullstack`/`frontend_only`), `qa_lead` invokes `scribe` (**always, including in `Turbo`**) to generate the buildlog, update `memory/index.md`, sync contracts, and delete the ephemeral mockup. The issue then moves to `Gate3_Pending` (`Normal`/`Guided`) or directly to `Ready_for_Dev` (`Turbo`).

### 2.4. State Machine, Allowed Transitions, and Human Rejections (PO CLI)

Each role definition in `aidlc-root/agents/<id>.yaml` declares its **Precondition** and **Postcondition**, backed by `aidlc-root/AGENTS.md`. The `aidlc-state` MCP server is the sole authority permitted to mutate issue states.

The human `product_owner` does not use `agents/<id>.yaml`; approvals and rejections are executed via the dedicated `aidlc-state` CLI:
* `aidlc-state approve <issue-id>`
* `aidlc-state reject <issue-id> --target <state> --reason "<reason>"`

| Current State | Triggering Event / Action | Next State | Authorized Owner |
| :--- | :--- | :--- | :--- |
| `Draft` | Technical plan, contracts, `scope`, `depends_on`, and mockup ready | `Gate1_Pending` | `architect` |
| `Gate1_Pending` | Gate 1 approved + `depends_on` in `Deployed_Dev` (`fullstack` / `backend_only`) | `BE_In_Progress` | `product_owner` *(or `architect` in `Turbo` if `requires_human_gate1 == false`)* |
| `Gate1_Pending` | Gate 1 approved + `depends_on` in `Deployed_Dev` (`frontend_only`) | `FE_In_Progress` | `product_owner` *(or `architect` in `Turbo` if `requires_human_gate1 == false`)* |
| `Gate1_Pending` | Human rejection of plan, contracts, or mockup | `Draft` | `product_owner` *(CLI `reject`)* |
| `BE_In_Progress` | `backend_dev` requires changing a frozen contract (`REQUEST_CONTRACT_CHANGE`) | `Draft` | `backend_dev` *(sets `requires_human_gate1: true`)* |
| `BE_In_Progress` | Code and base unit tests ready (`Guided` and `gate2_approved.be == false`) | `BE_Gate2_Pending` | `backend_dev` |
| `BE_In_Progress` | Code and base unit tests ready (`Normal`/`Turbo`, or `gate2_approved.be == true`) | `BE_In_QA` | `backend_dev` |
| `BE_Gate2_Pending` | Human approval of BE code (`gate2_approved.be = true`) | `BE_In_QA` | `product_owner` *(CLI `approve`)* |
| `BE_Gate2_Pending` | Human rejection of BE code | `BE_In_Progress` | `product_owner` *(CLI `reject`)* |
| `BE_In_QA` | BE QA failure with `be_qa_attempts < 2/2` | `BE_In_Progress` | `qa_lead` |
| `BE_In_QA` | BE QA failure at `2/2`, or High Risk / security fix $> 10$ files or $> 200$ lines | `Blocked_Circuit_Breaker` | `qa_lead` |
| `BE_In_QA` | BE QA filters passed (`scope: fullstack`) | `FE_In_Progress` | `qa_lead` |
| `BE_In_QA` | BE QA filters passed (`scope: backend_only`) + `scribe` + tag (`Normal`/`Guided`) | `Gate3_Pending` | `qa_lead` |
| `BE_In_QA` | BE QA filters passed (`scope: backend_only`) + `scribe` + tag (`Turbo`) | `Ready_for_Dev` | `qa_lead` |
| `FE_In_Progress` | `frontend_dev` detects API gap or mismatch (`REQUEST_CONTRACT_CHANGE`) | `Draft` | `frontend_dev` *(sets `requires_human_gate1: true`)* |
| `FE_In_Progress` | Code and base unit tests ready (`Guided` and `gate2_approved.fe == false`) | `FE_Gate2_Pending` | `frontend_dev` |
| `FE_In_Progress` | Code and base unit tests ready (`Normal`/`Turbo`, or `gate2_approved.fe == true`) | `FE_In_QA` | `frontend_dev` |
| `FE_Gate2_Pending` | Human approval of FE code (`gate2_approved.fe = true`) | `FE_In_QA` | `product_owner` *(CLI `approve`)* |
| `FE_Gate2_Pending` | Human rejection of FE code | `FE_In_Progress` | `product_owner` *(CLI `reject`)* |
| `FE_In_QA` | FE QA failure with `fe_qa_attempts < 2/2` | `FE_In_Progress` | `qa_lead` |
| `FE_In_QA` | FE QA failure at `2/2`, or High Risk / security fix $> 10$ files or $> 200$ lines | `Blocked_Circuit_Breaker` | `qa_lead` |
| `FE_In_QA` | FE QA filters passed + `scribe` + tag (`Normal`/`Guided`) | `Gate3_Pending` | `qa_lead` |
| `FE_In_QA` | FE QA filters passed + `scribe` + tag (`Turbo`) | `Ready_for_Dev` | `qa_lead` |
| `Blocked_Circuit_Breaker` | `architect` starts redesign (`requires_human_gate1: true`, QA counters reset to `0/2`) | `Draft` | `architect` |
| `Gate3_Pending` | Human approval of QA Report and Buildlog | `Ready_for_Dev` | `product_owner` *(CLI `approve`)* |
| `Gate3_Pending` | Human rejection due to layer technical defect (invalidates tag) | `BE_In_Progress` / `FE_In_Progress` | `product_owner` *(CLI `reject`)* |
| `Gate3_Pending` | Human rejection due to design/contract defect (`requires_human_gate1: true`) | `Draft` | `product_owner` *(CLI `reject`)* |
| `Ready_for_Dev` | `certified/issue-{hash}` tag check, merge to `dev`, `.env.example` parity, deploy to `Dev` | `Deployed_Dev` | `devops` |
| *Any Active State* | API/infra error or 15-tool-call cap reaches `system_retries: 3/3` | `Paused_System_Error` | *Runtime / `aidlc-state`* |
| `Paused_System_Error` | Human intervention (`system_retries` reset to `0/3`, restores `previous_status`) | *`previous_status`* | `product_owner` *(CLI `approve`)* |

### 2.5. Circuit Breakers (Quality vs. Technical) and Delivery Certification

* **Quality Circuit Breaker (`Blocked_Circuit_Breaker`):** Triggered when a QA stage (`BE_In_QA` or `FE_In_QA`) accumulates `2/2` failures (regardless of which subagent failed) or when `qa_security` reports High Risk or a fix exceeding $> 10$ files or $> 200$ lines. `architect` transitions the issue to `Draft` with `requires_human_gate1: true`, documents a `QA Block Resolution` section in `issue-{hash}.md`, redesigns contracts/mockups (with `ux_ui_designer` if needed), and submits to `Gate1_Pending` for mandatory human approval (overriding `Turbo`).
* **Technical Circuit Breaker (`Paused_System_Error`):** If an agent hits repeated infrastructure errors, LLM API timeouts, context window limits, or the 15-tool-call cap without advancing state, `aidlc-state` stores `previous_status`, increments `system_retries`, and at `3/3` pauses the issue and alerts the Product Owner.
* **Delivery Certification (`certified/issue-{hash}`):** After the final QA stage passes and `scribe` completes its documentation commit, the `aidlc-state`/`git-scoped` hook creates the immutable Git tag `certified/issue-{hash}` on that commit. In `Ready_for_Dev`, `devops` verifies that `certified/issue-{hash}` is an ancestor of `HEAD` and that `git diff --name-only certified/issue-{hash}..HEAD` contains no files outside `.backlog/`.

---

## 3. Folder Structure, Git, and System Artifacts

### 3.1. Directory Tree (Factory `aidlc-root/` and Product `${PROJECT}/`)

```
aidlc-root/                             <-- [Git 1: The AIDLC Factory]
├── AGENTS.md                           <-- Global constitution: state machine and core rules
├── tiers.yaml                          <-- Centralized Tier-to-model (primary/fallback) & thinking_level mapping
├── .agents/                            <-- Antigravity subagents and MCP config
│   ├── agents/                         <-- Auto-generated subagent definitions (synced from agents/*.yaml)
│   └── mcp_config.json                 <-- Technical catalog of available MCP servers
├── .gitignore                          <-- Ignores /.projects and .env files
├── .aiignore                           <-- Blocks agents from reading/writing .env files
├── mcp-servers/                        <-- Local Factory MCP servers
│   ├── aidlc-state/                    <-- State control, handoffs, PO CLI, and notifications
│   ├── filesystem-scoped/              <-- Role- and state-filtered file access
│   ├── shell-runner/                   <-- Command execution with environment sanitization
│   ├── git-scoped/                     <-- Role-scoped Git operations and branch/tag hooks
│   └── codegraph/                      <-- Dependency impact analysis for QA Regression
├── scripts/                            <-- Deterministic helper scripts
│   ├── notify-po.sh                    <-- Product Owner notification hook
│   ├── qa-env-up.sh                    <-- Encapsulated Docker Compose startup for QA
│   └── qa-env-down.sh                  <-- Encapsulated Docker Compose teardown for QA
├── agents/                             <-- Per-role policies in <caller_agent_id>.yaml format
├── skills/                             <-- Technical knowledge, embedded templates, and checklists
├── playbooks/                          <-- Step-by-step workflows and control Gates
│
└── .projects/                          <-- Isolated product zone
    └── <project-name>/                 <-- ${PROJECT} [Git 2: Unified Product Monorepo]
        ├── .gitignore                  <-- Ignores .env, node_modules, builds, etc.
        ├── .aiignore                   <-- Blocks local secrets from agents
        ├── docker-compose.yml          <-- Local orchestration for integration and E2E tests
        ├── .backlog/                   <-- Single source of truth for issues
        │   └── issue-{hash}.md         <-- Atomic tasks, YAML frontmatter, reports, and handoffs
        ├── specs/                      <-- Living contracts and ephemeral mockups
        │   ├── tokens.css              <-- Global visual variables
        │   ├── db-schema.md            <-- Living contract for tables, indexes, and relations
        │   ├── api-contracts.md        <-- Cross-layer input/output contracts
        │   └── mockups/                <-- Gate 1 HTML+CSS prototypes (ephemeral, non-listable)
        │       └── issue-{hash}.html
        ├── tests/                      <-- Cross-layer tests against Docker Compose
        │   ├── api/                    <-- ${PROJECT}/tests/api/ (HTTP integration)
        │   └── e2e/                    <-- ${PROJECT}/tests/e2e/ (browser flows)
        ├── memory/                     <-- Evolutionary memory (managed by Scribe)
        │   ├── index.md                <-- Lightweight global index grouped by domain (3 lines/task)
        │   └── buildlog-{hash}.md      <-- Per-task, per-layer memory (on-demand read)
        ├── frontend/                   <-- Frontend app (selective deploy e.g. Vercel)
        │   ├── .env.example            <-- Template visible to agents
        │   ├── .env                    <-- Blocked (local secrets)
        │   ├── src/
        │   └── tests/unit/             <-- ${PROJECT}/frontend/tests/unit/
        └── backend/                    <-- Backend app (selective deploy e.g. Render/Railway)
            ├── .env.example            <-- Template visible to agents
            ├── .env                    <-- Blocked (local secrets)
            ├── src/
            └── tests/unit/             <-- ${PROJECT}/backend/tests/unit/
```

### 3.2. Constitution (`AGENTS.md`), Monorepo, and Branching Lifecycle

* **Constitution (`aidlc-root/AGENTS.md`):** Loaded by every agent at session start. Defines the official state machine, security rules, and role boundaries so no agent invents states or skips stages.
* **Permanent branches (`main` and `dev`):** Protected against direct writes from any agent other than `devops`. Only `devops` merges into `dev` during `release-deploy`.
* **Per-issue branch (`feat/issue-{hash}`) and deterministic hooks:** Upon Gate 1 approval, an internal `aidlc-state`/`git-scoped` hook creates `feat/issue-{hash}` from `dev` if it does not exist (or checks it out if the issue was reopened via contract change or Circuit Breaker), commits initial `.backlog/` and `specs/` artifacts, resets `be_qa_attempts`/`fe_qa_attempts` to `0/2`, and clears `requires_human_gate1` to `false`.
* **Commits for non-Git-RW roles:** Changes to `.backlog/` and `specs/` authored by `architect`, `ux_ui_designer`, and `qa_lead` are committed automatically by `aidlc-state`/`git-scoped` transition hooks, keeping the working tree clean without extra LLM turns.
* **Collision-free sequential flow:** Because execution follows $\text{BE} \rightarrow \text{QA} \rightarrow \text{FE} \rightarrow \text{QA} \rightarrow \text{Scribe}$, agents take turns on `feat/issue-{hash}` without `.git/index.lock` collisions or temporary worktrees.
* **Closure and cleanup:** In `Ready_for_Dev`, `devops` validates `certified/issue-{hash}`, merges `feat/issue-{hash}` into `dev`, deletes `feat/issue-{hash}`, and deploys the layers listed in `changed_layers` to `Dev`.

### 3.3. Issue Management and YAML Frontmatter (`.backlog/issue-{hash}.md`)

All backlog files use lowercase naming (`issue-{hash}.md`) and enforce the following YAML frontmatter:

```yaml
---
id: issue-{hash}
domain: billing                  # Primary domain (closed catalog in memory/index.md)
scope: fullstack                 # fullstack | backend_only | frontend_only
status: Draft                    # Current state machine status
previous_status: null            # Previous status to resume after Paused_System_Error
governance: Normal               # Turbo | Normal | Guided
requires_human_gate1: false      # true after Blocked_Circuit_Breaker or REQUEST_CONTRACT_CHANGE
priority: Normal                 # Alta | Normal
depends_on: []                   # Parent issue IDs required in Deployed_Dev
current_owner: architect         # Active agent canonical ID or product_owner
system_retries: 0/3              # Technical retry cap per turn (LLM/API/loop)
be_qa_attempts: 0/2              # Cumulative bounces in BE_In_QA
fe_qa_attempts: 0/2              # Cumulative bounces in FE_In_QA
gate2_approved:
  be: false                      # true after initial BE delivery approval in Guided mode
  fe: false                      # true after initial FE delivery approval in Guided mode
changed_layers: []               # Modified layers (e.g., ["backend", "frontend"])
---
```

### 3.4. Contracts, Tests, and Evolutionary Memory

#### 3.4.1. Living Contracts, Change Control, and Ephemeral Mockups (`specs/`)

* `ux_ui_designer` creates `specs/tokens.css` in Phase 0 (updating it only when adding global tokens) and generates self-contained `specs/mockups/issue-{hash}.html` prototypes for every UI-impacting issue (`fullstack` or `frontend_only`). No agent may list `specs/mockups/`; they may only open the exact path linked to their issue.
* `architect` defines `specs/db-schema.md` and `specs/api-contracts.md` in `Draft`. During `BE_In_Progress` and `FE_In_Progress`, `specs/` is read-only (`RO`) for developers.
* **Change control and scope escalation:** If `backend_dev` or `frontend_dev` hits a contract mismatch or missing field in `specs/`, they pause work, leave partial changes clean or committed on `feat/issue-{hash}`, and return the issue to `Draft` via `REQUEST_CONTRACT_CHANGE` (`requires_human_gate1: true`) with details in `blocking_notes`. If the issue started as `frontend_only`, `architect` escalates `scope` to `fullstack` before returning to `Gate1_Pending`.

#### 3.4.2. Canonical Test Suite Layout (`tests/`)

* `${PROJECT}/frontend/tests/unit/` and `${PROJECT}/backend/tests/unit/`: Layer-isolated unit tests. Developers write the base unit tests for their code; `qa_automation` runs them and adds edge-case/regression unit tests without overwriting existing ones.
* `${PROJECT}/tests/api/` and `${PROJECT}/tests/e2e/`: HTTP integration tests (`qa_automation`) and browser flows (`qa_manual`) executed against the stack launched by `qa-env-up.sh`.

#### 3.4.3. Evolutionary Modular Memory and Hygiene (`memory/`)

* `architect` initializes `memory/index.md` in Phase 0 with a closed catalog of functional and technical domains (e.g., `auth`, `billing`, `design-system`, `infra`, `core`).
* `scribe` groups minimalist entries (3 lines per task) under `## <Domain>` headings with a single primary domain per issue.
* `memory/buildlog-{hash}.md` files are read on demand when a future task modifies the same screen, endpoint, or table. At the close of Stage 6, `scribe` deletes `specs/mockups/issue-{hash}.html` (historical backup remains in Git).

---

## 4. Roles, Tiers, and Agent Catalog

### 4.1. Org Chart and Tier Matrix (`tiers.yaml`)

The architecture decouples roles from commercial model names by assigning each agent a **canonical ID** and a **fixed Tier** centrally resolved in `aidlc-root/tiers.yaml` (which configures `primary` and `fallback` model IDs plus `thinking_level`):

```
                       PRODUCT OWNER (Human)
                       │  [Notified via Hook on *_Pending / Blocks]
                       ▼
            Architect & Tech Lead (`architect`) [Tier 1 | high]
       ┌───────────────┼───────────────┬───────────────┐
       ▼               │ (Sequential)  │               ▼
UX/UI Designer         ▼               │         DevOps (`devops`)
(`ux_ui_designer`)  Backend Dev        │          [Tier 2 | medium]
 [Tier 2 | medium] (`backend_dev`)     │               ▲
                   [Tier 2 | medium]   │               │ (Ready_for_Dev)
                       │               │      Scribe (`scribe`) [Tier 3 | low]
                       ▼               │               ▲
                   [BE_In_QA]          │               │ (Final QA OK)
                       │               ▼               │
                       └──(BE OK)──> Frontend Dev ──> [FE_In_QA]
                                   (`frontend_dev`)
                                   [Tier 2 | medium]

                     QA Lead (`qa_lead`) [Tier 1 | high] (Governs BE_In_QA & FE_In_QA)
                     ┌───────┼───────┬───────┐
                     ▼       ▼       ▼       ▼
                   Auto    Manual   Sec    Regr
                 [T2|med] [T2M|med][T1|high][T2|med]
```
Reference: [Sequential Pipeline](../.refs/aidlc_v3_sequential_pipeline_2_2.html)

| Agent | Canonical ID | Tier | Thinking Level | Capability Profile | Primary Responsibility |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Architect & Tech Lead** | `architect` | `tier_1` | `high` | Deep reasoning & broad context | Designs plans, DB schemas, `specs/` contracts, and resolves QA blocks. |
| **QA Lead** | `qa_lead` | `tier_1` | `high` | Analytical reasoning & orchestration | Launches encapsulated stack, orchestrates BE/FE funnels, governs Circuit Breaker, closes Gate 3. |
| **QA Security** | `qa_security` | `tier_1` | `high` | Security analysis & risk assessment | Audits OWASP in `BE_In_QA` and client-side security/XSS/dependencies in `FE_In_QA`. |
| **UX/UI Designer** | `ux_ui_designer` | `tier_2` | `medium` | Visual generation & prototyping | Maintains `specs/tokens.css` and creates pure HTML+CSS mockups for Gate 1. |
| **Backend & DB Dev** | `backend_dev` | `tier_2` | `medium` | Business logic & persistence | Builds services, APIs, deterministic migrations, and base BE unit tests. |
| **Frontend Dev** | `frontend_dev` | `tier_2` | `medium` | UI & state implementation | Builds UI using `tokens.css`, Gate 1 mockup, certified real API, and base FE unit tests. |
| **QA Automation** | `qa_automation` | `tier_2` | `medium` | Automated test engineering | Runs/expands unit tests (`*/tests/unit/`) and writes HTTP integration tests (`tests/api/`). |
| **QA Manual** | `qa_manual` | `tier_2_multimodal` | `medium` | Visual comprehension & navigation | Audits screenshots in `FE_In_QA` against `tokens.css`/mockup and records E2E in `tests/e2e/`. |
| **QA Regression** | `qa_regression` | `tier_2` | `medium` | Dependency & diff analysis | Cross-references `git diff` with **CodeGraph** and runs targeted or full suites. |
| **DevOps** | `devops` | `tier_2` | `medium` | Infrastructure, Git & CI/CD | Manages monorepo, merge to `dev`, `.env.example` parity, Docker Compose, and `Dev` deploy. |
| **Scribe** | `scribe` | `tier_3` | `low` | Synthesis & technical writing | Writes buildlogs, updates `memory/index.md`, syncs contracts, and purges mockups. |

### 4.2. Skill Origin Legend and Strategy (`architect`)

> **Skill Origin Legend:**
> * **`[Custom]`**: Skill built specifically for AIDLC conventions and paths.
> * **`[Prebuilt]`**: Standard community skill integrated as-is.
> * **`[Prebuilt + Tuned]`**: Community base adapted for `${PROJECT}/specs/`.

#### Architect & Tech Lead (`architect`) `[tier_1]`
* **Skills:**
  * `[Custom]` `discovery-interviewer`: Leads initial discovery interviews on greenfield projects to define requirements and stack.
  * `[Custom]` `repo-analyzer`: Surgical inspection of brownfield repositories (manifests, folder tree, `docker-compose.yml`, `.env.example`, schemas, `README.md`) without bloating context.
  * `[Custom]` `issue-planner`: Breaks work into atomic tasks in `.backlog/issue-{hash}.md` with complete YAML frontmatter. Tags prerequisite refactors (CORS, auth) with `priority: Alta` on onboarded repos.
  * `[Custom]` `spec-auditor`: Authors `specs/api-contracts.md` and `specs/db-schema.md`, and handles `REQUEST_CONTRACT_CHANGE` (escalating `frontend_only` $\rightarrow$ `fullstack` when required).
* **Playbooks:**
  * `project-kickoff` *(Phase 0)*: Runs discovery, creates `db-schema.md` and `api-contracts.md`, initializes `memory/index.md` and `.backlog/`, coordinates `tokens.css` with `ux_ui_designer`, and delegates to `devops` (`INIT_PROJECT_INFRA`).
  * `onboard-existing-project` *(Phase 0)*: Runs `repo-analyzer`, rebuilds `specs/` contracts, coordinates with `devops` (`INIT_PROJECT_INFRA`) to place existing code under `${PROJECT}/backend/`, initializes `.backlog/` and `memory/index.md`, and schedules prerequisite (`backend_only`) and UI (`frontend_only`) tasks.
  * `dispatch-issue`: Orders `.backlog/` by priority (`Alta` before `Normal`), verifies `depends_on` in `Deployed_Dev`, reads `memory/index.md`, coordinates mockup with `ux_ui_designer`, executes Gate 1 (`Gate1_Pending`), and dispatches to `BE_In_Progress` or `FE_In_Progress`. Handles Circuit Breaker rescues via `Blocked_Circuit_Breaker` $\rightarrow$ `Draft`.

### 4.3. Execution Specialists

#### 4.3.1. UX/UI Designer (`ux_ui_designer`) `[tier_2]`
* **Role:** Maintains `specs/tokens.css` and builds pure HTML+CSS mockups (`specs/mockups/issue-{hash}.html`) for Gate 1.
* **Skills:**
  * `[Prebuilt + Tuned]` `design-system` *(Base: Anthropics Skills / Skills.sh)*: Creates and maintains `specs/tokens.css`.
  * `[Custom]` `html-mockup-prototyper`: Builds `specs/mockups/issue-{hash}.html` linked to `../tokens.css` showing layout, key states, and visual hierarchy.
  * `[Prebuilt]` `wireframing-flow` *(Skills.sh)*: Navigation structure, information architecture, and user flows.
  * `[Prebuilt]` `aesthetic-guardrails` *(Skills.sh)*: Contrast, visual hierarchy, and aesthetic consistency.
* **Playbooks:**
  * `gate1-mockup`: Invoked by `architect` in `Draft` for UI issues (`fullstack`/`frontend_only`). Updates `tokens.css` (only if needed), generates the mockup, and returns control without mutating states.

#### 4.3.2. Backend & DB Dev (`backend_dev`) `[tier_2]`
* **Role:** Implements business logic, deterministic migrations, and base unit tests on `feat/issue-{hash}` adhering to `specs/`.
* **Skills:**
  * `[Prebuilt]` `onion-architecture` *(Skills.sh)*: Keeps business logic decoupled from DB and HTTP layers.
  * `[Prebuilt]` `safe-db-migrations` *(Skills.sh)*: Deterministic, reversible schema migrations per `specs/db-schema.md`.
  * `[Prebuilt]` `strapi-builder` *(Skills.sh)*: Content-Types, roles, permissions, and webhooks for Strapi stacks.
  * `[Custom]` `api-contracts-validator`: Validates against frozen `specs/api-contracts.md`; returns to `Draft` via `REQUEST_CONTRACT_CHANGE` on mismatch.
* **Playbooks:**
  * `backend-build`: Validates `status: BE_In_Progress`, reads `memory/index.md`, implements code and base unit tests, logs progress via `aidlc-state` (`log_progress`), commits to `feat/issue-{hash}` (`backend/**`), and transitions to `BE_Gate2_Pending` or `BE_In_QA`.

#### 4.3.3. Frontend Dev (`frontend_dev`) `[tier_2]`
* **Role:** Builds the UI on `feat/issue-{hash}` after `BE_In_QA` is certified (or after Gate 1 for `frontend_only`), consuming `tokens.css`, the mockup, and the real API.
* **Skills:**
  * *Cross-stack:* `[Prebuilt + Tuned]` `design-system`, `[Prebuilt]` `web-design-guidelines`.
  * *Angular stack:* `[Prebuilt]` `angular-developer`, `[Prebuilt]` `angular-new-app`.
  * *Next.js / React stack:* `[Prebuilt]` `vercel-react-best-practices`, `[Prebuilt]` `vercel-composition-patterns`, `[Prebuilt]` `next-dev-loop`.
* **Playbooks:**
  * `frontend-build`: Validates `status: FE_In_Progress`, reads `memory/index.md` and relevant buildlogs, implements components and base unit tests against the real API. On API mismatch, leaves partial work clean/committed and returns to `Draft` via `REQUEST_CONTRACT_CHANGE`. Upon completion, logs progress via `aidlc-state`, commits to `feat/issue-{hash}` (`frontend/**`), and transitions to `FE_Gate2_Pending` or `FE_In_QA`.

#### 4.3.4. DevOps (`devops`) `[tier_2]`
* **Role:** Manages local Docker infrastructure, monorepo Git hygiene, merges to `dev`, `.env.example` parity, and selective deployments up to `Dev` (`Deployed_Dev`). **Never deploys to `Prod`.**
* **Skills:**
  * `[Prebuilt]` `docker-compose-orchestrator` *(Skills.sh)*: Creates `Dockerfile`s and `${PROJECT}/docker-compose.yml`.
  * `[Prebuilt]` `ci-cd-pipelines` *(Skills.sh)*: Selective directory-based deployments (`frontend/`, `backend/`) to `Dev`.
  * `[Prebuilt]` `backup-and-recovery` *(Skills.sh)*: Automated backups for dev/staging databases.
  * `[Custom]` `git-hygiene`: Initializes `${PROJECT}/` monorepo, enforces protected branches, and executes clean merges on issue closure.
* **Playbooks:**
  * `init-project-infra` *(Phase 0)*: Sets up directory layout, unified Git repo with `.gitignore`/`.aiignore`, per-layer `.env.example`, and brownfield folder placement without editing `*/src/**`.
  * `setup-local-e2e`: Verifies `.env.example` parity and prepares `docker-compose.yml` for `scripts/qa-env-up.sh`.
  * `release-deploy`: Validates `status: Ready_for_Dev`, verifies the `certified/issue-{hash}` tag and ensures no changes outside `.backlog/` exist after the tag, checks `.env.example` parity, merges `feat/issue-{hash}` into `dev`, deletes `feat/issue-{hash}`, deploys `changed_layers` to `Dev`, and updates status to `Deployed_Dev`.

#### 4.3.5. Scribe (`scribe`) `[tier_3]`
* **Role:** Maintains evolutionary memory, syncs post-QA contracts, and purges ephemeral mockups. Documentation-only; never mutates issue states. Runs at `qa_lead` closure in all modes (`Turbo`, `Normal`, `Guided`).
* **Skills:**
  * `[Custom]` `buildlog-memory-writer`: Analyzes the unified `git diff` of `feat/issue-{hash}` and `qa_lead`'s report to:
    1. Generate `${PROJECT}/memory/buildlog-{hash}.md` (3-line header, per-layer sections, QA patch summary, verified contract).
    2. Append the 3-line summary to `${PROJECT}/memory/index.md` under `## <Domain>`.
    3. Sync verified endpoints in `specs/api-contracts.md` and current schema in `specs/db-schema.md`.
    4. Delete `${PROJECT}/specs/mockups/issue-{hash}.html` (if present) and create the final documentation commit on `feat/issue-{hash}`.

### 4.4. Quality Assurance (QA) Cell

#### 4.4.1. QA Lead (`qa_lead`) `[tier_1]` and Specialized Funnels
* **Role:** Starts and tears down Docker Compose, orchestrates `BE_In_QA` and `FE_In_QA` funnels, invokes `scribe` upon final layer approval, consolidates evidence in `.backlog/issue-{hash}.md`, and governs Gate 3.
* **Skills:**
  * `[Custom]` `backlog-gate-certifier`: Validates precondition (`BE_In_QA` or `FE_In_QA`), reads `scope` and `governance`, invokes `scribe` on final layer closure, updates `changed_layers`, writes the **Quality Certification (QA Gate Passed)** block, and transitions to `FE_In_Progress`, `Gate3_Pending`, or `Ready_for_Dev` (triggering the `certified/issue-{hash}` tag hook).
* **Playbook (`qa-gate-pipeline`):**
  1. **Step 0 (Encapsulated Environment):** Runs `aidlc-root/scripts/qa-env-up.sh ${PROJECT}` (starts Docker Compose while verifying `.env.example` parity without exposing secrets) before subagents, and `aidlc-root/scripts/qa-env-down.sh ${PROJECT}` on stage exit.
  2. **Backend Funnel (`BE_In_QA`):** `0. qa-env-up.sh` $\rightarrow$ `1. qa_automation` *(BE unit + `tests/api/`)* $\rightarrow$ `2. qa_security` *(OWASP + contracts)* $\rightarrow$ `3. qa_regression` *(BE impact)*. If `scope == backend_only`, proceeds to `4. scribe`.
  3. **Frontend Funnel (`FE_In_QA`):** `0. qa-env-up.sh` $\rightarrow$ `1. qa_automation` *(FE unit)* $\rightarrow$ `2. qa_manual` *(visual audit against `tokens.css`/mockup + E2E `tests/e2e/`)* $\rightarrow$ `3. qa_security` *(XSS, dependencies, client secrets)* $\rightarrow$ `4. qa_regression` *(cross-layer impact)* $\rightarrow$ `5. scribe`.
  4. **Code separation and return:** No QA agent may edit `*/src/**`. On failure with remaining attempts (`< 2/2`), `qa_lead` logs the defect report and returns the issue to `BE_In_Progress` or `FE_In_Progress`.
  5. **Circuit Breaker:** Upon reaching `2/2` stage failures (or an immediate `qa_security` block), `qa_lead` transitions the issue to `Blocked_Circuit_Breaker`.
  6. **Full stage restart after fixes:** Any code patch restarts the stage from **Step 0 (`qa-env-up.sh`)** and **Step 1 (`qa_automation`)**.

#### 4.4.2. QA Subagents
* **QA Automation (`qa_automation`) `[tier_2]`:**
  * *Skills:* `[Prebuilt]` `vitest-testing` / `jest-testing` (`*/tests/unit/`), `[Prebuilt]` `playwright-api-testing` (`${PROJECT}/tests/api/`).
* **QA Manual (`qa_manual`) `[tier_2_multimodal]`:**
  * *Skills:* `[Prebuilt]` `browser-use` / `playwright-browser` (`${PROJECT}/tests/e2e/`).
  * *Playbooks:* `e2e-exploration-loop` (`FE_In_QA` only).
* **QA Security (`qa_security`) `[tier_1]`:**
  * *Skills:* `[Prebuilt + Tuned]` `owasp-security-auditor`.
  * *Playbooks:* `security-triage-protocol` (in `BE_In_QA`, checks `401` tests, OWASP, and contracts; in `FE_In_QA`, audits XSS, dependencies, and client-side secret exposure; triggers immediate `Blocked_Circuit_Breaker` via `qa_lead` on High Risk or if the fix exceeds $> 10$ files or $> 200$ lines).
* **QA Regression (`qa_regression`) `[tier_2]`:**
  * *Skills:* `[Prebuilt + Tuned]` `codegraph-impact-analyzer`, `[Custom]` `targeted-regression-runner`, `[Custom]` `full-regression-runner`.

---

## 5. Communication Protocol and Handoffs

To avoid bloating context windows with full chat histories, every turn transfer uses a **Structured Handoff Package** written by `aidlc-state` (`append_handoff`) into the `## Handoff Log` section of `${PROJECT}/.backlog/issue-{hash}.md` and passed to the receiving agent.

### 5.1. Mandatory Handoff Structure (9 Fields)

```yaml
handoff:
  timestamp: "2026-12-11T10:30:00Z"     # ISO-8601 timestamp (injected by aidlc-state)
  issue_id: "issue-{hash}"
  from_agent: "architect"               # Sender canonical ID
  to_agent: "backend_dev"               # Receiver canonical ID (or "product_owner")
  action_type: "DISPATCH_BACKEND"       # Closed action catalog
  state_transition: "Gate1_Pending -> BE_In_Progress"
  context_refs:                         # Exact files the receiver is allowed to read
    - "${PROJECT}/.backlog/issue-{hash}.md"
    - "${PROJECT}/specs/db-schema.md"
    - "${PROJECT}/specs/api-contracts.md"
  summary: |
    Plan and contracts approved at Gate 1. Branch feat/issue-{hash} ready from dev.
    Implement POST /api/v1/invoices per api-contracts.md.
  blocking_notes: "None"                # Mandatory on QA bounce-back or contract change
```

### 5.2. Closed `action_type` Catalog

| `action_type` | Sender $\rightarrow$ Receiver | Purpose |
| :--- | :--- | :--- |
| `INIT_PROJECT_INFRA` | `architect` $\rightarrow$ `devops` | Initialize monorepo, folders, `.env.example`, or brownfield layout in Phase 0. |
| `REQUEST_MOCKUP` | `architect` $\rightarrow$ `ux_ui_designer` | Request HTML+CSS prototype during `Draft`. |
| `REQUEST_GATE_APPROVAL` | `architect` / *Devs* / `qa_lead` $\rightarrow$ `product_owner` | Request human approval at Gate 1, Gate 2 (BE/FE), or Gate 3. |
| `DISPATCH_BACKEND` | `architect` $\rightarrow$ `backend_dev` | Start backend implementation after Gate 1 (`fullstack` / `backend_only`). |
| `DISPATCH_FRONTEND` | `architect` / `qa_lead` $\rightarrow$ `frontend_dev` | Start frontend implementation after Gate 1 (`frontend_only`) or `BE_In_QA` (`fullstack`). |
| `REQUEST_CONTRACT_CHANGE` | `backend_dev` / `frontend_dev` $\rightarrow$ `architect` | Pause build and return to `Draft` for `specs/` change (`requires_human_gate1: true`). |
| `NOTIFY_QA_READY` | `backend_dev` / `frontend_dev` $\rightarrow$ `qa_lead` | Layer complete; start specialized QA funnel (`BE_In_QA` or `FE_In_QA`). |
| `RUN_QA_STAGE` | `qa_lead` $\rightarrow$ *QA Subagent* / `scribe` | Execute a specific filter (`automation`, `manual`, `security`, `regression`, `scribe`). |
| `RETURN_QA_DEFECT` | `qa_lead` $\rightarrow$ `backend_dev` / `frontend_dev` | Return a specific failure (`< 2/2`) with stacktrace and failing test path. |
| `ESCALATE_CIRCUIT_BREAKER` | `qa_lead` $\rightarrow$ `architect` | Escalate block (`2/2` failures or High Risk security finding) for mandatory redesign. |
| `TRIGGER_DEV_DEPLOY` | `qa_lead` / `product_owner` $\rightarrow$ `devops` | Release `Ready_for_Dev` for `feat/issue-{hash} -> dev` merge and deploy to `Deployed_Dev`. |

### 5.3. Context Hygiene, Traceability, and Tool-Call Cap

1. **Scoped reading via `context_refs`:** Receiving agents must not scan the entire repository; they only open files listed in `context_refs` plus their domain section in `${PROJECT}/memory/index.md`.
2. **15-tool-call cap per turn:** The Antigravity harness / orchestrator runtime tracks consecutive tool calls (`shell`/`filesystem`) per turn. Exceeding **15 calls** without passing tests or advancing state terminates the turn and invokes `aidlc-state` to increment `system_retries` (triggering `Paused_System_Error` at `3/3`).
3. **Gate 3 traceability:** Every handoff is appended to `.backlog/issue-{hash}.md` with an ISO-8601 timestamp for full auditability.

---

## 6. MCP Infrastructure, Permissions, and Security

### 6.1. Antigravity Harness Adaptation, `tiers.yaml`, and `.agents/mcp_config.json` Catalog

* **Native support:** Antigravity loads `AGENTS.md`, local MCP servers in `.agents/mcp_config.json`, skills, and subagents (`.agents/agents/*.md`) directly.
* **Identity validation in MCP wrappers:** All custom wrappers (`filesystem-scoped`, `shell-runner`, `git-scoped`, `aidlc-state`) require a mandatory `caller_agent_id` parameter on every call and validate permissions against `aidlc-root/agents/<caller_agent_id>.yaml` and the live state of `issue-{hash}.md`.
* **Model & `thinking_level` resolution (`tiers.yaml`):** Each `agents/<caller_agent_id>.yaml` declares its Tier key (`tier_1`, `tier_2`, `tier_2_multimodal`, `tier_3`), and the runtime resolves the `primary` model, `fallback` model, and `thinking_level` (`high`, `medium`, `low`) from `aidlc-root/tiers.yaml`.

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "node",
      "args": ["mcp-servers/filesystem-scoped/index.js"],
      "env": {
        "PROJECT_ROOT": "${PROJECT}",
        "AGENTS_POLICY_DIR": "agents/",
        "MCP_FS_DENY_GLOBS": "**/.env,**/.env.*,!**/.env.example,**/.git/**,**/.ver/**,!**/.ver/aidlc_system_architecture_v1_0_en.md",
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

### 6.2. Consolidated Role & MCP Permission Matrix

> **Baseline rule:** `**/.env` and `**/.env.*` (except `**/.env.example`) are blocked for **all** roles. All roles may invoke `get_issue_state`, `append_handoff`, and `log_progress` on `aidlc-state` during their active turn.

| Role / Subagent (`ID`) | Filesystem (`RW` / `RO` / `Blocked`) | Shell | Git (Monorepo `${PROJECT}`) | `aidlc-state` (`set_issue_status`) | Special Tools |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Architect** (`architect`) | **RW:** `.backlog/**`, `specs/**` *(in `Draft`)*, `memory/index.md`<br>**RO:** `frontend/**`, `backend/**`, `tests/**`, `memory/buildlog-*`, `**/.env.example`<br>**Blocked:** `frontend/src/**` (W), `backend/src/**` (W) | Disabled | Read-Only (`status`, `log`, `diff`, `show`) *(commits via hook)* | Yes (Plan / Gate 1 / CB Rescue $\rightarrow$ `Draft`) | None |
| **UX/UI Designer** (`ux_ui_designer`) | **RW:** `specs/tokens.css`, `specs/mockups/issue-{hash}.html` *(in `Draft`)*<br>**RO:** Rest of `specs/**`, `memory/**`, `.backlog/**`<br>**Blocked:** `frontend/**`, `backend/**`, `tests/**`, listing `specs/mockups/` | Disabled | Disabled *(commits via hook)* | Blocked *(`get`/`handoff`/`progress` only)* | None |
| **Backend Dev** (`backend_dev`) | **RW:** `backend/**` (incl. `backend/tests/unit/**`)<br>**RO:** `specs/**` *(frozen)*, `memory/**`, `.backlog/**`, `backend/.env.example`<br>**Blocked:** `frontend/**`, `specs/**` (W) | Restricted (`build`, `lint`, migrations, unit tests in `backend/`; no `docker`) | RW on `feat/issue-{hash}` scoped to `backend/**` *(no `dev`/`main`)* | Yes (`BE_In_Progress` $\rightarrow$ `BE_In_QA` / `BE_Gate2_Pending` / `Draft`) | None |
| **Frontend Dev** (`frontend_dev`) | **RW:** `frontend/**` (incl. `frontend/tests/unit/**`)<br>**RO:** `specs/**` *(frozen)*, `memory/**`, `.backlog/**`, `frontend/.env.example`<br>**Blocked:** `backend/**`, `specs/**` (W) | Restricted (`npm/pnpm/ng/next` in `frontend/`; no `docker`) | RW on `feat/issue-{hash}` scoped to `frontend/**` *(no `dev`/`main`)* | Yes (`FE_In_Progress` $\rightarrow$ `FE_In_QA` / `FE_Gate2_Pending` / `Draft`) | None |
| **QA Lead** (`qa_lead`) | **RW:** `.backlog/issue-{hash}.md`<br>**RO:** `specs/**`, `memory/**`, `frontend/**`, `backend/**`, `tests/**`<br>**Blocked:** `frontend/src/**`, `backend/src/**` | Encapsulated (`scripts/qa-env-up.sh`, `scripts/qa-env-down.sh`) | Read-Only (`rev-parse`, `status`, `log`, `diff`) *(commits & tag via hook)* | Yes (QA Reject / CB / `FE_In_Progress` / Gate 3 / `Ready_for_Dev`) | QA subagent & `scribe` orchestrator |
| **QA Automation** (`qa_automation`) | **RW:** `frontend/tests/unit/**`, `backend/tests/unit/**`, `tests/api/**`<br>**RO:** `.backlog/**`, `specs/**`, `frontend/**`, `backend/**`, `**/.env.example`<br>**Blocked:** `frontend/src/**`, `backend/src/**`, `tests/e2e/**` | Restricted (`vitest`, `jest`, `playwright` API; no `docker`) | RW on `feat/issue-{hash}` scoped to `frontend/tests/unit/**`, `backend/tests/unit/**`, `tests/api/**` | Blocked *(`get`/`handoff`/`progress` only)* | Unit & HTTP API runners (`playwright`) |
| **QA Manual** (`qa_manual`) | **RW:** `tests/e2e/**`<br>**RO:** `specs/**`, `.backlog/**`, `frontend/**`<br>**Blocked:** `frontend/src/**`, `backend/**` | Restricted (local E2E runner; no `docker`) | RW on `feat/issue-{hash}` scoped to `tests/e2e/**` | Blocked *(`get`/`handoff`/`progress` only)* | Browser (`browser` + multimodal vision) |
| **QA Security** (`qa_security`) | **RW:** None<br>**RO:** `frontend/**`, `backend/**`, manifests, `specs/api-contracts.md`, `**/.env.example`<br>**Blocked:** Writes in `${PROJECT}/**` | Restricted (SAST, Semgrep, `npm audit`, `pip-audit`) | Read-Only (`diff`, `log`, `show`) | Blocked *(`get`/`handoff`/`progress` only)* | SAST / OWASP scanners |
| **QA Regression** (`qa_regression`) | **RW:** None<br>**RO:** `frontend/**`, `backend/**`, `specs/**`, `tests/**`, `**/.env.example`<br>**Blocked:** Writes in `${PROJECT}/**` | Restricted (`targeted-regression-runner`, `full-regression-runner`) | Read-Only (`diff`, `log`, `rev-parse`, `status`) | Blocked *(`get`/`handoff`/`progress` only)* | **CodeGraph** (`codegraph-impact-analyzer`) |
| **DevOps** (`devops`) | **RW:** `docker-compose*.yml`, `Dockerfile*`, `.github/**`, `.gitignore`, `.aiignore`, `**/.env.example`<br>**RO:** `specs/**`, `memory/**`, `frontend/**`, `backend/**`, `tests/**`, `.backlog/**`<br>**Blocked:** `frontend/src/**`, `backend/src/**` | Restricted (`docker compose`, `.env.example` parity, `Dev` deploy) | Full RW (merge `feat/issue-{hash}` to `dev`, tag verification) | Yes (`Ready_for_Dev` $\rightarrow$ `Deployed_Dev`) | Docker Compose & `Dev` deploy CLI/CI |
| **Scribe** (`scribe`) | **RW:** `memory/buildlog-{hash}.md`, `memory/index.md`, `specs/api-contracts.md`, `specs/db-schema.md`, purge `specs/mockups/issue-{hash}.html`<br>**RO:** Rest of `specs/**`, `.backlog/**`, `frontend/**`, `backend/**`, `tests/**`<br>**Blocked:** `frontend/src/**`, `backend/src/**`, `tests/**` | Disabled | RW on `feat/issue-{hash}` scoped to `memory/**` and `specs/**` | Blocked *(`get`/`handoff`/`progress` only)* | None |

### 6.3. Secrets Management, Runtime Guarantees, and Environment Variable Contract

Agents are **strictly prohibited** from reading, writing, or printing real credentials. Secrets are isolated across three layers:

1. **Template (`.env.example`):** Writable only by `devops`; read-only for all other roles. Documents required keys with dummy values for parity checks.
2. **Local (`.env`):** Blocked by `.gitignore`, `.aiignore`, `filesystem-scoped`, and `shell-runner`.
3. **Cloud (`Dev` vs. `Prod`):** Injected directly from the cloud provider's secret vault (Vercel, Railway, Render, GitHub Secrets).

**Runtime security guarantees:**
* **`filesystem-scoped`:** Denies reads/writes on `**/.env*` (except `**/.env.example`), blocks writes to `specs/**` outside `Draft` (except `scribe` closure), and forbids directory listing on `specs/mockups/`.
* **`git-scoped`:** Blocks commits, merges, or pushes to `main`/`dev` for any agent other than `devops`, verifies staged files match the role's allowed glob, and runs deterministic branch and tag hooks.
* **`shell-runner`:** Strips `process.env` down to `SHELL_ENV_ALLOWLIST` (`PATH,HOME,DOCKER_HOST`), injects mock values from `.env.example`, and redacts secret patterns in `stdout`/`stderr` as `[REDACTED_SECRET]`.

**Environment variable contract for new features:**
* `architect` documents in `.backlog/issue-{hash}.md` or `specs/` the **exact variable name**, **where it is consumed** (`frontend`/`backend`), whether it is required, and expected missing/error behavior (including mocks/stubs).
* `backend_dev` and `frontend_dev` test their logic using local mocks/stubs without editing `.env.example`. Ambiguous contracts are never guessed; they are clarified before proceeding.
* `devops` adds the variable to `.env.example`, provisions test values in local Docker for QA, and verifies parity before promoting to `Deployed_Dev`.

### 6.4. `Dev` / `Prod` Boundary and Notification Hooks (`notify-po.sh`)

* **Automation boundary at `Deployed_Dev`:** Automated execution by `devops` and the entire AIDLC Factory ends upon publishing and verifying delivery in `Dev` (`Deployed_Dev`). **Promotion to `Prod` is strictly outside automated agent scope** and is performed manually by a human operator on the deployment platform (Vercel, Render, Railway).
* **Notification hook (`scripts/notify-po.sh`):** Invoked by `aidlc-state` only when human action is required: `Gate1_Pending` (`Normal`/`Guided`, or when `requires_human_gate1 == true`), `BE_Gate2_Pending`, `FE_Gate2_Pending`, `Gate3_Pending` (`Normal`/`Guided`), `Blocked_Circuit_Breaker`, and `Paused_System_Error`. In `Turbo` mode, automatic gates suppress notifications.