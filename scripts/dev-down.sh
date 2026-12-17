#!/usr/bin/env sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
STATE_DIR="$ROOT_DIR/scripts/.dev"
DB_CONTAINER="parking-platform-dev-postgres"

stop_service() {
  service=$1
  pid_file="$STATE_DIR/$service.pid"
  pid=""
  if [ -f "$pid_file" ]; then
    pid=$(cat "$pid_file")
    case "$pid" in
      ''|*[!0-9]*) printf 'Invalid PID file: %s\n' "$pid_file" >&2; exit 1 ;;
    esac
  fi
  if [ -z "$pid" ] || ! process_running "$pid"; then
    pid=$(service_pid_from_log "$service" || true)
  fi
  if [ -n "$pid" ] && process_running "$pid"; then
    stop_process "$pid"
  fi
  rm -f "$pid_file"
}

process_running() {
  pid=$1
  case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*)
      powershell.exe -NoProfile -NonInteractive -Command \
        "if (Get-Process -Id $pid -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }" \
        >/dev/null 2>&1
      ;;
    *)
      kill -0 "$pid" 2>/dev/null
      ;;
  esac
}

stop_process() {
  pid=$1
  case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*)
      powershell.exe -NoProfile -NonInteractive -Command \
        "Stop-Process -Id $pid -ErrorAction SilentlyContinue"
      ;;
    *)
      kill -TERM "$pid"
      ;;
  esac
}

service_pid_from_log() {
  service=$1
  node -e 'const fs=require("node:fs"); const [file,name]=process.argv.slice(1); const line=fs.readFileSync(file,"utf8").trim().split(/\r?\n/).reverse().find((item)=>item.includes(`"name":"${name}"`)&&item.includes("started")); if(!line) process.exitCode=1; else process.stdout.write(String(JSON.parse(line).pid));' \
    "$STATE_DIR/$service.log" "$service" 2>/dev/null
}

for service in gateway reservation parking operator identity; do
  stop_service "$service"
done

if command -v docker >/dev/null 2>&1 &&
    docker container inspect "$DB_CONTAINER" >/dev/null 2>&1; then
  running=$(docker inspect -f '{{.State.Running}}' "$DB_CONTAINER")
  if [ "$running" = "true" ]; then
    docker stop "$DB_CONTAINER" >/dev/null
  fi
fi

printf 'Local services stopped. Postgres data and logs are preserved.\n'
