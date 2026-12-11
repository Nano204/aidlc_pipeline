---
name: onion-architecture
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["backend_dev"]
---

# Onion Architecture (`onion-architecture`)

Keeps `${PROJECT}/backend/src/` business logic decoupled from HTTP transport (NestJS/Strapi/Express) and database persistence layers.

## Operational Rules
1. Domain entities and core use-cases must have zero direct imports from HTTP frameworks or ORM drivers.
2. Controllers/resolvers validate DTOs, delegate to application services, and map domain errors to `specs/api-contracts.md` status codes.
3. Repositories implement domain interfaces and are unit-tested with mocked/in-memory adapters in `${PROJECT}/backend/tests/unit/`.
