---
name: ci-cd-pipelines
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["devops"]
---

# CI/CD Pipelines (`ci-cd-pipelines`)

Configures provider-agnostic CI/CD pipelines and selective directory-based deployments (`backend/`, `frontend/`) to the `Dev` environment (`Deployed_Dev`).

## Phase 0 Setup (Called via `init-project-infra`)
1. **Never assume GitHub or a single topology.** Read the user's chosen `git_provider` (`github`, `gitlab`, `bitbucket`, `gitea`, etc.), `deploy_target` (`vercel`, `railway`, `aws`, `render`, `fly`, `docker-compose`, etc.), and `deploy_topology` (`full_docker` vs. `split_fe_be`) from `architect`'s `INIT_PROJECT_INFRA` handoff.
2. Generate the matching CI/CD config (e.g., `.github/workflows/ci-cd.yml`, `.gitlab-ci.yml`, `bitbucket-pipelines.yml`, `.gitea/workflows/ci-cd.yml`) and deployment config (`docker-compose*.yml`, `vercel.json`, `railway.json`, `render.yaml`, `fly.toml`, etc.) without storing real secrets.
3. Write `${PROJECT}/docs/deployment-setup.md` with a clear, step-by-step checklist for the user (remote repository URL, required CI secrets/tokens, provider dashboard settings, and environment variables) and return a concise summary to `architect` so `architect` can walk the user through it.

## Operational Rules (Stage 7 `release-deploy`)
1. Check `${PROJECT}/.backlog/project.yaml`: if `online_setup_ready` is `false` for an online `deploy_target`, do not attempt online deployment—block and notify `architect` to complete the user setup walkthrough first.
2. Only deploy layers listed in `changed_layers` of `.backlog/issue-{hash}.md`.
3. Verify `certified/issue-{hash}` tag integrity and `.env.example` parity before triggering `Dev` deployment.
4. **Hard Boundary:** Never configure or trigger automated promotion to `Prod`.
