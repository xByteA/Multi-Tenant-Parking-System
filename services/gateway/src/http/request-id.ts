import type { NextFunction, Response } from "express";
import { randomUUID } from "node:crypto";
import type { GatewayRequest } from "./types.js";

export function requestIdMiddleware(
  request: GatewayRequest,
  response: Response,
  next: NextFunction,
): void {
  const incoming = request.header("x-request-id");
  const requestId = incoming?.trim() || randomUUID();
  request.requestId = requestId;
  response.setHeader("x-request-id", requestId);
  next();
}
