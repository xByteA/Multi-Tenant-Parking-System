import {
  Metadata,
  status as GrpcStatus,
  type ServiceError,
} from "@grpc/grpc-js";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  UnavailableError,
} from "./app-error.js";

export function appErrorToGrpcStatus(error: AppError): GrpcStatus {
  if (error instanceof ValidationError) {
    return GrpcStatus.INVALID_ARGUMENT;
  }
  if (error instanceof UnauthorizedError) {
    return GrpcStatus.UNAUTHENTICATED;
  }
  if (error instanceof ForbiddenError) {
    return GrpcStatus.PERMISSION_DENIED;
  }
  if (error instanceof NotFoundError) {
    return GrpcStatus.NOT_FOUND;
  }
  if (error instanceof ConflictError) {
    return error.kind === "unique"
      ? GrpcStatus.ALREADY_EXISTS
      : GrpcStatus.FAILED_PRECONDITION;
  }
  if (error instanceof UnavailableError) {
    return GrpcStatus.UNAVAILABLE;
  }
  return GrpcStatus.INTERNAL;
}

export function appErrorToGrpcError(error: AppError): ServiceError {
  const metadata = new Metadata();
  metadata.set("error-code", error.code);
  const errorWithName = Object.assign(new Error(error.message), {
    code: appErrorToGrpcStatus(error),
    details: error.message,
    metadata,
  });
  return errorWithName;
}

export function grpcStatusToAppError(
  status: GrpcStatus,
  code: string,
  message: string,
): AppError {
  switch (status) {
    case GrpcStatus.INVALID_ARGUMENT:
      return new ValidationError(code, message);
    case GrpcStatus.UNAUTHENTICATED:
      return new UnauthorizedError(code, message);
    case GrpcStatus.PERMISSION_DENIED:
      return new ForbiddenError(code, message);
    case GrpcStatus.NOT_FOUND:
      return new NotFoundError(code, message);
    case GrpcStatus.ALREADY_EXISTS:
      return new ConflictError(code, message, "unique");
    case GrpcStatus.FAILED_PRECONDITION:
      return new ConflictError(code, message, "wrong_state");
    case GrpcStatus.UNAVAILABLE:
    case GrpcStatus.DEADLINE_EXCEEDED:
    case GrpcStatus.INTERNAL:
      return new InternalAppError(code, message);
  }
  return new InternalAppError(code, message);
}

export function grpcErrorToAppError(error: ServiceError): AppError {
  const values = error.metadata.get("error-code");
  const code =
    typeof values[0] === "string" ? values[0] : "UNKNOWN";
  return grpcStatusToAppError(
    error.code,
    code,
    error.details ?? error.message,
  );
}

export class InternalAppError extends AppError {
  public constructor(code: string, message: string) {
    super(500, code, message);
  }
}
