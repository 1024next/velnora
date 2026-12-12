#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="${TMPDIR:-/tmp}/velnora-dev-remote-$(id -u).pid"
SSH_KEY="$ROOT_DIR/dev-secrets/github.pem"
EC2_USER="ubuntu"
EC2_HOST="3.107.163.27"
LOCAL_DB_PORT="13306"
API_PORT="18080"
FRONTEND_PORT="17373"
ADMIN_PORT="17374"
BACKEND_PID=""
FRONTEND_PID=""
ADMIN_PID=""
TUNNEL_PID=""
LOCAL_BINARY="$(mktemp "${TMPDIR:-/tmp}/velnora-api.XXXXXX")"

stop_previous_instance() {
  [[ -s "$PID_FILE" ]] || return 0
  local old_pid old_command
  old_pid="$(cat "$PID_FILE" 2>/dev/null || true)"
  [[ "$old_pid" =~ ^[0-9]+$ ]] || return 0
  [[ "$old_pid" != "$$" ]] || return 0
  if kill -0 "$old_pid" 2>/dev/null; then
    old_command="$(ps -p "$old_pid" -o command= 2>/dev/null || true)"
    if [[ "$old_command" == *dev-remote.sh* ]]; then
      kill -TERM "$old_pid" 2>/dev/null || true
      for _ in {1..40}; do
        kill -0 "$old_pid" 2>/dev/null || break
        sleep 0.25
      done
    fi
  fi
  rm -f "$PID_FILE"
}

stop_port_listener() {
  local port="$1"
  local pid
  local pids
  pids="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
  [[ -n "$pids" ]] || return 0
  while IFS= read -r pid; do
    [[ "$pid" =~ ^[0-9]+$ ]] && kill -TERM "$pid" 2>/dev/null || true
  done <<< "$pids"
  for _ in {1..40}; do
    lsof -tiTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1 || return 0
    sleep 0.25
  done
  pids="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
  while IFS= read -r pid; do
    [[ "$pid" =~ ^[0-9]+$ ]] && kill -KILL "$pid" 2>/dev/null || true
  done <<< "$pids"
}

stop_previous_instance
umask 077
printf '%s\n' "$$" > "$PID_FILE"

stop_process_tree() {
  local pid="$1"
  local child
  [[ -n "$pid" ]] || return 0
  while IFS= read -r child; do
    [[ -n "$child" ]] && stop_process_tree "$child"
  done < <(pgrep -P "$pid" 2>/dev/null || true)
  kill "$pid" 2>/dev/null || true
}

cleanup() {
  trap - EXIT INT TERM
  stop_process_tree "$ADMIN_PID"
  stop_process_tree "$FRONTEND_PID"
  stop_process_tree "$BACKEND_PID"
  stop_process_tree "$TUNNEL_PID"
  [[ -z "$ADMIN_PID" ]] || wait "$ADMIN_PID" 2>/dev/null || true
  [[ -z "$FRONTEND_PID" ]] || wait "$FRONTEND_PID" 2>/dev/null || true
  [[ -z "$BACKEND_PID" ]] || wait "$BACKEND_PID" 2>/dev/null || true
  [[ -z "$TUNNEL_PID" ]] || wait "$TUNNEL_PID" 2>/dev/null || true
  if [[ -f "$PID_FILE" && "$(cat "$PID_FILE" 2>/dev/null || true)" == "$$" ]]; then
    rm -f "$PID_FILE"
  fi
  rm -f "$LOCAL_BINARY"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

if [[ ! -f "$SSH_KEY" ]]; then
  echo "Missing EC2 SSH key: $SSH_KEY" >&2
  exit 1
fi
chmod 600 "$SSH_KEY"
command -v ssh >/dev/null || { echo "OpenSSH is required" >&2; exit 1; }
command -v go >/dev/null || { echo "Go is required" >&2; exit 1; }
command -v npm >/dev/null || { echo "Node.js and npm are required" >&2; exit 1; }
command -v lsof >/dev/null || { echo "lsof is required" >&2; exit 1; }
stop_port_listener "$API_PORT"
stop_port_listener "$FRONTEND_PORT"
stop_port_listener "$ADMIN_PORT"
stop_port_listener "$LOCAL_DB_PORT"
for app_dir in frontend admin; do
  if [[ ! -d "$ROOT_DIR/$app_dir/node_modules" ]]; then
    (cd "$ROOT_DIR/$app_dir" && npm ci)
  fi
done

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

(cd "$ROOT_DIR/frontend" && exec npm run dev -- --host 0.0.0.0 --port "$FRONTEND_PORT") &
FRONTEND_PID=$!
(cd "$ROOT_DIR/admin" && exec npm run dev -- --host 0.0.0.0 --port "$ADMIN_PORT") &
ADMIN_PID=$!

wait_for_web_app() {
  local port="$1"
  local pid="$2"
  local name="$3"
  for _ in {1..30}; do
    if curl -fsS "http://127.0.0.1:$port/" >/dev/null 2>&1; then return 0; fi
    if [[ -n "$pid" ]] && ! kill -0 "$pid" 2>/dev/null; then
      echo "$name failed to start" >&2
      return 1
    fi
    sleep 1
  done
  echo "Timed out waiting for $name on port $port" >&2
  return 1
}

wait_for_web_app "$FRONTEND_PORT" "$FRONTEND_PID" "Storefront"
wait_for_web_app "$ADMIN_PORT" "$ADMIN_PID" "Admin"

echo "Velnora local dev is connected to the EC2 database."
echo "Storefront: http://localhost:$FRONTEND_PORT"
echo "Admin:     http://localhost:$ADMIN_PORT"
echo "Backend:   http://localhost:$API_PORT"
echo "Keep this terminal open while using the app; Ctrl+C stops services and the tunnel."
wait
