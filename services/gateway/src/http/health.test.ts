import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { createHealthHandler } from "./health.js";

describe("gateway health", () => {
  it("reports live", async () => {
    const app = express();
    const handler = createHealthHandler({
      allServing: async () => true,
    });
    app.get("/live", handler.live);
    const response = await request(app).get("/live");
    expect(response.status).toBe(200);
  });

  it("reports ready 503 when a dependency is unavailable", async () => {
    const app = express();
    const handler = createHealthHandler({
      allServing: async () => false,
    });
    app.get("/ready", handler.ready);
    const response = await request(app).get("/ready");
    expect(response.status).toBe(503);
  });
});
