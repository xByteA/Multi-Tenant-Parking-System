import { Router, type NextFunction, type Response } from "express";
import type { GatewayContainer } from "../container.js";
import { composeSlotGrid } from "../http/slot-grid.js";
import { toPublicLot } from "../http/response.js";
import type { GatewayRequest } from "../http/types.js";

export function createOperatorAdminOverviewRoutes(
  container: GatewayContainer,
): Router {
  const router = Router({ mergeParams: true });
  const requireMember = container.tenant.createRequireMember([
    "OWNER",
    "MANAGER",
  ]);

  router.get(
    "/overview",
    requireMember,
    async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      const operatorId = request.operatorId;
      if (!operatorId) {
        response.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid operator" },
        });
        return;
      }
      try {
        const result = await container.parking.listLots({
          operatorId,
        });
        const lots = await Promise.all(
          result.lots.map(async (lot) => {
            const counters = await getLotCounters(
              container,
              operatorId,
              lot.id,
            );
            return { ...toPublicLot(lot), counters };
          }),
        );
        response.json({ lots });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}

async function getLotCounters(
  container: GatewayContainer,
  operatorId: string,
  lotId: string,
): Promise<ReturnType<typeof composeSlotGrid>["counters"]> {
  const [slots, occupied] = await Promise.all([
    container.parking.listSlots({ operatorId, lotId }),
    container.reservation.listOccupiedSlots({ operatorId, lotId }),
  ]);
  return composeSlotGrid(slots.slots, occupied.slots, "").counters;
}
