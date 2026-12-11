# Playbook: `release-deploy` (Stage 7)

* **Owner Role:** `devops`
* **Precondition State:** `Ready_for_Dev`
* **Inputs (`context_refs`):**
  * `${PROJECT}/.backlog/issue-{hash}.md`
  * `${PROJECT}/.backlog/project.yaml`
  * `${PROJECT}/backend/.env.example`
  * `${PROJECT}/frontend/.env.example`

## Step-by-Step Procedure
1. Confirm `status == Ready_for_Dev` via `aidlc-state` (`get_issue_state`).
2. Verify certification tag `certified/issue-{hash}` is an ancestor of `HEAD` (`git_inspect` `is_ancestor`) and `git_inspect` `diff_names` from `certified/issue-{hash}` to `HEAD` contains no files outside `.backlog/` (also enforced by `git_merge_to_dev`).
3. Verify `.env.example` parity against `docker-compose.yml` and issue environment variable contracts (never printing secret values).
4. Merge `feat/issue-{hash}` into `dev` and delete branch `feat/issue-{hash}` via `git-scoped` (`git_merge_to_dev`).
5. Read `${PROJECT}/.backlog/project.yaml` (confirm `online_setup_ready: true` for online targets; otherwise stop and notify `architect` to finish the user setup walkthrough) and `changed_layers` from `issue-{hash}.md`, then run selective deployment to `Dev` (e.g., `backend` and/or `frontend` via `ci-cd-pipelines`).
6. Emit final `append_handoff` (`devops -> product_owner`, `action_type: TRIGGER_DEV_DEPLOY`, `Ready_for_Dev -> Deployed_Dev`), then transition `Ready_for_Dev -> Deployed_Dev` via `aidlc-state` (`set_issue_status`) and log deployment evidence (`log_progress`).
7. **STOP:** Automated AI scope ends strictly at `Deployed_Dev`. Never deploy or promote to `Prod`.

## Handoff Emission (`action_type`)
* Final `append_handoff` (`devops -> product_owner`, `action_type: TRIGGER_DEV_DEPLOY`, `Ready_for_Dev -> Deployed_Dev`).

## Postcondition State
* `Deployed_Dev`
