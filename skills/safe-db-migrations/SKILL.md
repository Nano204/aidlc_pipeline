---
name: safe-db-migrations
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["backend_dev"]
---

# Safe DB Migrations (`safe-db-migrations`)

Creates deterministic, reversible database schema migrations matching `${PROJECT}/specs/db-schema.md`.

## Operational Rules
1. Every schema change must be accompanied by an explicit up/down migration script under `${PROJECT}/backend/`.
2. Never use destructive `DROP COLUMN` / `DROP TABLE` without an explicit deprecation plan in `specs/db-schema.md`.
3. Verify migrations apply cleanly and roll back cleanly in local test execution before transitioning to `BE_In_QA`.
