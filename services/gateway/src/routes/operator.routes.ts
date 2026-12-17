import { Router, type NextFunction, type Response } from "express";
import { OperatorStatus } from "@parking/proto-gen";
import { z } from "zod";
import type { GatewayContainer } from "../container.js";
import { createRequireAuth, requirePlatformAdmin } from "../http/auth.js";
import type { GatewayRequest } from "../http/types.js";
import { validateBody } from "../http/validate.js";
import { toPublicOperator } from "../http/response.js";
import { createOperatorAdminRoutes } from "./operator-admin.routes.js";

const slugSchema = z.string().regex(/^[a-z0-9-]{3,40}$/);
const createSchema = z.object({
  slug: slugSchema,
  nameAr: z.string().trim().min(2).max(100),
  nameEn: z.string().trim().min(2).max(100),
  governorateCode: z.string().trim().min(1),
  contactPhone: z
    .string()
    .regex(/^\+20[0-9]{10}$/)
    .optional(),
});
const statusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export function createOperatorRoutes(container: GatewayContainer): Router {
  const router = Router();
  const requireAuth = createRequireAuth(container.env.JWT_PUBLIC_KEY);
  const resolveOperator = container.tenant.createResolveOperator();

  router.post(
    "/operators",
    requireAuth,
    validateBody(createSchema),
    async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      if (!request.auth) {
        response.status(401).json({
          error: { code: "UNAUTHORIZED", message: "Unauthorized" },
        });
        return;
      }
      try {
        const body = createSchema.parse(request.body);
        const operator = await container.operator.createOperator({
          ownerUserId: request.auth.userId,
          slug: body.slug,
          nameAr: body.nameAr,
          nameEn: body.nameEn,
          governorateCode: body.governorateCode,
          contactPhone: body.contactPhone ?? "",
        });
        response.status(201).json({ operator: toPublicOperator(operator) });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.use(
    "/operators/:slug/admin",
    createOperatorAdminRoutes(container, resolveOperator),
  );

  router.patch(
    "/platform/operators/:slug/status",
    requireAuth,
    requirePlatformAdmin,
    resolveOperator,
    validateBody(statusSchema),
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
        const body = statusSchema.parse(request.body);
        const operator = await container.operator.setOperatorStatus({
          operatorId: request.operatorId,
          status:
            body.status === "SUSPENDED"
              ? OperatorStatus.OPERATOR_STATUS_SUSPENDED
              : OperatorStatus.OPERATOR_STATUS_ACTIVE,
        });
        response.json({ operator: toPublicOperator(operator) });
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
