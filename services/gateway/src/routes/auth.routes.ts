import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import type { GatewayContainer } from "../container.js";
import { validateBody } from "../http/validate.js";
import { createRequireAuth } from "../http/auth.js";
import { toPublicUser } from "../http/response.js";
import type { GatewayRequest } from "../http/types.js";

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().regex(/^\+20[0-9]{10}$/).optional(),
  password: z.string().min(8).max(72),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(72),
});

export function createAuthRoutes(container: GatewayContainer): Router {
  const router = Router();
  const requireAuth = createRequireAuth(container.env.JWT_PUBLIC_KEY);

  router.post("/register",
    validateBody(registerSchema),
    async (
      request: Request,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      try {
        const body = registerSchema.parse(request.body);
        const result = await container.identity.register({
          fullName: body.fullName,
          email: body.email,
          phone: body.phone ?? "",
          password: body.password,
        });
        response.status(201).json({
          user: result.user ? toPublicUser(result.user) : null,
          token: result.token,
        });
      } catch (error: unknown) {
        next(error);
      }
    });

  router.post("/login",
    validateBody(loginSchema),
    async (
      request: Request,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      try {
        const body = loginSchema.parse(request.body);
        const result = await container.identity.login({
          email: body.email,
          password: body.password,
        });
        response.json({
          user: result.user ? toPublicUser(result.user) : null,
          token: result.token,
        });
      } catch (error: unknown) {
        next(error);
      }
    });

  router.get("/me", requireAuth, async (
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
      const user = await container.identity.getUser({
        id: request.auth.userId,
      });
      response.json({ user: toPublicUser(user) });
    } catch (error: unknown) {
      next(error);
    }
  });

  return router;
}
