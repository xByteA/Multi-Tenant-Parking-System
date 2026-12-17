import { describe, expect, it } from "vitest";
import { status as GrpcStatus } from "@grpc/grpc-js";
import { grpcStatusToHttp } from "./error-handler.js";

describe("gRPC to HTTP error mapping", () => {
  it.each([
    [GrpcStatus.INVALID_ARGUMENT, 400],
    [GrpcStatus.UNAUTHENTICATED, 401],
    [GrpcStatus.PERMISSION_DENIED, 403],
    [GrpcStatus.NOT_FOUND, 404],
    [GrpcStatus.ALREADY_EXISTS, 409],
    [GrpcStatus.FAILED_PRECONDITION, 409],
    [GrpcStatus.UNAVAILABLE, 503],
    [GrpcStatus.DEADLINE_EXCEEDED, 504],
    [GrpcStatus.INTERNAL, 500],
  ])("maps gRPC status %s", (grpcStatus, httpStatus) => {
    expect(grpcStatusToHttp(grpcStatus)).toBe(httpStatus);
  });
});
