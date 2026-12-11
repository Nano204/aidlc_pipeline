# OWASP Security Binary Checklist (Tier 1)

Every applicable item must be marked `[x]` to pass `qa_security`:

- [ ] **Auth & Access Control (`401`/`403`):** Protected endpoints reject unauthenticated (`401`) and unauthorized (`403`) requests with automated tests.
- [ ] **Input Validation & Injection:** All request params/bodies are schema-validated; parameterized queries/ORM bindings prevent SQL/NoSQL/command injection.
- [ ] **No Secret Leakage:** Zero hardcoded keys, tokens, passwords, or `.env` values in `git diff`, logs, or client bundles.
- [ ] **XSS & Client Safety (`FE_In_QA`):** No unsafe `innerHTML` / `dangerouslySetInnerHTML` / unescaped template bindings; CSP/sanitization respected.
- [ ] **Dependency Audit:** `npm audit` / `pip-audit` / `semgrep` executed with zero unresolved High/Critical vulnerabilities.
- [ ] **Patch Size Threshold:** Required remediation (if any) is `<= 10` files and `<= 200` lines (otherwise trigger immediate `Blocked_Circuit_Breaker`).
