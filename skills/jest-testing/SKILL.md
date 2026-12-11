---
name: jest-testing
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["qa_automation"]
---

# Jest Testing (`jest-testing`)

Runs and expands unit tests in `${PROJECT}/backend/tests/unit/` and `${PROJECT}/frontend/tests/unit/` using Jest.

## Operational Rules
1. Execute existing developer unit tests first via `shell-runner` (`npx jest`).
2. Add edge-case, boundary, and regression unit tests as new test files or blocks without overwriting existing developer tests.
3. Never edit `*/src/**` implementation files.
