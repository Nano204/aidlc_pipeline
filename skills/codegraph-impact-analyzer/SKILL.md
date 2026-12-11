---
name: codegraph-impact-analyzer
origin: prebuilt_adapted
source_url: "local-codegraph-mcp"
owner_roles: ["qa_regression"]
---

# CodeGraph Impact Analyzer (`codegraph-impact-analyzer`)

Cross-references `git diff` on `feat/issue-{hash}` with the `codegraph` MCP server (`analyze_diff_impact`) to determine impacted modules and test suites.

## Procedure
1. Invoke `codegraph` tool `analyze_diff_impact(caller_agent_id="qa_regression", base_ref="dev")`.
2. Review impacted files, reverse-dependency importers, and affected test paths.
3. If impact is localized (`<= 5` modules and no shared core/auth/schema files), delegate to `targeted-regression-runner`; otherwise delegate to `full-regression-runner`.
