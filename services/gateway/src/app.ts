import express, { type Express } from "express";
import type { GatewayContainer } from "./container.js";
import { applySecurity } from "./http/security.js";
import { requestIdMiddleware } from "./http/request-id.js";
import { expressErrorHandler } from "./http/error-handler.js";
import { notFoundHandler } from "./http/not-found.js";
import { mountGatewayRoutes } from "./routes/index.js";

export function createGatewayApp(container: GatewayContainer): Express {
  const app = express();
  applySecurity(app, container.env.CORS_ORIGIN);
  app.use(requestIdMiddleware);

  const api = express.Router();
  mountGatewayRoutes(api, container);
  app.use("/api/v1", api);

  app.use(notFoundHandler);
  app.use(expressErrorHandler);
  return app;
}
