import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import type { OperatorClient } from "../clients/operator.client.js";
import { TenantResolver } from "./tenant.js";

class FakeOperatorClient {
  public calls = 0;

  public async getOperatorBySlug(): Promise<unknown> {
    this.calls += 1;
    return {
      id: "10000000-0000-4000-8000-000000000001",
      slug: "cairo",
      status: 1,
    };
  }

  public async getMembership(): Promise<unknown> {
    return { role: "MANAGER" };
  }
}

describe("TenantResolver", () => {
  it("caches operator resolution for 60 seconds", async () => {
    const client = new FakeOperatorClient();
    const resolver = new TenantResolver(client as unknown as OperatorClient);
    const app = express();
    app.get("/operators/:slug",
      resolver.createResolveOperator(),
      (req, res) => res.json({ slug: req.params.slug }));

    await request(app).get("/operators/cairo");
    await request(app).get("/operators/cairo");
    expect(client.calls).toBe(1);
  });

  it("rejects suspended operators", () => {
    const client = new FakeOperatorClient();
    const resolver = new TenantResolver(client as unknown as OperatorClient);
    const app = express();
    app.get("/operators/:slug",
      (_req, _res, next) => {
        (_req as { operatorStatus?: string }).operatorStatus = "SUSPENDED";
        next();
      },
      resolver.requireActiveOperator,
      (_req, res) => res.json({ ok: true }));
    return request(app).get("/operators/cairo").then((response) => {
      expect(response.status).toBe(403);
    });
  });

  it("allows only configured member roles", () => {
    const client = new FakeOperatorClient();
    const resolver = new TenantResolver(client as unknown as OperatorClient);
    const app = express();
    app.get("/admin",
      (_req, _res, next) => {
        const req = _req as {
          auth?: { userId: string; role: "USER" };
          operatorId?: string;
        };
        req.auth = {
          userId: "20000000-0000-4000-8000-000000000001",
          role: "USER",
        };
        req.operatorId = "10000000-0000-4000-8000-000000000001";
        next();
      },
      resolver.createRequireMember(["OWNER"]),
      (_req, res) => res.json({ ok: true }));
    return request(app).get("/admin").then((response) => {
      expect(response.status).toBe(403);
    });
  });
});
