#!/usr/bin/env bash
set -euo pipefail

ISSUE_ID="${1:-unknown-issue}"
NEW_STATUS="${2:-unknown-status}"
REASON="${3:-Human action required}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AIDLC_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
LOG_FILE="${AIDLC_NOTIFY_LOG_FILE:-$AIDLC_ROOT/po-notifications.log}"
TIMESTAMP="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

# Sanitize reason to avoid accidental secret echoing
SAFE_REASON="$(printf '%s' "$REASON" | sed -E 's/(TOKEN|SECRET|PASSWORD|API_KEY|KEY)=[^[:space:]]+/\1=[REDACTED_SECRET]/gI')"
MESSAGE="[$TIMESTAMP] [AIDLC PO ALERT] Issue: $ISSUE_ID | Status: $NEW_STATUS | Reason: $SAFE_REASON"

# 1. Log transport (stdout + local log file)
printf '%s\n' "$MESSAGE"
printf '%s\n' "$MESSAGE" >> "$LOG_FILE"

# 2. Desktop notification (Linux notify-send)
if command -v notify-send >/dev/null 2>&1; then
  notify-send "AIDLC PO Alert: $ISSUE_ID ($NEW_STATUS)" "$SAFE_REASON" >/dev/null 2>&1 || true
fi

# 3. WSL alert (Windows BurntToast / MessageBox fallback when running under WSL)
if grep -qiE "(microsoft|wsl)" /proc/version 2>/dev/null && command -v powershell.exe >/dev/null 2>&1; then
  powershell.exe -NoProfile -Command "
    [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
    Add-Type -AssemblyName PresentationFramework
  " >/dev/null 2>&1 || true
fi

# 4. Optional webhook transport (only if AIDLC_NOTIFY_WEBHOOK_URL is exported)
if [[ -n "${AIDLC_NOTIFY_WEBHOOK_URL:-}" ]] && command -v curl >/dev/null 2>&1; then
  PAYLOAD=$(printf '{"issue_id":"%s","status":"%s","reason":"%s","timestamp":"%s"}' \
    "$ISSUE_ID" "$NEW_STATUS" "${SAFE_REASON//\"/\\\"}" "$TIMESTAMP")
  curl -sS -X POST -H "Content-Type: application/json" -d "$PAYLOAD" "$AIDLC_NOTIFY_WEBHOOK_URL" >/dev/null 2>&1 || true
fi
