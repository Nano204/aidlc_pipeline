---
name: full-regression-runner
origin: custom
owner_roles: ["qa_regression"]
---

# Full Regression Runner (`full-regression-runner`)

Executes the complete unit, API, and E2E regression suite when `codegraph` detects broad or core-module impact.

## Procedure
1. Run full `backend/tests/unit/`, `frontend/tests/unit/`, and `tests/api/` suites via `shell-runner`.
2. In `FE_In_QA`, also run `${PROJECT}/tests/e2e/` via `shell-runner`.
3. Report exact pass/fail counts and any regressions to `qa_lead`.
