import {
  createGrpcChannel,
  createGrpcClientFactory,
} from "@parking/grpc-kit";
import { ReservationServiceDefinition } from "@parking/proto-gen";
import type {
  ReserveRequest,
  ReleaseRequest,
  GetActiveReservationRequest,
  GetActiveReservationResponse,
  ListOccupiedSlotsRequest,
  ListOccupiedSlotsResponse,
  Reservation,
} from "@parking/proto-gen";

export class ReservationClient {
  private readonly client: {
    reserve(request: ReserveRequest): Promise<Reservation>;
    release(request: ReleaseRequest): Promise<Reservation>;
    getActiveReservation(
      request: GetActiveReservationRequest,
    ): Promise<GetActiveReservationResponse>;
    listOccupiedSlots(
      request: ListOccupiedSlotsRequest,
    ): Promise<ListOccupiedSlotsResponse>;
  };

  public constructor(address: string, requestId?: string) {
    const channel = createGrpcChannel(address);
    this.client = createGrpcClientFactory(requestId).create(
      ReservationServiceDefinition,
      channel,
    );
  }

  public async reserve(
    request: ReserveRequest,
  ): Promise<Reservation> {
    return this.client.reserve(request);
  }

  public async release(
    request: ReleaseRequest,
  ): Promise<Reservation> {
    return this.client.release(request);
  }

  public async getActiveReservation(
    request: GetActiveReservationRequest,
  ): Promise<GetActiveReservationResponse> {
    return this.client.getActiveReservation(request);
  }

  public async listOccupiedSlots(
    request: ListOccupiedSlotsRequest,
  ): Promise<ListOccupiedSlotsResponse> {
    return this.client.listOccupiedSlots(request);
  }
}
