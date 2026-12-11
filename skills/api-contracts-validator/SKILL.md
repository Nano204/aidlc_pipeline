---
name: api-contracts-validator
origin: custom
owner_roles: ["backend_dev"]
---

# API Contracts Validator (`api-contracts-validator`)

Validates backend route handlers, DTOs, and DB queries against frozen `${PROJECT}/specs/api-contracts.md` and `${PROJECT}/specs/db-schema.md`.

## Rules
1. Never modify `specs/**` during `BE_In_Progress` (strictly `RO`).
2. Verify exact HTTP methods, paths, request/response field names, types, and status codes (`400`/`401`/`403`/`404`).
3. If an ambiguity, missing field, or impossible constraint is found in `specs/`, stop implementation, leave partial work clean/committed on `feat/issue-{hash}`, and transition to `Draft` via `REQUEST_CONTRACT_CHANGE` (`requires_human_gate1: true`).
