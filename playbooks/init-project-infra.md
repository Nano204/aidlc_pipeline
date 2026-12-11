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
5. Create the CI/CD pipeline for the user's chosen repository provider (e.g., GitHub Actions, GitLab CI, Bitbucket Pipelines, Gitea Actions) and the chosen deployment topology (full Docker image/Compose vs. separate frontend and backend deployments), and guide the user through any required remote/secret/runner setup so Stage 7 (`Ready_for_Dev -> Deployed_Dev`) can deploy `changed_layers` to `Dev`.
6. For brownfield projects, place existing backend/frontend directories under `${PROJECT}/backend/` or `${PROJECT}/frontend/` without editing `*/src/**`.
7. Do NOT generate application boilerplate in `backend/src/` or `frontend/src/` (those are scheduled as atomic issues).
8. Commit the Phase 0 baseline (`.gitignore`, `.aiignore`, `**/.env.example`, `**/.gitkeep`, CI/CD config files, `memory/index.md`, `specs/db-schema.md`, `specs/api-contracts.md`, `specs/tokens.css` if present) onto `dev` via `git-scoped` (`git_commit_scoped`) so all subsequent `feat/issue-*` branches start from a clean shared baseline.

## Handoff Emission (`action_type`)
* Returns control to `architect` (Phase 0 complete).

## Postcondition State
* `${PROJECT}` monorepo initialized on `dev` branch; ready for `dispatch-issue`.
