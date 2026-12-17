import { Router } from "express";
import type { HealthClient } from "../clients/health.client.js";
import { createHealthHandler } from "../http/health.js";

export function createHealthRoutes(client: HealthClient): Router {
  const router = Router();
  const handler = createHealthHandler(client);
  router.get("/live", handler.live);
  router.get("/ready", handler.ready);
  return router;
}
