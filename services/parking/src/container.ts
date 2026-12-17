import { Pool } from "pg";
import { createLogger } from "@parking/logger";
import type { Logger } from "pino";
import { loadParkingEnv, type ParkingEnv } from "./config/env.js";
import { ParkingService } from "./domain/parking.service.js";
import { PgParkingRepository } from "./infra/pg-parking.repository.js";
import { createParkingHandler } from "./grpc/parking.handler.js";
import type { ParkingServiceImplementation } from "@parking/proto-gen";

export interface ParkingContainer {
  readonly env: ParkingEnv;
  readonly pool: Pool;
  readonly logger: Logger;
  readonly handler: ParkingServiceImplementation;
  readonly close: () => Promise<void>;
}

export function createParkingContainer(): ParkingContainer {
  const env = loadParkingEnv();
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });
  const logger = createLogger(env.SERVICE_NAME, {
    level: env.LOG_LEVEL,
  });
  const repository = new PgParkingRepository(pool);
  const service = new ParkingService(repository);
  const handler = createParkingHandler(service);
  return {
    env,
    pool,
    logger,
    handler,
    close: async (): Promise<void> => {
      await pool.end();
    },
  };
}
