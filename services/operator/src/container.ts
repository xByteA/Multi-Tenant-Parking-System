import { Pool } from "pg";
import { createLogger } from "@parking/logger";
import type { Logger } from "pino";
import { loadOperatorEnv, type OperatorEnv } from "./config/env.js";
import { OperatorsService } from "./domain/operators.service.js";
import { PgOperatorsRepository } from "./infra/pg-operators.repository.js";
import { createOperatorHandler } from "./grpc/operator.handler.js";
import type { OperatorServiceImplementation } from "@parking/proto-gen";

export interface OperatorContainer {
  readonly env: OperatorEnv;
  readonly pool: Pool;
  readonly logger: Logger;
  readonly handler: OperatorServiceImplementation;
  readonly close: () => Promise<void>;
}

export function createOperatorContainer(): OperatorContainer {
  const env = loadOperatorEnv();
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });
  const logger = createLogger(env.SERVICE_NAME, {
    level: env.LOG_LEVEL,
  });
  const repository = new PgOperatorsRepository(pool);
  const service = new OperatorsService(repository);
  const handler = createOperatorHandler(service);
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
