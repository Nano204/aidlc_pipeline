---
name: issue-planner
origin: custom
owner_roles: ["architect"]
---

# Issue Planner (`issue-planner`)

Breaks project requirements into atomic backlog issues in `${PROJECT}/.backlog/issue-{hash}.md` using `./issue-template.md`.

## Rules
1. **Strict Atomicity:** Max 1–2 API endpoints or 1 functional UI view per issue.
2. **Canonical Frontmatter:** Use the exact YAML frontmatter from `issue-template.md` (`id`, `domain`, `scope`, `status`, `previous_status`, `governance`, `requires_human_gate1`, `priority`, `depends_on`, `current_owner`, `system_retries`, `be_qa_attempts`, `fe_qa_attempts`, `gate2_approved: { be, fe }`, `changed_layers`).
3. **Domain Catalog:** `domain` must match a heading in `${PROJECT}/memory/index.md`.
4. **Dependencies:** List parent issue IDs in `depends_on` whenever an issue relies on prior schema, auth, or API endpoints.
5. **Env Vars:** Document any required environment variables explicitly in the plan.
