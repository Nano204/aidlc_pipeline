# Playbook: `security-triage-protocol`

* **Owner Role:** `qa_security`
* **Precondition State:** `BE_In_QA` or `FE_In_QA`
* **Inputs (`context_refs`):**
  * `${PROJECT}/.backlog/issue-{hash}.md`
  * `${PROJECT}/specs/api-contracts.md` (RO)
  * `skills/owasp-security-auditor/owasp-checklist.md`

## Step-by-Step Procedure
1. Inspect `git diff` on `feat/issue-{hash}` (`git-scoped` RO) and measure changed file/line counts.
2. Execute deterministic static scanners via `shell-runner` (`npm audit`, `pip-audit`, and/or `semgrep` if available).
3. Run the binary checklist in `skills/owasp-security-auditor/owasp-checklist.md`:
   * **In `BE_In_QA`:** Verify `401`/`403` auth enforcement tests, input validation, injection guards, contract compliance, and zero secret leakage.
   * **In `FE_In_QA`:** Verify XSS protection, dependency vulnerabilities, and zero client-side secret exposure.
4. **Immediate Circuit Breaker Check:** If any **High Risk** vulnerability is found OR the required security fix exceeds **`> 10` files** or **`> 200` lines**, flag `IMMEDIATE_CIRCUIT_BREAKER` in `blocking_notes` so `qa_lead` transitions immediately to `Blocked_Circuit_Breaker`.
5. Log audit results via `aidlc-state` (`log_progress`) and return findings to `qa_lead`.

## Handoff Emission (`action_type`)
* Reports result back to `qa_lead` (who emits `ESCALATE_CIRCUIT_BREAKER`, `RETURN_QA_DEFECT`, or proceeds to `qa_regression`).

## Postcondition State
* `BE_In_QA` or `FE_In_QA` (control returned to `qa_lead`).
