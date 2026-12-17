import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { exportSPKI, generateKeyPair } from "jose";
import type { Slot } from "@parking/proto-gen";
import { composeSlotGrid } from "../http/slot-grid.js";
import { createRequireAuth } from "../http/auth.js";

describe("slot grid composition", () => {
  it("handles available, occupied, mine, and disabled combinations", () => {
    const slots: Slot[] = [
      {
        id: "10000000-0000-4000-8000-000000000001",
        operatorId: "20000000-0000-4000-8000-000000000001",
        lotId: "30000000-0000-4000-8000-000000000001",
        zoneId: "40000000-0000-4000-8000-000000000001",
        code: "A-01",
        enabled: true,
      },
      {
        id: "10000000-0000-4000-8000-000000000002",
        operatorId: "20000000-0000-4000-8000-000000000001",
        lotId: "30000000-0000-4000-8000-000000000001",
        zoneId: "40000000-0000-4000-8000-000000000001",
        code: "A-02",
        enabled: true,
      },
      {
        id: "10000000-0000-4000-8000-000000000003",
        operatorId: "20000000-0000-4000-8000-000000000001",
        lotId: "30000000-0000-4000-8000-000000000001",
        zoneId: "40000000-0000-4000-8000-000000000001",
        code: "A-03",
        enabled: false,
      },
    ];
    const result = composeSlotGrid(
      slots,
      [
        {
          slotId: "10000000-0000-4000-8000-000000000002",
          userId: "50000000-0000-4000-8000-000000000001",
        },
      ],
      "50000000-0000-4000-8000-000000000001",
    );
    expect(result.counters).toEqual({
      free: 1,
      occupied: 1,
      disabled: 1,
      total: 3,
    });
    expect(result.slots[1]?.isMine).toBe(true);
  });
});

describe("reservation route guards", () => {
  it("returns 401 without a token", async () => {
    const keyPair = await generateKeyPair("RS256");
    const publicKey = await exportSPKI(keyPair.publicKey);
    const requireAuth = createRequireAuth(publicKey);
    const app = express();
    app.use(express.json());
    app.post("/test", requireAuth, (_request, response) => {
      response.json({ ok: true });
    });
    const response = await request(app).post("/test").send({});
    expect(response.status).toBe(401);
  });
});
