import { Router, type NextFunction, type Response } from "express";
import { z } from "zod";
import type { GatewayContainer } from "../container.js";
import { toPublicLot } from "../http/response.js";
import type { GatewayRequest } from "../http/types.js";
import { validateBody } from "../http/validate.js";

const memberRoles = ["OWNER", "MANAGER"] as const;
const uuidSchema = z.string().uuid();
const lotSchema = z
  .object({
    nameAr: z.string().trim().min(1),
    nameEn: z.string().trim().min(1),
    address: z.string().trim(),
    city: z.string().trim(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  })
  .strict()
  .refine(
    (value) =>
      (value.latitude === undefined) === (value.longitude === undefined),
  );
const zoneSchema = z
  .object({
    code: z.string().regex(/^[A-Z0-9]{1,10}$/),
  })
  .strict();
const slotsSchema = z
  .object({
    count: z.number().int().min(1).max(200),
  })
  .strict();
const slotSchema = z
  .object({
    enabled: z.boolean(),
  })
  .strict();

export function createOperatorAdminParkingRoutes(
  container: GatewayContainer,
): Router {
  const router = Router({ mergeParams: true });
  const requireMember = container.tenant.createRequireMember(memberRoles);

  router.post(
    "/lots",
    requireMember,
    validateBody(lotSchema),
    async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      if (!request.operatorId) {
        response.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid operator" },
        });
        return;
      }
      try {
        const body = lotSchema.parse(request.body);
        const lot = await container.parking.createLot({
          operatorId: request.operatorId,
          nameAr: body.nameAr,
          nameEn: body.nameEn,
          address: body.address,
          city: body.city,
          latitude: body.latitude ?? 0,
          longitude: body.longitude ?? 0,
        });
        response.status(201).json({ lot: toPublicLot(lot) });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    "/lots/:lotId/zones",
    requireMember,
    validateBody(zoneSchema),
    async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      const lotId = uuidSchema.safeParse(request.params.lotId);
      if (!lotId.success || !request.operatorId) {
        response.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid lot" },
        });
        return;
      }
      try {
        const body = zoneSchema.parse(request.body);
        const zone = await container.parking.createZone({
          operatorId: request.operatorId,
          lotId: lotId.data,
          code: body.code,
        });
        response.status(201).json({ zone });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    "/zones/:zoneId/slots",
    requireMember,
    validateBody(slotsSchema),
    async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      const zoneId = uuidSchema.safeParse(request.params.zoneId);
      if (!zoneId.success || !request.operatorId) {
        response.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid zone" },
        });
        return;
      }
      try {
        const body = slotsSchema.parse(request.body);
        const result = await container.parking.createSlots({
          operatorId: request.operatorId,
          zoneId: zoneId.data,
          count: body.count,
        });
        response.status(201).json({ slots: result.slots });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.patch(
    "/slots/:slotId",
    requireMember,
    validateBody(slotSchema),
    async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      const slotId = uuidSchema.safeParse(request.params.slotId);
      if (!slotId.success || !request.operatorId) {
        response.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid slot" },
        });
        return;
      }
      try {
        const body = slotSchema.parse(request.body);
        const slot = await container.parking.setSlotEnabled({
          operatorId: request.operatorId,
          slotId: slotId.data,
          enabled: body.enabled,
        });
        response.json({ slot });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
