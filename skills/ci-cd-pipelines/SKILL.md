---
name: ci-cd-pipelines
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["devops"]
---

# CI/CD Pipelines (`ci-cd-pipelines`)

Configures selective directory-based deployments (`backend/`, `frontend/`) to the `Dev` environment (`Deployed_Dev`).

## Operational Rules
1. Only deploy layers listed in `changed_layers` of `.backlog/issue-{hash}.md`.
2. Verify `certified/issue-{hash}` tag integrity and `.env.example` parity before triggering `Dev` deployment.
3. **Hard Boundary:** Never configure or trigger automated promotion to `Prod`.
