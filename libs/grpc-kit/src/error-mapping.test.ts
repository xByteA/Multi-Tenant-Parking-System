import { status as GrpcStatus } from "@grpc/grpc-js";
import { describe, expect, it } from "vitest";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "./app-error.js";
import {
  appErrorToGrpcError,
  appErrorToGrpcStatus,
  grpcErrorToAppError,
  grpcStatusToAppError,
  InternalAppError,
} from "./error-mapping.js";

describe("gRPC error mapping", () => {
  it.each([
    [new ValidationError("BAD_REQUEST", "bad"), GrpcStatus.INVALID_ARGUMENT],
    [new UnauthorizedError("UNAUTHORIZED", "login"), GrpcStatus.UNAUTHENTICATED],
    [new ForbiddenError("FORBIDDEN", "denied"), GrpcStatus.PERMISSION_DENIED],
    [new NotFoundError("NOT_FOUND", "missing"), GrpcStatus.NOT_FOUND],
    [new ConflictError("CONFLICT", "duplicate", "unique"), GrpcStatus.ALREADY_EXISTS],
    [new ConflictError("CONFLICT", "released", "wrong_state"), GrpcStatus.FAILED_PRECONDITION],
  ])("maps app errors to gRPC statuses", (error, expected) => {
    expect(appErrorToGrpcStatus(error)).toBe(expected);
  });

  it("puts the app error code in trailing metadata", () => {
    const grpcError = appErrorToGrpcError(
      new ValidationError("BAD_REQUEST", "invalid input"),
    );
    expect(grpcError.metadata.get("error-code")).toEqual(["BAD_REQUEST"]);
  });

  it.each([
    [GrpcStatus.INVALID_ARGUMENT, ValidationError],
    [GrpcStatus.UNAUTHENTICATED, UnauthorizedError],
    [GrpcStatus.PERMISSION_DENIED, ForbiddenError],
    [GrpcStatus.NOT_FOUND, NotFoundError],
    [GrpcStatus.ALREADY_EXISTS, ConflictError],
    [GrpcStatus.FAILED_PRECONDITION, ConflictError],
    [GrpcStatus.UNAVAILABLE, InternalAppError],
    [GrpcStatus.DEADLINE_EXCEEDED, InternalAppError],
  ])("maps gRPC status %s back to an app error", (status, type) => {
    const error = grpcStatusToAppError(status, "TEST_CODE", "test");
    expect(error).toBeInstanceOf(type);
  });

  it("reads trailing metadata in the reverse mapping", () => {
    const grpcError = appErrorToGrpcError(
      new NotFoundError("LOT_NOT_FOUND", "missing lot"),
    );
    const appError = grpcErrorToAppError(grpcError);
    expect(appError).toBeInstanceOf(NotFoundError);
    expect(appError.code).toBe("LOT_NOT_FOUND");
  });
});
