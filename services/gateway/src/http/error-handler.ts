import type {
  ErrorRequestHandler,
  NextFunction,
  Request,
  Response,
} from "express";
import { status as GrpcStatus } from "@grpc/grpc-js";

interface GatewayError {
  readonly code?: number;
  readonly details?: string;
  readonly message?: string;
  readonly metadata?: {
    get(key: string): unknown[];
  };
  readonly httpStatus?: number;
  readonly appCode?: string;
}

export function errorHandler(
  error: unknown,
  _request: Request,
  response: Response,
  next: NextFunction,
): void {
  void next;
  const gatewayError = normalizeError(error);
  response.status(gatewayError.httpStatus).json({
    error: {
      code: gatewayError.code,
      message: gatewayError.message,
    },
  });
}

export const expressErrorHandler: ErrorRequestHandler = (
  error,
  request,
  response,
  next,
): void => {
  errorHandler(error, request, response, next);
};

export function grpcStatusToHttp(status: GrpcStatus): number {
  switch (status) {
    case GrpcStatus.INVALID_ARGUMENT:
      return 400;
    case GrpcStatus.UNAUTHENTICATED:
      return 401;
    case GrpcStatus.PERMISSION_DENIED:
      return 403;
    case GrpcStatus.NOT_FOUND:
      return 404;
    case GrpcStatus.ALREADY_EXISTS:
    case GrpcStatus.FAILED_PRECONDITION:
      return 409;
    case GrpcStatus.UNAVAILABLE:
      return 503;
    case GrpcStatus.DEADLINE_EXCEEDED:
      return 504;
    default:
      return 500;
  }
}

function normalizeError(error: unknown): {
  httpStatus: number;
  code: string;
  message: string;
} {
  if (isGatewayError(error)) {
    if (typeof error.code === "number") {
      const metadataCode = getErrorCode(error);
      return {
        httpStatus: grpcStatusToHttp(error.code as GrpcStatus),
        code: metadataCode ?? "INTERNAL_ERROR",
        message: error.details ?? error.message ?? "Service error",
      };
    }
    if (typeof error.httpStatus === "number") {
      return {
        httpStatus: error.httpStatus,
        code: error.appCode ?? "INTERNAL_ERROR",
        message: error.message ?? "Service error",
      };
    }
  }
  return {
    httpStatus: 500,
    code: "INTERNAL_ERROR",
    message: "Internal server error",
  };
}

function getErrorCode(error: GatewayError): string | null {
  const values = error.metadata?.get("error-code") ?? [];
  return typeof values[0] === "string" ? values[0] : null;
}

function isGatewayError(error: unknown): error is GatewayError {
  return typeof error === "object" && error !== null;
}
