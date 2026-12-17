# Parking Platform

## Local development

Requirements: Node.js 22, npm, Docker, OpenSSL, and a POSIX-compatible shell
(Bash, Git Bash, or WSL on Windows).

Start the local database and services from the repository root:

```sh
sh scripts/dev-up.sh
```

The script builds the workspaces, starts PostgreSQL 16 in Docker, creates one
database and role per backend service, generates ignored local JWT keys, runs
all service migrations, and starts the services. The gateway is at
`http://localhost:3000/api/v1`.

| Service | Local port |
| --- | ---: |
| Gateway (HTTP) | 3000 |
| Identity (gRPC) | 50051 |
| Operator (gRPC) | 50052 |
| Parking (gRPC) | 50053 |
| Reservation (gRPC) | 50054 |
| PostgreSQL | 15432 |

Service logs and PID files are stored under the ignored `scripts/.dev/`
directory. JWT key files are stored under the ignored `scripts/keys/` directory.
The PostgreSQL data uses the `parking-platform-dev-pgdata` Docker volume.

Run the end-to-end suite while the local services are running:

```sh
npm run test:e2e
```

The E2E suite creates test accounts and operators in the local databases.

Stop the services and database container with:

```sh
sh scripts/dev-down.sh
```

This preserves the PostgreSQL data and logs so `dev-up.sh` can reuse them.
To start over with an empty database, remove the named Docker volume explicitly.
