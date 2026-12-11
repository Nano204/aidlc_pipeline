---
name: discovery-interviewer
origin: custom
owner_roles: ["architect"]
---

# Discovery Interviewer (`discovery-interviewer`)

Conducts structured Phase 0 discovery interviews with the Product Owner for greenfield projects (`project-kickoff`).

## Procedure
1. Elicit core user journeys, primary functional domains (for `memory/index.md`), non-functional constraints, and target stack (`Angular`, `Next.js/React`, `Strapi`, `NestJS`, `Vitest`).
2. Confirm authentication, payment, or compliance requirements (to tag `governance: Guided` where appropriate).
3. Record environment variable contracts (variable name, `frontend`/`backend` consumer, required flag, missing/error behavior).
4. Produce `${PROJECT}/specs/db-schema.md`, `${PROJECT}/specs/api-contracts.md`, and `${PROJECT}/memory/index.md` domain catalog.
