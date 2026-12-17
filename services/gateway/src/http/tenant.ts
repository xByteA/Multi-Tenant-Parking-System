import type { NextFunction, Response } from "express";
import { MemberRole } from "@parking/proto-gen";
import type { OperatorClient } from "../clients/operator.client.js";
import type { GatewayRequest } from "./types.js";

interface OperatorSummary {
  readonly id: string;
  readonly slug: string;
  readonly status: "ACTIVE" | "SUSPENDED";
}

export class TenantResolver {
  private readonly cache = new Map<
    string,
    { value: OperatorSummary; expiresAt: number }
  >();

  public constructor(private readonly operatorClient: OperatorClient) {}

  public createResolveOperator() {
    return async (
      request: GatewayRequest,
      response: Response,
      next: NextFunction,
    ): Promise<void> => {
      const slug = request.params.slug;
      if (typeof slug !== "string") {
        response.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Slug is required" },
        });
        return;
      }
      try {
        const operator = await this.getBySlug(slug);
        request.operatorId = operator.id;
        request.operatorSlug = operator.slug;
        request.operatorStatus = operator.status;
        next();
      } catch (error: unknown) {
        next(error);
      }
    };
  }

  public requireActiveOperator(
    request: GatewayRequest,
    response: Response,
    next: NextFunction,
  ): void {
    if (request.operatorStatus === "SUSPENDED") {
      response.status(403).json({
        error: { code: "OPERATOR_SUSPENDED", message: "Operator is suspended" },
      });
      return;
    }
    next();
  }

  public createRequireMember(allowedRoles: readonly ("OWNER" | "MANAGER")[]) {
    return async (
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
        const membership = await this.operatorClient.getMembership({
          operatorId: request.operatorId,
          userId: request.auth.userId,
        });
        const role =
          membership.role === MemberRole.MEMBER_ROLE_OWNER
            ? "OWNER"
            : membership.role === MemberRole.MEMBER_ROLE_MANAGER
              ? "MANAGER"
              : null;
        if (!role || !allowedRoles.includes(role)) {
          response.status(403).json({
            error: { code: "FORBIDDEN", message: "Forbidden" },
          });
          return;
        }
        next();
      } catch (error: unknown) {
        next(error);
      }
    };
  }

  private async getBySlug(slug: string): Promise<OperatorSummary> {
    const now = Date.now();
    const cached = this.cache.get(slug);
    if (cached && cached.expiresAt > now) {
      return cached.value;
    }
    const raw = (await this.operatorClient.getOperatorBySlug({ slug })) as {
      id: string;
      slug: string;
      status: number;
    };
    const operator: OperatorSummary = {
      id: raw.id,
      slug: raw.slug,
      status: raw.status === 2 ? "SUSPENDED" : "ACTIVE",
    };
    this.cache.set(slug, {
      value: operator,
      expiresAt: now + 60_000,
    });
    return operator;
  }
}
