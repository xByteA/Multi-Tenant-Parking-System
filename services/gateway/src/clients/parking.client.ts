import { createGrpcChannel, createGrpcClientFactory } from "@parking/grpc-kit";
import { ParkingServiceDefinition } from "@parking/proto-gen";
import type {
  ListLotsRequest,
  ListLotsResponse,
  ListSlotsRequest,
  ListSlotsResponse,
  GetLotRequest,
  CreateLotRequest,
  CreateZoneRequest,
  CreateSlotsRequest,
  CreateSlotsResponse,
  SetSlotEnabledRequest,
  Zone,
  Slot,
  Lot,
} from "@parking/proto-gen";

export class ParkingClient {
  private readonly client: {
    listLots(request: ListLotsRequest): Promise<ListLotsResponse>;
    listSlots(request: ListSlotsRequest): Promise<ListSlotsResponse>;
    getLot(request: GetLotRequest): Promise<Lot>;
    createLot(request: CreateLotRequest): Promise<Lot>;
    createZone(request: CreateZoneRequest): Promise<Zone>;
    createSlots(request: CreateSlotsRequest): Promise<CreateSlotsResponse>;
    setSlotEnabled(request: SetSlotEnabledRequest): Promise<Slot>;
  };

  public constructor(address: string, requestId?: string) {
    const channel = createGrpcChannel(address);
    this.client = createGrpcClientFactory(requestId).create(
      ParkingServiceDefinition,
      channel,
    );
  }

  public async listLots(request: ListLotsRequest): Promise<ListLotsResponse> {
    return this.client.listLots(request);
  }

  public async listSlots(
    request: ListSlotsRequest,
  ): Promise<ListSlotsResponse> {
    return this.client.listSlots(request);
  }

  public async getLot(request: GetLotRequest): Promise<Lot> {
    return this.client.getLot(request);
  }

  public async createLot(request: CreateLotRequest): Promise<Lot> {
    return this.client.createLot(request);
  }

  public async createZone(request: CreateZoneRequest): Promise<Zone> {
    return this.client.createZone(request);
  }

  public async createSlots(
    request: CreateSlotsRequest,
  ): Promise<CreateSlotsResponse> {
    return this.client.createSlots(request);
  }

  public async setSlotEnabled(request: SetSlotEnabledRequest): Promise<Slot> {
    return this.client.setSlotEnabled(request);
  }
}
