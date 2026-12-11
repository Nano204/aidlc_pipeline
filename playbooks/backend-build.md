# Playbook: `backend-build` (Stage 2)

* **Owner Role:** `backend_dev`
* **Precondition State:** `BE_In_Progress`
* **Inputs (`context_refs`):**
  * `${PROJECT}/.backlog/issue-{hash}.md`
  * `${PROJECT}/specs/db-schema.md` (RO)
  * `${PROJECT}/specs/api-contracts.md` (RO)
  * `${PROJECT}/memory/index.md` (RO)
  * `${PROJECT}/backend/.env.example` (RO)

## Step-by-Step Procedure
1. Confirm `status == BE_In_Progress` via `aidlc-state` (`get_issue_state`) and verify active Git branch is `feat/issue-{hash}`.
2. Read `${PROJECT}/memory/index.md` for the issue's domain and any referenced `buildlog-{hash}.md`.
3. Validate contracts against frozen `${PROJECT}/specs/api-contracts.md` and `db-schema.md` using `api-contracts-validator`.
   * **Contract Change Escape Hatch:** If a contract gap or schema mismatch is found, leave partial work clean/committed on `feat/issue-{hash}`, emit `REQUEST_CONTRACT_CHANGE` with details in `blocking_notes`, and transition `BE_In_Progress -> Draft` (sets `requires_human_gate1: true`).
4. Implement services, controllers, deterministic migrations (`safe-db-migrations`), and base unit tests in `${PROJECT}/backend/tests/unit/`.
5. Run build, linter, and unit tests via `shell-runner` (scoped to `backend/`).
6. Log progress (`log_progress`), stage and commit `backend/**` on `feat/issue-{hash}` via `git-scoped`.
7. Transition via `aidlc-state` (`set_issue_status`):
   * If `governance == Guided` and `gate2_approved.be == false`: `BE_In_Progress -> BE_Gate2_Pending` (`REQUEST_GATE_APPROVAL`).
   * Otherwise: `BE_In_Progress -> BE_In_QA` (`NOTIFY_QA_READY`).

## Handoff Emission (`action_type`)
* `REQUEST_CONTRACT_CHANGE` (`backend_dev -> architect`)
* `REQUEST_GATE_APPROVAL` (`backend_dev -> product_owner`)
* `NOTIFY_QA_READY` (`backend_dev -> qa_lead`)

## Postcondition State
* `BE_Gate2_Pending`, `BE_In_QA`, or `Draft`.
