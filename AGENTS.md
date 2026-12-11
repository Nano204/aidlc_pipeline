# AIDLC Factory Constitution (`AGENTS.md`) — v1.0

This document is the global constitution for the **AIDLC (AI-Driven Lifecycle) Factory**. Every agent and subagent must load and obey these rules at session start.

---

## 1. Factory vs. Product Separation & `${PROJECT}` Convention

* **Factory (`aidlc/`):** Contains this constitution (`AGENTS.md`), centralized model mapping (`tiers.yaml`), agent policies (`agents/*.yaml`), skills (`skills/*/SKILL.md`), operational playbooks (`playbooks/*.md`), deterministic scripts (`scripts/*.sh`), and scoped MCP servers (`mcp-servers/*`).
* **Product (`${PROJECT}`):** Each product is an isolated monorepo located at `.projects/<project-name>`. `${PROJECT}` always resolves to `.projects/<project-name>`.
* **Test Layout:**
  * Cross-layer tests: `${PROJECT}/tests/api/` (HTTP integration) and `${PROJECT}/tests/e2e/` (browser E2E).
  * Layer unit tests: `${PROJECT}/backend/tests/unit/` and `${PROJECT}/frontend/tests/unit/`.

---

## 2. Model Governance (`tiers.yaml`) & Identity Enforcement

* **Centralized Tier Mapping:** Model selection (`primary` and `fallback`) and `thinking_level` (`extra_high`, `high`, `medium`, `low`, `off`) are centrally governed by `tiers.yaml`. Agent policy files (`agents/<caller_agent_id>.yaml`) reference a `tier` key (`tier_1`, `tier_2`, `tier_2_multimodal`, `tier_3`) and never hardcode model IDs.
* **Mandatory `caller_agent_id`:** Every custom MCP tool invocation (`filesystem-scoped`, `shell-runner`, `git-scoped`, `aidlc-state`, `codegraph`) MUST include `caller_agent_id` matching a canonical ID in `agents/`.
* **Single State Authority:** `aidlc-state` is the sole authority permitted to mutate issue status (`set_issue_status`), record technical retries (`record_system_retry`), and write issue progress/handoffs (`log_progress`, `append_handoff`).

---

## 3. 7-Stage Sequential Pipeline & `scope` Shortcuts

Every issue follows a deterministic 7-stage sequential pipeline guarded by 3 Gates, ending strictly at `Deployed_Dev`:

1. **Stage 1 — Spec/Plan + UX (`Draft` -> `Gate1_Pending`):** `architect` authors plan and `specs/` contracts; `ux_ui_designer` creates `specs/mockups/issue-{hash}.html` (for `fullstack` / `frontend_only`) and maintains `specs/tokens.css`.
2. **Stage 2 — Build Backend (`BE_In_Progress` -> `BE_Gate2_Pending` / `BE_In_QA`):** `backend_dev` implements business logic, migrations, and base unit tests.
3. **Stage 3 — QA Backend (`BE_In_QA`):** `qa_lead` starts Docker Compose via `scripts/qa-env-up.sh` and runs `qa_automation` -> `qa_security` -> `qa_regression` (+ `scribe` if `backend_only`).
4. **Stage 4 — Build Frontend (`FE_In_Progress` -> `FE_Gate2_Pending` / `FE_In_QA`):** `frontend_dev` builds UI consuming `tokens.css`, the Gate 1 mockup, and the certified real API.
5. **Stage 5 — QA Frontend (`FE_In_QA`):** `qa_lead` runs `qa_automation` -> `qa_manual` -> `qa_security` -> `qa_regression` -> `scribe`.
6. **Stage 6 — Evidence & Cleanup (`scribe`):** Generates `memory/buildlog-{hash}.md`, updates `memory/index.md`, syncs `specs/api-contracts.md` and `specs/db-schema.md`, deletes `specs/mockups/issue-{hash}.html`, and commits. `aidlc-state`/`git-scoped` creates immutable tag `certified/issue-{hash}`.
7. **Stage 7 — Deploy to Dev (`Ready_for_Dev` -> `Deployed_Dev`):** `devops` validates `certified/issue-{hash}` and `.env.example` parity, merges `feat/issue-{hash}` to `dev`, deletes `feat/issue-{hash}`, and deploys `changed_layers` to `Dev`.

> **Automation Boundary:** Automated AI scope ends strictly at `Deployed_Dev`. Promotion to `Prod` is manual-only and strictly outside AI agent scope.

### Scope Shortcuts (`scope`)
* `fullstack`: Stages `1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7`.
* `backend_only`: Stages `1 -> 2 -> 3 -> 6 -> 7` (jumps from `BE_In_QA` to `scribe`).
* `frontend_only`: Stages `1 -> 4 -> 5 -> 6 -> 7` (jumps from `Gate1_Pending` to `FE_In_Progress`).

---

## 4. Governance Modes (`Turbo`, `Normal`, `Guided`)

| Mode | Gate 1 (Plan + Mockup) | Gate 2 (`BE_Gate2` / `FE_Gate2`) | Gate 3 (Evidence) |
| :--- | :--- | :--- | :--- |
| **Turbo** | Auto *(Human if `requires_human_gate1 == true`)* | Auto | Auto |
| **Normal (Default)** | **Human (PO)** | Auto | **Human (PO)** |
| **Guided** | **Human (PO)** | **Human (PO)** *(initial layer delivery only)* | **Human (PO)** |

* **Dependency Blocking (`depends_on`):** No issue may enter `BE_In_Progress` or `FE_In_Progress` unless all parent issues in `depends_on` have `status: Deployed_Dev`.
* **Scribe Always Runs:** `scribe` always executes at final QA closure, including in `Turbo` mode.

---

## 5. Canonical State Machine (13 States)

Canonical states:
1. `Draft`
2. `Gate1_Pending`
3. `BE_In_Progress`
4. `BE_Gate2_Pending`
5. `BE_In_QA`
6. `FE_In_Progress`
7. `FE_Gate2_Pending`
8. `FE_In_QA`
9. `Blocked_Circuit_Breaker`
10. `Gate3_Pending`
11. `Ready_for_Dev`
12. `Deployed_Dev`
13. `Paused_System_Error`

| Current State | Triggering Event / Action | Next State | Authorized Owner |
| :--- | :--- | :--- | :--- |
| `Draft` | Plan, contracts, `scope`, `depends_on`, and mockup ready | `Gate1_Pending` | `architect` |
| `Gate1_Pending` | Gate 1 approved + `depends_on` in `Deployed_Dev` (`fullstack` / `backend_only`) | `BE_In_Progress` | `product_owner` *(or `architect` in `Turbo` if `requires_human_gate1 == false`)* |
| `Gate1_Pending` | Gate 1 approved + `depends_on` in `Deployed_Dev` (`frontend_only`) | `FE_In_Progress` | `product_owner` *(or `architect` in `Turbo` if `requires_human_gate1 == false`)* |
| `Gate1_Pending` | Human rejection of plan, contracts, or mockup | `Draft` | `product_owner` *(CLI `reject`)* |
| `BE_In_Progress` | `REQUEST_CONTRACT_CHANGE` on frozen `specs/` | `Draft` | `backend_dev` *(sets `requires_human_gate1: true`)* |
| `BE_In_Progress` | BE code + unit tests ready (`Guided` and `gate2_approved.be == false`) | `BE_Gate2_Pending` | `backend_dev` |
| `BE_In_Progress` | BE code + unit tests ready (`Normal`/`Turbo`, or `gate2_approved.be == true`) | `BE_In_QA` | `backend_dev` |
| `BE_Gate2_Pending` | Human approval (`gate2_approved.be = true`) | `BE_In_QA` | `product_owner` *(CLI `approve`)* |
| `BE_Gate2_Pending` | Human rejection | `BE_In_Progress` | `product_owner` *(CLI `reject`)* |
| `BE_In_QA` | BE QA failure with `be_qa_attempts < 2/2` | `BE_In_Progress` | `qa_lead` |
| `BE_In_QA` | BE QA failure at `2/2`, or High Risk / patch `> 10` files or `> 200` lines | `Blocked_Circuit_Breaker` | `qa_lead` |
| `BE_In_QA` | BE QA passed (`scope: fullstack`) | `FE_In_Progress` | `qa_lead` |
| `BE_In_QA` | BE QA passed (`scope: backend_only`) + `scribe` + tag (`Normal`/`Guided`) | `Gate3_Pending` | `qa_lead` |
| `BE_In_QA` | BE QA passed (`scope: backend_only`) + `scribe` + tag (`Turbo`) | `Ready_for_Dev` | `qa_lead` |
| `FE_In_Progress` | `REQUEST_CONTRACT_CHANGE` on API gap/mismatch | `Draft` | `frontend_dev` *(sets `requires_human_gate1: true`)* |
| `FE_In_Progress` | FE code + unit tests ready (`Guided` and `gate2_approved.fe == false`) | `FE_Gate2_Pending` | `frontend_dev` |
| `FE_In_Progress` | FE code + unit tests ready (`Normal`/`Turbo`, or `gate2_approved.fe == true`) | `FE_In_QA` | `frontend_dev` |
| `FE_Gate2_Pending` | Human approval (`gate2_approved.fe = true`) | `FE_In_QA` | `product_owner` *(CLI `approve`)* |
| `FE_Gate2_Pending` | Human rejection | `FE_In_Progress` | `product_owner` *(CLI `reject`)* |
| `FE_In_QA` | FE QA failure with `fe_qa_attempts < 2/2` | `FE_In_Progress` | `qa_lead` |
| `FE_In_QA` | FE QA failure at `2/2`, or High Risk / patch `> 10` files or `> 200` lines | `Blocked_Circuit_Breaker` | `qa_lead` |
| `FE_In_QA` | FE QA passed + `scribe` + tag (`Normal`/`Guided`) | `Gate3_Pending` | `qa_lead` |
| `FE_In_QA` | FE QA passed + `scribe` + tag (`Turbo`) | `Ready_for_Dev` | `qa_lead` |
| `Blocked_Circuit_Breaker` | `architect` starts redesign (`requires_human_gate1: true`, QA counters reset `0/2`) | `Draft` | `architect` |
| `Gate3_Pending` | Human approval of QA Report + Buildlog | `Ready_for_Dev` | `product_owner` *(CLI `approve`)* |
| `Gate3_Pending` | Human rejection (layer technical defect; invalidates tag) | `BE_In_Progress` / `FE_In_Progress` | `product_owner` *(CLI `reject`)* |
| `Gate3_Pending` | Human rejection (design/contract defect; `requires_human_gate1: true`) | `Draft` | `product_owner` *(CLI `reject`)* |
| `Ready_for_Dev` | `certified/issue-{hash}` verified, merge to `dev`, `.env.example` parity, deploy `Dev` | `Deployed_Dev` | `devops` |
| *Any Active State* | Infra/API error or 15-tool-call cap reaches `system_retries: 3/3` | `Paused_System_Error` | *Runtime / `aidlc-state`* |
| `Paused_System_Error` | Human intervention (`system_retries` reset `0/3`, restores `previous_status`) | *`previous_status`* | `product_owner` *(CLI `approve`)* |

---

## 6. Circuit Breakers, 15-Tool-Call Cap & Certification

* **Quality Circuit Breaker (`Blocked_Circuit_Breaker`):** Triggered at `2/2` QA failures in `BE_In_QA` or `FE_In_QA`, or immediately by `qa_security` on High Risk or patch size `> 10` files / `> 200` lines. `architect` rescues via `Blocked_Circuit_Breaker -> Draft` (`requires_human_gate1: true`), writes `QA Block Resolution`, and re-submits to `Gate1_Pending`.
* **Technical Circuit Breaker (`Paused_System_Error`) & 15-Tool-Call Cap:** 15 consecutive tool calls (`shell`/`filesystem`) without passing tests or advancing state triggers turn termination and calls `aidlc-state` (`record_system_retry`) to increment `system_retries` (`0/3` -> `3/3` triggers `Paused_System_Error`, saving `previous_status` and alerting the PO).
* **Git Tag Certification (`certified/issue-{hash}`):** Placed by `aidlc-state`/`git-scoped` on `scribe`'s final documentation commit. `devops` verifies `certified/issue-{hash}` is an ancestor of `HEAD` and `git diff --name-only certified/issue-{hash}..HEAD` contains only `.backlog/` changes before merging to `dev`.

---

## 7. Communication Protocol: 9-Field Handoff & 11 `action_type`s

Every handoff is written by `aidlc-state` (`append_handoff`) into `## Handoff Log` of `${PROJECT}/.backlog/issue-{hash}.md` with these exact 9 fields:
`timestamp`, `issue_id`, `from_agent`, `to_agent`, `action_type`, `state_transition`, `context_refs`, `summary`, `blocking_notes`.

Closed `action_type` catalog (11 identifiers):
1. `INIT_PROJECT_INFRA`
2. `REQUEST_MOCKUP`
3. `REQUEST_GATE_APPROVAL`
4. `DISPATCH_BACKEND`
5. `DISPATCH_FRONTEND`
6. `REQUEST_CONTRACT_CHANGE`
7. `NOTIFY_QA_READY`
8. `RUN_QA_STAGE`
9. `RETURN_QA_DEFECT`
10. `ESCALATE_CIRCUIT_BREAKER`
11. `TRIGGER_DEV_DEPLOY`

---

## 8. Security, Freezing & Secret Isolation Rules

* **Frozen `specs/`:** `specs/` is strictly read-only (`RO`) during `BE_In_Progress` and `FE_In_Progress`.
* **Mockup Listing Forbidden:** `specs/mockups/` directory listing is forbidden (`MCP_FS_NO_LIST_DIRS`). Agents may only read the exact `specs/mockups/issue-{hash}.html` path in their `context_refs`.
* **Secret Isolation:** `**/.env` and `**/.env.*` (except `**/.env.example`) are blocked for all agents across `.gitignore`, `.aiignore`, `filesystem-scoped`, and `shell-runner`.
* **`.ver/` Isolation:** All agents and general AI are blocked from reading, listing, or modifying `.ver/` across `.aiignore`, `filesystem-scoped`, and `MCP_FS_DENY_GLOBS`, except `.ver/aidlc_system_architecture_v1_0_en.md`.
* **`.agents/` Write Protection:** `.agents/` (Antigravity subagents and MCP config) is read-only for agents and cannot be modified via `filesystem-scoped` or `git-scoped`.
* **Shell Sanitization:** `shell-runner` strips `process.env` to `SHELL_ENV_ALLOWLIST` (`PATH,HOME,DOCKER_HOST`), injects mock values from `.env.example`, and redacts secret-like patterns in `stdout`/`stderr` as `[REDACTED_SECRET]`.
* **Branch Protection:** `main` and `dev` are protected against writes from any role other than `devops`.
