#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SSH_KEY="$ROOT_DIR/dev-secrets/github.pem"
EC2_USER="ubuntu"
EC2_HOST="3.107.163.27"
LOCAL_DB_PORT="13306"
API_PORT="8080"
FRONTEND_PORT="5173"
BACKEND_PID=""
FRONTEND_PID=""
TUNNEL_PID=""
LOCAL_BINARY="$(mktemp "${TMPDIR:-/tmp}/velnora-api.XXXXXX")"

cleanup() {
  [[ -z "$FRONTEND_PID" ]] || kill "$FRONTEND_PID" 2>/dev/null || true
  [[ -z "$BACKEND_PID" ]] || kill "$BACKEND_PID" 2>/dev/null || true
  [[ -z "$TUNNEL_PID" ]] || kill "$TUNNEL_PID" 2>/dev/null || true
  rm -f "$LOCAL_BINARY"
}
trap cleanup EXIT INT TERM

if [[ ! -f "$SSH_KEY" ]]; then
  echo "Missing EC2 SSH key: $SSH_KEY" >&2
  exit 1
fi
chmod 600 "$SSH_KEY"
command -v ssh >/dev/null || { echo "OpenSSH is required" >&2; exit 1; }
command -v go >/dev/null || { echo "Go is required" >&2; exit 1; }
command -v npm >/dev/null || { echo "Node.js and npm are required" >&2; exit 1; }
if [[ ! -d "$ROOT_DIR/frontend/node_modules" ]]; then
  (cd "$ROOT_DIR/frontend" && npm ci)
fi

SSH=(ssh -i "$SSH_KEY" -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ServerAliveInterval=30 -o ServerAliveCountMax=3)
"${SSH[@]}" -N -L "$LOCAL_DB_PORT:127.0.0.1:3306" -o ExitOnForwardFailure=yes "$EC2_USER@$EC2_HOST" &
TUNNEL_PID=$!

for _ in {1..30}; do
  kill -0 "$TUNNEL_PID" 2>/dev/null || { echo "SSH tunnel failed to start" >&2; exit 1; }
  if nc -z 127.0.0.1 "$LOCAL_DB_PORT" >/dev/null 2>&1; then break; fi
  sleep 1
done
if ! nc -z 127.0.0.1 "$LOCAL_DB_PORT" >/dev/null 2>&1; then
  echo "Timed out waiting for the EC2 MySQL tunnel" >&2
  exit 1
fi

REMOTE_ENV=$("${SSH[@]}" "$EC2_USER@$EC2_HOST" 'docker inspect --format "{{range .Config.Env}}{{println .}}{{end}}" velnora-mysql-1')
while IFS= read -r entry; do
  case "$entry" in
    MYSQL_USER=*) DB_USER="${entry#*=}" ;;
    MYSQL_PASSWORD=*) DB_PASSWORD="${entry#*=}" ;;
    MYSQL_DATABASE=*) DB_NAME="${entry#*=}" ;;
  esac
done <<< "$REMOTE_ENV"
if [[ -z "${DB_USER:-}" || -z "${DB_PASSWORD:-}" || -z "${DB_NAME:-}" ]]; then
  echo "Could not read the MySQL connection settings from EC2" >&2
  exit 1
fi

MYSQL_DSN="$DB_USER:$DB_PASSWORD@tcp(127.0.0.1:$LOCAL_DB_PORT)/$DB_NAME?parseTime=true&charset=utf8mb4"
if ! curl -fsS "http://127.0.0.1:$API_PORT/api/health" >/dev/null 2>&1; then
  (cd "$ROOT_DIR/backend" && go build -o "$LOCAL_BINARY" ./cmd/server)
  (cd "$ROOT_DIR/backend" && MYSQL_DSN="$MYSQL_DSN" REDIS_ADDR=127.0.0.1:6379 PORT="$API_PORT" "$LOCAL_BINARY") &
  BACKEND_PID=$!
  for _ in {1..90}; do
    kill -0 "$BACKEND_PID" 2>/dev/null || { echo "Local backend failed to start" >&2; exit 1; }
    if curl -fsS "http://127.0.0.1:$API_PORT/api/health" >/dev/null 2>&1; then break; fi
    sleep 1
  done
  if ! curl -fsS "http://127.0.0.1:$API_PORT/api/health" >/dev/null 2>&1; then
    echo "Timed out waiting for the local backend" >&2
    exit 1
  fi
fi

if ! curl -fsS "http://127.0.0.1:$FRONTEND_PORT/" >/dev/null 2>&1; then
  (cd "$ROOT_DIR/frontend" && exec npm run dev -- --host 0.0.0.0 --port "$FRONTEND_PORT") &
  FRONTEND_PID=$!
fi

echo "Velnora local dev is connected to the EC2 database."
echo "Frontend: http://localhost:$FRONTEND_PORT"
echo "Keep this terminal open while using the app; Ctrl+C stops services and the tunnel."
wait
