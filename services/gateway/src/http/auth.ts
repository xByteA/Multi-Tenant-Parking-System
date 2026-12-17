import type { NextFunction, Response } from "express";
import { jwtVerify, importSPKI } from "jose";
import type { GatewayRequest, PlatformRole } from "./types.js";

export function createRequireAuth(publicKeyPem: string) {
  const publicKey = importSPKI(normalizePem(publicKeyPem), "RS256");
  return async (
    request: GatewayRequest,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    const header = request.header("authorization");
    if (!header?.startsWith("Bearer ")) {
      response.status(401).json({
        error: { code: "UNAUTHORIZED", message: "Unauthorized" },
      });
      return;
    }
    try {
      const result = await jwtVerify(
        header.slice("Bearer ".length),
        await publicKey,
        { algorithms: ["RS256"] },
      );
      const userId = result.payload.sub;
      const role = result.payload.role;
      if (!userId || (role !== "USER" && role !== "PLATFORM_ADMIN")) {
        throw new Error("Invalid token payload");
      }
      request.auth = { userId, role: role as PlatformRole };
      next();
    } catch (error: unknown) {
      void error;
      response.status(401).json({
        error: { code: "UNAUTHORIZED", message: "Unauthorized" },
      });
    }
  };
}

export function requirePlatformAdmin(
  request: GatewayRequest,
  response: Response,
  next: NextFunction,
): void {
  if (request.auth?.role !== "PLATFORM_ADMIN") {
    response.status(403).json({
      error: { code: "FORBIDDEN", message: "Forbidden" },
    });
    return;
  }
  next();
}

function normalizePem(value: string): string {
  return value.includes("\\n") ? value.replaceAll("\\n", "\n") : value;
}
