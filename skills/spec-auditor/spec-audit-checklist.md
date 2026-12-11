# Spec Audit Binary Checklist (Tier 1)

Every item must be marked `[x]` before transitioning `Draft -> Gate1_Pending`:

- [ ] **Scope Atomicity:** Issue is scoped to at most 1–2 endpoints or 1 functional UI view.
- [ ] **Domain & Dependencies:** `domain` exists in `${PROJECT}/memory/index.md`; `depends_on` lists all prerequisite issues.
- [ ] **API Endpoint Schemas:** Method, path, request params/body, and response JSON schemas are explicitly defined in `specs/api-contracts.md`.
- [ ] **Status Codes:** Success (`200`/`201`/`204`) and error (`400`/`401`/`403`/`404`/`409`/`422`) status codes are specified.
- [ ] **Auth & Authorization:** Required roles/tokens and `401`/`403` behavior are explicitly defined.
- [ ] **DB Schema & Migrations:** Tables, columns, types, constraints, and indexes are defined in `specs/db-schema.md`.
- [ ] **Environment Variable Contract:** Any new env vars specify name, consumer (`frontend`/`backend`), required flag, and mock/error behavior.
- [ ] **Mockup Readiness:** For `fullstack` or `frontend_only`, `specs/mockups/issue-{hash}.html` exists and links `../tokens.css`.
