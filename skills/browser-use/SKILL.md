---
name: browser-use
origin: prebuilt
source_url: "https://github.com/anthropics/skills (local-wrapper)"
owner_roles: ["qa_manual"]
---

# Browser Use (`browser-use`)

Drives headless browser exploration and multimodal visual auditing in `FE_In_QA` using the `browser` MCP (`@playwright/mcp`).

## Operational Rules
1. Navigate user flows against the live Docker Compose stack (`qa-env-up.sh`).
2. Inspect console errors, failed network requests (`4xx`/`5xx`), and layout/visual fidelity against `${PROJECT}/specs/tokens.css` and `specs/mockups/issue-{hash}.html`.
3. Capture evidence for `qa_lead` before recording deterministic E2E specs.
