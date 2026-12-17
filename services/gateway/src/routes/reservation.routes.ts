import { Router, type Response, type NextFunction } from "express";
import { z } from "zod";
import type { GatewayContainer } from "../container.js";
import { createRequireAuth } from "../http/auth.js";
import { validateBody } from "../http/validate.js";
import type { GatewayRequest } from "../http/types.js";
import { toPublicReservation } from "../http/response.js";
import { composeSlotGrid } from "../http/slot-grid.js";

const reserveSchema = z.object({
  lotId: z.string().uuid(),
  slotId: z.string().uuid(),
  vehiclePlate: z.string().trim().max(20).optional(),
});

export function createReservationRoutes(container: GatewayContainer): Router {
  const router = Router();
  const requireAuth = createRequireAuth(container.env.JWT_PUBLIC_KEY);
  const resolveOperator = container.tenant.createResolveOperator();
  const requireActive = container.tenant.requireActiveOperator;

  router.get(
    "/operators/:slug/lots/:lotId/slots",
    requireAuth,
    resolveOperator,
    async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      const lotId = z.string().uuid().safeParse(request.params.lotId);
      if (!lotId.success || !request.auth || !request.operatorId) {
        response.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid lot" },
        });
        return;
      }
      try {
        const [slots, occupied] = await Promise.all([
          container.parking.listSlots({
            operatorId: request.operatorId,
            lotId: lotId.data,
          }),
          container.reservation.listOccupiedSlots({
            operatorId: request.operatorId,
            lotId: lotId.data,
          }),
        ]);
        const result = composeSlotGrid(
          slots.slots,
          occupied.slots,
          request.auth.userId,
        );
        response.json(result);
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    "/operators/:slug/reservations",
    requireAuth,
    resolveOperator,
    requireActive,
    validateBody(reserveSchema),
    async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      if (!request.auth || !request.operatorId) {
        response.status(401).json({
          error: { code: "UNAUTHORIZED", message: "Unauthorized" },
        });
        return;
      }
      try {
        const body = reserveSchema.parse(request.body);
        const reservation = await container.reservation.reserve({
          operatorId: request.operatorId,
          userId: request.auth.userId,
          lotId: body.lotId,
          slotId: body.slotId,
          vehiclePlate: body.vehiclePlate ?? "",
        });
        response.status(201).json({
          reservation: toPublicReservation(reservation),
        });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    "/operators/:slug/reservations/me/active",
    requireAuth,
    resolveOperator,
    async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      if (!request.auth || !request.operatorId) {
        response.status(401).json({
          error: { code: "UNAUTHORIZED", message: "Unauthorized" },
        });
        return;
      }
      try {
        const result = await container.reservation.getActiveReservation({
          operatorId: request.operatorId,
          userId: request.auth.userId,
        });
        response.json({
          reservation: result.reservation
            ? toPublicReservation(result.reservation)
            : null,
        });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    "/operators/:slug/reservations/:id/release",
    requireAuth,
    resolveOperator,
    async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      const reservationId = z.string().uuid().safeParse(request.params.id);
      if (!reservationId.success) {
        response.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid reservation" },
        });
        return;
      }
      if (!request.auth || !request.operatorId) {
        response.status(401).json({
          error: { code: "UNAUTHORIZED", message: "Unauthorized" },
        });
        return;
      }
      try {
        const reservation = await container.reservation.release({
          operatorId: request.operatorId,
          userId: request.auth.userId,
          reservationId: reservationId.data,
        });
        response.json({
          reservation: toPublicReservation(reservation),
        });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
