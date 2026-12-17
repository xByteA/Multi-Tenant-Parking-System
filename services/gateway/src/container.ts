import { createLogger } from "@parking/logger";
import type { Logger } from "pino";
import { loadGatewayEnv, type GatewayEnv } from "./config/env.js";
import { IdentityClient } from "./clients/identity.client.js";
import { OperatorClient } from "./clients/operator.client.js";
import { ParkingClient } from "./clients/parking.client.js";
import { ReservationClient } from "./clients/reservation.client.js";
import { HealthClient } from "./clients/health.client.js";
import { TenantResolver } from "./http/tenant.js";

export interface GatewayContainer {
  readonly env: GatewayEnv;
  readonly logger: Logger;
  readonly identity: IdentityClient;
  readonly operator: OperatorClient;
  readonly parking: ParkingClient;
  readonly reservation: ReservationClient;
  readonly health: HealthClient;
  readonly tenant: TenantResolver;
}

export function createGatewayContainer(): GatewayContainer {
  const env = loadGatewayEnv();
  const logger = createLogger(env.SERVICE_NAME, {
    level: env.LOG_LEVEL,
  });
  const identity = new IdentityClient(env.IDENTITY_ADDR);
  const operator = new OperatorClient(env.OPERATOR_ADDR);
  const parking = new ParkingClient(env.PARKING_ADDR);
  const reservation = new ReservationClient(env.RESERVATION_ADDR);
  const health = new HealthClient([
    env.IDENTITY_ADDR,
    env.OPERATOR_ADDR,
    env.PARKING_ADDR,
    env.RESERVATION_ADDR,
  ]);
  const tenant = new TenantResolver(operator);
  return {
    env,
    logger,
    identity,
    operator,
    parking,
    reservation,
    health,
    tenant,
  };
}
