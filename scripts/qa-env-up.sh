#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${1:-${PROJECT_ROOT:-.}}"
COMPOSE_FILE="$PROJECT_DIR/docker-compose.yml"

if [[ ! -f "$COMPOSE_FILE" ]]; then
  echo "ERROR: docker-compose.yml not found at $COMPOSE_FILE" >&2
  exit 1
fi

# Verify .env.example key parity against .env (without printing secret values)
for layer in backend frontend; do
  EXAMPLE_FILE="$PROJECT_DIR/$layer/.env.example"
  ENV_FILE="$PROJECT_DIR/$layer/.env"
  if [[ -f "$EXAMPLE_FILE" && ! -f "$ENV_FILE" ]]; then
    echo "NOTE: $layer/.env not found; skipping .env parity check for $layer (using compose/example defaults)." >&2
  elif [[ -f "$EXAMPLE_FILE" && -f "$ENV_FILE" ]]; then
    MISSING_KEYS=0
    while IFS= read -r line || [[ -n "$line" ]]; do
      [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
      KEY="${line%%=*}"
      if ! grep -qE "^${KEY}=" "$ENV_FILE"; then
        echo "ERROR: Missing key '$KEY' in $layer/.env (defined in $layer/.env.example)" >&2
        MISSING_KEYS=1
      fi
    done < "$EXAMPLE_FILE"
    if [[ "$MISSING_KEYS" -ne 0 ]]; then
      exit 1
    fi
  fi
done

echo "Starting encapsulated QA environment for $PROJECT_DIR..."
docker compose -f "$COMPOSE_FILE" up -d --build --wait
