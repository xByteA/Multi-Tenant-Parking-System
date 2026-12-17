import { Router, type NextFunction, type Response } from "express";
import type { GatewayContainer } from "../container.js";
import { createRequireAuth } from "../http/auth.js";
import type { GatewayRequest } from "../http/types.js";
import { createOperatorAdminOverviewRoutes } from "./operator-admin-overview.routes.js";
import { createOperatorAdminParkingRoutes } from "./operator-admin-parking.routes.js";
import { createOperatorAdminSettingsRoutes } from "./operator-admin-settings.routes.js";

export function createOperatorAdminRoutes(
  container: GatewayContainer,
  resolveOperator: ReturnType<
    GatewayContainer["tenant"]["createResolveOperator"]
  >,
): Router {
  const router = Router({ mergeParams: true });
  const requireAuth = createRequireAuth(container.env.JWT_PUBLIC_KEY);
  const requireActive = (
    request: GatewayRequest,
    response: Response,
    next: NextFunction,
  ): void => container.tenant.requireActiveOperator(request, response, next);

  router.use(requireAuth, resolveOperator, requireActive);
  router.use(createOperatorAdminSettingsRoutes(container));
  router.use(createOperatorAdminParkingRoutes(container));
  router.use(createOperatorAdminOverviewRoutes(container));
  return router;
}
