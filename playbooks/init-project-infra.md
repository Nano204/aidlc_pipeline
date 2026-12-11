# Playbook: `init-project-infra` (Phase 0 DevOps Setup)

* **Owner Role:** `devops`
* **Precondition State:** Phase 0 (Triggered by `architect` via `INIT_PROJECT_INFRA`)
* **Inputs (`context_refs`):**
  * `${PROJECT}/specs/db-schema.md`
  * `${PROJECT}/specs/api-contracts.md`
  * `skills/git-hygiene/SKILL.md`
  * `skills/docker-compose-orchestrator/SKILL.md`

## Step-by-Step Procedure
1. Create `${PROJECT}/` directory structure: `.backlog/`, `specs/mockups/`, `tests/api/`, `tests/e2e/`, `memory/`, `frontend/tests/unit/`, `backend/tests/unit/`.
2. Initialize unified Product Git monorepo (`git init` inside `${PROJECT}`) with `main` and `dev` branches.
3. Create `${PROJECT}/.gitignore` and `${PROJECT}/.aiignore` blocking `.env`, `.env.*` (except `.env.example`), `node_modules/`, and build artifacts.
4. Create `${PROJECT}/backend/.env.example` and `${PROJECT}/frontend/.env.example` with dummy values (never real secrets).
5. For brownfield projects, place existing backend/frontend directories under `${PROJECT}/backend/` or `${PROJECT}/frontend/` without editing `*/src/**`.
6. Do NOT generate application boilerplate in `backend/src/` or `frontend/src/` (those are scheduled as atomic issues).

## Handoff Emission (`action_type`)
* Returns control to `architect` (Phase 0 complete).

## Postcondition State
* `${PROJECT}` monorepo initialized on `dev` branch; ready for `dispatch-issue`.
