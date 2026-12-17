import {
  createGrpcChannel,
  createGrpcClientFactory,
  grpcErrorToAppError,
  UnavailableError,
} from "@parking/grpc-kit";
import { status as GrpcStatus } from "@grpc/grpc-js";
import { OperatorServiceDefinition } from "@parking/proto-gen";
import type { OperatorSettingsPort } from "../domain/ports.js";

export class GrpcOperatorSettingsClient implements OperatorSettingsPort {
  private readonly client: {
    getOperator(request: {
      operatorId: string;
    }): Promise<{ maxReservationMinutes: number }>;
  };

  public constructor(address: string, requestId?: string) {
    const channel = createGrpcChannel(address);
    this.client = createGrpcClientFactory(requestId).create(
      OperatorServiceDefinition,
      channel,
    );
  }

  public async getOperator(
    operatorId: string,
  ): Promise<{ maxReservationMinutes: number }> {
    try {
      const operator = await this.client.getOperator({ operatorId });
      return {
        maxReservationMinutes: operator.maxReservationMinutes,
      };
    } catch (error: unknown) {
      if (isGrpcError(error) &&
          error.code !== GrpcStatus.UNAVAILABLE &&
          error.code !== GrpcStatus.DEADLINE_EXCEEDED) {
        throw grpcErrorToAppError(error);
      }
      throw new UnavailableError(
        "OPERATOR_UNAVAILABLE",
        "Operator dependency unavailable",
      );
    }
  }
}

function isGrpcError(error: unknown): error is {
  name: string;
  code: GrpcStatus;
  message: string;
  details: string;
  metadata: import("@grpc/grpc-js").Metadata;
} {
  return typeof error === "object" && error !== null &&
    "code" in error && "metadata" in error;
}
