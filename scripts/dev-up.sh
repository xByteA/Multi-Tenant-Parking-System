#!/usr/bin/env sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
STATE_DIR="$ROOT_DIR/scripts/.dev"
STATE_FILE="$STATE_DIR/state.env"
DB_CONTAINER="parking-platform-dev-postgres"
DB_VOLUME="parking-platform-dev-pgdata"
DB_PORT=${PARKING_DEV_DB_PORT:-15432}

cd "$ROOT_DIR"
mkdir -p "$STATE_DIR"

for tool in docker npm node openssl; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    printf 'Required tool not found: %s\n' "$tool" >&2
    exit 1
  fi
done

assert_services_stopped() {
  for service in identity operator parking reservation gateway; do
    pid_file="$STATE_DIR/$service.pid"
    pid=""
    if [ -f "$pid_file" ]; then
      pid=$(cat "$pid_file")
      case "$pid" in
        ''|*[!0-9]*) printf 'Invalid PID file: %s\n' "$pid_file" >&2; exit 1 ;;
      esac
    fi
    log_pid=$(service_pid_from_log "$service" || true)
    if [ -n "$pid" ] && process_running "$pid" ||
        [ -n "$log_pid" ] && process_running "$log_pid"; then
      printf '%s is already running; run scripts/dev-down.sh first\n' \
        "$service" >&2
      exit 1
    fi
    rm -f "$pid_file"
  done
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

service_pid_from_log() {
  service=$1
  node -e 'const fs=require("node:fs"); const [file,name]=process.argv.slice(1); const line=fs.readFileSync(file,"utf8").trim().split(/\r?\n/).reverse().find((item)=>item.includes(`"name":"${name}"`)&&item.includes("started")); if(!line) process.exitCode=1; else process.stdout.write(String(JSON.parse(line).pid));' \
    "$STATE_DIR/$service.log" "$service" 2>/dev/null
}

load_or_create_state() {
  if [ ! -f "$STATE_FILE" ]; then
    if docker container inspect "$DB_CONTAINER" >/dev/null 2>&1; then
      printf 'Missing %s for existing database container; restore it before continuing\n' \
        "$STATE_FILE" >&2
      exit 1
    fi
    umask 077
    cat > "$STATE_FILE" <<EOF
DB_PORT=$DB_PORT
POSTGRES_ADMIN_PASSWORD=$(openssl rand -hex 24)
IDENTITY_PASSWORD=$(openssl rand -hex 24)
OPERATOR_PASSWORD=$(openssl rand -hex 24)
PARKING_PASSWORD=$(openssl rand -hex 24)
RESERVATION_PASSWORD=$(openssl rand -hex 24)
EOF
  fi
  . "$STATE_FILE"
}

ensure_dev_keys() {
  if [ ! -f scripts/keys/jwt-private.pem ] ||
      [ ! -f scripts/keys/jwt-public.pem ]; then
    sh scripts/gen-dev-keys.sh
  fi
  JWT_PRIVATE_KEY=$(cat scripts/keys/jwt-private.pem)
  JWT_PUBLIC_KEY=$(cat scripts/keys/jwt-public.pem)
  export JWT_PRIVATE_KEY JWT_PUBLIC_KEY
}

start_postgres() {
  if docker container inspect "$DB_CONTAINER" >/dev/null 2>&1; then
    running=$(docker inspect -f '{{.State.Running}}' "$DB_CONTAINER")
    if [ "$running" != "true" ]; then
      docker start "$DB_CONTAINER" >/dev/null
    fi
    return
  fi
  docker run -d \
    --rm \
    --name "$DB_CONTAINER" \
    --publish "127.0.0.1:$DB_PORT:5432" \
    --env POSTGRES_USER=postgres \
    --env "POSTGRES_PASSWORD=$POSTGRES_ADMIN_PASSWORD" \
    --volume "$DB_VOLUME:/var/lib/postgresql/data" \
    postgres:16-alpine >/dev/null
}

wait_for_postgres() {
  attempt=0
  while [ "$attempt" -lt 60 ]; do
    if docker exec "$DB_CONTAINER" pg_isready -U postgres -d postgres >/dev/null 2>&1; then
      return
    fi
    attempt=$((attempt + 1))
    sleep 1
  done
  printf 'Postgres did not become ready; inspect container %s\n' "$DB_CONTAINER" >&2
  exit 1
}

create_databases() {
  create_database identity "$IDENTITY_PASSWORD"
  create_database operator "$OPERATOR_PASSWORD"
  create_database parking "$PARKING_PASSWORD"
  create_database reservation "$RESERVATION_PASSWORD"
}

create_database() {
  database=$1
  password=$2
  docker exec -i "$DB_CONTAINER" psql \
    -v ON_ERROR_STOP=1 \
    -U postgres \
    -d postgres \
    --set=db_name="$database" \
    --set=db_password="$password" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'db_name', :'db_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'db_name') \gexec
SELECT format('CREATE DATABASE %I OWNER %I', :'db_name', :'db_name')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'db_name') \gexec
SQL
}

run_migrations() {
  run_migration identity "$IDENTITY_PASSWORD"
  run_migration operator "$OPERATOR_PASSWORD"
  run_migration parking "$PARKING_PASSWORD"
  run_migration reservation "$RESERVATION_PASSWORD"
}

run_migration() {
  service=$1
  password=$2
  DATABASE_URL="postgresql://$service:$password@127.0.0.1:$DB_PORT/$service" \
    npm run migrate:up --workspace "@parking/$service"
}

start_services() {
  start_service identity \
    "SERVICE_NAME=identity" "GRPC_PORT=50051" \
    "DATABASE_URL=postgresql://identity:$IDENTITY_PASSWORD@127.0.0.1:$DB_PORT/identity" \
    "JWT_PRIVATE_KEY=$JWT_PRIVATE_KEY" "JWT_EXPIRES_IN=1h"
  start_service operator \
    "SERVICE_NAME=operator" "GRPC_PORT=50052" \
    "DATABASE_URL=postgresql://operator:$OPERATOR_PASSWORD@127.0.0.1:$DB_PORT/operator"
  start_service parking \
    "SERVICE_NAME=parking" "GRPC_PORT=50053" \
    "DATABASE_URL=postgresql://parking:$PARKING_PASSWORD@127.0.0.1:$DB_PORT/parking"
  start_service reservation \
    "SERVICE_NAME=reservation" "GRPC_PORT=50054" \
    "DATABASE_URL=postgresql://reservation:$RESERVATION_PASSWORD@127.0.0.1:$DB_PORT/reservation" \
    "PARKING_ADDR=127.0.0.1:50053" "OPERATOR_ADDR=127.0.0.1:50052"
  start_service gateway \
    "SERVICE_NAME=gateway" "PORT=3000" "CORS_ORIGIN=http://localhost:3000" \
    "JWT_PUBLIC_KEY=$JWT_PUBLIC_KEY" \
    "IDENTITY_ADDR=127.0.0.1:50051" "OPERATOR_ADDR=127.0.0.1:50052" \
    "PARKING_ADDR=127.0.0.1:50053" "RESERVATION_ADDR=127.0.0.1:50054"
}

start_service() {
  service=$1
  shift
  log_file="$STATE_DIR/$service.log"
  nohup env NODE_ENV=development LOG_LEVEL=info "$@" \
    node "$ROOT_DIR/services/$service/dist/main.js" \
    > "$log_file" 2>&1 < /dev/null &
}

record_service_pids() {
  for service in identity operator parking reservation gateway; do
    pid=$(service_pid_from_log "$service")
    case "$pid" in
      ''|*[!0-9]*) printf 'Could not determine %s process ID\n' "$service" >&2; exit 1 ;;
    esac
    printf '%s\n' "$pid" > "$STATE_DIR/$service.pid"
  done
}

wait_for_gateway() {
  attempt=0
  while [ "$attempt" -lt 60 ]; do
    if node -e 'require("node:http").get("http://127.0.0.1:3000/api/v1/health/ready", (response) => { response.resume(); response.on("end", () => { process.exitCode = response.statusCode === 200 ? 0 : 1; }); }).on("error", () => { process.exitCode = 1; });'; then
      return
    fi
    attempt=$((attempt + 1))
    sleep 1
  done
  printf 'Gateway readiness timed out; recent service logs follow\n' >&2
  for service in identity operator parking reservation gateway; do
    printf '\n--- %s ---\n' "$service" >&2
    tail -n 40 "$STATE_DIR/$service.log" >&2 || true
  done
  exit 1
}

assert_services_stopped
load_or_create_state
ensure_dev_keys
npm run build
start_postgres
wait_for_postgres
create_databases
run_migrations
start_services
wait_for_gateway
record_service_pids

printf 'Parking platform is ready at http://localhost:3000/api/v1\n'
printf 'Service logs and PIDs: %s\n' "$STATE_DIR"
