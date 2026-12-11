#!/usr/bin/env python3
"""AIDLC State Machine MCP Server."""

import datetime
import json
import os
import re
import subprocess
from pathlib import Path
from typing import Any

import yaml
from mcp.server.mcpserver import MCPServer

AIDLC_ROOT = Path(__file__).resolve().parent.parent.parent
AGENTS_DIR = Path(os.environ.get("AGENTS_POLICY_DIR", str(AIDLC_ROOT / "agents")))
if not AGENTS_DIR.is_absolute():
    AGENTS_DIR = AIDLC_ROOT / AGENTS_DIR
TIERS_PATH = Path(os.environ.get("TIERS_CONFIG_PATH", str(AIDLC_ROOT / "tiers.yaml")))
if not TIERS_PATH.is_absolute():
    TIERS_PATH = AIDLC_ROOT / TIERS_PATH
NOTIFY_SCRIPT = Path(os.environ.get("NOTIFY_HOOK_SCRIPT", str(AIDLC_ROOT / "scripts" / "notify-po.sh")))
if not NOTIFY_SCRIPT.is_absolute():
    NOTIFY_SCRIPT = AIDLC_ROOT / NOTIFY_SCRIPT

VALID_ACTION_TYPES = {
    "INIT_PROJECT_INFRA",
    "REQUEST_MOCKUP",
    "REQUEST_GATE_APPROVAL",
    "DISPATCH_BACKEND",
    "DISPATCH_FRONTEND",
    "REQUEST_CONTRACT_CHANGE",
    "NOTIFY_QA_READY",
    "RUN_QA_STAGE",
    "RETURN_QA_DEFECT",
    "ESCALATE_CIRCUIT_BREAKER",
    "TRIGGER_DEV_DEPLOY",
}

mcp = MCPServer("aidlc-state")


def _resolve_project_root(project_root: str | None = None) -> Path:
    raw = project_root or os.environ.get("PROJECT_ROOT", "")
    if not raw or raw == "${PROJECT}":
        raise ValueError("PROJECT_ROOT is not set to a concrete project path.")
    p = Path(raw)
    if not p.is_absolute():
        p = AIDLC_ROOT / p
    return p.resolve()


def _load_agent_policy(caller_agent_id: str) -> dict[str, Any]:
    policy_path = AGENTS_DIR / f"{caller_agent_id}.yaml"
    if not policy_path.is_file():
        raise PermissionError(f"POLICY_VIOLATION: Unknown caller_agent_id '{caller_agent_id}'")
    with open(policy_path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)


def _issue_path(project_root: Path, issue_id: str) -> Path:
    clean_id = issue_id if issue_id.endswith(".md") else f"{issue_id}.md"
    return project_root / ".backlog" / clean_id


def _parse_issue(path: Path) -> tuple[dict[str, Any], str]:
    if not path.is_file():
        raise FileNotFoundError(f"Issue file not found: {path}")
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.DOTALL)
    if not m:
        raise ValueError(f"Invalid YAML frontmatter in {path}")
    fm = yaml.safe_load(m.group(1)) or {}
    body = m.group(2)
    return fm, body


def _write_issue(path: Path, fm: dict[str, Any], body: str) -> None:
    fm_yaml = yaml.safe_dump(fm, sort_keys=False, default_flow_style=False).strip()
    path.write_text(f"---\n{fm_yaml}\n---\n{body}", encoding="utf-8")


def _run_git(project_root: Path, args: list[str]) -> tuple[int, str]:
    if not (project_root / ".git").exists():
        return 0, "NO_GIT"
    res = subprocess.run(
        ["git", "-C", str(project_root), *args],
        capture_output=True,
        text=True,
    )
    return res.returncode, (res.stdout + res.stderr).strip()


def _notify_po(issue_id: str, new_status: str, reason: str) -> None:
    if NOTIFY_SCRIPT.is_file() and os.access(NOTIFY_SCRIPT, os.X_OK):
        subprocess.run([str(NOTIFY_SCRIPT), issue_id, new_status, reason], check=False)


def _should_notify_po(new_status: str, fm: dict[str, Any]) -> bool:
    gov = fm.get("governance", "Normal")
    req_g1 = bool(fm.get("requires_human_gate1", False))
    if new_status in {"BE_Gate2_Pending", "FE_Gate2_Pending", "Blocked_Circuit_Breaker", "Paused_System_Error"}:
        return True
    if new_status == "Gate1_Pending":
        return gov != "Turbo" or req_g1
    if new_status == "Gate3_Pending":
        return gov != "Turbo"
    return False


def _issue_hash(issue_id: str) -> str:
    return issue_id.replace("issue-", "", 1)


def owner_for_state(state: str) -> str:
    return {
        "Draft": "architect",
        "Gate1_Pending": "product_owner",
        "BE_In_Progress": "backend_dev",
        "BE_Gate2_Pending": "product_owner",
        "BE_In_QA": "qa_lead",
        "FE_In_Progress": "frontend_dev",
        "FE_Gate2_Pending": "product_owner",
        "FE_In_QA": "qa_lead",
        "Blocked_Circuit_Breaker": "architect",
        "Gate3_Pending": "product_owner",
        "Ready_for_Dev": "devops",
        "Deployed_Dev": "devops",
        "Paused_System_Error": "product_owner",
    }.get(state, "architect")


VALID_PO_TRANSITIONS = {
    "Gate1_Pending": {"Draft", "BE_In_Progress", "FE_In_Progress"},
    "BE_Gate2_Pending": {"BE_In_QA", "BE_In_Progress"},
    "FE_Gate2_Pending": {"FE_In_QA", "FE_In_Progress"},
    "Gate3_Pending": {"Ready_for_Dev", "BE_In_Progress", "FE_In_Progress", "Draft"},
}


@mcp.tool()
def resolve_agent_tier(caller_agent_id: str) -> str:
    """Resolve primary/fallback model and thinking_level from tiers.yaml for an agent."""
    policy = _load_agent_policy(caller_agent_id)
    tier_key = policy["tier"]
    with open(TIERS_PATH, "r", encoding="utf-8") as f:
        tiers_data = yaml.safe_load(f)["tiers"]
    if tier_key not in tiers_data:
        raise ValueError(f"Tier '{tier_key}' not found in {TIERS_PATH}")
    t = tiers_data[tier_key]
    primary_cfg = t["primary"]
    fallback_cfg = t.get("fallback", primary_cfg)
    thinking_level = t.get("thinking_level") or (
        primary_cfg.get("thinking_level", "medium") if isinstance(primary_cfg, dict) else "medium"
    )
    return json.dumps({
        "agent_id": caller_agent_id,
        "tier": tier_key,
        "primary": primary_cfg,
        "fallback": fallback_cfg,
        "thinking_level": thinking_level,
        "multimodal": bool(t.get("multimodal", False)),
    })


@mcp.tool()
def get_issue_state(caller_agent_id: str, issue_id: str, project_root: str | None = None) -> str:
    """Read current YAML frontmatter state of an issue."""
    if caller_agent_id != "product_owner":
        _load_agent_policy(caller_agent_id)
    proj = _resolve_project_root(project_root)
    fm, _ = _parse_issue(_issue_path(proj, issue_id))
    return json.dumps(fm)


@mcp.tool()
def append_handoff(
    caller_agent_id: str,
    issue_id: str,
    to_agent: str,
    action_type: str,
    state_transition: str,
    context_refs: list[str],
    summary: str,
    blocking_notes: str = "None",
    project_root: str | None = None,
) -> str:
    """Append a structured 9-field YAML handoff into ## Handoff Log."""
    if caller_agent_id != "product_owner":
        _load_agent_policy(caller_agent_id)
    if action_type not in VALID_ACTION_TYPES:
        raise ValueError(f"Invalid action_type '{action_type}'")
    proj = _resolve_project_root(project_root)
    path = _issue_path(proj, issue_id)
    fm, body = _parse_issue(path)
    ts = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    entry = {
        "handoff": {
            "timestamp": ts,
            "issue_id": fm.get("id", issue_id),
            "from_agent": caller_agent_id,
            "to_agent": to_agent,
            "action_type": action_type,
            "state_transition": state_transition,
            "context_refs": context_refs,
            "summary": summary.strip(),
            "blocking_notes": blocking_notes,
        }
    }
    block = "\n```yaml\n" + yaml.safe_dump(entry, sort_keys=False).strip() + "\n```\n"
    if "## Handoff Log" not in body:
        body = body.rstrip() + "\n\n## Handoff Log\n" + block
    else:
        body = body.rstrip() + "\n" + block
    _write_issue(path, fm, body)
    return json.dumps({"status": "ok", "timestamp": ts})


@mcp.tool()
def log_progress(caller_agent_id: str, issue_id: str, note: str, project_root: str | None = None) -> str:
    """Append a timestamped progress note to the issue file."""
    if caller_agent_id != "product_owner":
        _load_agent_policy(caller_agent_id)
    proj = _resolve_project_root(project_root)
    path = _issue_path(proj, issue_id)
    fm, body = _parse_issue(path)
    ts = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    line = f"- [{ts}] `{caller_agent_id}`: {note.strip()}\n"
    if "## Progress Log" not in body:
        body = body.rstrip() + "\n\n## Progress Log\n" + line
    else:
        body = body.rstrip() + "\n" + line
    _write_issue(path, fm, body)
    return json.dumps({"status": "ok", "timestamp": ts})


@mcp.tool()
def set_issue_status(
    caller_agent_id: str,
    issue_id: str,
    new_status: str,
    summary: str = "",
    blocking_notes: str = "None",
    project_root: str | None = None,
) -> str:
    """Validate and execute an issue state transition with deterministic Git & PO hooks."""
    is_po = caller_agent_id == "product_owner"
    is_sys = caller_agent_id == "system"
    policy = None if (is_po or is_sys) else _load_agent_policy(caller_agent_id)

    proj = _resolve_project_root(project_root)
    path = _issue_path(proj, issue_id)
    fm, body = _parse_issue(path)
    old_status = fm.get("status")
    transition = f"{old_status} -> {new_status}"

    if policy is not None:
        allowed = policy["permissions"]["aidlc_state"].get("allowed_transitions", [])
        if transition not in allowed:
            raise PermissionError(f"POLICY_VIOLATION: '{caller_agent_id}' cannot transition '{transition}'")
    elif is_po:
        if old_status == "Paused_System_Error":
            expected_resume = fm.get("previous_status") or "Draft"
            if new_status != expected_resume:
                raise PermissionError(f"POLICY_VIOLATION: Paused_System_Error must resume to '{expected_resume}'.")
        elif new_status not in VALID_PO_TRANSITIONS.get(old_status, set()):
            raise PermissionError(f"POLICY_VIOLATION: 'product_owner' cannot transition '{transition}'")

    scope = fm.get("scope", "fullstack")
    gov = fm.get("governance", "Normal")
    gate2 = fm.get("gate2_approved", {}) or {}

    # Gate 1 Turbo override & scope check
    if old_status == "Gate1_Pending":
        if not is_po and (gov != "Turbo" or fm.get("requires_human_gate1", False)):
            raise PermissionError("POLICY_VIOLATION: Gate1_Pending requires human product_owner approval.")
        if new_status == "BE_In_Progress" and scope not in {"fullstack", "backend_only"}:
            raise PermissionError(f"SCOPE_VIOLATION: scope '{scope}' cannot transition Gate1_Pending -> BE_In_Progress.")
        if new_status == "FE_In_Progress" and scope != "frontend_only":
            raise PermissionError(f"SCOPE_VIOLATION: scope '{scope}' cannot transition Gate1_Pending -> FE_In_Progress.")

    # Gate 2 Guided mode enforcement
    if old_status == "BE_In_Progress" and new_status == "BE_Gate2_Pending":
        if gov != "Guided" or bool(gate2.get("be", False)):
            raise PermissionError("GOVERNANCE_VIOLATION: BE_Gate2_Pending is only for Guided mode when gate2_approved.be is false.")
    if old_status == "BE_In_Progress" and new_status == "BE_In_QA":
        if gov == "Guided" and not bool(gate2.get("be", False)):
            raise PermissionError("GOVERNANCE_VIOLATION: Guided mode requires BE_Gate2_Pending before BE_In_QA.")
    if old_status == "FE_In_Progress" and new_status == "FE_Gate2_Pending":
        if gov != "Guided" or bool(gate2.get("fe", False)):
            raise PermissionError("GOVERNANCE_VIOLATION: FE_Gate2_Pending is only for Guided mode when gate2_approved.fe is false.")
    if old_status == "FE_In_Progress" and new_status == "FE_In_QA":
        if gov == "Guided" and not bool(gate2.get("fe", False)):
            raise PermissionError("GOVERNANCE_VIOLATION: Guided mode requires FE_Gate2_Pending before FE_In_QA.")

    # BE_In_QA & FE_In_QA scope / governance routing
    if old_status == "BE_In_QA":
        if new_status == "FE_In_Progress" and scope != "fullstack":
            raise PermissionError(f"SCOPE_VIOLATION: scope '{scope}' cannot transition BE_In_QA -> FE_In_Progress.")
        if new_status in {"Gate3_Pending", "Ready_for_Dev"} and scope != "backend_only":
            raise PermissionError(f"SCOPE_VIOLATION: scope '{scope}' must pass FE layer before {new_status}.")
    if old_status in {"BE_In_QA", "FE_In_QA"}:
        if new_status == "Gate3_Pending" and gov == "Turbo":
            raise PermissionError("GOVERNANCE_VIOLATION: Turbo mode skips Gate3_Pending and transitions directly to Ready_for_Dev.")
        if new_status == "Ready_for_Dev" and gov != "Turbo":
            raise PermissionError(f"GOVERNANCE_VIOLATION: Mode '{gov}' requires Gate3_Pending before Ready_for_Dev.")

    # Dependency check before entering BE_In_Progress / FE_In_Progress
    if new_status in {"BE_In_Progress", "FE_In_Progress"}:
        for dep in fm.get("depends_on", []):
            dep_fm, _ = _parse_issue(_issue_path(proj, dep))
            if dep_fm.get("status") != "Deployed_Dev":
                raise PermissionError(f"DEPENDENCY_BLOCKED: Parent '{dep}' is '{dep_fm.get('status')}', expected 'Deployed_Dev'.")

    # Contract change / Circuit breaker resets
    if new_status == "Draft" and old_status in {"BE_In_Progress", "FE_In_Progress", "Blocked_Circuit_Breaker", "Gate3_Pending"}:
        fm["requires_human_gate1"] = True
    if old_status == "Blocked_Circuit_Breaker" and new_status == "Draft":
        fm["be_qa_attempts"] = "0/2"
        fm["fe_qa_attempts"] = "0/2"

    # QA attempt counters & 2/2 Circuit Breaker enforcement
    if old_status == "BE_In_QA" and new_status == "BE_In_Progress":
        curr = int(str(fm.get("be_qa_attempts", "0/2")).split("/")[0])
        if curr >= 2:
            raise PermissionError("CIRCUIT_BREAKER_REQUIRED: be_qa_attempts is at 2/2; transition to Blocked_Circuit_Breaker.")
        fm["be_qa_attempts"] = f"{curr + 1}/2"
    if old_status == "FE_In_QA" and new_status == "FE_In_Progress":
        curr = int(str(fm.get("fe_qa_attempts", "0/2")).split("/")[0])
        if curr >= 2:
            raise PermissionError("CIRCUIT_BREAKER_REQUIRED: fe_qa_attempts is at 2/2; transition to Blocked_Circuit_Breaker.")
        fm["fe_qa_attempts"] = f"{curr + 1}/2"

    # Technical circuit breaker
    if new_status == "Paused_System_Error":
        fm["previous_status"] = old_status
    else:
        if old_status == "Paused_System_Error":
            fm["previous_status"] = None
        if old_status != new_status:
            fm["system_retries"] = "0/3"

    # Git branch setup before updating issue file (never commit Draft/Gate1 artifacts directly to dev)
    h = _issue_hash(fm.get("id", issue_id))
    branch_name = f"feat/issue-{h}"
    if (old_status == "Draft" and new_status == "Gate1_Pending") or (
        old_status == "Gate1_Pending" and new_status in {"BE_In_Progress", "FE_In_Progress"}
    ):
        if old_status == "Gate1_Pending":
            fm["be_qa_attempts"] = "0/2"
            fm["fe_qa_attempts"] = "0/2"
            fm["requires_human_gate1"] = False
        rc, _ = _run_git(proj, ["rev-parse", "--verify", branch_name])
        if rc != 0:
            base_rc, _ = _run_git(proj, ["rev-parse", "--verify", "dev"])
            if base_rc == 0:
                _run_git(proj, ["checkout", "-b", branch_name, "dev"])
            else:
                _run_git(proj, ["checkout", "-b", branch_name])
        else:
            _run_git(proj, ["checkout", branch_name])
    elif new_status != "Deployed_Dev":
        rc, _ = _run_git(proj, ["rev-parse", "--verify", branch_name])
        if rc == 0:
            _run_git(proj, ["checkout", branch_name])

    # Invalidate certification tag & restore purged mockup on Gate 3 rejection
    if old_status == "Gate3_Pending" and new_status in {"BE_In_Progress", "FE_In_Progress", "Draft"}:
        _run_git(proj, ["tag", "-d", f"certified/issue-{h}"])
        mockup_rel = f"specs/mockups/issue-{h}.html"
        if not (proj / mockup_rel).exists():
            rc, commit_hash = _run_git(proj, ["log", "-n", "1", "--format=%H", "--", mockup_rel])
            if rc == 0 and commit_hash:
                _run_git(proj, ["checkout", f"{commit_hash}^", "--", mockup_rel])

    fm["status"] = new_status
    fm["current_owner"] = owner_for_state(new_status)
    _write_issue(path, fm, body)

    # Deterministic commits for .backlog/ (all transitions) and specs/ (Draft / Gate 1 / QA closure)
    if caller_agent_id in {"architect", "ux_ui_designer"} or (
        old_status == "Gate1_Pending" and new_status in {"BE_In_Progress", "FE_In_Progress"}
    ) or (old_status == "Gate3_Pending" and new_status in {"BE_In_Progress", "FE_In_Progress", "Draft"}):
        add_targets = [p for p in (".backlog/", "specs/") if (proj / p.rstrip("/")).exists()]
    else:
        add_targets = [p for p in (".backlog/",) if (proj / p.rstrip("/")).exists()]

    if add_targets:
        _run_git(proj, ["add", *add_targets])
        diff_rc, _ = _run_git(proj, ["diff", "--cached", "--quiet"])
        if diff_rc != 0:
            _run_git(proj, ["commit", "-m", f"chore({fm.get('id', issue_id)}): {transition}"])

    if old_status in {"BE_In_QA", "FE_In_QA"} and new_status in {"Gate3_Pending", "Ready_for_Dev"}:
        _run_git(proj, ["tag", f"certified/issue-{h}"])

    if _should_notify_po(new_status, fm):
        _notify_po(fm.get("id", issue_id), new_status, summary or f"Transitioned {transition}")

    return json.dumps({"status": "ok", "transition": transition, "issue": fm})


@mcp.tool()
def record_system_retry(
    caller_agent_id: str,
    issue_id: str,
    reason: str = "15-tool-call cap or runtime error",
    project_root: str | None = None,
) -> str:
    """Increment system_retries (0/3 -> 3/3) and pause the issue at 3/3."""
    if caller_agent_id not in {"product_owner", "system"}:
        _load_agent_policy(caller_agent_id)
    proj = _resolve_project_root(project_root)
    path = _issue_path(proj, issue_id)
    fm, body = _parse_issue(path)
    curr = int(str(fm.get("system_retries", "0/3")).split("/")[0])
    nxt = min(curr + 1, 3)
    fm["system_retries"] = f"{nxt}/3"
    _write_issue(path, fm, body)
    if nxt >= 3 and fm.get("status") != "Paused_System_Error":
        return set_issue_status("system", issue_id, "Paused_System_Error", reason, reason, project_root=project_root)
    return json.dumps({"status": "ok", "system_retries": fm["system_retries"], "paused": False})


if __name__ == "__main__":
    mcp.run()
