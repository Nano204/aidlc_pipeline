---
name: playwright-browser
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["qa_manual"]
---

# Playwright Browser E2E (`playwright-browser`)

Records and executes deterministic browser E2E tests in `${PROJECT}/tests/e2e/` during `FE_In_QA`.

## Operational Rules
1. Write deterministic Playwright specs (`tests/e2e/issue-{hash}.spec.ts`) using accessible locators (`getByRole`, `getByLabel`, `getByText`).
2. Run `npx playwright test tests/e2e/` via `shell-runner` and verify reproducible pass.
3. Stage and commit `${PROJECT}/tests/e2e/**` on `feat/issue-{hash}` via `git-scoped`.
