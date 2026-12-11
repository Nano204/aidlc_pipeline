---
name: angular-developer
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["frontend_dev"]
---

# Angular Developer (`angular-developer`)

Implements modern Angular components, signals, routing, and typed HTTP services in `${PROJECT}/frontend/` aligned with `${PROJECT}/specs/`.

## Operational Rules
1. Use standalone components, `signal`/`computed`/`input`/`output`, and `ChangeDetectionStrategy.OnPush`.
2. Consume `${PROJECT}/specs/tokens.css` variables in component styles and match `${PROJECT}/specs/mockups/issue-{hash}.html`.
3. Write unit tests in `${PROJECT}/frontend/tests/unit/` and verify `ng build` / `vitest` passes via `shell-runner`.
