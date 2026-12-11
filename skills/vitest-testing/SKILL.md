---
name: vitest-testing
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["qa_automation"]
---

# Vitest Testing (`vitest-testing`)

Runs and expands unit tests in `${PROJECT}/backend/tests/unit/` and `${PROJECT}/frontend/tests/unit/` using Vitest.

## Operational Rules
1. Execute existing developer unit tests first via `shell-runner` (`npx vitest run`).
2. Add edge-case, boundary, and regression unit tests as new test files or blocks without overwriting existing developer tests.
3. Never edit `*/src/**` implementation files.
