---
name: web-design-guidelines
origin: prebuilt
source_url: "https://github.com/anthropics/skills (local-wrapper)"
owner_roles: ["frontend_dev"]
---

# Web Design Guidelines (`web-design-guidelines`)

Enforces accessibility (ARIA, keyboard navigation, focus management), semantic HTML, and responsive UI standards in `${PROJECT}/frontend/src/`.

## Operational Rules
1. Use semantic elements (`button`, `a`, `form`, `label`, `main`) and proper `aria-*` attributes for dynamic states.
2. Support full keyboard navigation and visible focus rings using `${PROJECT}/specs/tokens.css`.
3. Handle loading, empty, and error states gracefully without layout shifts.
