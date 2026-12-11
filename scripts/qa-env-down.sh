#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${1:-${PROJECT_ROOT:-.}}"
COMPOSE_FILE="$PROJECT_DIR/docker-compose.yml"

if [[ ! -f "$COMPOSE_FILE" ]]; then
  echo "ERROR: docker-compose.yml not found at $COMPOSE_FILE" >&2
  exit 1
fi

echo "Tearing down encapsulated QA environment for $PROJECT_DIR..."
docker compose -f "$COMPOSE_FILE" down --remove-orphans
