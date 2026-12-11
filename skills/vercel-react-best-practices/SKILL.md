---
name: vercel-react-best-practices
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["frontend_dev"]
---

# Vercel React Best Practices (`vercel-react-best-practices`)

Applies React and Next.js performance, Server/Client Component boundaries, and data-fetching best practices in `${PROJECT}/frontend/`.

## Operational Rules
1. Default to React Server Components; mark `'use client'` only on interactive leaf components.
2. Eliminate request waterfalls using parallel fetching and proper Suspense boundaries.
3. Consume `${PROJECT}/specs/tokens.css` and match `${PROJECT}/specs/api-contracts.md` DTOs strictly.
