# Smart Parking Platform: Multi-Operator Microservices Spec (gRPC)

> Audience: GitHub Copilot and developers. Follow this spec literally. When something is unspecified, choose the **simplest** option that respects §4 and §5. This replaces the v1 modular-monolith spec. Tip: copy §4 and §5 into `.github/copilot-instructions.md` so Copilot applies them to every suggestion.

---

## 1. Goal and Scope

A production-grade but deliberately simple **multi-tenant platform**. Any parking stakeholder (company, garage owner, mall, municipality unit) creates and runs **its own parking system** in its Egyptian governorate (Cairo, Giza, Alexandria and the rest). Drivers register once and can use any operator's parking.

| Actor | Can do |
| --- | --- |
| Driver | Register, log in, browse operators by governorate, see lot slots (free / occupied / disabled), reserve one slot per operator, release it |
| Operator owner / manager | Create an operator, configure lots, zones, slots, branding and settings, add members, see occupancy |
| Platform admin | Suspend or re-activate an operator |

Course requirements still apply: Dockerfiles, Docker Compose (containers, volumes, network, env vars), Kubernetes on Docker Desktop.

**Out of scope:** payments (leave an extension point for Fawry / Paymob), WebSockets, email/SMS, message brokers, service mesh, sensor/hardware integration, database-per-operator.

---

## 2. Key Decisions

| Topic | Decision |
| --- | --- |
| Style | 5 backend services + React frontend. Internal calls use **gRPC**. REST/JSON exists only at the gateway edge |
| Tenancy | Shared schema, `operator_id` on every tenant-owned row, enforced in every repository (§8.1) |
| Data | **Database per service**. No cross-database queries or foreign keys |
| Consistency | Occupancy is owned **only** by `reservation-service`, so no distributed transactions or sagas are needed |
| Contracts | Protobuf in `/proto`, `buf` lint and breaking-change check |
| Localization | Arabic + English (RTL), timezone `Africa/Cairo` (stored as UTC), phones `+20`, currency EGP (future) |

---

## 3. Tech Stack

| Layer | Choice |
| --- | --- |
| Runtime | Node.js 22 LTS, TypeScript (strict), npm workspaces monorepo |
| Internal RPC | gRPC with `nice-grpc` + `ts-proto`; `buf` for codegen, lint, breaking checks |
| Gateway | Express 5 (REST edge only), `zod`, `helmet`, `cors`, `express-rate-limit` |
| Database | PostgreSQL 16, `pg` (no ORM), `node-pg-migrate` |
| Auth | JWT RS256 (1h) + `bcryptjs` |
| Logging | `pino` |
| Tests | `vitest`, `supertest` |
| Frontend | React + Vite + TypeScript, `react-router`, `react-i18next`, `fetch` wrapper. Served by nginx |
| Containers | Docker multi-stage, Docker Compose, Kubernetes (Docker Desktop) |

---

## 4. Architecture

### 4.1 Services

| Service | Responsibility | Owns (database) | Calls |
| --- | --- | --- | --- |
| `gateway` | REST to gRPC, JWT verification, tenant (slug) resolution, admin authorization, response composition | none | identity, operator, parking, reservation |
| `identity` | Users, login, JWT signing | `identity` | none |
| `operator` | Operators (tenants), governorates, settings, members | `operator` | none |
| `parking` | Catalog: lots, zones, slots | `parking` | none |
| `reservation` | Reservations, occupancy, expiry job | `reservation` | parking (`GetSlot`), operator (`GetOperator`) |

Direction: gateway → all services; reservation → parking, operator. No cycles.

### 4.2 Service rules (enforced in code review)

1. A service never imports another service's code. Shared code is only generated proto stubs and `libs/*`.
2. A service never connects to another service's database. Each service has its own DB user that can access only its own database.
3. Calls to other services go through a **port interface** defined in the caller (for example `SlotCatalogPort`), implemented by a gRPC client class in `infra/`. Business code never imports gRPC.
4. `libs/` contains only technical code (grpc-kit, logger, config helpers, errors). No business logic.
5. Only the gateway is reachable from outside. Services are internal.

### 4.3 Folder structure

```
parking-platform/
├── SPEC.md
├── docker-compose.yml
├── .env.example
├── proto/
│   ├── buf.yaml
│   ├── buf.gen.yaml
│   └── parking/v1/ identity.proto operator.proto parking.proto reservation.proto
├── libs/                         # technical code only
│   ├── grpc-kit/                 # server bootstrap, client factory, metadata, error mapping, health
│   ├── logger/
│   └── config/                   # zod env helper
├── services/
│   ├── gateway/                  # src/ main.ts app.ts container.ts config/ http/ clients/ routes/
│   ├── identity/
│   ├── operator/
│   ├── parking/
│   └── reservation/
│       ├── Dockerfile
│       ├── migrations/
│       └── src/
│           ├── main.ts           # starts gRPC server, expiry job, graceful shutdown
│           ├── container.ts      # composition root (only place that calls new on concrete classes)
│           ├── config/env.ts
│           ├── grpc/             # reservation.handler.ts
│           ├── domain/           # reservation.types.ts, reservations.service.ts, ports.ts
│           └── infra/            # pg-reservations.repository.ts, grpc-slot-catalog.client.ts, grpc-operator.client.ts
├── frontend/                     # Dockerfile, nginx.conf, src/
└── k8s/
```

Every service uses the same internal layout (`grpc/`, `domain/`, `infra/`).

### 4.4 Layers inside every service

`gRPC handler → Service (use cases) → Repository interface → Postgres impl`, plus `Port interface → gRPC client` for other services.

- **Handler**: validates input (zod), calls the service, maps `AppError` to a gRPC status. No business rules.
- **Service**: business rules only. Depends on interfaces. No `pg`, no gRPC imports.
- **Repository**: SQL only. Returns domain objects, never raw rows.
- Composition in one `container.ts` per service (manual dependency injection, no DI framework).

---

## 5. Coding Rules (SOLID and simplicity)

| Principle | How it applies |
| --- | --- |
| **S**ingle Responsibility | Handler = transport, Service = rules, Repository = SQL, `TokenService` = JWT only |
| **O**pen/Closed | New behavior = new class. A new payment or token strategy is a new implementation, not an edit |
| **L**iskov | Every repository and port has a real implementation and an in-memory fake for tests, interchangeable |
| **I**nterface Segregation | Small ports: `SlotCatalogPort { getSlot }`, `OperatorSettingsPort { getOperator }` |
| **D**ependency Inversion | Services receive interfaces through constructors. Only `container.ts` creates concrete classes |

- Strict TS: no `any`, no non-null `!`, explicit return types on exported functions.
- Functions ≤ 30 lines, files ≤ 200 lines. Early returns over nesting.
- No ORM, decorators, DI framework, or generic `BaseRepository` / `BaseService`.
- Comments explain only the *why*. Never `console.log`; use the logger.
- Naming: `kebab-case` files, `PascalCase` types, `camelCase` variables, `snake_case` DB columns and proto fields (map in the repository).
- Never read `process.env` outside `config/env.ts`. Async/await only.
- Errors: `AppError(status, code, message)` with subclasses `NotFoundError` (404), `ConflictError` (409), `UnauthorizedError` (401), `ForbiddenError` (403), `ValidationError` (400). Services throw them; the handler maps them (§6.2).

---

## 6. gRPC Contracts

### 6.1 Conventions

- Package `parking.v1`, one file per service. Every file starts with `syntax = proto3`, `package parking.v1;` and imports `google/protobuf/timestamp.proto` only where it uses it.
- `buf lint` (STANDARD rules) and `buf breaking` must pass in CI. Never reuse or renumber a field. Enum values are prefixed with the enum name.
- **Every tenant-owned request has `string operator_id = 1;`.** The gateway fills it from the resolved operator, never from client input. Users are sent as `user_id` taken from the verified JWT.
- Metadata: `x-request-id` on every call (gateway creates it, services propagate it).
- Client deadline default **3 s**. Retry only idempotent reads, once, on `UNAVAILABLE`. Never retry writes.
- Every service exposes the standard `grpc.health.v1.Health` service. Reflection only when `NODE_ENV != production`.
- Services listen on `GRPC_PORT` (default 50051) and are not published outside the internal network.

### 6.2 Error mapping

| AppError | gRPC status | HTTP at gateway |
| --- | --- | --- |
| `ValidationError` | `INVALID_ARGUMENT` | 400 |
| `UnauthorizedError` | `UNAUTHENTICATED` | 401 |
| `ForbiddenError` | `PERMISSION_DENIED` | 403 |
| `NotFoundError` | `NOT_FOUND` | 404 |
| `ConflictError` (unique violation) | `ALREADY_EXISTS` | 409 |
| `ConflictError` (wrong state, e.g. already released) | `FAILED_PRECONDITION` | 409 |
| dependency down | `UNAVAILABLE` | 503 |
| deadline hit | `DEADLINE_EXCEEDED` | 504 |
| unknown | `INTERNAL` | 500 |

The app error `code` string travels in trailing metadata `error-code`. The gateway always answers `{ "error": { "code": string, "message": string } }` and never leaks stack traces.

### 6.3 `identity.proto`

```proto
service IdentityService {
  rpc Register(RegisterRequest) returns (AuthResponse);
  rpc Login(LoginRequest) returns (AuthResponse);
  rpc GetUser(GetUserRequest) returns (User);
  rpc FindUserByEmail(FindUserByEmailRequest) returns (User);
}
enum PlatformRole { PLATFORM_ROLE_UNSPECIFIED = 0; PLATFORM_ROLE_USER = 1; PLATFORM_ROLE_ADMIN = 2; }
message User { string id = 1; string full_name = 2; string email = 3; string phone = 4; PlatformRole role = 5; }
message RegisterRequest { string full_name = 1; string email = 2; string phone = 3; string password = 4; }
message LoginRequest { string email = 1; string password = 2; }
message AuthResponse { User user = 1; string token = 2; }
message GetUserRequest { string id = 1; }
message FindUserByEmailRequest { string email = 1; }
```

### 6.4 `operator.proto`

```proto
service OperatorService {
  rpc ListGovernorates(ListGovernoratesRequest) returns (ListGovernoratesResponse);
  rpc CreateOperator(CreateOperatorRequest) returns (Operator);   // also inserts the OWNER member, one DB transaction
  rpc GetOperatorBySlug(GetOperatorBySlugRequest) returns (Operator);
  rpc GetOperator(GetOperatorRequest) returns (Operator);
  rpc ListOperators(ListOperatorsRequest) returns (ListOperatorsResponse);  // optional governorate_code filter
  rpc UpdateOperator(UpdateOperatorRequest) returns (Operator);
  rpc SetOperatorStatus(SetOperatorStatusRequest) returns (Operator);
  rpc GetMembership(GetMembershipRequest) returns (Membership);   // NOT_FOUND if not a member
  rpc AddMember(AddMemberRequest) returns (Membership);
}
enum OperatorStatus { OPERATOR_STATUS_UNSPECIFIED = 0; OPERATOR_STATUS_ACTIVE = 1; OPERATOR_STATUS_SUSPENDED = 2; }
enum MemberRole { MEMBER_ROLE_UNSPECIFIED = 0; MEMBER_ROLE_OWNER = 1; MEMBER_ROLE_MANAGER = 2; }
message Governorate { string code = 1; string name_en = 2; string name_ar = 3; }
message Operator {
  string id = 1; string slug = 2; string name_ar = 3; string name_en = 4; string governorate_code = 5;
  string contact_phone = 6; string brand_color = 7; string logo_url = 8; string default_language = 9;
  int32 max_reservation_minutes = 10;   // 0 = no limit
  OperatorStatus status = 11;
}
message Membership { string operator_id = 1; string user_id = 2; MemberRole role = 3; }
message CreateOperatorRequest { string owner_user_id = 1; string slug = 2; string name_ar = 3; string name_en = 4; string governorate_code = 5; string contact_phone = 6; }
message UpdateOperatorRequest { string operator_id = 1; string name_ar = 2; string name_en = 3; string contact_phone = 4; string brand_color = 5; string logo_url = 6; string default_language = 7; int32 max_reservation_minutes = 8; }
message SetOperatorStatusRequest { string operator_id = 1; OperatorStatus status = 2; }
message GetMembershipRequest { string operator_id = 1; string user_id = 2; }
message AddMemberRequest { string operator_id = 1; string user_id = 2; MemberRole role = 3; }
message GetOperatorRequest { string operator_id = 1; }
message GetOperatorBySlugRequest { string slug = 1; }
message ListOperatorsRequest { string governorate_code = 1; }
message ListOperatorsResponse { repeated Operator operators = 1; }
message ListGovernoratesRequest {}
message ListGovernoratesResponse { repeated Governorate governorates = 1; }
```

### 6.5 `parking.proto`

```proto
service ParkingService {
  rpc CreateLot(CreateLotRequest) returns (Lot);
  rpc ListLots(ListLotsRequest) returns (ListLotsResponse);
  rpc GetLot(GetLotRequest) returns (Lot);
  rpc CreateZone(CreateZoneRequest) returns (Zone);
  rpc ListZones(ListZonesRequest) returns (ListZonesResponse);
  rpc CreateSlots(CreateSlotsRequest) returns (CreateSlotsResponse);  // codes continue the zone sequence: A-01, A-02, ...
  rpc ListSlots(ListSlotsRequest) returns (ListSlotsResponse);
  rpc GetSlot(GetSlotRequest) returns (Slot);
  rpc SetSlotEnabled(SetSlotEnabledRequest) returns (Slot);
}
enum LotStatus { LOT_STATUS_UNSPECIFIED = 0; LOT_STATUS_ACTIVE = 1; LOT_STATUS_CLOSED = 2; }
message Lot { string id = 1; string operator_id = 2; string name_ar = 3; string name_en = 4; string address = 5; string city = 6; double latitude = 7; double longitude = 8; LotStatus status = 9; }
message Zone { string id = 1; string operator_id = 2; string lot_id = 3; string code = 4; }
message Slot { string id = 1; string operator_id = 2; string lot_id = 3; string zone_id = 4; string code = 5; bool enabled = 6; }
message CreateLotRequest { string operator_id = 1; string name_ar = 2; string name_en = 3; string address = 4; string city = 5; double latitude = 6; double longitude = 7; }
message CreateZoneRequest { string operator_id = 1; string lot_id = 2; string code = 3; }
message CreateSlotsRequest { string operator_id = 1; string zone_id = 2; int32 count = 3; }   // 1..200
message SetSlotEnabledRequest { string operator_id = 1; string slot_id = 2; bool enabled = 3; }
message ListSlotsRequest { string operator_id = 1; string lot_id = 2; }
message GetSlotRequest { string operator_id = 1; string slot_id = 2; }
message GetLotRequest { string operator_id = 1; string lot_id = 2; }
message ListLotsRequest { string operator_id = 1; }
message ListZonesRequest { string operator_id = 1; string lot_id = 2; }
message ListLotsResponse { repeated Lot lots = 1; }
message ListZonesResponse { repeated Zone zones = 1; }
message CreateSlotsResponse { repeated Slot slots = 1; }
message ListSlotsResponse { repeated Slot slots = 1; }
```

### 6.6 `reservation.proto`

```proto
service ReservationService {
  rpc Reserve(ReserveRequest) returns (Reservation);
  rpc Release(ReleaseRequest) returns (Reservation);
  rpc GetActiveReservation(GetActiveReservationRequest) returns (GetActiveReservationResponse);
  rpc ListOccupiedSlots(ListOccupiedSlotsRequest) returns (ListOccupiedSlotsResponse);
}
message Reservation {
  string id = 1; string operator_id = 2; string lot_id = 3; string slot_id = 4; string slot_code = 5;
  string user_id = 6; string vehicle_plate = 7;
  google.protobuf.Timestamp reserved_at = 8; google.protobuf.Timestamp expires_at = 9; google.protobuf.Timestamp released_at = 10;
}
message ReserveRequest { string operator_id = 1; string user_id = 2; string lot_id = 3; string slot_id = 4; string vehicle_plate = 5; }
message ReleaseRequest { string operator_id = 1; string user_id = 2; string reservation_id = 3; }
message GetActiveReservationRequest { string operator_id = 1; string user_id = 2; }
message GetActiveReservationResponse { Reservation reservation = 1; }   // unset = none
message ListOccupiedSlotsRequest { string operator_id = 1; string lot_id = 2; }
message OccupiedSlot { string slot_id = 1; string user_id = 2; }
message ListOccupiedSlotsResponse { repeated OccupiedSlot slots = 1; }
```

---

## 7. Data Model (database per service)

UUID ids (`gen_random_uuid()`), `timestamptz` in UTC, enum-like values are `text` + `CHECK`. Migrations only, in `services/<svc>/migrations/`, with `-- Up Migration` and `-- Down Migration` sections. Never edit a merged migration. IDs from other services (`operator_id`, `user_id`, `slot_id`) are plain `uuid` columns with **no foreign key**. Integrity is enforced by service calls at write time.

### 7.1 `identity` database

| Table | Columns and constraints |
| --- | --- |
| `users` | `id` PK, `full_name` (2..100), `email` UNIQUE (lowercased, trimmed by the service), `phone` nullable `CHECK (phone ~ '^[+]20[0-9]{10}$')`, `password_hash`, `role` (`USER` default, `PLATFORM_ADMIN`), `created_at` |

### 7.2 `operator` database

| Table | Columns and constraints |
| --- | --- |
| `governorates` | `code` PK (ISO 3166-2:EG such as `EG-C` Cairo, `EG-GZ` Giza, `EG-ALX` Alexandria), `name_en`, `name_ar`. Seed all 27 governorates in a migration |
| `operators` | `id` PK, `slug` UNIQUE `CHECK (slug ~ '^[a-z0-9-]{3,40}$')`, `name_ar`, `name_en`, `governorate_code` FK, `contact_phone`, `brand_color` default `#2563EB`, `logo_url`, `default_language` (`ar` default, `en`), `max_reservation_minutes` int default 0 `CHECK (>= 0)`, `status` (`ACTIVE` default, `SUSPENDED`), `created_at` |
| `operator_members` | PK (`operator_id` FK, `user_id`), `role` (`OWNER`, `MANAGER`), `created_at` |

### 7.3 `parking` database

| Table | Columns and constraints |
| --- | --- |
| `parking_lots` | `id` PK, `operator_id`, `name_ar`, `name_en`, `address`, `city`, `latitude`/`longitude` nullable numeric, `status` (`ACTIVE` default, `CLOSED`), `created_at`. Index `(operator_id)` |
| `parking_zones` | `id` PK, `operator_id`, `lot_id` FK, `code`. `UNIQUE (lot_id, code)` |
| `parking_slots` | `id` PK, `operator_id`, `lot_id` FK, `zone_id` FK, `code`, `enabled` bool default true. `UNIQUE (lot_id, code)`. Index `(operator_id, lot_id)` |

This is a static catalog. It does **not** store occupancy.

### 7.4 `reservation` database

```sql
-- Up Migration
CREATE TABLE reservations (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id    uuid        NOT NULL,
  lot_id         uuid        NOT NULL,
  slot_id        uuid        NOT NULL,
  slot_code      text        NOT NULL,   -- snapshot from the catalog, avoids a cross-service join
  user_id        uuid        NOT NULL,
  vehicle_plate  text        CHECK (char_length(vehicle_plate) <= 20),
  reserved_at    timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz,
  released_at    timestamptz,
  release_reason text        CHECK (release_reason IN ('USER', 'EXPIRED')),
  CONSTRAINT chk_release_after_reserve CHECK (released_at IS NULL OR released_at >= reserved_at)
);
CREATE UNIQUE INDEX uq_active_reservation_per_slot ON reservations (slot_id) WHERE released_at IS NULL;
CREATE UNIQUE INDEX uq_active_reservation_per_user_operator ON reservations (operator_id, user_id) WHERE released_at IS NULL;
CREATE INDEX idx_reservations_lot_active ON reservations (operator_id, lot_id) WHERE released_at IS NULL;
CREATE INDEX idx_reservations_user_reserved_at ON reservations (user_id, reserved_at DESC);

-- Down Migration
DROP TABLE reservations;
```

Reservations are **never deleted**. Releasing sets `released_at`, so the table doubles as history.

**Invariants** (cover with integration tests): a slot has at most one active reservation; a user has at most one active reservation per operator; a slot is occupied **if and only if** an active reservation row exists for it.

Reference SQL (parameterized, map `snake_case` rows to `camelCase` objects):

```sql
INSERT INTO reservations (operator_id, lot_id, slot_id, slot_code, user_id, vehicle_plate, expires_at)
  VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *;
UPDATE reservations SET released_at = now(), release_reason = 'USER'
  WHERE id = $1 AND operator_id = $2 AND user_id = $3 AND released_at IS NULL RETURNING *;
UPDATE reservations SET released_at = now(), release_reason = 'EXPIRED'
  WHERE expires_at < now() AND released_at IS NULL;
SELECT slot_id, user_id FROM reservations WHERE operator_id = $1 AND lot_id = $2 AND released_at IS NULL;
SELECT * FROM reservations WHERE operator_id = $1 AND user_id = $2 AND released_at IS NULL;
```

When the release `UPDATE` returns 0 rows, run one `SELECT` to choose the error: missing → `NotFoundError`, other user's → `ForbiddenError`, already released → `ConflictError` (`FAILED_PRECONDITION`).

### 7.5 Postgres errors to translate (inside the repository)

| SQLSTATE and constraint | Map to |
| --- | --- |
| `23505` `users_email_key` | `ConflictError('Email already registered')` |
| `23505` `operators_slug_key` | `ConflictError('Operator slug already taken')` |
| `23505` `uq_active_reservation_per_slot` | `ConflictError('Slot is already occupied')` |
| `23505` `uq_active_reservation_per_user_operator` | `ConflictError('You already have an active reservation here')` |
| `23505` on `(lot_id, code)` | `ConflictError('Code already exists in this lot')` |
| `23503` | `NotFoundError` |
| `40P01` deadlock | retry once, then `INTERNAL` |

---

## 8. Business Rules and Flows

### 8.1 Tenancy (the rule that keeps operators decoupled)

1. Every tenant-owned table has `operator_id uuid NOT NULL`.
2. Every repository method takes `operatorId` as a **required** parameter. No query fetches or changes a tenant row by id alone: SQL always has `WHERE operator_id = $1 AND ...`.
3. The gateway resolves the operator from the URL slug (`GetOperatorBySlug`, cached 60 s) and rejects `SUSPENDED` operators with 403 for reserve and admin routes.
4. Codes are unique per lot, so `A-01` can exist in every lot of every operator.
5. Integration test: operator A can never read or change operator B's lots, slots or reservations.

Each operator controls its own setup: name (Arabic/English), governorate, branding color and logo, default language, any number of lots, zones and slots, and `max_reservation_minutes`.

### 8.2 Reserve flow

1. Gateway verifies the JWT, resolves the operator, then calls `reservation.Reserve(operator_id, user_id, lot_id, slot_id, vehicle_plate)`.
2. Reservation service calls `parking.GetSlot(operator_id, slot_id)` through `SlotCatalogPort`. The slot must exist in that lot, belong to that operator and be `enabled`. Otherwise `NOT_FOUND` or `FAILED_PRECONDITION`.
3. It calls `operator.GetOperator` through `OperatorSettingsPort` and computes `expires_at = now + max_reservation_minutes` (null when 0).
4. It inserts the reservation in **one local transaction**. Unique violations become `ALREADY_EXISTS` (§7.5). There is no read-then-write.
5. If `parking` or `operator` is unreachable, fail closed with `UNAVAILABLE` (HTTP 503). Never reserve without validation.

Because occupancy exists only in the reservation database, nothing needs rollback or compensation.

### 8.3 Release and expiry

- Release: the reservation must belong to the caller and still be active (`UPDATE` in §7.4).
- Expiry: `reservation-service` runs the `EXPIRED` update every `EXPIRY_JOB_INTERVAL_SECONDS` (default 60). It is one idempotent statement, so multiple replicas are safe.
- Disabling a slot that has an active reservation is allowed. The reservation continues until released.

### 8.4 Availability read (gateway composition)

`GET .../lots/{lotId}/slots` runs `parking.ListSlots` and `reservation.ListOccupiedSlots` in parallel and merges them:

- `!enabled` → `DISABLED`; slot id in the occupied list → `OCCUPIED`; else `AVAILABLE`.
- `isMine = true` when the occupied entry's `user_id` equals the caller. The gateway never exposes other users' ids.
- The response also returns counters `{ free, occupied, disabled, total }`.

### 8.5 Onboarding and authorization

- Any logged-in user can create an operator: `operator.CreateOperator(owner_user_id, ...)` inserts the operator and its `OWNER` membership in one transaction.
- `OWNER` can do everything for the operator, including settings and adding members. `MANAGER` can manage lots, zones and slots only.
- For every `/admin` route the gateway calls `operator.GetMembership(operator_id, user_id)` and checks the role before calling any other service.
- Adding a member: gateway calls `identity.FindUserByEmail`, then `operator.AddMember`.
- Only `PLATFORM_ROLE_ADMIN` can call the platform status route.

---

## 9. Gateway REST API

Base path `/api/v1`. JSON only. Auth header `Authorization: Bearer <jwt>`. Error shape always `{ "error": { "code", "message" } }`.

| Method | Path | Auth | Body | Success |
| --- | --- | --- | --- | --- |
| GET | `/governorates` | no | none | `200 { governorates }` |
| GET | `/operators?governorate=EG-C` | no | none | `200 { operators }` |
| GET | `/operators/{slug}` | no | none | `200 { operator }` |
| GET | `/operators/{slug}/lots` | no | none | `200 { lots }` |
| POST | `/auth/register` | no | `{ fullName, email, phone?, password }` | `201 { user, token }` |
| POST | `/auth/login` | no | `{ email, password }` | `200 { user, token }` |
| GET | `/auth/me` | yes | none | `200 { user }` |
| POST | `/operators` | yes | `{ slug, nameAr, nameEn, governorateCode, contactPhone? }` | `201 { operator }` |
| GET | `/operators/{slug}/lots/{lotId}/slots` | yes | none | `200 { slots, counters }` |
| POST | `/operators/{slug}/reservations` | yes | `{ lotId, slotId, vehiclePlate? }` | `201 { reservation }` |
| GET | `/operators/{slug}/reservations/me/active` | yes | none | `200 { reservation \| null }` |
| POST | `/operators/{slug}/reservations/{id}/release` | yes | none | `200 { reservation }` |
| PATCH | `/operators/{slug}/admin` | owner | settings fields | `200 { operator }` |
| POST | `/operators/{slug}/admin/members` | owner | `{ email, role }` | `201` |
| POST | `/operators/{slug}/admin/lots` | member | lot fields | `201 { lot }` |
| POST | `/operators/{slug}/admin/lots/{lotId}/zones` | member | `{ code }` | `201 { zone }` |
| POST | `/operators/{slug}/admin/zones/{zoneId}/slots` | member | `{ count }` | `201 { slots }` |
| PATCH | `/operators/{slug}/admin/slots/{slotId}` | member | `{ enabled }` | `200 { slot }` |
| GET | `/operators/{slug}/admin/overview` | member | none | `200` counters per lot |
| PATCH | `/platform/operators/{slug}/status` | platform admin | `{ status }` | `200 { operator }` |
| GET | `/health/live`, `/health/ready` | no | none | ready = all downstream gRPC health checks are `SERVING`, else 503 |

Types returned to clients:

```ts
type SlotStatus = 'AVAILABLE' | 'OCCUPIED' | 'DISABLED';
type Slot = { id: string; code: string; zoneId: string; status: SlotStatus; isMine: boolean };
type Reservation = { id: string; lotId: string; slotId: string; slotCode: string; vehiclePlate: string | null; reservedAt: string; expiresAt: string | null; releasedAt: string | null };
type User = { id: string; fullName: string; email: string; phone: string | null };   // never password_hash
```

Validation: email format, password 8–72 chars, `fullName` 2–100, phone `+20` plus 10 digits, slug `^[a-z0-9-]{3,40}$`, ids are UUIDs, `count` 1–200.

---

## 10. Authentication and Security

- Passwords: bcrypt cost 12. Login failure is always the generic "Invalid credentials".
- JWT: RS256, payload `{ sub, role }`, 1 h. `identity` holds the **private** key and signs. The gateway holds only the **public** key and verifies. Other services never see tokens.
- The gateway sets `user_id` and `operator_id` from the verified token and the resolved slug, never from the request body.
- `helmet`, CORS allow-list from `CORS_ORIGIN`, `express.json({ limit: '10kb' })`, rate limit on `/auth/*` (20 req / 15 min / IP).
- Parameterized SQL only. Secrets only from env, never committed. `.env` is git-ignored, `.env.example` is committed.
- Internal gRPC is plaintext inside the private network in dev. In Kubernetes add a `NetworkPolicy` so only the gateway can reach the services. mTLS is a future hardening step.

---

## 11. Configuration (zod-validated per service, crash on invalid)

| Variable | Used by | Notes |
| --- | --- | --- |
| `NODE_ENV`, `LOG_LEVEL`, `SERVICE_NAME` | all |  |
| `GRPC_PORT` | backend services | default 50051 |
| `DATABASE_URL` | identity, operator, parking, reservation | each service has its own user and database |
| `PORT` | gateway | default 3000 |
| `CORS_ORIGIN`, `JWT_PUBLIC_KEY` | gateway |  |
| `IDENTITY_ADDR`, `OPERATOR_ADDR`, `PARKING_ADDR`, `RESERVATION_ADDR` | gateway | for example `identity:50051` |
| `JWT_PRIVATE_KEY`, `JWT_EXPIRES_IN` | identity | secret |
| `PARKING_ADDR`, `OPERATOR_ADDR`, `EXPIRY_JOB_INTERVAL_SECONDS` | reservation |  |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, per-service DB passwords | postgres container |  |

---

## 12. Runtime Behavior

- Each service: start gRPC server, handle `SIGTERM`/`SIGINT` with graceful shutdown (stop accepting calls, finish in-flight, `pool.end()`).
- `pg.Pool` with `max: 5` per service plus connection and idle timeouts.
- pino JSON logs with `request_id` and `service` fields, redacting passwords, tokens and keys.
- Health: gRPC health service on every backend service, HTTP `/health/*` on the gateway.

---

## 13. Frontend (keep it small)

- Routes: `/` (pick governorate, then operator), `/o/:slug` (operator home with lots), `/o/:slug/lots/:lotId` (slot grid: green available, red occupied, gray disabled, blue yours, **Reserve** button, counters), `/o/:slug/me` (my reservation with **Release**), `/login`, `/register`, `/console/new` (create my parking system), `/o/:slug/console` (overview, lots, zones, add slots, enable/disable slot, settings, members).
- Per-operator branding: set `--brand` CSS variable from `brandColor`, show the operator's name and logo.
- i18n with `react-i18next`: Arabic and English, `dir=rtl` for Arabic, dates via `Intl.DateTimeFormat` with `timeZone: 'Africa/Cairo'`.
- One `api/client.ts` wrapper over `fetch` that adds the bearer token and normalizes errors to `{ code, message }`. Token in `localStorage`, auth context, `ProtectedRoute`.
- After reserve or release, re-fetch slots. No optimistic updates, no state library. Show loading, empty and error states on every page.
- nginx serves the SPA (`try_files $uri /index.html`) and proxies `/api/` to `gateway:3000`.
- Optional: isometric 3D lot view as a toggle over the grid. The grid stays the default.

---

## 14. Docker, Compose and Kubernetes

### 14.1 Dockerfiles

One multi-stage, non-root Dockerfile per service (`node:22-alpine`), built from the repo root so it can copy `proto/` and `libs/`. Frontend: Vite build, then `nginx:alpine`. Add `.dockerignore` (`node_modules`, `dist`, `.env`, `.git`).

### 14.2 docker-compose.yml

- Services: `db` (postgres:16-alpine), `migrate` (one-shot), `identity`, `operator`, `parking`, `reservation`, `gateway`, `frontend`.
- `db` uses an init script that creates the four databases and four users, each user limited to its own database.
- Networks: `edge` (frontend, gateway) and `internal` (gateway, services, db). Services are on `internal` only.
- Volume: named volume `pgdata` at `/var/lib/postgresql/data`.
- Env vars from `.env` (`env_file` / `${VAR}`). No secrets in the compose file.
- Healthchecks: `db` → `pg_isready`; services → `grpc_health_probe`; gateway → `GET /api/v1/health/ready`.
- `migrate` runs `npm run migrate:all` (four databases in sequence) after `db` is healthy; services use `depends_on: migrate: condition: service_completed_successfully`.
- Only `frontend` is published (`8080:80`). `restart: unless-stopped` everywhere except `migrate`.

### 14.3 Kubernetes (Docker Desktop)

Local images (`imagePullPolicy: IfNotPresent`, tags like `parking-gateway:1.0`).

| File | Contents |
| --- | --- |
| `namespace.yaml` | Namespace `parking` |
| `configmap.yaml` | Non-secret env (service addresses, `LOG_LEVEL`, `CORS_ORIGIN`) |
| `secret.yaml` | DB passwords and URLs, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY` |
| `postgres.yaml` | PVC 1Gi, StatefulSet (1 replica), Service `db`, init script ConfigMap |
| `migrate-job.yaml` | Job running `npm run migrate:all` |
| `identity.yaml`, `operator.yaml`, `parking.yaml`, `reservation.yaml` | Deployment (native `grpc` liveness/readiness probes, resource requests/limits) + **headless** Service |
| `gateway.yaml` | Deployment (2 replicas, HTTP probes) + ClusterIP Service |
| `frontend.yaml` | Deployment + Service type NodePort **30080** |
| `network-policy.yaml` | Only the gateway may reach the gRPC services; only services may reach `db` |

gRPC keeps one long connection, so a normal ClusterIP balances per connection, not per call. Use headless Services with `dns:///` addresses and the `round_robin` client policy (configured in `grpc-kit`), or keep backend services at 1 replica.

App is reachable at `http://localhost:30080`.

---

## 15. Testing

- **Unit**: services tested with in-memory fake repositories and fake ports. Cover: reserve free slot; reserve occupied slot (409); reserve with an existing active reservation (409); reserve disabled slot; reserve in another operator's lot (404); release own, someone else's (403), twice (409); expiry; duplicate email (409); duplicate slug (409); wrong password (401).
- **Contract**: `buf lint` and `buf breaking` in CI.
- **Integration** (real Postgres, real gRPC servers on random ports): register → create operator → create lot, zone, slots → list → reserve → release. **Concurrency**: 10 parallel reserves of one slot from different users → exactly one success, the rest `ALREADY_EXISTS`. 10 parallel releases of one reservation → exactly one success.
- **Tenancy**: two operators (one in Cairo, one in Alexandria) both have slot `A-01`. Neither can see or change the other's data.
- Frontend: a few component tests for the slot grid, auth guard and RTL switch.
- Scripts per service: `npm test`, `npm run test:integration`, `npm run lint`, `npm run build`.

---

## 16. Implementation Order (give Copilot one step at a time)

1. Monorepo scaffold, `proto/` with `buf`, codegen, `libs/grpc-kit` (server, client, metadata, error mapping, health), logger, config helper.
2. `identity` service (migrations, repository, service, handler) with unit tests.
3. `operator` service with the 27-governorate seed and unit tests.
4. `parking` service (catalog) with unit tests.
5. `reservation` service: reserve, release, active, occupied list, expiry job, concurrency test.
6. `gateway`: JWT verification, slug resolution, admin authorization, composition, error mapping, security middleware.
7. Per-service Dockerfiles, then Compose (init script, volume, networks, healthchecks, `migrate`).
8. Frontend pages, API client, i18n and RTL, operator branding, then Dockerfile and nginx.
9. Kubernetes manifests and verification on Docker Desktop.
10. README with run instructions, architecture diagram and service map.

---

## 17. Definition of Done

- [ ] `docker compose up --build` gives a working platform at `http://localhost:8080` from a clean checkout.
- [ ] `kubectl apply -f k8s/` gives it at `http://localhost:30080`.
- [ ] Two operators in different governorates run side by side with isolated data and their own branding.
- [ ] All unit, contract, integration, concurrency and tenancy tests pass.
- [ ] No `any`, no lint errors, no secrets in git.
- [ ] No service imports another service's code or touches another service's database.
- [ ] Data survives `docker compose down` and pod restarts (volume / PVC verified).
- [ ] README documents setup, env vars, API, proto contracts and the service map.
