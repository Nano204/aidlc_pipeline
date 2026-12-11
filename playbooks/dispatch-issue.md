# Playbook: `dispatch-issue`

* **Owner Role:** `architect`
* **Precondition State:** `Draft`, `Gate1_Pending` (`Turbo` only), or `Blocked_Circuit_Breaker`
* **Inputs (`context_refs`):**
  * `${PROJECT}/.backlog/issue-{hash}.md`
  * `${PROJECT}/memory/index.md`
  * `${PROJECT}/specs/db-schema.md`
  * `${PROJECT}/specs/api-contracts.md`

## Step-by-Step Procedure
1. **Circuit Breaker Rescue (if `status == Blocked_Circuit_Breaker`):**
   * Transition `Blocked_Circuit_Breaker -> Draft` via `aidlc-state` (`set_issue_status`), which sets `requires_human_gate1: true` and resets `be_qa_attempts` / `fe_qa_attempts` to `0/2`.
   * Document `## QA Block Resolution` in `issue-{hash}.md`, update `specs/` contracts (and escalate `frontend_only -> fullstack` if needed), and request updated mockup if UI changed.
2. **Backlog Selection & Dependency Check:**
   * Order `.backlog/` issues by `priority` (`Alta` before `Normal`).
   * Verify every parent issue in `depends_on` has `status: Deployed_Dev`.
3. **Spec Audit & Mockup:**
   * Run `spec-auditor` binary checklist (`spec-audit-checklist.md`).
   * For `fullstack` or `frontend_only`, invoke `ux_ui_designer` (`REQUEST_MOCKUP` -> `gate1-mockup` playbook) to produce `specs/mockups/issue-{hash}.html`.
4. **Gate 1 Submission (`Draft -> Gate1_Pending`):**
   * Call `aidlc-state` `set_issue_status` to `Gate1_Pending` (`REQUEST_GATE_APPROVAL` to `product_owner` in `Normal`/`Guided` or if `requires_human_gate1 == true`).
   * In `Turbo` with `requires_human_gate1 == false`, `architect` may auto-approve Gate 1 and dispatch directly (`DISPATCH_BACKEND` -> `BE_In_Progress` or `DISPATCH_FRONTEND` -> `FE_In_Progress`).

## Handoff Emission (`action_type`)
* `REQUEST_MOCKUP` (`architect -> ux_ui_designer`)
* `REQUEST_GATE_APPROVAL` (`architect -> product_owner`)
* `DISPATCH_BACKEND` (`architect -> backend_dev`) or `DISPATCH_FRONTEND` (`architect -> frontend_dev`)

## Postcondition State
* `Gate1_Pending` (awaiting PO) or `BE_In_Progress` / `FE_In_Progress` (in `Turbo`).
