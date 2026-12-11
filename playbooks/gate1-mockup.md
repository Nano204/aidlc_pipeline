# Playbook: `gate1-mockup`

* **Owner Role:** `ux_ui_designer`
* **Precondition State:** `Draft`
* **Inputs (`context_refs`):**
  * `${PROJECT}/.backlog/issue-{hash}.md`
  * `${PROJECT}/specs/tokens.css`
  * `${PROJECT}/specs/api-contracts.md`

## Step-by-Step Procedure
1. Read `issue-{hash}.md` and `${PROJECT}/specs/tokens.css` (do NOT list `specs/mockups/`).
2. If new global design tokens are strictly required, update `${PROJECT}/specs/tokens.css` using `design-system`.
3. Create self-contained HTML+CSS prototype at `${PROJECT}/specs/mockups/issue-{hash}.html` using `html-mockup-prototyper`, linking `../tokens.css` and covering layout, key states (loading, empty, error, populated), and visual hierarchy.
4. Validate contrast and visual hierarchy with `aesthetic-guardrails` and `wireframing-flow`.
5. Log progress via `aidlc-state` (`log_progress`) and return control to `architect` without mutating issue status.

## Handoff Emission (`action_type`)
* None (sub-flow in `Draft`; `append_handoff` back to `architect` if needed).

## Postcondition State
* `Draft` (mockup ready for Gate 1).
