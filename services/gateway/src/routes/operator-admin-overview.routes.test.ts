import { describe, expect, it } from "vitest";
import request from "supertest";
import type { OccupiedSlot } from "@parking/proto-gen";
import { makeLot, makeSlot, routeIds } from "./operator.routes.test-data.js";
import { createRouteHarness } from "./operator.routes.test-support.js";

describe("operator admin overview", () => {
  it("composes enabled, occupied, and disabled counters per lot", async () => {
    const secondLotId = "20000000-0000-4000-8000-000000000002";
    const occupied: OccupiedSlot[] = [
      {
        slotId: routeIds.slot,
        userId: routeIds.driver,
      },
    ];
    const harness = await createRouteHarness({
      lots: [makeLot(routeIds.lot), makeLot(secondLotId)],
      slotsByLot: new Map([
        [
          routeIds.lot,
          [
            makeSlot(routeIds.slot),
            makeSlot("40000000-0000-4000-8000-000000000002"),
            makeSlot("40000000-0000-4000-8000-000000000003", false),
          ],
        ],
        [secondLotId, []],
      ]),
      occupiedByLot: new Map([[routeIds.lot, occupied]]),
    });
    const token = await harness.tokenFor(routeIds.manager);
    const response = await request(harness.app)
      .get("/operators/cairo/admin/overview")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.lots).toHaveLength(2);
    expect(response.body.lots[0].counters).toEqual({
      free: 1,
      occupied: 1,
      disabled: 1,
      total: 3,
    });
    expect(response.body.lots[1].counters).toEqual({
      free: 0,
      occupied: 0,
      disabled: 0,
      total: 0,
    });
  });
});
