import { Pool } from "pg";
import { createLogger } from "@parking/logger";
import type { Logger } from "pino";
import { loadIdentityEnv, type IdentityEnv } from "./config/env.js";
import { AuthService } from "./domain/auth.service.js";
import { PgUsersRepository } from "./infra/pg-users.repository.js";
import { BcryptPasswordHasher } from "./infra/bcrypt-password-hasher.js";
import { Rs256TokenSigner } from "./infra/rs256-token-signer.js";
import { createIdentityHandler } from "./grpc/identity.handler.js";
import type { IdentityServiceImplementation } from "@parking/proto-gen";

export interface IdentityContainer {
  readonly env: IdentityEnv;
  readonly pool: Pool;
  readonly logger: Logger;
  readonly handler: IdentityServiceImplementation;
  readonly close: () => Promise<void>;
}

export function createIdentityContainer(): IdentityContainer {
  const env = loadIdentityEnv();
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });
  const logger = createLogger(env.SERVICE_NAME, {
    level: env.LOG_LEVEL,
  });
  const repository = new PgUsersRepository(pool);
  const hasher = new BcryptPasswordHasher();
  const signer = new Rs256TokenSigner(
    env.JWT_PRIVATE_KEY,
    env.JWT_EXPIRES_IN,
  );
  const service = new AuthService(repository, hasher, signer);
  const handler = createIdentityHandler(service);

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
