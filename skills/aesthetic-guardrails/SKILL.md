---
name: aesthetic-guardrails
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["ux_ui_designer"]
---

# Aesthetic Guardrails (`aesthetic-guardrails`)

Enforces visual hierarchy, WCAG contrast, spacing rhythm, and token consistency in `${PROJECT}/specs/tokens.css` and `specs/mockups/issue-{hash}.html`.

## Operational Rules
1. All colors, fonts, spacing, and radii must reference CSS custom properties from `../tokens.css`.
2. Ensure text contrast meets WCAG AA (`>= 4.5:1` normal text, `>= 3:1` large text/UI components).
3. Verify responsive layout at desktop (`>= 1024px`) and mobile (`375px`) viewports without horizontal overflow.
