---
name: repo-analyzer
origin: custom
owner_roles: ["architect"]
---

# Repository Analyzer (`repo-analyzer`)

Performs surgical brownfield inspection (`onboard-existing-project`) without bloating the Tier 1 context window.

## Procedure
1. Read only high-signal structural files: directory tree (max depth 3), `package.json` / `pyproject.toml`, `docker-compose*.yml`, `.env.example`, DB schema/migration files, route/controller index files, and `README.md`.
2. Do NOT bulk-read `*/src/**` implementation files.
3. Reconstruct `${PROJECT}/specs/api-contracts.md` and `${PROJECT}/specs/db-schema.md`.
4. Identify prerequisite tech-debt/security refactors (CORS, auth guards, env parity) and tag them `priority: Alta`, `scope: backend_only`.
