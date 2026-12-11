# Playbook: `setup-local-e2e`

* **Owner Role:** `devops`
* **Precondition State:** Phase 0 or `Ready_for_Dev` / infra prep
* **Inputs (`context_refs`):**
  * `${PROJECT}/docker-compose.yml`
  * `${PROJECT}/backend/.env.example`
  * `${PROJECT}/frontend/.env.example`
  * `${PROJECT}/.backlog/issue-{hash}.md`

## Step-by-Step Procedure
1. Review `${PROJECT}/.backlog/issue-{hash}.md` and `specs/` for any newly documented environment variables.
2. Update `${PROJECT}/backend/.env.example` and `${PROJECT}/frontend/.env.example` with required keys and dummy values (never real secrets).
3. Ensure `${PROJECT}/docker-compose.yml` defines healthchecks, service dependencies, and test-mode environment wiring compatible with `scripts/qa-env-up.sh`.
4. Verify Compose readiness by running `scripts/qa-env-up.sh` and `scripts/qa-env-down.sh` via `shell-runner`.

## Handoff Emission (`action_type`)
* None (infrastructure readiness verified).

## Postcondition State
* Local Docker Compose environment verified ready for `qa_lead`.
