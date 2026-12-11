---
name: buildlog-memory-writer
origin: custom
owner_roles: ["scribe"]
---

# Buildlog & Memory Writer (`buildlog-memory-writer`)

Synthesizes evolutionary memory at Stage 6 (`scribe`), using `./buildlog-template.md`.

## Procedure
1. Inspect the unified `git diff` of `feat/issue-{hash}` and `qa_lead`'s QA evidence in `.backlog/issue-{hash}.md`.
2. Write `${PROJECT}/memory/buildlog-{hash}.md` following `buildlog-template.md` (3-line header, per-layer changes, QA patch summary, verified contract).
3. Append the exact 3-line summary to `${PROJECT}/memory/index.md` under `## <Domain>` (one primary domain per issue).
4. Sync verified endpoints in `${PROJECT}/specs/api-contracts.md` and current schema in `${PROJECT}/specs/db-schema.md`.
5. Delete `${PROJECT}/specs/mockups/issue-{hash}.html` if present using `filesystem-scoped` (`delete_file`; history preserved in Git).
6. Stage and commit `memory/**` and `specs/**` on `feat/issue-{hash}` via `git-scoped`. Never mutate issue status.
