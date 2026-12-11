# Playbook: `qa-gate-pipeline` (Stages 3 & 5)

* **Owner Role:** `qa_lead`
* **Precondition State:** `BE_In_QA` or `FE_In_QA`
* **Inputs (`context_refs`):**
  * `${PROJECT}/.backlog/issue-{hash}.md`
  * `${PROJECT}/specs/api-contracts.md`
  * `${PROJECT}/specs/db-schema.md`
  * `skills/backlog-gate-certifier/SKILL.md`

## Step-by-Step Procedure
1. **Step 0 — Encapsulated Environment:** Run `scripts/qa-env-up.sh` via `shell-runner` (with args `["."]`) to verify `.env.example` parity and start Docker Compose.
2. **Backend Funnel (`BE_In_QA`):**
   * `1. qa_automation` (`RUN_QA_STAGE`): Run `backend/tests/unit/` and write/run HTTP integration tests in `${PROJECT}/tests/api/`.
   * `2. qa_security` (`RUN_QA_STAGE`): Run `security-triage-protocol` (401/403 checks, OWASP, contracts, dependency audit).
   * `3. qa_regression` (`RUN_QA_STAGE`): Run `codegraph-impact-analyzer` + targeted/full regression suite.
3. **Frontend Funnel (`FE_In_QA`):**
   * `1. qa_automation` (`RUN_QA_STAGE`): Run `frontend/tests/unit/` and expand edge-case unit tests.
   * `2. qa_manual` (`RUN_QA_STAGE`): Run `e2e-exploration-loop` (visual audit against `tokens.css`/mockup + E2E tests in `${PROJECT}/tests/e2e/`).
   * `3. qa_security` (`RUN_QA_STAGE`): Run `security-triage-protocol` (XSS, client secrets, dependencies).
   * `4. qa_regression` (`RUN_QA_STAGE`): Run cross-layer `codegraph-impact-analyzer` + targeted/full regression suite.
4. **Failure & Circuit Breaker Handling:**
   * Always run `scripts/qa-env-down.sh` via `shell-runner` (with args `["."]`) on stage exit.
   * No QA agent may edit `*/src/**`.
   * If `qa_security` reports High Risk or patch size `> 10` files / `> 200` lines: immediately transition to `Blocked_Circuit_Breaker` (`ESCALATE_CIRCUIT_BREAKER`).
   * On any other failure: if attempts `< 2/2`, transition to `BE_In_Progress` or `FE_In_Progress` (`RETURN_QA_DEFECT`) with stacktrace and failing test path. At `2/2`, transition to `Blocked_Circuit_Breaker` (`ESCALATE_CIRCUIT_BREAKER`).
   * **Full Restart Rule:** Any code patch restarts the QA stage from Step 0 (`qa-env-up.sh`) and Step 1 (`qa_automation`).
5. **Pass & Scribe Closure:**
   * If `BE_In_QA` passed and `scope == fullstack`: transition `BE_In_QA -> FE_In_Progress` (`DISPATCH_FRONTEND`).
   * If final QA passed (`BE_In_QA` with `backend_only`, or `FE_In_QA`): invoke `scribe` (`RUN_QA_STAGE`) — **always, including in `Turbo`**.
   * After `scribe` commits, run `backlog-gate-certifier` to write `## Quality Certification (QA Gate Passed)`, update `changed_layers`, and transition to `Gate3_Pending` (`Normal`/`Guided`, `REQUEST_GATE_APPROVAL`) or `Ready_for_Dev` (`Turbo`, `TRIGGER_DEV_DEPLOY`). `aidlc-state` places tag `certified/issue-{hash}`.

## Handoff Emission (`action_type`)
* `RUN_QA_STAGE` (`qa_lead -> qa_automation | qa_manual | qa_security | qa_regression | scribe`)
* `RETURN_QA_DEFECT` (`qa_lead -> backend_dev | frontend_dev`)
* `ESCALATE_CIRCUIT_BREAKER` (`qa_lead -> architect`)
* `DISPATCH_FRONTEND` (`qa_lead -> frontend_dev`)
* `REQUEST_GATE_APPROVAL` (`qa_lead -> product_owner`)
* `TRIGGER_DEV_DEPLOY` (`qa_lead -> devops`)

## Postcondition State
* `BE_In_Progress`, `FE_In_Progress`, `Blocked_Circuit_Breaker`, `Gate3_Pending`, or `Ready_for_Dev`.
