---
name: targeted-regression-runner
origin: custom
owner_roles: ["qa_regression"]
---

# Targeted Regression Runner (`targeted-regression-runner`)

Executes only the unit and API test suites directly impacted by the `codegraph` diff analysis.

## Procedure
1. Run impacted test files in `${PROJECT}/backend/tests/unit/`, `${PROJECT}/frontend/tests/unit/`, and `${PROJECT}/tests/api/` via `shell-runner`.
2. Report exact pass/fail counts and command output to `qa_lead`.
