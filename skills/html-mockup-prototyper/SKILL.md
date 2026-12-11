---
name: html-mockup-prototyper
origin: custom
owner_roles: ["ux_ui_designer"]
---

# HTML Mockup Prototyper (`html-mockup-prototyper`)

Generates self-contained HTML+CSS prototypes at `${PROJECT}/specs/mockups/issue-{hash}.html` during `Draft` for Gate 1 review.

## Rules
1. Never list `specs/mockups/` (`MCP_FS_NO_LIST_DIRS`). Only write directly to `${PROJECT}/specs/mockups/issue-{hash}.html`.
2. Link `../tokens.css` for all colors, typography, spacing, and radii.
3. Include realistic sample data and explicit visual states: `default`, `loading`, `empty`, and `error`.
4. Ensure responsive layout (desktop + mobile breakpoints) and accessible contrast/labels.
