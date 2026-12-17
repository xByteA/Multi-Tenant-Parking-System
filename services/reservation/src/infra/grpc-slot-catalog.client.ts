import {
  createGrpcChannel,
  createGrpcClientFactory,
  grpcErrorToAppError,
  UnavailableError,
} from "@parking/grpc-kit";
import { status as GrpcStatus } from "@grpc/grpc-js";
import { ParkingServiceDefinition } from "@parking/proto-gen";
import type { SlotCatalogPort } from "../domain/ports.js";

export class GrpcSlotCatalogClient implements SlotCatalogPort {
  private readonly client: {
    getSlot(request: {
      operatorId: string;
      slotId: string;
    }): Promise<{
      operatorId: string;
      lotId: string;
      code: string;
      enabled: boolean;
    }>;
  };

  public constructor(address: string, requestId?: string) {
    const channel = createGrpcChannel(address);
    this.client = createGrpcClientFactory(requestId).create(
      ParkingServiceDefinition,
      channel,
    );
  }

  public async getSlot(
    operatorId: string,
    slotId: string,
  ): Promise<{
    operatorId: string;
    lotId: string;
    code: string;
    enabled: boolean;
  }> {
    try {
      const slot = await this.client.getSlot({ operatorId, slotId });
      return {
        operatorId: slot.operatorId,
        lotId: slot.lotId,
        code: slot.code,
        enabled: slot.enabled,
      };
    } catch (error: unknown) {
      throw toUnavailable(error);
    }
  }
}

function toUnavailable(error: unknown): UnavailableError {
  if (isGrpcError(error) &&
      error.code !== GrpcStatus.UNAVAILABLE &&
      error.code !== GrpcStatus.DEADLINE_EXCEEDED) {
    throw grpcErrorToAppError(error);
  }
  return new UnavailableError(
    "PARKING_UNAVAILABLE",
    "Parking dependency unavailable",
  );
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
