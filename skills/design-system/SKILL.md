---
name: design-system
origin: prebuilt_adapted
source_url: "local-adapted-from-anthropics-skills"
owner_roles: ["ux_ui_designer", "frontend_dev"]
---

# Design System (`design-system`)

Manages `${PROJECT}/specs/tokens.css` and enforces design token consistency across Gate 1 mockups and frontend components.

## Rules
1. `ux_ui_designer` creates `${PROJECT}/specs/tokens.css` in Phase 0 and updates it in `Draft` only when new global tokens are required.
2. `frontend_dev` consumes `${PROJECT}/specs/tokens.css` in `RO` mode (never invents ad-hoc colors, spacing, or typography tokens).
3. All tokens use semantic CSS custom properties (`--color-*`, `--space-*`, `--font-*`, `--radius-*`).
