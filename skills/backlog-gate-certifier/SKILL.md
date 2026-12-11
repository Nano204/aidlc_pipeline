---
name: backlog-gate-certifier
origin: custom
owner_roles: ["qa_lead"]
---

# Backlog Gate Certifier (`backlog-gate-certifier`)

Consolidates QA evidence in `.backlog/issue-{hash}.md` and executes state transitions using `./handoff-template.yaml`.

## Procedure
1. Validate precondition (`BE_In_QA` or `FE_In_QA`) and read `scope` and `governance`.
2. On final layer QA pass (`BE_In_QA` with `backend_only`, or `FE_In_QA`):
   * Invoke `scribe` (`RUN_QA_STAGE`) — mandatory in all governance modes including `Turbo`.
   * Update `changed_layers` and populate `## Quality Certification (QA Gate Passed)` in `.backlog/issue-{hash}.md`.
3. Emit structured 9-field YAML handoff matching `./handoff-template.yaml` via `aidlc-state` (`append_handoff`).
4. Transition via `aidlc-state` (`set_issue_status`) to `FE_In_Progress` (`fullstack` after BE QA), `Gate3_Pending` (`Normal`/`Guided`), or `Ready_for_Dev` (`Turbo`, triggering `certified/issue-{hash}` tag hook).
