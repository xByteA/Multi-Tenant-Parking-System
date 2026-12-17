import { MemberRole } from "@parking/proto-gen";
import { Router, type NextFunction, type Response } from "express";
import { z } from "zod";
import type { GatewayContainer } from "../container.js";
import { toPublicOperator } from "../http/response.js";
import type { GatewayRequest } from "../http/types.js";
import { validateBody } from "../http/validate.js";

const ownerOnly = ["OWNER"] as const;
const settingsSchema = z
  .object({
    nameAr: z.string().trim().min(2).max(100).optional(),
    nameEn: z.string().trim().min(2).max(100).optional(),
    contactPhone: z
      .union([z.literal(""), z.string().regex(/^\+20[0-9]{10}$/)])
      .optional(),
    brandColor: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    logoUrl: z.string().trim().max(2048).optional(),
    defaultLanguage: z.enum(["ar", "en"]).optional(),
    maxReservationMinutes: z.number().int().min(0).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0);

const memberSchema = z
  .object({
    email: z.string().trim().email(),
    role: z.enum(["OWNER", "MANAGER"]),
  })
  .strict();

export function createOperatorAdminSettingsRoutes(
  container: GatewayContainer,
): Router {
  const router = Router({ mergeParams: true });
  const requireOwner = container.tenant.createRequireMember(ownerOnly);

  router.patch(
    "/",
    requireOwner,
    validateBody(settingsSchema),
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
        const patch = settingsSchema.parse(request.body);
        const current = await container.operator.getOperator({
          operatorId: request.operatorId,
        });
        const operator = await container.operator.updateOperator({
          operatorId: request.operatorId,
          nameAr: patch.nameAr ?? current.nameAr,
          nameEn: patch.nameEn ?? current.nameEn,
          contactPhone: patch.contactPhone ?? current.contactPhone,
          brandColor: patch.brandColor ?? current.brandColor,
          logoUrl: patch.logoUrl ?? current.logoUrl,
          defaultLanguage: patch.defaultLanguage ?? current.defaultLanguage,
          maxReservationMinutes:
            patch.maxReservationMinutes ?? current.maxReservationMinutes,
        });
        response.json({ operator: toPublicOperator(operator) });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    "/members",
    requireOwner,
    validateBody(memberSchema),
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
        const body = memberSchema.parse(request.body);
        const user = await container.identity.findUserByEmail({
          email: body.email,
        });
        const membership = await container.operator.addMember({
          operatorId: request.operatorId,
          userId: user.id,
          role:
            body.role === "OWNER"
              ? MemberRole.MEMBER_ROLE_OWNER
              : MemberRole.MEMBER_ROLE_MANAGER,
        });
        response.status(201).json({
          membership: {
            operatorId: membership.operatorId,
            userId: membership.userId,
            role: body.role,
          },
        });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
