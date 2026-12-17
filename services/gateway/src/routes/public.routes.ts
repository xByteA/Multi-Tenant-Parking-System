import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import type { GatewayContainer } from "../container.js";
import {
  toPublicGovernorate,
  toPublicLot,
  toPublicOperator,
} from "../http/response.js";

export function createPublicRoutes(container: GatewayContainer): Router {
  const router = Router();

  router.get("/governorates", async (
    _request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await container.operator.listGovernorates({});
      response.json({
        governorates: result.governorates.map(toPublicGovernorate),
      });
    } catch (error: unknown) {
      next(error);
    }
  });

  router.get("/operators", async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    const parsed = z.object({
      governorate: z.string().trim().optional(),
    }).safeParse(request.query);
    if (!parsed.success) {
      response.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid governorate" },
      });
      return;
    }
    try {
      const result = await container.operator.listOperators({
        governorateCode: parsed.data.governorate ?? "",
      });
      response.json({
        operators: result.operators.map(toPublicOperator),
      });
    } catch (error: unknown) {
      next(error);
    }
  });

  router.get("/operators/:slug", async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    const slug = z.string().regex(/^[a-z0-9-]{3,40}$/).safeParse(
      request.params.slug,
    );
    if (!slug.success) {
      response.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid slug" },
      });
      return;
    }
    try {
      const operator = await container.operator.getOperatorBySlug({
        slug: slug.data,
      });
      response.json({ operator: toPublicOperator(operator) });
    } catch (error: unknown) {
      next(error);
    }
  });

  router.get("/operators/:slug/lots", async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    const slug = z.string().regex(/^[a-z0-9-]{3,40}$/).safeParse(
      request.params.slug,
    );
    if (!slug.success) {
      response.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid slug" },
      });
      return;
    }
    try {
      const operator = await container.operator.getOperatorBySlug({
        slug: slug.data,
      });
      const result = await container.parking.listLots({
        operatorId: operator.id,
      });
      response.json({ lots: result.lots.map(toPublicLot) });
    } catch (error: unknown) {
      next(error);
    }
  });

  return router;
}
