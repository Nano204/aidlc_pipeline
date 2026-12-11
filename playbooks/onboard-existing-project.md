# Playbook: `onboard-existing-project` (Phase 0 Brownfield)

* **Owner Role:** `architect`
* **Precondition State:** Phase 0 (Pre-backlog; existing codebase)
* **Inputs (`context_refs`):**
  * Existing repository path
  * `skills/repo-analyzer/SKILL.md`
  * `skills/spec-auditor/SKILL.md`
  * `skills/issue-planner/SKILL.md`

## Step-by-Step Procedure
1. Run `repo-analyzer` for surgical inspection of manifests, folder tree, `docker-compose.yml`, `.env.example`, schemas, and `README.md` (without loading full `*/src/**` into context).
2. Reconstruct `${PROJECT}/specs/api-contracts.md` and `${PROJECT}/specs/db-schema.md` from observed schemas and routes.
3. Initialize `${PROJECT}/.backlog/` and `${PROJECT}/memory/index.md` with the closed domain catalog.
4. Delegate to `devops` (`action_type: INIT_PROJECT_INFRA`) to organize existing code under `${PROJECT}/backend/` (without modifying source code in `*/src/**`).
5. Create atomic prerequisite refactor issues (e.g., CORS, auth, env parity) with `scope: backend_only` and `priority: Alta`, followed by UI issues (`scope: frontend_only` or `fullstack`).

## Handoff Emission (`action_type`)
* `INIT_PROJECT_INFRA` (`architect -> devops`)

## Postcondition State
* Existing repo onboarded into `${PROJECT}`; `specs/` reconstructed; `.backlog/` populated with `Draft` issues.
