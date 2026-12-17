import type { Router } from "express";
import { createHealthRoutes } from "./health.routes.js";
import type { HealthClient } from "../clients/health.client.js";
import type { GatewayContainer } from "../container.js";
import { createPublicRoutes } from "./public.routes.js";
import { createAuthRoutes } from "./auth.routes.js";
import { createReservationRoutes } from "./reservation.routes.js";
import { createOperatorRoutes } from "./operator.routes.js";

export function mountFoundationRoutes(
  router: Router,
  healthClient: HealthClient,
): void {
  router.use("/health", createHealthRoutes(healthClient));
}

export function mountGatewayRoutes(
  router: Router,
  container: GatewayContainer,
): void {
  mountFoundationRoutes(router, container.health);
  router.use(createPublicRoutes(container));
  router.use("/auth", createAuthRoutes(container));
  router.use(createReservationRoutes(container));
  router.use(createOperatorRoutes(container));
}
