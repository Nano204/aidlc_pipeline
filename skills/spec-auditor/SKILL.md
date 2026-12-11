---
name: spec-auditor
origin: custom
owner_roles: ["architect"]
---

# Spec Auditor (`spec-auditor`)

Authors and audits `${PROJECT}/specs/api-contracts.md` and `${PROJECT}/specs/db-schema.md` using the binary checklist in `./spec-audit-checklist.md`.

## Procedure
1. Evaluate every item in `./spec-audit-checklist.md` as `[x]` (Pass) or `[ ]` (Fail).
2. No issue may transition `Draft -> Gate1_Pending` if any checklist item is `[ ]`.
3. On `REQUEST_CONTRACT_CHANGE` from `backend_dev` or `frontend_dev`:
   * Update `specs/api-contracts.md` / `specs/db-schema.md`.
   * If `scope` was `frontend_only` and backend changes are needed, escalate `scope: fullstack`.
   * Keep `requires_human_gate1: true` before submitting to `Gate1_Pending`.
