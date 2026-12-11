# Playbook: `project-kickoff` (Phase 0 Greenfield)

* **Owner Role:** `architect`
* **Precondition State:** Phase 0 (Pre-backlog; outside issue state machine)
* **Inputs (`context_refs`):**
  * User/PO project brief or requirements
  * `AGENTS.md`
  * `skills/discovery-interviewer/SKILL.md`
  * `skills/issue-planner/SKILL.md`

## Step-by-Step Procedure
1. Execute `discovery-interviewer` with the Product Owner to define functional requirements, domain catalog, target tech stack, **online repository provider** (e.g., GitHub, GitLab, Bitbucket, Gitea — never assume GitHub), and **deployment topology** (e.g., full Docker image/Compose, separate frontend and backend deployments, etc.).
2. Author `${PROJECT}/specs/db-schema.md` and `${PROJECT}/specs/api-contracts.md`.
3. Initialize `${PROJECT}/memory/index.md` with the closed domain catalog (e.g., `auth`, `billing`, `design-system`, `infra`, `core`).
4. Initialize `${PROJECT}/.backlog/` and create initial atomic issues (`issue-{hash}.md`) using `issue-planner` (max 1–2 endpoints or 1 functional view per issue; boilerplate setup scheduled as first atomic issues for `backend_dev` / `frontend_dev`).
5. Coordinate with `ux_ui_designer` to create `${PROJECT}/specs/tokens.css`.
6. Delegate to `devops` via `INIT_PROJECT_INFRA` (`init-project-infra` playbook) to initialize the `${PROJECT}` Git monorepo, `.gitignore`, `.aiignore`, `.env.example` templates, and the CI/CD pipeline + Dev deployment configuration + `${PROJECT}/docs/deployment-setup.md` for the user's chosen repository provider and deployment topology.
7. Write `${PROJECT}/.backlog/project.yaml` (`git_provider`, `deploy_target`, `deploy_topology`, `online_setup_ready: false`), present `${PROJECT}/docs/deployment-setup.md` to the user, walk them through configuring their remote repo and provider secrets/tokens, and flip `online_setup_ready: true` once confirmed.

## Handoff Emission (`action_type`)
* `INIT_PROJECT_INFRA` (`architect -> devops`)
* `REQUEST_MOCKUP` (`architect -> ux_ui_designer`)

## Postcondition State
* `${PROJECT}` bootstrapped; atomic issues in `.backlog/` at `Draft`.
