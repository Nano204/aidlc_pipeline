---
name: vercel-composition-patterns
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["frontend_dev"]
---

# Vercel Composition Patterns (`vercel-composition-patterns`)

Structures scalable React/Next.js component APIs using compound components, explicit state providers, and clean prop composition in `${PROJECT}/frontend/`.

## Operational Rules
1. Prefer composition (`children`, slot props, compound components) over boolean-prop proliferation.
2. Separate state management from presentational components so base unit tests in `${PROJECT}/frontend/tests/unit/` remain deterministic.
3. Align component states with `${PROJECT}/specs/mockups/issue-{hash}.html`.
