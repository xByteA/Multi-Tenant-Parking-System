import type { Request } from "express";

export type PlatformRole = "USER" | "PLATFORM_ADMIN";

export interface GatewayAuth {
  readonly userId: string;
  readonly role: PlatformRole;
}

export interface GatewayRequest extends Request {
  auth?: GatewayAuth;
  requestId?: string;
  operatorId?: string;
  operatorSlug?: string;
  operatorStatus?: "ACTIVE" | "SUSPENDED";
}
