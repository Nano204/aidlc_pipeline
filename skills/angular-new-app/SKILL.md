---
name: angular-new-app
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["frontend_dev"]
---

# Angular New App (`angular-new-app`)

Scaffolds a new Angular application inside `${PROJECT}/frontend/` when scheduled as an atomic setup issue.

## Operational Rules
1. Scaffold inside `${PROJECT}/frontend/` with standalone components, strict TypeScript, and `vitest` test runner configured under `frontend/tests/unit/`.
2. Wire `${PROJECT}/specs/tokens.css` into global styles and configure `${PROJECT}/frontend/.env.example` consumption without reading `.env`.
3. Verify `ng build` and base unit tests pass via `shell-runner`.
