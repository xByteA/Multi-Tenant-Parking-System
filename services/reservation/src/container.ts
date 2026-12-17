import { Pool } from "pg";
import { createLogger } from "@parking/logger";
import type { Logger } from "pino";
import { loadReservationEnv, type ReservationEnv } from "./config/env.js";
import { ReservationsService } from "./domain/reservations.service.js";
import { PgReservationsRepository } from "./infra/pg-reservations.repository.js";
import { GrpcSlotCatalogClient } from "./infra/grpc-slot-catalog.client.js";
import { GrpcOperatorSettingsClient } from "./infra/grpc-operator-settings.client.js";
import { createReservationHandler } from "./grpc/reservation.handler.js";
import type { ReservationServiceImplementation } from "@parking/proto-gen";

export interface ReservationContainer {
  readonly env: ReservationEnv;
  readonly pool: Pool;
  readonly logger: Logger;
  readonly handler: ReservationServiceImplementation;
  readonly service: ReservationsService;
  readonly close: () => Promise<void>;
}

export function createReservationContainer(): ReservationContainer {
  const env = loadReservationEnv();
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });
  const logger = createLogger(env.SERVICE_NAME, {
    level: env.LOG_LEVEL,
  });
  const repository = new PgReservationsRepository(pool);
  const slots = new GrpcSlotCatalogClient(env.PARKING_ADDR);
  const operators = new GrpcOperatorSettingsClient(env.OPERATOR_ADDR);
  const service = new ReservationsService(repository, slots, operators);
  const handler = createReservationHandler(service);
  return {
    env,
    pool,
    logger,
    handler,
    service,
    close: async (): Promise<void> => {
      await pool.end();
    },
  };
}
