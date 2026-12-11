#!/usr/bin/env python3
"""Human Product Owner CLI for AIDLC Gate Approvals and Rejections."""

import argparse
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import server as state_server  # noqa: E402


def _resolve_proj(explicit: str | None) -> str:
    if explicit:
        return str(Path(explicit).resolve())
    env_p = os.environ.get("PROJECT_ROOT", "")
    if env_p and env_p != "${PROJECT}":
        return env_p
    raise SystemExit("ERROR: Specify --project <path> or export PROJECT_ROOT.")


def main() -> int:
    parser = argparse.ArgumentParser(description="AIDLC Product Owner CLI")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_app = sub.add_parser("approve", help="Approve a pending human gate")
    p_app.add_argument("issue_id", help="Issue ID (e.g., issue-test01)")
    p_app.add_argument("--project", default=None, help="Path to ${PROJECT}")

    p_rej = sub.add_parser("reject", help="Reject a pending human gate")
    p_rej.add_argument("issue_id", help="Issue ID (e.g., issue-test01)")
    p_rej.add_argument("--target", required=True, help="Target state (e.g., Draft, BE_In_Progress)")
    p_rej.add_argument("--reason", required=True, help="Rejection reason")
    p_rej.add_argument("--project", default=None, help="Path to ${PROJECT}")

    args = parser.parse_args()
    proj_str = _resolve_proj(args.project)
    proj = state_server._resolve_project_root(proj_str)
    path = state_server._issue_path(proj, args.issue_id)
    fm, body = state_server._parse_issue(path)
    curr = fm.get("status")

    if args.cmd == "approve":
        if curr == "Gate1_Pending":
            nxt = "FE_In_Progress" if fm.get("scope") == "frontend_only" else "BE_In_Progress"
        elif curr == "BE_Gate2_Pending":
            fm.setdefault("gate2_approved", {})["be"] = True
            state_server._write_issue(path, fm, body)
            nxt = "BE_In_QA"
        elif curr == "FE_Gate2_Pending":
            fm.setdefault("gate2_approved", {})["fe"] = True
            state_server._write_issue(path, fm, body)
            nxt = "FE_In_QA"
        elif curr == "Gate3_Pending":
            nxt = "Ready_for_Dev"
        elif curr == "Paused_System_Error":
            nxt = fm.get("previous_status") or "Draft"
        else:
            raise SystemExit(f"ERROR: Issue '{args.issue_id}' is in '{curr}', which is not an approvable gate.")

        res = state_server.set_issue_status("product_owner", args.issue_id, nxt, "PO Approved", project_root=proj_str)
        state_server.append_handoff(
            caller_agent_id="product_owner",
            issue_id=args.issue_id,
            to_agent=state_server.owner_for_state(nxt),
            action_type="REQUEST_GATE_APPROVAL",
            state_transition=f"{curr} -> {nxt}",
            context_refs=[f".backlog/{args.issue_id}.md"],
            summary=f"Product Owner approved {curr} -> {nxt}.",
            blocking_notes="None",
            project_root=proj_str,
        )
        state_server._run_git(proj, ["add", f".backlog/{path.name}"])
        diff_rc, _ = state_server._run_git(proj, ["diff", "--cached", "--quiet"])
        if diff_rc != 0:
            state_server._run_git(proj, ["commit", "-m", f"chore({args.issue_id}): PO handoff {curr} -> {nxt}"])
        print(res)
        return 0

    if args.cmd == "reject":
        valid_reject_targets = {
            "Gate1_Pending": {"Draft"},
            "BE_Gate2_Pending": {"BE_In_Progress"},
            "FE_Gate2_Pending": {"FE_In_Progress"},
            "Gate3_Pending": {"BE_In_Progress", "FE_In_Progress", "Draft"},
        }
        if curr not in valid_reject_targets or args.target not in valid_reject_targets[curr]:
            raise SystemExit(
                f"ERROR: Cannot reject from '{curr}' to '{args.target}'. Allowed targets: {sorted(valid_reject_targets.get(curr, set()))}"
            )
        res = state_server.set_issue_status("product_owner", args.issue_id, args.target, args.reason, args.reason, project_root=proj_str)
        state_server.append_handoff(
            caller_agent_id="product_owner",
            issue_id=args.issue_id,
            to_agent=state_server.owner_for_state(args.target),
            action_type="REQUEST_GATE_APPROVAL",
            state_transition=f"{curr} -> {args.target}",
            context_refs=[f".backlog/{args.issue_id}.md"],
            summary=f"Product Owner rejected {curr} -> {args.target}.",
            blocking_notes=args.reason,
            project_root=proj_str,
        )
        state_server._run_git(proj, ["add", f".backlog/{path.name}"])
        diff_rc, _ = state_server._run_git(proj, ["diff", "--cached", "--quiet"])
        if diff_rc != 0:
            state_server._run_git(proj, ["commit", "-m", f"chore({args.issue_id}): PO rejection {curr} -> {args.target}"])
        print(res)
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
