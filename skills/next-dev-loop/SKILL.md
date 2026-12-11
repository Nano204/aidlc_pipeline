---
name: next-dev-loop
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["frontend_dev"]
---

# Next.js Dev Loop (`next-dev-loop`)

Provides a fast build-typecheck-test verification loop for Next.js applications in `${PROJECT}/frontend/`.

## Operational Rules
1. Run `next typegen` / `tsc --noEmit`, ESLint, and `vitest` unit tests in `${PROJECT}/frontend/tests/unit/` via `shell-runner`.
2. Verify production build (`npm run build`) succeeds with zero warnings/errors before transitioning to `FE_In_QA`.
3. Never read `.env`; use `${PROJECT}/frontend/.env.example` mock values during local builds/tests.
