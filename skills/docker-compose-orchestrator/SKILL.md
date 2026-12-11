---
name: docker-compose-orchestrator
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["devops"]
---

# Docker Compose Orchestrator (`docker-compose-orchestrator`)

Authors `Dockerfile`s and `${PROJECT}/docker-compose.yml` for encapsulated local QA and E2E testing.

## Operational Rules
1. Define explicit `healthcheck` directives on database, backend, and frontend services so `scripts/qa-env-up.sh` (`--wait`) blocks until healthy.
2. Wire environment variables from `.env.example` keys with safe local test defaults (never commit real `.env` secrets).
3. Verify startup and teardown cleanly with `scripts/qa-env-up.sh` and `scripts/qa-env-down.sh`.
