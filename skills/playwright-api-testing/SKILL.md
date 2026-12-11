---
name: playwright-api-testing
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["qa_automation"]
---

# Playwright API Testing (`playwright-api-testing`)

Writes and runs HTTP integration tests in `${PROJECT}/tests/api/` against the Docker Compose stack launched by `qa-env-up.sh`.

## Operational Rules
1. Validate every endpoint in `${PROJECT}/specs/api-contracts.md` for happy paths, schema validation (`400`/`422`), and auth enforcement (`401`/`403`).
2. Execute tests via `shell-runner` (`npx playwright test tests/api/`) and report exact pass/fail counts to `qa_lead`.
3. Never edit `*/src/**` or `tests/e2e/**`.
