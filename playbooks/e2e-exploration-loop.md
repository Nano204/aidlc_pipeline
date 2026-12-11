# Playbook: `e2e-exploration-loop` (`FE_In_QA`)

* **Owner Role:** `qa_manual`
* **Precondition State:** `FE_In_QA`
* **Inputs (`context_refs`):**
  * `${PROJECT}/.backlog/issue-{hash}.md`
  * `${PROJECT}/specs/tokens.css` (RO)
  * `${PROJECT}/specs/mockups/issue-{hash}.html` (RO; direct path only)

## Step-by-Step Procedure
1. Launch headless browser via `browser` MCP (`@playwright/mcp`) against the running Docker Compose stack (`qa-env-up.sh`).
2. Navigate through the target feature flow, capturing screenshots and inspecting console/network errors.
3. Perform multimodal visual audit comparing rendered UI against `${PROJECT}/specs/tokens.css` and `${PROJECT}/specs/mockups/issue-{hash}.html` (layout, spacing, contrast, states).
4. Record deterministic Playwright E2E test(s) in `${PROJECT}/tests/e2e/issue-{hash}.spec.ts` and execute them via `shell-runner` to verify reproducible pass.
5. Stage and commit `${PROJECT}/tests/e2e/**` on `feat/issue-{hash}` via `git-scoped`.
6. Report pass/fail evidence to `qa_lead` via `append_handoff` / `log_progress` without mutating issue status.

## Handoff Emission (`action_type`)
* Reports result back to `qa_lead` (who emits `RETURN_QA_DEFECT` or proceeds to `qa_security`).

## Postcondition State
* `FE_In_QA` (control returned to `qa_lead`).
