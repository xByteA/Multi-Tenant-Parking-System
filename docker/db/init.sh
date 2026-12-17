#!/bin/sh
set -eu

: "${POSTGRES_USER:?POSTGRES_USER is required}"
: "${POSTGRES_DB:?POSTGRES_DB is required}"
: "${IDENTITY_DB_PASSWORD:?IDENTITY_DB_PASSWORD is required}"
: "${OPERATOR_DB_PASSWORD:?OPERATOR_DB_PASSWORD is required}"
: "${PARKING_DB_PASSWORD:?PARKING_DB_PASSWORD is required}"
: "${RESERVATION_DB_PASSWORD:?RESERVATION_DB_PASSWORD is required}"

create_database_user() {
  database=$1
  password=$2

  psql \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" \
    --set ON_ERROR_STOP=1 \
    --set database_name="$database" \
    --set database_password="$password" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'database_name', :'database_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'database_name') \gexec
SELECT format('CREATE DATABASE %I OWNER %I', :'database_name', :'database_name')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'database_name') \gexec
SELECT format('REVOKE CONNECT, TEMPORARY ON DATABASE %I FROM PUBLIC', :'database_name') \gexec
SQL
}

revoke_public_access() {
  database=$1

  psql \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" \
    --set ON_ERROR_STOP=1 \
    --set database_name="$database" <<'SQL'
SELECT format('REVOKE CONNECT, TEMPORARY ON DATABASE %I FROM PUBLIC', :'database_name') \gexec
SQL
}

revoke_public_access "$POSTGRES_DB"
revoke_public_access template1
create_database_user identity "$IDENTITY_DB_PASSWORD"
create_database_user operator "$OPERATOR_DB_PASSWORD"
create_database_user parking "$PARKING_DB_PASSWORD"
create_database_user reservation "$RESERVATION_DB_PASSWORD"
