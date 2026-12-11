# Playbook: `frontend-build` (Stage 4)

* **Owner Role:** `frontend_dev`
* **Precondition State:** `FE_In_Progress`
* **Inputs (`context_refs`):**
  * `${PROJECT}/.backlog/issue-{hash}.md`
  * `${PROJECT}/specs/tokens.css` (RO)
  * `${PROJECT}/specs/api-contracts.md` (RO)
  * `${PROJECT}/specs/mockups/issue-{hash}.html` (RO; direct path only, never list `specs/mockups/`)
  * `${PROJECT}/memory/index.md` (RO)
  * `${PROJECT}/frontend/.env.example` (RO)

## Step-by-Step Procedure
1. Confirm `status == FE_In_Progress` via `aidlc-state` (`get_issue_state`) and verify active Git branch is `feat/issue-{hash}`.
2. Read `${PROJECT}/memory/index.md` for the issue's domain and relevant `buildlog-{hash}.md` files.
3. Consume `${PROJECT}/specs/tokens.css`, the Gate 1 mockup (`specs/mockups/issue-{hash}.html`), and the real API certified in `BE_In_QA` (or `api-contracts.md` for `frontend_only`).
4. **Contract Change Escape Hatch:** If an API gap or contract mismatch is discovered, leave partial work clean or committed on `feat/issue-{hash}`, emit `REQUEST_CONTRACT_CHANGE` with exact mismatch details in `blocking_notes`, and transition `FE_In_Progress -> Draft` (sets `requires_human_gate1: true`).
5. Implement UI components, state, and base unit tests in `${PROJECT}/frontend/tests/unit/`.
6. Run build, linter, and unit tests via `shell-runner` (scoped to `frontend/`).
7. Log progress (`log_progress`), stage and commit `frontend/**` on `feat/issue-{hash}` via `git-scoped`.
8. Transition via `aidlc-state` (`set_issue_status`):
   * If `governance == Guided` and `gate2_approved.fe == false`: `FE_In_Progress -> FE_Gate2_Pending` (`REQUEST_GATE_APPROVAL`).
   * Otherwise: `FE_In_Progress -> FE_In_QA` (`NOTIFY_QA_READY`).

## Handoff Emission (`action_type`)
* `REQUEST_CONTRACT_CHANGE` (`frontend_dev -> architect`)
* `REQUEST_GATE_APPROVAL` (`frontend_dev -> product_owner`)
* `NOTIFY_QA_READY` (`frontend_dev -> qa_lead`)

## Postcondition State
* `FE_Gate2_Pending`, `FE_In_QA`, or `Draft`.
