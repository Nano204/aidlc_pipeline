---
name: strapi-builder
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["backend_dev"]
---

# Strapi Builder (`strapi-builder`)

Implements Content-Types, components, roles/permissions, lifecycle hooks, and webhooks for Strapi backends in `${PROJECT}/backend/`.

## Operational Rules
1. Define Content-Type schemas (`schema.json`) strictly aligned with `${PROJECT}/specs/db-schema.md` and `specs/api-contracts.md`.
2. Configure least-privilege role permissions; never expose unauthenticated write endpoints.
3. Add controller/service unit tests under `${PROJECT}/backend/tests/unit/` and verify build/lint via `shell-runner`.
